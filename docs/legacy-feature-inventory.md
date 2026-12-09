# Legacy Feature Inventory

Source of truth audited: `prod-readiness` @ `309a8e5` (identical to `main` @ `fa1fb2a`).
Two legacy implementations exist and both were inventoried:

- **Legacy app**: `src/` (Vite + React 19 + Tailwind 4, AI Studio template origin).
- **SDK v1**: `packages/loan-journey-visualizer/` (`@loan-journey-visualizer/sdk@1.0.0`, never consumed by the app).

The v2 SDK (`packages/loan-journey-visualizer/`, version 2.0.0) replaces SDK v1. The legacy app in
`src/` was kept as a functional reference until it was removed from the repository on
2026-12-09; it remains in Git history.

Classification key:

| Class | Meaning |
|---|---|
| **C1 — Core** | Part of the core journey visualization (`<LoanJourneyVisualizer variant="full">`) |
| **C2 — Companion** | Optional SDK component (`JourneyTimeline`, `JourneyInsights`, `JourneyStatusSummary`, card/compact variants) |
| **C3 — Host** | Host application responsibility; demonstrated in the showcase, not shipped in the SDK |
| **C4 — Excluded** | Deliberately not carried forward; rationale given |

Test references point to files in `packages/loan-journey-visualizer/tests/` (unit/component, Vitest) and
`examples/react-demo/e2e/` (browser, Playwright).

---

## 1. Data model (`src/types.ts`, `src/data/mockData.ts`)

