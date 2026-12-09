# Production-Readiness Progress

## LAP fixtures and maximized-dialog follow-up (2026-12-09), branch `production-readiness`

### Done
- **Fixtures replaced.** The SDK's `./fixtures` subpath and the showcase now hold only three fictional Loan Against Property journeys on a new "LAP LOS Flow" definition (`src/fixtures/lapProcess.ts`, `lapScenarios.ts`), built from the user's LAP LOS flow diagram:
  - Lanes: LOS Mobile App, LOS Web App, Collateral Evaluation (no stage drawn in the diagram, so the lane stays empty), LMS.
  - Stages, in flow order: Lead Management, Loan Application Initiation (mobile); Approval & Tele-Verification, Sanction, Loan Confirmation (web); Loan Booking (LMS; step 7 has no title in the diagram, named after its activities); Pre-Disbursement Check, Pre-Disbursement Document Verification (web); Disbursement (LMS). The diagram has no step 4.
  - Conditional flows (dedupe, BRE, deviation approval, send-back arrows) are not declared. The one send-back that happens is drawn from its rework cycle.
  - Scenarios: `in-progress` (at Loan Confirmation), `sent-back` (Sanction returned it to Approval & Tele-Verification) and `completed` (disbursed). Added the branch (`context.unit` plus attributes), the owner of every started stage, the actor of every event, activity states, SLA targets and waiting reasons.
- **Old fixtures moved to `tests/fixtures/`.** They are no longer shipped or shown, but the unit tests still use them for rejection, conditional branches, repeated execution, sparse and empty data, a non-loan process and the large layout journey. Deleting them would have removed that coverage.
- New `tests/lapFixtures.test.ts` (9 tests): validity without warnings; lane layout; completed, in progress and sent back stage statuses; no deviations; owners, actors and branch present.
- **Maximized dialog.** Not reproducible on the current code: native fullscreen, the CSS fallback, the card's Open journey view and that view in fullscreen all open the dialog on top (clicking a stage card, an activity row or using the keyboard). The described symptom matches the SDK before the fullscreen fix, so the user's demo was most likely still running an older SDK build. On Windows, `npm run setup` used `rm -rf`, which `cmd.exe` lacks, so the demo could not pick up a rebuilt SDK there.
  - `examples/react-demo/scripts/setup-sdk.mjs` replaces `sdk:pack`/`sdk:install` with plain Node (works in cmd.exe and PowerShell). `predev` and `prebuild` run it, so the showcase always uses the current SDK source.
  - The SDK's `clean` script uses Node instead of `rm -rf`.
  - New e2e tests: the details dialog is on top (hit-tested) in fullscreen and in the card's Open journey view. With the old body-portal behaviour restored temporarily, the fullscreen test fails; with the current code it passes.
- The showcase has an empty inline favicon, so browsers no longer request `/favicon.ico` (that 404 used to fail 3 e2e tests in the full Chromium build).
- Docs: README demo quick start (a fresh clone cannot `npm install` before setup), CHANGELOG fixtures entry, fixture size in `docs/performance.md`.

### Verification (actual, 2026-12-09)
| Check | Result |
|---|---|
| SDK `npm run verify`: typecheck, schema, styles, 197 tests in 9 files, build, SSR check (20 renders across 3 fixtures), size | PASS |
| Demo `npm run build` (runs setup first) | PASS |
| Demo Playwright, desktop and mobile, with preinstalled Chromium through a temporary `executablePath` config | 16 passed |

### Remaining
- The SSR check now covers the 3 shipped fixtures (20 renders) instead of 12 (74 renders); the moved test fixtures are TypeScript and are not built into `dist`.
- `context.attributes` (branch code, officers, property, tenure) is part of the contract but no component displays it.
- Browsers other than Chromium were not tested.

## Cleanup (2026-12-09): legacy prototype removed — branch `production-readiness`
Branch `production-readiness` created from `origin/main` @ `223e829`.

