# Component API

```ts
import {
  LoanJourneyVisualizer, JourneyTimeline, JourneyInsights, JourneyStatusSummary,
  validateJourneyData, assertJourneyData, JourneyValidationError,
  buildJourneyModel, computeJourneyMetrics,
} from '@loan-journey-visualizer/sdk';
import '@loan-journey-visualizer/sdk/style.css';
```

## Common props (all components)

| Prop | Type | Default | Notes |
|---|---|---|---|
| `data` | `JourneyData` | required | Validated whenever the reference changes. Results are cached per object, so keep the reference stable. |
| `theme` | `'dark' \| 'light' \| 'auto'` | `'dark'` | `auto` follows `prefers-color-scheme`. |
| `locale` | BCP 47 string | browser | Dates, times, money. |
| `timeZone` | IANA zone | browser | Display only. Timestamps are stored with offsets. |
| `now` | `Date \| number \| string` | live clock (1-minute tick) | Evaluation time for running durations and SLA. Pass a fixed value for reports, snapshots and tests. |
| `motion` | `'system' \| 'reduced' \| 'full'` | `'system'` | `system` follows `prefers-reduced-motion`. |
| `className`, `style` | | | Applied to the component root (`.ljv-root`). |
| `errorFallback` | `ReactNode \| (issues) => ReactNode` | built-in error card | Rendered when `data` is invalid. |
| `onValidationError` | `(result: ValidationResult) => void` | | Called once per invalid payload. |

## `LoanJourneyVisualizer`

| Prop | Type | Default | Notes |
|---|---|---|---|
| `variant` | `'full' \| 'card' \| 'compact' \| 'auto'` | `'full'` | `auto` measures its container (ResizeObserver) and uses `compact` under `compactBelow`. |
| `compactBelow` | `number` | `640` | px. |
| `height` | `number \| string` | `640` | Height of the full canvas. Ignored in fullscreen. |
| `ariaLabel` | `string` | context title or process name | Name of the canvas region. |
| `defaultExpanded` | `'current' \| 'all' \| 'none' \| string[]` | `'current'` | Stages whose activities are shown initially. |
| `initialView` | `'current' \| 'fit'` | `'current'` | Initial camera. `current` frames the current stage, with neighbours when they stay readable. |
| `showHeader` / `showMinimap` / `showLegend` | `boolean` | `true` | The minimap and legend hide automatically in narrow containers. |
| `replayEnabled` | `boolean` | `true` | Shows the Replay action. |
| `replay` | `ReplayConfig` | | `{ stepMs = 1400, speed = 1, autoPlay = false, followCamera = true }`. |
| `onReplayChange` | `(info: ReplayInfo) => void` | | `{ phase: 'idle' \| 'playing' \| 'paused' \| 'ended', index, total, speed, eventId? }`. |
| `detailsMode` | `'modal' \| 'none'` | `'modal'` | `none`: selection callbacks fire, no built-in drawer. |
| `selection` | `JourneySelection \| null` | | Controlled. An external change brings the item into view, expanding its stage if needed. |
| `defaultSelection` | `JourneySelection \| null` | `null` | Uncontrolled initial selection. |
| `onSelectionChange` | `(sel \| null) => void` | | Fires on clicks in the canvas, compact list and drawer navigation, and on close (`null`). |
| `onStageSelect` | `(info: StageSelectInfo) => void` | | `{ stageId, name, laneId, status, statusLabel, isCurrent, attempts, reworkCycles, definition, state? }`. |
| `onActivitySelect` | `(info: ActivitySelectInfo) => void` | | Same shape for activities. |
| `onOpenFullView` | `() => void` | | Card variant only. Without it, the card opens the full journey in a built-in full-screen dialog. |
| `ref` | `JourneyVisualizerHandle` | | Full variant (and `auto` while showing full). |

```ts
type JourneySelection =
  | { kind: 'stage'; stageId: string }
  | { kind: 'activity'; stageId: string; activityId: string }
  | { kind: 'rework'; stageId: string; cycleId?: string }; // opens the stage on its Rework tab
```

