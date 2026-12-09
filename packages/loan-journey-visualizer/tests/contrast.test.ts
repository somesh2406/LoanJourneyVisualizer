import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * WCAG 2.x contrast of the theme tokens, read from the shipped stylesheet. Text tokens and
 * status tones (used for status labels) must reach 4.5:1 on every surface they appear on.
 */
const css = readFileSync(resolve(__dirname, '../src/styles/index.css'), 'utf8');

function block(selector: string): Record<string, string> {
  const start = css.indexOf(selector);
  if (start < 0) throw new Error(`Theme block not found: ${selector}`);
  const body = css.slice(css.indexOf('{', start) + 1, css.indexOf('}', start));
  const tokens: Record<string, string> = {};
  for (const m of body.matchAll(/--ljv-([\w-]+):\s*(#[0-9a-fA-F]{6})\s*;/g)) tokens[m[1]!] = m[2]!;
  return tokens;
}

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function ratio(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

const FOREGROUND = ['text-1', 'text-2', 'text-3', 'accent', 'success', 'active', 'pending', 'rework', 'danger', 'info', 'warning', 'neutral'];
const SURFACES = ['surface-1', 'surface-2', 'canvas'];

describe.each([
  ['dark', ".ljv-root[data-theme='dark']"],
  ['light', ".ljv-root[data-theme='light']"],
])('%s theme contrast', (_name, selector) => {
  const t = block(selector);
  for (const fg of FOREGROUND) {
    for (const bg of SURFACES) {
      it(`${fg} on ${bg} ≥ 4.5:1`, () => {
        expect(t[fg], fg).toBeDefined();
        expect(t[bg], bg).toBeDefined();
        expect(ratio(t[fg]!, t[bg]!)).toBeGreaterThanOrEqual(4.5);
      });
    }
  }
});
