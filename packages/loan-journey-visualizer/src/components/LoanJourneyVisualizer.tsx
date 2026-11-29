import React, { useState, useEffect, useRef, useMemo, useCallback, useId } from 'react';
import {
  LoanJourneyVisualizerProps,
  SelectedItemDetails,
  StageDefinition,
  ActivityDefinition,
} from '../types';
import { validateLoanJourneyData } from '../schema/validator';
import { useContainerDimensions } from '../hooks/useContainerDimensions';
import { useReplayController } from '../hooks/useReplayController';
import { LayoutEngine } from '../layout/layoutEngine';
import { getDensityTier } from '../layout/density';
import { MIN_ZOOM, MAX_ZOOM } from '../hooks/useCanvasNavigation';
import { Toolbar } from './Toolbar';
import { Legend } from './Legend';
import { JourneyCanvas } from './JourneyCanvas';
import { CompactJourneyView } from './CompactJourneyView';
import { DetailsModal } from './DetailsModal';
import { AlertCircle } from 'lucide-react';


export const LoanJourneyVisualizer: React.FC<LoanJourneyVisualizerProps> = ({
  data,
  variant = 'full',
  theme = 'dark',
  replayEnabled = true,
  replaySpeed = 700,
  detailsMode = 'modal',
  initialSelectedId,
  onStageSelect,
  onStageMove,
  onActivitySelect,
  onSelectionChange,
  errorFallback,
  className = '',
  style,
  ariaLabel = 'Loan Journey Process Visualizer',
}) => {
  const rootRef = useRef<HTMLDivElement>(null);
  const containerDimensions = useContainerDimensions(rootRef);

  // Instance-scoped ID to guarantee zero multi-instance collisions
  const rawId = useId();
  const instanceId = useMemo(() => `ljv-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`, [rawId]);

  // 1. Data contract validation
  const validation = useMemo(() => {
    return validateLoanJourneyData(data);
  }, [data]);

  // Zoom level state
  const [zoomLevel, setZoomLevel] = useState<number>(1);
  const [fitTrigger, setFitTrigger] = useState<number>(0);
  const [resetViewTrigger, setResetViewTrigger] = useState<number>(0);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);

  // Progressive disclosure: expanded stages (dynamically expand stages with sub-activities by default, no hardcoded IDs)
  const [expandedStages, setExpandedStages] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {};
    if (data?.journey?.stages) {
      for (const stage of data.journey.stages) {
        if (stage.subActivities && stage.subActivities.length > 0) {
          initial[stage.id] = true;
        }
      }
    }
    return initial;
  });

  // Selected item state (for modal & highlighting)
  const [selectedItem, setSelectedItem] = useState<SelectedItemDetails | null>(() => {
    if (!validation.isValid || !initialSelectedId) return null;
    const stage = data.journey.stages.find((s) => s.id === initialSelectedId);
    if (stage) {
      return {
        type: 'stage',
        stageDef: stage,
        stageState: data.instance.stageInstances[stage.id],
      };
    }
    // Check if initialSelectedId is an activity
    for (const st of data.journey.stages) {
      const act = st.subActivities?.find((a) => a.id === initialSelectedId);
      if (act) {
        return {
          type: 'activity',
          stageDef: st,
          activityDef: act,
          stageState: data.instance.stageInstances[st.id],
          activityState: data.instance.activityInstances?.[act.id],
        };
      }
    }
    return null;
  });

  // Replay controller hook
  const replay = useReplayController({
    actualPath: validation.isValid ? data.instance.actualPath : [],
    replaySpeed,
  });

  // Layout engine for Fit-to-View
  const layout = useMemo(() => {
    if (!validation.isValid) return null;
    return new LayoutEngine(data.journey, expandedStages);
  }, [validation.isValid, data?.journey, expandedStages]);

  // Escape key handler for fullscreen
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isFullscreen && !selectedItem) {
        setIsFullscreen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isFullscreen, selectedItem]);

  // Selection handlers
  const handleSelectStage = useCallback(
    (stage: StageDefinition) => {
      const stageState = data.instance.stageInstances[stage.id];
      const item: SelectedItemDetails = {
        type: 'stage',
        stageDef: stage,
        stageState,
      };
      setSelectedItem(item);
      onStageSelect?.(stage, stageState);
      onSelectionChange?.(item);
    },
    [data?.instance, onStageSelect, onSelectionChange]
  );

  const handleSelectActivity = useCallback(
    (stage: StageDefinition, activity: ActivityDefinition) => {
      const stageState = data.instance.stageInstances[stage.id];
      const activityState = data.instance.activityInstances?.[activity.id];
      const item: SelectedItemDetails = {
        type: 'activity',
        stageDef: stage,
        activityDef: activity,
        stageState,
        activityState,
      };
      setSelectedItem(item);
      onActivitySelect?.(stage, activity, activityState);
      onSelectionChange?.(item);
    },
    [data?.instance, onActivitySelect, onSelectionChange]
  );

  const handleMoveFromDetails = useCallback(
    (stage: StageDefinition, toSwimlaneId: string) => {
      if (toSwimlaneId === stage.swimlane) return;
      onStageMove?.({ stage, fromSwimlaneId: stage.swimlane, toSwimlaneId, source: 'details' });
    },
    [onStageMove]
  );

  const handleCloseModal = useCallback(() => {
    setSelectedItem(null);
    onSelectionChange?.(null);
  }, [onSelectionChange]);

  // Zoom & Progressive disclosure handlers
  const handleZoomIn = () => setZoomLevel((prev) => Math.min(Number((prev + 0.15).toFixed(2)), MAX_ZOOM));
  const handleZoomOut = () => setZoomLevel((prev) => Math.max(Number((prev - 0.15).toFixed(2)), MIN_ZOOM));
  const handleResetView = () => setResetViewTrigger((prev) => prev + 1);

  const handleFitJourney = () => {
    if (!layout || !rootRef.current) {
      setZoomLevel(1);
      return;
    }
    const cWidth = containerDimensions.width || rootRef.current.clientWidth || 1000;
    const cHeight = (containerDimensions.height || rootRef.current.clientHeight || 700) - 40;
    const fit = layout.calculateFit(cWidth, cHeight);
    setZoomLevel(fit.zoom);
    setFitTrigger((prev) => prev + 1);
  };

  // Synchronize selection state when data payload changes to prevent stale references
  useEffect(() => {
    if (!validation.isValid || !selectedItem) return;
    if (selectedItem.type === 'stage') {
      const stage = data.journey.stages.find((s) => s.id === selectedItem.stageDef.id);
      if (stage) {
        setSelectedItem({
          type: 'stage',
          stageDef: stage,
          stageState: data.instance.stageInstances[stage.id],
        });
      } else {
        setSelectedItem(null);
      }
    } else if (selectedItem.activityDef) {
      const stage = data.journey.stages.find((s) => s.id === selectedItem.stageDef.id);
      const act = stage?.subActivities?.find((a) => a.id === selectedItem.activityDef?.id);
      if (stage && act) {
        setSelectedItem({
          type: 'activity',
          stageDef: stage,
          activityDef: act,
          stageState: data.instance.stageInstances[stage.id],
          activityState: data.instance.activityInstances?.[act.id],
        });
      } else {
        setSelectedItem(null);
      }
    }
  }, [data?.instance?.instanceId, data?.journey]);

  const handleExpandAll = () => {
    if (!validation.isValid) return;
    const allExp: Record<string, boolean> = {};
    data.journey.stages.forEach((s) => {
      if (s.subActivities && s.subActivities.length > 0) {
        allExp[s.id] = true;
      }
    });
    setExpandedStages(allExp);
  };

  const handleCollapseAll = () => {
    setExpandedStages({});
  };

  // Stable identity so memoised stage nodes do not re-render on every parent render.
  const handleToggleExpandStage = useCallback((stageId: string) => {
    setExpandedStages((prev) => ({
      ...prev,
      [stageId]: !prev[stageId],
    }));
  }, []);

  const handleToggleReplay = () => {
    if (replay.isPlaying) {
      replay.pauseReplay();
    } else if (replay.isPaused) {
      replay.resumeReplay();
    } else {
      replay.startReplay();
    }
  };

  // Determine active presentation variant
  const isCompactMode =
    variant === 'compact' ||
    (variant === 'auto' && containerDimensions.width > 0 && containerDimensions.width < 768);

  // If validation fails, render error banner or consumer fallback
  if (!validation.isValid) {
    if (errorFallback) {
      return <>{errorFallback(validation.errors)}</>;
    }

    return (
      <div
        ref={rootRef}
        className={`ljv-root ljv-theme-${theme} ${className}`}
        style={{ padding: '1.5rem', ...style }}
        role="alert"
        aria-label="Loan Journey Visualizer Data Error"
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1rem', color: 'var(--ljv-status-rejected)' }}>
          <AlertCircle style={{ width: 24, height: 24 }} />
          <h3 style={{ margin: 0, fontSize: '1.125rem', fontWeight: 700 }}>
            Loan Journey Data Contract Validation Failed
          </h3>
        </div>
        <p style={{ margin: '0 0 1rem 0', fontSize: '0.875rem', color: 'var(--ljv-text-secondary)' }}>
          The provided loan journey data does not conform to the schema specification (version 1.0.0). Please review the errors below:
        </p>
        <ul style={{ margin: 0, paddingLeft: '1.25rem', fontSize: '0.8125rem', color: 'var(--ljv-text-muted)' }}>
          {validation.errors.map((err, i) => (
            <li key={i} style={{ marginBottom: 4 }}>
              <code style={{ fontFamily: 'var(--ljv-font-mono)', color: 'var(--ljv-status-sent-back)' }}>
                {err.path || 'root'}
              </code>
              : {err.message}
            </li>
          ))}
        </ul>
      </div>
    );
  }

  return (
    <div
      ref={rootRef}
      className={`ljv-root ljv-theme-${theme} ${isFullscreen ? 'ljv-fullscreen' : ''} ${className}`}
      data-ljv-theme={theme}
      data-ljv-density={getDensityTier(containerDimensions.width)}
      style={style}
      role="region"
      aria-label={ariaLabel}
    >
      {/* Floating Movable Controls Toolbar */}
      <Toolbar
        containerRef={rootRef}
        zoomLevel={zoomLevel}
        onZoomIn={handleZoomIn}
        onZoomOut={handleZoomOut}
        onFit={handleFitJourney}
        onResetView={isCompactMode ? undefined : handleResetView}
        onExpandAll={handleExpandAll}
        onCollapseAll={handleCollapseAll}
        replayEnabled={replayEnabled}
        isPlaying={replay.isPlaying}
        stepIndex={replay.stepIndex}
        totalSteps={replay.totalSteps}
        onToggleReplay={handleToggleReplay}
        isFullscreen={isFullscreen}
        onToggleFullscreen={() => setIsFullscreen((prev) => !prev)}
      />

      {/* Floating Movable Status Legend */}
      {/* <Legend containerRef={rootRef} /> */}

      {/* Main View: Full Swimlane or Responsive Compact Stepper */}
      {isCompactMode ? (
        <CompactJourneyView
          journey={data.journey}
          instance={data.instance}
          selectedStageId={selectedItem?.stageDef.id || null}
          selectedActivityId={selectedItem?.activityDef?.id || null}
          onSelectStage={handleSelectStage}
          onSelectActivity={handleSelectActivity}
          isNodeActiveInReplay={replay.isNodeActive}
          expandedStages={expandedStages}
          onToggleExpandStage={handleToggleExpandStage}
        />
      ) : (
        <JourneyCanvas
          journey={data.journey}
          instance={data.instance}
          selectedStageId={selectedItem?.stageDef.id || null}
          selectedActivityId={selectedItem?.activityDef?.id || null}
          onSelectStage={handleSelectStage}
          onSelectActivity={handleSelectActivity}
          zoomLevel={zoomLevel}
          onZoomChange={setZoomLevel}
          expandedStages={expandedStages}
          onToggleExpandStage={handleToggleExpandStage}
          isReplaying={replay.isPlaying}
          replayStepIndex={replay.stepIndex}
          containerWidth={containerDimensions.width}
          containerHeight={containerDimensions.height}
          fitTrigger={fitTrigger}
          resetViewTrigger={resetViewTrigger}
          onStageMove={onStageMove}
          instanceId={instanceId}
        />
      )}

      {/* Internal Accessible Details Modal */}
      {detailsMode === 'modal' && (
        <DetailsModal
          selectedItem={selectedItem}
          onClose={handleCloseModal}
          clarificationHistory={data.instance.clarificationHistory}
          journey={data.journey}
          onMoveStage={onStageMove && !isCompactMode ? handleMoveFromDetails : undefined}
        />
      )}
    </div>
  );
};