| Feature | Legacy location | Legacy behaviour | Business significance | Class | New presentation / model | Test |
|---|---|---|---|---|---|---|
| Process definition (name, version) | `ProcessDefinition` | Name + version string | Identifies which process model an application runs against | C1 | `definition.id/name/version`; shown in canvas header and status summary | `contract.test.ts` |
| Ordered stages | `StageDefinition.order` + array order | Canvas used array index, details used `order` (inconsistent, R7) | Defines the expected process | C1 | Array order is canonical; `order` removed to remove the ambiguity | `contract.test.ts`, `layout.test.ts` |
| Swimlanes (4 hardcoded ids) | `SwimlaneId` union, `SWIMLANE_ROWS` map in canvas | Fixed 4 rows; ids hardcoded in rendering | Who is responsible for each step | C1 | `definition.lanes[]`, arbitrary ids/count; validated references | `layout.test.ts` (1, 4, 7 lanes) |
| Lane description / role / badge | `roleDescription`, `badge` | Shown in lane header | Explains the actor behind a lane | C1 | `lane.description`, `lane.role`, `lane.shortLabel`; sticky lane rail | `component.test.tsx` |
| Lane colour | `accentColor` + Tailwind class strings | Tailwind classes in data (unsafe/unportable) | Visual identity | C1 | `lane.accent` (validated CSS colour); Tailwind strings dropped | `contract.test.ts` (rejects `url(...)`) |
| Stage description, shortCode | `description`, `shortCode` | Node subtitle, details | Business meaning | C1 | `stage.description`, `stage.shortName` | `component.test.tsx` |
| Stage → lane assignment | `swimlane` | Row placement | Responsibility | C1 | `stage.laneId` | `layout.test.ts` |
| Default system per stage | `defaultSystem` | Node meta row | Which system executes | C1 | `stage.systemId` → `definition.systems[]` | `component.test.tsx` |
| Nested activities | `subActivities` (underwriting only) | Expandable list in node | Granular steps of a stage | C1 | `stage.activities[]` on any stage; per-activity lane/system | `layout.test.ts`, `component.test.tsx` |
| `hasClarificationLoop` flag | `StageDefinition` | Overlay heuristic | Marks a stage that can send back | C1 | `stage.reworkAllowed` (informational) + explicit `transitions[kind=rework]` | `contract.test.ts` |
| Conditional relationships | Not modelled | Canvas assumed `i → i+1` | Branching processes | C1 | `definition.transitions[]` with `kind: sequential/conditional/rework` and labels; sequential default when omitted | `graph.test.ts` |
| Systems registry (6 systems) | `SYSTEMS` | Name, shortName, category, description, Tailwind colour | System accountability | C1 | `definition.systems[]` with `icon` keyword; system View removed (see §4) | `component.test.tsx` |
| Statuses (5) | `ProcessStatus` | Colour + icon per status | Execution state | C1 | Built-ins + `SKIPPED`; extensible via `definition.statuses[]` (`tone`, `label`); unique glyph shape per status | `status.test.ts` |
| Stage runtime state | `stageInstances` record | status, times, owner, system, waiting reason, prev/next, notes, reworkCount, rejectionReason | Current facts per stage | C1 | `execution.stageStates[]`; rework count derived from cycles/events, not trusted from a counter | `execution.test.ts` |
| Activity runtime state | `activityInstances` record (keyed by activity only) | Same fields | Facts per activity | C1 | `execution.activityStates[]` keyed by `(stageId, activityId)` | `execution.test.ts` |
| Timeline events | `timeline[]` | Free-form time strings (`"14:15 PM"`), no dates | Audit trail | C1 | Merged with `actualPath` into `execution.events[]`: `sequence`, ISO 8601 with offset, `kind`, actor object, `systemId`, `attempt` | `contract.test.ts` |
| `actualPath` | `string[]` tokens `stage` / `stage:activity` / `stage:clarification_loop_1` / `stage:rejected` | Drives replay; stage id used as identity | The executed path | C1 | `events[]` ordered by `sequence`; occurrences derived as `(stage, activity, attempt)` so repeated execution has unique identity | `execution.test.ts`, `replay.test.ts` |
| Clarification cycles | `clarificationHistory[]` (one row per request/resubmit/review) | List in timeline panel and modal | Rework accountability | C1 | `execution.reworkCycles[]`: one cycle = request → resubmission → resolution, with `returnTo` lane/stage | `execution.test.ts` |
| Application context | `LoanApplication` top-level fields | Header, navbar | Loan identity | C2 | Optional `context` block (applicationId, subject, product, amount+ISO currency, branch, updatedAt, reportedProgress) | `component.test.tsx` |
| `currentStageId` / `currentActivityId` | `LoanApplication` | Highlight, focus card | Where the loan is now | C1 | `execution.current` (optional; derived from the last event when omitted) | `execution.test.ts` |
| `progressPercentage` | `LoanApplication` | Progress bar | Host-reported progress | C2 | `context.reportedProgress` shown as *reported*; the SDK separately shows factual "stages completed n/N" and never invents a percentage | `insights.test.tsx` |
| `waitingFor`, `previousCompletedStep`, `nextExpectedStep` | `LoanApplication` | Focus card, Where-is-my-loan | Plain-language status | C2 | Derived from states/events/transitions; host overrides via `execution.current.waitingReason/previousStepLabel/nextStepLabel` | `summary.test.tsx` |

### Data defects found in the demo data (handled during normalisation, documented in `examples/react-demo/src/scenarios/README.md`)

1. `LN-2026-000125` has `overallStatus: COMPLETED` while `allocation` is `IN_PROGRESS` and progress is 82%. Normalised to overall `IN_PROGRESS` ("Sanctioned — at Allocation"); every stage and activity value is preserved.
2. Several applications have stage `completedAt` but no `startedAt` (e.g. `LN-2026-000125`). Kept as-is: durations are reported as *not recorded*, never as zero.
3. Times such as `"14:15 PM"` are not valid 12-hour times and have no date. Converted to ISO 8601 (`2026-11-24T14:15:00+05:30`), keeping the 24-hour clock value.
4. `LN-2026-000124` records `reworkCount: 2` but three clarification rows (request, resubmission, review). Normalised to two cycles: cycle 1 (requested 14:20 → resubmitted 15:15) and cycle 2 (re-raised 15:40, open), reusing the original text.
5. Current activity ids `alloc_pool_reserve`, `esign_otp_consent`, `disburse_utr_complete` do not exist in the definition. They are dropped from `execution.current` (the stage stays current); the validator would reject them as broken references.

---

## 2. Journey canvas (`src/components/JourneyCanvas.tsx`, SDK v1 `JourneyCanvas.tsx`, `StageNode.tsx`)

