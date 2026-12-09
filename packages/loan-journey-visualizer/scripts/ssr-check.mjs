#!/usr/bin/env node
// Server-renders every component and variant from the BUILT package in plain Node (no DOM),
// for every fixture. Fails on any thrown error or console.error/warn emitted during rendering.
// Usage (after `npm run build`): node scripts/ssr-check.mjs
import { createElement as h } from 'react';
import { renderToString } from 'react-dom/server';

const problems = [];
for (const level of ['error', 'warn']) {
  const orig = console[level];
  console[level] = (...args) => {
    problems.push(`console.${level}: ${args.map(String).join(' ').slice(0, 300)}`);
    orig.apply(console, args);
  };
}

const sdk = await import('../dist/index.js');
const { journeyFixtures } = await import('../dist/fixtures.js');
const { LoanJourneyVisualizer, JourneyTimeline, JourneyInsights, JourneyStatusSummary } = sdk;

// The headless entry must work without React or a DOM.
const core = await import('../dist/core.js');
for (const f of journeyFixtures) {
  const r = core.validateJourneyData(f.data);
  if (!r.valid) problems.push(`${f.id}: core validation failed`);
  else core.computeJourneyMetrics(core.buildJourneyModel(r.data), Date.parse(f.data.execution.updatedAt ?? '2026-01-01T00:00:00Z'));
}

let renders = 0;
for (const f of journeyFixtures) {
  const common = { data: f.data, now: f.data.execution.updatedAt ?? '2026-01-01T00:00:00Z', timeZone: 'UTC', locale: 'en-GB' };
  const trees = [
    h(LoanJourneyVisualizer, { ...common, variant: 'full' }),
    h(LoanJourneyVisualizer, { ...common, variant: 'card' }),
    h(LoanJourneyVisualizer, { ...common, variant: 'compact' }),
    h(JourneyTimeline, common),
    h(JourneyInsights, common),
    h(JourneyStatusSummary, common),
  ];
  for (const tree of trees) {
    try {
      const html = renderToString(tree);
      if (!html.includes('ljv-root')) problems.push(`${f.id}: ${tree.type.name ?? 'component'} rendered no .ljv-root`);
      renders++;
    } catch (error) {
      problems.push(`${f.id}: ${error instanceof Error ? error.stack : String(error)}`);
    }
  }
}
// `auto` needs the container width, so the server emits only its measuring container.
const auto = renderToString(h(LoanJourneyVisualizer, { data: journeyFixtures[0].data, variant: 'auto' }));
if (!auto.includes('ljv-auto')) problems.push('auto variant did not render its measuring container');
renders++;
// Invalid payloads must render the error state on the server too.
const bad = renderToString(h(LoanJourneyVisualizer, { data: { schemaVersion: '1.0' } }));
if (!bad.includes('role="alert"')) problems.push('invalid payload did not render an alert');

if (problems.length) {
  console.log(`SSR check failed (${problems.length} problem(s)):\n- ${problems.join('\n- ')}`);
  process.exit(1);
}
console.log(`SSR check: ${renders + 1} server renders OK across ${journeyFixtures.length} fixtures`);
