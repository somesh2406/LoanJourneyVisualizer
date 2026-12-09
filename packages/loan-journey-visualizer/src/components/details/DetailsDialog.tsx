import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import type { ActivityModel, EventModel, JourneyModel, ReworkCycleModel, StageModel } from '../../core/model/model';
import { activityNeighbours, stageNeighbours, systemName } from '../../core/model/model';
import { activityDuration, computeJourneyMetrics, stageDurationMetric, type DurationMetric } from '../../core/metrics/metrics';
import { formatDateTime, formatDuration, type FormatOptions } from '../../utils/format';
import { Dialog } from '../shared/Dialog';
import { IconAlert, IconArrowRight, IconBot, IconChevronLeft, IconChevronRight, IconClock, IconLoop, IconUser, SystemIconGlyph } from '../shared/Icons';
import type { ThemeMode } from '../shared/Root';
import { StatusBadge, StatusGlyph } from '../shared/StatusGlyph';
import type { JourneySelection } from '../types';

export interface DetailsDialogProps {
  model: JourneyModel;
  selection: JourneySelection | null;
  onClose: () => void;
  onNavigate: (selection: JourneySelection) => void;
  format: FormatOptions;
  now: number;
  theme: ThemeMode;
  reducedMotion: boolean;
  returnFocusRef: { current: HTMLElement | null };
  /** Portal target; see `DialogProps.container`. */
  container?: Element | null | undefined;
}

type Tab = 'overview' | 'activities' | 'rework' | 'events';

