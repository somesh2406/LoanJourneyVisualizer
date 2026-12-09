/**
 * Journey data contract, schema version 2.0.
 *
 * These TypeScript definitions are the single source of truth. The JSON Schema in
 * `schema/journey-data.schema.json` is generated from them (`npm run schema`) and a CI check
 * (`npm run schema:check`) fails when the two drift apart.
 *
 * The contract separates:
 * 1. `definition`  – the expected process (lanes, systems, stages, activities, transitions).
 * 2. `execution`   – one running or finished instance (states, ordered events, rework, rejection).
 * 3. `context`     – optional display metadata about the instance (e.g. a loan application).
 * 4. SLA targets   – optional, on stage/activity definitions; never inferred.
 *
 * Timestamps are ISO 8601 strings with an explicit offset (`Z` or `±hh:mm`), e.g.
 * `2026-11-24T14:15:00+05:30`. Timestamps without an offset are rejected by the validator,
 * because their instant would depend on the viewer's time zone.
 */

/** The schema version this SDK reads. */
export type JourneySchemaVersion = '2.0';

/**
 * Identifier used for lanes, systems, stages, activities, events and cycles.
 * @pattern ^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$
 */
export type Identifier = string;

/**
 * ISO 8601 date-time with an explicit offset.
 * @format date-time
 */
export type IsoDateTime = string;

/**
 * Status identifier. The built-in statuses are `COMPLETED`, `IN_PROGRESS`, `PENDING`,
 * `SENT_BACK`, `REJECTED` and `SKIPPED`. Additional statuses can be declared in
 * `definition.statuses`.
 * @pattern ^[A-Z][A-Z0-9_]{0,63}$
 */
export type StatusId = string;

/** Built-in status identifiers, always available. */
export type BuiltInStatus = 'COMPLETED' | 'IN_PROGRESS' | 'PENDING' | 'SENT_BACK' | 'REJECTED' | 'SKIPPED';

/**
 * Semantic tone used to style a status. Every status maps to exactly one tone.
 * - `success`: finished successfully · `active`: being worked on · `pending`: not started
 * - `rework`: returned for correction · `danger`: terminated / failed · `neutral`: skipped or not applicable
 * - `info`: informational custom states · `warning`: attention needed but not rework
 */
export type StatusTone = 'success' | 'active' | 'pending' | 'rework' | 'danger' | 'neutral' | 'info' | 'warning';

/** Declares a custom status (or relabels a built-in one). */
export interface StatusDefinition {
  id: StatusId;
  /** Human-readable label, e.g. "On hold". */
  label: string;
  tone: StatusTone;
  /** Longer explanation, used by screen readers and the legend. */
  description?: string;
  /** True when an item in this status is finished (counts towards completion). */
  terminal?: boolean;
}

/** Icon keyword for a system. Unknown keywords fall back to `generic`. */
export type SystemIcon = 'mobile' | 'web' | 'engine' | 'core' | 'signature' | 'bank' | 'api' | 'database' | 'person' | 'generic';

/** A system that executes stages or activities. */
export interface SystemDefinition {
  id: Identifier;
  name: string;
  /** Short label for dense layouts. */
  shortName?: string;
  /** Category, e.g. "Underwriting & Policy Rules". */
  category?: string;
  description?: string;
  icon?: SystemIcon;
}

/** A swimlane: the role, team or system tier responsible for stages placed in it. */
export interface LaneDefinition {
  id: Identifier;
  name: string;
  /** Short label used when the lane rail is collapsed. Defaults to initials of `name`. */
  shortLabel?: string;
  /** Responsible role, e.g. "Credit Manager". */
  role?: string;
  description?: string;
  /**
   * Accent colour for the lane: `#rgb`, `#rrggbb`, `rgb(...)`, `hsl(...)` or `oklch(...)`.
   * Anything else is rejected, so payload values can never inject CSS.
   */
  accent?: string;
}

