import { useMemo, useRef, useState, type CSSProperties } from 'react';
import type { JourneyModel } from '../../core/model/model';
import { systemName } from '../../core/model/model';
import { computeJourneyMetrics, stageDurationMetric } from '../../core/metrics/metrics';
import { formatDuration, formatTime, type FormatOptions } from '../../utils/format';
import { DetailsDialog } from '../details/DetailsDialog';
import { IconArrowRight, IconChevronDown, IconLoop } from '../shared/Icons';
import { Root, type ThemeMode } from '../shared/Root';
import { activityInfo, resolveSelection, selectionKey, stageInfo } from '../shared/selection';
import { StatusBadge, StatusGlyph } from '../shared/StatusGlyph';
import type { JourneySelection, LoanJourneyVisualizerProps } from '../types';

export interface JourneyCompactProps extends Pick<LoanJourneyVisualizerProps, 'detailsMode' | 'selection' | 'defaultSelection' | 'onSelectionChange' | 'onStageSelect' | 'onActivitySelect' | 'ariaLabel'> {
  model: JourneyModel;
  theme: ThemeMode;
  reducedMotion: boolean;
  format: FormatOptions;
  now: number;
  className?: string | undefined;
  style?: CSSProperties | undefined;
}

/** Vertical journey for narrow containers. Same semantics as the canvas, one column. */
export function JourneyCompact(p: JourneyCompactProps) {
  const { model, format } = p;
  const metrics = useMemo(() => computeJourneyMetrics(model, p.now), [model, p.now]);
  const [open, setOpen] = useState<Set<string>>(() => new Set(model.current ? [model.current.stageId] : []));
  const controlled = p.selection !== undefined;
  const [inner, setInner] = useState<JourneySelection | null>(p.defaultSelection ?? null);
  const selection = resolveSelection(model, controlled ? p.selection : inner);
  const selKey = selectionKey(selection);
  const returnFocusRef = useRef<HTMLElement | null>(null);

  const select = (sel: JourneySelection | null, el?: HTMLElement) => {
    if (el) returnFocusRef.current = el;
    if (!controlled) setInner(sel);
    p.onSelectionChange?.(sel);
    if (sel && sel.kind !== 'activity') {
      const i = stageInfo(model, sel.stageId);
      if (i) p.onStageSelect?.(i);
    } else if (sel?.kind === 'activity') {
      const i = activityInfo(model, sel.stageId, sel.activityId);
      if (i) p.onActivitySelect?.(i);
    }
  };

  return (
    <Root theme={p.theme} reducedMotion={p.reducedMotion} className={`ljv-compact${p.className ? ` ${p.className}` : ''}`} style={p.style}>
      <header className="ljv-compact-head">
        <div>
          <div className="ljv-overline">{model.data.context?.reference ?? model.data.execution.instanceId}</div>
          <h3 className="ljv-compact-title">{model.data.context?.title ?? model.data.definition.name}</h3>
        </div>
        <div className="ljv-compact-stats">
          <StatusBadge status={model.overall} size="sm" />
          <span className="ljv-compact-count">
            {metrics.completedStages}/{metrics.totalStages} stages
          </span>
        </div>
      </header>
      <ol className="ljv-vlist" aria-label={p.ariaLabel ?? 'Journey stages'}>
        {model.stages.map((s, i) => {
          const prevLane = model.stages[i - 1]?.lane.id;
          const handoff = i > 0 && prevLane !== s.lane.id;
          const d = stageDurationMetric(model, s.id, p.now);
          const isOpen = open.has(s.id);
          const end = s.isRejectionPoint;
          const when = formatTime(s.state?.completedAt ?? s.state?.startedAt, format);
          return (
            <li key={s.id} className="ljv-vstage" data-tone={s.status.tone} data-current={(s.isCurrent && !(model.finished && model.overall.tone === 'success')) || undefined} data-unreachable={s.unreachable || undefined} style={s.lane.def.accent ? ({ '--lane-accent': s.lane.def.accent } as CSSProperties) : undefined}>
              {handoff && (
                <div className="ljv-vhandoff">
                  <IconArrowRight size={11} /> {s.lane.name}
                </div>
              )}
              <div className="ljv-vrow">
                <span className="ljv-vrail" aria-hidden="true">
                  <StatusGlyph status={s.status} size={18} />
                </span>
                <button
                  type="button"
                  className="ljv-vmain"
                  aria-pressed={selKey === s.id}
                  aria-label={`Stage ${i + 1}: ${s.def.name}, ${s.status.label}, ${s.lane.name}${s.isCurrent ? ', current' : ''}`}
                  onClick={(e) => select({ kind: 'stage', stageId: s.id }, e.currentTarget)}
                >
                  <span className="ljv-vtop">
                    <span className="ljv-node-index">{String(i + 1).padStart(2, '0')}</span>
                    <span className="ljv-vname">{s.def.name}</span>
                    {s.isCurrent && !model.finished && <span className="ljv-chip ljv-chip--active">Now</span>}
                    {s.attempts > 1 && (
                      <span className="ljv-chip ljv-chip--rework">
                        <IconLoop size={10} />×{s.attempts}
                      </span>
                    )}
                  </span>
                  <span className="ljv-vmeta">
                    {s.unreachable ? 'Not reached' : s.status.label}
                    {when ? ` · ${when}` : ''}
                    {d.kind !== 'unknown' ? ` · ${formatDuration(d.ms)}` : ''}
                    {` · ${systemName(model, s.systemId, true) ?? s.lane.name}`}
                  </span>
                  {s.isCurrent && !model.finished && (s.state?.waitingReason ?? model.current?.waitingReason) && <span className="ljv-vwait">Waiting: {model.current?.waitingReason ?? s.state?.waitingReason}</span>}
                </button>
                {s.activities.length > 0 && (
                  <button type="button" className="ljv-icon-btn ljv-icon-btn--sm" aria-expanded={isOpen} aria-label={`${isOpen ? 'Hide' : 'Show'} ${s.activities.length} activities`} onClick={() => setOpen((prev) => { const n = new Set(prev); if (n.has(s.id)) n.delete(s.id); else n.add(s.id); return n; })}>
                    <IconChevronDown size={14} className={isOpen ? 'ljv-rot180' : undefined} />
                  </button>
                )}
              </div>
              {isOpen && s.activities.length > 0 && (
                <ul className="ljv-vacts">
                  {s.activities.map((a) => (
                    <li key={a.key}>
                      <button type="button" className="ljv-vact" data-current={a.isCurrent || undefined} aria-pressed={selKey === a.key} onClick={(e) => select({ kind: 'activity', stageId: s.id, activityId: a.id }, e.currentTarget)}>
                        <StatusGlyph status={a.status} size={13} />
                        <span>{a.def.name}</span>
                        {a.attempts > 1 && <span className="ljv-act-attempt">×{a.attempts}</span>}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              {s.reworkCycles.length > 0 && (
                <button type="button" className="ljv-vrework" onClick={(e) => select({ kind: 'rework', stageId: s.id }, e.currentTarget)}>
                  <IconLoop size={13} />
                  <span>
                    Sent back {s.reworkCycles.length}× {s.reworkCycles[0]?.returnTo?.laneId ? `to ${model.laneById.get(s.reworkCycles[0].returnTo.laneId)?.name}` : ''}
                    <em>{s.reworkCycles[s.reworkCycles.length - 1]!.status === 'requested' && !model.finished ? ' · awaiting resubmission' : ''}</em>
                  </span>
                </button>
              )}
              {end && model.rejection?.reason && (
                <div className="ljv-vterminal" role="note">
                  <strong>Journey terminated</strong> {model.rejection.reason}
                </div>
              )}
            </li>
          );
        })}
      </ol>
      {(p.detailsMode ?? 'modal') === 'modal' && (
        <DetailsDialog model={model} selection={selection} onClose={() => select(null)} onNavigate={(sel) => select(sel)} format={format} now={p.now} theme={p.theme} reducedMotion={p.reducedMotion} returnFocusRef={returnFocusRef} />
      )}
    </Root>
  );
}
