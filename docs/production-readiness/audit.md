# Production-Readiness Audit — Baseline (2026-11-29)

Scope: read-only discovery of the repository at commit `895220c` ("package upgrade") with an
uncommitted working tree. Nothing under `src/`, `packages/`, or the configs was changed.

Classification used throughout:

- **Confirmed defect**: reproduced by running a command, or certain from reading the code
  (marked *by inspection* when it was not run).
- **Potential risk**: a plausible problem, or a gap in the production posture, that has not
  been shown to fail.

---

## 1. Repository & Git state

| Item | Finding |
|---|---|
| Current branch | `prod-readiness` |
| Required branch (CLAUDE.md) | `production-readiness`. **Mismatch**: no branch by that name exists locally or on the remote |
| Other branches | `main` (local), `origin/main` |
| Remote | `origin` → `https://github.com/somesh2406/LoanJourneyVisualizer.git` |
| History | 2 commits: `244a20c initial commit`, `895220c package upgrade` |
| Working tree | 50 tracked files modified, 1 untracked (`claude.md`) |
| Nature of modifications | **Line endings only.** `git diff --ignore-cr-at-eol --stat` is empty. Files on disk are CRLF and HEAD is LF. There is no `.gitattributes`, and `core.autocrlf` is unset |
| Project instructions file | Present on disk as **`claude.md`** (lowercase, untracked). It loads only because `/mnt/d` is case-insensitive |
| Directories referenced by CLAUDE.md | `docs/` did not exist until this audit. **`schema/` does not exist.** The schema lives at `packages/loan-journey-visualizer/src/schema/` |

## 2. Structure & boundaries

```
/                         Host app (Vite + React 19 + Tailwind 4), AI Studio template origin
├── index.html, vite.config.ts, tsconfig.json, package.json, package-lock.json
├── src/                  Original application (~2.8k LOC)
│   ├── App.tsx, main.tsx, index.css, types.ts
│   ├── components/       Navbar, ApplicationHeader, JourneyCanvas (930 LOC), SystemViewCanvas,
│   │                     TimelinePanel, ActivityDetailsDrawer, WhereIsMyLoanModal, Legend, ...
│   └── data/mockData.ts
└── packages/loan-journey-visualizer/   SDK "@loan-journey-visualizer/sdk" v1.0.0 (~4.5k LOC src)
    ├── src/{components,hooks,layout,schema,styles,types,fixtures}, index.ts
    ├── tests/ (4 test files + setup.ts)
    └── package.json, tsconfig.json (strict), vite.config.ts (library mode + vite-plugin-dts)
```

**Boundary findings**

- The host app **does not consume the SDK.** No import from `packages/` or `@loan-journey-visualizer/*`
  exists in `src/`. The two are parallel implementations; `src/components/JourneyCanvas.tsx` and the
  SDK's `JourneyCanvas.tsx` are separate copies.
- There is no workspace setup. The root `package.json` has no `workspaces`, and the SDK has no lockfile or install of its own.
- SDK code does not import from the host app, so the independence rule holds today.

## 3. SDK feature inventory (as implemented)

Public exports (`src/index.ts`): `LoanJourneyVisualizer`, `JourneyCanvas`, `CompactJourneyView`,
`Toolbar`, `DetailsModal`, `validateLoanJourneyData`, `journeySchema` (JSON Schema 2020-12),
`LayoutEngine`, `DEFAULT_LAYOUT`, `useReplayController`, `useContainerDimensions`, all contract
types, and 5 fixtures. `Legend` is **commented out** of both the exports and the render tree.

Implemented behaviour:

- **Data contract**: `LoanJourneyData { schemaVersion: '1.0.0', journey, instance }`, made of a definition (swimlanes, stages,
  sub-activities) and a runtime instance (stage/activity state maps, `actualPath` tokens `stage` or `stage:activity`,
  clarification history). A hand-written validator returns structured `ValidationError`s, and the component shows an
  error panel or the consumer's `errorFallback` when validation fails.
- **Full variant**: a swimlane canvas with absolutely positioned stage cards, one column per stage in array
  order. It has SVG Bezier connectors whose styling depends on status, plus special SVG overlays for SENT_BACK (clarification loop) and
  REJECTED (terminal branch). The lane header rail is pinned and collapsible, with status "pips" that navigate to a stage.
