import type { ActivityState, Actor, ExecutionEvent, JourneyData, StageState } from '../core/contract/types';
import { lapProcessDefinition as definition } from './lapProcess';

/*
 * Three fictional LAP applications on the "LAP LOS Flow" definition: one disbursed, one in
 * progress at Loan Confirmation, and one sent back from Sanction to Approval & Tele-Verification.
 * Stages before the current one are completed, stages after it are pending. Every person,
 * branch, amount and identifier is fictional. Times are IST (+05:30).
 */

const IST_MS = 330 * 60_000;
const at = (date: string, hm: string) => `${date}T${hm}:00+05:30`;
/** ISO 8601 in IST for an epoch time. */
const iso = (ms: number) => `${new Date(ms + IST_MS).toISOString().slice(0, 19)}+05:30`;

const person = (name: string, role: string): Actor => ({ name, role });
const LMS_BOT: Actor = { name: 'BR.NET LMS', role: 'Loan Management System', automated: true };

function stageDef(stageId: string) {
  const s = definition.stages.find((x) => x.id === stageId);
  if (!s) throw new Error(`Unknown stage ${stageId}`);
  return s;
}

type Ev = Omit<ExecutionEvent, 'id' | 'sequence'>;

interface Part {
  stageStates: StageState[];
  activityStates: ActivityState[];
  events: Ev[];
}

interface Run {
  stageId: string;
  start: string;
  end: string;
  owner: Actor;
  notes?: string;
  /** Notes per activity id. */
  activityNotes?: Record<string, string>;
}

/** A finished stage: its state, every activity completed in order between start and end, and its events. */
function completed(run: Run): Part {
  const def = stageDef(run.stageId);
  const acts = def.activities ?? [];
  const t0 = Date.parse(run.start);
  const step = (Date.parse(run.end) - t0) / Math.max(acts.length, 1);
  const actor = run.owner;
  const systemId = def.systemId;
  return {
    stageStates: [{ stageId: run.stageId, status: 'COMPLETED', startedAt: run.start, completedAt: run.end, owner: actor, ...(run.notes ? { notes: run.notes } : {}) }],
    activityStates: acts.map((a, i) => ({
      stageId: run.stageId,
      activityId: a.id,
      status: 'COMPLETED',
      startedAt: iso(t0 + step * i),
      completedAt: iso(t0 + step * (i + 1)),
      owner: actor,
      ...(run.activityNotes?.[a.id] ? { notes: run.activityNotes[a.id] } : {}),
    })),
    events: [
      { kind: 'started', stageId: run.stageId, status: 'IN_PROGRESS', title: `${def.name} started`, timestamp: run.start, actor, ...(systemId ? { systemId } : {}) },
      { kind: 'completed', stageId: run.stageId, status: 'COMPLETED', title: `${def.name} completed`, timestamp: run.end, actor, ...(systemId ? { systemId } : {}), ...(run.notes ? { description: run.notes } : {}) },
    ],
  };
}

function merge(parts: Part[]): Part {
  return {
    stageStates: parts.flatMap((p) => p.stageStates),
    activityStates: parts.flatMap((p) => p.activityStates),
    events: parts.flatMap((p) => p.events),
  };
}

/** Assigns ids and sequence numbers in the given order. */
function sequence(prefix: string, list: Ev[]): ExecutionEvent[] {
  return list.map((e, i) => ({ id: `${prefix}-e${String(i + 1).padStart(2, '0')}`, sequence: (i + 1) * 10, ...e }));
}

// ---------------------------------------------------------------------------------------------
// 1. Completed: disbursed.

const PNQ = {
  so: person('Rohit Kulkarni', 'Sales Officer'),
  tvr: person('Priya Nair', 'Tele-Verification Officer'),
  cm: person('Neha Joshi', 'Credit Manager'),
  ops: person('Arjun Mehta', 'Operations Executive'),
  verifier: person('Sneha Patil', 'Disbursement Officer'),
};

