import type { Actor, ExecutionEvent, JourneyData } from '../../src/core/contract/types';
import { loanProcessDefinition as definition } from './loanProcess';

/*
 * The six demonstration applications of the original prototype (`src/data/mockData.ts`),
 * converted to the v2 contract. Conversion rules (also listed in docs/legacy-feature-inventory.md):
 * - `actualPath` and `timeline` are merged into one ordered `events` list. Path steps without a
 *   timeline entry take their timestamp from the corresponding runtime state, or have none.
 * - Free-form times ("14:15 PM") become ISO 8601 in IST (+05:30) on a fixed demo date.
 * - Missing start times stay missing: durations are then reported as "not recorded".
 * - Owner strings become actors; pending stages lose the placeholder owner (the lane names the role).
 */

const IST = '+05:30';
const on = (day: string) => (hm: string) => `${day}T${hm}:00${IST}`;
const d24 = on('2026-11-24');
const d23 = on('2026-11-23');

const person = (name: string, role?: string): Actor => (role ? { name, role } : { name });
const bot = (name: string): Actor => ({ name, automated: true });

const SUNIL = person('Sunil Verma', 'Field Officer');
const AMITABH = person('Amitabh Roy', 'Branch Manager');
const POOJA = person('Pooja Deshmukh', 'Credit Manager');
const FO = person('Field Officer');
const BM = person('Branch Manager');
const CM = person('Credit Manager');

type Ev = Omit<ExecutionEvent, 'sequence' | 'id'>;

/** Assigns ids and explicit sequence numbers in the given order. */
function events(prefix: string, list: Ev[]): ExecutionEvent[] {
  return list.map((e, i) => ({ id: `${prefix}-e${String(i + 1).padStart(2, '0')}`, sequence: (i + 1) * 10, ...e }));
}

const done = (stageId: string, title: string, timestamp: string | undefined, actor: Actor, systemId: string, extra: Partial<Ev> = {}): Ev => ({
  kind: 'completed',
  stageId,
  status: 'COMPLETED',
  title,
  ...(timestamp ? { timestamp } : {}),
  actor,
  systemId,
  ...extra,
});

const UW_ACTIVITIES_DONE = ['uw_credit_score', 'uw_bureau_report', 'uw_foir_analysis', 'uw_financial_check', 'uw_sanction_decision', 'uw_sanction_letter'].map(
  (activityId) => ({ stageId: 'credit_underwriting', activityId, status: 'COMPLETED', owner: CM }),
);