- **Interaction**: pointer-capture pan (left/middle button, Space+drag over nodes), wheel/trackpad pan,
  Ctrl/Cmd+wheel zoom anchored at the cursor, pan clamping, toolbar zoom (0.4–1.8), and Fit-to-view through `LayoutEngine.calculateFit`.
- **Progressive disclosure**: expand/collapse per stage plus expand-all/collapse-all. Lane height adapts to expanded stages.
- **Replay**: `useReplayController` steps through `actualPath` with play/pause/resume, and the camera
  follows the current stage.
- **Compact variant**: a vertical card list, used when `variant='compact'` or when `variant='auto'` and the width is under 768 px.
- **Details modal**: `role=dialog`, focus moves to the close button, Tab is trapped, Escape closes it, and focus is restored on close.
- **Floating toolbar**: draggable (`usePointerDrag`) and collapsible to a pill. Fullscreen is CSS-only (`position: fixed`).
- **Theming**: CSS custom properties under `.ljv-theme-dark` / `.ljv-theme-light`.
- **Multi-instance**: SVG marker IDs are scoped with `useId()`.

## 4. Baseline checks

The repo's dependencies **could not be installed as declared** (see D1). All checks below ran on a copy of the
tracked files in the session scratchpad, after a fresh `npm install` there, so the repo lockfile was not
changed. Node v26.13.0, npm 11.20.0.

| Check | Command | Result |
|---|---|---|
| Clean install | `npm ci` (root) | **FAIL**: lockfile out of sync with package.json (missing `@tailwindcss/oxide-*@4.3.3`) |
| Root typecheck | `npm run lint` (`tsc --noEmit`) | **FAIL**: 15 errors, all inside `packages/loan-journey-visualizer/` (no `vitest`, `@testing-library/react` or `vite-plugin-dts` installed; `React` namespace missing in `usePointerDrag.ts`; `unknown.getAttribute` in a test). Host `src/` has 0 errors, but only because the root config is non-strict and `@types/react` is absent (see R1) |
| Root build | `npm run build` | **PASS**: 344 kB JS, 52 kB CSS |
| SDK tests as declared | `npm test` in SDK | **FAIL**: `vitest: not found` (no devDependencies declared) |
| SDK build as declared | `npm run build` in SDK | **FAIL**: cannot resolve `vite-plugin-dts` |
| SDK strict typecheck *(diagnostic: @types/react added temporarily)* | `tsc -p packages/.../tsconfig.json` | **PASS**: 0 errors |
| SDK tests *(diagnostic: vitest 3 installed temporarily, no env config)* | `vitest run` | 19 pass / 13 fail. All 13 component tests fail with `ReferenceError: document is not defined` (no `test.environment`) |
| SDK tests *(diagnostic: temporary jsdom + setupFiles config)* | `vitest run -c <temp>` | **31 pass / 1 fail.** Fails on "renders the visualizer with toolbar, legend, and stages", which expects a `region` named "process status legend", but Legend is commented out |
| SDK build *(diagnostic: vite-plugin-dts installed temporarily)* | `vite build` | Builds `dist/index.js` (131 kB) and `.d.ts`. **No `style.css` is emitted** (see D4) |

All of the above failures existed before this audit. This audit introduced none.

## 5. Confirmed defects

Ordered by priority: build/distribution first, then correctness, then UX/a11y.

### Build, tooling & distribution
- **D1. Lockfile out of sync.** `npm ci` fails, so CI and other machines cannot install reproducibly.
- **D2. SDK declares no devDependencies.** `vitest`, `jsdom`, `@testing-library/react`, `@testing-library/dom`,
  `vite-plugin-dts`, `@vitejs/plugin-react`, `vite`, `typescript`, `@types/react` and `@types/react-dom` are all missing, so `npm test` and `npm run build` in the
  package fail.
- **D3. No test environment configured.** The SDK `vite.config.ts` has no `test` block (no `environment: 'jsdom'`, no
  `setupFiles`), so 13/32 tests cannot run even with vitest installed.
- **D4. The SDK ships no CSS.** No module imports `styles/visualizer.css`, so the library build emits no `style.css`.
  The `exports["./style.css"]` entry points to a file that does not exist, and consumers get unstyled components.
