import type {
  ActivityDefinition,
  ActivityState,
  Actor,
  ExecutionEvent,
  JourneyData,
  LaneDefinition,
  ReworkCycle,
  StageDefinition,
  StageState,
  SystemDefinition,
  TransitionDefinition,
  TransitionKind,
} from '../contract/types';
import { StatusRegistry, type ResolvedStatus } from '../status/status';

export interface LaneModel {
  id: string;
  index: number;
  def: LaneDefinition;
  name: string;
  shortLabel: string;
}

export type StatusSource = 'state' | 'events' | 'default';

export interface EventModel extends ExecutionEvent {
  /** 0-based position after ordering by `sequence`. */
  index: number;
  /** Attempt of the stage (explicit or derived). */
  stageAttempt: number;
  /** Attempt of the activity, when the event concerns one. */
  activityAttempt?: number;
  /** True when the event is part of a rework / clarification cycle. */
  isRework: boolean;
  resolvedStatus: ResolvedStatus;
  /** `stageId` or `stageId/activityId`. */
  nodeKey: string;
}

export interface ActivityModel {
  key: string;
  id: string;
  index: number;
  stageId: string;
  def: ActivityDefinition;
  laneId: string;
  systemId?: string;
  state?: ActivityState;
  status: ResolvedStatus;
  statusSource: StatusSource;
  /** Number of distinct execution attempts recorded in events (0 = never executed). */
  attempts: number;
  events: EventModel[];
  isCurrent: boolean;
}

export interface StageVisit {
  stageId: string;
  attempt: number;
  firstEventIndex: number;
  lastEventIndex: number;
}

export interface ReworkCycleModel extends ReworkCycle {
  /** True when the cycle was derived from `sent_back` events because no explicit cycles were supplied. */
  derived: boolean;
}

export interface StageModel {
  id: string;
  index: number;
  def: StageDefinition;
  lane: LaneModel;
  systemId?: string;
  state?: StageState;
  status: ResolvedStatus;
  statusSource: StatusSource;
  activities: ActivityModel[];
  attempts: number;
  visits: StageVisit[];
  events: EventModel[];
  reworkCycles: ReworkCycleModel[];
  isCurrent: boolean;
  /** True when the journey was rejected at this stage. */
  isRejectionPoint: boolean;
  /** True when the journey ended (rejection) before this stage was reached. */
  unreachable: boolean;
}

export type EdgeKind = TransitionKind | 'deviation';
export type EdgeState = 'traversed' | 'active' | 'pending' | 'skipped' | 'cancelled';

export interface EdgeModel {
  id: string;
  from: string;
  to: string;
  kind: EdgeKind;
  label?: string;
  state: EdgeState;
  /** How many times the transition was actually taken according to events. */
  traversals: number;
  /** `events`: recorded transitions. `states`: both ends have runtime state but no recorded transition. */
  evidence: 'events' | 'states' | 'none';
  inDefinition: boolean;
  backward: boolean;
}

export interface CurrentPosition {
  stageId: string;
  activityId?: string;
  waitingReason?: string;
  previousLabel?: string;
  nextLabel?: string;
  /** True when derived from the last event because `execution.current` was omitted. */
  derived: boolean;
}

export interface RejectionModel {
  stageId: string;
  activityId?: string;
  reason?: string;
  at?: string;
  by?: Actor;
}

export interface JourneyModel {
  data: JourneyData;
  statuses: StatusRegistry;
  lanes: LaneModel[];
  laneById: Map<string, LaneModel>;
  systems: Map<string, SystemDefinition>;
  stages: StageModel[];
  stageById: Map<string, StageModel>;
  activityByKey: Map<string, ActivityModel>;
  events: EventModel[];
  visits: StageVisit[];
  edges: EdgeModel[];
  reworkCycles: ReworkCycleModel[];
  current: CurrentPosition | null;
  overall: ResolvedStatus;
  rejection: RejectionModel | null;
  /** True when no further work is expected (overall status terminal). */
  finished: boolean;
}

export const activityKey = (stageId: string, activityId: string): string => `${stageId}/${activityId}`;

function initials(name: string): string {
  const words = name.split(/[\s/&-]+/).filter(Boolean);
  return (words.length > 1 ? words.slice(0, 3).map((w) => w[0]) : [name.slice(0, 3)]).join('').toUpperCase();
}

const WORK_KINDS = new Set(['started', 'progressed', 'completed', 'resubmitted', 'sent_back', 'rejected']);