/** 1. Active processing at underwriting (Financial Check in progress). */
export const scenarioActiveUnderwriting: JourneyData = {
  schemaVersion: '2.0',
  definition,
  context: {
    reference: 'LN-2026-000123',
    title: 'Rajesh Sharma & Sons Enterprises',
    product: 'MSME Secured Loan',
    amount: { value: 1250000, currency: 'INR' },
    unit: 'Pune Central Hub (MH-04)',
    reportedProgress: 72,
  },
  execution: {
    instanceId: 'LN-2026-000123',
    status: 'IN_PROGRESS',
    startedAt: d24('09:15'),
    updatedAt: d24('17:05'),
    current: { stageId: 'credit_underwriting', activityId: 'uw_financial_check', waitingReason: 'Financial assessment completion' },
    stageStates: [
      { stageId: 'lead_creation', status: 'COMPLETED', startedAt: d24('09:15'), completedAt: d24('09:32'), owner: SUNIL, notes: 'Borrower KYC docs pre-scanned on field device' },
      { stageId: 'qde', status: 'COMPLETED', startedAt: d24('09:32'), completedAt: d24('10:05'), owner: SUNIL, notes: 'PAN verified instantly with NSDL API' },
      { stageId: 'dde', status: 'COMPLETED', startedAt: d24('10:06'), completedAt: d24('10:47'), owner: AMITABH, notes: '3-year balance sheets uploaded & indexed' },
      { stageId: 'cgt', status: 'COMPLETED', startedAt: d24('10:50'), completedAt: d24('11:30'), owner: SUNIL, notes: 'Group training video completed by applicant' },
      { stageId: 'house_visit', status: 'COMPLETED', startedAt: d24('12:30'), completedAt: d24('14:15'), owner: SUNIL, notes: 'Residence verified. Geo-coordinates tagged: 18.5204° N, 73.8567° E' },
      { stageId: 'credit_underwriting', status: 'IN_PROGRESS', startedAt: d24('16:42'), owner: POOJA, waitingReason: 'Financial assessment completion' },
      { stageId: 'grt', status: 'PENDING', waitingReason: 'Awaiting Credit Underwriting sanction' },
    ],
    activityStates: [
      { stageId: 'credit_underwriting', activityId: 'uw_credit_score', status: 'COMPLETED', startedAt: d24('16:42'), completedAt: d24('16:45'), owner: CM, notes: 'Internal score: 785 / 900 (Low Risk)' },
      { stageId: 'credit_underwriting', activityId: 'uw_bureau_report', status: 'COMPLETED', startedAt: d24('16:45'), completedAt: d24('16:51'), owner: CM, notes: 'CIBIL: 762. Zero overdue in past 24 months' },
      { stageId: 'credit_underwriting', activityId: 'uw_foir_analysis', status: 'COMPLETED', startedAt: d24('16:52'), completedAt: d24('17:02'), owner: CM, notes: 'Calculated FOIR: 42.4% (Threshold < 60%)' },
      { stageId: 'credit_underwriting', activityId: 'uw_financial_check', status: 'IN_PROGRESS', startedAt: d24('17:05'), owner: CM, waitingReason: 'Financial assessment completion', notes: 'Validating GST returns vs bank account deposits' },
      { stageId: 'credit_underwriting', activityId: 'uw_sanction_decision', status: 'PENDING', owner: CM, waitingReason: 'Pending financial audit signoff' },
      { stageId: 'credit_underwriting', activityId: 'uw_sanction_letter', status: 'PENDING', owner: CM, waitingReason: 'Pending sanction approval' },
    ],
    events: events('123', [
      done('lead_creation', 'Lead Created', d24('09:32'), SUNIL, 'mobile_app', { description: 'New loan inquiry logged with preliminary borrower profile' }),
      done('qde', 'QDE Completed', d24('10:05'), SUNIL, 'mobile_app', { description: 'Primary demographic & KYC credentials validated' }),
      done('dde', 'DDE Completed', d24('10:47'), AMITABH, 'los_web', { description: 'Detailed business financials & collateral parameters indexed' }),
      done('cgt', 'CGT Completed', d24('11:30'), SUNIL, 'mobile_app', { description: 'Borrower attended group training and liability workshop' }),
      done('house_visit', 'House Visit Completed', d24('14:15'), SUNIL, 'mobile_app', { description: 'On-site residence audit conducted and geo-tagged' }),
      { kind: 'progressed', stageId: 'credit_underwriting', status: 'IN_PROGRESS', title: 'Sent to Underwriting', timestamp: d24('16:42'), actor: bot('System Automated Router'), systemId: 'los_workflow', description: 'Package routed to Credit Manager queue' },
      { kind: 'completed', stageId: 'credit_underwriting', activityId: 'uw_credit_score', status: 'COMPLETED', title: 'Internal Credit Score Check completed', timestamp: d24('16:45'), actor: CM, systemId: 'los_workflow' },
      { kind: 'completed', stageId: 'credit_underwriting', activityId: 'uw_bureau_report', status: 'COMPLETED', title: 'Credit Bureau Report completed', timestamp: d24('16:51'), actor: CM, systemId: 'los_workflow' },
      { kind: 'completed', stageId: 'credit_underwriting', activityId: 'uw_foir_analysis', status: 'COMPLETED', title: 'FOIR Analysis completed', timestamp: d24('17:02'), actor: CM, systemId: 'los_workflow' },
      { kind: 'started', stageId: 'credit_underwriting', activityId: 'uw_financial_check', status: 'IN_PROGRESS', title: 'Financial Check Started', timestamp: d24('17:05'), actor: POOJA, systemId: 'los_workflow', description: 'Analyst assessing last 6-month bank statement anomalies' },
    ]),
  },
};

