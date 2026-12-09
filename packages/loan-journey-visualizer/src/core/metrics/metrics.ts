import type { SlaTarget } from '../contract/types';
import type { EventModel, JourneyModel, StageModel } from '../model/model';
import { parseTime } from '../../utils/format';

/**
 * A measured duration. `kind` says how it was obtained, so the UI never presents an
 * estimate as a measurement:
 * - `measured`: both start and completion timestamps exist
 * - `running`: start exists, item not finished; value = now − start
 * - `unknown`: not enough data (no value)
 */
export type DurationMetric =
  | { kind: 'measured'; ms: number }
  | { kind: 'running'; ms: number }
  | { kind: 'unknown' };

export type SlaState = 'within' | 'at-risk' | 'breached' | 'unknown';

export interface SlaMetric {
  target: SlaTarget;
  state: SlaState;
  /** Minutes over target when breached. */
  overByMinutes?: number;
}

export interface StageMetrics {
  stageId: string;
  name: string;
  laneId: string;
  statusId: string;
  duration: DurationMetric;
  /** Time between the previous visited stage's completion and this stage's start (handoff / queue). */
  handoffGap: DurationMetric;
  attempts: number;
  reworkCycles: number;
  sla?: SlaMetric;
}

export interface ReworkSummary {
  totalCycles: number;
  openCycles: number;
  stagesWithRework: Array<{ stageId: string; name: string; cycles: number; attempts: number }>;
  /** Stages or activities executed more than once according to events. */
  repeatedExecutions: Array<{ key: string; label: string; attempts: number }>;
  reasons: Array<{ cycleId: string; stageId: string; attempt: number; reason: string; status: string; resolution?: string }>;
}

export interface ConformanceSummary {
  /** Recorded stage-to-stage transitions. */
  recordedTransitions: number;
  /** Recorded transitions that exist in the definition. */
  conformingTransitions: number;
  deviations: Array<{ from: string; to: string; count: number }>;
  skippedStages: string[];
}

export interface JourneyMetrics {
  totalStages: number;
  /** Count per status id. */
  statusCounts: Record<string, number>;
  /** Stages whose status is terminal and not danger/neutral (i.e. completed successfully). */
  completedStages: number;
  remainingStages: number;
  skippedStages: number;
  totalEvents: number;
  /** Reported by the host (context.reportedProgress), never computed. */
  reportedProgress?: number;
  stages: StageMetrics[];
  /** Overall elapsed: first event/start → last event or now when running. */
  elapsed: DurationMetric;
  longestStage?: StageMetrics;
  measuredStageCount: number;
  rework: ReworkSummary;
  conformance: ConformanceSummary;
  sla: { within: number; atRisk: number; breached: number; withTarget: number };
  firstEventAt?: string;
  lastEventAt?: string;
}

function duration(start?: string, end?: string, finished = true, now = Date.now()): DurationMetric {
  const s = parseTime(start);
  const e = parseTime(end);
  if (s !== undefined && e !== undefined && e >= s) return { kind: 'measured', ms: e - s };
  if (s !== undefined && e === undefined && !finished && now >= s) return { kind: 'running', ms: now - s };
  return { kind: 'unknown' };
}

function sla(target: SlaTarget | undefined, d: DurationMetric): SlaMetric | undefined {
  if (!target) return undefined;
  if (d.kind === 'unknown') return { target, state: 'unknown' };
  const minutes = d.ms / 60000;
  if (minutes > target.targetMinutes) return { target, state: 'breached', overByMinutes: Math.round(minutes - target.targetMinutes) };
  if (target.warningMinutes !== undefined && minutes > target.warningMinutes) return { target, state: 'at-risk' };
  // A running item within target is only "within so far"; it is reported as within.
  return { target, state: 'within' };
}

const START_KINDS = new Set(['started', 'progressed', 'resubmitted']);
const END_KINDS = new Set(['completed', 'rejected', 'skipped']);

/**
 * Start/end for a node: explicit state timestamps first, then recorded events
 * (first started/progressed event; last completing event once the node is terminal).
 * A node with only a completion event has no measurable duration.
 */
function bounds(state: { startedAt?: string; completedAt?: string } | undefined, events: EventModel[], terminal: boolean): [string | undefined, string | undefined] {
  const start = state?.startedAt ?? events.find((e) => e.timestamp && START_KINDS.has(e.kind))?.timestamp;
  let end = state?.completedAt;
  if (end === undefined && terminal) {
    for (let i = events.length - 1; i >= 0; i--) {
      const e = events[i]!;
      if (e.timestamp && END_KINDS.has(e.kind)) {
        end = e.timestamp;
        break;
      }
    }
  }
  return [start, end];
}

function stageDuration(stage: StageModel, now: number): DurationMetric {
  const terminal = stage.status.terminal;
  const [start, end] = bounds(stage.state, stage.events, terminal);
  return duration(start, end, terminal || stage.status.tone === 'pending', now);
}

/**
 * Computes journey metrics strictly from supplied data.
 * `now` is used only for running durations; pass a fixed value for deterministic output.
 */