const disbursedParts = merge([
  completed({ stageId: 'lead_management', start: at('2026-10-05', '10:05'), end: at('2026-10-05', '15:40'), owner: PNQ.so, notes: 'No dedupe match. CRIF score 781.', activityNotes: { dedupe: 'New customer: no match on PAN, mobile or Aadhaar', cb_check: 'CB BRE passed. CRIF HM score 781' } }),
  completed({ stageId: 'loan_application', start: at('2026-10-06', '10:30'), end: at('2026-10-07', '17:10'), owner: PNQ.so, notes: 'Applicant, co-applicant and income details captured. BRE passed.', activityNotes: { bre: 'All BRE rules passed, no deviation' } }),
  completed({ stageId: 'approval_tvr', start: at('2026-10-08', '11:00'), end: at('2026-10-09', '16:30'), owner: PNQ.tvr, notes: 'Tele-verification completed with applicant and co-applicant.' }),
  completed({ stageId: 'sanction', start: at('2026-10-12', '10:15'), end: at('2026-10-13', '18:00'), owner: PNQ.cm, notes: 'Sanctioned ₹48,00,000 for 180 months at 9.65%. CAM and BSA reviewed.', activityNotes: { foir: 'FOIR 41.8% (policy limit 55%)', decision: 'Approved within delegated authority' } }),
  completed({ stageId: 'loan_confirmation', start: at('2026-10-14', '11:00'), end: at('2026-10-15', '12:30'), owner: PNQ.ops, notes: 'Offer accepted by OTP. NACH on HDFC Bank savings account.' }),
  completed({ stageId: 'loan_booking', start: at('2026-10-15', '14:00'), end: at('2026-10-15', '14:20'), owner: LMS_BOT, notes: 'Client 70045812 created. Loan account LAP0048120 booked.' }),
  completed({ stageId: 'pre_disbursement_check', start: at('2026-10-16', '10:30'), end: at('2026-10-19', '15:00'), owner: PNQ.ops, notes: 'E-stamp, e-sign and e-NACH completed. 6 SPDCs collected.' }),
  completed({ stageId: 'pre_disbursement_verification', start: at('2026-10-20', '10:00'), end: at('2026-10-20', '17:30'), owner: PNQ.verifier, notes: 'All pre-disbursement documents verified. Disbursement request raised.' }),
  completed({ stageId: 'disbursement', start: at('2026-10-21', '11:00'), end: at('2026-10-21', '12:05'), owner: PNQ.verifier, notes: 'Funds transferred by RTGS. UTR HDFCR52026102100481.' }),
]);

export const scenarioLapDisbursed: JourneyData = {
  schemaVersion: '2.0',
  definition,
  context: {
    reference: 'LAP-2026-004812',
    title: 'Suresh & Anita Deshpande',
    product: 'Loan Against Property',
    amount: { value: 4_800_000, currency: 'INR' },
    unit: 'Pune Kothrud Branch (PNQ-014)',
    attributes: [
      { label: 'Branch', value: 'Pune Kothrud Branch' },
      { label: 'Branch code', value: 'PNQ-014' },
      { label: 'Sales officer', value: 'Rohit Kulkarni' },
      { label: 'Credit manager', value: 'Neha Joshi' },
      { label: 'Co-applicant', value: 'Anita Deshpande (spouse)' },
      { label: 'Property', value: 'Residential flat, Kothrud, Pune. Market value ₹86,00,000' },
      { label: 'Tenure', value: '180 months' },
      { label: 'Rate of interest', value: '9.65% p.a. floating' },
      { label: 'LTV', value: '55.8%' },
    ],
  },
  execution: {
    instanceId: 'LAP-2026-004812',
    status: 'COMPLETED',
    startedAt: at('2026-10-05', '10:05'),
    updatedAt: at('2026-10-21', '12:05'),
    stageStates: disbursedParts.stageStates,
    activityStates: disbursedParts.activityStates,
    events: sequence('4812', disbursedParts.events),
  },
};

// ---------------------------------------------------------------------------------------------
// 2. In progress at Loan Confirmation.