/** 2. Sent back: two clarification cycles at underwriting, returned to the Field Officer. */
export const scenarioSentBack: JourneyData = {
  schemaVersion: '2.0',
  definition,
  context: {
    reference: 'LN-2026-000124',
    title: 'Kaveri Agro Tech & Dairy Cooperative',
    product: 'Agri-Machinery Term Loan',
    amount: { value: 850000, currency: 'INR' },
    unit: 'Nashik Rural Hub (MH-12)',
    reportedProgress: 58,
  },
  execution: {
    instanceId: 'LN-2026-000124',
    status: 'SENT_BACK',
    startedAt: d24('08:45'),
    updatedAt: d24('15:40'),
    current: {
      stageId: 'credit_underwriting',
      activityId: 'uw_foir_analysis',
      waitingReason: 'Borrower land revenue record & 6-month bank statement re-upload',
      previousStepLabel: 'Credit Bureau Report',
      nextStepLabel: 'Response / Resubmission & Underwriting Re-assessment',
    },
    stageStates: [
      { stageId: 'lead_creation', status: 'COMPLETED', startedAt: d24('08:45'), completedAt: d24('09:10'), owner: FO },
      { stageId: 'qde', status: 'COMPLETED', startedAt: d24('09:12'), completedAt: d24('09:40'), owner: FO },
      { stageId: 'dde', status: 'COMPLETED', startedAt: d24('09:45'), completedAt: d24('10:30'), owner: BM },
      { stageId: 'cgt', status: 'COMPLETED', startedAt: d24('10:40'), completedAt: d24('11:20'), owner: FO },
      { stageId: 'house_visit', status: 'COMPLETED', startedAt: d24('11:45'), completedAt: d24('13:00'), owner: FO },
      {
        stageId: 'credit_underwriting',
        status: 'SENT_BACK',
        startedAt: d24('13:30'),
        owner: CM,
        waitingReason: 'Clarification Required: Verification of revised income proof',
        previousStepLabel: 'Clarification Requested',
        nextStepLabel: 'Response / Resubmission',
      },
    ],
    activityStates: [
      { stageId: 'credit_underwriting', activityId: 'uw_credit_score', status: 'COMPLETED', startedAt: d24('13:30'), completedAt: d24('13:35'), owner: CM },
      { stageId: 'credit_underwriting', activityId: 'uw_bureau_report', status: 'COMPLETED', startedAt: d24('13:36'), completedAt: d24('13:42'), owner: CM },
      {
        stageId: 'credit_underwriting',
        activityId: 'uw_foir_analysis',
        status: 'SENT_BACK',
        startedAt: d24('13:45'),
        owner: CM,
        waitingReason: 'Awaiting revised cashflow recomputation post-clarification',
        previousStepLabel: 'Clarification Requested (Attempt 1)',
        nextStepLabel: 'Response Resubmitted (Attempt 2)',
      },
      { stageId: 'credit_underwriting', activityId: 'uw_financial_check', status: 'PENDING', owner: CM },
      { stageId: 'credit_underwriting', activityId: 'uw_sanction_decision', status: 'PENDING', owner: CM },
      { stageId: 'credit_underwriting', activityId: 'uw_sanction_letter', status: 'PENDING', owner: CM },
    ],
    reworkCycles: [
      {
        id: 'rc-124-1',
        stageId: 'credit_underwriting',
        activityId: 'uw_foir_analysis',
        attempt: 1,
        status: 'resubmitted',
        reason: 'Mismatch between stated turnover (₹42L) and submitted Q3 bank statement deposits. Missing official 7/12 land revenue extract.',
        requestedAt: d24('14:20'),
        requestedBy: POOJA,
        returnTo: { laneId: 'field_officer' },
        resubmittedAt: d24('15:15'),
        resubmittedBy: SUNIL,
        resubmissionNote: 'Field officer visited applicant, acquired updated certified bank passbook and uploaded digital 7/12 revenue extract.',
      },
      {
        id: 'rc-124-2',
        stageId: 'credit_underwriting',
        activityId: 'uw_foir_analysis',
        attempt: 2,
        status: 'requested',
        reason: 'Clarification Required: Verification of revised income proof. Resubmitted financial proof currently being recalculated under FOIR parameters.',
        requestedAt: d24('15:40'),
        requestedBy: POOJA,
        returnTo: { laneId: 'field_officer' },
      },
    ],
    events: events('124', [
      done('lead_creation', 'Lead Created', d24('09:10'), FO, 'mobile_app'),
      done('qde', 'QDE Completed', d24('09:40'), FO, 'mobile_app'),
      done('dde', 'DDE Completed', d24('10:30'), BM, 'los_web'),
      done('cgt', 'CGT Completed', d24('11:20'), FO, 'mobile_app'),
      done('house_visit', 'House Visit Completed', d24('13:00'), FO, 'mobile_app'),
      { kind: 'completed', stageId: 'credit_underwriting', activityId: 'uw_credit_score', status: 'COMPLETED', title: 'Internal Credit Score Check completed', timestamp: d24('13:35'), actor: CM, systemId: 'los_workflow' },
      { kind: 'completed', stageId: 'credit_underwriting', activityId: 'uw_bureau_report', status: 'COMPLETED', title: 'Credit Bureau Report completed', timestamp: d24('13:42'), actor: CM, systemId: 'los_workflow' },
      { kind: 'started', stageId: 'credit_underwriting', activityId: 'uw_foir_analysis', status: 'IN_PROGRESS', title: 'FOIR Analysis started', timestamp: d24('13:45'), actor: CM, systemId: 'los_workflow' },
      {
        kind: 'sent_back',
        stageId: 'credit_underwriting',
        status: 'SENT_BACK',
        title: 'Clarification Requested (Attempt 1)',
        timestamp: d24('14:20'),
        actor: POOJA,
        systemId: 'los_workflow',
        description: 'Sent back to Field Officer: Turnover discrepancy vs deposits',
        attempt: 1,
        reworkCycleId: 'rc-124-1',
      },
      {
        kind: 'resubmitted',
        stageId: 'credit_underwriting',
        status: 'IN_PROGRESS',
        title: 'Information Resubmitted (Attempt 2)',
        timestamp: d24('15:15'),
        actor: SUNIL,
        systemId: 'mobile_app',
        description: 'Resubmitted with verified agricultural mandi receipts',
        attempt: 2,
        reworkCycleId: 'rc-124-1',
      },
      {
        kind: 'sent_back',
        stageId: 'credit_underwriting',
        status: 'SENT_BACK',
        title: 'Re-assessment: clarification re-raised',
        timestamp: d24('15:40'),
        actor: POOJA,
        systemId: 'los_workflow',
        description: 'Underwriter assessing resubmitted proofs under rework loop',
        attempt: 2,
        reworkCycleId: 'rc-124-2',
      },
    ]),
  },
};