- **D5. Root `tsc` includes the SDK package.** The root tsconfig has no `include`/`exclude`, so `npm run lint` type-checks
  `packages/**`, including tests, against the root's non-strict settings and dependencies, and fails.
- **D6. Failing test.** The Legend test fails because `Legend` is commented out of `LoanJourneyVisualizer.tsx` and `index.ts`.
  Either the feature or the test is wrong; they disagree.
- **D7. `usePointerDrag.ts` uses the `React.` namespace without importing React** (`React.RefObject`, `React.PointerEvent`).
  It compiles under the SDK tsconfig only because `@types/react` provides a global `React` namespace, and it fails in the root compile.

### Correctness (by inspection)
- **D8. The validator can throw on malformed input.** Array elements are not type-checked before property access:
  `journey.swimlanes: [null]`, `stages: [null]` and `subActivities: [null]` all throw `TypeError` inside `validateLoanJourneyData`,
  so the component crashes instead of rendering the error fallback.
- **D9. The validator is looser than the published JSON schema and the TS types.** The schema requires `roleDescription` and `badge`
  on swimlanes, and `shortCode`, `defaultSystem` and `description` on stages; the validator checks none of these.
  The renderer depends on them: `lane.badge.slice(0, 3)` in the collapsed rail throws on a payload the validator accepted.
  Other gaps: `additionalProperties:false` is not enforced; `stageInstances[k].id` is not checked against `k`; a composite token
  `stage:activity` does not have to name an activity that belongs to that stage; `activityInstances` that is not an object is silently accepted.
- **D10. Instance errors are hidden when the journey is missing.** Instance validation is nested inside the journey `else`
  branch, so errors are reported incompletely.
- **D11. `useContainerDimensions` stops tracking after a valid/invalid transition.** `rootRef` is attached to
  different elements in the error and success branches, and to none when `errorFallback` is used. The effect depends only on `[ref]`, so
  it never re-subscribes. After data goes from invalid to valid, the dimensions stay at 0 or stale: `variant='auto'` never
  switches, and Fit and clamping fall back to default sizes.
- **D12. Replay highlight disagrees between variants.** The canvas gets `isReplaying = replay.isPlaying`, so the
  highlight disappears on pause; the compact view uses `isNodeActive`, which stays lit while paused.
- **D13. The Expand/Collapse toggle starts out of sync.** All stages with sub-activities start expanded, but the toolbar's internal
  `internalExpanded` starts `false`. The first click on "Expand" does nothing visible, and the toggle is never re-synced after per-stage
  toggles or the separate expand/collapse buttons.
- **D14. `onWheel` `preventDefault()` is ineffective.** React 17+ attaches wheel listeners as passive, so
  Ctrl+wheel zooms the browser page and wheel-panning also scrolls the host page. *Confirmed from React's documented
  behaviour; not yet reproduced in a browser.*
- **D15. Theme `'auto'` is not implemented.** The type and docs promise that it follows `prefers-color-scheme`, but there is no CSS for
  `.ljv-theme-auto` and no media query, so it silently falls back to the `:root` dark tokens.

### Multi-instance, CSS isolation, accessibility
- **D16. Hard-coded DOM IDs collide across instances.** Examples: `ljv-replay-btn`, `ljv-*-btn` in the Toolbar, `ljv-modal-title`,
  `ljv-modal-description` (used by `aria-labelledby`/`aria-describedby`), `ljv-clarification-loop-svg`,
  `ljv-rejection-branch-svg`, `ljv-stage-node-${stage.id}`, `ljv-subactivity-${id}`, `ljv-compact-*`. The multi-instance
  test checks only the SVG markers.
- **D17. Global CSS.** `variables.css` sets every dark token on `:root`, which leaks into the host document. This breaks the
  "no global CSS" rule, and it is the only reason theme `auto` appears to "work".
- **D18. Compact view is not keyboard-accessible.** Stage cards (`role="article"`) and sub-activity rows are clickable
  `div`s with no `tabIndex`, `role="button"` or key handler.
- **D19. The SVG uses a Tailwind class (`pointer-events-none`) that the SDK does not ship**, and connector/overlay colours
  are hard-coded hex values that ignore the theme tokens (wrong in the light theme).

## 6. Potential risks (not yet shown to fail)

