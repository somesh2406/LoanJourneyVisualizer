import { describe, expect, it } from 'vitest';
import { buildJourneyModel, stageNeighbours, activityNeighbours } from '../src/core/model/model';
import { computeJourneyMetrics } from '../src/core/metrics/metrics';
import {
  scenarioActiveUnderwriting,
  scenarioDisbursed,
  scenarioEmptyHistory,
  scenarioFastTrackBranch,
  scenarioOnboarding,
  scenarioRejected,
  scenarioRepeatedExecution,
  scenarioSanctionedAtAllocation,
  scenarioSentBack,
  scenarioSparseData,
} from '../src/fixtures';

describe('execution model', () => {
  it('orders events by explicit sequence, not array order', () => {
    const d = structuredClone(scenarioActiveUnderwriting);
    d.execution.events.reverse();
    const m = buildJourneyModel(d);
    expect(m.events.map((e) => e.sequence)).toEqual([...m.events.map((e) => e.sequence)].sort((a, b) => a - b));
    expect(m.events[0]!.stageId).toBe('lead_creation');
  });

  it('identifies the current stage and activity', () => {
    const m = buildJourneyModel(scenarioActiveUnderwriting);
    expect(m.current).toMatchObject({ stageId: 'credit_underwriting', activityId: 'uw_financial_check', derived: false });
    expect(m.stageById.get('credit_underwriting')!.isCurrent).toBe(true);
    expect(m.activityByKey.get('credit_underwriting/uw_financial_check')!.isCurrent).toBe(true);
  });

  it('derives the current position from the last event when omitted', () => {
    const m = buildJourneyModel(scenarioSparseData);
    expect(m.current).toMatchObject({ stageId: 'dde', derived: true });
  });

  it('models two explicit rework cycles with attempts', () => {
    const m = buildJourneyModel(scenarioSentBack);
    const uw = m.stageById.get('credit_underwriting')!;
    expect(uw.reworkCycles.map((c) => [c.attempt, c.status])).toEqual([[1, 'resubmitted'], [2, 'requested']]);
    expect(uw.attempts).toBe(2);
    expect(m.events.filter((e) => e.isRework).map((e) => e.kind)).toEqual(['sent_back', 'resubmitted', 'sent_back']);
  });

  it('derives stage re-entry and repeated activity attempts without explicit attempt numbers', () => {
    const m = buildJourneyModel(scenarioRepeatedExecution);
    expect(m.stageById.get('credit_underwriting')!.attempts).toBe(2);
    expect(m.stageById.get('grt')!.attempts).toBe(2);
    expect(m.activityByKey.get('credit_underwriting/uw_foir_analysis')!.attempts).toBe(2);
    expect(m.activityByKey.get('credit_underwriting/uw_credit_score')!.attempts).toBe(1);
    // Each occurrence is distinguishable by (stage, attempt).
    expect(m.visits.map((v) => `${v.stageId}#${v.attempt}`)).toEqual([
      'lead_creation#1', 'qde#1', 'dde#1', 'cgt#1', 'house_visit#1', 'credit_underwriting#1', 'grt#1', 'credit_underwriting#2', 'grt#2', 'allocation#1',
    ]);
  });

  it('derives rework cycles from sent_back events when none are supplied', () => {
    const m = buildJourneyModel(scenarioOnboarding);
    const verify = m.stageById.get('verify')!;
    expect(verify.reworkCycles).toHaveLength(1);
    expect(verify.reworkCycles[0]).toMatchObject({ derived: true, status: 'resubmitted', reason: 'Utility bill image is cropped; address line missing.' });
  });

  it('records rejection and marks unreachable downstream stages', () => {
    const m = buildJourneyModel(scenarioRejected);
    expect(m.rejection).toMatchObject({ stageId: 'credit_underwriting', activityId: 'uw_sanction_decision' });
    expect(m.stageById.get('credit_underwriting')!.isRejectionPoint).toBe(true);
    expect(m.stageById.get('grt')!.unreachable).toBe(true);
    expect(m.stageById.get('house_visit')!.unreachable).toBe(false);
    expect(m.finished).toBe(true);
  });

  it('uses custom statuses with their tone', () => {
    const m = buildJourneyModel(scenarioRejected);
    const flagged = m.events.find((e) => e.status === 'FLAGGED')!;
    expect(flagged.resolvedStatus).toMatchObject({ label: 'Flagged', tone: 'warning' });
  });

  it('defaults stages without state or events to PENDING', () => {
    const m = buildJourneyModel(scenarioEmptyHistory);
    expect(m.stages.every((s) => s.status.id === 'PENDING' && s.statusSource === 'default')).toBe(true);
    expect(m.current).toBeNull();
    expect(m.events).toHaveLength(0);
  });

  it('derives previous and next steps, honouring overrides', () => {
    const m = buildJourneyModel(scenarioActiveUnderwriting);
    expect(stageNeighbours(m, m.stageById.get('credit_underwriting')!)).toEqual({ previous: 'House Visit', next: 'Group Recognition Test' });
    const sb = buildJourneyModel(scenarioSentBack);
    expect(stageNeighbours(sb, sb.stageById.get('credit_underwriting')!)).toEqual({ previous: 'Clarification Requested', next: 'Response / Resubmission' });
    expect(activityNeighbours(m, m.activityByKey.get('credit_underwriting/uw_financial_check')!)).toEqual({ previous: 'FOIR Analysis', next: 'Sanction Decision' });
  });
});

