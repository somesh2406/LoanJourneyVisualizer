#!/usr/bin/env node
// Generates src/styles/index.css from scripts/styles/index.tpl.css.
// Theme tokens are defined once here and substituted for the /*@DARK@*/ and /*@LIGHT@*/
// placeholders (the light block appears twice: [data-theme='light'] and the `auto` media query).
// Usage: node scripts/styles/generate.mjs [--check]
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const DARK = `
  color-scheme: dark;
  --ljv-bg: #080b12;
  --ljv-canvas: #0a0e17;
  --ljv-surface-1: #0f1420;
  --ljv-surface-2: #151b2a;
  --ljv-surface-3: #1c2436;
  --ljv-surface-glass: rgba(15, 20, 32, 0.82);
  --ljv-border: rgba(148, 163, 196, 0.14);
  --ljv-border-strong: rgba(148, 163, 196, 0.26);
  --ljv-text-1: #e6eaf2;
  --ljv-text-2: #9aa4b8;
  --ljv-text-3: #808ba3;
  --ljv-accent: #7c8cff;
  --ljv-accent-2: #22d3ee;
  --ljv-accent-ink: #0b0f1a;
  --ljv-accent-soft: rgba(124, 140, 255, 0.16);
  --ljv-focus: #a5b4fc;
  --ljv-success: #34d399;
  --ljv-active: #38bdf8;
  --ljv-pending: #7b8aa1;
  --ljv-rework: #fbbf24;
  --ljv-danger: #fb7185;
  --ljv-info: #a78bfa;
  --ljv-warning: #f59e0b;
  --ljv-neutral: #94a3b8;
  --ljv-on-tone: #0b0f1a;
  --ljv-grid-dot: rgba(148, 163, 196, 0.13);
  --ljv-lane-odd: rgba(148, 163, 196, 0.025);
  --ljv-lane-line: rgba(148, 163, 196, 0.08);
  --ljv-shadow-1: 0 1px 2px rgba(0, 0, 0, 0.4), 0 2px 8px rgba(0, 0, 0, 0.25);
  --ljv-shadow-2: 0 12px 32px rgba(0, 0, 0, 0.45), 0 2px 6px rgba(0, 0, 0, 0.3);
  --ljv-shadow-3: 0 24px 64px rgba(0, 0, 0, 0.6);
  --ljv-scrim: rgba(3, 6, 12, 0.62);
  --ljv-tone-mix: 16%;
`;

const LIGHT = `
  color-scheme: light;
  --ljv-bg: #ffffff;
  --ljv-canvas: #f5f7fb;
  --ljv-surface-1: #ffffff;
  --ljv-surface-2: #f3f5fa;
  --ljv-surface-3: #e9edf5;
  --ljv-surface-glass: rgba(255, 255, 255, 0.88);
  --ljv-border: rgba(30, 41, 72, 0.12);
  --ljv-border-strong: rgba(30, 41, 72, 0.22);
  --ljv-text-1: #111827;
  --ljv-text-2: #4b5567;
  --ljv-text-3: #5a6375;
  --ljv-accent: #4f5ee8;
  --ljv-accent-2: #0891b2;
  --ljv-accent-ink: #ffffff;
  --ljv-accent-soft: rgba(79, 94, 232, 0.1);
  --ljv-focus: #4f5ee8;
  --ljv-success: #047857;
  --ljv-active: #0369a1;
  --ljv-pending: #56657a;
  --ljv-rework: #b45309;
  --ljv-danger: #be123c;
  --ljv-info: #7c3aed;
  --ljv-warning: #c2410c;
  --ljv-neutral: #56657a;
  --ljv-on-tone: #ffffff;
  --ljv-grid-dot: rgba(30, 41, 72, 0.13);
  --ljv-lane-odd: rgba(30, 41, 72, 0.022);
  --ljv-lane-line: rgba(30, 41, 72, 0.08);
  --ljv-shadow-1: 0 1px 2px rgba(16, 24, 40, 0.06), 0 1px 3px rgba(16, 24, 40, 0.08);
  --ljv-shadow-2: 0 10px 28px rgba(16, 24, 40, 0.12), 0 2px 6px rgba(16, 24, 40, 0.06);
  --ljv-shadow-3: 0 24px 60px rgba(16, 24, 40, 0.22);
  --ljv-scrim: rgba(15, 23, 42, 0.38);
  --ljv-tone-mix: 11%;
`;

const here = (p) => fileURLToPath(new URL(p, import.meta.url));
const tpl = readFileSync(here('./index.tpl.css'), 'utf8');
const out = tpl.replaceAll('/*@DARK@*/', DARK.replace(/^\n+|\n+$/g, '')).replaceAll('/*@LIGHT@*/', LIGHT.replace(/^\n+|\n+$/g, ''));
const target = here('../../src/styles/index.css');
if (process.argv.includes('--check')) {
  if (readFileSync(target, 'utf8') !== out) {
    console.error('src/styles/index.css is out of date. Run: npm run styles');
    process.exit(1);
  }
  console.log('styles up to date');
} else {
  writeFileSync(target, out);
  console.log('wrote src/styles/index.css');
}
