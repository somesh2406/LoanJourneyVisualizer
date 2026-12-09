import type { EdgeModel, EdgeState, JourneyModel, ReworkCycleModel, StageModel } from '../model/model';

/** Geometry constants (canvas units = CSS px at zoom 1). */
export const GEOMETRY = {
  nodeWidth: 256,
  nodeHeight: 128,
  /** Vertical offset of connector anchors from a node's top edge. */
  anchorY: 42,
  activityTop: 12,
  activityRow: 36,
  activityBottom: 12,
  columnGap: 104,
  lanePadY: 40,
  laneMinHeight: 200,
  worldPadX: 40,
  excursionWidth: 224,
  excursionHead: 34,
  excursionRow: 50,
  excursionGap: 24,
  terminalSize: 34,
} as const;

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface LaneBox {
  id: string;
  index: number;
  y: number;
  h: number;
}

export interface StageBox extends Box {
  stageId: string;
  laneIndex: number;
  col: number;
  expanded: boolean;
}

export interface ExcursionBox extends Box {
  id: string;
  stageId: string;
  laneId: string;
  cycles: ReworkCycleModel[];
  /** True when the excursion lane is above the requesting stage. */
  above: boolean;
}

export interface TerminalBox extends Box {
  stageId: string;
}

export type PathTone = 'traversed' | 'active' | 'pending' | 'skipped' | 'cancelled' | 'deviation' | 'rework' | 'rework-pending' | 'rejected';

export interface PathGeometry {
  id: string;
  d: string;
  tone: PathTone;
  /** Edge this path draws, for definition/deviation edges. */
  edge?: EdgeModel;
  cycleId?: string;
  label?: string;
  labelX: number;
  labelY: number;
  /** `from->to` key, for replay matching. */
  key?: string;
}

export interface JourneyLayout {
  width: number;
  height: number;
  lanes: LaneBox[];
  stages: Map<string, StageBox>;
  activities: Map<string, Box>;
  excursions: ExcursionBox[];
  terminals: TerminalBox[];
  paths: PathGeometry[];
}

const G = GEOMETRY;

export function stageHeight(stage: StageModel, expanded: boolean): number {
  if (!expanded || stage.activities.length === 0) return G.nodeHeight;
  return G.nodeHeight + G.activityTop + stage.activities.length * G.activityRow + G.activityBottom;
}

function excursionHeight(cycles: number): number {
  return G.excursionHead + cycles * G.excursionRow + 8;
}

const r = (n: number) => Math.round(n * 10) / 10;

function cubicPoint(p0: number, p1: number, p2: number, p3: number, t: number): number {
  const u = 1 - t;
  return u * u * u * p0 + 3 * u * u * t * p1 + 3 * u * t * t * p2 + t * t * t * p3;
}

function edgeTone(edge: EdgeModel): PathTone {
  if (edge.kind === 'deviation') return 'deviation';
  if (edge.kind === 'rework') return edge.traversals > 0 ? 'rework' : 'rework-pending';
  const map: Record<EdgeState, PathTone> = {
    traversed: 'traversed',
    active: 'active',
    pending: 'pending',
    skipped: 'skipped',
    cancelled: 'cancelled',
  };
  return map[edge.state];
}

/**
 * Computes positions for lanes, stages, activities, rework excursions, terminal markers and
 * all connector paths. Pure: depends only on the model and the expanded set.
 */
