# Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| Component renders unstyled: plain text, no colours | `style.css` not imported | `import '@loan-journey-visualizer/sdk/style.css'` once in the app. |
| Error card: *Unsupported schemaVersion "1.0.0"* | A 1.x payload | Convert to the 2.0 contract. See [data contract → migrating](data-contract.md#migrating-from-1x). |
| Error card listing paths such as `/execution/events/4/stageId` | The payload breaks a referential rule | Each issue names the path and the rule. Run `validateJourneyData` in your backend tests. |
| *"timestamp" must be an ISO 8601 date-time with an offset* | Local times like `2026-11-24 14:15` | Send `2026-11-24T14:15:00+05:30` or UTC `…Z`. Display zone is a separate prop (`timeZone`). |
| Durations show "—" or a stage is missing from *Time in stage* | No `startedAt`/`completedAt` and no `started`/`completed` events for that stage | Expected: the SDK never estimates. Supply state timestamps or events. |
| SLA section missing | No `sla` targets in the definition | Expected: SLA appears only when targets exist. |
| "Running for 3 years" in a demo or report | `now` defaults to the current time | Pass `now={execution.updatedAt}` (or the report time). |
| Hydration mismatch warning about durations or dates | Server and client evaluate `now`, the time zone or the locale differently | Pass explicit `now`, `timeZone` and `locale`. |
| `variant="auto"` is blank in server HTML | Width is unknown on the server | Expected. Use `full` or `compact` explicitly for server content. |
| Canvas is blank or tiny inside a tab, accordion or dialog | Mounted while hidden (0 × 0) | It re-measures through ResizeObserver when it becomes visible. If your container never resizes, call `ref.current.fitToView()` after revealing it. |
| Canvas height collapses | `height` given as a percentage in a parent without a height | Give the parent a height, or pass pixels. |
| Page scrolls instead of the canvas zooming | Plain wheel pans by design | Ctrl/⌘ + wheel or pinch zooms. Wheel inside the canvas never scrolls the page. |
| Validation error in a server component: *validateJourneyData is not a function* (or a client-reference error) | Imported from the main entry, which is `'use client'` | Import from `@loan-journey-visualizer/sdk/core`. |
| TypeScript cannot find `@loan-journey-visualizer/sdk/core` or `/fixtures` | `moduleResolution: node` (node10) ignores `exports` | Use `bundler`, `node16` or `nodenext`. |
| Tests fail with `ResizeObserver is not defined` / `matchMedia is not a function` | jsdom lacks them | Stub both in your test setup. |
| Fullscreen button does nothing on iOS Safari | No element fullscreen for non-video elements | The SDK falls back to a fixed full-viewport overlay. Esc or the button exits it. |
| Theme tokens overridden but not applied | Lower specificity than `.ljv-root[data-theme]` | Use a wrapper selector. See [customization](customization.md#theme-tokens). |

## Reporting a problem
Include the SDK version, React version, browser, and the `errors` array from `validateJourneyData` (paths and codes only, no payload values). Attach a payload only if it is anonymised.
