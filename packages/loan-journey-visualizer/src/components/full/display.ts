import type { JourneyModel } from '../../core/model/model';
import type { ReplaySnapshot } from '../../core/replay/replay';
import type { ResolvedStatus } from '../../core/status/status';

/**
 * What the scene shows: the live state, or the journey as it stood at a replay step.
 * Rendering code reads only this, so live and replay views share one renderer.
 */
export interface SceneDisplay {
  replay: boolean;
  stageStatus(stageId: string): ResolvedStatus;
  activityStatus(key: string): ResolvedStatus;
  /** Replay: not reached yet at this step. */
  ghost(stageId: string): boolean;
  activityGhost(key: string): boolean;
  /** Stage or activity key highlighted as "now". */
  currentKey: string | undefined;
  /** Replay: transition just taken (`from->to`). */
  enteredVia: string | undefined;
  traversed(edgeKey: string): boolean;
  cycleVisible(cycleId: string): boolean;
}

export function liveDisplay(model: JourneyModel): SceneDisplay {
  const pending = model.statuses.get('PENDING');
  const current = model.current ? (model.current.activityId ? `${model.current.stageId}/${model.current.activityId}` : model.current.stageId) : undefined;
  return {
    replay: false,
    stageStatus: (id) => model.stageById.get(id)?.status ?? pending,
    activityStatus: (key) => model.activityByKey.get(key)?.status ?? pending,
    ghost: () => false,
    activityGhost: () => false,
    currentKey: model.finished && model.overall.tone === 'success' ? undefined : current,
    enteredVia: undefined,
    traversed: () => true,
    cycleVisible: () => true,
  };
}

export function replayDisplay(model: JourneyModel, snap: ReplaySnapshot): SceneDisplay {
  const pending = model.statuses.get('PENDING');
  return {
    replay: true,
    stageStatus: (id) => snap.stageStatus.get(id) ?? pending,
    activityStatus: (key) => snap.activityStatus.get(key) ?? pending,
    ghost: (id) => !snap.stageStatus.has(id),
    activityGhost: (key) => !snap.activityStatus.has(key),
    currentKey: snap.focusActivityKey ?? snap.focusStageId,
    enteredVia: snap.enteredVia,
    traversed: (k) => snap.traversed.has(k),
    cycleVisible: (id) => snap.visibleCycles.has(id),
  };
}
