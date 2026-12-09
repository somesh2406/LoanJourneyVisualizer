# Data contract (v2.0)

Every SDK component takes one payload, `JourneyData`. It separates **what the process is** (`definition`) from **what happened to this instance** (`execution`), plus optional display `context`.

- TypeScript types: `packages/loan-journey-visualizer/src/core/contract/types.ts`. They are the single source of truth.
- JSON Schema: `packages/loan-journey-visualizer/schema/journey-data.schema.json`, generated from the types by `npm run schema`. It is published as `@loan-journey-visualizer/sdk/schema.json`. CI checks freshness with `npm run schema:check`.
- Runtime validation: `validateJourneyData(input)` applies everything the schema can express, plus referential rules it cannot. Tests check that both agree on every fixture and on a set of structurally invalid payloads.

```ts
interface JourneyData {
  schemaVersion: '2.0';
  definition: ProcessDefinition;
  execution: ProcessExecution;
  context?: JourneyContext;
}
```

## Versioning

| Payload `schemaVersion` | Result |
|---|---|
| `2.0` | Accepted. |
| `2.x`, x > 0 | Accepted, with a `version` warning. Unknown properties are ignored with `unknown-property` warnings, so additive minor versions render. |
| anything else (`1.0.0`, `3.0`, missing) | Rejected with a `version` error. |

Breaking contract changes bump the major version, together with the package major.

## Primitive formats

| Type | Rule |
|---|---|
| `Identifier` | `^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$`. Used for every id. |
| `IsoDateTime` | ISO 8601 date-time with an explicit offset: `2026-11-24T14:15:00+05:30` or `…Z`. A local time without an offset is rejected, because its instant would be ambiguous. |
| `StatusId` | `^[A-Z][A-Z0-9_]{0,63}$`. Built in: `COMPLETED`, `IN_PROGRESS`, `PENDING`, `SENT_BACK`, `REJECTED`, `SKIPPED`. |
| colour (`lane.accent`) | Hex, or `rgb()/hsl()/oklch()/oklab()`. `url()`, `var()`, `calc()`, `expression()` are refused. |
| strings | Non-empty where required, max 4,000 characters. |

## Definition

```ts
interface ProcessDefinition {
  id: Identifier;
  name: string;
  version: string;
  description?: string;
  lanes: LaneDefinition[];             // at least one; order = top-to-bottom
  systems?: SystemDefinition[];
  stages: StageDefinition[];           // at least one; order = left-to-right
  transitions?: TransitionDefinition[]; // omitted → sequential stage order
  statuses?: StatusDefinition[];       // custom statuses (and overrides of built-in labels/tones)
}
```

| Object | Fields |
|---|---|
| `LaneDefinition` | `id`, `name`, `shortLabel?` (badge, defaults to initials), `role?`, `description?`, `accent?` |
| `SystemDefinition` | `id`, `name`, `shortName?`, `category?`, `description?`, `icon?` (`mobile`, `web`, `engine`, `core`, `signature`, `bank`, `api`, `database`, `person`, …; unknown icons warn and fall back) |
| `StageDefinition` | `id`, `name`, `shortName?`, `description?`, `laneId`, `systemId?`, `activities?`, `reworkAllowed?`, `sla?` |
| `ActivityDefinition` | `id`, `name`, `shortName?`, `description?`, `laneId?` (defaults to the stage lane), `systemId?`, `sla?` |
| `TransitionDefinition` | `id?`, `from`, `to`, `kind?` (`sequential`, `conditional`, `rework`), `label?` |
| `StatusDefinition` | `id`, `label`, `tone` (`success`, `active`, `pending`, `rework`, `danger`, `neutral`, `info`, `warning`), `description?`, `terminal?` |
| `SlaTarget` | `targetMinutes` (> 0), `warningMinutes?` (≤ target) |

Statuses drive colour **and** an icon and a label, so they never rely on colour alone. A custom status such as `FLAGGED` needs a tone; the tone picks the colour and icon family.

## Execution

```ts
interface ProcessExecution {
  instanceId: Identifier;
  status: StatusId;                  // overall status
  startedAt?: IsoDateTime;
  updatedAt?: IsoDateTime;
  current?: ExecutionCurrent;        // { stageId, activityId?, waitingReason?, previousStepLabel?, nextStepLabel? }
  stageStates?: StageState[];        // { stageId, status, startedAt?, completedAt?, owner?, systemId?, waitingReason?, notes?, rejectionReason?, … }
  activityStates?: ActivityState[];  // { stageId, activityId, … same fields }
  events: ExecutionEvent[];          // the actual path; may be empty
  reworkCycles?: ReworkCycle[];
  rejection?: ExecutionRejection;    // { stageId, activityId?, reason, at?, by? }
}
```

### Events: the actual path

```ts
interface ExecutionEvent {
  id: Identifier;
  sequence: number;      // integer ≥ 0, unique; defines order (timestamps may be missing or tied)
  kind: 'started' | 'progressed' | 'completed' | 'sent_back' | 'resubmitted' | 'rejected' | 'skipped' | 'note';
  stageId: Identifier;
  activityId?: Identifier;
  status: StatusId;      // status of the stage/activity after this event
  timestamp?: IsoDateTime;
  title?: string;
  description?: string;
  actor?: { name: string; role?: string; automated?: boolean };
  systemId?: Identifier;
  attempt?: number;      // explicit attempt number; otherwise derived
  reworkCycleId?: Identifier;
}
```

