// Development playground: renders the SDK from source. Not part of the published package.
// URL params: ?fixture=<id>&variant=full|card|compact|auto&theme=dark|light&panels=1&motion=reduced
import { StrictMode, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import { LoanJourneyVisualizer, JourneyTimeline, JourneyInsights, JourneyStatusSummary, type JourneyVisualizerHandle } from '../src';
import { journeyFixtures } from '../src/fixtures';

const q = new URLSearchParams(location.search);
const fixture = journeyFixtures.find((f) => f.id === (q.get('fixture') ?? 'in-progress')) ?? journeyFixtures[0]!;
const variant = (q.get('variant') ?? 'full') as 'full' | 'card' | 'compact' | 'auto';
const theme = (q.get('theme') ?? 'dark') as 'dark' | 'light';
const motion = (q.get('motion') ?? 'system') as 'system' | 'reduced' | 'full';
document.body.dataset.theme = theme;
const data = fixture.data;
const now = q.get('now') ?? '2026-11-24T18:00:00+05:30';

function App() {
  const ref = useRef<JourneyVisualizerHandle>(null);
  (window as unknown as { ljv: unknown }).ljv = ref;
  return (
    <>
      <div style={{ width: q.get('width') ? `${q.get('width')}px` : undefined }}>
        <LoanJourneyVisualizer ref={ref} data={data} variant={variant} theme={theme} motion={motion} now={now} height={Number(q.get('height') ?? 640)} />
      </div>
      {q.get('panels') && (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 16, alignItems: 'start' }}>
          <JourneyStatusSummary data={data} theme={theme} now={now} />
          <JourneyTimeline data={data} theme={theme} />
          <JourneyInsights data={data} theme={theme} now={now} />
        </div>
      )}
    </>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