export function layoutJourney(model: JourneyModel, expanded: ReadonlySet<string>): JourneyLayout {
  const colX = (col: number) => G.worldPadX + col * (G.nodeWidth + G.columnGap);

  // Excursions: rework cycles returned to a lane (without a specific stage).
  const excursionGroups = new Map<string, { stage: StageModel; laneId: string; cycles: ReworkCycleModel[] }>();
  const selfLoops = new Map<string, ReworkCycleModel[]>();
  const stageReturns: Array<{ stage: StageModel; target: StageModel; cycle: ReworkCycleModel }> = [];
  for (const c of model.reworkCycles) {
    const stage = model.stageById.get(c.stageId);
    if (!stage) continue;
    const target = c.returnTo?.stageId ? model.stageById.get(c.returnTo.stageId) : undefined;
    if (target && target.id !== stage.id) {
      stageReturns.push({ stage, target, cycle: c });
    } else if (c.returnTo?.laneId && model.laneById.has(c.returnTo.laneId)) {
      const key = `${stage.id}::${c.returnTo.laneId}`;
      const g = excursionGroups.get(key) ?? { stage, laneId: c.returnTo.laneId, cycles: [] };
      g.cycles.push(c);
      excursionGroups.set(key, g);
    } else {
      selfLoops.set(stage.id, [...(selfLoops.get(stage.id) ?? []), c]);
    }
  }

  // Column stacks per lane: [stage node, excursions...]
  const stackHeight = new Map<string, number>(); // `${lane}:${col}` -> height used
  const add = (laneIndex: number, col: number, h: number): number => {
    const k = `${laneIndex}:${col}`;
    const used = stackHeight.get(k) ?? 0;
    const offset = used === 0 ? 0 : used + G.excursionGap;
    stackHeight.set(k, offset + h);
    return offset;
  };

  const stageOffsets = new Map<string, { offset: number; h: number }>();
  for (const s of model.stages) {
    const h = stageHeight(s, expanded.has(s.id));
    stageOffsets.set(s.id, { offset: add(s.lane.index, s.index, h), h });
  }
  const excursionOffsets: Array<{ key: string; group: { stage: StageModel; laneId: string; cycles: ReworkCycleModel[] }; offset: number; h: number }> = [];
  for (const [key, group] of excursionGroups) {
    const lane = model.laneById.get(group.laneId)!;
    const h = excursionHeight(group.cycles.length);
    excursionOffsets.push({ key, group, offset: add(lane.index, group.stage.index, h), h });
  }

  // Lane heights from the tallest column stack.
  const laneContent = new Array<number>(model.lanes.length).fill(0);
  for (const [k, h] of stackHeight) {
    const lane = Number(k.split(':')[0]);
    laneContent[lane] = Math.max(laneContent[lane] ?? 0, h);
  }
  const lanes: LaneBox[] = [];
  let y = 0;
  model.lanes.forEach((l, i) => {
    const h = Math.max(G.laneMinHeight, (laneContent[i] ?? 0) + G.lanePadY * 2);
    lanes.push({ id: l.id, index: i, y, h });
    y += h;
  });
  const height = y;
  const width = colX(Math.max(0, model.stages.length - 1)) + G.nodeWidth + G.worldPadX + G.columnGap;

  const stages = new Map<string, StageBox>();
  const activities = new Map<string, Box>();
  for (const s of model.stages) {
    const lane = lanes[s.lane.index]!;
    const { offset, h } = stageOffsets.get(s.id)!;
    const isExpanded = expanded.has(s.id) && s.activities.length > 0;
    const box: StageBox = { stageId: s.id, laneIndex: s.lane.index, col: s.index, expanded: isExpanded, x: colX(s.index), y: lane.y + G.lanePadY + offset, w: G.nodeWidth, h };
    stages.set(s.id, box);
    if (isExpanded) {
      s.activities.forEach((a, i) => {
        activities.set(a.key, {
          x: box.x + 10,
          y: box.y + G.nodeHeight + G.activityTop + i * G.activityRow - 6,
          w: box.w - 20,
          h: G.activityRow - 4,
        });
      });
    }
  }

  const excursions: ExcursionBox[] = excursionOffsets.map(({ key, group, offset, h }) => {
    const lane = lanes[model.laneById.get(group.laneId)!.index]!;
    const sb = stages.get(group.stage.id)!;
    return {
      id: `exc:${key}`,
      stageId: group.stage.id,
      laneId: group.laneId,
      cycles: group.cycles,
      above: lane.index < sb.laneIndex,
      x: sb.x + (G.nodeWidth - G.excursionWidth) / 2,
      y: lane.y + G.lanePadY + offset,
      w: G.excursionWidth,
      h,
    };
  });

  const terminals: TerminalBox[] = [];
  if (model.rejection) {
    const sb = stages.get(model.rejection.stageId);
    if (sb) {
      const size = G.terminalSize;
      terminals.push({ stageId: sb.stageId, x: sb.x + sb.w + 22, y: sb.y + G.anchorY - size / 2, w: size, h: size });
    }
  }

  // ---- paths ----
  const paths: PathGeometry[] = [];
  const occupied = (fromCol: number, toCol: number, yMin: number, yMax: number): boolean => {
    for (const b of stages.values()) {
      if (b.col > fromCol && b.col < toCol && b.y < yMax && b.y + b.h > yMin) return true;
    }
    return false;
  };

  for (const edge of model.edges) {
    const a = stages.get(edge.from);
    const b = stages.get(edge.to);
    if (!a || !b) continue;
    const tone = edgeTone(edge);
    let d: string;
    let lx: number;
    let ly: number;
    if (b.col > a.col) {
      const x1 = a.x + a.w;
      const y1 = a.y + G.anchorY;
      const x2 = b.x - 2;
      const y2 = b.y + G.anchorY;
      const lo = Math.min(y1, y2) - 8;
      const hi = Math.max(y1, y2) + 8;
      if (b.col - a.col > 1 && occupied(a.col, b.col, lo, hi)) {
        // Lift above intervening nodes, through the top padding of the higher lane.
        const laneTop = Math.min(lanes[a.laneIndex]!.y, lanes[b.laneIndex]!.y) + 14;
        const k = 46;
        d = `M${r(x1)} ${r(y1)} C${r(x1 + k)} ${r(y1)} ${r(x1 + k)} ${r(laneTop)} ${r(x1 + 2 * k)} ${r(laneTop)} L${r(x2 - 2 * k)} ${r(laneTop)} C${r(x2 - k)} ${r(laneTop)} ${r(x2 - k)} ${r(y2)} ${r(x2)} ${r(y2)}`;
        lx = (x1 + x2) / 2;
        ly = laneTop;
      } else {
        const k = Math.max(36, (x2 - x1) * 0.5);
        d = `M${r(x1)} ${r(y1)} C${r(x1 + k)} ${r(y1)} ${r(x2 - k)} ${r(y2)} ${r(x2)} ${r(y2)}`;
        lx = cubicPoint(x1, x1 + k, x2 - k, x2, 0.5);
        ly = cubicPoint(y1, y1, y2, y2, 0.5);
      }
    } else {
      // Backward: loop over the top of both nodes.
      const x1 = a.x + a.w * 0.5;
      const y1 = a.y;
      const x2 = b.x + b.w * 0.5;
      const y2 = b.y - 2;
      const lift = 34 + Math.min(60, Math.abs(x1 - x2) * 0.08);
      const top = Math.min(y1, y2) - lift;
      d = `M${r(x1)} ${r(y1)} C${r(x1)} ${r(top)} ${r(x2)} ${r(top)} ${r(x2)} ${r(y2)}`;
      lx = (x1 + x2) / 2;
      ly = cubicPoint(y1, top, top, y2, 0.5);
    }
    paths.push({ id: `edge:${edge.id}`, d, tone, edge, ...(edge.label ? { label: edge.label } : {}), labelX: r(lx), labelY: r(ly), key: `${edge.from}->${edge.to}` });
  }

  // Rework excursions: send-back and resubmission connectors.
  for (const ex of excursions) {
    const sb = stages.get(ex.stageId)!;
    const exAbove = ex.y < sb.y;
    const sx1 = sb.x + sb.w * 0.36;
    const sx2 = sb.x + sb.w * 0.64;
    const nodeEdgeY = exAbove ? sb.y : sb.y + sb.h;
    const exEdgeY = exAbove ? ex.y + ex.h : ex.y;
    const ex1 = ex.x + ex.w * 0.3;
    const ex2 = ex.x + ex.w * 0.7;
    const dir = exAbove ? -1 : 1;
    const span = Math.abs(exEdgeY - nodeEdgeY);
    const k = Math.max(30, span * 0.45);
    const latest = ex.cycles[ex.cycles.length - 1]!;
    const sendD = `M${r(sx1)} ${r(nodeEdgeY)} C${r(sx1)} ${r(nodeEdgeY + dir * k)} ${r(ex1)} ${r(exEdgeY - dir * k)} ${r(ex1)} ${r(exEdgeY + (exAbove ? 2 : -2))}`;
    const returnD = `M${r(ex2)} ${r(exEdgeY)} C${r(ex2)} ${r(exEdgeY - dir * k)} ${r(sx2)} ${r(nodeEdgeY + dir * k)} ${r(sx2)} ${r(nodeEdgeY + (exAbove ? -2 : 2))}`;
    const returned = ex.cycles.some((c) => c.status !== 'requested');
    paths.push({
      id: `${ex.id}:send`,
      d: sendD,
      tone: 'rework',
      cycleId: ex.cycles[0]!.id,
      label: ex.cycles.length > 1 ? `Sent back ×${ex.cycles.length}` : 'Sent back',
      labelX: r((sx1 + ex1) / 2 - 18),
      labelY: r((nodeEdgeY + exEdgeY) / 2),
    });
    paths.push({
      id: `${ex.id}:return`,
      d: returnD,
      tone: returned ? 'rework' : 'rework-pending',
      cycleId: (ex.cycles.find((c) => c.status !== 'requested') ?? latest).id,
      label: returned ? 'Resubmitted' : 'Awaiting resubmission',
      labelX: r((sx2 + ex2) / 2 + 18),
      labelY: r((nodeEdgeY + exEdgeY) / 2),
    });
  }

  // Rework returned to a specific stage: backward loop + forward resubmission arc.
  stageReturns.forEach(({ stage, target, cycle }, i) => {
    const a = stages.get(stage.id)!;
    const b = stages.get(target.id)!;
    const x1 = a.x + a.w * 0.4;
    const x2 = b.x + b.w * 0.6;
    const lift = 46 + i * 10;
    const top = Math.min(a.y, b.y) - lift;
    paths.push({
      id: `rw:${cycle.id}:send`,
      d: `M${r(x1)} ${r(a.y)} C${r(x1)} ${r(top)} ${r(x2)} ${r(top)} ${r(x2)} ${r(b.y - 2)}`,
      tone: 'rework',
      cycleId: cycle.id,
      label: `Sent back #${cycle.attempt}`,
      labelX: r((x1 + x2) / 2),
      labelY: r(cubicPoint(a.y, top, top, b.y, 0.5)),
    });
  });

  // Self-loops: rework without a known return target.
  for (const [stageId, cycles] of selfLoops) {
    const a = stages.get(stageId)!;
    const x1 = a.x + a.w - 40;
    const x2 = a.x + a.w - 92;
    const top = a.y - 30;
    paths.push({
      id: `self:${stageId}`,
      d: `M${r(x1)} ${r(a.y)} C${r(x1 + 6)} ${r(top)} ${r(x2 - 6)} ${r(top)} ${r(x2)} ${r(a.y - 2)}`,
      tone: 'rework',
      cycleId: cycles[0]!.id,
      label: `Rework ×${cycles.length}`,
      labelX: r((x1 + x2) / 2),
      labelY: r(top + 4),
    });
  }

  for (const t of terminals) {
    const sb = stages.get(t.stageId)!;
    const y1 = sb.y + G.anchorY;
    paths.push({
      id: `terminal:${t.stageId}`,
      d: `M${r(sb.x + sb.w)} ${r(y1)} L${r(t.x - 2)} ${r(y1)}`,
      tone: 'rejected',
      labelX: r(t.x + t.w / 2),
      labelY: r(t.y + t.h + 14),
    });
  }

  return { width, height, lanes, stages, activities, excursions, terminals, paths };
}

/** Bounding box of everything that should be visible in "fit to view". */
export function contentBounds(layout: JourneyLayout): Box {
  let minY = Infinity;
  let maxY = -Infinity;
  for (const b of layout.stages.values()) {
    minY = Math.min(minY, b.y);
    maxY = Math.max(maxY, b.y + b.h);
  }
  for (const e of layout.excursions) {
    minY = Math.min(minY, e.y);
    maxY = Math.max(maxY, e.y + e.h);
  }
  if (!Number.isFinite(minY)) return { x: 0, y: 0, w: layout.width, h: layout.height };
  // Include the full lanes so lane bands frame the content.
  return { x: 0, y: 0, w: layout.width, h: Math.max(layout.height, maxY) };
}
