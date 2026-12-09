import { useEffect, useMemo, useReducer, useRef } from 'react';
import type { JourneyModel } from '../core/model/model';
import { buildReplaySnapshots, initialReplayState, replayReducer, stepDuration, type ReplayAction, type ReplaySnapshot, type ReplayState } from '../core/replay/replay';

export interface ReplayOptions {
  /** Base dwell time per event at 1× speed (ms). Default 1400. */
  stepMs?: number;
  /** Initial speed multiplier. Default 1. */
  speed?: number;
}

export interface JourneyReplay {
  state: ReplayState;
  dispatch: (action: ReplayAction) => void;
  /** Snapshot for the current step; undefined while idle. */
  snapshot: ReplaySnapshot | undefined;
  active: boolean;
}

/**
 * Drives the replay state machine with one timeout per step. The timeout is cleared on
 * pause, step changes, data replacement and unmount, so no timer can outlive its step.
 */
export function useJourneyReplay(model: JourneyModel | null, options: ReplayOptions = {}): JourneyReplay {
  const total = model?.events.length ?? 0;
  const [state, dispatch] = useReducer(replayReducer, initialReplayState(total, options.speed ?? 1));
  const snapshots = useMemo(() => (model ? buildReplaySnapshots(model) : []), [model]);
  const stepMs = options.stepMs ?? 1400;

  // Data replacement resets the replay (skip the first run: state already matches).
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    dispatch({ type: 'reset', total });
  }, [model, total]);

  useEffect(() => {
    if (state.phase !== 'playing' || !model || state.total !== model.events.length) return;
    const t = setTimeout(() => dispatch({ type: 'tick' }), stepDuration(model, state.index, stepMs, state.speed));
    return () => clearTimeout(t);
  }, [state.phase, state.index, state.speed, state.total, model, stepMs]);

  const active = state.phase !== 'idle';
  return { state, dispatch, snapshot: active ? snapshots[state.index] : undefined, active };
}