const NSK = {
  so: person('Kiran Pawar', 'Sales Officer'),
  tvr: person('Rahul Deshmukh', 'Tele-Verification Officer'),
  cm: person('Anjali Kulkarni', 'Credit Manager'),
  ops: person('Sameer Joshi', 'Operations Executive'),
};

const activeDone = merge([
  completed({ stageId: 'lead_management', start: at('2026-11-23', '11:20'), end: at('2026-11-23', '16:05'), owner: NSK.so, notes: 'Existing customer: dedupe matched savings account. CRIF score 752.' }),
  completed({ stageId: 'loan_application', start: at('2026-11-24', '10:00'), end: at('2026-11-25', '18:20'), owner: NSK.so, notes: 'Proprietor, co-applicant and guarantor captured. BRE deviation on business vintage passed with override.' }),
  completed({ stageId: 'approval_tvr', start: at('2026-11-26', '10:30'), end: at('2026-11-27', '15:45'), owner: NSK.tvr, notes: 'TVR completed for applicant, co-applicant and guarantor.' }),
  completed({ stageId: 'sanction', start: at('2026-11-30', '10:00'), end: at('2026-12-02', '17:30'), owner: NSK.cm, notes: 'Sanctioned ₹75,00,000 for 120 months at 10.25%.', activityNotes: { foir: 'FOIR 47.2% (policy limit 55%)' } }),
]);

const confirmationStart = at('2026-12-03', '11:00');

export const scenarioLapInProgress: JourneyData = {
  schemaVersion: '2.0',
  definition,
  context: {
    reference: 'LAP-2026-005377',
    title: 'Meenakshi Textiles (Prop. Kavita Rao)',
    product: 'Loan Against Property',
    amount: { value: 7_500_000, currency: 'INR' },
    unit: 'Nashik College Road Branch (NSK-007)',
    attributes: [
      { label: 'Branch', value: 'Nashik College Road Branch' },
      { label: 'Branch code', value: 'NSK-007' },
      { label: 'Sales officer', value: 'Kiran Pawar' },
      { label: 'Credit manager', value: 'Anjali Kulkarni' },
      { label: 'Co-applicant', value: 'Prakash Rao' },
      { label: 'Guarantor', value: 'Sunita Rao' },
      { label: 'Property', value: 'Commercial shop, College Road, Nashik. Market value ₹1,30,00,000' },
      { label: 'Tenure', value: '120 months' },
      { label: 'Rate of interest', value: '10.25% p.a. floating' },
    ],
  },
  execution: {
    instanceId: 'LAP-2026-005377',
    status: 'IN_PROGRESS',
    startedAt: at('2026-11-23', '11:20'),
    updatedAt: at('2026-12-04', '10:30'),
    current: {
      stageId: 'loan_confirmation',
      activityId: 'repayment_mode',
      waitingReason: 'Cancelled cheque for the NACH bank account',
    },
    stageStates: [
      ...activeDone.stageStates,
      { stageId: 'loan_confirmation', status: 'IN_PROGRESS', startedAt: confirmationStart, owner: NSK.ops, waitingReason: 'Cancelled cheque for the NACH bank account' },
    ],
    activityStates: [
      ...activeDone.activityStates,
      { stageId: 'loan_confirmation', activityId: 'offer_confirmation', status: 'COMPLETED', startedAt: confirmationStart, completedAt: at('2026-12-03', '11:40'), owner: NSK.ops, notes: 'Borrower accepted the sanctioned offer' },
      { stageId: 'loan_confirmation', activityId: 'otp', status: 'COMPLETED', startedAt: at('2026-12-03', '11:40'), completedAt: at('2026-12-03', '11:44'), owner: NSK.ops },
      { stageId: 'loan_confirmation', activityId: 'repayment_mode', status: 'IN_PROGRESS', startedAt: at('2026-12-03', '11:50'), owner: NSK.ops, waitingReason: 'Cancelled cheque for the NACH bank account', notes: 'NACH selected on Bank of Maharashtra current account' },
    ],
    events: sequence('5377', [
      ...activeDone.events,
      { kind: 'started', stageId: 'loan_confirmation', status: 'IN_PROGRESS', title: 'Loan Confirmation started', timestamp: confirmationStart, actor: NSK.ops, systemId: 'los_web_app' },
      { kind: 'completed', stageId: 'loan_confirmation', activityId: 'offer_confirmation', status: 'COMPLETED', title: 'Loan offer confirmed', timestamp: at('2026-12-03', '11:40'), actor: NSK.ops, systemId: 'los_web_app' },
      { kind: 'completed', stageId: 'loan_confirmation', activityId: 'otp', status: 'COMPLETED', title: 'OTP confirmed by borrower', timestamp: at('2026-12-03', '11:44'), actor: { name: 'Kavita Rao', role: 'Applicant' }, systemId: 'los_web_app' },
      { kind: 'started', stageId: 'loan_confirmation', activityId: 'repayment_mode', status: 'IN_PROGRESS', title: 'Repayment mode selection started', timestamp: at('2026-12-03', '11:50'), actor: NSK.ops, systemId: 'los_web_app' },
      { kind: 'note', stageId: 'loan_confirmation', activityId: 'repayment_mode', status: 'IN_PROGRESS', title: 'Cancelled cheque requested from borrower', timestamp: at('2026-12-04', '10:30'), actor: NSK.ops, systemId: 'los_web_app', description: 'Uploaded cheque image was unreadable' },
    ]),
  },
};

