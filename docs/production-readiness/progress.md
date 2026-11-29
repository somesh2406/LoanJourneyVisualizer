# Production-Readiness Progress

## Current phase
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