How the SDK reads events:
- Events are ordered by `sequence`, never by array position or timestamp.
- **Visits and attempts.** A stage re-entered after leaving it, or after a `sent_back`, starts a new attempt. An explicit `attempt` on a stage-level event overrides the derivation; on an activity event it applies to that activity only. `note` and `skipped` events do not count as visits.
- **Edges.** Each declared transition is `traversed`, `active` (leads to the current stage), `pending`, `skipped` or `cancelled` (after a rejection). Consecutive visits with no declared transition between them become **deviation** edges, drawn distinctly and reported in insights.
- **Rework.** If `reworkCycles` is omitted, each `sent_back` event yields a derived cycle (`derived-<eventId>`), marked as derived in the UI.
- **Current position.** `execution.current`, else the last non-note event.
- **Rejection.** `execution.rejection`, else the last event with a `danger`-tone status.

### Status precedence
A stage's displayed status comes from its `stageStates` entry. Without one, it comes from its latest event. Without either, it is `PENDING`. The details drawer shows which source was used.

### Rework cycles

```ts
interface ReworkCycle {
  id: Identifier;
  stageId: Identifier;           // stage that sent the work back
  activityId?: Identifier;
  attempt: number;               // 1-based clarification number
  status: 'requested' | 'resubmitted' | 'resolved';
  reason: string;
  requestedAt?: IsoDateTime; requestedBy?: Actor;
  returnTo?: { laneId?: Identifier; stageId?: Identifier };
  resubmittedAt?: IsoDateTime; resubmittedBy?: Actor; resubmissionNote?: string;
  resolvedAt?: IsoDateTime; resolution?: string;
}
```

`returnTo.stageId` draws a backward loop to that stage. `returnTo.laneId` draws an excursion into that lane. Without either, the canvas draws a self-loop.

## Context

```ts
interface JourneyContext {
  reference?: string;          // e.g. application id
  title?: string;              // e.g. borrower name
  product?: string;
  amount?: { value: number; currency: string /* ISO 4217 */ };
  unit?: string;               // branch, region, team
  reportedProgress?: number;   // 0–100, shown only as "reported"; never recomputed
  attributes?: Array<{ label: string; value: string }>;
}
```

## Validation rules beyond the schema

| Code | Rule |
|---|---|
| `duplicate` | Ids are unique within lanes, systems, stages, a stage's activities, statuses, events, cycles. Event `sequence` values are unique. |
| `reference` | `laneId`, `systemId`, `stageId`, `activityId`, `reworkCycleId`, `returnTo`, and transition endpoints name declared items. Status ids are built in or declared. A transition cannot connect a stage to itself. |
| `order` | `completedAt` is not earlier than `startedAt`; `resubmittedAt` is not earlier than `requestedAt`. |
| `range` | At least one lane and one stage; `warningMinutes ≤ targetMinutes`; `reportedProgress` within 0–100; string lengths. |
| `unknown-property` | Warning only; the property is ignored. |

At most 500 errors are collected. The error state shows paths and messages, never payload values.

```ts
const result = validateJourneyData(input);
if (!result.valid) report(result.errors);   // [{ code, path: '/definition/stages/3/laneId', message }]
else render(result.data);                    // typed JourneyData

assertJourneyData(input); // throws JourneyValidationError (with .issues) instead
```

## Migrating from 1.x

| 1.x (`LoanJourneyData`) | 2.0 (`JourneyData`) |
|---|---|
| `schemaVersion: '1.0.0'` | `schemaVersion: '2.0'` |
| `journey.{id,name,version,description}` | `definition.{id,name,version,description}` |
| `journey.swimlanes[].{id,title,roleDescription,badge,accentColor}` | `definition.lanes[].{id,name,role,shortLabel,accent}` (`borderColor`/`bgTint` are derived from `accent`) |
| `journey.stages[].{shortCode,swimlane,defaultSystem,order}` | `definition.stages[].{shortName,laneId,systemId}`; order is array order |
| `journey.stages[].subActivities[].{swimlane,system}` | `definition.stages[].activities[].{laneId,systemId}` |
| `journey.stages[].hasClarificationLoop` | `definition.stages[].reworkAllowed` |
| free-text system names | `definition.systems[]` + `systemId` references |
| `instance.instanceId` | `execution.instanceId` |
| `instance.applicationId`, `borrowerName`, `loanProduct`, `loanAmount`+`currency`, `branchName` | `context.reference`, `title`, `product`, `amount {value,currency}`, `unit` |
| `instance.overallStatus` | `execution.status` |
| `instance.currentStageId` / `currentActivityId` / `waitingFor` / `previousCompletedStep` / `nextExpectedStep` | `execution.current.{stageId, activityId, waitingReason, previousStepLabel, nextStepLabel}` |
| `instance.progressPercentage` | `context.reportedProgress` |
| `instance.lastUpdated` | `execution.updatedAt` (ISO with offset) |
| `instance.stageInstances` (record by id) | `execution.stageStates[]` with `stageId`; `owner` becomes `{ name, role? }`; `system` becomes `systemId` |
| `instance.activityInstances` | `execution.activityStates[]` with `stageId` + `activityId` |
| `stageInstances[].reworkCount` | derived from events and cycles |
| `instance.actualPath: string[]` | `execution.events[]` (`sequence`, `kind`, `stageId`, `status`, `timestamp`, `actor`…) |
| `instance.clarificationHistory[]` | `execution.reworkCycles[]` (`reason`, `requestedAt`/`By`, `returnTo`, `resubmitted*`, `resolution`) |