/**
 * Builds the internal journey model from a validated payload. Pure and deterministic.
 * Call `validateJourneyData` first: references are assumed to be valid.
 */
export function buildJourneyModel(data: JourneyData): JourneyModel {
  const def = data.definition;
  const ex = data.execution;
  const statuses = new StatusRegistry(def.statuses);

  const lanes: LaneModel[] = def.lanes.map((l, index) => ({
    id: l.id,
    index,
    def: l,
    name: l.name,
    shortLabel: l.shortLabel ?? initials(l.name),
  }));
  const laneById = new Map(lanes.map((l) => [l.id, l]));
  const systems = new Map((def.systems ?? []).map((s) => [s.id, s]));

  const stageStates = new Map((ex.stageStates ?? []).map((s) => [s.stageId, s]));
  const activityStates = new Map((ex.activityStates ?? []).map((s) => [activityKey(s.stageId, s.activityId), s]));

  // ---- events, ordered and annotated with attempts ----
  const sorted = [...ex.events].sort((a, b) => a.sequence - b.sequence);
  const explicitCycles = ex.reworkCycles ?? [];
  const cycleIds = new Set(explicitCycles.map((c) => c.id));
  const stageAttempt = new Map<string, number>();
  const stageNeedsNew = new Set<string>();
  const actAttempt = new Map<string, number>();
  const actNeedsNew = new Set<string>();
  let lastWorkStage: string | undefined;

  const events: EventModel[] = sorted.map((e, index) => {
    const s = e.stageId;
    const isWork = WORK_KINDS.has(e.kind);
    const prev = stageAttempt.get(s) ?? 0;
    // For activity events `attempt` is the activity's attempt; the stage attempt is always derived.
    const explicit = e.activityId ? undefined : e.attempt;
    let attempt: number;
    if (explicit !== undefined) attempt = explicit;
    else if (prev === 0) attempt = 1;
    else if (isWork && (stageNeedsNew.has(s) || (lastWorkStage !== undefined && lastWorkStage !== s && stageNeedsNew.has(`left:${s}`))))
      attempt = prev + 1;
    else attempt = prev;
    if (isWork) {
      stageNeedsNew.delete(s);
      stageNeedsNew.delete(`left:${s}`);
    }
    stageAttempt.set(s, Math.max(prev, attempt));

    let activityAttempt: number | undefined;
    let nodeKey = s;
    if (e.activityId) {
      const k = activityKey(s, e.activityId);
      nodeKey = k;
      const p = actAttempt.get(k) ?? 0;
      activityAttempt = e.attempt ?? (p === 0 ? 1 : isWork && actNeedsNew.has(k) ? p + 1 : p);
      if (isWork) actNeedsNew.delete(k);
      actAttempt.set(k, Math.max(p, activityAttempt));
      const st = statuses.get(e.status);
      if (e.kind === 'sent_back' || (st.terminal && e.kind !== 'note')) actNeedsNew.add(k);
    }

    const resolved = statuses.get(e.status);
    if (e.kind === 'sent_back') {
      stageNeedsNew.add(s);
    } else if (!e.activityId && resolved.terminal && isWork) {
      // A finished stage that is worked on again later is a new attempt (re-entry).
      stageNeedsNew.add(`left:${s}`);
    }
    const isRework =
      e.kind === 'sent_back' ||
      e.kind === 'resubmitted' ||
      (e.reworkCycleId !== undefined && cycleIds.has(e.reworkCycleId)) ||
      attempt > 1;
    if (isWork) lastWorkStage = s;

    return {
      ...e,
      index,
      stageAttempt: attempt,
      ...(activityAttempt !== undefined ? { activityAttempt } : {}),
      isRework,
      resolvedStatus: resolved,
      nodeKey,
    };
  });

  // ---- stage visits (collapse consecutive events of the same stage, ignoring notes) ----
  const visits: StageVisit[] = [];
  for (const e of events) {
    // Notes and skips record facts about a stage without the journey passing through it.
    if (e.kind === 'note' || e.kind === 'skipped') continue;
    const last = visits[visits.length - 1];
    if (last && last.stageId === e.stageId) {
      last.lastEventIndex = e.index;
      last.attempt = Math.max(last.attempt, e.stageAttempt);
    } else {
      visits.push({ stageId: e.stageId, attempt: e.stageAttempt, firstEventIndex: e.index, lastEventIndex: e.index });
    }
  }

  // ---- rework cycles: explicit, or derived from sent_back events ----
  const reworkCycles: ReworkCycleModel[] = explicitCycles.map((c) => ({ ...c, derived: false }));
  const stagesWithExplicit = new Set(explicitCycles.map((c) => c.stageId));
  const derivedCount = new Map<string, number>();
  events.forEach((e, i) => {
    if (e.kind !== 'sent_back' || stagesWithExplicit.has(e.stageId)) return;
    const n = (derivedCount.get(e.stageId) ?? 0) + 1;
    derivedCount.set(e.stageId, n);
    const resub = events.slice(i + 1).find((x) => x.stageId === e.stageId && (x.kind === 'resubmitted' || x.kind === 'sent_back'));
    const resubmitted = resub && resub.kind === 'resubmitted' ? resub : undefined;
    reworkCycles.push({
      id: `derived-${e.id}`,
      stageId: e.stageId,
      ...(e.activityId ? { activityId: e.activityId } : {}),
      attempt: n,
      status: resubmitted ? 'resubmitted' : 'requested',
      reason: e.description ?? e.title ?? 'Sent back for clarification',
      ...(e.timestamp ? { requestedAt: e.timestamp } : {}),
      ...(e.actor ? { requestedBy: e.actor } : {}),
      ...(resubmitted?.timestamp ? { resubmittedAt: resubmitted.timestamp } : {}),
      ...(resubmitted?.actor ? { resubmittedBy: resubmitted.actor } : {}),
      ...(resubmitted?.description ? { resubmissionNote: resubmitted.description } : {}),
      derived: true,
    });
  });
  reworkCycles.sort((a, b) => (a.stageId === b.stageId ? a.attempt - b.attempt : 0));

  // ---- statuses from state, else events, else PENDING ----
  const lastStageEvent = new Map<string, EventModel>();
  const lastAnyEvent = new Map<string, EventModel>();
  const lastActivityEvent = new Map<string, EventModel>();
  for (const e of events) {
    if (e.kind === 'note') continue;
    lastAnyEvent.set(e.stageId, e);
    if (e.activityId) lastActivityEvent.set(e.nodeKey, e);
    else lastStageEvent.set(e.stageId, e);
  }

  const pending = statuses.get('PENDING');
  const deriveStageStatus = (stageId: string): ResolvedStatus | undefined => {
    const own = lastStageEvent.get(stageId);
    const any = lastAnyEvent.get(stageId);
    if (own && (!any || own.index >= any.index)) return own.resolvedStatus;
    if (any) {
      const t = any.resolvedStatus.tone;
      return t === 'danger' || t === 'rework' ? any.resolvedStatus : statuses.get('IN_PROGRESS');
    }
    return undefined;
  };

  // ---- current position ----
  let current: CurrentPosition | null = null;
  if (ex.current) {
    current = {
      stageId: ex.current.stageId,
      ...(ex.current.activityId ? { activityId: ex.current.activityId } : {}),
      ...(ex.current.waitingReason ? { waitingReason: ex.current.waitingReason } : {}),
      ...(ex.current.previousStepLabel ? { previousLabel: ex.current.previousStepLabel } : {}),
      ...(ex.current.nextStepLabel ? { nextLabel: ex.current.nextStepLabel } : {}),
      derived: false,
    };
  } else {
    const last = [...events].reverse().find((e) => e.kind !== 'note');
    if (last) current = { stageId: last.stageId, ...(last.activityId ? { activityId: last.activityId } : {}), derived: true };
  }

  const overall = statuses.get(ex.status);
  const finished = overall.terminal;

  // ---- rejection ----
  let rejection: RejectionModel | null = null;
  if (ex.rejection) {
    rejection = { ...ex.rejection };
  } else if (overall.tone === 'danger') {
    const ev = [...events].reverse().find((e) => e.resolvedStatus.tone === 'danger');
    const st = def.stages.find((s) => statuses.get(stageStates.get(s.id)?.status ?? 'PENDING').tone === 'danger');
    const stageId = ev?.stageId ?? st?.id;
    if (stageId) {
      const reason = stageStates.get(stageId)?.rejectionReason ?? ev?.description;
      rejection = {
        stageId,
        ...(ev?.activityId ? { activityId: ev.activityId } : {}),
        ...(reason ? { reason } : {}),
        ...(ev?.timestamp ? { at: ev.timestamp } : {}),
        ...(ev?.actor ? { by: ev.actor } : {}),
      };
    }
  }
  const rejectionIndex = rejection ? def.stages.findIndex((s) => s.id === rejection!.stageId) : -1;

  // ---- stages & activities ----
  const activityByKey = new Map<string, ActivityModel>();
  const stages: StageModel[] = def.stages.map((s, index) => {
    const lane = laneById.get(s.laneId) ?? lanes[0]!;
    const state = stageStates.get(s.id);
    const derived = deriveStageStatus(s.id);
    const status = state ? statuses.get(state.status) : derived ?? pending;
    const stageEvents = events.filter((e) => e.stageId === s.id);
    const activities: ActivityModel[] = (s.activities ?? []).map((a, ai) => {
      const key = activityKey(s.id, a.id);
      const aState = activityStates.get(key);
      const aEvent = lastActivityEvent.get(key);
      const aEvents = stageEvents.filter((e) => e.activityId === a.id);
      const model: ActivityModel = {
        key,
        id: a.id,
        index: ai,
        stageId: s.id,
        def: a,
        laneId: a.laneId ?? s.laneId,
        ...((aState?.systemId ?? a.systemId ?? s.systemId) ? { systemId: aState?.systemId ?? a.systemId ?? s.systemId } : {}),
        ...(aState ? { state: aState } : {}),
        status: aState ? statuses.get(aState.status) : aEvent?.resolvedStatus ?? pending,
        statusSource: aState ? 'state' : aEvent ? 'events' : 'default',
        attempts: aEvents.reduce((m, e) => Math.max(m, e.activityAttempt ?? 0), 0),
        events: aEvents,
        isCurrent: current?.stageId === s.id && current.activityId === a.id,
      };
      activityByKey.set(key, model);
      return model;
    });
    return {
      id: s.id,
      index,
      def: s,
      lane,
      ...((state?.systemId ?? s.systemId) ? { systemId: state?.systemId ?? s.systemId } : {}),
      ...(state ? { state } : {}),
      status,
      statusSource: state ? 'state' : derived ? 'events' : 'default',
      activities,
      attempts: stageEvents.reduce((m, e) => Math.max(m, e.stageAttempt), 0),
      visits: visits.filter((v) => v.stageId === s.id),
      events: stageEvents,
      reworkCycles: reworkCycles.filter((c) => c.stageId === s.id),
      isCurrent: current?.stageId === s.id,
      isRejectionPoint: rejection?.stageId === s.id,
      unreachable: rejectionIndex >= 0 && index > rejectionIndex && stageEvents.length === 0 && status.tone === 'pending',
    };
  });
  const stageById = new Map(stages.map((s) => [s.id, s]));

  const edges = buildEdges(data, stageById, visits, overall, rejection);

  return {
    data,
    statuses,
    lanes,
    laneById,
    systems,
    stages,
    stageById,
    activityByKey,
    events,
    visits,
    edges,
    reworkCycles,
    current,
    overall,
    rejection,
    finished,
  };
}