- **R1. The host app is effectively untyped.** The root tsconfig is not `strict` and `@types/react` is not installed, so React code
  type-checks as `any`. This conflicts with the "Strict TypeScript" rule.
- **R2. Unused, risky host dependencies**: `@google/genai`, `express`, `dotenv`, `motion` (no usage found by grep),
  plus a `GEMINI_API_KEY` in `.env.example` and `MAJOR_CAPABILITY_SERVER_SIDE_GEMINI_API` in `metadata.json`. `vite` is listed in both
  `dependencies` and `devDependencies`. The README is still the AI Studio template.
- **R3. Line-ending churn.** 50 files differ from HEAD only in CRLF. A commit as-is would rewrite every line, and there is no
  `.gitattributes`. This needs a decision before any commit.
- **R4. Canvas performance.** Every pointermove and wheel event calls `setPanOffset`, re-rendering every lane, header and stage card (and their
  inline style objects) with no rAF batching or memoisation. Expect degradation on large journeys and low-end devices.
- **R5. Window-level keyboard listeners in each instance.** Space toggles pan mode in every instance on the page,
  including while focus is on a button or a stage card. Escape exits fullscreen in every fullscreen instance.
  `usePointerDrag` adds a window `resize` listener per toolbar.
- **R6. The modal focus effect depends on `[selectedItem, onClose]`.** The selection object is re-created on data sync, and
  `onClose` changes whenever the consumer passes an inline `onSelectionChange`. Each change runs cleanup, which restores focus,
  then re-focuses the close button: a likely cause of focus jumping. The focus `requestAnimationFrame` is not cancelled.
- **R7. Layout ignores `order`.** Stages and the modal timeline are positioned or sorted by array index in some places and by `order` in others
  (`DetailsModal` sorts by `order`, the canvas uses array index). Duplicate or non-integer `order` values are not rejected.
- **R8. SENT_BACK/REJECTED overlays use heuristic placement** (first SENT_BACK stage, else first `hasClarificationLoop`, else
  the middle stage), with fixed pixel offsets that can overlap neighbouring cards or the next lane.
- **R9. Stale state on new data.** `expandedStages` is initialised only on mount, and the selection-sync effect has incomplete deps
  (keyed on `instanceId`/`journey`). Replay resets whenever the `actualPath` array identity changes.
- **R10. Bundle composition.** `lucide-react` is declared as a dependency but bundled into `dist/index.js`, which risks duplicate copies.
  The fixtures (~550 LOC of mock data) ship in the main entry. The `./style.css` export has no `types`/`sideEffects` metadata.
- **R11. Fullscreen is CSS-only.** It uses `position:fixed; z-index:99999`, not the Fullscreen API, and can be clipped by host ancestors that
  have `transform` or `filter`.
- **R12. Package metadata.** Version `1.0.0` with "Production-ready" wording, but there is no CHANGELOG, `repository`, `engines`,
  `sideEffects` or CI. The license is Apache-2.0 (verify this is intended). The validator's "PII-free" claim is doubtful, since messages
  echo IDs from the payload.
- **R13. Duplicated canvas code.** The host `src/` contains its own 930-line `JourneyCanvas`, which has drifted from the SDK. Fixes made in the SDK
  will not reach the app until the app consumes the SDK.
- **R14. Not yet audited**: the host app's behaviour (only boundaries and dependencies were checked), the SDK CSS in depth
  (955 lines), responsive breakpoints, colour contrast, and real-browser interaction. These need a browser-based pass.

## 7. Recommended order of work

1. **Resolve the Git preconditions** before any edit: branch name (`prod-readiness` vs `production-readiness`), the CRLF policy
   (`.gitattributes`), and committing `claude.md` as `CLAUDE.md`.
2. **Restore a green, reproducible baseline**: sync the lockfile (D1), add SDK devDependencies and a test environment
   (D2, D3), scope the root tsconfig (D5), fix the `React` import (D7), and decide Legend (D6). Do this before any behaviour change, so
   later fixes can be verified.
3. **Distribution correctness**: ship the CSS (D4) and make it scoped (D17).
4. **Data-contract hardening**: D8–D10, aligning the validator, JSON schema and types, with tests for each case.
5. **Runtime correctness**: D11–D15, then multi-instance IDs (D16) and accessibility (D18).
6. Performance (R4), then the remaining risks.