// ---------------------------------------------------------------------------------------------
// 3. Sent back from Sanction to Approval & Tele-Verification.

const MUM = {
  so: person('Faisal Qureshi', 'Sales Officer'),
  tvr: person('Divya Menon', 'Tele-Verification Officer'),
  cm: person('Vikas Iyer', 'Credit Manager'),
};

const sentBackDone = merge([
  completed({ stageId: 'lead_management', start: at('2026-11-27', '10:40'), end: at('2026-11-27', '14:15'), owner: MUM.so, notes: 'No dedupe match. CRIF score 734.' }),
  completed({ stageId: 'loan_application', start: at('2026-11-28', '11:00'), end: at('2026-11-30', '16:50'), owner: MUM.so, notes: 'Applicant and co-applicant captured. Rental income declared for co-applicant.' }),
  completed({ stageId: 'approval_tvr', start: at('2026-12-01', '10:15'), end: at('2026-12-02', '13:30'), owner: MUM.tvr, notes: 'TVR completed with applicant. Co-applicant not reachable; marked for callback.' }),
]);

const sanctionStart = at('2026-12-03', '10:00');
const sentBackAt = at('2026-12-04', '12:20');
const reworkStart = at('2026-12-04', '12:45');
const reworkReason = 'Co-applicant rental income is not verified in TVR and the rent agreement is missing.';