function buildEdges(
  data: JourneyData,
  stageById: Map<string, StageModel>,
  visits: StageVisit[],
  overall: ResolvedStatus,
  rejection: RejectionModel | null,
): EdgeModel[] {
  const stages = data.definition.stages;
  const transitions: TransitionDefinition[] =
    data.definition.transitions ??
    stages.slice(1).map((s, i) => ({ from: stages[i]!.id, to: s.id, kind: 'sequential' as TransitionKind }));

  const actual = new Map<string, number>();
  for (let i = 1; i < visits.length; i++) {
    const k = `${visits[i - 1]!.stageId}->${visits[i]!.stageId}`;
    actual.set(k, (actual.get(k) ?? 0) + 1);
  }
  const indexOf = (id: string) => stageById.get(id)?.index ?? 0;
  const isSkip = (s: StageModel) => s.status.tone === 'neutral' && s.status.terminal;
  const traversedFrom = new Set<string>();
  for (const k of actual.keys()) traversedFrom.add(k.split('->')[0]!);

  const defined = new Set<string>();
  const edges: EdgeModel[] = transitions.map((t, i) => {
    const key = `${t.from}->${t.to}`;
    defined.add(key);
    const kind: TransitionKind = t.kind ?? 'sequential';
    const traversals = actual.get(key) ?? 0;
    const from = stageById.get(t.from);
    const to = stageById.get(t.to);
    let state: EdgeState = 'pending';
    let evidence: EdgeModel['evidence'] = traversals > 0 ? 'events' : 'none';
    const toActive = !!to && to.isCurrent && !overall.terminal && !to.status.terminal;
    if (traversals > 0) {
      state = toActive ? 'active' : 'traversed';
    } else if (
      kind !== 'rework' &&
      from && to &&
      from.status.tone === 'success' &&
      to.statusSource === 'state' &&
      to.status.tone !== 'pending' &&
      to.status.tone !== 'neutral' &&
      !visits.some((v) => v.stageId === t.to) // only when events say nothing about the target
    ) {
      state = toActive ? 'active' : 'traversed';
      evidence = 'states';
    } else if ((to && isSkip(to)) || (from && isSkip(from)) || (kind === 'conditional' && traversedFrom.has(t.from))) {
      state = 'skipped';
    } else if (rejection || overall.tone === 'danger') {
      state = 'cancelled';
    }
    return {
      id: t.id ?? `t${i}:${key}`,
      from: t.from,
      to: t.to,
      kind,
      ...(t.label ? { label: t.label } : {}),
      state,
      traversals,
      evidence,
      inDefinition: true,
      backward: indexOf(t.to) <= indexOf(t.from),
    };
  });

  // Transitions that happened but are not in the definition.
  const reworkReturns = new Set(
    (data.execution.reworkCycles ?? [])
      .filter((c) => c.returnTo?.stageId)
      .map((c) => `${c.returnTo!.stageId}->${c.stageId}`),
  );
  for (const [key, traversals] of actual) {
    if (defined.has(key)) continue;
    const [from, to] = key.split('->') as [string, string];
    const reworkLink = reworkReturns.has(key) || reworkReturns.has(`${from}->${to}`) || (data.execution.reworkCycles ?? []).some((c) => c.stageId === from && c.returnTo?.stageId === to);
    if (reworkLink) continue; // drawn by the rework layer
    const toModel = stageById.get(to);
    edges.push({
      id: `dev:${key}`,
      from,
      to,
      kind: 'deviation',
      state: toModel?.isCurrent && !overall.terminal ? 'active' : 'traversed',
      traversals,
      evidence: 'events',
      inDefinition: false,
      backward: indexOf(to) <= indexOf(from),
    });
  }
  return edges;
}