/** 3. Sanctioned and progressing at Allocation (original data marked it COMPLETED; normalised). */
export const scenarioSanctionedAtAllocation: JourneyData = {
  schemaVersion: '2.0',
  definition,
  context: {
    reference: 'LN-2026-000125',
    title: 'Priyanka Garments & Textile Traders',
    product: 'Micro-Enterprise Expansion Loan',
    amount: { value: 500000, currency: 'INR' },
    unit: 'Ahmedabad East (GJ-01)',
    reportedProgress: 82,
  },
  execution: {
    instanceId: 'LN-2026-000125',
    status: 'IN_PROGRESS',
    updatedAt: d24('16:15'),
    current: { stageId: 'allocation', waitingReason: 'Branch allocation sign-off and payload staging to Core LMS' },
    stageStates: [
      { stageId: 'lead_creation', status: 'COMPLETED', completedAt: d24('09:00'), owner: FO },
      { stageId: 'qde', status: 'COMPLETED', completedAt: d24('09:30'), owner: FO },
      { stageId: 'dde', status: 'COMPLETED', completedAt: d24('10:15'), owner: BM },
      { stageId: 'cgt', status: 'COMPLETED', completedAt: d24('11:00'), owner: FO },
      { stageId: 'house_visit', status: 'COMPLETED', completedAt: d24('12:30'), owner: FO },
      { stageId: 'credit_underwriting', status: 'COMPLETED', completedAt: d24('14:45'), owner: CM, notes: 'Sanction approved for full requested amount ₹5,00,000 @ 13.5% p.a.' },
      { stageId: 'grt', status: 'COMPLETED', completedAt: d24('15:50'), owner: BM, notes: 'GRT cleared with 100% borrower group affirmative rating' },
      { stageId: 'allocation', status: 'IN_PROGRESS', startedAt: d24('16:00'), owner: BM, waitingReason: 'Allocating branch liquidity pool limits' },
    ],
    activityStates: UW_ACTIVITIES_DONE,
    events: events('125', [
      done('lead_creation', 'Lead Registered', d24('09:00'), FO, 'mobile_app'),
      done('qde', 'QDE completed', d24('09:30'), FO, 'mobile_app'),
      done('dde', 'DDE Certified', d24('10:15'), BM, 'los_web'),
      done('cgt', 'CGT completed', d24('11:00'), FO, 'mobile_app'),
      done('house_visit', 'Residence Verification Done', d24('12:30'), FO, 'mobile_app'),
      done('credit_underwriting', 'Sanction Letter Issued', d24('14:45'), CM, 'los_workflow'),
      done('grt', 'GRT Interview Cleared', d24('15:50'), BM, 'los_web'),
      { kind: 'started', stageId: 'allocation', status: 'IN_PROGRESS', title: 'Allocation Staging Started', timestamp: d24('16:00'), actor: BM, systemId: 'los_workflow' },
    ]),
  },
};

