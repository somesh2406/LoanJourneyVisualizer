import { describe, expect, it } from 'vitest';
import { assertJourneyData, JourneyValidationError, validateJourneyData } from '../src/core/validation/validate';
import { journeyFixtures, scenarioActiveUnderwriting, scenarioSentBack } from '../src/fixtures';
import type { JourneyData } from '../src/core/contract/types';

const clone = (d: JourneyData): any => JSON.parse(JSON.stringify(d));
const codes = (input: unknown) => validateJourneyData(input).errors.map((e) => `${e.code}@${e.path}`);

describe('validateJourneyData', () => {
  it.each(journeyFixtures.map((f) => [f.id, f.data] as const))('accepts fixture %s', (_id, data) => {
    const r = validateJourneyData(data);
    expect(r.errors).toEqual([]);
    expect(r.valid).toBe(true);
    expect(r.data).toBe(data);
  });

  it('never throws on hostile input', () => {
    for (const bad of [null, undefined, 42, 'x', [], { definition: null }, { definition: { lanes: [null], stages: [null, 1] } }, { execution: { events: [null, { sequence: 'a' }] } }]) {
      expect(() => validateJourneyData(bad)).not.toThrow();
      expect(validateJourneyData(bad).valid).toBe(false);
    }
  });

  it('reports missing required properties with paths', () => {
    const d = clone(scenarioActiveUnderwriting);
    delete d.definition.stages[0].laneId;
    delete d.execution.instanceId;
    expect(codes(d)).toEqual(expect.arrayContaining(['required@/definition/stages/0/laneId', 'required@/execution/instanceId']));
  });

  it('rejects unknown status values unless declared', () => {
    const d = clone(scenarioActiveUnderwriting);
    d.execution.stageStates[0].status = 'ON_HOLD';
    expect(codes(d)).toContain('reference@/execution/stageStates/0/status');
    d.definition.statuses = [{ id: 'ON_HOLD', label: 'On hold', tone: 'warning' }];
    expect(validateJourneyData(d).valid).toBe(true);
    d.execution.stageStates[0].status = 'on hold';
    expect(codes(d)).toContain('format@/execution/stageStates/0/status');
  });

  it('detects duplicate identifiers and sequence numbers', () => {
    const d = clone(scenarioActiveUnderwriting);
    d.definition.stages[1].id = d.definition.stages[0].id;
    d.execution.events[1].id = d.execution.events[0].id;
    d.execution.events[2].sequence = d.execution.events[3].sequence;
    const c = codes(d);
    expect(c).toContain('duplicate@/definition/stages/1/id');
    expect(c).toContain('duplicate@/execution/events/1/id');
    expect(c).toContain('duplicate@/execution/events/3/sequence');
  });

  it('detects broken relationships', () => {
    const d = clone(scenarioSentBack);
    d.definition.stages[0].laneId = 'nope';
    d.definition.stages[0].systemId = 'nope';
    d.execution.events[0].stageId = 'ghost';
    d.execution.events[5].activityId = 'not_in_stage';
    d.execution.events[8].reworkCycleId = 'rc-missing';
    d.execution.reworkCycles[0].returnTo = { laneId: 'void' };
    d.execution.current.activityId = 'uw_unknown';
    const c = codes(d);
    expect(c).toEqual(
      expect.arrayContaining([
        'reference@/definition/stages/0/laneId',
        'reference@/definition/stages/0/systemId',
        'reference@/execution/events/0/stageId',
        'reference@/execution/events/5/activityId',
        'reference@/execution/events/8/reworkCycleId',
        'reference@/execution/reworkCycles/0/returnTo/laneId',
        'reference@/execution/current/activityId',
      ]),
    );
  });

  it('requires ISO 8601 timestamps with an offset', () => {
    const d = clone(scenarioActiveUnderwriting);
    d.execution.events[0].timestamp = '2026-11-24T09:32:00';
    d.execution.events[1].timestamp = '14:15 PM';
    d.execution.stageStates[0].completedAt = '2026-11-24T08:00:00+05:30'; // before startedAt
    const c = codes(d);
    expect(c).toContain('format@/execution/events/0/timestamp');
    expect(c).toContain('format@/execution/events/1/timestamp');
    expect(c).toContain('order@/execution/stageStates/0/completedAt');
  });

  it('accepts missing optional information and empty journeys', () => {
    const minimal = {
      schemaVersion: '2.0',
      definition: { id: 'p', name: 'P', version: '1', lanes: [{ id: 'l', name: 'L' }], stages: [{ id: 's', name: 'S', laneId: 'l' }] },
      execution: { instanceId: 'i', status: 'PENDING', events: [] },
    };
    expect(validateJourneyData(minimal)).toMatchObject({ valid: true, warnings: [] });
  });

  it('rejects empty lanes or stages', () => {
    const d = { schemaVersion: '2.0', definition: { id: 'p', name: 'P', version: '1', lanes: [], stages: [] }, execution: { instanceId: 'i', status: 'PENDING', events: [] } };
    expect(codes(d)).toEqual(expect.arrayContaining(['range@/definition/lanes', 'range@/definition/stages']));
  });

  it('warns (does not fail) on unknown metadata', () => {
    const d = clone(scenarioActiveUnderwriting);
    d.execution.customerSegment = 'SME';
    d.definition.stages[0].x_internal = 1;
    const r = validateJourneyData(d);
    expect(r.valid).toBe(true);
    expect(r.warnings.map((w) => w.path)).toEqual(['/definition/stages/0/x_internal', '/execution/customerSegment']);
  });

  it('handles schema version compatibility', () => {
    const d = clone(scenarioActiveUnderwriting);
    d.schemaVersion = '2.3';
    expect(validateJourneyData(d)).toMatchObject({ valid: true });
    expect(validateJourneyData(d).warnings[0]?.code).toBe('version');
    d.schemaVersion = '1.0.0';
    expect(codes(d)).toContain('version@/schemaVersion');
    d.schemaVersion = '3.0';
    expect(codes(d)).toContain('version@/schemaVersion');
  });

  it('rejects unsafe lane accents', () => {
    const d = clone(scenarioActiveUnderwriting);
    for (const accent of ['url(https://x.test/a.png)', 'var(--x)', 'red; background: url(x)', 'expression(alert(1))', 'rgb(calc(1),0,0)']) {
      d.definition.lanes[0].accent = accent;
      expect(codes(d)).toContain('format@/definition/lanes/0/accent');
    }
    for (const accent of ['#fff', '#a1b2c3', 'rgb(10 20 30)', 'hsl(210 50% 40%)', 'oklch(0.7 0.1 250)']) {
      d.definition.lanes[0].accent = accent;
      expect(validateJourneyData(d).valid).toBe(true);
    }
  });

  it('accepts repeated execution, rework and branching payloads', () => {
    for (const id of ['repeated', 'sent-back', 'fast-track']) {
      expect(validateJourneyData(journeyFixtures.find((f) => f.id === id)!.data).valid).toBe(true);
    }
  });

  it('assertJourneyData throws a typed error', () => {
    expect(() => assertJourneyData({})).toThrow(JourneyValidationError);
    expect(assertJourneyData(scenarioActiveUnderwriting)).toBe(scenarioActiveUnderwriting);
  });

  it('bounds the number of reported errors', () => {
    const d = clone(scenarioActiveUnderwriting);
    d.execution.events = Array.from({ length: 2000 }, () => ({}));
    expect(validateJourneyData(d).errors.length).toBeLessThanOrEqual(500);
  });
});