/** Optional service-level target. Thresholds are never inferred by the SDK. */
export interface SlaTarget {
  /**
   * Target duration in minutes; a measured duration above this is "breached".
   * @exclusiveMinimum 0
   */
  targetMinutes: number;
  /**
   * Optional warning threshold in minutes; a measured duration above this (and within target) is "at risk".
   * Without it there is no "at risk" state.
   * @exclusiveMinimum 0
   */
  warningMinutes?: number;
}

/** A nested activity inside a stage. */
export interface ActivityDefinition {
  id: Identifier;
  name: string;
  shortName?: string;
  description?: string;
  /** Lane responsible for this activity; defaults to the stage's lane. */
  laneId?: Identifier;
  /** System executing this activity; defaults to the stage's system. */
  systemId?: Identifier;
  sla?: SlaTarget;
}

/** A stage of the process. Array order in `definition.stages` is the expected order. */
export interface StageDefinition {
  id: Identifier;
  name: string;
  /** Short code, e.g. "QDE". */
  shortName?: string;
  description?: string;
  laneId: Identifier;
  /** Default system for this stage. */
  systemId?: Identifier;
  activities?: ActivityDefinition[];
  /** True when the process allows this stage to send work back for clarification. Informational. */
  reworkAllowed?: boolean;
  sla?: SlaTarget;
}

/** Relationship kind between two stages. */
export type TransitionKind = 'sequential' | 'conditional' | 'rework';

/**
 * An expected relationship between two stages. When `definition.transitions` is omitted,
 * consecutive stages are connected sequentially.
 */
export interface TransitionDefinition {
  id?: Identifier;
  from: Identifier;
  to: Identifier;
  /** Defaults to `sequential`. */
  kind?: TransitionKind;
  /** Short label drawn on the connector, e.g. "Amount > ₹10L". */
  label?: string;
}

/** The expected process. Immutable for a given `version`. */
export interface ProcessDefinition {
  id: Identifier;
  name: string;
  version: string;
  description?: string;
  lanes: LaneDefinition[];
  systems?: SystemDefinition[];
  stages: StageDefinition[];
  transitions?: TransitionDefinition[];
  /** Custom statuses, or relabelled built-ins. */
  statuses?: StatusDefinition[];
}

/** A person or automated agent. */
export interface Actor {
  name: string;
  /** Role or title, e.g. "Credit Manager". */
  role?: string;
  /** True for automated agents (routers, gateways, schedulers). */
  automated?: boolean;
}

/** Facts shared by stage and activity runtime state. */
export interface RuntimeStateBase {
  status: StatusId;
  startedAt?: IsoDateTime;
  completedAt?: IsoDateTime;
  owner?: Actor;
  /** System that handled it; defaults to the definition's system. */
  systemId?: Identifier;
  /** Why it is waiting (only meaningful while not finished). */
  waitingReason?: string;
  notes?: string;
  /** Display override for the previous step. When absent, it is derived from events and transitions. */
  previousStepLabel?: string;
  /** Display override for the next step. When absent, it is derived from transitions. */
  nextStepLabel?: string;
  rejectionReason?: string;
}

/** Latest state of a stage. Stages without a state are `PENDING`. */
export interface StageState extends RuntimeStateBase {
  stageId: Identifier;
}

/** Latest state of an activity. Activities without a state are `PENDING`. */
export interface ActivityState extends RuntimeStateBase {
  stageId: Identifier;
  activityId: Identifier;
}

/**
 * What an event records.
 * - `started` / `completed`: work began / finished on the stage or activity
 * - `progressed`: an intermediate update (e.g. routed to a queue)
 * - `sent_back`: returned for clarification (rework requested)
 * - `resubmitted`: clarification answered and returned
 * - `rejected`: the journey was terminated
 * - `skipped`: deliberately not executed (e.g. a conditional branch)
 * - `note`: informational
 */
export type ExecutionEventKind = 'started' | 'progressed' | 'completed' | 'sent_back' | 'resubmitted' | 'rejected' | 'skipped' | 'note';

/**
 * One recorded execution event. Events are the actual path: replay, the timeline and
 * the execution graph are all built from them, ordered by `sequence`.
 */
