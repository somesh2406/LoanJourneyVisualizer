import { useId, useMemo, type ReactNode } from 'react';
import { computeJourneyMetrics, type DurationMetric, type StageMetrics } from '../../core/metrics/metrics';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import { formatDateTime, formatDuration } from '../../utils/format';
import { ErrorState } from '../shared/ErrorState';
import { IconAlert, IconLoop } from '../shared/Icons';
import { ProgressRing } from '../shared/ProgressRing';
import { Root } from '../shared/Root';
import { StatusGlyph } from '../shared/StatusGlyph';
import { useJourneyModel } from '../shared/useJourneyModel';
import { useNow } from '../shared/useNow';
import type { CommonProps, JourneySelection } from '../types';

export interface JourneyInsightsProps extends CommonProps {
  /** Called when a stage row is activated. */
  onSelectionChange?: (selection: JourneySelection) => void;
  title?: string;
}

function Tile({ label, value, sub, tone }: { label: string; value: ReactNode; sub?: ReactNode; tone?: string }) {
  return (
    <div className="ljv-tile" data-tone={tone}>
      <div className="ljv-tile-label">{label}</div>
      <div className="ljv-tile-value">{value}</div>
      {sub && <div className="ljv-tile-sub">{sub}</div>}
    </div>
  );
}

const dur = (d: DurationMetric) => (d.kind === 'unknown' ? undefined : formatDuration(d.ms));

/**
 * Derived, evidence-based insights: progress, elapsed time, time per stage, rework and
 * conformance. Every figure comes from recorded timestamps and events; anything that cannot
 * be measured is shown as "not recorded" rather than estimated. SLA appears only when the
 * process definition declares targets.
 */
