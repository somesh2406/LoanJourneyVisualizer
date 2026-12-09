# @loan-journey-visualizer/sdk

React components that show **where a business process instance is, how it got there, and what happened on the way**: swimlanes per role, stages with nested activities, the actual executed path, rework loops, rejection, step-by-step replay, an event timeline and evidence-based insights.

Loan origination is the first domain it was built for. The data contract is generic: any staged process with lanes (account onboarding, claims, KYC reviews) works without code changes.

- React 18 and 19, web only. React is a peer dependency and is not bundled. Server rendering is supported, and the main entry is marked `'use client'`.
- ESM build with TypeScript declarations and a separate stylesheet. No runtime dependencies.
- Data is validated at runtime. Invalid payloads render an error state instead of throwing.
- Dark, light and `auto` themes. Every style is scoped under `.ljv-root` and themed with CSS custom properties.
- Keyboard, screen-reader and reduced-motion support. Status is never conveyed by colour alone.

## Install

```bash
npm install @loan-journey-visualizer/sdk
```

```tsx
import '@loan-journey-visualizer/sdk/style.css';
import { LoanJourneyVisualizer } from '@loan-journey-visualizer/sdk';

export function LoanPage({ journey }: { journey: JourneyData }) {
  return <LoanJourneyVisualizer data={journey} theme="dark" />;
}
```

The SDK uses Inter and JetBrains Mono when the host provides them, and falls back to system fonts. See [customization](../../docs/customization.md#fonts).

## Components

| Component | Purpose |
|---|---|
| `LoanJourneyVisualizer` | The journey. `variant`: `full` (interactive swimlane canvas, default), `card` (dashboard summary), `compact` (vertical list for narrow containers), `auto` (compact below `compactBelow` px). |
| `JourneyTimeline` | Chronological events with actor, system, status, attempts and rework markers. Can follow a replay. |
| `JourneyInsights` | Progress, elapsed time, time in stage, rework, path conformance and SLA (only when the definition declares targets). |
| `JourneyStatusSummary` | Plain-language answer to "where is it?": current stage and activity, owner, system, waiting reason, previous and next step. |

All four take the same `data` and share `theme`, `locale`, `timeZone`, `now`, `motion`, `errorFallback` and `onValidationError`.

```tsx
const [selection, setSelection] = useState<JourneySelection | null>(null);
const [replay, setReplay] = useState<ReplayInfo | null>(null);

<LoanJourneyVisualizer data={data} selection={selection} onSelectionChange={setSelection} onReplayChange={setReplay} />
<JourneyTimeline data={data} selection={selection} onSelectionChange={setSelection} activeEventId={replay?.eventId} />
<JourneyInsights data={data} />
```

## Data

```ts
interface JourneyData {
  schemaVersion: '2.0';
  definition: ProcessDefinition; // lanes, systems, stages (+ activities), transitions, custom statuses
  execution: ProcessExecution;   // events (the actual path), stage/activity states, rework cycles, current, rejection
  context?: JourneyContext;      // reference, title, product, amount, unit, attributes
}
```

- The JSON Schema ships at `@loan-journey-visualizer/sdk/schema.json`. It is generated from the TypeScript types.
- Validate on your side with `validateJourneyData(input)` or `assertJourneyData(input)`. On a server, import them from `@loan-journey-visualizer/sdk/core`: no React, safe in Node, edge runtimes and server components.
- Sample payloads (all fictional) are at `@loan-journey-visualizer/sdk/fixtures`.

See [data contract](../../docs/data-contract.md).

## Imperative control

```tsx
const ref = useRef<JourneyVisualizerHandle>(null);
<LoanJourneyVisualizer ref={ref} data={data} />;

ref.current?.fitToView();
ref.current?.focus({ kind: 'stage', stageId: 'credit_underwriting' });
ref.current?.replay.restart();
```

## Documentation

- [Component API](../../docs/component-api.md)
- [Data contract](../../docs/data-contract.md)
- [Integration guide](../../docs/integration.md) (SSR, CSP, bundlers, server data)
- [Customization and theming](../../docs/customization.md) and [design system](../../docs/design-system.md)
- [Animation and replay](../../docs/animation-and-replay.md)
- [Accessibility](../../docs/accessibility.md)
- [Performance](../../docs/performance.md)
- [Troubleshooting](../../docs/troubleshooting.md)
- [Architecture](../../docs/architecture.md) and [technology decisions](../../docs/technology-decisions.md)
- [Changelog and migration from 1.x](./CHANGELOG.md)

## Development

```bash
npm install
npm run verify      # typecheck, schema + styles freshness, unit/component/contrast tests, build, SSR check, size report
npm run styles      # regenerate src/styles/index.css from scripts/styles (tokens live in generate.mjs)
npx vite playground # source playground at http://localhost:5173/?fixture=sent-back
```

The showcase app in [`examples/react-demo`](../../examples/react-demo) consumes the packed tarball the way an external application would, and holds the Playwright browser tests.

## Security

The SDK renders journey text as text only; it never uses `innerHTML`. It makes no network requests, does not log payloads, and stores nothing. Lane accent colours are validated against a safe colour pattern before they reach CSS.

## License

Apache-2.0
