/**
 * Sample journeys on the "LAP LOS Flow" process. Imported from
 * `@loan-journey-visualizer/sdk/fixtures`, so they never enter the main bundle.
 * All people, branches, amounts and identifiers are fictional.
 */
import type { JourneyData } from '../core/contract/types';
import { scenarioLapDisbursed, scenarioLapInProgress, scenarioLapSentBack } from './lapScenarios';

export { lapProcessDefinition } from './lapProcess';
export { scenarioLapDisbursed, scenarioLapInProgress, scenarioLapSentBack } from './lapScenarios';

export interface FixtureEntry {
  id: string;
  label: string;
  description: string;
  group: 'in-progress' | 'sent-back' | 'completed';
  data: JourneyData;
}

/** All fixtures, in showcase order. */
export const journeyFixtures: FixtureEntry[] = [
  { id: 'in-progress', group: 'in-progress', label: 'In progress: Loan Confirmation', description: 'Sanctioned; waiting for a cancelled cheque to set up NACH repayment', data: scenarioLapInProgress },
  { id: 'sent-back', group: 'sent-back', label: 'Sent back: Sanction to Tele-Verification', description: 'Sanction returned the application to re-verify the co-applicant’s rental income', data: scenarioLapSentBack },
  { id: 'completed', group: 'completed', label: 'Completed: Disbursed', description: 'All stages completed and funds transferred', data: scenarioLapDisbursed },
];
