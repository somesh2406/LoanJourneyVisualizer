import type { JourneyModel, ReworkCycleModel } from '../model/model';
import type { ResolvedStatus } from '../status/status';

export type ReplayPhase = 'idle' | 'playing' | 'paused' | 'ended';

export interface ReplayState {
  phase: ReplayPhase;
  /** Index of the event being shown; -1 when idle. */
  index: number;
  total: number;
  /** Playback speed multiplier. */
  speed: number;
}

export type ReplayAction =
  | { type: 'start' }
  | { type: 'play' }
  | { type: 'pause' }
  | { type: 'toggle' }
  | { type: 'next' }
  | { type: 'prev' }
  | { type: 'seek'; index: number }
  | { type: 'tick' }
  | { type: 'restart' }
  | { type: 'stop' }
  | { type: 'speed'; speed: number }
  | { type: 'reset'; total: number };

export const REPLAY_SPEEDS = [0.5, 1, 2, 4] as const;

export function initialReplayState(total: number, speed = 1): ReplayState {
  return { phase: 'idle', index: -1, total, speed };
}

/**
 * Replay state machine. Pure: the same actions always produce the same states.
 *
 * idle ──start/play──▶ playing ──tick (last)──▶ ended
 *            ▲            │  ▲                    │
 *          stop        pause play            play/restart
 *            │            ▼  │                    │
 *            └──────── paused ◀──next/prev/seek───┘
 */
export function replayReducer(state: ReplayState, action: ReplayAction): ReplayState {
  const last = state.total - 1;
  switch (action.type) {
    case 'reset':
      return initialReplayState(action.total, state.speed);
    case 'speed':
      return Number.isFinite(action.speed) && action.speed > 0 ? { ...state, speed: action.speed } : state;
    case 'stop':
      return { ...state, phase: 'idle', index: -1 };
    case 'start':
    case 'restart':
      return state.total === 0 ? { ...state, phase: 'idle', index: -1 } : { ...state, phase: 'playing', index: 0 };
    case 'play':
      if (state.total === 0) return state;
      if (state.phase === 'idle' || state.phase === 'ended') return { ...state, phase: 'playing', index: 0 };
      return { ...state, phase: 'playing' };
    case 'pause':
      return state.phase === 'playing' ? { ...state, phase: 'paused' } : state;
    case 'toggle':
      return state.phase === 'playing' ? replayReducer(state, { type: 'pause' }) : replayReducer(state, { type: 'play' });
    case 'tick':
      if (state.phase !== 'playing') return state;
      return state.index >= last ? { ...state, phase: 'ended', index: last } : { ...state, index: state.index + 1 };
    case 'next':
      if (state.total === 0) return state;
      if (state.index >= last) return { ...state, phase: 'ended', index: last };
      return { ...state, phase: 'paused', index: state.index + 1 };
    case 'prev':
      if (state.total === 0) return state;
      return { ...state, phase: 'paused', index: Math.max(0, state.index - 1) };
    case 'seek': {
      if (state.total === 0 || !Number.isFinite(action.index)) return state;
      const index = Math.min(last, Math.max(0, Math.round(action.index)));
      return { ...state, phase: state.phase === 'ended' && index === last ? 'ended' : 'paused', index };
    }
    default:
      return state;
  }
}

/** The journey as it stood immediately after event `index`. */
export interface ReplaySnapshot {
  index: number;
  stageStatus: ReadonlyMap<string, ResolvedStatus>;
  activityStatus: ReadonlyMap<string, ResolvedStatus>;
  /** Stage id of the event at this step. */
  focusStageId: string;
  /** `stage/activity` key when the event concerns an activity. */
  focusActivityKey?: string;
  /** Stage-to-stage transitions taken so far (`from->to`). */
  traversed: ReadonlySet<string>;
  /** Transition taken by this very step, if the step entered a new stage. */
  enteredVia?: string;
  /** Rework cycles that had been requested by this step. */
  visibleCycles: ReadonlySet<string>;
}

/** Index of the first event belonging to each rework cycle. */
export function cycleFirstEvent(model: JourneyModel): Map<string, number> {
  const out = new Map<string, number>();
  const byStage = new Map<string, ReworkCycleModel[]>();
  for (const c of model.reworkCycles) byStage.set(c.stageId, [...(byStage.get(c.stageId) ?? []), c]);
  const sentBackCount = new Map<string, number>();
  for (const e of model.events) {
    if (e.reworkCycleId && !out.has(e.reworkCycleId)) out.set(e.reworkCycleId, e.index);
    if (e.kind === 'sent_back') {
      const n = (sentBackCount.get(e.stageId) ?? 0) + 1;
      sentBackCount.set(e.stageId, n);
      const derivedId = `derived-${e.id}`;
      if (model.reworkCycles.some((c) => c.id === derivedId)) out.set(derivedId, e.index);
      const byAttempt = byStage.get(e.stageId)?.find((c) => c.attempt === n && !out.has(c.id));
      if (byAttempt) out.set(byAttempt.id, e.index);
    }
  }
  return out;
}

/** Precomputes one snapshot per event. Linear in events × touched nodes. */
export function buildReplaySnapshots(model: JourneyModel): ReplaySnapshot[] {
  const stageStatus = new Map<string, ResolvedStatus>();
  const activityStatus = new Map<string, ResolvedStatus>();
  const traversed = new Set<string>();
  const visible = new Set<string>();
  const cycleAt = cycleFirstEvent(model);
  const inProgress = model.statuses.get('IN_PROGRESS');
  let lastStage: string | undefined;
  const out: ReplaySnapshot[] = [];

  for (const e of model.events) {
    let enteredVia: string | undefined;
    if (e.kind === 'skipped') {
      stageStatus.set(e.stageId, e.resolvedStatus);
    } else if (e.kind !== 'note') {
      if (lastStage !== undefined && lastStage !== e.stageId) {
        enteredVia = `${lastStage}->${e.stageId}`;
        traversed.add(enteredVia);
      }
      lastStage = e.stageId;
      if (e.activityId) {
        activityStatus.set(e.nodeKey, e.resolvedStatus);
        const t = e.resolvedStatus.tone;
        const cur = stageStatus.get(e.stageId);
        if (t === 'danger' || t === 'rework') stageStatus.set(e.stageId, e.resolvedStatus);
        else if (!cur || cur.tone === 'pending' || cur.tone === 'rework') stageStatus.set(e.stageId, inProgress);
      } else {
        stageStatus.set(e.stageId, e.resolvedStatus);
      }
    }
    for (const [id, at] of cycleAt) if (at === e.index) visible.add(id);
    out.push({
      index: e.index,
      stageStatus: new Map(stageStatus),
      activityStatus: new Map(activityStatus),
      focusStageId: e.stageId,
      ...(e.activityId ? { focusActivityKey: e.nodeKey } : {}),
      traversed: new Set(traversed),
      ...(enteredVia ? { enteredVia } : {}),
      visibleCycles: new Set(visible),
    });
  }
  return out;
}

/** Milliseconds to dwell on a step at the given speed. Rework / terminal steps dwell longer. */
export function stepDuration(model: JourneyModel, index: number, baseMs: number, speed: number): number {
  const e = model.events[index];
  const weight = !e ? 1 : e.kind === 'sent_back' || e.kind === 'rejected' || e.kind === 'resubmitted' ? 1.6 : 1;
  return Math.max(120, (baseMs * weight) / Math.max(0.1, speed));
}