function Fact({ label, children, wide }: { label: string; children: ReactNode; wide?: boolean }) {
  return (
    <div className={`ljv-fact${wide ? ' ljv-fact--wide' : ''}`}>
      <dt>{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

const muted = (t: string) => <span className="ljv-muted">{t}</span>;

function durationText(d: DurationMetric): ReactNode {
  if (d.kind === 'measured') return formatDuration(d.ms);
  if (d.kind === 'running') return (
    <>
      {formatDuration(d.ms)} <span className="ljv-muted">running</span>
    </>
  );
  return muted('Not recorded');
}

function ActorText({ name, role, automated }: { name: string; role?: string | undefined; automated?: boolean | undefined }) {
  return (
    <span className="ljv-actor">
      {automated ? <IconBot size={13} /> : <IconUser size={13} />}
      {name}
      {role && role !== name && <span className="ljv-muted"> · {role}</span>}
    </span>
  );
}

export function DetailsDialog(p: DetailsDialogProps) {
  const { model, selection } = p;
  const stage = selection ? model.stageById.get(selection.stageId) : undefined;
  const activity = selection?.kind === 'activity' && stage ? model.activityByKey.get(`${stage.id}/${selection.activityId}`) : undefined;
  const open = !!stage;

  // Keep the last content while the dialog animates out.
  const last = useRef<{ stage: StageModel; activity?: ActivityModel | undefined } | null>(null);
  if (stage) last.current = { stage, activity };
  const s = stage ?? last.current?.stage;
  const a = stage ? activity : last.current?.activity;

  const [tab, setTab] = useState<Tab>('overview');
  const selKey = selection ? `${selection.kind}:${selection.stageId}:${selection.kind === 'activity' ? selection.activityId : ''}` : '';
  useEffect(() => {
    if (selection?.kind === 'rework') setTab('rework');
    else setTab('overview');
  }, [selKey, selection?.kind]);

  if (!s) return null;
  const subject = a ?? s;
  const status = subject.status;
  const stageIdx = s.index;
  const prevStage = model.stages[stageIdx - 1];
  const nextStage = model.stages[stageIdx + 1];

  const title = a ? a.def.name : s.def.name;
  const subtitle = (
    <span className="ljv-dialog-crumbs">
      {a ? (
        <>
          <button type="button" className="ljv-link-btn" onClick={() => p.onNavigate({ kind: 'stage', stageId: s.id })}>
            {s.def.name}
          </button>
          <span aria-hidden="true">›</span>
          <span>Activity {a.index + 1} of {s.activities.length}</span>
        </>
      ) : (
        <span>
          Stage {s.index + 1} of {model.stages.length} · {s.lane.name}
        </span>
      )}
    </span>
  );

  const footer = (
    <div className="ljv-dialog-nav">
      {a ? (
        <>
          <NavBtn dir="prev" label={s.activities[a.index - 1]?.def.name} onClick={() => p.onNavigate({ kind: 'activity', stageId: s.id, activityId: s.activities[a.index - 1]!.id })} />
          <NavBtn dir="next" label={s.activities[a.index + 1]?.def.name} onClick={() => p.onNavigate({ kind: 'activity', stageId: s.id, activityId: s.activities[a.index + 1]!.id })} />
        </>
      ) : (
        <>
          <NavBtn dir="prev" label={prevStage?.def.name} onClick={() => p.onNavigate({ kind: 'stage', stageId: prevStage!.id })} />
          <NavBtn dir="next" label={nextStage?.def.name} onClick={() => p.onNavigate({ kind: 'stage', stageId: nextStage!.id })} />
        </>
      )}
    </div>
  );

  return (
    <Dialog
      open={open}
      onClose={p.onClose}
      title={title}
      subtitle={subtitle}
      accessory={<StatusBadge status={status} />}
      footer={footer}
      theme={p.theme}
      reducedMotion={p.reducedMotion}
      returnFocusRef={p.returnFocusRef}
      className="ljv-details"
      container={p.container}
    >
      {a ? <ActivityBody model={model} stage={s} activity={a} format={p.format} now={p.now} /> : <StageBody model={model} stage={s} tab={tab} setTab={setTab} format={p.format} now={p.now} onNavigate={p.onNavigate} />}
    </Dialog>
  );
}

function NavBtn({ dir, label, onClick }: { dir: 'prev' | 'next'; label: string | undefined; onClick: () => void }) {
  if (!label) return <span />;
  return (
    <button type="button" className={`ljv-nav-btn ljv-nav-btn--${dir}`} onClick={onClick} aria-label={`${dir === 'prev' ? 'Previous' : 'Next'}: ${label}`}>
      {dir === 'prev' && <IconChevronLeft size={15} />}
      <span>
        <span className="ljv-nav-dir">{dir === 'prev' ? 'Previous' : 'Next'}</span>
        <span className="ljv-nav-label">{label}</span>
      </span>
      {dir === 'next' && <IconChevronRight size={15} />}
    </button>
  );
}

function Tabs({ tabs, tab, setTab, id }: { tabs: Array<[Tab, string, number?]>; tab: Tab; setTab: (t: Tab) => void; id: string }) {
  const onKey = (e: KeyboardEvent) => {
    const i = tabs.findIndex(([t]) => t === tab);
    const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    const next = tabs[(i + d + tabs.length) % tabs.length]![0];
    setTab(next);
    requestAnimationFrame(() => document.getElementById(`${id}-${next}`)?.focus());
  };
  return (
    <div className="ljv-tabs" role="tablist" aria-label="Details sections" onKeyDown={onKey}>
      {tabs.map(([t, label, count]) => (
        <button key={t} id={`${id}-${t}`} type="button" role="tab" aria-selected={tab === t} aria-controls={`${id}-panel`} tabIndex={tab === t ? 0 : -1} className="ljv-tab" onClick={() => setTab(t)}>
          {label}
          {count !== undefined && <span className="ljv-tab-count">{count}</span>}
        </button>
      ))}
    </div>
  );
}

function SystemCard({ model, id }: { model: JourneyModel; id: string | undefined }) {
  if (!id) return null;
  const sys = model.systems.get(id);
  if (!sys) return null;
  return (
    <div className="ljv-sys-card">
      <span className="ljv-sys-icon">
        <SystemIconGlyph icon={sys.icon} size={18} />
      </span>
      <div>
        <div className="ljv-sys-name">{sys.name}</div>
        {sys.category && <div className="ljv-overline">{sys.category}</div>}
        {sys.description && <p>{sys.description}</p>}
      </div>
    </div>
  );
}

function StageBody({ model, stage, tab, setTab, format, now, onNavigate }: { model: JourneyModel; stage: StageModel; tab: Tab; setTab: (t: Tab) => void; format: FormatOptions; now: number; onNavigate: (s: JourneySelection) => void }) {
  const id = useId();
  const st = stage.state;
  const n = stageNeighbours(model, stage);
  const metrics = useMemo(() => computeJourneyMetrics(model, now), [model, now]);
  const m = metrics.stages[stage.index];
  const tabs: Array<[Tab, string, number?]> = [['overview', 'Overview']];
  if (stage.activities.length) tabs.push(['activities', 'Activities', stage.activities.length]);
  if (stage.reworkCycles.length) tabs.push(['rework', 'Rework', stage.reworkCycles.length]);
  tabs.push(['events', 'Events', stage.events.length]);
  const active = tabs.some(([t]) => t === tab) ? tab : 'overview';
  const rejection = model.rejection?.stageId === stage.id ? model.rejection : undefined;
  const rejectionReason = st?.rejectionReason ?? rejection?.reason;

  return (
    <>
      <Tabs tabs={tabs} tab={active} setTab={setTab} id={id} />
      <div id={`${id}-panel`} role="tabpanel" aria-labelledby={`${id}-${active}`} className="ljv-tabpanel" tabIndex={0}>
        {active === 'overview' && (
          <>
            {stage.def.description && <p className="ljv-desc">{stage.def.description}</p>}
            {rejectionReason && (
              <div className="ljv-callout ljv-callout--danger" role="note">
                <IconAlert size={16} />
                <div>
                  <strong>Rejection reason{rejection?.by ? ` · ${rejection.by.name}` : ''}</strong>
                  <p>{rejectionReason}</p>
                </div>
              </div>
            )}
            {st?.waitingReason && !stage.status.terminal && (
              <div className="ljv-callout ljv-callout--active" role="note">
                <IconClock size={16} />
                <div>
                  <strong>Waiting for</strong>
                  <p>{st.waitingReason}</p>
                </div>
              </div>
            )}
            {stage.unreachable && (
              <div className="ljv-callout" role="note">
                <IconAlert size={16} />
                <div>
                  <strong>Not reached</strong>
                  <p>The journey was terminated before this stage.</p>
                </div>
              </div>
            )}
            <dl className="ljv-facts">
              <Fact label="Status">
                <span className="ljv-inline-status">
                  <StatusGlyph status={stage.status} size={14} />
                  {stage.status.label}
                  {stage.statusSource === 'events' && <span className="ljv-muted"> (from events)</span>}
                </span>
              </Fact>
              <Fact label="Lane">
                {stage.lane.name}
                {stage.lane.def.role && <span className="ljv-muted"> · {stage.lane.def.role}</span>}
              </Fact>
              <Fact label="Owner">{st?.owner ? <ActorText {...st.owner} /> : muted('Not assigned')}</Fact>
              <Fact label="System">{systemName(model, stage.systemId) ?? muted('Not recorded')}</Fact>
              <Fact label="Started">{formatDateTime(st?.startedAt, format) ?? muted('Not recorded')}</Fact>
              <Fact label="Completed">{formatDateTime(st?.completedAt, format) ?? muted(stage.status.terminal ? 'Not recorded' : '—')}</Fact>
              <Fact label="Duration">{durationText(stageDurationMetric(model, stage.id, now))}</Fact>
              <Fact label="Attempts">{stage.attempts === 0 ? muted('Not executed') : stage.attempts}</Fact>
              <Fact label="Previous step">{n.previous ?? muted('—')}</Fact>
              <Fact label="Next step">{n.next ?? muted('—')}</Fact>
              {m?.handoffGap.kind === 'measured' && <Fact label="Handoff gap">{formatDuration(m.handoffGap.ms)}</Fact>}
              {m?.sla && (
                <Fact label="SLA">
                  <span className={`ljv-sla ljv-sla--${m.sla.state}`}>
                    {m.sla.state === 'within' ? 'Within target' : m.sla.state === 'at-risk' ? 'At risk' : m.sla.state === 'breached' ? `Breached by ${formatDuration((m.sla.overByMinutes ?? 0) * 60000)}` : 'Not measurable'}
                  </span>
                  <span className="ljv-muted"> · target {formatDuration(m.sla.target.targetMinutes * 60000)}</span>
                </Fact>
              )}
              <Fact label="Stage ID">
                <code className="ljv-mono">{stage.id}</code>
              </Fact>
            </dl>
            {st?.notes && (
              <div className="ljv-notes">
                <div className="ljv-overline">Notes</div>
                <p>{st.notes}</p>
              </div>
            )}
            <SystemCard model={model} id={stage.systemId} />
          </>
        )}
        {active === 'activities' && (
          <ul className="ljv-list">
            {stage.activities.map((a) => {
              const d = activityDuration(model, a.key, now);
              return (
                <li key={a.key}>
                  <button type="button" className="ljv-list-row" onClick={() => onNavigate({ kind: 'activity', stageId: stage.id, activityId: a.id })}>
                    <StatusGlyph status={a.status} size={15} />
                    <span className="ljv-list-main">
                      <span className="ljv-list-title">
                        {a.def.name}
                        {a.isCurrent && <span className="ljv-chip ljv-chip--active">Current</span>}
                        {a.attempts > 1 && <span className="ljv-chip ljv-chip--rework">×{a.attempts}</span>}
                      </span>
                      <span className="ljv-list-sub">
                        {a.status.label}
                        {a.state?.owner ? ` · ${a.state.owner.name}` : ''}
                        {d.kind !== 'unknown' ? ` · ${formatDuration(d.ms)}` : ''}
                      </span>
                    </span>
                    <IconChevronRight size={14} />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
        {active === 'rework' && <ReworkList model={model} cycles={stage.reworkCycles} format={format} />}
        {active === 'events' && <EventList model={model} events={stage.events} format={format} />}
      </div>
    </>
  );
}

function ActivityBody({ model, stage, activity, format, now }: { model: JourneyModel; stage: StageModel; activity: ActivityModel; format: FormatOptions; now: number }) {
  const st = activity.state;
  const n = activityNeighbours(model, activity);
  const lane = model.laneById.get(activity.laneId);
  const cycles = stage.reworkCycles.filter((c) => c.activityId === activity.id);
  return (
    <div className="ljv-tabpanel">
      {activity.def.description && <p className="ljv-desc">{activity.def.description}</p>}
      {st?.rejectionReason && (
        <div className="ljv-callout ljv-callout--danger" role="note">
          <IconAlert size={16} />
          <div>
            <strong>Rejection reason</strong>
            <p>{st.rejectionReason}</p>
          </div>
        </div>
      )}
      {st?.waitingReason && !activity.status.terminal && (
        <div className="ljv-callout ljv-callout--active" role="note">
          <IconClock size={16} />
          <div>
            <strong>Waiting for</strong>
            <p>{st.waitingReason}</p>
          </div>
        </div>
      )}
      <dl className="ljv-facts">
        <Fact label="Status">
          <span className="ljv-inline-status">
            <StatusGlyph status={activity.status} size={14} />
            {activity.status.label}
          </span>
        </Fact>
        <Fact label="Parent stage">{stage.def.name}</Fact>
        <Fact label="Owner">{st?.owner ? <ActorText {...st.owner} /> : muted('Not assigned')}</Fact>
        <Fact label="Lane">{lane?.name ?? '—'}</Fact>
        <Fact label="System">{systemName(model, activity.systemId) ?? muted('Not recorded')}</Fact>
        <Fact label="Attempts">{activity.attempts === 0 ? muted('Not executed') : activity.attempts}</Fact>
        <Fact label="Started">{formatDateTime(st?.startedAt, format) ?? muted('Not recorded')}</Fact>
        <Fact label="Completed">{formatDateTime(st?.completedAt, format) ?? muted(activity.status.terminal ? 'Not recorded' : '—')}</Fact>
        <Fact label="Duration">{durationText(activityDuration(model, activity.key, now))}</Fact>
        <Fact label="Previous activity">{n.previous ?? muted('—')}</Fact>
        <Fact label="Next activity">{n.next ?? muted('—')}</Fact>
        <Fact label="Activity ID">
          <code className="ljv-mono">{activity.id}</code>
        </Fact>
      </dl>
      {st?.notes && (
        <div className="ljv-notes">
          <div className="ljv-overline">Notes</div>
          <p>{st.notes}</p>
        </div>
      )}
      {cycles.length > 0 && (
        <section className="ljv-section">
          <h3 className="ljv-section-title">Rework on this activity</h3>
          <ReworkList model={model} cycles={cycles} format={format} />
        </section>
      )}
      <section className="ljv-section">
        <h3 className="ljv-section-title">Related events</h3>
        <EventList model={model} events={activity.events} format={format} />
      </section>
      <SystemCard model={model} id={activity.systemId} />
    </div>
  );
}

export function ReworkList({ model, cycles, format }: { model: JourneyModel; cycles: ReworkCycleModel[]; format: FormatOptions }) {
  if (cycles.length === 0) return <p className="ljv-empty">No rework recorded.</p>;
  return (
    <ol className="ljv-cycles">
      {cycles.map((c) => {
        const target = c.returnTo?.stageId ? model.stageById.get(c.returnTo.stageId)?.def.name : c.returnTo?.laneId ? model.laneById.get(c.returnTo.laneId)?.name : undefined;
        const activity = c.activityId ? model.activityByKey.get(`${c.stageId}/${c.activityId}`)?.def.name : undefined;
        return (
          <li key={c.id} className="ljv-cycle" data-status={c.status}>
            <div className="ljv-cycle-head">
              <span className="ljv-cycle-num">
                <IconLoop size={13} /> Clarification #{c.attempt}
              </span>
              <span className={`ljv-chip ljv-chip--${c.status === 'requested' ? 'rework' : c.status === 'resolved' ? 'success' : 'active'}`}>
                {c.status === 'requested' ? (model.finished ? 'Not resubmitted' : 'Awaiting resubmission') : c.status === 'resubmitted' ? 'Resubmitted' : 'Resolved'}
              </span>
              {c.derived && <span className="ljv-muted ljv-cycle-derived">derived from events</span>}
            </div>
            <ol className="ljv-cycle-steps">
              <li data-step="requested">
                <span className="ljv-cycle-dot" />
                <div>
                  <div className="ljv-cycle-step-title">
                    Sent back{activity ? ` (${activity})` : ''}
                    {target && (
                      <>
                        {' '}
                        <IconArrowRight size={12} /> {target}
                      </>
                    )}
                  </div>
                  <div className="ljv-cycle-meta">
                    {[formatDateTime(c.requestedAt, format), c.requestedBy?.name].filter(Boolean).join(' · ') || 'Time not recorded'}
                  </div>
                  <p>{c.reason}</p>
                </div>
              </li>
              <li data-step="resubmitted" data-done={c.resubmittedAt || c.status !== 'requested' ? '' : undefined}>
                <span className="ljv-cycle-dot" />
                <div>
                  <div className="ljv-cycle-step-title">Resubmission</div>
                  {c.status === 'requested' ? (
                    <div className="ljv-cycle-meta">{model.finished ? 'Never resubmitted' : 'Pending'}</div>
                  ) : (
                    <>
                      <div className="ljv-cycle-meta">{[formatDateTime(c.resubmittedAt, format), c.resubmittedBy?.name].filter(Boolean).join(' · ') || 'Time not recorded'}</div>
                      {c.resubmissionNote && <p>{c.resubmissionNote}</p>}
                    </>
                  )}
                </div>
              </li>
              {(c.resolution || c.resolvedAt || c.status === 'resolved') && (
                <li data-step="resolved" data-done="">
                  <span className="ljv-cycle-dot" />
                  <div>
                    <div className="ljv-cycle-step-title">Resolution</div>
                    {c.resolvedAt && <div className="ljv-cycle-meta">{formatDateTime(c.resolvedAt, format)}</div>}
                    {c.resolution && <p>{c.resolution}</p>}
                  </div>
                </li>
              )}
            </ol>
          </li>
        );
      })}
    </ol>
  );
}

export function EventList({ model, events, format }: { model: JourneyModel; events: EventModel[]; format: FormatOptions }) {
  if (events.length === 0) return <p className="ljv-empty">No events recorded.</p>;
  return (
    <ol className="ljv-events">
      {events.map((e) => (
        <li key={e.id} className="ljv-event" data-tone={e.resolvedStatus.tone}>
          <StatusGlyph status={e.resolvedStatus} size={14} />
          <div className="ljv-event-body">
            <div className="ljv-event-title">
              {e.title ?? e.resolvedStatus.label}
              {e.isRework && <span className="ljv-chip ljv-chip--rework">Rework</span>}
              {(e.activityAttempt ?? e.stageAttempt) > 1 && <span className="ljv-chip">Attempt {e.activityAttempt ?? e.stageAttempt}</span>}
            </div>
            <div className="ljv-event-meta">
              <span className="ljv-mono">{formatDateTime(e.timestamp, format) ?? 'No timestamp'}</span>
              {e.actor && <span>{e.actor.name}</span>}
              {e.systemId && <span>{systemName(model, e.systemId, true)}</span>}
            </div>
            {e.description && <p>{e.description}</p>}
          </div>
        </li>
      ))}
    </ol>
  );
}