### Done
- Removed the original prototype and its root tooling: `src/`, `index.html`, `vite.config.ts`, `tsconfig.json`, `package.json`, `package-lock.json`, `metadata.json` (AI Studio manifest) and `.env.example` (unused `GEMINI_API_KEY`/`APP_URL`). The root now holds only `README.md`, `CLAUDE.md`, `.gitignore`, `.gitattributes`, `docs/`, `packages/` and `examples/`. The prototype remains in Git history.
- Updated `README.md`, `CLAUDE.md` (project structure), `docs/architecture.md` and `docs/legacy-feature-inventory.md`. `docs/production-readiness/audit.md` is a dated audit and was left unchanged.
- Found and fixed a hidden dependency: the SDK tests import `node:fs`/`node:path` and use `__dirname`, but the SDK never declared `@types/node`. Its typecheck only passed because `@types/node` was in the root `node_modules`. Added `@types/node@^22.20.7` to the SDK devDependencies.

### Verification (actual, 2026-12-09)
| Check | Result |
|---|---|
| SDK `npm ci` + `npm run verify` (typecheck, schema, styles, 188 tests in 8 files, build, SSR check on 74 renders, size) | PASS |
| Demo `sdk:pack` + `sdk:install` + `npm run build` | PASS |
| Demo Playwright (preinstalled Chromium via a temporary config with `executablePath`) | 11 passed, 3 failed. All 3 fail on a console error for `GET /favicon.ico` 404: the demo has no favicon, and the full Chromium binary requests one. Not caused by this change. |

### Remaining (pre-existing, not changed here)
- The demo has no favicon. Add one, or ignore favicon 404s in `e2e/helpers.ts`.
- On a fresh clone, `npm install`/`npm ci` in `examples/react-demo` fail before `npm run setup`: the lockfile references `vendor/*.tgz`, which does not exist yet. After the SDK is rebuilt, the integrity hash pinned in the lockfile no longer matches (EINTEGRITY), so only `npm run sdk:install` works. The README quick-start order needs fixing, or the integrity pin needs handling.
- The demo pins `@playwright/test` 1.49.1, which needs its own browser download (`chromium_headless_shell-1148`).

## Current phase: v2 rebuild (master build prompt) — implementation and docs complete, uncommitted — 2026-12-08
Uncommitted on `prod-readiness`. Phases 0–2 are committed (`9c01e8f`, `309a8e5`); the old SDK sources are staged as deleted and remain in history. Nothing has been committed or published for v2.

### Done
- **Audit:** `docs/legacy-feature-inventory.md`.
- **SDK core** (pure TS): contract v2, validator, status registry, model (attempts, rework, edges, deviations), metrics (event-derived durations; SLA only with targets), replay reducer and snapshots, layout.
- **SDK UI:** `LoanJourneyVisualizer` (full / card / compact / auto), `JourneyTimeline`, `JourneyInsights`, `JourneyStatusSummary`, details drawer, "Where is it?", replay bar, rail, minimap, legend, toolbar, imperative handle.
- **Camera performance:** the world `transform` is written directly; the `--ljv-cam-*` vars go only on `.ljv-grid` and `.ljv-rail`. Long tasks during a pan dropped from 24–27 to 0–1 (see `docs/performance.md`).
- **Contrast:** dark `text-3`/`pending` and light `text-3`/`success`/`active`/`danger`/`pending`/`neutral` now meet 4.5:1. Enforced by `tests/contrast.test.ts` (72 checks).
- **Styles in the repo:** template `scripts/styles/index.tpl.css` plus tokens and generator in `scripts/styles/generate.mjs`. Run `npm run styles`; `styles:check` is part of verify.
- **SSR:**
  - `useReducedMotion` uses `useSyncExternalStore` with a server snapshot.
  - `useIsomorphicLayoutEffect` replaces `useLayoutEffect`.
  - `scripts/ssr-check.mjs` passes on React 19.3 and React 18.3 (74 renders, zero warnings).