| Feature | Legacy location | Legacy behaviour | Business significance | Class | New presentation | Test |
|---|---|---|---|---|---|---|
| Swimlane bands + headers | Canvas | Bands + left headers; SDK v1 pinned rail with status pips | Orientation | C1 | Full-width bands, sticky lane rail (name, role, lane progress, active-lane marker); collapsible rail | `component.test.tsx`, e2e `journey.spec.ts` |
| Stage nodes | Canvas / `StageNode` | Card: code, title, owner, system, status | Primary information unit | C1 | Redesigned node: index, code, status glyph+label, title, system icon, owner, activity progress segments, duration, rework/attempt badges | `component.test.tsx` |
| Status visual treatment | Canvas | Colour + icon, pulsing halo for current | State recognition | C1 | Shape-coded glyph + label + stripe; current node elevation, “Now” badge; dimmed nodes after a rejection | `status.test.ts`, e2e screenshots |
| Expand/collapse per stage | Canvas | Underwriting expanded by default; only underwriting pushed the lane down (hardcoded) | Progressive disclosure | C1 | Any stage; lane heights recomputed generically; animated height/transform/connector transitions | `layout.test.ts`, `component.test.tsx` |
| Expand all / Collapse all | Canvas toolbar | Buttons | Overview vs detail | C1 | Toolbar buttons | `component.test.tsx` |
| Sequential Bézier connectors | Canvas SVG | `i → i+1`, colour by status | Flow direction | C1 | Explicit edges from transitions; traversed / active (flowing pulse) / pending / skipped / deviation / rework / rejected styles | `graph.test.ts` |
| Clarification loop overlay | Canvas, shown when overall status is `SENT_BACK` | Fixed-offset SVG loop near underwriting | Rework visibility | C1 | Rework excursion node placed in the lane the work was returned to, with send-back and resubmission connectors per cycle; self-loop when no return target | `graph.test.ts`, e2e rework |
| Rejection branch overlay | Canvas, shown when overall status is `REJECTED` | Fixed-offset red branch + label | Where the journey ended | C1 | Terminal stop marker attached to the rejected stage, reason on hover/details; downstream nodes muted | e2e rejected |
| Replay (700 ms `setInterval`) | Canvas | Steps through `actualPath`, DOM `getElementById` scroll | Explains history | C1 | Replay state machine (`idle/playing/paused/ended`), deterministic step timeline from events, camera tween, historical state per step, transport bar with speed/prev/next/scrubber | `replay.test.ts`, e2e replay |
| Zoom in/out (0.65–1.8) | Canvas toolbar | Steps of 0.15 | Navigation | C1 | 0.2–2.0, anchored on pointer or centre; Ctrl/⌘+wheel and pinch | `camera.test.ts`, e2e |
| “Fit” (reset to 100%) | Canvas toolbar | Not a real fit | Overview | C1 | Real fit-to-view from world bounds and viewport | `camera.test.ts` |
| Pan (mouse drag) | Canvas | React state per mousemove (slow) | Navigation | C1 | Ref-based camera, one DOM write per frame; drag, wheel, Space+drag, touch, keyboard arrows | e2e |
| Fullscreen (CSS) | App + canvas, Escape handler | `position: fixed` | Focus mode | C1 | Fullscreen API with CSS fallback | e2e |
| Legend | `Legend.tsx` (commented out in SDK v1) | Status list | Decoding | C1 | Collapsible legend overlay: status glyphs + connector styles | `component.test.tsx` |
| Bottom hint bar | Canvas | “Drag to pan…” text | Discoverability | C1 | Keyboard/gesture hints inside the legend popover | — |
| Density tiers (SDK v1) | `layout/density.ts` | regular/compact/mini by container width | Responsiveness | C1 | Container-measured: rail auto-collapses, toolbar condenses; `variant="auto"` switches to compact below 560 px | `component.test.tsx`, e2e resize |
| Draggable floating toolbar (SDK v1) | `usePointerDrag.ts` | Toolbar can be dragged | Avoid occluding content | C4 | Replaced by a fixed compact toolbar that does not cover content (camera insets account for it). A draggable toolbar adds state without business value |
| Stage move between lanes (SDK v1, opt-in `onStageMove`) | `useStageDrag.ts`, details “Swimlane” select | Drag a stage to another lane | Process *editing* | C4 | Excluded: the SDK is a read-only execution visualizer. Changing a stage's lane changes the process definition, which belongs to a process designer in the host. Not used by the legacy app |
| Multi-instance safety (SDK v1) | `useId` markers | Scoped marker ids | Embedding | C1 | All ids scoped by `useId`; no window-level listeners except fullscreen change | `multiInstance.test.tsx` |