export function JourneyInsights(props: JourneyInsightsProps) {
  const uid = useId();
  const reducedMotion = useReducedMotion(props.motion);
  const now = useNow(props.now);
  const { model, validation } = useJourneyModel(props.data, props.onValidationError);
  const format = useMemo(() => ({ ...(props.locale ? { locale: props.locale } : {}), ...(props.timeZone ? { timeZone: props.timeZone } : {}) }), [props.locale, props.timeZone]);
  const m = useMemo(() => (model ? computeJourneyMetrics(model, now) : undefined), [model, now]);

  if (!model || !m) {
    const fb = props.errorFallback;
    return (
      <Root theme={props.theme ?? 'dark'} reducedMotion={reducedMotion} className={props.className} style={props.style}>
        {fb !== undefined ? (typeof fb === 'function' ? fb(validation.errors) : fb) : <ErrorState issues={validation.errors} compact />}
      </Root>
    );
  }

  const measured = m.stages.filter((s): s is StageMetrics & { duration: { kind: 'measured' | 'running'; ms: number } } => s.duration.kind !== 'unknown');
  const maxMs = Math.max(1, ...measured.map((s) => s.duration.ms));
  const segs = model.statuses
    .all()
    .filter((s) => (m.statusCounts[s.id] ?? 0) > 0)
    .map((s) => ({ value: m.statusCounts[s.id] ?? 0, tone: s.tone }));
  const elapsed = dur(m.elapsed);
  const c = m.conformance;

  return (
    <Root theme={props.theme ?? 'dark'} reducedMotion={reducedMotion} className={`ljv-panel ljv-insights${props.className ? ` ${props.className}` : ''}`} style={props.style}>
      <header className="ljv-panel-head">
        <div>
          <h3 className="ljv-panel-title">{props.title ?? 'Journey insights'}</h3>
          <span className="ljv-panel-sub">Derived from recorded events · {m.totalEvents} events</span>
        </div>
      </header>

      <div className="ljv-insights-top">
        <ProgressRing segments={segs} total={m.totalStages} size={84} stroke={7} label={`${m.completedStages}/${m.totalStages}`} sublabel="stages" />
        <div className="ljv-status-counts" role="list" aria-label="Stages by status">
          {model.statuses
            .all()
            .filter((s) => (m.statusCounts[s.id] ?? 0) > 0)
            .map((s) => (
              <span key={s.id} role="listitem" className="ljv-status-count">
                <StatusGlyph status={s} size={13} />
                <span>{s.label}</span>
                <strong className="ljv-mono">{m.statusCounts[s.id]}</strong>
              </span>
            ))}
        </div>
      </div>

      <div className="ljv-tiles">
        <Tile
          label={m.elapsed.kind === 'running' ? 'Elapsed so far' : 'Total elapsed'}
          value={elapsed ?? <span className="ljv-muted">Not recorded</span>}
          sub={m.firstEventAt ? `since ${formatDateTime(m.firstEventAt, format)}` : undefined}
        />
        <Tile
          label="Longest completed stage"
          value={m.longestStage && m.longestStage.duration.kind !== 'unknown' ? formatDuration(m.longestStage.duration.ms) : <span className="ljv-muted">—</span>}
          sub={m.longestStage ? m.longestStage.name : `${m.measuredStageCount} stages with timings`}
        />
        <Tile
          label="Rework"
          tone={m.rework.totalCycles ? 'rework' : undefined}
          value={m.rework.totalCycles}
          sub={m.rework.totalCycles ? `${m.rework.openCycles} open · ${m.rework.stagesWithRework.length} ${m.rework.stagesWithRework.length === 1 ? 'stage' : 'stages'}` : 'No clarification cycles'}
        />
        <Tile
          label="Path conformance"
          tone={c.deviations.length ? 'warning' : undefined}
          value={c.recordedTransitions ? `${c.conformingTransitions}/${c.recordedTransitions}` : <span className="ljv-muted">—</span>}
          sub={c.recordedTransitions ? (c.deviations.length ? `${c.deviations.length} undeclared ${c.deviations.length === 1 ? 'transition' : 'transitions'}` : 'All transitions as defined') : 'No transitions recorded'}
        />
        {m.reportedProgress !== undefined && <Tile label="Reported progress" value={`${Math.round(m.reportedProgress)}%`} sub="as supplied by the source system" />}
      </div>

      <section className="ljv-section" aria-labelledby={`${uid}-time`}>
        <h4 className="ljv-section-title" id={`${uid}-time`}>
          Time in stage
        </h4>
        {measured.length === 0 ? (
          <p className="ljv-empty">No stage has both a start and an end time yet.</p>
        ) : (
          <table className="ljv-bars">
            <caption className="ljv-sr-only">Time spent in each stage. Running stages are measured until now.</caption>
            <thead className="ljv-sr-only">
              <tr>
                <th scope="col">Stage</th>
                <th scope="col">Duration</th>
                <th scope="col">Status</th>
              </tr>
            </thead>
            <tbody>
              {measured.map((s) => {
                const stage = model.stageById.get(s.stageId)!;
                const ms = s.duration.ms;
                return (
                  <tr key={s.stageId} data-running={s.duration.kind === 'running' || undefined}>
                    <th scope="row">
                      <button type="button" className="ljv-link-btn" onClick={() => props.onSelectionChange?.({ kind: 'stage', stageId: s.stageId })} disabled={!props.onSelectionChange}>
                        {stage.def.shortName ?? s.name}
                      </button>
                    </th>
                    <td className="ljv-bar-cell">
                      <span className="ljv-bar-track" data-tip={`${s.name}: ${formatDuration(ms)}${s.duration.kind === 'running' ? ' (running)' : ''}`}>
                        <span className="ljv-bar" style={{ width: `${Math.max(1.5, (ms / maxMs) * 100)}%` }} />
                      </span>
                    </td>
                    <td className="ljv-bar-value ljv-mono">
                      {formatDuration(ms)}
                      {s.duration.kind === 'running' && <span className="ljv-muted"> · running</span>}
                      <span className="ljv-sr-only">, {stage.status.label}</span>
                      {s.attempts > 1 && (
                        <span className="ljv-chip ljv-chip--rework" title={`${s.attempts} attempts`}>
                          ×{s.attempts}
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
        {measured.length > 0 && measured.length < m.stages.length && (
          <p className="ljv-footnote">
            {m.stages.length - measured.length} of {m.stages.length} stages have no recorded start and end time and are not shown.
          </p>
        )}
      </section>

      {m.sla.withTarget > 0 && (
        <section className="ljv-section" aria-labelledby={`${uid}-sla`}>
          <h4 className="ljv-section-title" id={`${uid}-sla`}>
            SLA
          </h4>
          <div className="ljv-sla-row">
            <span className="ljv-sla ljv-sla--within">{m.sla.within} within target</span>
            <span className="ljv-sla ljv-sla--at-risk">{m.sla.atRisk} at risk</span>
            <span className="ljv-sla ljv-sla--breached">{m.sla.breached} breached</span>
          </div>
          <ul className="ljv-list ljv-list--plain">
            {m.stages
              .filter((s) => s.sla && s.sla.state !== 'unknown' && s.sla.state !== 'within')
              .map((s) => (
                <li key={s.stageId} className="ljv-sla-item">
                  <IconAlert size={13} />
                  <span>{s.name}</span>
                  <span className={`ljv-sla ljv-sla--${s.sla!.state}`}>
                    {s.sla!.state === 'breached' ? `+${formatDuration((s.sla!.overByMinutes ?? 0) * 60000)}` : 'at risk'}
                  </span>
                  <span className="ljv-muted">target {formatDuration(s.sla!.target.targetMinutes * 60000)}</span>
                </li>
              ))}
          </ul>
        </section>
      )}

      {m.rework.reasons.length > 0 && (
        <section className="ljv-section" aria-labelledby={`${uid}-rework`}>
          <h4 className="ljv-section-title" id={`${uid}-rework`}>
            Rework reasons
          </h4>
          <ol className="ljv-reasons">
            {m.rework.reasons.map((r) => (
              <li key={r.cycleId}>
                <span className="ljv-reason-head">
                  <IconLoop size={12} />
                  {model.stageById.get(r.stageId)?.def.name} · #{r.attempt}
                  <span className="ljv-muted"> · {r.status}</span>
                </span>
                <p>{r.reason}</p>
                {r.resolution && <p className="ljv-muted">Resolution: {r.resolution}</p>}
              </li>
            ))}
          </ol>
        </section>
      )}

      {(c.deviations.length > 0 || c.skippedStages.length > 0) && (
        <section className="ljv-section" aria-labelledby={`${uid}-conf`}>
          <h4 className="ljv-section-title" id={`${uid}-conf`}>
            Path deviations
          </h4>
          <ul className="ljv-list ljv-list--plain">
            {c.deviations.map((d) => (
              <li key={`${d.from}-${d.to}`}>
                {model.stageById.get(d.from)?.def.name} → {model.stageById.get(d.to)?.def.name}
                {d.count > 1 && <span className="ljv-muted"> ×{d.count}</span>}
                <span className="ljv-muted"> · not declared in the process definition</span>
              </li>
            ))}
            {c.skippedStages.map((id) => (
              <li key={`skip-${id}`}>
                {model.stageById.get(id)?.def.name} <span className="ljv-muted">· skipped</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </Root>
  );
}
