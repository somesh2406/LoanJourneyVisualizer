# Integration guide

## Requirements
- React and React DOM 18.2+ or 19 (peer dependencies).
- Modern evergreen browsers. The CSS uses `color-mix()`, `:where()/:is()`, container queries and `offset-path`. Older engines degrade visually but stay usable.
- An ESM-capable bundler (Vite, webpack 5, Rspack, Next.js, Remix/React Router, Parcel). The package is ESM-only.

## Entry points

| Import | Contents | Environment |
|---|---|---|
| `@loan-journey-visualizer/sdk` | Components + everything in `/core` | Client (`'use client'`) |
| `@loan-journey-visualizer/sdk/core` | Contract types, `validateJourneyData`, `assertJourneyData`, `buildJourneyModel`, `computeJourneyMetrics`, `BUILT_IN_STATUSES` | Anywhere: browser, Node, edge, server components. No React. |
| `@loan-journey-visualizer/sdk/style.css` | All styles | Import once |
| `@loan-journey-visualizer/sdk/fixtures` | Sample journeys (`journeyFixtures`, named scenarios) | Anywhere |
| `@loan-journey-visualizer/sdk/schema.json` | JSON Schema (draft-07) of `JourneyData` | Tooling, backend validation |

## Basic setup

```tsx
// once, e.g. in main.tsx or the root layout
import '@loan-journey-visualizer/sdk/style.css';

// anywhere
import { LoanJourneyVisualizer } from '@loan-journey-visualizer/sdk';
<LoanJourneyVisualizer data={journey} theme="auto" locale="en-IN" timeZone="Asia/Kolkata" />;
```

## Loading data from an API
The SDK takes data; fetching is up to the host. Validate at the boundary, keep the object reference stable, and render a loading state yourself:

```tsx
const { data, isLoading } = useQuery({ queryKey: ['journey', id], queryFn: () => api.journey(id) });
if (isLoading) return <Skeleton />;
return <LoanJourneyVisualizer data={data} onValidationError={(r) => reportToMonitoring(r.errors)} />;
```

- An invalid payload never throws. It renders an error state (or your `errorFallback`), and `onValidationError` fires once per payload.
- Validate on the server too, against `schema.json` or with `validateJourneyData` from `/core`.

## Server rendering

### Next.js (App Router)
The main entry carries `'use client'`, so it can be imported directly from a server component and rendered as a client component:

```tsx
// app/loans/[id]/page.tsx (server component)
import { LoanJourneyVisualizer } from '@loan-journey-visualizer/sdk';
import { validateJourneyData } from '@loan-journey-visualizer/sdk/core';

export default async function Page({ params }: { params: { id: string } }) {
  const result = validateJourneyData(await fetchJourney(params.id));
  if (!result.valid) return <p>Journey unavailable.</p>;
  return <LoanJourneyVisualizer data={result.data} variant="full" now={result.data.execution.updatedAt} />;
}
```

Import `style.css` in `app/layout.tsx`. Use `/core`, not the main entry, for server-side validation or metrics: functions imported from a `'use client'` module are client references on the server.

### Other SSR frameworks
All components render on the server. `scripts/ssr-check.mjs` server-renders every component and variant for every fixture in plain Node, on React 18 and 19, and fails on any warning. Notes:
- Pass `now` (and, ideally, `timeZone` and `locale`) when server rendering. Otherwise server and client compute "running for …" durations at different moments and in different zones, and hydration reports a text mismatch.
- `variant="auto"` renders only an empty measuring container on the server, because width is unknown there. It picks full or compact on the client. Use an explicit variant if you need server-rendered content.
- Reduced motion is resolved on the client after hydration.

## Content Security Policy
- No inline `<script>`, `eval`, network requests or web workers.
- Styles live in the static `style.css`. Components set a few inline `style` attributes: canvas geometry, the camera transform and custom properties, and lane accents. A CSP with `style-src 'self'` and no `'unsafe-inline'` still allows this, because CSP's inline-style restriction covers `<style>` elements and `style` attributes in markup, not properties set through the CSSOM. Server-rendered HTML contains `style` attributes, so with SSR you need `style-src-attr 'unsafe-inline'`, or render the component client-only.

## Several instances
Instances share no state. Ids come from `useId`, dialogs portal to `document.body` and are scoped by instance, and tokens are scoped to each `.ljv-root`. Different themes can be mixed on one page.

## Bundlers
- CSS is not imported by the JS entry. You must import `style.css`, which also keeps tree-shaking predictable.
- `sideEffects` covers only `*.css`, so unused components are dropped.
- TypeScript: `moduleResolution` must be `bundler`, `node16` or `nodenext` to resolve the `exports` subpaths.

## Fonts
See [customization](customization.md#fonts).

## Testing your integration
- jsdom lacks `ResizeObserver` and `matchMedia`. Stub both, as the SDK's `tests/setup.ts` does.
- Pass a fixed `now` so snapshots are stable.
- `examples/react-demo` is a complete reference integration, with Playwright tests that run against the packed tarball.