/** Previous / next step labels for a stage, using overrides first, then events, then transitions. */
export function stageNeighbours(model: JourneyModel, stage: StageModel): { previous?: string; next?: string } {
  const previous = stage.state?.previousStepLabel ?? (() => {
    const v = stage.visits[0];
    if (!v) return undefined;
    const before = model.visits[model.visits.indexOf(v) - 1];
    return before ? model.stageById.get(before.stageId)?.def.name : undefined;
  })();
  const next = stage.state?.nextStepLabel ?? (() => {
    const out = model.edges.filter((e) => e.from === stage.id && e.kind !== 'rework');
    const taken = out.filter((e) => e.traversals > 0 || e.evidence === 'states');
    const list = (taken.length ? taken : out.filter((e) => e.state !== 'skipped')).map((e) => model.stageById.get(e.to)?.def.name).filter(Boolean);
    return list.length ? list.join(' or ') : undefined;
  })();
  return { ...(previous ? { previous } : {}), ...(next ? { next } : {}) };
}

/** Previous / next activity labels within the parent stage. */
export function activityNeighbours(model: JourneyModel, activity: ActivityModel): { previous?: string; next?: string } {
  const stage = model.stageById.get(activity.stageId);
  const list = stage?.activities ?? [];
  const previous = activity.state?.previousStepLabel ?? list[activity.index - 1]?.def.name;
  const next = activity.state?.nextStepLabel ?? list[activity.index + 1]?.def.name;
  return { ...(previous ? { previous } : {}), ...(next ? { next } : {}) };
}

/** Human-readable label for a node key (`stage` or `stage/activity`). */
export function nodeLabel(model: JourneyModel, key: string): string {
  const a = model.activityByKey.get(key);
  if (a) return `${model.stageById.get(a.stageId)?.def.name ?? a.stageId} › ${a.def.name}`;
  return model.stageById.get(key)?.def.name ?? key;
}

/** Display name of a system id, falling back to the id itself. */
export function systemName(model: JourneyModel, id: string | undefined, short = false): string | undefined {
  if (!id) return undefined;
  const s = model.systems.get(id);
  return s ? (short ? s.shortName ?? s.name : s.name) : id;
}