/** 4. Rejected at underwriting (FOIR breach and bureau write-offs). Shows a custom status. */
export const scenarioRejected: JourneyData = {
  schemaVersion: '2.0',
  definition: {
    ...definition,
    statuses: [{ id: 'FLAGGED', label: 'Flagged', tone: 'warning', description: 'Completed with adverse findings', terminal: true }],
  },
  context: {
    reference: 'LN-2026-000126',
    title: 'Apex Logistics & Fleet Services',
    product: 'Retail Working Capital Loan',
    amount: { value: 1500000, currency: 'INR' },
    unit: 'Indore Central (MP-02)',
    reportedProgress: 60,
  },
  execution: {
    instanceId: 'LN-2026-000126',
    status: 'REJECTED',
    updatedAt: d23('18:20'),
    current: {
      stageId: 'credit_underwriting',
      activityId: 'uw_sanction_decision',
      previousStepLabel: 'FOIR Analysis (Failed Threshold)',
      nextStepLabel: 'Journey Terminated (Adverse Credit Bureau Action)',
    },
    rejection: {
      stageId: 'credit_underwriting',
      activityId: 'uw_sanction_decision',
      reason: 'FOIR calculated at 78.6% (Strict maximum limit 60%). Detected 2 recent 90+ DPD write-offs in Commercial Vehicle segment.',
      at: d23('18:20'),
      by: person('Credit Committee'),
    },
    stageStates: [
      { stageId: 'lead_creation', status: 'COMPLETED', completedAt: d23('10:00'), owner: FO },
      { stageId: 'qde', status: 'COMPLETED', completedAt: d23('10:45'), owner: FO },
      { stageId: 'dde', status: 'COMPLETED', completedAt: d23('11:50'), owner: BM },
      { stageId: 'cgt', status: 'COMPLETED', completedAt: d23('12:30'), owner: FO },
      { stageId: 'house_visit', status: 'COMPLETED', completedAt: d23('14:00'), owner: FO },
      {
        stageId: 'credit_underwriting',
        status: 'REJECTED',
        startedAt: d23('15:10'),
        completedAt: d23('18:20'),
        owner: CM,
        rejectionReason: 'FOIR calculated at 78.6% (Strict maximum limit 60%). Detected 2 recent 90+ DPD write-offs in Commercial Vehicle segment.',
        notes: 'Terminated - Adverse Bureau Profile',
      },
    ],
    activityStates: [
      { stageId: 'credit_underwriting', activityId: 'uw_credit_score', status: 'COMPLETED', owner: CM, notes: 'Internal score: 540 / 900 (High Risk)' },
      { stageId: 'credit_underwriting', activityId: 'uw_bureau_report', status: 'COMPLETED', owner: CM, notes: 'CIBIL: 590. Write-off detected in Dec 2025' },
      { stageId: 'credit_underwriting', activityId: 'uw_foir_analysis', status: 'REJECTED', owner: CM, notes: 'FOIR calculated at 78.6% — breaches policy limit' },
      { stageId: 'credit_underwriting', activityId: 'uw_financial_check', status: 'PENDING', owner: CM },
      { stageId: 'credit_underwriting', activityId: 'uw_sanction_decision', status: 'REJECTED', owner: CM, notes: 'Formal rejection registered by Credit Underwriter' },
      { stageId: 'credit_underwriting', activityId: 'uw_sanction_letter', status: 'PENDING', owner: CM },
    ],
    events: events('126', [
      done('lead_creation', 'Lead Created', d23('10:00'), FO, 'mobile_app'),
      done('qde', 'QDE completed', d23('10:45'), FO, 'mobile_app'),
      done('dde', 'DDE Completed', d23('11:50'), BM, 'los_web'),
      done('cgt', 'CGT completed', d23('12:30'), FO, 'mobile_app'),
      done('house_visit', 'House Visit Completed', d23('14:00'), FO, 'mobile_app'),
      { kind: 'completed', stageId: 'credit_underwriting', activityId: 'uw_credit_score', status: 'COMPLETED', title: 'Internal Credit Score Check completed', actor: CM, systemId: 'los_workflow' },
      { kind: 'completed', stageId: 'credit_underwriting', activityId: 'uw_bureau_report', status: 'FLAGGED', title: 'Bureau Report Flagged Defaults', timestamp: d23('16:15'), actor: CM, systemId: 'los_workflow', description: 'CIBIL: 590. Write-off detected in Dec 2025' },
      { kind: 'completed', stageId: 'credit_underwriting', activityId: 'uw_foir_analysis', status: 'REJECTED', title: 'FOIR Analysis failed threshold', actor: CM, systemId: 'los_workflow', description: 'FOIR calculated at 78.6% — breaches policy limit' },
      {
        kind: 'rejected',
        stageId: 'credit_underwriting',
        status: 'REJECTED',
        title: 'Application Rejected',
        timestamp: d23('18:20'),
        actor: person('Credit Committee'),
        systemId: 'los_workflow',
        description: 'Journey terminated due to high risk index & overdue credit defaults',
      },
    ]),
  },
};

