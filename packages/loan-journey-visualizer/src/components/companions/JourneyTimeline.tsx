import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import type { EventModel } from '../../core/model/model';
import { systemName } from '../../core/model/model';
import { dayKey, formatDate, formatTime } from '../../utils/format';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import { ErrorState } from '../shared/ErrorState';
import { IconBot, IconLoop, IconUser } from '../shared/Icons';
import { Root } from '../shared/Root';
import { selectionKey } from '../shared/selection';
import { StatusGlyph } from '../shared/StatusGlyph';
import { useJourneyModel } from '../shared/useJourneyModel';
import type { CommonProps, JourneySelection } from '../types';

export interface JourneyTimelineProps extends Omit<CommonProps, 'now'> {
  /** Highlights events of the selected stage / activity. */
  selection?: JourneySelection | null;
  /** Called when a stage or activity chip is activated. */
  onSelectionChange?: (selection: JourneySelection) => void;
  /** Event to mark as active (e.g. the current replay step); scrolled into view inside the list. */
  activeEventId?: string;
  onEventSelect?: (eventId: string) => void;
  /** Chronological (`asc`, default) or newest first (`desc`). */
  order?: 'asc' | 'desc';
  /** Initial filter. */
  defaultFilter?: 'all' | 'rework';
  /** Maximum height of the scrolling list (CSS length or px). */
  maxHeight?: number | string;
  title?: string;
}

