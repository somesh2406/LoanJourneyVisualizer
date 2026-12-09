# Performance

## Budgets and current numbers

Production build (`npm run size`, minified):

| What a consumer loads | Files | Raw | Gzip |
|---|---|---|---|
| Main entry (components + core) | `index.js` + shared `chunks/index-*.js` | 184.8 kB | 45.0 kB |
| `/core` only (validation, model, metrics) | `core.js` + shared chunk | 38.7 kB | 11.2 kB |
| Styles | `style.css` | 60.8 kB | 10.6 kB |
| `/fixtures` (opt-in) | `fixtures.js` | 52.0 kB | 11.4 kB |

No runtime dependencies; React is external.

## Rendering design
- **Camera outside React.** Pan, zoom, pinch and tweens update a ref and write once per animation frame:
  - the world's `transform`, which is composited
  - three custom properties on two small elements: the dot grid and the lane rail
  
  No React render happens during interaction. The Playwright test *"panning a large journey does not re-render nodes"* asserts that a pan across 48 stages produces **zero** DOM mutations inside the world.
- **Memoised layers.** `Scene`, `LaneRail`, the minimap and the legend are `memo` components. They change only when the model, layout, selection, expansion or replay step changes.
- **Precomputed data.** Validation and the model are cached per `data` object (`WeakMap`). Layout is recomputed only when expansion changes. Replay snapshots are built once, so each step is an O(1) lookup.
- **Containment.** The frame uses `contain: layout paint`. The full and compact roots use `contain: inline-size`, so measurements are not affected by their content.
- **Bounded continuous animation.** Only the active connector and the current node animate continuously, whatever the journey size. Reduced motion turns them off.

## Measured interaction cost

Measured with `examples/react-demo/scripts/perf.mjs`: headless Chromium (Playwright 1.49) with software rendering (no GPU), the packed SDK in the showcase app, a 1440 × 900 viewport, and a scripted drag pan of 186 frames. Times come from the Chrome DevTools Protocol `Performance` metrics, read before and after the pan. Software rendering inflates paint times. Treat these as **relative** numbers for comparing changes, not as user-facing frame rates.

| Journey | Variant | Frame p50 / p95 | Long tasks while panning | Style recalc | Layout | DOM nodes |
|---|---|---|---|---|---|---|
| 48 stages × 7 lanes | before camera refactor | 16.7 / 83 ms | 27 | 625 ms | 286 ms | 5,854 |
| 48 stages × 7 lanes | **current** | 16.7 / 50 ms | **1** | **330 ms** | 469 ms | 5,961 |
| 11 stages (sent back) | before | 16.7 / 117 ms | 24 | 322 ms | 69 ms | 1,947 |
| 11 stages (sent back) | **current** | 16.7 / 33 ms | **0** | **166 ms** | 70 ms | 1,843 |

Runs vary noticeably. A second run of the current build on the large journey gave p95 33 ms, 0 long tasks, 404 ms layout and 258 ms style recalc. Compare several runs, not single numbers.

The refactor moved the camera custom properties off the frame, whose whole subtree inherited them on every frame, onto two leaf elements, and wrote the transform directly. Long tasks during a pan dropped from 24–27 to 0–1.

Layout time on the large journey went up (286 → 469 ms over the pan). This has **not** been diagnosed yet. Profile it on real hardware with a full trace before release.

## Guidance for hosts
- Keep the `data` reference stable. A new object, even with the same content, triggers revalidation and rebuilds the model.
- Pass a fixed `now` for static reports. Otherwise a one-minute clock updates running durations.
- Several components given the same `data` object share one model.
- For lists of many journeys, use `variant="card"`. Cards are light (no canvas, no camera, no listeners beyond a resize observer in `auto`).
- Journeys of 50–100 stages are the tested range. The 48-stage fixture is the largest in the test suite. Above roughly 150 stages, consider summarising or filtering on the host side; nodes are not virtualised.

## How to re-measure
```bash
cd examples/react-demo && npm run setup && npm run build && npx vite preview --port 5176
npm run perf -- "http://127.0.0.1:5176/?scenario=large&theme=dark"
```
The script is a development tool and is not shipped. It reports frame-time percentiles, long tasks, and script, layout and style-recalc time during the pan.