### Imperative handle

```ts
interface JourneyVisualizerHandle {
  fitToView(): void;
  focus(selection: JourneySelection): void;   // pan/zoom to a stage or activity
  zoomTo(zoom: number): void;                 // 0.2 – 2
  expandAll(): void;
  collapseAll(): void;
  openDetails(selection: JourneySelection): void;
  closeDetails(): void;
  replay: { play(); pause(); restart(); stop(); next(); previous(); seek(index: number); setSpeed(speed: number) };
}
```

### Built-in UI of the full variant
- **Header:** process name and version, reference, title, product, amount, unit, updated time, overall status, stage-completion ring, event count, rework cycles, reported progress (only if supplied).
- **Canvas:** lane bands; stage cards (index, short code, status icon and label, name, system, owner, activity progress, attempts, duration); expandable activities; connectors by state; rework excursions and loops; a terminal marker for rejections; a "Now" or "Ended here" tag.
- **Lane rail:** collapsible. Name, role, per-stage status pips, completed count, and the active lane. Click a lane to bring it into view.
- **Toolbar:** expand/collapse all, zoom out/in, zoom read-out (reset to 100%), fit, go to current, "Where is it?", Replay, fullscreen. Narrow containers keep navigation and actions only.
- **Legend** and **minimap** (click to navigate).
- **Details drawer:** stage tabs Overview, Activities, Rework, Events; an activity view; previous/next navigation.

## `JourneyTimeline`

| Prop | Type | Default |
|---|---|---|
| `selection` | `JourneySelection \| null` | Highlights related events. |
| `onSelectionChange` | `(sel) => void` | Fired by the stage/activity chip on each event. |
| `activeEventId` | `string` | Marks an event (e.g. `ReplayInfo.eventId`) and scrolls it into view inside the list only, never the page. |
| `onEventSelect` | `(eventId) => void` | When set, event titles become buttons. |
| `order` | `'asc' \| 'desc'` | `'asc'` |
| `defaultFilter` | `'all' \| 'rework'` | `'all'`. The filter control appears only when rework events exist. |
| `maxHeight` | `number \| string` | `520` |
| `title` | `string` | `'Execution timeline'` |

## `JourneyInsights`

Everything shown is derived from recorded data:
- **Progress:** stages per status and completed/total.
- **Elapsed:** first to last event, or running to `now`.
- **Longest completed stage.**
- **Rework:** cycles, open cycles, stages affected, reasons.
- **Path conformance:** recorded transitions that match declared ones; deviations; skipped stages.
- **Time in stage:** only stages with a measurable start and end, from state timestamps or `started`/`completed` events. The others are counted, never estimated.
- **SLA:** only when the definition declares `sla` targets.

Props: `onSelectionChange?`, `title?`.

## `JourneyStatusSummary`

The current stage and activity (or the completion or termination point), owner, system, waiting reason, time in step, previous and next step, open rework, process metadata.

Props: `onStageSelect?(stageId)`, `showMetadata?` (default `true`).

## Validation and headless helpers

These are exported from the main entry and, without React, from `@loan-journey-visualizer/sdk/core`. Use `/core` in server code.

| Export | Purpose |
|---|---|
| `validateJourneyData(input: unknown): ValidationResult` | `{ valid, errors, warnings, data? }`. Never throws. |
| `assertJourneyData(input): JourneyData` | Throws `JourneyValidationError` (`.issues`). |
| `CURRENT_SCHEMA_VERSION`, `SUPPORTED_SCHEMA_MAJOR` | `'2.0'`, `2`. |
| `buildJourneyModel(data)` | The derived model the components render (stages with attempts and status source, edges, visits, cycles, current, rejection). Call it with validated data. |
| `computeJourneyMetrics(model, now?)` | The numbers behind `JourneyInsights`, for server-side reports or custom UIs. |
| `BUILT_IN_STATUSES` | Labels, tones and icons of the built-in statuses. |