export interface ExecutionEvent {
  id: Identifier;
  /**
   * Explicit ordering. Unique within an execution. Ties are not allowed, so ordering never
   * depends on timestamps or array position.
   * @asType integer
   * @minimum 0
   */
  sequence: number;
  kind: ExecutionEventKind;
  stageId: Identifier;
  activityId?: Identifier;
  /** Status of the stage (or activity) after this event. */
  status: StatusId;
  timestamp?: IsoDateTime;
  title?: string;
  description?: string;
  actor?: Actor;
  systemId?: Identifier;
  /**
   * Execution attempt this event belongs to (1 = first execution). When omitted, it is derived:
   * a stage or activity re-entered after it was left, or worked on again after a send-back,
   * starts a new attempt.
   * @asType integer
   * @minimum 1
   */
  attempt?: number;
  /** Rework cycle this event belongs to. */
  reworkCycleId?: Identifier;
}

/** Status of a rework cycle. */
export type ReworkCycleStatus = 'requested' | 'resubmitted' | 'resolved';

/** Where a send-back returned the work to. Omit both fields when unknown. */
export interface ReworkTarget {
  laneId?: Identifier;
  stageId?: Identifier;
}

/** One clarification / send-back cycle: request → resubmission → resolution. */
export interface ReworkCycle {
  id: Identifier;
  /** Stage that requested the clarification. */
  stageId: Identifier;
  activityId?: Identifier;
  /**
   * 1-based cycle number for this stage.
   * @asType integer
   * @minimum 1
   */
  attempt: number;
  status: ReworkCycleStatus;
  reason: string;
  requestedAt?: IsoDateTime;
  requestedBy?: Actor;
  returnTo?: ReworkTarget;
  resubmittedAt?: IsoDateTime;
  resubmittedBy?: Actor;
  resubmissionNote?: string;
  resolvedAt?: IsoDateTime;
  resolution?: string;
}

/** Current position of the instance. */
export interface ExecutionCurrent {
  stageId: Identifier;
  activityId?: Identifier;
  /** Plain-language reason the instance is waiting. */
  waitingReason?: string;
  previousStepLabel?: string;
  nextStepLabel?: string;
}

/** Recorded rejection of the instance. */
export interface ExecutionRejection {
  stageId: Identifier;
  activityId?: Identifier;
  reason: string;
  at?: IsoDateTime;
  by?: Actor;
}

/** One execution of the process. */
export interface ProcessExecution {
  instanceId: Identifier;
  /** Overall status of the instance. */
  status: StatusId;
  startedAt?: IsoDateTime;
  updatedAt?: IsoDateTime;
  /** Current position. When omitted it is derived from the last event. */
  current?: ExecutionCurrent;
  stageStates?: StageState[];
  activityStates?: ActivityState[];
  events: ExecutionEvent[];
  reworkCycles?: ReworkCycle[];
  rejection?: ExecutionRejection;
}

/** Monetary amount. */
export interface MoneyAmount {
  value: number;
  /**
   * ISO 4217 currency code, e.g. "INR".
   * @pattern ^[A-Z]{3}$
   */
  currency: string;
}

/** Optional display metadata about the instance. Never required for the journey canvas. */
export interface JourneyContext {
  /** Business reference, e.g. a loan application number. */
  reference?: string;
  /** Title for the instance, e.g. the borrower or business name. */
  title?: string;
  /** Product or case type, e.g. "MSME Secured Loan". */
  product?: string;
  amount?: MoneyAmount;
  /** Branch, region or owning unit. */
  unit?: string;
  /**
   * Progress reported by the host system (0–100). Displayed as "reported"; the SDK never computes a percentage itself.
   * @minimum 0
   * @maximum 100
   */
  reportedProgress?: number;
  /** Additional label/value pairs displayed as text. */
  attributes?: ContextAttribute[];
}

export interface ContextAttribute {
  label: string;
  value: string;
}

/** Root payload accepted by every SDK component. */
export interface JourneyData {
  schemaVersion: JourneySchemaVersion;
  definition: ProcessDefinition;
  execution: ProcessExecution;
  context?: JourneyContext;
}