const COMPLETED_UP_TO = (day: (hm: string) => string, times: Array<[string, string, Actor]>) =>
  times.map(([stageId, hm, owner]) => ({ stageId, status: 'COMPLETED', completedAt: day(hm), owner }));

/** 5. Active at a later point: E-Sign awaiting borrower OTP. */
export const scenarioAwaitingESign: JourneyData = {
  schemaVersion: '2.0',
  definition,
  context: {
    reference: 'LN-2026-000127',
    title: 'Vardhman Green Tech Solutions',
    product: 'Solar Rooftop Commercial Loan',
    amount: { value: 2000000, currency: 'INR' },
    unit: 'Jaipur Industrial (RJ-03)',
    reportedProgress: 91,
  },
  execution: {
    instanceId: 'LN-2026-000127',
    status: 'IN_PROGRESS',
    updatedAt: d24('16:50'),
    current: {
      stageId: 'esign',
      waitingReason: 'Borrower & Co-applicant Aadhaar OTP verification on digital contract',
      previousStepLabel: 'LMS Submission & Loan Account Creation',
      nextStepLabel: 'Penny-Drop Bank Verification & Final Disbursement',
    },
    stageStates: [
      ...COMPLETED_UP_TO(d24, [
        ['lead_creation', '09:00', FO],
        ['qde', '09:40', FO],
        ['dde', '10:30', BM],
        ['cgt', '11:15', FO],
        ['house_visit', '12:45', FO],
        ['credit_underwriting', '14:20', CM],
        ['grt', '15:10', BM],
        ['allocation', '15:45', BM],
      ]),
      { stageId: 'lms_submission', status: 'COMPLETED', completedAt: d24('16:15'), notes: 'Loan account LAN-8891002 generated in Core LMS' },
      {
        stageId: 'esign',
        status: 'IN_PROGRESS',
        startedAt: d24('16:20'),
        waitingReason: 'SMS invitation dispatched with Aadhaar eSign link to primary promoter mobile (+91 9823***410)',
      },
    ],
    activityStates: UW_ACTIVITIES_DONE,
    events: events('127', [
      done('lead_creation', 'Lead Registered', d24('09:00'), FO, 'mobile_app'),
      done('qde', 'QDE completed', d24('09:40'), FO, 'mobile_app'),
      done('dde', 'DDE completed', d24('10:30'), BM, 'los_web'),
      done('cgt', 'CGT completed', d24('11:15'), FO, 'mobile_app'),
      done('house_visit', 'House Visit completed', d24('12:45'), FO, 'mobile_app'),
      done('credit_underwriting', 'Credit Sanction Granted', d24('14:20'), CM, 'los_workflow'),
      done('grt', 'GRT completed', d24('15:10'), BM, 'los_web'),
      done('allocation', 'Funds Allocated', d24('15:45'), BM, 'los_workflow'),
      done('lms_submission', 'Loan Account Booked in LMS', d24('16:15'), bot('LMS Sync Agent'), 'lms'),
      { kind: 'started', stageId: 'esign', status: 'IN_PROGRESS', title: 'E-Sign Contract Dispatched', timestamp: d24('16:20'), actor: bot('E-Sign Gateway'), systemId: 'esign_service', description: 'Pending borrower OTP signing' },
    ]),
  },
};