export const scenarioLapSentBack: JourneyData = {
  schemaVersion: '2.0',
  definition,
  context: {
    reference: 'LAP-2026-005402',
    title: 'Imran Shaikh',
    product: 'Loan Against Property',
    amount: { value: 3_200_000, currency: 'INR' },
    unit: 'Mumbai Andheri East Branch (MUM-021)',
    attributes: [
      { label: 'Branch', value: 'Mumbai Andheri East Branch' },
      { label: 'Branch code', value: 'MUM-021' },
      { label: 'Sales officer', value: 'Faisal Qureshi' },
      { label: 'Credit manager', value: 'Vikas Iyer' },
      { label: 'Co-applicant', value: 'Nasreen Shaikh' },
      { label: 'Property', value: 'Residential flat, Andheri East, Mumbai. Market value ₹74,00,000' },
      { label: 'Tenure', value: '144 months' },
    ],
  },
  execution: {
    instanceId: 'LAP-2026-005402',
    status: 'SENT_BACK',
    startedAt: at('2026-11-27', '10:40'),
    updatedAt: at('2026-12-04', '15:10'),
    current: {
      stageId: 'approval_tvr',
      activityId: 'financial_check',
      waitingReason: 'Re-verify co-applicant rental income and upload the rent agreement',
      nextStepLabel: 'Sanction (re-assessment)',
    },
    stageStates: [
      ...sentBackDone.stageStates.filter((s) => s.stageId !== 'approval_tvr'),
      {
        stageId: 'approval_tvr',
        status: 'IN_PROGRESS',
        startedAt: reworkStart,
        owner: MUM.tvr,
        waitingReason: 'Re-verify co-applicant rental income and upload the rent agreement',
        notes: 'Second attempt after Sanction sent the application back.',
      },
      { stageId: 'sanction', status: 'SENT_BACK', startedAt: sanctionStart, owner: MUM.cm, waitingReason: 'Awaiting re-verification from Approval & Tele-Verification', notes: reworkReason },
    ],
    activityStates: [
      ...sentBackDone.activityStates.filter((a) => !(a.stageId === 'approval_tvr' && a.activityId === 'financial_check')),
      { stageId: 'approval_tvr', activityId: 'financial_check', status: 'IN_PROGRESS', startedAt: reworkStart, owner: MUM.tvr, waitingReason: 'Rent agreement and 6 months of rent credits in bank statement' },
      { stageId: 'sanction', activityId: 'credit_score', status: 'COMPLETED', startedAt: sanctionStart, completedAt: at('2026-12-03', '11:30'), owner: MUM.cm, notes: 'Internal score 702 / 900' },
      { stageId: 'sanction', activityId: 'bureau_report', status: 'COMPLETED', startedAt: at('2026-12-03', '11:30'), completedAt: at('2026-12-03', '15:00'), owner: MUM.cm, notes: 'CRIF 734. One 30+ DPD in 2024, regularised.' },
      { stageId: 'sanction', activityId: 'foir', status: 'SENT_BACK', startedAt: at('2026-12-04', '10:00'), owner: MUM.cm, notes: 'FOIR is 63% without the rental income (policy limit 55%)' },
    ],
    reworkCycles: [
      {
        id: 'rw-5402-1',
        stageId: 'sanction',
        activityId: 'foir',
        attempt: 1,
        status: 'requested',
        reason: reworkReason,
        requestedAt: sentBackAt,
        requestedBy: MUM.cm,
        returnTo: { stageId: 'approval_tvr' },
      },
    ],
    events: sequence('5402', [
      ...sentBackDone.events,
      { kind: 'started', stageId: 'sanction', status: 'IN_PROGRESS', title: 'Sanction started', timestamp: sanctionStart, actor: MUM.cm, systemId: 'los_web_app' },
      { kind: 'completed', stageId: 'sanction', activityId: 'credit_score', status: 'COMPLETED', title: 'Internal credit score checked', timestamp: at('2026-12-03', '11:30'), actor: MUM.cm, systemId: 'los_web_app' },
      { kind: 'completed', stageId: 'sanction', activityId: 'bureau_report', status: 'COMPLETED', title: 'Credit bureau report checked', timestamp: at('2026-12-03', '15:00'), actor: MUM.cm, systemId: 'los_web_app' },
      { kind: 'started', stageId: 'sanction', activityId: 'foir', status: 'IN_PROGRESS', title: 'FOIR analysis started', timestamp: at('2026-12-04', '10:00'), actor: MUM.cm, systemId: 'los_web_app' },
      { kind: 'sent_back', stageId: 'sanction', activityId: 'foir', status: 'SENT_BACK', title: 'Sent back to Approval & Tele-Verification', timestamp: sentBackAt, actor: MUM.cm, systemId: 'los_web_app', description: reworkReason, reworkCycleId: 'rw-5402-1' },
      { kind: 'started', stageId: 'approval_tvr', activityId: 'financial_check', status: 'IN_PROGRESS', title: 'Re-verification started', timestamp: reworkStart, actor: MUM.tvr, systemId: 'los_web_app', reworkCycleId: 'rw-5402-1' },
    ]),
  },
};
