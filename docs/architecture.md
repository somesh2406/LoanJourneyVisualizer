# Architecture

```
packages/loan-journey-visualizer/      the SDK (published)
  src/core/                            pure TypeScript, no React
    contract/types.ts                  data contract: single source of truth (→ JSON Schema)
    validation/validate.ts             runtime validator (schema rules + referential rules)
    status/status.ts                   status registry: built-in + custom statuses → label, tone, glyph
    model/model.ts                     JourneyData → JourneyModel (attempts, visits, edges, cycles, current, rejection)
    metrics/metrics.ts                 JourneyModel → JourneyMetrics (durations, rework, conformance, SLA)
    replay/replay.ts                   replay reducer + per-event snapshots + step timing
    layout/layout.ts                   JourneyModel + expanded set → geometry (lanes, boxes, paths)
  src/hooks/                           useCamera, useJourneyReplay, useContainerSize, useFullscreen, useReducedMotion
  src/components/
    LoanJourneyVisualizer.tsx          validation → variant switch (full / card / compact / auto)
    full/                              JourneyFull (orchestrator), Scene, StageNode, LaneRail, Toolbar,
                                       ReplayBar, Legend, Minimap, JourneyHeader, display.ts
    details/DetailsDialog.tsx          stage/activity drawer
    card/, compact/                    other variants
    companions/                        JourneyTimeline, JourneyInsights, JourneyStatusSummary
    shared/                            Root, Dialog, icons, status glyphs, selection helpers, model cache
  src/styles/index.css                 every rule scoped under .ljv-root; tokens per theme
  src/fixtures/                        sample journeys (subpath export)
  schema/journey-data.schema.json      generated
  tests/                               vitest + Testing Library (jsdom)
  playground/                          source playground (not published)
examples/react-demo/                   showcase app consuming the packed tarball + Playwright tests
src/                                   the original prototype application (unchanged)
```

## Data flow

```
data ──validateJourneyData──▶ JourneyData ──buildJourneyModel──▶ JourneyModel ─┬─▶ layoutJourney(expanded) ─▶ Scene
         (WeakMap cache per data object)                                       ├─▶ computeJourneyMetrics(now) ─▶ header, insights
                                                                               ├─▶ buildReplaySnapshots ─▶ replay display
                                                                               └─▶ timeline, summary, details
```

- **Pure core.** Everything that decides *what* is shown (status precedence, attempts, rework, edges, metrics, replay state, geometry) is pure TypeScript with unit tests and no DOM. The components only decide how it looks and behaves.
- **One model per payload.** `getJourneyModel` caches validation and the model in a `WeakMap` keyed by the `data` object. Several components given the same object share one model, and nothing is global or mutable across instances.
- **Display abstraction.** `display.ts` turns either the live model or a replay snapshot into one interface (`stageStatus`, `ghost`, `traversed`, `cycleVisible`, `currentKey`…). The scene renders replay and live the same way.

## Rendering the canvas

- **DOM for nodes, SVG for connectors.** Stage cards are real buttons, so text, focus, hit-testing and screen readers come free. Connectors are one SVG layer under the cards, with per-instance arrow markers (ids from `useId`).
- **The camera lives outside React.** `useCamera` keeps the view `{x, y, zoom}` in a ref and, once per animation frame, writes the world's `transform` plus three custom properties on two small elements: the dot grid and the lane rail. Pan, zoom and pinch never render React, and nothing inside the world is restyled. A browser test asserts zero DOM mutations under the world while panning 48 stages.
- **Layout is deterministic.** One column per stage in definition order. Rows come from lanes. Lane height fits the tallest stack (stage plus rework excursions). Rework loops and conditional edges route around occupied columns. Expanding a stage only changes that column's lane height.
- **Overlays** (toolbar, rail, legend, minimap, replay bar) sit above the viewport. The camera knows the space they cover (`insets`), so *fit* and *focus* never place content under them.

## Interaction model

| Input | Behaviour |
|---|---|
| Drag (mouse ≥ 4 px, touch ≥ 8 px) | Pan. Starting on a card still pans; the click is suppressed after a drag. |
| Wheel / trackpad | Pan. Ctrl/⌘ + wheel or pinch zooms around the pointer. Safari gesture events are supported. |
| Space + drag, middle button | Pan. |
| Keyboard (canvas focused) | Arrows pan, `+`/`-` zoom, `0` fits. On a card: arrows/Home/End move between cards, Enter opens details. |
| Overlays | `data-ljv-nopan` / `data-ljv-nowheel` opt elements out of gestures. |

## Lifecycle and cleanup
All listeners, observers, timers and animation frames are created in effects and released in their cleanups: camera gestures, ResizeObserver, the fullscreen listener, the replay timeout, dialog focus traps, the clock tick and media queries. A component test asserts no timers remain after unmounting during an auto-playing replay.

## Public surface
Exported from `src/index.ts`: four components, their prop types, the contract types, the validation API, `buildJourneyModel`, `computeJourneyMetrics` and `BUILT_IN_STATUSES`. Hooks and internal components are not exported. Keeping that surface small lets the rendering internals change without a major version.
