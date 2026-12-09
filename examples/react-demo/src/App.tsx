import { useEffect, useMemo, useRef, useState } from 'react';
import {
  JourneyInsights,
  JourneyStatusSummary,
  JourneyTimeline,
  LoanJourneyVisualizer,
  type JourneySelection,
  type JourneyVisualizerHandle,
  type ReplayInfo,
} from '@loan-journey-visualizer/sdk';
import { journeyFixtures, type FixtureEntry } from '@loan-journey-visualizer/sdk/fixtures';

type Theme = 'dark' | 'light';
type View = 'journey' | 'portfolio';

const GROUPS: Array<[FixtureEntry['group'], string]> = [
  ['legacy', 'Original scenarios'],
  ['capability', 'Capabilities'],
  ['edge-case', 'Edge cases'],
];

function readUrl() {
  const q = new URLSearchParams(location.search);
  return {
    scenario: q.get('scenario') ?? 'active',
    view: (q.get('view') === 'portfolio' ? 'portfolio' : 'journey') as View,
    theme: (q.get('theme') === 'light' ? 'light' : q.get('theme') === 'dark' ? 'dark' : undefined) as Theme | undefined,
  };
}

export function App() {
  const initial = useMemo(readUrl, []);
  const [scenarioId, setScenarioId] = useState(initial.scenario);
  const [view, setView] = useState<View>(initial.view);
  const [theme, setTheme] = useState<Theme>(() => initial.theme ?? (matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark'));
  const [query, setQuery] = useState('');
  const [selection, setSelection] = useState<JourneySelection | null>(null);
  const [replay, setReplay] = useState<ReplayInfo | null>(null);
  const [navOpen, setNavOpen] = useState(false);
  const viz = useRef<JourneyVisualizerHandle>(null);

  const scenario = journeyFixtures.find((f) => f.id === scenarioId) ?? journeyFixtures[0]!;

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);
  useEffect(() => {
    const q = new URLSearchParams();
    q.set('scenario', scenario.id);
    if (view !== 'journey') q.set('view', view);
    q.set('theme', theme);
    history.replaceState(null, '', `?${q}`);
  }, [scenario.id, view, theme]);
  useEffect(() => {
    setSelection(null);
    setReplay(null);
  }, [scenario.id]);

  const filtered = journeyFixtures.filter((f) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    const ctx = f.data.context;
    return [f.label, f.description, ctx?.reference, ctx?.title, ctx?.product].some((s) => s?.toLowerCase().includes(q));
  });

  const activeEventId = replay && replay.phase !== 'idle' ? replay.eventId : undefined;
  // Fixtures are snapshots: evaluate running durations as of the snapshot, not today.
  const asOf = scenario.data.execution.updatedAt;
  // The fictional data is recorded in India; show it in that zone regardless of the viewer's.
  const timeZone = 'Asia/Kolkata';
  const pick = (id: string) => {
    setScenarioId(id);
    setView('journey');
    setNavOpen(false);
  };

  return (
    <div className="app">
      <header className="topbar">
        <button type="button" className="icon-btn nav-toggle" aria-label="Scenarios" aria-expanded={navOpen} onClick={() => setNavOpen((o) => !o)}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
            <path d="M4 7h16M4 12h16M4 17h16" />
          </svg>
        </button>
        <div className="brand">
          <span className="brand-mark" aria-hidden="true">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="5" cy="6" r="2.2" />
              <circle cx="19" cy="18" r="2.2" />
              <path d="M7.2 6H13a3 3 0 0 1 3 3v0a3 3 0 0 1-3 3h-2a3 3 0 0 0-3 3v0a3 3 0 0 0 3 3h5.8" />
            </svg>
          </span>
          <span className="brand-text">
            <strong>Journey Visualizer</strong>
            <span>React SDK · v2.0 showcase</span>
          </span>
        </div>
        <nav className="seg" aria-label="View">
          <button type="button" aria-pressed={view === 'journey'} onClick={() => setView('journey')}>
            Journey
          </button>
          <button type="button" aria-pressed={view === 'portfolio'} onClick={() => setView('portfolio')}>
            Portfolio
          </button>
        </nav>
        <button type="button" className="icon-btn" onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))} aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}>
          {theme === 'dark' ? (
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
              <circle cx="12" cy="12" r="4" />
              <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
            </svg>
          ) : (
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" />
            </svg>
          )}
        </button>
      </header>

      <div className="layout">
        <aside className="sidebar" data-open={navOpen || undefined} aria-label="Scenarios">
          <label className="search">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <circle cx="11" cy="11" r="7" />
              <path d="M20 20l-3.5-3.5" />
            </svg>
            <span className="sr-only">Search scenarios</span>
            <input type="search" placeholder="Search by ID, name, product…" value={query} onChange={(e) => setQuery(e.target.value)} />
          </label>
          {GROUPS.map(([group, label]) => {
            const items = filtered.filter((f) => f.group === group);
            if (!items.length) return null;
            return (
              <section key={group} className="nav-group">
                <h2>{label}</h2>
                <ul>
                  {items.map((f) => (
                    <li key={f.id}>
                      <button type="button" className="nav-item" aria-current={f.id === scenario.id && view === 'journey' ? 'page' : undefined} onClick={() => pick(f.id)}>
                        <span className="nav-title">{f.label}</span>
                        <span className="nav-sub">{f.data.context?.reference ?? f.data.execution.instanceId}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
          {filtered.length === 0 && <p className="muted pad">No scenario matches “{query}”.</p>}
          <p className="disclaimer">All people, companies, amounts and identifiers are fictional demonstration data.</p>
        </aside>

        <main className="main" id="main">
          {view === 'journey' ? (
            <>
              <div className="intro">
                <div>
                  <p className="eyebrow">{GROUPS.find(([g]) => g === scenario.group)?.[1]}</p>
                  <h1>{scenario.label}</h1>
                  <p className="muted">{scenario.description}</p>
                </div>
                <div className="intro-actions">
                  {asOf && <span className="asof">Snapshot as of {new Date(asOf).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short', timeZone })} IST</span>}
                  <button type="button" className="btn" onClick={() => viz.current?.fitToView()}>
                    Fit to view
                  </button>
                  <button type="button" className="btn" onClick={() => viz.current?.replay.restart()} disabled={scenario.data.execution.events.length === 0}>
                    Replay from start
                  </button>
                </div>
              </div>
              <LoanJourneyVisualizer
                key={scenario.id}
                ref={viz}
                data={scenario.data}
                theme={theme}
                now={asOf}
                timeZone={timeZone}
                variant="auto"
                height={660}
                selection={selection}
                onSelectionChange={setSelection}
                onReplayChange={setReplay}
              />
              <div className="panels">
                <JourneyStatusSummary data={scenario.data} theme={theme} now={asOf} timeZone={timeZone} onStageSelect={(stageId) => viz.current?.focus({ kind: 'stage', stageId })} />
                <JourneyTimeline
                  data={scenario.data}
                  theme={theme}
                  timeZone={timeZone}
                  selection={selection}
                  activeEventId={activeEventId}
                  onSelectionChange={(sel) => {
                    setSelection(sel);
                  }}
                  maxHeight={560}
                />
                <JourneyInsights data={scenario.data} theme={theme} now={asOf} timeZone={timeZone} onSelectionChange={(sel) => viz.current?.focus(sel)} />
              </div>
            </>
          ) : (
            <>
              <div className="intro">
                <div>
                  <p className="eyebrow">Card variant</p>
                  <h1>Portfolio</h1>
                  <p className="muted">Every scenario rendered with <code>variant="card"</code>. Open a card to inspect the full journey.</p>
                </div>
              </div>
              <div className="cards">
                {journeyFixtures
                  .filter((f) => f.id !== 'large')
                  .map((f) => (
                    <LoanJourneyVisualizer key={f.id} data={f.data} theme={theme} variant="card" now={f.data.execution.updatedAt} timeZone={timeZone} />
                  ))}
              </div>
            </>
          )}
        </main>
      </div>
    </div>
  );
}