export function computeJourneyMetrics(model: JourneyModel, now: number = Date.now()): JourneyMetrics {
  const statusCounts: Record<string, number> = {};
  let completed = 0;
  let skipped = 0;
  for (const s of model.stages) {
    statusCounts[s.status.id] = (statusCounts[s.status.id] ?? 0) + 1;
    if (s.status.tone === 'success') completed++;
    if (s.status.tone === 'neutral' && s.status.terminal) skipped++;
  }

  // Previous visited stage per stage (first visit), for handoff gaps.
  const prevVisited = new Map<string, string>();
  model.visits.forEach((v, i) => {
    if (i > 0 && !prevVisited.has(v.stageId)) prevVisited.set(v.stageId, model.visits[i - 1]!.stageId);
  });

  const stages: StageMetrics[] = model.stages.map((s) => {
    const d = stageDuration(s, now);
    const prevId = prevVisited.get(s.id);
    const prev = prevId ? model.stageById.get(prevId) : undefined;
    const gap = prev ? duration(prev.state?.completedAt, s.state?.startedAt) : ({ kind: 'unknown' } as DurationMetric);
    const m: StageMetrics = {
      stageId: s.id,
      name: s.def.name,
      laneId: s.lane.id,
      statusId: s.status.id,
      duration: d,
      handoffGap: gap,
      attempts: s.attempts,
      reworkCycles: s.reworkCycles.length,
    };
    const slaM = sla(s.def.sla, d);
    if (slaM) m.sla = slaM;
    return m;
  });

  const measured = stages.filter((s) => s.duration.kind === 'measured');
  const longestStage = measured.reduce<StageMetrics | undefined>(
    (best, s) => (!best || (s.duration as { ms: number }).ms > (best.duration as { ms: number }).ms ? s : best),
    undefined,
  );

  const timed = model.events.filter((e) => e.timestamp);
  const firstEventAt = model.data.execution.startedAt ?? timed[0]?.timestamp;
  const lastEventAt = timed[timed.length - 1]?.timestamp;
  const elapsed = duration(firstEventAt, model.finished ? lastEventAt : undefined, model.finished, now);

  // Rework
  const repeated: ReworkSummary['repeatedExecutions'] = [];
  for (const s of model.stages) {
    if (s.attempts > 1) repeated.push({ key: s.id, label: s.def.name, attempts: s.attempts });
    for (const a of s.activities) if (a.attempts > 1) repeated.push({ key: a.key, label: `${s.def.name} › ${a.def.name}`, attempts: a.attempts });
  }
  const rework: ReworkSummary = {
    totalCycles: model.reworkCycles.length,
    openCycles: model.reworkCycles.filter((c) => c.status !== 'resolved' && !model.finished).length,
    stagesWithRework: model.stages
      .filter((s) => s.reworkCycles.length > 0)
      .map((s) => ({ stageId: s.id, name: s.def.name, cycles: s.reworkCycles.length, attempts: s.attempts })),
    repeatedExecutions: repeated,
    reasons: model.reworkCycles.map((c) => ({
      cycleId: c.id,
      stageId: c.stageId,
      attempt: c.attempt,
      reason: c.reason,
      status: c.status,
      ...(c.resolution ? { resolution: c.resolution } : {}),
    })),
  };

  // Conformance
  const defined = new Set(model.edges.filter((e) => e.inDefinition).map((e) => `${e.from}->${e.to}`));
  let recorded = 0;
  let conforming = 0;
  const devMap = new Map<string, number>();
  const returnLinks = new Set(
    model.reworkCycles.flatMap((c) => (c.returnTo?.stageId ? [`${c.stageId}->${c.returnTo.stageId}`, `${c.returnTo.stageId}->${c.stageId}`] : [])),
  );
  for (let i = 1; i < model.visits.length; i++) {
    const k = `${model.visits[i - 1]!.stageId}->${model.visits[i]!.stageId}`;
    recorded++;
    if (defined.has(k) || returnLinks.has(k)) conforming++;
    else devMap.set(k, (devMap.get(k) ?? 0) + 1);
  }
  const conformance: ConformanceSummary = {
    recordedTransitions: recorded,
    conformingTransitions: conforming,
    deviations: [...devMap].map(([k, count]) => {
      const [from, to] = k.split('->') as [string, string];
      return { from, to, count };
    }),
    skippedStages: model.stages.filter((s) => s.status.id === 'SKIPPED').map((s) => s.id),
  };

  const withTarget = stages.filter((s) => s.sla);
  const reported = model.data.context?.reportedProgress;

  return {
    totalStages: model.stages.length,
    statusCounts,
    completedStages: completed,
    remainingStages: model.stages.filter((s) => !s.status.terminal).length,
    skippedStages: skipped,
    totalEvents: model.events.length,
    ...(reported !== undefined ? { reportedProgress: reported } : {}),
    stages,
    elapsed,
    ...(longestStage ? { longestStage } : {}),
    measuredStageCount: measured.length,
    rework,
    conformance,
    sla: {
      within: withTarget.filter((s) => s.sla!.state === 'within').length,
      atRisk: withTarget.filter((s) => s.sla!.state === 'at-risk').length,
      breached: withTarget.filter((s) => s.sla!.state === 'breached').length,
      withTarget: withTarget.length,
    },
    ...(firstEventAt ? { firstEventAt } : {}),
    ...(lastEventAt ? { lastEventAt } : {}),
  };
}

/** Duration of an activity, using its state timestamps. */
export function activityDuration(model: JourneyModel, key: string, now: number = Date.now()): DurationMetric {
  const a = model.activityByKey.get(key);
  if (!a) return { kind: 'unknown' };
  const [start, end] = bounds(a.state, a.events, a.status.terminal);
  return duration(start, end, a.status.terminal || a.status.tone === 'pending', now);
}

export function stageDurationMetric(model: JourneyModel, stageId: string, now: number = Date.now()): DurationMetric {
  const s = model.stageById.get(stageId);
  return s ? stageDuration(s, now) : { kind: 'unknown' };
}