/** Chronological execution events with actor, system, status and rework markers. */
export function JourneyTimeline(props: JourneyTimelineProps) {
  const reducedMotion = useReducedMotion(props.motion);
  const { model, validation } = useJourneyModel(props.data, props.onValidationError);
  const [filter, setFilter] = useState<'all' | 'rework'>(props.defaultFilter ?? 'all');
  const listRef = useRef<HTMLOListElement>(null);
  const format = useMemo(() => ({ ...(props.locale ? { locale: props.locale } : {}), ...(props.timeZone ? { timeZone: props.timeZone } : {}) }), [props.locale, props.timeZone]);
  const selKey = selectionKey(props.selection ?? null);

  const groups = useMemo(() => {
    if (!model) return [];
    let events: EventModel[] = filter === 'rework' ? model.events.filter((e) => e.isRework) : model.events;
    if (props.order === 'desc') events = [...events].reverse();
    const out: Array<{ key: string; label: string; events: EventModel[] }> = [];
    for (const e of events) {
      const key = dayKey(e.timestamp, format) ?? 'undated';
      const last = out[out.length - 1];
      if (last && last.key === key) last.events.push(e);
      else out.push({ key, label: key === 'undated' ? 'No timestamp' : formatDate(e.timestamp, format)!, events: [e] });
    }
    return out;
  }, [model, filter, props.order, format]);

  // Keep the active event visible inside the list without scrolling the page.
  useEffect(() => {
    const list = listRef.current;
    if (!list || !props.activeEventId) return;
    const el = [...list.querySelectorAll<HTMLElement>("[data-event-id]")].find((n) => n.dataset.eventId === props.activeEventId);
    if (!el) return;
    const top = el.offsetTop - list.offsetTop;
    if (top < list.scrollTop || top + el.offsetHeight > list.scrollTop + list.clientHeight) {
      list.scrollTo({ top: Math.max(0, top - list.clientHeight / 3), behavior: reducedMotion ? 'auto' : 'smooth' });
    }
  }, [props.activeEventId, reducedMotion]);

  if (!model) {
    const fb = props.errorFallback;
    return (
      <Root theme={props.theme ?? 'dark'} reducedMotion={reducedMotion} className={props.className} style={props.style}>
        {fb !== undefined ? (typeof fb === 'function' ? fb(validation.errors) : fb) : <ErrorState issues={validation.errors} compact />}
      </Root>
    );
  }

  const reworkCount = model.events.filter((e) => e.isRework).length;
  const maxHeight = props.maxHeight ?? 520;

  return (
    <Root theme={props.theme ?? 'dark'} reducedMotion={reducedMotion} className={`ljv-panel ljv-timeline${props.className ? ` ${props.className}` : ''}`} style={props.style}>
      <header className="ljv-panel-head">
        <div>
          <h3 className="ljv-panel-title">{props.title ?? 'Execution timeline'}</h3>
          <span className="ljv-panel-sub">
            {model.events.length} recorded {model.events.length === 1 ? 'event' : 'events'}
          </span>
        </div>
        {reworkCount > 0 && (
          <div className="ljv-seg-control" role="radiogroup" aria-label="Filter events">
            <button type="button" role="radio" aria-checked={filter === 'all'} onClick={() => setFilter('all')}>
              All
            </button>
            <button type="button" role="radio" aria-checked={filter === 'rework'} onClick={() => setFilter('rework')}>
              <IconLoop size={12} /> Rework <span className="ljv-tab-count">{reworkCount}</span>
            </button>
          </div>
        )}
      </header>
      {model.events.length === 0 ? (
        <p className="ljv-empty">No events recorded yet.</p>
      ) : (
        <ol ref={listRef} className="ljv-tl" style={{ maxHeight: typeof maxHeight === 'number' ? `${maxHeight}px` : maxHeight }} tabIndex={0} aria-label="Events">
          {groups.map((g) => (
            <li key={g.key + g.events[0]!.id} className="ljv-tl-day">
              <h4 className="ljv-tl-date">{g.label}</h4>
              <ol>
                {g.events.map((e) => {
                  const stage = model.stageById.get(e.stageId)!;
                  const activity = e.activityId ? model.activityByKey.get(e.nodeKey) : undefined;
                  const related = selKey !== undefined && (selKey === e.nodeKey || selKey === e.stageId || selKey === `${e.stageId}#rework`);
                  const active = props.activeEventId === e.id;
                  const attempt = e.activityAttempt ?? e.stageAttempt;
                  return (
                    <li key={e.id} className="ljv-tl-item" data-event-id={e.id} data-tone={e.resolvedStatus.tone} data-related={related || undefined} data-active={active || undefined} data-rework={e.isRework || undefined} aria-current={active ? 'step' : undefined}>
                      <span className="ljv-tl-rail" aria-hidden="true">
                        <StatusGlyph status={e.resolvedStatus} size={16} />
                      </span>
                      <div className="ljv-tl-body">
                        <div className="ljv-tl-top">
                          <span className="ljv-tl-time ljv-mono">{formatTime(e.timestamp, format) ?? '--:--'}</span>
                          {props.onEventSelect ? (
                            <button type="button" className="ljv-tl-title ljv-link-btn" onClick={() => props.onEventSelect?.(e.id)}>
                              {e.title ?? e.resolvedStatus.label}
                            </button>
                          ) : (
                            <span className="ljv-tl-title">{e.title ?? e.resolvedStatus.label}</span>
                          )}
                          {e.isRework && <span className="ljv-chip ljv-chip--rework">Rework</span>}
                          {attempt > 1 && <span className="ljv-chip">Attempt {attempt}</span>}
                        </div>
                        <div className="ljv-tl-meta">
                          <button
                            type="button"
                            className="ljv-stage-chip"
                            style={stage.lane.def.accent ? ({ '--lane-accent': stage.lane.def.accent } as CSSProperties) : undefined}
                            onClick={() => props.onSelectionChange?.(activity ? { kind: 'activity', stageId: stage.id, activityId: activity.id } : { kind: 'stage', stageId: stage.id })}
                            aria-label={`Show ${activity ? `${stage.def.name}, ${activity.def.name}` : stage.def.name} in the journey`}
                          >
                            <span className="ljv-stage-chip-dot" aria-hidden="true" />
                            {stage.def.shortName ?? stage.def.name}
                            {activity && <span className="ljv-muted"> › {activity.def.shortName ?? activity.def.name}</span>}
                          </button>
                          {e.actor && (
                            <span className="ljv-actor">
                              {e.actor.automated ? <IconBot size={12} /> : <IconUser size={12} />}
                              {e.actor.name}
                            </span>
                          )}
                          {e.systemId && <span className="ljv-tl-sys">{systemName(model, e.systemId, true)}</span>}
                        </div>
                        {e.description && <p className="ljv-tl-desc">{e.description}</p>}
                      </div>
                    </li>
                  );
                })}
              </ol>
            </li>
          ))}
        </ol>
      )}
    </Root>
  );
}