describe('metrics (never fabricated)', () => {
  const NOW = Date.parse('2026-11-24T17:30:00+05:30');

  it('measures durations only when both timestamps exist', () => {
    const mt = computeJourneyMetrics(buildJourneyModel(scenarioSanctionedAtAllocation), NOW);
    const byId = Object.fromEntries(mt.stages.map((s) => [s.stageId, s]));
    expect(byId.qde!.duration).toEqual({ kind: 'unknown' }); // completedAt only
    expect(byId.allocation!.duration).toEqual({ kind: 'running', ms: 90 * 60000 });
    expect(byId.lms_submission!.duration).toEqual({ kind: 'unknown' });
    expect(mt.measuredStageCount).toBe(0);
    expect(mt.longestStage).toBeUndefined();
  });

  it('counts completion from statuses and reports host progress separately', () => {
    const mt = computeJourneyMetrics(buildJourneyModel(scenarioActiveUnderwriting), NOW);
    expect(mt.completedStages).toBe(5);
    expect(mt.totalStages).toBe(11);
    expect(mt.remainingStages).toBe(6);
    expect(mt.reportedProgress).toBe(72);
    expect(mt.longestStage?.stageId).toBe('house_visit');
    expect(computeJourneyMetrics(buildJourneyModel(scenarioFastTrackBranch), NOW).reportedProgress).toBeUndefined();
  });

  it('evaluates SLA only against declared targets', () => {
    const mt = computeJourneyMetrics(buildJourneyModel(scenarioFastTrackBranch), Date.parse('2026-11-25T16:20:00+05:30'));
    const sla = Object.fromEntries(mt.stages.map((s) => [s.stageId, s.sla?.state]));
    expect(sla).toMatchObject({ lead_creation: 'within', qde: 'at-risk', dde: 'breached', cgt: 'within', credit_underwriting: 'breached', grt: 'within', house_visit: 'unknown' });
    expect(mt.stages.find((s) => s.stageId === 'dde')!.sla!.overByMinutes).toBe(20);
    expect(computeJourneyMetrics(buildJourneyModel(scenarioActiveUnderwriting), NOW).sla.withTarget).toBe(0);
  });

  it('summarises rework from explicit data', () => {
    const mt = computeJourneyMetrics(buildJourneyModel(scenarioSentBack), NOW);
    expect(mt.rework.totalCycles).toBe(2);
    expect(mt.rework.openCycles).toBe(2);
    expect(mt.rework.stagesWithRework).toEqual([{ stageId: 'credit_underwriting', name: 'Credit Underwriting', cycles: 2, attempts: 2 }]);
    const none = computeJourneyMetrics(buildJourneyModel(scenarioDisbursed), NOW);
    expect(none.rework.totalCycles).toBe(0);
  });

  it('measures conformance against the definition', () => {
    const ft = computeJourneyMetrics(buildJourneyModel(scenarioFastTrackBranch), NOW);
    expect(ft.conformance.deviations).toEqual([]);
    expect(ft.conformance.skippedStages).toEqual(['house_visit']);
    const rp = computeJourneyMetrics(buildJourneyModel(scenarioRepeatedExecution), NOW);
    expect(rp.conformance.recordedTransitions).toBe(9);
    expect(rp.conformance.conformingTransitions).toBe(9); // grt→uw is a declared rework return
  });

  it('computes handoff gaps from timestamps only', () => {
    const mt = computeJourneyMetrics(buildJourneyModel(scenarioActiveUnderwriting), NOW);
    const hv = mt.stages.find((s) => s.stageId === 'house_visit')!;
    expect(hv.handoffGap).toEqual({ kind: 'measured', ms: 60 * 60000 });
    expect(mt.stages.find((s) => s.stageId === 'lead_creation')!.handoffGap).toEqual({ kind: 'unknown' });
  });
});