/** 6. Completed: funds disbursed. */
export const scenarioDisbursed: JourneyData = {
  schemaVersion: '2.0',
  definition,
  context: {
    reference: 'LN-2026-000128',
    title: 'Gokul Dairy Livestock & Cold Chain',
    product: 'Dairy Farm Equipment Credit',
    amount: { value: 620000, currency: 'INR' },
    unit: 'Kolhapur Agri Belt (MH-09)',
    reportedProgress: 100,
  },
  execution: {
    instanceId: 'LN-2026-000128',
    status: 'COMPLETED',
    updatedAt: d24('17:30'),
    current: {
      stageId: 'disbursement',
      previousStepLabel: 'E-Sign Legal Contract Execution',
      nextStepLabel: 'Journey Completed (Active Servicing in LMS)',
    },
    stageStates: [
      ...COMPLETED_UP_TO(d24, [
        ['lead_creation', '08:30', FO],
        ['qde', '09:05', FO],
        ['dde', '10:00', BM],
        ['cgt', '10:45', FO],
        ['house_visit', '12:00', FO],
        ['credit_underwriting', '13:30', CM],
        ['grt', '14:15', BM],
        ['allocation', '14:50', BM],
      ]),
      { stageId: 'lms_submission', status: 'COMPLETED', completedAt: d24('15:20') },
      { stageId: 'esign', status: 'COMPLETED', completedAt: d24('16:10') },
      {
        stageId: 'disbursement',
        status: 'COMPLETED',
        startedAt: d24('16:15'),
        completedAt: d24('17:30'),
        notes: 'UTR: CMS789211048992. ₹6,20,000 credited to Bank of Baroda A/c ***4912',
      },
    ],
    activityStates: UW_ACTIVITIES_DONE,
    events: events('128', [
      done('lead_creation', 'Lead Registered', d24('08:30'), FO, 'mobile_app'),
      done('qde', 'QDE completed', d24('09:05'), FO, 'mobile_app'),
      done('dde', 'DDE Verification Complete', d24('10:00'), BM, 'los_web'),
      done('cgt', 'CGT completed', d24('10:45'), FO, 'mobile_app'),
      done('house_visit', 'House Visit completed', d24('12:00'), FO, 'mobile_app'),
      done('credit_underwriting', 'Credit Approved & Sanctioned', d24('13:30'), CM, 'los_workflow'),
      done('grt', 'GRT completed', d24('14:15'), BM, 'los_web'),
      done('allocation', 'Allocation completed', d24('14:50'), BM, 'los_workflow'),
      done('lms_submission', 'LMS Sync Completed', d24('15:20'), bot('System Core'), 'lms'),
      done('esign', 'E-Sign Completed', d24('16:10'), person('Borrower (OTP stamped)'), 'esign_service'),
      done('disbursement', 'Disbursement Success', d24('17:30'), bot('RTGS Gateway'), 'banking_gateway', {
        description: 'Loan funds successfully remitted with UTR reference CMS789211048992',
      }),
    ]),
  },
};
