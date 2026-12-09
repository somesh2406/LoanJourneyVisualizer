import { describe, expect, it } from 'vitest';
import { buildJourneyModel } from '../src/core/model/model';
import { GEOMETRY, layoutJourney } from '../src/core/layout/layout';
import { createLargeJourney, scenarioActiveUnderwriting, scenarioOnboarding, scenarioRejected, scenarioRepeatedExecution, scenarioSentBack } from '../src/fixtures';

const overlaps = (a: { x: number; y: number; w: number; h: number }, b: typeof a) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

describe('layout engine', () => {
  it('is deterministic', () => {
    const m = buildJourneyModel(scenarioSentBack);
    const a = layoutJourney(m, new Set(['credit_underwriting']));
    const b = layoutJourney(m, new Set(['credit_underwriting']));
    expect(JSON.stringify([...a.stages], null, 0)).toBe(JSON.stringify([...b.stages]));
    expect(a.paths.map((p) => p.d)).toEqual(b.paths.map((p) => p.d));
  });

  it('places stages in lane rows and definition columns', () => {
    const m = buildJourneyModel(scenarioActiveUnderwriting);
    const l = layoutJourney(m, new Set());
    expect(l.lanes).toHaveLength(4);
    for (const s of m.stages) {
      const box = l.stages.get(s.id)!;
      const lane = l.lanes[s.lane.index]!;
      expect(box.y).toBeGreaterThanOrEqual(lane.y);
      expect(box.y + box.h).toBeLessThanOrEqual(lane.y + lane.h);
      expect(box.col).toBe(s.index);
    }
  });

  it('grows only the affected lane when a stage expands', () => {
    const m = buildJourneyModel(scenarioActiveUnderwriting);
    const collapsed = layoutJourney(m, new Set());
    const expanded = layoutJourney(m, new Set(['credit_underwriting']));
    expect(expanded.lanes[2]!.h).toBeGreaterThan(collapsed.lanes[2]!.h);
    expect(expanded.lanes[0]!.h).toBe(collapsed.lanes[0]!.h);
    expect(expanded.lanes[3]!.y).toBe(collapsed.lanes[3]!.y + (expanded.lanes[2]!.h - collapsed.lanes[2]!.h));
    expect(expanded.activities.size).toBe(6);
    expect(expanded.stages.get('credit_underwriting')!.h).toBe(GEOMETRY.nodeHeight + GEOMETRY.activityTop + 6 * GEOMETRY.activityRow + GEOMETRY.activityBottom);
  });

  it('places a rework excursion in the lane the work was returned to', () => {
    const m = buildJourneyModel(scenarioSentBack);
    const l = layoutJourney(m, new Set());
    expect(l.excursions).toHaveLength(1);
    const ex = l.excursions[0]!;
    expect(ex.laneId).toBe('field_officer');
    expect(ex.cycles).toHaveLength(2);
    expect(ex.above).toBe(true);
    const lane = l.lanes[0]!;
    expect(ex.y).toBeGreaterThanOrEqual(lane.y);
    expect(ex.y + ex.h).toBeLessThanOrEqual(lane.y + lane.h);
    expect(l.paths.filter((p) => p.id.startsWith(ex.id)).map((p) => p.tone)).toEqual(['rework', 'rework']);
  });

  it('draws stage-targeted rework as a backward loop and unknown targets as a self-loop', () => {
    const rp = layoutJourney(buildJourneyModel(scenarioRepeatedExecution), new Set());
    expect(rp.paths.some((p) => p.id === 'rw:rc-130-1:send')).toBe(true);
    const onb = layoutJourney(buildJourneyModel(scenarioOnboarding), new Set());
    expect(onb.paths.some((p) => p.id === 'self:verify')).toBe(true);
  });

  it('adds a terminal marker beside a rejected stage', () => {
    const l = layoutJourney(buildJourneyModel(scenarioRejected), new Set());
    expect(l.terminals).toHaveLength(1);
    const sb = l.stages.get('credit_underwriting')!;
    expect(l.terminals[0]!.x).toBeGreaterThan(sb.x + sb.w);
    expect(l.terminals[0]!.x + l.terminals[0]!.w).toBeLessThan(sb.x + sb.w + GEOMETRY.columnGap);
  });

  it('supports arbitrary lane counts without overlapping boxes', () => {
    for (const lanes of [1, 3, 7]) {
      const m = buildJourneyModel(createLargeJourney({ stages: 30, lanes }));
      const l = layoutJourney(m, new Set(m.stages.filter((s) => s.activities.length).map((s) => s.id)));
      expect(l.lanes).toHaveLength(lanes);
      const boxes = [...l.stages.values(), ...l.excursions];
      for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) expect(overlaps(boxes[i]!, boxes[j]!)).toBe(false);
      for (const p of l.paths) expect(p.d).not.toMatch(/NaN|Infinity/);
    }
  });
});
