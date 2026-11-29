import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import {
  JourneyDefinition,
  JourneyInstance,
  StageDefinition,
  ActivityDefinition,
  ProcessStatus,
} from '../types';
import {
  CheckCircle2,
  Clock,
  RotateCcw,
  XCircle,
  Circle,
  ChevronDown,
  ChevronUp,
  ChevronLeft,
  ChevronRight,
  Layers,
  Info,
} from 'lucide-react';
import { LayoutEngine } from '../layout/layoutEngine';

export interface JourneyCanvasProps {
  journey: JourneyDefinition;
  instance: JourneyInstance;
  selectedStageId: string | null;
  selectedActivityId: string | null;
  onSelectStage: (stage: StageDefinition) => void;
  onSelectActivity: (stage: StageDefinition, activity: ActivityDefinition) => void;
  zoomLevel: number;
  onZoomChange: (zoom: number) => void;
  expandedStages: Record<string, boolean>;
  onToggleExpandStage: (stageId: string) => void;
  isReplaying: boolean;
  replayStepIndex: number;
  containerWidth: number;
  containerHeight: number;
  fitTrigger?: number;
  instanceId?: string;
}

export const JourneyCanvas: React.FC<JourneyCanvasProps> = ({
  journey,
  instance,
  selectedStageId,
  selectedActivityId,
  onSelectStage,
  onSelectActivity,
  zoomLevel,
  onZoomChange,
  expandedStages,
  onToggleExpandStage,
  isReplaying,
  replayStepIndex,
  containerWidth,
  containerHeight,
  fitTrigger,
  instanceId = 'ljv-inst',
}) => {
  const containerRef = useRef<HTMLDivElement>(null);

  // Pan offset state for mouse and pointer dragging
  const [panOffset, setPanOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

  // Reset pan offset when Fit is clicked from toolbar
  useEffect(() => {
    if (fitTrigger && fitTrigger > 0) {
      setPanOffset({ x: 0, y: 0 });
    }
  }, [fitTrigger]);
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isRailCollapsed, setIsRailCollapsed] = useState<boolean>(false);
  const [isSpacePressed, setIsSpacePressed] = useState<boolean>(false);

  // Instantiate LayoutEngine with current definition & expanded stages
  const layout = useMemo(() => {
    return new LayoutEngine(journey, expandedStages, { isHeaderRailCollapsed: isRailCollapsed });
  }, [journey, expandedStages, isRailCollapsed]);

  const dims = layout.getDimensions();

  // Boundary clamping helper: prevents diagram from being panned off-screen into oblivion
  const clampPan = useCallback(
    (x: number, y: number, currentZoom: number = zoomLevel) => {
      const cWidth = containerRef.current?.clientWidth || containerWidth || 800;
      const cHeight = containerRef.current?.clientHeight || containerHeight || 600;
      const scaledW = dims.totalWidth * currentZoom;
      const scaledH = dims.totalHeight * currentZoom;

      const marginX = Math.min(cWidth * 0.4, 300);
      const marginY = Math.min(cHeight * 0.4, 200);

      const minX = cWidth - scaledW - marginX;
      const maxX = marginX;

      const minY = cHeight - scaledH - marginY;
      const maxY = marginY;

      return {
        x: Math.round(Math.min(maxX, Math.max(minX, x))),
        y: Math.round(Math.min(maxY, Math.max(minY, y))),
      };
    },
    [containerWidth, containerHeight, dims.totalWidth, dims.totalHeight, zoomLevel]
  );

  // Spacebar pan mode listener
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        e.code === 'Space' &&
        !isSpacePressed &&
        !['INPUT', 'TEXTAREA', 'SELECT'].includes((e.target as HTMLElement)?.tagName)
      ) {
        setIsSpacePressed(true);
      }
    };
    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        setIsSpacePressed(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [isSpacePressed]);

  // Enterprise Omnidirectional Pointer Dragging with Pointer Capture
  const handlePointerDown = (e: React.PointerEvent) => {
    // Support left-click (0) or middle-click (1)
    if (e.button !== 0 && e.button !== 1) return;

    const target = e.target as HTMLElement;
    const isInteractive = target.closest('.interactive-node') || target.closest('.ljv-pinned-header-rail');
    if (isInteractive && !isSpacePressed && e.button !== 1) return;

    e.preventDefault();
    setIsDragging(true);
    try {
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    } catch {}
    setDragStart({ x: e.clientX - panOffset.x, y: e.clientY - panOffset.y });
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!isDragging) return;
    const rawX = e.clientX - dragStart.x;
    const rawY = e.clientY - dragStart.y;
    setPanOffset(clampPan(rawX, rawY));
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    if (isDragging) {
      try {
        (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
      } catch {}
      setIsDragging(false);
    }
  };

  const handlePointerCancel = (e: React.PointerEvent) => {
    if (isDragging) {
      try {
        (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
      } catch {}
      setIsDragging(false);
    }
  };

  // 2D Omnidirectional Trackpad & Wheel Scrolling + Pinch-to-Zoom
  const handleWheel = (e: React.WheelEvent) => {
    // Pinch-to-zoom on trackpad or Ctrl/Cmd + Wheel
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault();
      const zoomFactor = e.deltaY < 0 ? 1.08 : 0.92;
      const newZoom = Number(Math.min(1.8, Math.max(0.4, zoomLevel * zoomFactor)).toFixed(2));
      if (newZoom !== zoomLevel) {
        const rect = containerRef.current?.getBoundingClientRect();
        if (rect) {
          const mouseX = e.clientX - rect.left;
          const mouseY = e.clientY - rect.top;
          const ratio = newZoom / zoomLevel;
          const newPanX = mouseX - (mouseX - panOffset.x) * ratio;
          const newPanY = mouseY - (mouseY - panOffset.y) * ratio;
          onZoomChange(newZoom);
          setPanOffset(clampPan(newPanX, newPanY, newZoom));
        } else {
          onZoomChange(newZoom);
        }
      }
      return;
    }

    // 2D Omnidirectional scrolling via wheel / trackpad
    e.preventDefault();
    const deltaX = e.shiftKey ? e.deltaY : e.deltaX;
    const deltaY = e.shiftKey ? 0 : e.deltaY;

    const rawX = panOffset.x - deltaX;
    const rawY = panOffset.y - deltaY;
    setPanOffset(clampPan(rawX, rawY));
  };

  // Check if a stage or sub-activity is currently active in replay
  const isNodeHighlightedInReplay = (stageId: string, activityId?: string): boolean => {
    if (!isReplaying || replayStepIndex < 0) return false;
    const currentToken = instance.actualPath[replayStepIndex];
    if (!currentToken) return false;

    if (activityId) {
      return currentToken === `${stageId}:${activityId}`;
    }
    return currentToken === stageId || currentToken.startsWith(`${stageId}:`);
  };

  // Helper for stage status
  const getStageStatus = (stageId: string): ProcessStatus => {
    const st = instance.stageInstances[stageId];
    return st ? st.status : 'PENDING';
  };

  // Interactive navigation to center a stage on canvas
  const handleNavigateToStage = (stageId: string) => {
    const stageIndex = journey.stages.findIndex((s) => s.id === stageId);
    if (stageIndex === -1 || !containerRef.current) return;
    const stage = journey.stages[stageIndex];
    const stageCoord = layout.getStageCoordinates(stageIndex, stage.swimlane);
    const cWidth = containerRef.current.clientWidth || 800;
    const cHeight = containerRef.current.clientHeight || 600;

    const targetX = cWidth / 2 - (stageCoord.x + dims.colWidth / 2) * zoomLevel;
    const targetY = cHeight / 2 - (stageCoord.y + 70) * zoomLevel;

    setPanOffset(clampPan(targetX, targetY));
  };

  // Smooth camera tracking during animated replay
  useEffect(() => {
    if (!isReplaying || replayStepIndex < 0) return;

    const currentToken = instance.actualPath[replayStepIndex];
    if (!currentToken || !containerRef.current) return;

    const [stageId] = currentToken.split(':');
    const stageIndex = journey.stages.findIndex((s) => s.id === stageId);
    if (stageIndex === -1) return;

    const stage = journey.stages[stageIndex];
    const stageCoord = layout.getStageCoordinates(stageIndex, stage.swimlane);
    const container = containerRef.current;
    const cWidth = container.clientWidth || 800;
    const cHeight = container.clientHeight || 600;

    const targetX = cWidth / 2 - (stageCoord.x + dims.colWidth / 2) * zoomLevel;
    const targetY = cHeight / 2 - (stageCoord.y + 70) * zoomLevel;

    setPanOffset(clampPan(targetX, targetY));
  }, [isReplaying, replayStepIndex, instance.actualPath, zoomLevel, journey.stages, layout, dims.colWidth, clampPan]);

  return (
    <>
      <div
        ref={containerRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerCancel}
        onWheel={handleWheel}
        className={`ljv-canvas-scroll ${isDragging ? 'is-dragging' : ''} ${isSpacePressed ? 'is-space-panning' : ''}`}
        style={{
          cursor: isDragging ? 'grabbing' : isSpacePressed ? 'grab' : 'grab',
          touchAction: 'none',
        }}
        role="region"
        aria-label="Interactive Journey Swimlane Canvas"
      >
        {/* Layer 1: Swimlane Background Bands (Stationary horizontally, Vertically synced) */}
        <div
          className="ljv-stationary-lanes-layer"
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            top: 0,
            bottom: 0,
            overflow: 'hidden',
            pointerEvents: 'none',
            zIndex: 1,
          }}
        >
          {journey.swimlanes.map((lane, index) => {
            const bounds = layout.getSwimlaneBounds(index);
            const bandTop = panOffset.y + bounds.top * zoomLevel;
            const bandHeight = bounds.height * zoomLevel;
            return (
              <div
                key={lane.id}
                className="ljv-lane-band"
                style={{
                  position: 'absolute',
                  left: 0,
                  right: 0,
                  top: `${bandTop}px`,
                  height: `${bandHeight}px`,
                  backgroundColor: index % 2 === 0 ? 'var(--ljv-bg-lane-odd)' : 'var(--ljv-bg-lane-even)',
                }}
              >
                <div className="ljv-lane-guideline" />
              </div>
            );
          })}
        </div>

        {/* Layer 2: Pinned Swimlane Header Rail on Left (Horizontally Pinned, Vertically Synced) */}
        <div
          className={`ljv-pinned-header-rail ${isRailCollapsed ? 'is-collapsed' : 'is-expanded'}`}
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            bottom: 0,
            width: isRailCollapsed ? '52px' : `${dims.laneHeaderWidth}px`,
            zIndex: 15,
            pointerEvents: 'auto',
            overflow: 'hidden',
          }}
        >
          {/* Header Rail Top Toggle Bar */}
          <div className="ljv-rail-top-bar">
            {!isRailCollapsed && <span className="ljv-rail-title">Swimlanes</span>}
            <button
              type="button"
              onClick={() => setIsRailCollapsed((prev) => !prev)}
              className="ljv-rail-toggle-btn"
              title={isRailCollapsed ? 'Expand swimlane headers' : 'Collapse headers to glance view'}
              aria-label={isRailCollapsed ? 'Expand swimlane headers' : 'Collapse headers to glance view'}
            >
              {isRailCollapsed ? (
                <ChevronRight style={{ width: 14, height: 14 }} />
              ) : (
                <ChevronLeft style={{ width: 14, height: 14 }} />
              )}
            </button>
          </div>

          {/* Individual Swimlane Headers */}
          {journey.swimlanes.map((lane, index) => {
            const bounds = layout.getSwimlaneBounds(index);
            const headerTop = panOffset.y + bounds.top * zoomLevel;
            const headerHeight = Math.max(52, (bounds.height - 12) * zoomLevel);
            const stagesInLane = journey.stages.filter((s) => s.swimlane === lane.id);

            return (
              <div
                key={lane.id}
                className={`ljv-lane-header ${isRailCollapsed ? 'is-collapsed' : 'is-expanded'}`}
                style={{
                  position: 'absolute',
                  top: `${headerTop}px`,
                  left: '4px',
                  right: '4px',
                  height: `${headerHeight}px`,
                  borderLeft: `3px solid ${lane.accentColor}`,
                }}
              >
                {isRailCollapsed ? (
                  /* Collapsed Glance View: Badge + Interactive Status Distribution Pips */
                  <div className="ljv-glance-view">
                    <span
                      className="ljv-glance-badge"
                      style={{
                        backgroundColor: `${lane.accentColor}25`,
                        color: lane.accentColor,
                      }}
                      title={`${lane.title} (${lane.badge})`}
                    >
                      {lane.badge.slice(0, 3)}
                    </span>
                    <div className="ljv-glance-pips" title="Stage status distribution (click to navigate)">
                      {stagesInLane.map((stage) => {
                        const st = getStageStatus(stage.id);
                        return (
                          <button
                            key={stage.id}
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleNavigateToStage(stage.id);
                            }}
                            className={`ljv-glance-pip is-${st.toLowerCase().replace('_', '-')}`}
                            title={`${stage.name}: ${st} (click to navigate)`}
                            aria-label={`Navigate to ${stage.name}, status ${st}`}
                          />
                        );
                      })}
                    </div>
                  </div>
                ) : (
                  /* Expanded Full Lane Header */
                  <div className="ljv-lane-header-content">
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }}>
                        <span
                          className="ljv-lane-badge"
                          style={{
                            backgroundColor: `${lane.accentColor}25`,
                            color: lane.accentColor,
                          }}
                        >
                          {lane.badge}
                        </span>
                        <span className="ljv-lane-number">Lane 0{index + 1}</span>
                      </div>
                      <h3 className="ljv-lane-title">{lane.title}</h3>
                    </div>
                    <p className="ljv-lane-desc">{lane.roleDescription}</p>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Layer 3: Transformable Journey Content Canvas (Stage cards, activities, SVG connectors) */}
        <div
          className="ljv-canvas-viewport"
          style={{
            transform: `translate3d(${panOffset.x}px, ${panOffset.y}px, 0) scale(${zoomLevel})`,
            width: `${dims.totalWidth}px`,
            height: `${dims.totalHeight}px`,
            zIndex: 5,
          }}
        >
          {/* SVG Connectors & Transitions (Left to Right) */}
          <svg
            className="pointer-events-none"
            style={{
              position: 'absolute',
              inset: 0,
              width: `${dims.totalWidth}px`,
              height: `${dims.totalHeight}px`,
            }}
          >
            <defs>
              <marker id={`${instanceId}-arrow-completed`} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                <path d="M 0 1 L 10 5 L 0 9 z" fill="#10B981" />
              </marker>
              <marker id={`${instanceId}-arrow-active`} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                <path d="M 0 1 L 10 5 L 0 9 z" fill="#3B82F6" />
              </marker>
              <marker id={`${instanceId}-arrow-pending`} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                <path d="M 0 1 L 10 5 L 0 9 z" fill="#64748B" />
              </marker>
              <marker id={`${instanceId}-arrow-rework`} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                <path d="M 0 1 L 10 5 L 0 9 z" fill="#F59E0B" />
              </marker>
              <marker id={`${instanceId}-arrow-rejected`} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                <path d="M 0 1 L 10 5 L 0 9 z" fill="#F43F5E" />
              </marker>
            </defs>

            {/* Sequential Bezier Connectors */}
            {journey.stages.map((stage, idx) => {
              if (idx === journey.stages.length - 1) return null;
              const nextStage = journey.stages[idx + 1];

              const currentCoord = layout.getStageCoordinates(idx, stage.swimlane);
              const nextCoord = layout.getStageCoordinates(idx + 1, nextStage.swimlane);

              const sourceX = currentCoord.x + dims.colWidth;
              const sourceY = currentCoord.y + 48;
              const targetX = nextCoord.x;
              const targetY = nextCoord.y + 48;

              const currentStatus = getStageStatus(stage.id);
              const nextStatus = getStageStatus(nextStage.id);

              const isTraversed =
                currentStatus === 'COMPLETED' &&
                (nextStatus === 'COMPLETED' || nextStatus === 'IN_PROGRESS' || nextStatus === 'SENT_BACK');
              const isActiveLead = currentStatus === 'COMPLETED' && nextStatus === 'IN_PROGRESS';

              const dx = targetX - sourceX;
              const control1X = sourceX + dx * 0.5;
              const control1Y = sourceY;
              const control2X = sourceX + dx * 0.5;
              const control2Y = targetY;

              const pathD = `M ${sourceX} ${sourceY} C ${control1X} ${control1Y}, ${control2X} ${control2Y}, ${targetX} ${targetY}`;

              let strokeColor = '#334155';
              let marker = `url(#${instanceId}-arrow-pending)`;
              let strokeDasharray = '5,5';
              let strokeWidth = 2;

              if (isTraversed) {
                strokeColor = '#10B981';
                marker = `url(#${instanceId}-arrow-completed)`;
                strokeDasharray = 'none';
                strokeWidth = 2.5;
              } else if (isActiveLead) {
                strokeColor = '#3B82F6';
                marker = `url(#${instanceId}-arrow-active)`;
                strokeDasharray = 'none';
                strokeWidth = 3;
              }

              return (
                <g key={`conn-${stage.id}-${nextStage.id}`}>
                  <path
                    d={pathD}
                    fill="none"
                    stroke={strokeColor}
                    strokeWidth={strokeWidth}
                    strokeDasharray={strokeDasharray}
                    markerEnd={marker}
                  />
                </g>
              );
            })}

            {/* Clarification Return Loop (if SENT_BACK) */}
            {instance.overallStatus === 'SENT_BACK' && (
              <g id="ljv-clarification-loop-svg">
                {(() => {
                  let targetIdx = journey.stages.findIndex((s) => getStageStatus(s.id) === 'SENT_BACK');
                  if (targetIdx === -1) {
                    targetIdx = journey.stages.findIndex((s) => s.hasClarificationLoop);
                  }
                  if (targetIdx === -1) {
                    targetIdx = Math.min(Math.floor(journey.stages.length / 2), journey.stages.length - 1);
                  }
                  const stage = journey.stages[targetIdx];
                  const stageCoord = layout.getStageCoordinates(targetIdx, stage.swimlane);

                  const startX = stageCoord.x + 80;
                  const startY = stageCoord.y + 110;
                  const endX = stageCoord.x - 70;
                  const endY = stageCoord.y - 40;

                  return (
                    <>
                      <path
                        d={`M ${startX} ${startY} C ${startX + 40} ${startY + 90}, ${endX - 80} ${endY + 140}, ${endX} ${endY}`}
                        fill="none"
                        stroke="#F59E0B"
                        strokeWidth="2.5"
                        strokeDasharray="6,4"
                        markerEnd={`url(#${instanceId}-arrow-rework)`}
                      />
                      <rect
                        x={endX - 90}
                        y={startY + 35}
                        width="180"
                        height="26"
                        rx="6"
                        fill="#78350F"
                        stroke="#F59E0B"
                        strokeWidth="1.5"
                      />
                      <text
                        x={endX}
                        y={startY + 52}
                        fill="#FEF3C7"
                        fontSize="10"
                        fontWeight="bold"
                        textAnchor="middle"
                        fontFamily="sans-serif"
                      >
                        ↩ Clarification Loop
                      </text>
                    </>
                  );
                })()}
              </g>
            )}

            {/* Rejection Terminal Branch (if REJECTED) */}
            {instance.overallStatus === 'REJECTED' && (
              <g id="ljv-rejection-branch-svg">
                {(() => {
                  const targetIdx = journey.stages.findIndex((s) => s.id === instance.currentStageId);
                  const validIdx = targetIdx >= 0 ? targetIdx : 0;
                  const stage = journey.stages[validIdx];
                  const coord = layout.getStageCoordinates(validIdx, stage.swimlane);

                  const startX = coord.x + dims.colWidth - 20;
                  const startY = coord.y + 70;
                  const endX = startX + 110;
                  const endY = startY + 70;

                  return (
                    <>
                      <path
                        d={`M ${startX} ${startY} L ${endX} ${endY}`}
                        fill="none"
                        stroke="#F43F5E"
                        strokeWidth="3"
                        markerEnd={`url(#${instanceId}-arrow-rejected)`}
                      />
                      <rect
                        x={endX + 10}
                        y={endY - 20}
                        width="150"
                        height="40"
                        rx="8"
                        fill="#881337"
                        stroke="#F43F5E"
                        strokeWidth="2"
                      />
                      <text
                        x={endX + 85}
                        y={endY - 3}
                        fill="#FFE4E6"
                        fontSize="11"
                        fontWeight="bold"
                        textAnchor="middle"
                      >
                        ✕ REJECTED
                      </text>
                      <text
                        x={endX + 85}
                        y={endY + 12}
                        fill="#FDA4AF"
                        fontSize="9"
                        textAnchor="middle"
                      >
                        Terminated Branch
                      </text>
                    </>
                  );
                })()}
              </g>
            )}
          </svg>

          {/* Interactive Stage Nodes */}
          {journey.stages.map((stage, idx) => {
            const coord = layout.getStageCoordinates(idx, stage.swimlane);
            const status = getStageStatus(stage.id);
            const isCurrent = stage.id === instance.currentStageId;
            const isSelected = selectedStageId === stage.id;
            const isExpanded = !!expandedStages[stage.id];
            const hasSubActivities = stage.subActivities && stage.subActivities.length > 0;
            const isReplayingThisNode = isNodeHighlightedInReplay(stage.id);

            const stageInstance = instance.stageInstances[stage.id];

            let statusBadge = (
              <span className="ljv-status-badge ljv-status-pending">Pending</span>
            );

            if (status === 'COMPLETED') {
              statusBadge = (
                <span className="ljv-status-badge ljv-status-completed">
                  <CheckCircle2 style={{ width: 10, height: 10 }} /> Done
                </span>
              );
            } else if (status === 'IN_PROGRESS') {
              statusBadge = (
                <span className="ljv-status-badge ljv-status-in-progress">
                  <Clock style={{ width: 10, height: 10 }} /> Current
                </span>
              );
            } else if (status === 'SENT_BACK') {
              statusBadge = (
                <span className="ljv-status-badge ljv-status-sent-back">
                  <RotateCcw style={{ width: 10, height: 10 }} /> Sent Back
                </span>
              );
            } else if (status === 'REJECTED') {
              statusBadge = (
                <span className="ljv-status-badge ljv-status-rejected">
                  <XCircle style={{ width: 10, height: 10 }} /> Rejected
                </span>
              );
            }

            return (
              <div
                key={stage.id}
                id={`ljv-stage-node-${stage.id}`}
                onClick={() => onSelectStage(stage)}
                className={`interactive-node ljv-stage-card ${isSelected ? 'is-selected' : ''} ${
                  isReplayingThisNode ? 'is-replay-active' : ''
                }`}
                style={{
                  left: `${coord.x}px`,
                  top: `${coord.y}px`,
                  width: `${dims.colWidth}px`,
                }}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectStage(stage);
                  }
                }}
                aria-label={`Step ${idx + 1}: ${stage.name}, Status ${status}`}
              >
                {/* Active step pulsing dot halo if it's the current loan milestone */}
                {isCurrent && (
                  <span
                    style={{
                      position: 'absolute',
                      top: -4,
                      right: -4,
                      width: 10,
                      height: 10,
                      borderRadius: '50%',
                      backgroundColor: 'var(--ljv-status-in-progress)',
                      boxShadow: '0 0 8px rgba(59, 130, 246, 0.8)',
                    }}
                  />
                )}

                {/* Node Top Header */}
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }}>
                  <span style={{ fontFamily: 'var(--ljv-font-mono)', fontSize: '0.625rem', color: 'var(--ljv-text-dim)' }}>
                    Step {idx + 1}
                  </span>
                  {statusBadge}
                </div>

                {/* Stage Title */}
                <h4 className="ljv-stage-title">{stage.name}</h4>

                {/* System & Owner Meta */}
                <div className="ljv-stage-meta">
                  <span style={{ fontFamily: 'var(--ljv-font-mono)', maxWidth: 110, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {stageInstance?.system || stage.defaultSystem}
                  </span>
                  <span style={{ maxWidth: 100, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', textAlign: 'right' }}>
                    {stageInstance?.owner?.split(' ')[0] || 'Unassigned'}
                  </span>
                </div>

                {/* Progressive Disclosure Toggle */}
                {hasSubActivities && (
                  <div style={{ marginTop: '0.5rem' }}>
                    <button
                      type="button"
                      id={`ljv-toggle-sub-${stage.id}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleExpandStage(stage.id);
                      }}
                      className="ljv-toggle-expand-btn"
                      aria-expanded={isExpanded}
                    >
                      <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                        <Layers style={{ width: 12, height: 12, color: 'var(--ljv-status-in-progress)' }} />
                        <span>{stage.subActivities?.length} Sub-Activities</span>
                      </span>
                      {isExpanded ? (
                        <ChevronUp style={{ width: 12, height: 12 }} />
                      ) : (
                        <ChevronDown style={{ width: 12, height: 12 }} />
                      )}
                    </button>
                  </div>
                )}

                {/* Expanded Sub-Activities Breakdown */}
                {hasSubActivities && isExpanded && (
                  <div
                    className="ljv-subactivity-panel"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="ljv-subactivity-header">Activities Breakdown:</div>
                    {stage.subActivities?.map((subAct) => {
                      const subState = instance.activityInstances?.[subAct.id];
                      const subStatus: ProcessStatus = subState ? subState.status : 'PENDING';
                      const isSubSelected = selectedActivityId === subAct.id;
                      const isSubReplaying = isNodeHighlightedInReplay(stage.id, subAct.id);

                      let subIcon = <Circle style={{ width: 10, height: 10, color: 'var(--ljv-text-dim)' }} />;
                      if (subStatus === 'COMPLETED') {
                        subIcon = <CheckCircle2 style={{ width: 10, height: 10, color: 'var(--ljv-status-completed)' }} />;
                      } else if (subStatus === 'IN_PROGRESS') {
                        subIcon = (
                          <span
                            style={{
                              width: 6,
                              height: 6,
                              borderRadius: '50%',
                              backgroundColor: 'var(--ljv-status-in-progress)',
                              display: 'inline-block',
                            }}
                          />
                        );
                      } else if (subStatus === 'SENT_BACK') {
                        subIcon = <RotateCcw style={{ width: 10, height: 10, color: 'var(--ljv-status-sent-back)' }} />;
                      } else if (subStatus === 'REJECTED') {
                        subIcon = <XCircle style={{ width: 10, height: 10, color: 'var(--ljv-status-rejected)' }} />;
                      }

                      return (
                        <div
                          key={subAct.id}
                          id={`ljv-subactivity-${subAct.id}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectActivity(stage, subAct);
                          }}
                          className={`ljv-subactivity-item ${isSubSelected ? 'is-selected' : ''} ${
                            isSubReplaying ? 'is-replay-active' : ''
                          }`}
                          role="button"
                          tabIndex={0}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              e.stopPropagation();
                              onSelectActivity(stage, subAct);
                            }
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
                            {subIcon}
                            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                              {subAct.name}
                            </span>
                          </div>
                          <span style={{ fontSize: '0.5625rem', fontFamily: 'var(--ljv-font-mono)', color: 'var(--ljv-text-dim)' }}>
                            #{subAct.order}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Status Bar Hint */}
      <div className="ljv-status-bar">
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <Info style={{ width: 14, height: 14, color: 'var(--ljv-status-in-progress)', flexShrink: 0 }} />
          <span>Click on any stage or sub-activity card to inspect real-time SLA, ownership, and step transition details.</span>
        </div>
        <div style={{ color: 'var(--ljv-text-dim)' }}>
          Drag to pan canvas • Fit / Zoom to inspect
        </div>
      </div>
    </>
  );
};
