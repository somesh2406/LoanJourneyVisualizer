import type { JourneyModel } from '../../core/model/model';
import type { ActivitySelectInfo, JourneySelection, StageSelectInfo } from '../types';

export function selectionKey(sel: JourneySelection | null | undefined): string | undefined {
  if (!sel) return undefined;
  if (sel.kind === 'activity') return `${sel.stageId}/${sel.activityId}`;
  if (sel.kind === 'rework') return `${sel.stageId}#rework`;
  return sel.stageId;
}

/** Drops selections that point at items the current payload does not contain. */
export function resolveSelection(model: JourneyModel | null, sel: JourneySelection | null | undefined): JourneySelection | null {
  if (!model || !sel) return null;
  if (!model.stageById.has(sel.stageId)) return null;
  if (sel.kind === 'activity' && !model.activityByKey.has(`${sel.stageId}/${sel.activityId}`)) return null;
  return sel;
}

export function stageInfo(model: JourneyModel, stageId: string): StageSelectInfo | null {
  const s = model.stageById.get(stageId);
  if (!s) return null;
  return {
    stageId: s.id,
    name: s.def.name,
    laneId: s.lane.id,
    status: s.status.id,
    statusLabel: s.status.label,
    isCurrent: s.isCurrent,
    attempts: s.attempts,
    reworkCycles: s.reworkCycles.map(({ derived: _d, ...c }) => c),
    definition: s.def,
    ...(s.state ? { state: s.state } : {}),
  };
}

export function activityInfo(model: JourneyModel, stageId: string, activityId: string): ActivitySelectInfo | null {
  const a = model.activityByKey.get(`${stageId}/${activityId}`);
  if (!a) return null;
  return {
    stageId,
    activityId,
    name: a.def.name,
    status: a.status.id,
    statusLabel: a.status.label,
    isCurrent: a.isCurrent,
    attempts: a.attempts,
    definition: a.def,
    ...(a.state ? { state: a.state } : {}),
  };
}
