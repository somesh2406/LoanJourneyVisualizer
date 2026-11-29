import React, { useEffect, useRef, useMemo } from 'react';
import {
  X,
  Clock,
  CheckCircle2,
  AlertCircle,
  RotateCcw,
  XCircle,
  User,
  Server,
  Hourglass,
  ArrowLeft,
  ArrowRight,
  Layers,
  FileCheck,
} from 'lucide-react';
import { ProcessStatus, SelectedItemDetails, ClarificationCycle, JourneyDefinition, StageDefinition } from '../types';

export interface DetailsModalProps {
  selectedItem: SelectedItemDetails | null;
  onClose: () => void;
  clarificationHistory?: ClarificationCycle[];
  journey?: JourneyDefinition;
  /**
   * When provided, stage details include a "Swimlane" control that moves the stage to another
   * lane: the single-pointer alternative to drag-and-drop (WCAG 2.2 SC 2.5.7).
   */
  onMoveStage?: (stage: StageDefinition, toSwimlaneId: string) => void;
}

export const DetailsModal: React.FC<DetailsModalProps> = ({
  selectedItem,
  onClose,
  clarificationHistory,
  journey,
  onMoveStage,
}) => {
  const modalRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const previouslyFocusedElementRef = useRef<HTMLElement | null>(null);

  // Derive sorted stages topologically from workflow definition unconditionally for Hook rules
  const sortedStages = useMemo(() => {
    if (!journey?.stages) return [];
    return [...journey.stages].sort((a, b) => a.order - b.order);
  }, [journey?.stages]);

  // Store the active element prior to opening, and manage focus trap
  useEffect(() => {
    if (selectedItem) {
      previouslyFocusedElementRef.current = document.activeElement as HTMLElement;

      // Focus the close button or first interactive element
      requestAnimationFrame(() => {
        closeButtonRef.current?.focus();
      });

      const handleKeyDown = (e: KeyboardEvent) => {
        if (e.key === 'Escape') {
          e.stopPropagation();
          onClose();
          return;
        }

        // Focus trap
        if (e.key === 'Tab' && modalRef.current) {
          const focusable = modalRef.current.querySelectorAll<HTMLElement>(
            'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
          );
          if (focusable.length === 0) return;

          const first = focusable[0];
          const last = focusable[focusable.length - 1];

          if (e.shiftKey && document.activeElement === first) {
            e.preventDefault();
            last.focus();
          } else if (!e.shiftKey && document.activeElement === last) {
            e.preventDefault();
            first.focus();
          }
        }
      };

      window.addEventListener('keydown', handleKeyDown);
      return () => {
        window.removeEventListener('keydown', handleKeyDown);
        // Restore focus upon closing
        if (previouslyFocusedElementRef.current && typeof previouslyFocusedElementRef.current.focus === 'function') {
          previouslyFocusedElementRef.current.focus();
        }
      };
    }
  }, [selectedItem, onClose]);

  if (!selectedItem) return null;

  const isStage = selectedItem.type === 'stage';
  const name = isStage ? selectedItem.stageDef.name : selectedItem.activityDef?.name || 'Unnamed Activity';
  const description = isStage
    ? selectedItem.stageDef.description
    : selectedItem.activityDef?.description || 'No description provided for this activity.';

  const status: ProcessStatus = isStage
    ? selectedItem.stageState?.status || 'PENDING'
    : selectedItem.activityState?.status || 'PENDING';

  const owner = isStage
    ? selectedItem.stageState?.owner || 'Assigned Business Role'
    : selectedItem.activityState?.owner || selectedItem.stageState?.owner || 'Role Officer';

  const system = isStage
    ? selectedItem.stageState?.system || selectedItem.stageDef.defaultSystem
    : selectedItem.activityState?.system || selectedItem.activityDef?.system || 'Core System';

  const startedTime = isStage ? selectedItem.stageState?.startedAt : selectedItem.activityState?.startedAt;
  const completedTime = isStage ? selectedItem.stageState?.completedAt : selectedItem.activityState?.completedAt;

  const waitingReason = isStage ? selectedItem.stageState?.waitingReason : selectedItem.activityState?.waitingReason;
  const previousStep = isStage ? selectedItem.stageState?.previousStep : selectedItem.activityState?.previousStep;
  const nextStep = isStage ? selectedItem.stageState?.nextStep : selectedItem.activityState?.nextStep;
  const notes = isStage ? selectedItem.stageState?.notes : selectedItem.activityState?.notes;
  const rejectionReason = isStage ? selectedItem.stageState?.rejectionReason : undefined;

  let topologicalPreviousStep: string | undefined;
  let topologicalNextStep: string | undefined;

  if (isStage) {
    const stageIdx = sortedStages.findIndex((s) => s.id === selectedItem.stageDef.id);
    if (stageIdx > 0) {
      topologicalPreviousStep = sortedStages[stageIdx - 1].name;
    } else if (stageIdx === 0) {
      topologicalPreviousStep = 'Journey Initiation (First Stage)';
    }

    if (stageIdx >= 0 && stageIdx < sortedStages.length - 1) {
      topologicalNextStep = sortedStages[stageIdx + 1].name;
    } else if (stageIdx === sortedStages.length - 1) {
      topologicalNextStep = 'Final Journey Milestone';
    }
  } else if (selectedItem.activityDef) {
    const parentStage = selectedItem.stageDef;
    const sortedSubActivities = [...(parentStage.subActivities || [])].sort((a, b) => a.order - b.order);
    const actIdx = sortedSubActivities.findIndex((a) => a.id === selectedItem.activityDef?.id);

    if (actIdx > 0) {
      topologicalPreviousStep = sortedSubActivities[actIdx - 1].name;
    } else {
      topologicalPreviousStep = `${parentStage.name} (Stage Kickoff)`;
    }

    if (actIdx >= 0 && actIdx < sortedSubActivities.length - 1) {
      topologicalNextStep = sortedSubActivities[actIdx + 1].name;
    } else {
      const stageIdx = sortedStages.findIndex((s) => s.id === parentStage.id);
      if (stageIdx >= 0 && stageIdx < sortedStages.length - 1) {
        topologicalNextStep = `${sortedStages[stageIdx + 1].name} (Next Stage)`;
      } else {
        topologicalNextStep = 'Stage Completion';
      }
    }
  }

  const displayPreviousStep = previousStep || topologicalPreviousStep || 'Journey Initiation';
  const displayNextStep = nextStep || topologicalNextStep || 'Subsequent Stage';

  const renderStatusBadge = (st: ProcessStatus) => {
    switch (st) {
      case 'COMPLETED':
        return (
          <span className="ljv-status-badge ljv-status-completed">
            <CheckCircle2 style={{ width: 14, height: 14 }} />
            <span>COMPLETED</span>
          </span>
        );
      case 'IN_PROGRESS':
        return (
          <span className="ljv-status-badge ljv-status-in-progress">
            <Clock style={{ width: 14, height: 14 }} />
            <span>IN PROGRESS</span>
          </span>
        );
      case 'SENT_BACK':
        return (
          <span className="ljv-status-badge ljv-status-sent-back">
            <RotateCcw style={{ width: 14, height: 14 }} />
            <span>SENT BACK / REWORK</span>
          </span>
        );
      case 'REJECTED':
        return (
          <span className="ljv-status-badge ljv-status-rejected">
            <XCircle style={{ width: 14, height: 14 }} />
            <span>REJECTED</span>
          </span>
        );
      default:
        return (
          <span className="ljv-status-badge ljv-status-pending">
            <AlertCircle style={{ width: 14, height: 14 }} />
            <span>PENDING</span>
          </span>
        );
    }
  };

  return (
    <div
      className="ljv-modal-backdrop"
      onClick={onClose}
      role="presentation"
    >
      <div
        ref={modalRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="ljv-modal-title"
        aria-describedby="ljv-modal-description"
        className="ljv-modal-drawer"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="ljv-modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', minWidth: 0 }}>
            <div
              style={{
                width: 36,
                height: 36,
                borderRadius: 8,
                backgroundColor: 'var(--ljv-accent-primary)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#fff',
                flexShrink: 0,
              }}
            >
              {isStage ? (
                <Layers style={{ width: 18, height: 18 }} />
              ) : (
                <FileCheck style={{ width: 18, height: 18 }} />
              )}
            </div>
            <div style={{ minWidth: 0 }}>
              <div
                style={{
                  fontSize: '0.625rem',
                  fontWeight: 700,
                  textTransform: 'uppercase',
                  letterSpacing: '0.05em',
                  color: 'var(--ljv-text-muted)',
                }}
              >
                {isStage ? 'Major Journey Stage' : 'Sub-Activity Details'}
              </div>
              <h2
                id="ljv-modal-title"
                style={{
                  fontSize: '1rem',
                  fontWeight: 700,
                  color: 'var(--ljv-text-primary)',
                  margin: '0.15rem 0 0 0',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                {name}
              </h2>
            </div>
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            className="ljv-btn"
            title="Close Details Dialog (Esc)"
            aria-label="Close details dialog"
            style={{ padding: '0.5rem' }}
          >
            <X style={{ width: 18, height: 18 }} />
          </button>
        </div>

        {/* Modal Body */}
        <div className="ljv-modal-body">
          {/* Status & Context ID */}
          <div
            className="ljv-modal-card"
            style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}
          >
            <div>
              <span style={{ fontSize: '0.6875rem', color: 'var(--ljv-text-muted)', display: 'block', marginBottom: 4 }}>
                Execution Status:
              </span>
              {renderStatusBadge(status)}
            </div>
            <div style={{ textAlign: 'right' }}>
              <span style={{ fontSize: '0.6875rem', color: 'var(--ljv-text-muted)', display: 'block', marginBottom: 2 }}>
                Identifier:
              </span>
              <span
                style={{
                  fontFamily: 'var(--ljv-font-mono)',
                  fontWeight: 600,
                  fontSize: '0.75rem',
                  color: 'var(--ljv-text-secondary)',
                }}
              >
                {isStage ? selectedItem.stageDef.id : selectedItem.activityDef?.id}
              </span>
            </div>
          </div>

          {/* Description */}
          <div>
            <span
              style={{
                fontSize: '0.625rem',
                fontWeight: 700,
                textTransform: 'uppercase',
                letterSpacing: '0.05em',
                color: 'var(--ljv-text-dim)',
                display: 'block',
                marginBottom: 4,
              }}
            >
              Description
            </span>
            <p
              id="ljv-modal-description"
              className="ljv-modal-card"
              style={{ margin: 0, fontSize: '0.75rem', lineHeight: 1.5, color: 'var(--ljv-text-secondary)' }}
            >
              {description}
            </p>
          </div>

          {/* Business Role & System Metadata */}
          {isStage && onMoveStage && journey && journey.swimlanes.length > 1 && (
            <label className="ljv-modal-card ljv-move-control">
              <span className="ljv-move-label">Swimlane</span>
              <select
                className="ljv-move-select"
                value={selectedItem.stageDef.swimlane}
                onChange={(e) => onMoveStage(selectedItem.stageDef, e.target.value)}
              >
                {journey.swimlanes.map((lane) => (
                  <option key={lane.id} value={lane.id}>
                    {lane.title}
                  </option>
                ))}
              </select>
            </label>
          )}

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
            <div className="ljv-modal-card">
              <span style={{ fontSize: '0.625rem', fontWeight: 700, textTransform: 'uppercase', color: 'var(--ljv-text-dim)' }}>
                Owner / Role
              </span>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.4rem',
                  marginTop: 4,
                  fontWeight: 600,
                  fontSize: '0.75rem',
                  color: 'var(--ljv-text-primary)',
                }}
              >
                <User style={{ width: 14, height: 14, color: 'var(--ljv-status-in-progress)' }} />
                <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {owner}
                </span>
              </div>
            </div>

            <div className="ljv-modal-card">
              <span style={{ fontSize: '0.625rem', fontWeight: 700, textTransform: 'uppercase', color: 'var(--ljv-text-dim)' }}>
                System
              </span>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.4rem',
                  marginTop: 4,
                  fontWeight: 600,
                  fontFamily: 'var(--ljv-font-mono)',
                  fontSize: '0.75rem',
                  color: 'var(--ljv-text-primary)',
                }}
              >
                <Server style={{ width: 14, height: 14, color: 'var(--ljv-accent-secondary)' }} />
                <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {system}
                </span>
              </div>
            </div>
          </div>

          {/* Timestamps */}
          <div className="ljv-modal-card" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
            <div>
              <span style={{ fontSize: '0.625rem', fontWeight: 700, textTransform: 'uppercase', color: 'var(--ljv-text-dim)' }}>
                Started
              </span>
              <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginTop: 4, fontSize: '0.75rem' }}>
                <Clock style={{ width: 14, height: 14, color: 'var(--ljv-text-dim)' }} />
                <span>{startedTime || 'Not started'}</span>
              </div>
            </div>
            <div>
              <span style={{ fontSize: '0.625rem', fontWeight: 700, textTransform: 'uppercase', color: 'var(--ljv-text-dim)' }}>
                Completed
              </span>
              <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginTop: 4, fontSize: '0.75rem' }}>
                <CheckCircle2 style={{ width: 14, height: 14, color: 'var(--ljv-status-completed)' }} />
                <span>{completedTime || 'Incomplete'}</span>
              </div>
            </div>
          </div>

          {/* Waiting Reason */}
          {waitingReason && (
            <div
              className="ljv-modal-card"
              style={{
                backgroundColor: 'var(--ljv-status-sent-back-bg)',
                borderColor: 'var(--ljv-status-sent-back-border)',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 4,
                  fontSize: '0.6875rem',
                  fontWeight: 700,
                  color: 'var(--ljv-status-sent-back-text)',
                  marginBottom: 4,
                }}
              >
                <Hourglass style={{ width: 14, height: 14 }} />
                <span>Current Waiting Reason</span>
              </div>
              <p style={{ margin: 0, fontSize: '0.75rem', lineHeight: 1.4, color: 'var(--ljv-text-secondary)' }}>
                {waitingReason}
              </p>
            </div>
          )}

          {/* Rejection Reason */}
          {rejectionReason && (
            <div
              className="ljv-modal-card"
              style={{
                backgroundColor: 'var(--ljv-status-rejected-bg)',
                borderColor: 'var(--ljv-status-rejected-border)',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 4,
                  fontSize: '0.6875rem',
                  fontWeight: 700,
                  color: 'var(--ljv-status-rejected-text)',
                  marginBottom: 4,
                }}
              >
                <XCircle style={{ width: 14, height: 14 }} />
                <span>Rejection / Termination Reason</span>
              </div>
              <p style={{ margin: 0, fontSize: '0.75rem', lineHeight: 1.4, color: 'var(--ljv-text-secondary)' }}>
                {rejectionReason}
              </p>
            </div>
          )}

          {/* Transitions */}
          <div>
            <span
              style={{
                fontSize: '0.625rem',
                fontWeight: 700,
                textTransform: 'uppercase',
                letterSpacing: '0.05em',
                color: 'var(--ljv-text-dim)',
                display: 'block',
                marginBottom: 4,
              }}
            >
              Process Transitions
            </span>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
              <div className="ljv-modal-card">
                <span style={{ fontSize: '0.625rem', color: 'var(--ljv-text-muted)', display: 'block' }}>
                  Previous Step:
                </span>
                <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginTop: 4, fontSize: '0.75rem' }}>
                  <ArrowLeft style={{ width: 12, height: 12, color: 'var(--ljv-text-dim)' }} />
                  <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {displayPreviousStep}
                  </span>
                </div>
              </div>

              <div className="ljv-modal-card">
                <span style={{ fontSize: '0.625rem', color: 'var(--ljv-text-muted)', display: 'block' }}>
                  Next Step:
                </span>
                <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginTop: 4, fontSize: '0.75rem' }}>
                  <ArrowRight style={{ width: 12, height: 12, color: 'var(--ljv-status-in-progress)' }} />
                  <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {displayNextStep}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Audit Notes */}
          {notes && (
            <div>
              <span
                style={{
                  fontSize: '0.625rem',
                  fontWeight: 700,
                  textTransform: 'uppercase',
                  letterSpacing: '0.05em',
                  color: 'var(--ljv-text-dim)',
                  display: 'block',
                  marginBottom: 4,
                }}
              >
                Operations Log / Notes
              </span>
              <div
                className="ljv-modal-card"
                style={{
                  fontFamily: 'var(--ljv-font-mono)',
                  fontSize: '0.6875rem',
                  lineHeight: 1.5,
                  color: 'var(--ljv-text-secondary)',
                }}
              >
                {notes}
              </div>
            </div>
          )}

          {/* Clarification History if stage has clarification cycles */}
          {isStage && clarificationHistory && clarificationHistory.length > 0 && (
            <div>
              <span
                style={{
                  fontSize: '0.625rem',
                  fontWeight: 700,
                  textTransform: 'uppercase',
                  letterSpacing: '0.05em',
                  color: 'var(--ljv-text-dim)',
                  display: 'block',
                  marginBottom: 4,
                }}
              >
                Clarification Cycles ({clarificationHistory.length})
              </span>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                {clarificationHistory.map((cycle) => (
                  <div
                    key={cycle.attempt}
                    className="ljv-modal-card"
                    style={{
                      borderLeft: '3px solid var(--ljv-status-sent-back)',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.6875rem' }}>
                      <span style={{ fontWeight: 700, color: 'var(--ljv-text-primary)' }}>
                        Attempt #{cycle.attempt}: {cycle.title}
                      </span>
                      <span style={{ color: 'var(--ljv-text-dim)' }}>{cycle.timestamp}</span>
                    </div>
                    <p style={{ margin: '4px 0', fontSize: '0.75rem', color: 'var(--ljv-text-secondary)' }}>
                      <strong>Reason:</strong> {cycle.reason}
                    </p>
                    {cycle.resolution && (
                      <p style={{ margin: 0, fontSize: '0.75rem', color: 'var(--ljv-status-completed-text)' }}>
                        <strong>Resolution:</strong> {cycle.resolution}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="ljv-modal-footer">
          <button
            type="button"
            onClick={onClose}
            className="ljv-btn"
            style={{
              backgroundColor: 'var(--ljv-bg-surface-elevated)',
              border: '1px solid var(--ljv-border-default)',
              padding: '0.5rem 1rem',
              fontWeight: 600,
            }}
          >
            Close Details
          </button>
        </div>
      </div>
    </div>
  );
};
