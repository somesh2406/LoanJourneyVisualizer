import React, { memo } from 'react';
import {
  CheckCircle2,
  Clock,
  RotateCcw,
  XCircle,
  Circle,
  ChevronDown,
  ChevronUp,
  Layers,
  Server,
  User,
} from 'lucide-react';
import type {
  ActivityDefinition,
  ActivityRuntimeState,
  ProcessStatus,
  StageDefinition,
  StageRuntimeState,
} from '../types';
import type { DensityTier } from '../layout/density';

type StatusIcon = React.ComponentType<{ className?: string; 'aria-hidden'?: boolean | 'true' | 'false' }>;

export const STATUS_META: Record<ProcessStatus, { label: string; className: string; Icon: StatusIcon }> = {
  COMPLETED: { label: 'Done', className: 'completed', Icon: CheckCircle2 },
  IN_PROGRESS: { label: 'Current', className: 'in-progress', Icon: Clock },
  PENDING: { label: 'Pending', className: 'pending', Icon: Circle },
  SENT_BACK: { label: 'Sent Back', className: 'sent-back', Icon: RotateCcw },
  REJECTED: { label: 'Rejected', className: 'rejected', Icon: XCircle },
};

export function statusClassName(status: ProcessStatus): string {
  return STATUS_META[status]?.className ?? 'pending';
}

export const StatusBadge: React.FC<{ status: ProcessStatus }> = ({ status }) => {
  const meta = STATUS_META[status] ?? STATUS_META.PENDING;
  const Icon = meta.Icon;
  return (
    <span className={`ljv-status-badge ljv-status-${meta.className}`}>
      <Icon className="ljv-icon-xs" aria-hidden="true" /> {meta.label}
    </span>
  );
};

export interface StageNodeProps {
  stage: StageDefinition;
  index: number;
  x: number;
  y: number;
  width: number;
  tier: DensityTier;
  status: ProcessStatus;
  stageState?: StageRuntimeState;
  activityStates?: Record<string, ActivityRuntimeState>;
  isCurrent: boolean;
  isSelected: boolean;
  selectedActivityId: string | null;
  isExpanded: boolean;
  /** Current replay token ("stage" or "stage:activity"), or null when replay highlighting is off. */
  replayToken: string | null;
  onSelectStage: (stage: StageDefinition) => void;
  onSelectActivity: (stage: StageDefinition, activity: ActivityDefinition) => void;
  onToggleExpandStage: (stageId: string) => void;
  /**
   * When provided the stage can be moved between swimlanes: it becomes a drag handle and
   * Alt+ArrowUp / Alt+ArrowDown move it to the adjacent lane (keyboard alternative).
   */
  onMoveByKeyboard?: (stage: StageDefinition, direction: -1 | 1) => void;
}

function activateOnKey(e: React.KeyboardEvent, action: () => void) {
  if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault();
    e.stopPropagation();
    action();
  }
}

const SubActivityList: React.FC<{
  stage: StageDefinition;
  tier: DensityTier;
  activityStates?: Record<string, ActivityRuntimeState>;
  selectedActivityId: string | null;
  replayToken: string | null;
  onSelectActivity: (stage: StageDefinition, activity: ActivityDefinition) => void;
}> = ({ stage, tier, activityStates, selectedActivityId, replayToken, onSelectActivity }) => {
  const isMini = tier === 'mini';
  return (
    <div className={isMini ? 'ljv-mini-subs' : 'ljv-subactivity-panel'} onClick={(e) => e.stopPropagation()}>
      {!isMini && <div className="ljv-subactivity-header">Activities</div>}
      {stage.subActivities?.map((activity) => {
        const status: ProcessStatus = activityStates?.[activity.id]?.status ?? 'PENDING';
        const meta = STATUS_META[status] ?? STATUS_META.PENDING;
        const Icon = meta.Icon;
        const isSelected = selectedActivityId === activity.id;
        const isReplaying = replayToken === `${stage.id}:${activity.id}`;
        const select = () => onSelectActivity(stage, activity);
        return (
          <div
            key={activity.id}
            id={`ljv-subactivity-${activity.id}`}
            data-ljv-item=""
            className={`${isMini ? 'ljv-mini-sub' : 'ljv-subactivity-item'} is-${meta.className}${
              isSelected ? ' is-selected' : ''
            }${isReplaying ? ' is-replay-active' : ''}`}
            onClick={(e) => {
              e.stopPropagation();
              select();
            }}
            onKeyDown={(e) => activateOnKey(e, select)}
            role="button"
            tabIndex={0}
            aria-label={isMini ? `${activity.name}, status ${meta.label}` : undefined}
            title={isMini ? activity.name : undefined}
          >
            <Icon className="ljv-icon-xs ljv-sub-icon" aria-hidden="true" />
            {isMini ? (
              <span className="ljv-mini-sub-order">#{activity.order}</span>
            ) : (
              <>
                <span className="ljv-subactivity-name">{activity.name}</span>
                <span className="ljv-subactivity-order">#{activity.order}</span>
              </>
            )}
          </div>
        );
      })}
    </div>
  );
};

/**
 * A single journey stage on the canvas. Memoised so that pan / zoom and unrelated
 * selection changes do not re-render every stage.
 */
