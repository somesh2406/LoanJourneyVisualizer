import type { ReactNode } from 'react';
import type { JourneyModel } from '../../core/model/model';
import { activityNeighbours, stageNeighbours, systemName } from '../../core/model/model';
import { stageDurationMetric } from '../../core/metrics/metrics';
import { formatDateTime, formatDuration, type FormatOptions } from '../../utils/format';
import { IconAlert, IconLoop, SystemIconGlyph } from '../shared/Icons';
import { StatusBadge } from '../shared/StatusGlyph';

export interface SummaryContentProps {
  model: JourneyModel;
  format: FormatOptions;
  now: number;
  onSelectStage?: (stageId: string) => void;
  showMetadata?: boolean;
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="ljv-fact">
      <dt>{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

/** Plain-language answer to "where is it, who has it, why is it waiting, what is next". */
export function SummaryContent({ model, format, now, onSelectStage, showMetadata = true }: SummaryContentProps) {
  const cur = model.current;
  const stage = cur ? model.stageById.get(cur.stageId) : undefined;
  const activity = cur?.activityId && stage ? model.activityByKey.get(`${stage.id}/${cur.activityId}`) : undefined;
  const status = activity?.status ?? stage?.status ?? model.overall;
  const owner = activity?.state?.owner ?? stage?.state?.owner;
  const sysId = activity?.systemId ?? stage?.systemId;
  const sys = sysId ? model.systems.get(sysId) : undefined;
  const waiting = cur?.waitingReason ?? activity?.state?.waitingReason ?? stage?.state?.waitingReason;
  const n = stage ? stageNeighbours(model, stage) : {};
  const an = activity ? activityNeighbours(model, activity) : {};
  const previous = cur?.previousLabel ?? an.previous ?? n.previous;
  const next = cur?.nextLabel ?? an.next ?? n.next;
  const started = activity?.state?.startedAt ?? stage?.state?.startedAt;
  const running = stage ? stageDurationMetric(model, stage.id, now) : undefined;
  const cycles = model.reworkCycles;
  const lastCycle = cycles[cycles.length - 1];
  const complete = model.finished && model.overall.tone === 'success';
  const rejected = model.rejection ?? (model.overall.tone === 'danger' ? { stageId: stage?.id ?? '' } : null);

  if (!stage) {
    const first = model.stages[0];
    return (
      <div className="ljv-summary">
        <p className="ljv-summary-lead">
          Nothing has been recorded for this journey yet.
          {first ? (
            <>
              {' '}
              The first expected step is <strong>{first.def.name}</strong> ({first.lane.name}).
            </>
          ) : null}
        </p>
        {showMetadata && <Metadata model={model} />}
      </div>
    );
  }

  return (
    <div className="ljv-summary">
      <div className="ljv-summary-head">
        <div>
          <div className="ljv-overline">{complete ? 'Completed at' : rejected ? 'Terminated at' : 'Currently at'}</div>
          <div className="ljv-summary-where">
            {onSelectStage ? (
              <button type="button" className="ljv-link-btn" onClick={() => onSelectStage(stage.id)}>
                {stage.def.name}
              </button>
            ) : (
              stage.def.name
            )}
            {activity && (
              <>
                <span className="ljv-summary-sep" aria-hidden="true">›</span>
                <span>{activity.def.name}</span>
              </>
            )}
          </div>
        </div>
        <StatusBadge status={status} />
      </div>

      {rejected && model.rejection?.reason && (
        <div className="ljv-callout ljv-callout--danger" role="note">
          <IconAlert size={16} />
          <div>
            <strong>Rejected{model.rejection.by ? ` by ${model.rejection.by.name}` : ''}{model.rejection.at ? ` · ${formatDateTime(model.rejection.at, format)}` : ''}</strong>
            <p>{model.rejection.reason}</p>
          </div>
        </div>
      )}

      <dl className="ljv-facts">
        <Fact label="Handled by">{owner ? `${owner.name}${owner.role && owner.role !== owner.name ? ` · ${owner.role}` : ''}` : (activity ? model.laneById.get(activity.laneId) : stage.lane)?.def.role ?? stage.lane.name}</Fact>
        <Fact label="System">
          {sys ? (
            <span className="ljv-inline-sys">
              <SystemIconGlyph icon={sys.icon} size={14} />
              {sys.name}
            </span>
          ) : (
            systemName(model, sysId) ?? <span className="ljv-muted">Not recorded</span>
          )}
        </Fact>
        {!complete && !rejected && <Fact label="Waiting for">{waiting ?? <span className="ljv-muted">No reason recorded</span>}</Fact>}
        {!complete && !rejected && (
          <Fact label="In this step since">
            {started ? (
              <>
                {formatDateTime(started, format)}
                {running?.kind === 'running' && <span className="ljv-muted"> · {formatDuration(running.ms)}</span>}
              </>
            ) : (
              <span className="ljv-muted">Start time not recorded</span>
            )}
          </Fact>
        )}
        <Fact label="Previous step">{previous ?? <span className="ljv-muted">—</span>}</Fact>
        <Fact label={complete || rejected ? 'Outcome' : 'Next expected step'}>{next ?? (complete ? 'Journey complete' : <span className="ljv-muted">—</span>)}</Fact>
      </dl>

      {cycles.length > 0 && lastCycle && (
        <div className="ljv-callout ljv-callout--rework" role="note">
          <IconLoop size={16} />
          <div>
            <strong>
              Sent back {cycles.length} {cycles.length === 1 ? 'time' : 'times'}
              {lastCycle.status === 'requested' && !model.finished ? ' · awaiting resubmission' : ''}
            </strong>
            <p>
              Latest (#{lastCycle.attempt}): {lastCycle.reason}
            </p>
          </div>
        </div>
      )}
      {showMetadata && <Metadata model={model} />}
    </div>
  );
}

function Metadata({ model }: { model: JourneyModel }) {
  const d = model.data.definition;
  const stage = model.current ? model.stageById.get(model.current.stageId) : undefined;
  return (
    <dl className="ljv-meta-grid" aria-label="Process model">
      <div>
        <dt>Process</dt>
        <dd>
          {d.name} <span className="ljv-mono">v{d.version}</span>
        </dd>
      </div>
      <div>
        <dt>Model</dt>
        <dd>
          {model.stages.length} stages · {model.lanes.length} lanes
        </dd>
      </div>
      <div>
        <dt>Active lane</dt>
        <dd>{stage && !model.finished ? stage.lane.name : '—'}</dd>
      </div>
      <div>
        <dt>Position</dt>
        <dd>{stage ? `Stage ${stage.index + 1} of ${model.stages.length}` : '—'}</dd>
      </div>
    </dl>
  );
}