- **Packaging:** new `/core` subpath (React-free). The main entry is bannered `'use client'`. Fixed `index.d.ts` re-exporting `./core/index`; it was caught by the demo's strict typecheck.
- **Timeline:** day labels are `<h4>` headings.
- **Docs:** README (root and package), CHANGELOG with the 1.x migration, and architecture, technology-decisions, data-contract, component-api, customization, design-system, animation-and-replay, accessibility, performance, integration, troubleshooting.
- **Demo:** `examples/react-demo` consumes the packed tarball. The pan-perf script is in `examples/react-demo/scripts/perf.mjs` (`npm run perf -- <url>`).

### Verification (actual, 2026-12-08)
| Check | Result |
|---|---|
| `npm run verify` (package): typecheck, schema:check, styles:check, vitest, build, ssr:check, size | PASS. 8 files, 187 tests |
| SSR check with React 18.3.1 (scratch install) | PASS. 74 renders, no warnings |
| Demo `tsc --noEmit && vite build` against the tarball (skipLibCheck false) | PASS |
| Consumer typecheck of `@loan-journey-visualizer/sdk/core` | PASS |
| Playwright (desktop + Pixel 7) | 14/14 PASS |
| Size, main entry incl. shared chunk | 184.8 kB / 45.0 kB gzip; `/core` 38.7 / 11.2; CSS 60.8 / 10.6 |

### Breaking changes (documented in CHANGELOG)
- Contract v2 only. Removed the standalone `JourneyCanvas`/`CompactJourneyView`/`Toolbar`/`DetailsModal` exports, `validateLoanJourneyData`, the layout and replay hooks, and **`onStageMove`/`StageMoveEvent`** (Phase 2 lane drag). **Needs a user decision on whether stage moving returns.**

### Remaining / not verified
- Automated axe-core scan, and manual screen-reader passes (NVDA, JAWS, VoiceOver).
- Firefox and WebKit runs: Playwright covers Chromium only.
- Layout time on the 48-stage pan rose (286 → ~400–470 ms per pan in software rendering). Not diagnosed; profile on real hardware.
- The root `package-lock.json` shows npm-version churn (`libc` fields removed). Decide whether to keep or revert.
- Commit the work (on request), CI wiring, and npm publish (needs credentials and authorization).

### Environment notes
- Node: `export PATH=$HOME/.local/node/bin:$PATH`. Vite on /mnt/d needs `CHOKIDAR_USEPOLLING=1`.
- Chromium: `LD_LIBRARY_PATH=$HOME/.local/chromelibs/root/usr/lib/x86_64-linux-gnu` (libnss3, libnspr4, libasound extracted locally).


## Phase 2 status
Phase 2: swimlane header overlap fix + canvas interaction / item-drag UX. **Complete** (2026-11-29), uncommitted on `prod-readiness`.
Phase 1 is committed as `9c01e8f`. Phase 0 (read-only discovery) is complete; see `audit.md`.

## Phase 2: Rail overlap fix and interaction UX

### Root cause of the header overlap (verified)
- Lane headers lived in a transformed track inside the same positioned box as the title bar. The rail's `overflow: hidden` clipped only at its outer edge, so headers translated upward physically occupied the title-bar region.
- In Phase 1 they were hidden only by painting order (`z-index: 2` and an opaque bar). In the original code, nothing hid them at all.
- Measured on the committed HEAD: 315 of 324 hit-test samples inside the title bar landed on a lane header. After the fix: 0 of 324.