export const StageNode = memo(function StageNode({
  stage,
  index,
  x,
  y,
  width,
  tier,
  status,
  stageState,
  activityStates,
  isCurrent,
  isSelected,
  selectedActivityId,
  isExpanded,
  replayToken,
  onSelectStage,
  onSelectActivity,
  onToggleExpandStage,
  onMoveByKeyboard,
}: StageNodeProps) {
  const meta = STATUS_META[status] ?? STATUS_META.PENDING;
  const subCount = stage.subActivities?.length ?? 0;
  const hasSubActivities = subCount > 0;
  const isReplayActive =
    replayToken !== null && (replayToken === stage.id || replayToken.startsWith(`${stage.id}:`));
  const reworkCount = stageState?.reworkCount ?? 0;
  const select = () => onSelectStage(stage);

  const className = [
    tier === 'mini' ? 'ljv-stage-tile' : 'ljv-stage-card',
    `ljv-density-${tier}`,
    `is-${meta.className}`,
    isCurrent ? 'is-current' : '',
    isSelected ? 'is-selected' : '',
    isExpanded ? 'is-expanded' : '',
    isReplayActive ? 'is-replay-active' : '',
  ]
    .filter(Boolean)
    .join(' ');

  const toggleButton = hasSubActivities ? (
    <button
      type="button"
      id={`ljv-toggle-sub-${stage.id}`}
      onClick={(e) => {
        e.stopPropagation();
        onToggleExpandStage(stage.id);
      }}
      className={tier === 'mini' ? 'ljv-mini-toggle' : 'ljv-toggle-expand-btn'}
      aria-expanded={isExpanded}
      aria-label={tier === 'mini' ? `${isExpanded ? 'Hide' : 'Show'} ${subCount} sub-activities of ${stage.name}` : undefined}
    >
      {tier === 'mini' ? (
        <>
          <Layers className="ljv-icon-xs" aria-hidden="true" />
          <span>{subCount}</span>
        </>
      ) : (
        <>
          <span className="ljv-toggle-expand-label">
            <Layers className="ljv-icon-sm" aria-hidden="true" />
            <span>{subCount} Sub-Activities</span>
          </span>
          {isExpanded ? (
            <ChevronUp className="ljv-icon-sm" aria-hidden="true" />
          ) : (
            <ChevronDown className="ljv-icon-sm" aria-hidden="true" />
          )}
        </>
      )}
    </button>
  ) : null;

  const subActivities =
    hasSubActivities && isExpanded ? (
      <SubActivityList
        stage={stage}
        tier={tier}
        activityStates={activityStates}
        selectedActivityId={selectedActivityId}
        replayToken={replayToken}
        onSelectActivity={onSelectActivity}
      />
    ) : null;

  const movable = !!onMoveByKeyboard;
  const common = {
    id: `ljv-stage-node-${stage.id}`,
    'data-ljv-item': '',
    'data-ljv-stage-id': stage.id,
    'data-ljv-draggable': movable ? '' : undefined,
    'data-status': meta.className,
    className,
    style: { left: `${x}px`, top: `${y}px`, width: `${width}px` },
    onClick: select,
    onKeyDown: (e: React.KeyboardEvent) => {
      if (e.target !== e.currentTarget) return;
      if (movable && e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
        e.preventDefault();
        e.stopPropagation();
        onMoveByKeyboard?.(stage, e.key === 'ArrowUp' ? -1 : 1);
        return;
      }
      activateOnKey(e, select);
    },
    role: 'button',
    tabIndex: 0,
    'aria-label': `Step ${index + 1}: ${stage.name}, Status ${status}${isCurrent ? ', current stage' : ''}`,
    'aria-pressed': isSelected,
    'aria-keyshortcuts': movable ? 'Alt+ArrowUp Alt+ArrowDown' : undefined,
    'aria-roledescription': movable ? 'movable stage' : undefined,
  } as const;

  if (tier === 'mini') {
    const Icon = meta.Icon;
    return (
      <div {...common} title={stage.name}>
        <span className="ljv-tile-shape">
          <Icon className="ljv-tile-icon" aria-hidden="true" />
          {reworkCount > 0 && <span className="ljv-tile-flag">{reworkCount}</span>}
        </span>
        <span className="ljv-tile-code">{stage.shortCode || index + 1}</span>
        <span className="ljv-tile-name">{stage.name}</span>
        {toggleButton}
        {subActivities}
      </div>
    );
  }

  const system = stageState?.system || stage.defaultSystem;
  const owner = stageState?.owner?.split(' ')[0] || 'Unassigned';

  return (
    <div {...common}>
      <div className="ljv-stage-head">
        <span className="ljv-stage-step">
          <span className="ljv-stage-step-index">{String(index + 1).padStart(2, '0')}</span>
          {stage.shortCode && <span className="ljv-stage-code">{stage.shortCode}</span>}
        </span>
        <StatusBadge status={status} />
      </div>

      <h4 className="ljv-stage-title" title={stage.name}>
        {stage.name}
      </h4>

      {tier === 'regular' && (
        <div className="ljv-stage-meta">
          <span className="ljv-stage-meta-item" title={system}>
            <Server className="ljv-icon-xs" aria-hidden="true" />
            <span>{system}</span>
          </span>
          <span className="ljv-stage-meta-item is-owner" title={stageState?.owner || 'Unassigned'}>
            <User className="ljv-icon-xs" aria-hidden="true" />
            <span>{owner}</span>
          </span>
        </div>
      )}

      {reworkCount > 0 && (
        <span className="ljv-stage-flag" title={`Reworked ${reworkCount} time${reworkCount === 1 ? '' : 's'}`}>
          <RotateCcw className="ljv-icon-xs" aria-hidden="true" /> {reworkCount}× rework
        </span>
      )}

      {toggleButton}
      {subActivities}
    </div>
  );
});