## 3. Details (`ActivityDetailsDrawer.tsx`, SDK v1 `DetailsModal.tsx`)

| Feature | Legacy behaviour | Class | New presentation | Test |
|---|---|---|---|---|
| Stage details | Status, context id, description, owner/role, system, started/completed, waiting reason, rejection reason, previous/next, notes | C1 | Built-in accessible dialog: header with status glyph; Overview (facts grid, duration only when both timestamps exist, system card, lane/role), Activities, Rework (cycle cards), Events (related events). Prev/next stage navigation | `details.test.tsx` |
| Activity details | Same fields for an activity | C1 | Same dialog, with a parent-stage breadcrumb and previous/next activity | `details.test.tsx` |
| Focus management | SDK v1: trap, Escape, restore | C1 | Kept; also restores focus after data changes, no focus jumping (R6) | `details.test.tsx` |
| Bottom sheet on mobile | SDK v1 ≤640 px | C1 | Full-height sheet on narrow viewports | e2e resize |

## 4. Application shell and companions (`src/App.tsx`, `Navbar`, `ApplicationHeader`, `CurrentActivityFocusCard`, `TimelinePanel`, `WhereIsMyLoanModal`, `SystemViewCanvas`)

| Feature | Legacy location | Legacy behaviour | Class | New presentation | Test |
|---|---|---|---|---|---|
| Application selector + search | `Navbar`, `ApplicationHeader` | Dropdown, scenario chips, search by id or borrower | C3 | Showcase scenario switcher with search | e2e `showcase.spec.ts` |
| Journey / System view toggle | `Navbar` | Switches canvas | C3 / C4 | Journey only. **System View excluded** per the brief; system metadata is still on every node, in details, and in insights (“time by system”) |
| Loan header (borrower, product, amount, branch, last updated, progress bar, current stage/activity, path length) | `ApplicationHeader` | Header card | C2 | `variant="card"` and the full-variant context strip when `data.context` is present | `component.test.tsx` |
| “Where is my loan?” modal | `WhereIsMyLoanModal` | Current activity, handled by, system, waiting for, rework count + last reason, previous/next | C2 | `JourneyStatusSummary` (inline narrative card); the full variant also has a toolbar “Where is it?” button that opens the same summary in a dialog | `summary.test.tsx` |
| Current activity focus card | `CurrentActivityFocusCard` | Owner, system, waiting for, previous, next | C2 | Merged into `JourneyStatusSummary` | `summary.test.tsx` |
| Process model structure box | `App.tsx` | Version, “11 stages, 4 lanes”, active lane, stage n of 11 (hardcoded “11”) | C2 | Metadata footer of `JourneyStatusSummary` (computed, not hardcoded) | `summary.test.tsx` |
| Timeline panel | `TimelinePanel` | Events (time, title, actor, system, description), rework history list, click → stage drawer | C2 | `JourneyTimeline`: day grouping, rework/attempt markers, filter, stage chip selection, sync with canvas selection and replay step | `timeline.test.tsx` |
| Footer, branding | `App.tsx` | Static text | C3 | Showcase only |
| AI Studio / Gemini scaffolding | `package.json`, `.env.example`, `metadata.json` | Unused `@google/genai`, `express`, `dotenv` | C4 | Not used by any feature; not carried into the SDK or showcase |

## 5. Tests inherited from SDK v1

SDK v1 tests (`component`, `contract`, `laneGeometry`, `layout`, `multiInstance`, `railAndStageMove`) target the v1 contract and
components and are replaced by the v2 suite. The behaviours they protected that still apply (validator robustness against
`null` elements, scoped ids across instances, focus restore, expand/collapse) have v2 equivalents.
