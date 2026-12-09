import { describe, expect, it } from 'vitest';
import { validateJourneyData } from '../src/core/validation/validate';
import { buildJourneyModel } from '../src/core/model/model';
import { computeJourneyMetrics } from '../src/core/metrics/metrics';
import { journeyFixtures, lapProcessDefinition, scenarioLapDisbursed, scenarioLapInProgress, scenarioLapSentBack } from '../src/fixtures';

/** Status id of every stage, in definition order. */
const statuses = (data: typeof scenarioLapDisbursed) => buildJourneyModel(data).stages.map((s) => `${s.id}:${s.status.id}`);
const order = lapProcessDefinition.stages.map((s) => s.id);

describe('shipped LAP fixtures', () => {
  it('ship exactly the three scenarios', () => {
    expect(journeyFixtures.map((f) => f.id)).toEqual(['in-progress', 'sent-back', 'completed']);
  });

  it.each(journeyFixtures.map((f) => [f.id, f.data] as const))('%s is valid, with no warnings', (_id, data) => {
    const r = validateJourneyData(data);
    expect(r.errors).toEqual([]);
    expect(r.warnings).toEqual([]);
  });

  it('use the four lanes of the diagram, with the collateral lane empty', () => {
    expect(lapProcessDefinition.lanes.map((l) => l.id)).toEqual(['los_mobile', 'los_web', 'collateral', 'lms']);
    expect(lapProcessDefinition.stages.filter((s) => s.laneId === 'collateral')).toEqual([]);
    const lane = (id: string) => lapProcessDefinition.stages.find((s) => s.id === id)?.laneId;
    expect(lane('lead_management')).toBe('los_mobile');
    expect(lane('loan_application')).toBe('los_mobile');
    expect(lane('pre_disbursement_verification')).toBe('los_web');
    expect(lane('loan_booking')).toBe('lms');
    expect(lane('disbursement')).toBe('lms');
  });

  it('completed: every stage completed, no current work left', () => {
    const m = buildJourneyModel(scenarioLapDisbursed);
    expect(m.stages.every((s) => s.status.id === 'COMPLETED')).toBe(true);
    expect(m.stages.flatMap((s) => s.activities).every((a) => a.status.id === 'COMPLETED')).toBe(true);
    expect(m.overall.id).toBe('COMPLETED');
    expect(m.finished).toBe(true);
    expect(computeJourneyMetrics(m, Date.parse(scenarioLapDisbursed.execution.updatedAt!)).conformance.deviations).toEqual([]);
  });

  it('in progress: stages before Loan Confirmation completed, after it pending', () => {
    const i = order.indexOf('loan_confirmation');
    expect(statuses(scenarioLapInProgress)).toEqual(order.map((id, k) => `${id}:${k < i ? 'COMPLETED' : k === i ? 'IN_PROGRESS' : 'PENDING'}`));
    const m = buildJourneyModel(scenarioLapInProgress);
    expect(m.current).toMatchObject({ stageId: 'loan_confirmation', activityId: 'repayment_mode' });
    expect(m.reworkCycles).toEqual([]);
  });

  it('sent back: Sanction returned the work to Approval & Tele-Verification', () => {
    const i = order.indexOf('sanction');
    const expected = order.map((id, k) => `${id}:${id === 'approval_tvr' ? 'IN_PROGRESS' : k < i ? 'COMPLETED' : k === i ? 'SENT_BACK' : 'PENDING'}`);
    expect(statuses(scenarioLapSentBack)).toEqual(expected);
    const m = buildJourneyModel(scenarioLapSentBack);
    expect(m.overall.id).toBe('SENT_BACK');
    expect(m.current).toMatchObject({ stageId: 'approval_tvr' });
    expect(m.stageById.get('approval_tvr')?.attempts).toBe(2);
    expect(m.reworkCycles).toHaveLength(1);
    expect(m.reworkCycles[0]).toMatchObject({ stageId: 'sanction', status: 'requested' });
    // The send-back is a declared rework transition, not a deviation from the process.
    expect(computeJourneyMetrics(m, Date.parse(scenarioLapSentBack.execution.updatedAt!)).conformance.deviations).toEqual([]);
  });

  it('name the owner of every started stage and the branch of every application', () => {
    for (const f of journeyFixtures) {
      expect(f.data.context?.unit).toBeTruthy();
      for (const s of f.data.execution.stageStates ?? []) expect(s.owner?.name, `${f.id}/${s.stageId}`).toBeTruthy();
      for (const e of f.data.execution.events) expect(e.actor?.name, `${f.id}/${e.id}`).toBeTruthy();
    }
  });
});
