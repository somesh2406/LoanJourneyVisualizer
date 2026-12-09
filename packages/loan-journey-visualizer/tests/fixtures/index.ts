/**
 * Test-only fixtures (not published). They cover behaviour the shipped LAP scenarios do not:
 * rejection, conditional branches, repeated execution, sparse and empty data, a non-loan
 * process and a large generated journey.
 */
import type { JourneyData } from '../../src/core/contract/types';
import {
  scenarioActiveUnderwriting,
  scenarioAwaitingESign,
  scenarioDisbursed,
  scenarioRejected,
  scenarioSanctionedAtAllocation,
  scenarioSentBack,
} from './loanScenarios';
import {
  createLargeJourney,
  scenarioEmptyHistory,
  scenarioFastTrackBranch,
  scenarioOnboarding,
  scenarioRepeatedExecution,
  scenarioSparseData,
} from './extraScenarios';

export { loanProcessDefinition } from './loanProcess';
export * from './loanScenarios';
export {
  createLargeJourney,
  fastTrackDefinition,
  onboardingDefinition,
  scenarioEmptyHistory,
  scenarioFastTrackBranch,
  scenarioOnboarding,
  scenarioRepeatedExecution,
  scenarioSparseData,
} from './extraScenarios';
export type { LargeJourneyOptions } from './extraScenarios';

export interface FixtureEntry {
  id: string;
  label: string;
  description: string;
  /** `legacy`: one of the six original prototype scenarios. */
  group: 'legacy' | 'capability' | 'edge-case';
  data: JourneyData;
}

/** All fixtures, in showcase order. */
export const journeyFixtures: FixtureEntry[] = [
  { id: 'active', group: 'legacy', label: 'Active — Underwriting', description: 'Financial Check in progress at Credit Underwriting', data: scenarioActiveUnderwriting },
  { id: 'sent-back', group: 'legacy', label: 'Sent back — 2 clarifications', description: 'Underwriting returned work to the Field Officer twice', data: scenarioSentBack },
  { id: 'sanctioned', group: 'legacy', label: 'Sanctioned — at Allocation', description: 'Credit approved; allocation in progress', data: scenarioSanctionedAtAllocation },
  { id: 'rejected', group: 'legacy', label: 'Rejected — Underwriting', description: 'FOIR breach and bureau write-offs terminated the journey', data: scenarioRejected },
  { id: 'esign', group: 'legacy', label: 'Active — E-Sign', description: 'Awaiting borrower OTP on the digital contract', data: scenarioAwaitingESign },
  { id: 'disbursed', group: 'legacy', label: 'Completed — Disbursed', description: 'Funds disbursed; journey complete', data: scenarioDisbursed },
  { id: 'fast-track', group: 'capability', label: 'Conditional branch + SLA', description: 'House visit waived by a conditional branch; SLA targets on stages', data: scenarioFastTrackBranch },
  { id: 'repeated', group: 'capability', label: 'Repeated execution', description: 'GRT returned work to Underwriting; FOIR re-run (attempts derived)', data: scenarioRepeatedExecution },
  { id: 'onboarding', group: 'capability', label: 'Non-loan: account onboarding', description: 'Three lanes, nested activities in several stages, rework without return target', data: scenarioOnboarding },
  { id: 'sparse', group: 'edge-case', label: 'Sparse timestamps', description: 'Missing timestamps and derived current position', data: scenarioSparseData },
  { id: 'empty', group: 'edge-case', label: 'Empty history', description: 'Nothing recorded yet', data: scenarioEmptyHistory },
  { id: 'large', group: 'edge-case', label: 'Large: 48 stages × 7 lanes', description: 'Generated journey for performance', data: createLargeJourney() },
];
