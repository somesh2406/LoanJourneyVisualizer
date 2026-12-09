# Changelog

## 2.0.0 — unreleased

A rebuild of the SDK around an explicit process-definition / process-execution contract. **This is a breaking release.** See *Migrating from 1.x* below.

### Added
- Data contract v2 (`schemaVersion: '2.0'`): process definition (lanes, systems, stages, activities, transitions, custom statuses, SLA targets) kept separate from execution (ordered events, stage/activity states, rework cycles, current position, rejection) and optional context.
- The actual executed path comes from `execution.events`. Attempts per stage and per activity are derived, as are rework cycles (when not supplied) and deviations from declared transitions.
- `validateJourneyData`, `assertJourneyData` and `JourneyValidationError`. A generated JSON Schema ships at `@loan-journey-visualizer/sdk/schema.json`.
- `LoanJourneyVisualizer` variants: `full`, `card`, `compact`, `auto`.
- Companion components: `JourneyTimeline`, `JourneyInsights`, `JourneyStatusSummary`.
- Replay as a state machine (play, pause, step, seek, speed, restart) with camera follow, screen-reader announcements and reduced-motion support. Exposed through `onReplayChange` and the imperative handle.
- Camera: pointer, touch and pinch, Safari gesture, wheel, keyboard pan and zoom, fit-to-view, go-to-current, minimap, fullscreen with a pseudo-fullscreen fallback.
- Details drawer with Overview, Activities, Rework and Events tabs, previous/next navigation and focus restore.
- Headless helpers `buildJourneyModel` and `computeJourneyMetrics`.
- Dark, light and `auto` themes on scoped `--ljv-*` tokens; a separate `style.css`.
- Fixtures subpath `@loan-journey-visualizer/sdk/fixtures`: three fictional Loan Against Property journeys on the "LAP LOS Flow" process (`lapProcessDefinition`): in progress (`scenarioLapInProgress`), sent back (`scenarioLapSentBack`) and completed (`scenarioLapDisbursed`), listed in `journeyFixtures`.
- Headless subpath `@loan-journey-visualizer/sdk/core` (contract types, validation, model, metrics) with no React, for server code. The main entry is marked `'use client'` for React Server Components frameworks.
- Server rendering on React 18 and 19, verified for every component and variant by `npm run ssr:check`.
- Theme colours verified for WCAG AA contrast (4.5:1) on every surface, enforced by `tests/contrast.test.ts`.

### Removed
- `JourneyCanvas`, `CompactJourneyView`, `Toolbar` and `DetailsModal` as standalone exports. Use `LoanJourneyVisualizer` with `variant`, `detailsMode` and the imperative handle instead.
- `LayoutEngine`, `DEFAULT_LAYOUT`, `useReplayController`, `useContainerDimensions` and `journeySchema` (JSON import).
- `validateLoanJourneyData`. Replaced by `validateJourneyData`.
- `onStageMove` / `StageMoveEvent` (dragging stages between swimlanes). The v2 canvas shows the process as defined and executed. Reassigning lanes changes the process definition, so it belongs in the host's process editor. An opt-in editing mode can return in a minor release if needed.

### Migrating from 1.x
1. **Data.** Convert `LoanJourneyData` (`schemaVersion: '1.0.0'`, `journey` + `instance`) to `JourneyData`:
   - `journey.swimlanes` → `definition.lanes`
   - `journey.stages` → `definition.stages`, with `swimlane` renamed to `laneId` and `subActivities` to `activities`
   - `instance.stageInstances` (a record) → `execution.stageStates[]`, with `stageId` on each entry
   - `instance.clarificationHistory` → `execution.reworkCycles[]`
   - `instance.actualPath` (stage ids) → `execution.events[]`, ordered entries with `sequence`, `kind` and `status`

   Timestamps must be ISO 8601 with an offset. The full field-by-field mapping is in `docs/data-contract.md#migrating-from-1x`. `docs/legacy-feature-inventory.md` lists the normalisations applied to the original sample data.
2. **Imports.** Add `import '@loan-journey-visualizer/sdk/style.css'` once in the application.
3. **Components.** Replace standalone `JourneyCanvas` / `CompactJourneyView` with `<LoanJourneyVisualizer variant="full" | "compact" />`. Replace `DetailsModal` usage with the built-in drawer, or with `detailsMode="none"` plus `onStageSelect` / `onActivitySelect` to render your own.
4. **Validation.** Replace `validateLoanJourneyData(data)` with `validateJourneyData(data)`. The result is `{ valid, errors, warnings, data }`; issues carry `code`, `path` and `message`.
