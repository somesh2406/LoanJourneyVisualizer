import React, { useState } from 'react';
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
  Layers,
} from 'lucide-react';

export interface CompactJourneyViewProps {
  journey: JourneyDefinition;
  instance: JourneyInstance;
  selectedStageId: string | null;
  selectedActivityId: string | null;
  onSelectStage: (stage: StageDefinition) => void;
  onSelectActivity: (stage: StageDefinition, activity: ActivityDefinition) => void;
  isNodeActiveInReplay?: (stageId: string, activityId?: string) => boolean;
  expandedStages?: Record<string, boolean>;
  onToggleExpandStage?: (stageId: string) => void;
}

export const CompactJourneyView: React.FC<CompactJourneyViewProps> = ({
  journey,
  instance,
  selectedStageId,
  selectedActivityId,
  onSelectStage,
  onSelectActivity,
  isNodeActiveInReplay,
  expandedStages: controlledExpandedStages,
  onToggleExpandStage,
}) => {
  const [internalExpandedStages, setInternalExpandedStages] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {};
    if (journey?.stages) {
      for (const stage of journey.stages) {
        if (stage.subActivities && stage.subActivities.length > 0) {
          initial[stage.id] = true;
        }
      }
    }
    return initial;
  });
  const expandedStages = controlledExpandedStages ?? internalExpandedStages;

  const toggleExpand = (stageId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (onToggleExpandStage) {
      onToggleExpandStage(stageId);
    } else {
      setInternalExpandedStages((prev) => ({
        ...prev,
        [stageId]: !prev[stageId],
      }));
    }
  };

  const getStatusBadge = (status: ProcessStatus) => {
    switch (status) {
      case 'COMPLETED':
        return (
          <span className="ljv-status-badge ljv-status-completed">
            <CheckCircle2 style={{ width: 12, height: 12 }} />
            <span>Done</span>
          </span>
        );
      case 'IN_PROGRESS':
        return (
          <span className="ljv-status-badge ljv-status-in-progress">
            <Clock style={{ width: 12, height: 12 }} />
            <span>Current</span>
          </span>
        );
      case 'SENT_BACK':
        return (
          <span className="ljv-status-badge ljv-status-sent-back">
            <RotateCcw style={{ width: 12, height: 12 }} />
            <span>Sent Back</span>
          </span>
        );
      case 'REJECTED':
        return (
          <span className="ljv-status-badge ljv-status-rejected">
            <XCircle style={{ width: 12, height: 12 }} />
            <span>Rejected</span>
          </span>
        );
      default:
        return (
          <span className="ljv-status-badge ljv-status-pending">
            <Circle style={{ width: 12, height: 12 }} />
            <span>Pending</span>
          </span>
        );
    }
  };

  const laneMap = new Map<string, (typeof journey.swimlanes)[number]>(
    journey.swimlanes.map((l) => [l.id, l])
  );

  return (
    <div className="ljv-compact-container" role="feed" aria-label="Compact Journey Steps">
      {journey.stages.map((stage, idx) => {
        const stageState = instance.stageInstances[stage.id];
        const status: ProcessStatus = stageState ? stageState.status : 'PENDING';
        const isCurrent = stage.id === instance.currentStageId;
        const isSelected = selectedStageId === stage.id;
        const isExpanded = !!expandedStages[stage.id];
        const hasSubActivities = stage.subActivities && stage.subActivities.length > 0;
        const isReplaying = isNodeActiveInReplay?.(stage.id);
        const lane = laneMap.get(stage.swimlane);

        return (
          <div
            key={stage.id}
            id={`ljv-compact-stage-${stage.id}`}
            onClick={() => onSelectStage(stage)}
            className={`ljv-compact-card ${isSelected ? 'is-selected' : ''} ${
              isReplaying ? 'is-replay-active' : ''
            }`}
            role="article"
            aria-label={`Step ${idx + 1}: ${stage.name}, status ${status}`}
          >
            <div className="ljv-compact-step-num">
              {idx + 1}
            </div>

            <div style={{ flex: '1 1 auto', minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
                  {lane && (
                    <span
                      style={{
                        fontSize: '0.625rem',
                        fontWeight: 700,
                        padding: '0.125rem 0.35rem',
                        borderRadius: '0.25rem',
                        backgroundColor: `${lane.accentColor}25`,
                        color: lane.accentColor,
                        textTransform: 'uppercase',
                      }}
                    >
                      {lane.badge}
                    </span>
                  )}
                  <h3
                    style={{
                      fontSize: '0.875rem',
                      fontWeight: 700,
                      color: 'var(--ljv-text-primary)',
                      margin: 0,
                    }}
                  >
                    {stage.name}
                  </h3>
                </div>
                {getStatusBadge(status)}
              </div>

              <p
                style={{
                  margin: '0.35rem 0',
                  fontSize: '0.75rem',
                  color: 'var(--ljv-text-secondary)',
                  lineHeight: 1.4,
                }}
              >
                {stage.description}
              </p>

              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  fontSize: '0.6875rem',
                  color: 'var(--ljv-text-muted)',
                  marginTop: '0.5rem',
                }}
              >
                <span>System: {stageState?.system || stage.defaultSystem}</span>
                <span>Owner: {stageState?.owner?.split(' ')[0] || 'Unassigned'}</span>
              </div>

              {/* Expandable Sub-activities */}
              {hasSubActivities && (
                <div style={{ marginTop: '0.5rem' }}>
                  <button
                    type="button"
                    onClick={(e) => toggleExpand(stage.id, e)}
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

                  {isExpanded && (
                    <div className="ljv-subactivity-panel" onClick={(e) => e.stopPropagation()}>
                      {stage.subActivities?.map((subAct) => {
                        const subState = instance.activityInstances?.[subAct.id];
                        const subStatus: ProcessStatus = subState ? subState.status : 'PENDING';
                        const isSubSelected = selectedActivityId === subAct.id;
                        const isSubReplaying = isNodeActiveInReplay?.(stage.id, subAct.id);

                        return (
                          <div
                            key={subAct.id}
                            id={`ljv-compact-sub-${subAct.id}`}
                            onClick={() => onSelectActivity(stage, subAct)}
                            className={`ljv-subactivity-item ${isSubSelected ? 'is-selected' : ''} ${
                              isSubReplaying ? 'is-replay-active' : ''
                            }`}
                          >
                            <span style={{ fontWeight: 500 }}>{subAct.name}</span>
                            {getStatusBadge(subStatus)}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
};
