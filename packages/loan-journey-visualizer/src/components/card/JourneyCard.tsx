import { useMemo, type CSSProperties } from 'react';
import type { JourneyModel } from '../../core/model/model';
import { systemName } from '../../core/model/model';
import { computeJourneyMetrics } from '../../core/metrics/metrics';
import { formatDateTime, formatMoney, type FormatOptions } from '../../utils/format';
import { IconArrowRight, IconLoop } from '../shared/Icons';
import { ProgressRing } from '../shared/ProgressRing';
import { Root, type ThemeMode } from '../shared/Root';
import { StatusBadge } from '../shared/StatusGlyph';

export interface JourneyCardProps {
  model: JourneyModel;
  theme: ThemeMode;
  reducedMotion: boolean;
  format: FormatOptions;
  now: number;
  onOpen: () => void;
  className?: string | undefined;
  style?: CSSProperties | undefined;
}

/** Dashboard-sized summary. Shows progression and status without shrinking the canvas. */
export function JourneyCard({ model, theme, reducedMotion, format, now, onOpen, className, style }: JourneyCardProps) {
  const metrics = useMemo(() => computeJourneyMetrics(model, now), [model, now]);
  const ctx = model.data.context;
  const cur = model.current;
  const stage = cur ? model.stageById.get(cur.stageId) : undefined;
  const activity = cur?.activityId && stage ? model.activityByKey.get(`${stage.id}/${cur.activityId}`) : undefined;
  const owner = activity?.state?.owner ?? stage?.state?.owner;
  const waiting = cur?.waitingReason ?? activity?.state?.waitingReason ?? stage?.state?.waitingReason;
  const segs = model.statuses.all().filter((s) => (metrics.statusCounts[s.id] ?? 0) > 0).map((s) => ({ value: metrics.statusCounts[s.id] ?? 0, tone: s.tone }));
  const complete = model.finished && model.overall.tone === 'success';

  return (
    <Root theme={theme} reducedMotion={reducedMotion} className={`ljv-card${className ? ` ${className}` : ''}`} style={style}>
      <article className="ljv-card-inner" aria-label={`${ctx?.title ?? model.data.definition.name} journey summary`}>
        <header className="ljv-card-head">
          <div className="ljv-card-ids">
            <span className="ljv-mono">{ctx?.reference ?? model.data.execution.instanceId}</span>
            {ctx?.product && <span className="ljv-card-dot">{ctx.product}</span>}
          </div>
          <StatusBadge status={model.overall} size="sm" />
        </header>
        <h3 className="ljv-card-title">{ctx?.title ?? model.data.definition.name}</h3>
        {(ctx?.amount || ctx?.unit) && (
          <div className="ljv-card-sub">{[ctx?.amount ? formatMoney(ctx.amount.value, ctx.amount.currency, format) : undefined, ctx?.unit].filter(Boolean).join(' · ')}</div>
        )}
        <div className="ljv-card-body">
          <ProgressRing segments={segs} total={metrics.totalStages} size={64} stroke={6} label={`${metrics.completedStages}/${metrics.totalStages}`} sublabel="stages" />
          <div className="ljv-card-now">
            <div className="ljv-overline">{complete ? 'Completed' : model.overall.tone === 'danger' ? 'Terminated at' : stage ? 'Currently at' : 'Not started'}</div>
            <div className="ljv-card-where">
              {stage ? stage.def.name : model.stages[0]?.def.name ?? '—'}
              {activity && <span className="ljv-muted"> › {activity.def.name}</span>}
            </div>
            {stage && (
              <div className="ljv-card-meta">
                {[owner?.name ?? stage.lane.def.role ?? stage.lane.name, systemName(model, activity?.systemId ?? stage.systemId, true)].filter(Boolean).join(' · ')}
              </div>
            )}
            {model.rejection?.reason ? (
              <div className="ljv-card-reason ljv-card-reason--danger">{model.rejection.reason}</div>
            ) : waiting && !model.finished ? (
              <div className="ljv-card-reason">Waiting: {waiting}</div>
            ) : null}
          </div>
        </div>
        <div className="ljv-strip" aria-hidden="true">
          {model.stages.map((s) => (
            <span key={s.id} className="ljv-strip-seg" data-tone={s.status.tone} data-current={(s.isCurrent && !complete) || undefined} data-rework={s.reworkCycles.length > 0 || undefined} title={`${s.def.name}: ${s.status.label}`} />
          ))}
        </div>
        <ol className="ljv-sr-only" aria-label="Stages">
          {model.stages.map((s) => (
            <li key={s.id}>
              {s.def.name}: {s.status.label}
              {s.isCurrent ? ' (current)' : ''}
            </li>
          ))}
        </ol>
        <div className="ljv-strip-labels" aria-hidden="true">
          <span>{model.stages[0]?.def.shortName ?? model.stages[0]?.def.name}</span>
          <span>{model.stages[model.stages.length - 1]?.def.shortName ?? model.stages[model.stages.length - 1]?.def.name}</span>
        </div>
        <footer className="ljv-card-foot">
          <div className="ljv-card-tags">
            {metrics.rework.totalCycles > 0 && (
              <span className="ljv-chip ljv-chip--rework">
                <IconLoop size={11} /> {metrics.rework.totalCycles} rework
              </span>
            )}
            {model.data.execution.updatedAt && <span className="ljv-muted">Updated {formatDateTime(model.data.execution.updatedAt, format)}</span>}
          </div>
          <button type="button" className="ljv-btn ljv-btn--primary" onClick={onOpen}>
            Open journey <IconArrowRight size={14} />
          </button>
        </footer>
      </article>
    </Root>
  );
}
