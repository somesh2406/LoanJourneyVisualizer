import { describe, expect, it } from 'vitest';
import { buildJourneyModel } from '../src/core/model/model';
import { scenarioActiveUnderwriting, scenarioDisbursed, scenarioFastTrackBranch, scenarioRejected, scenarioRepeatedExecution, scenarioSanctionedAtAllocation } from '../src/fixtures';
import type { JourneyData } from '../src/core/contract/types';

const states = (d: JourneyData) => Object.fromEntries(buildJourneyModel(d).edges.map((e) => [`${e.from}->${e.to}`, e.state]));

describe('journey graph', () => {
  it('connects stages sequentially when no transitions are defined', () => {
    const m = buildJourneyModel(scenarioDisbursed);
    expect(m.edges).toHaveLength(10);
    expect(m.edges.every((e) => e.state === 'traversed' && e.evidence === 'events')).toBe(true);
  });

  it('marks the edge into the current stage as active and later edges as pending', () => {
    const s = states(scenarioActiveUnderwriting);
    expect(s['house_visit->credit_underwriting']).toBe('active');
    expect(s['credit_underwriting->grt']).toBe('pending');
    expect(s['qde->dde']).toBe('traversed');
  });

  it('marks untaken conditional branches as skipped', () => {
    const s = states(scenarioFastTrackBranch);
    expect(s['cgt->credit_underwriting']).toBe('traversed');
    expect(s['cgt->house_visit']).toBe('skipped');
    expect(s['house_visit->credit_underwriting']).toBe('skipped');
    expect(s['credit_underwriting->grt']).toBe('active');
  });

  it('cancels edges after a rejection', () => {
    const s = states(scenarioRejected);
    expect(s['house_visit->credit_underwriting']).toBe('traversed');
    expect(s['credit_underwriting->grt']).toBe('cancelled');
    expect(s['esign->disbursement']).toBe('cancelled');
  });

  it('counts repeated traversals and keeps declared rework returns out of deviations', () => {
    const m = buildJourneyModel(scenarioRepeatedExecution);
    expect(m.edges.find((e) => e.from === 'credit_underwriting' && e.to === 'grt')!.traversals).toBe(2);
    expect(m.edges.some((e) => e.kind === 'deviation')).toBe(false);
  });

  it('draws undeclared transitions as deviations', () => {
    const d = structuredClone(scenarioDisbursed);
    // Jump from QDE straight to CGT, skipping DDE in the record.
    d.execution.events = d.execution.events.filter((e) => e.stageId !== 'dde');
    const m = buildJourneyModel(d);
    const dev = m.edges.find((e) => e.kind === 'deviation');
    expect(dev).toMatchObject({ from: 'qde', to: 'cgt', inDefinition: false });
  });

  it('uses state evidence only when events are silent about the target stage', () => {
    const m = buildJourneyModel(scenarioSanctionedAtAllocation);
    expect(m.edges.every((e) => e.evidence !== 'states')).toBe(true);
    const d = structuredClone(scenarioSanctionedAtAllocation);
    d.execution.events = d.execution.events.filter((e) => e.stageId !== 'grt');
    const m2 = buildJourneyModel(d);
    expect(m2.edges.find((e) => e.from === 'credit_underwriting' && e.to === 'grt')).toMatchObject({ state: 'traversed', evidence: 'states' });
  });
});