### Fix
- The rail is now a flex column: a fixed-height title bar in normal flow, then a `.ljv-rail-lanes` viewport with `overflow: hidden`.
- The bar height has one source of truth. `RAIL_TOP_BAR_HEIGHT` (TS) is written to `--ljv-rail-top-bar-height` on the canvas, and the CSS uses that variable.
- The band track and the header track share one origin (the bar's bottom edge) and one transform (`laneTrackTransform(view.y)`).
- Header and band boxes come from the pure helpers in `layout/laneGeometry.ts`, so alignment holds by construction, with a 4 px designed inset and no compensation offsets.

### Interaction work
- **Research:** Figma/FigJam, Miro, React Flow, dnd-kit, Atlassian Pragmatic DnD, WCAG 2.5.7. The Phase 1 navigation model already matches the consensus, so it was kept.
- **Notched mouse wheel:** pan and Ctrl+wheel zoom are now spread over a few frames (exact totals, cursor anchor held on every frame). Trackpad deltas stay immediate.
- **Opt-in stage moving between swimlanes** (`onStageMove`; default off, so no behaviour change unless used):
  - Mouse pick-up after 4 px; touch long-press of 250 ms with 5 px tolerance; a swipe still pans.
  - The lifted stage tracks the pointer 1:1. The target lane is highlighted, a snap slot previews the landing spot, and the view auto-pans inside the edge zones.
  - Escape, pointer cancel, window blur, and release outside a lane all cancel.
  - A FLIP settle animates the stage after the drop, both for accepted and for rejected moves.
- **Alternatives:** Alt+↑/↓ on the keyboard, and a "Swimlane" select in the details drawer (the WCAG 2.5.7 single-pointer alternative).
- **New public API (additive):** `LoanJourneyVisualizerProps.onStageMove`, `StageMoveEvent`, `JourneyCanvasProps.onStageMove`, `DetailsModalProps.onMoveStage`.

### Verification (actual)
| Check | Result |
|---|---|
| SDK strict `tsc` (mirror) | PASS |
| SDK vitest (mirror, temporary jsdom config) | 50/51. The 19 new tests pass; the only failure is the existing Legend test |
| SDK `vite build` + dts (mirror) | PASS |
| Root `npm run lint` (repo) | PASS |
| Browser suite: rail + drag (headless Chromium, 53 checks) | 53/53 |
| Browser suite: Phase 1 regressions (44 checks) | 44/44 |

The browser suites and harness live in the session scratchpad; the repo has no browser test infrastructure yet.

### Remaining
- Not verified: real Safari / iOS / Firefox, physical trackpads, and screen readers.
- SDK tooling (D2/D3) is still not in the manifest.
- The browser e2e suite is not in the repo.

## Phase 1: Canvas UX transformation

## Phase 1: Canvas UX transformation

### Root causes of the interaction problems (identified, then fixed)
1. **Wheel `preventDefault()` did nothing.** React registers `onWheel` as a passive listener, so Ctrl+wheel zoomed the browser page and wheel-panning also scrolled the page.
2. **Desynchronised CSS transitions.** The viewport had `transition: transform 80ms`, while lane bands and lane headers had `top`/`height 200ms`. On every pan, cards, lanes and headers moved at different speeds, which caused rubber-banding, lag and jitter.
3. **A React re-render on every pointermove and wheel tick.** Pan was React state, so each event re-rendered every stage card, connector and lane. On a 48-stage journey this cost about 5 s of script time per gesture.
4. **Clamp formula pinned content.** `minX > maxX` whenever the content was narrower than the viewport, and the clamp used stale zoom from closures.
5. **Toolbar zoom ignored the anchor point.** Toolbar zoom scaled around the content origin, so the view jumped. Fit reset the pan to (0,0) instead of centring.
6. **Cards hid under the rail at low zoom.** The lane header width was part of the scaled content coordinates, so cards slid under the pinned rail.
7. **Stuck and conflicting drag states.** There was no `lostpointercapture` handling, the toolbar drag had the same gap, and the window-level Space listener affected every instance on the page. Discovered during this phase: touch pans died after the first move, because the child element's *implicit* capture loss bubbled up and was treated as the end of the gesture.

### Interaction model implemented (`hooks/useCanvasNavigation.ts`, internal)
- Native listeners (non-passive wheel). The view lives in a ref and is written to the DOM once per rAF. No React render happens during pan or zoom.
- **Empty-canvas drag** pans (3 px threshold for mouse, 8 px for touch). **Mouse drag on an item** does nothing: items are not draggable, and a click selects. **Space+drag** or the **middle button** pans from anywhere. **Touch drag** pans from anywhere after the threshold, and the pan suppresses the click.
- **Wheel** pans (Shift = horizontal). **Ctrl/Cmd+wheel and trackpad pinch** zoom around the pointer. Safari `gesture*` events are handled. **Two-finger pinch** zooms and pans around the midpoint.
- Zoom range is 0.25–2, shared with the toolbar. The toolbar's zoom in/out is anchored on the centre. **Fit** centres the content. A new **Reset view** control (an optional `onResetView` prop on `Toolbar`) returns to 100% at the journey start.
- Keyboard: when the canvas has focus, arrow keys pan (Shift for larger steps) and `+`/`-` zoom. Enter activates cards.
- Resize is handled by a ResizeObserver, with re-clamping. Moving between density tiers or loading a new loan re-homes the view onto the current stage.
- All listeners, observers, timers and rAFs are cleaned up. Each instance has its own state, and Space-pan only applies to the hovered instance.

### Visual and responsive changes
- **Tokens:** `variables.css` is a scoped token system on `.ljv-root` (no `:root` leak) with dark and light themes. Theme `auto` now actually follows `prefers-color-scheme`.
- **Hard-coded colours removed:** SVG connectors, markers, overlays and the modal colour now use tokens.
- **Stage cards:** status accent bar, ringed current stage, dashed pending cards, tinted returned/rejected cards, selection ring, a distinct cyan for replay, and a rework flag.
- **Connectors:** completed, active (animated), pending, rework and rejected styles. Fixed a bug where the "active lead" connector style was unreachable.
- **Overlays:** the clarification loop and rejection terminal were redesigned to stay within the lane.
- **Density tiers** (`layout/density.ts`, chosen by container width, not viewport):
  - `regular` (1024 px and up): rich cards.
  - `compact` (640–1023 px): narrower cards, 2-line titles, no metadata row, icon-only toolbar.
  - `mini` (under 640 px): 48 px status tiles with code and name, expandable sub-activity chips, collapsed rail, single-row toolbar.
  - The details drawer becomes a bottom sheet at 640 px viewport width and below. Touch targets are 36 px with `pointer: coarse`.
- **Toolbar:** docks top-right and re-docks when its own size changes. `usePointerDrag` handles `lostpointercapture` and re-clamps when the container resizes.

### Verification (actual results)
| Check | Result |
|---|---|
| SDK strict `tsc` (scratchpad mirror with tooling) | PASS, 0 errors |
| SDK vitest (temporary jsdom config) | 31/32, the same as baseline. The only failure is the existing Legend test (Legend is commented out) |
| SDK `vite build` + dts | PASS (no `style.css` emitted; pre-existing D4) |
| Root `npm run lint` (in repo) | PASS |
| Root `npm run build` (in repo) | FAIL (environmental): `node_modules` was installed from Windows and lacks `@rollup/rollup-linux-x64-gnu`. No host files were changed |
| Browser interaction suite (Playwright, headless Chromium, 44 checks) | **44/44 PASS**, run three times |

Browser scenarios covered: desktop mouse pan, select, item drag, Space-pan, middle-button and keyboard input; Ctrl+wheel anchoring (world point within 1.5 px); no page scroll or zoom; zoom clamps; toolbar zoom, fit and reset; release outside the canvas; pointercancel; expand/collapse; sub-activity selection; replay; resizing 1440→900→420→1440; phone tap→bottom sheet; touch pan; pinch anchoring; landscape rotation; two independent instances; a 48-stage/192-activity journey.

Performance on the large journey (identical scripted drag + Ctrl+wheel sequence, original HEAD vs new):

| Metric | Original | New |
|---|---|---|
| Script time | 4,968 ms | 276 ms |
| Long tasks | 17 | 0 |
| Task time | 6,419 ms | 1,693 ms |
| Stage DOM mutations during pan/zoom | n/a | 0 |

Test-environment note: in this headless Chromium build, wheel events in the bottom ~60–80 px of the emulated viewport are non-cancelable even on a bare page. The browser tests avoid that band.

Harness, scripts and screenshots live in the session scratchpad, not the repo.

### Files changed (SDK only)
- Modified: `components/JourneyCanvas.tsx` (rewritten), `components/LoanJourneyVisualizer.tsx`, `components/Toolbar.tsx`, `components/DetailsModal.tsx` (one token), `hooks/usePointerDrag.ts`, `hooks/useContainerDimensions.ts` (measures before paint), `styles/variables.css`, `styles/visualizer.css`.
- Added (internal, not exported): `components/StageNode.tsx`, `hooks/useCanvasNavigation.ts`, `layout/density.ts`.
- Public API: unchanged, apart from additive optional props `JourneyCanvasProps.resetViewTrigger` and `ToolbarProps.onResetView`.

### Remaining known issues (out of Phase 1 scope or pre-existing)
- D4: the SDK build emits no `style.css`, because the CSS is never imported. Consumers must import `src/styles/visualizer.css`.
- Tokens are now scoped to `.ljv-root`. Public subcomponents (`JourneyCanvas`, `Toolbar`, `DetailsModal`) rendered standalone need a `.ljv-root` ancestor for theming.
- D13: the toolbar Expand/Collapse toggle label still starts out of sync, because stages start expanded.
- D16: hard-coded element IDs (toolbar buttons, modal title, `ljv-stage-node-*`) still collide across instances. No code depends on them.
- D11: `useContainerDimensions` still loses its element after an invalid→valid data transition. The density tier depends on it.
- Canvas replay highlight still disappears on pause (D12). The compact list variant (`variant="compact"`/`auto` under 768 px) was only restyled, not redesigned.
- Not verified: real Safari / iOS / Firefox, real trackpad hardware, and screen readers. Verification was headless Chromium with emulated touch.
- SDK tooling is still missing from the package manifest (D2/D3), so verification ran on a scratchpad mirror.

## Phase 0 baseline (for reference)
| Check | Result |
|---|---|
| `npm ci` (root) | FAIL at the time: lockfile out of sync (the lockfile has since been modified by the user) |
| SDK `npm test` / `npm run build` | FAIL: tooling not declared |
| SDK tests with temporary jsdom config | 31/32 (Legend test) |

## Decisions
- Branch: work on `prod-readiness` (CLAUDE.md updated by the user). `.gitattributes` (LF) was added by the user.
- Pending: Legend restore vs test removal; host app adoption of the SDK; shipping CSS (D4).

## Next recommended action
Review the Phase 1 diff and commit it on `prod-readiness`. Then restore the SDK's own toolchain:
1. Add the SDK devDependencies and the vitest jsdom config, so tests and the build run from the package itself.
2. Fix CSS distribution (D4).
3. Optionally add the browser interaction suite as an SDK e2e test.

## Fix (2026-12-09): stage details dialog invisible in fullscreen
- Symptom: card → Open journey → toolbar Fullscreen → click a stage: the details dialog opened in the DOM but was not painted. Same for "Where is it?", and for `variant="full"`.
- Cause: dialogs portal to `document.body`; in native fullscreen the browser paints only the fullscreen element's subtree.
- Fix (SDK only): internal `Dialog` gets an optional `container` prop (default `document.body`), and focus is put back into the panel if the container changes. `JourneyFull` passes its root while fullscreen is active (to both `DetailsDialog` and "Where is it?"). The `.ljv-dialog--full` body rules in `scripts/styles/index.tpl.css` now use child combinators, so a nested drawer keeps its padding (index.css regenerated). Public API unchanged: neither Dialog is exported.
- Verified: headless Chrome (card + full, native fullscreen): the dialog is inside the fullscreen element and is the hit-test target. Normal mode is unchanged at 1280/700/500/380 px. New regression test in `tests/components.test.tsx` (fails without the fix). Vitest 188/188, vite build + tsc build OK, ssr-check OK, styles:check OK.
- Pre-existing, not addressed: `tsc -p tsconfig.json` reports `node:fs`/`__dirname` errors in `tests/contrast.test.ts` and `tests/schema.test.ts`, because `@types/node` is not installed.
