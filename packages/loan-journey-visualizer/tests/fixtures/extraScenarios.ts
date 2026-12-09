import type { Actor, ExecutionEvent, JourneyData, ProcessDefinition, StageDefinition } from '../../src/core/contract/types';
import { loanProcessDefinition } from './loanProcess';

/*
 * Additional fixtures that exercise capabilities the original six scenarios do not:
 * conditional branches, SLA targets, stage re-entry and repeated activities, sparse
 * timestamps, an empty history, a non-loan process and a large generated journey.
 */

const at = (day: string) => (hm: string) => `${day}T${hm}:00+05:30`;
const person = (name: string, role?: string): Actor => (role ? { name, role } : { name });

type Ev = Omit<ExecutionEvent, 'sequence' | 'id'>;
const seqd = (prefix: string, list: Ev[]): ExecutionEvent[] =>
  list.map((e, i) => ({ id: `${prefix}-e${String(i + 1).padStart(3, '0')}`, sequence: i + 1, ...e }));

const UW = 'credit_underwriting';
const UW_ACTS = ['uw_credit_score', 'uw_bureau_report', 'uw_foir_analysis', 'uw_financial_check', 'uw_sanction_decision', 'uw_sanction_letter'];

// ---------------------------------------------------------------------------
// Fast-track: conditional branch (house visit waived) + SLA targets
// ---------------------------------------------------------------------------
const SLA: Record<string, { targetMinutes: number; warningMinutes?: number }> = {
  lead_creation: { targetMinutes: 30 },
  qde: { targetMinutes: 45, warningMinutes: 30 },
  dde: { targetMinutes: 60, warningMinutes: 40 },
  cgt: { targetMinutes: 60, warningMinutes: 45 },
  house_visit: { targetMinutes: 120 },
  credit_underwriting: { targetMinutes: 180, warningMinutes: 120 },
  grt: { targetMinutes: 60, warningMinutes: 45 },
  allocation: { targetMinutes: 30, warningMinutes: 20 },
  lms_submission: { targetMinutes: 30 },
  esign: { targetMinutes: 120, warningMinutes: 90 },
  disbursement: { targetMinutes: 60 },
};

export const fastTrackDefinition: ProcessDefinition = {
  ...loanProcessDefinition,
  id: 'retail-msme-lending-fast-track',
  name: 'Retail & MSME Lending — Fast-Track Variant',
  version: '2026.5',
  stages: loanProcessDefinition.stages.map((s): StageDefinition => ({ ...s, ...(SLA[s.id] ? { sla: SLA[s.id] } : {}) })),
  transitions: [
    { from: 'lead_creation', to: 'qde' },
    { from: 'qde', to: 'dde' },
    { from: 'dde', to: 'cgt' },
    { from: 'cgt', to: 'house_visit', kind: 'conditional', label: 'Ticket > ₹10L' },
    { from: 'cgt', to: UW, kind: 'conditional', label: 'Fast track ≤ ₹10L' },
    { from: 'house_visit', to: UW },
    { from: UW, to: 'grt' },
    { from: 'grt', to: 'allocation' },
    { from: 'allocation', to: 'lms_submission' },
    { from: 'lms_submission', to: 'esign' },
    { from: 'esign', to: 'disbursement' },
  ],
};

const d25 = at('2026-11-25');
const KAVYA = person('Kavya Iyer', 'Field Officer');
const ROHAN = person('Rohan Mehta', 'Credit Manager');
const NEHA = person('Neha Kulkarni', 'Branch Manager');

export const scenarioFastTrackBranch: JourneyData = {
  schemaVersion: '2.0',
  definition: fastTrackDefinition,
  context: {
    reference: 'LN-2026-000129',
    title: 'Shree Ganesh Kirana Stores',
    product: 'Fast-Track Micro Loan',
    amount: { value: 750000, currency: 'INR' },
    unit: 'Pune Central Hub (MH-04)',
  },
  execution: {
    instanceId: 'LN-2026-000129',
    status: 'IN_PROGRESS',
    startedAt: d25('09:00'),
    updatedAt: d25('16:20'),
    current: { stageId: 'grt', waitingReason: 'Borrower group interview scheduled at branch' },
    stageStates: [
      { stageId: 'lead_creation', status: 'COMPLETED', startedAt: d25('09:00'), completedAt: d25('09:20'), owner: KAVYA },
      { stageId: 'qde', status: 'COMPLETED', startedAt: d25('09:25'), completedAt: d25('10:05'), owner: KAVYA },
      { stageId: 'dde', status: 'COMPLETED', startedAt: d25('10:10'), completedAt: d25('11:30'), owner: NEHA, notes: 'Waited 35 minutes for GST portal response' },
      { stageId: 'cgt', status: 'COMPLETED', startedAt: d25('11:40'), completedAt: d25('12:10'), owner: KAVYA },
      { stageId: 'house_visit', status: 'SKIPPED', notes: 'Waived by fast-track policy (ticket ≤ ₹10L)' },
      { stageId: UW, status: 'COMPLETED', startedAt: d25('12:30'), completedAt: d25('15:45'), owner: ROHAN, notes: 'Sanctioned at 14.25% p.a.' },
      { stageId: 'grt', status: 'IN_PROGRESS', startedAt: d25('16:00'), owner: NEHA, waitingReason: 'Borrower group interview scheduled at branch' },
    ],
    activityStates: UW_ACTS.map((activityId, i) => ({
      stageId: UW,
      activityId,
      status: 'COMPLETED',
      startedAt: d25(['12:30', '12:50', '13:20', '13:55', '14:50', '15:30'][i]!),
      completedAt: d25(['12:48', '13:15', '13:50', '14:45', '15:25', '15:45'][i]!),
      owner: ROHAN,
    })),
    events: seqd('129', [
      { kind: 'completed', stageId: 'lead_creation', status: 'COMPLETED', title: 'Lead captured', timestamp: d25('09:20'), actor: KAVYA, systemId: 'mobile_app' },
      { kind: 'completed', stageId: 'qde', status: 'COMPLETED', title: 'QDE completed', timestamp: d25('10:05'), actor: KAVYA, systemId: 'mobile_app' },
      { kind: 'completed', stageId: 'dde', status: 'COMPLETED', title: 'DDE completed', timestamp: d25('11:30'), actor: NEHA, systemId: 'los_web' },
      { kind: 'completed', stageId: 'cgt', status: 'COMPLETED', title: 'CGT completed', timestamp: d25('12:10'), actor: KAVYA, systemId: 'mobile_app' },
      { kind: 'skipped', stageId: 'house_visit', status: 'SKIPPED', title: 'House visit waived (fast track)', timestamp: d25('12:12'), actor: { name: 'Policy Engine', automated: true }, systemId: 'los_workflow' },
      ...UW_ACTS.map((activityId, i): Ev => ({
        kind: 'completed',
        stageId: UW,
        activityId,
        status: 'COMPLETED',
        title: `${loanProcessDefinition.stages[5]!.activities![i]!.name} completed`,
        timestamp: d25(['12:48', '13:15', '13:50', '14:45', '15:25', '15:45'][i]!),
        actor: ROHAN,
        systemId: 'los_workflow',
      })),
      { kind: 'completed', stageId: UW, status: 'COMPLETED', title: 'Credit sanctioned', timestamp: d25('15:45'), actor: ROHAN, systemId: 'los_workflow' },
      { kind: 'started', stageId: 'grt', status: 'IN_PROGRESS', title: 'GRT scheduled', timestamp: d25('16:00'), actor: NEHA, systemId: 'los_web' },
    ]),
  },
};

// ---------------------------------------------------------------------------
// Repeated execution: GRT returns work to Underwriting; FOIR re-run (attempts derived)
// ---------------------------------------------------------------------------
const d26 = at('2026-11-26');
const ARJUN = person('Arjun Patil', 'Credit Manager');
const MEERA = person('Meera Joshi', 'Branch Manager');
const FO2 = person('Vikram Singh', 'Field Officer');

export const scenarioRepeatedExecution: JourneyData = {
  schemaVersion: '2.0',
  definition: loanProcessDefinition,
  context: {
    reference: 'LN-2026-000130',
    title: 'Malhar Textiles Pvt Ltd',
    product: 'Working Capital Renewal',
    amount: { value: 1800000, currency: 'INR' },
    unit: 'Surat Ring Road (GJ-05)',
    reportedProgress: 68,
  },
  execution: {
    instanceId: 'LN-2026-000130',
    status: 'IN_PROGRESS',
    startedAt: d26('09:00'),
    updatedAt: d26('17:10'),
    current: { stageId: 'allocation', waitingReason: 'Portfolio limit reservation awaiting regional approval' },
    stageStates: [
      { stageId: 'lead_creation', status: 'COMPLETED', startedAt: d26('09:00'), completedAt: d26('09:15'), owner: FO2 },
      { stageId: 'qde', status: 'COMPLETED', startedAt: d26('09:15'), completedAt: d26('09:45'), owner: FO2 },
      { stageId: 'dde', status: 'COMPLETED', startedAt: d26('09:50'), completedAt: d26('10:40'), owner: MEERA },
      { stageId: 'cgt', status: 'COMPLETED', startedAt: d26('10:45'), completedAt: d26('11:10'), owner: FO2 },
      { stageId: 'house_visit', status: 'COMPLETED', startedAt: d26('11:20'), completedAt: d26('12:05'), owner: FO2 },
      { stageId: UW, status: 'COMPLETED', startedAt: d26('12:15'), completedAt: d26('15:55'), owner: ARJUN, notes: 'Re-underwritten after GRT dispute; sanction amount revised to ₹16L' },
      { stageId: 'grt', status: 'COMPLETED', startedAt: d26('14:30'), completedAt: d26('16:40'), owner: MEERA },
      { stageId: 'allocation', status: 'IN_PROGRESS', startedAt: d26('16:45'), owner: MEERA, waitingReason: 'Portfolio limit reservation awaiting regional approval' },
    ],
    activityStates: UW_ACTS.map((activityId) => ({ stageId: UW, activityId, status: 'COMPLETED', owner: ARJUN })),
    reworkCycles: [
      {
        id: 'rc-130-1',
        stageId: 'grt',
        attempt: 1,
        status: 'resolved',
        reason: 'Borrower group disputed co-applicant income during GRT; FOIR must be re-run with revised income.',
        requestedAt: d26('14:55'),
        requestedBy: MEERA,
        returnTo: { stageId: UW },
        resubmittedAt: d26('15:55'),
        resubmittedBy: ARJUN,
        resubmissionNote: 'FOIR recomputed at 51.2% with revised income; sanction amount revised.',
        resolvedAt: d26('16:40'),
        resolution: 'GRT re-conducted and cleared with revised terms.',
      },
    ],
    events: seqd('130', [
      { kind: 'completed', stageId: 'lead_creation', status: 'COMPLETED', title: 'Lead registered', timestamp: d26('09:15'), actor: FO2, systemId: 'mobile_app' },
      { kind: 'completed', stageId: 'qde', status: 'COMPLETED', title: 'QDE completed', timestamp: d26('09:45'), actor: FO2, systemId: 'mobile_app' },
      { kind: 'completed', stageId: 'dde', status: 'COMPLETED', title: 'DDE completed', timestamp: d26('10:40'), actor: MEERA, systemId: 'los_web' },
      { kind: 'completed', stageId: 'cgt', status: 'COMPLETED', title: 'CGT completed', timestamp: d26('11:10'), actor: FO2, systemId: 'mobile_app' },
      { kind: 'completed', stageId: 'house_visit', status: 'COMPLETED', title: 'House visit completed', timestamp: d26('12:05'), actor: FO2, systemId: 'mobile_app' },
      ...['12:30', '12:50', '13:20', '13:45', '14:05', '14:20'].map((t, i): Ev => ({
        kind: 'completed',
        stageId: UW,
        activityId: UW_ACTS[i]!,
        status: 'COMPLETED',
        title: `${loanProcessDefinition.stages[5]!.activities![i]!.name} completed`,
        timestamp: d26(t),
        actor: ARJUN,
        systemId: 'los_workflow',
      })),
      { kind: 'completed', stageId: UW, status: 'COMPLETED', title: 'Credit sanctioned (₹18L)', timestamp: d26('14:22'), actor: ARJUN, systemId: 'los_workflow' },
      { kind: 'started', stageId: 'grt', status: 'IN_PROGRESS', title: 'GRT started', timestamp: d26('14:30'), actor: MEERA, systemId: 'los_web' },
      { kind: 'sent_back', stageId: 'grt', status: 'SENT_BACK', title: 'Returned to Underwriting', timestamp: d26('14:55'), actor: MEERA, systemId: 'los_web', description: 'Co-applicant income disputed', reworkCycleId: 'rc-130-1' },
      { kind: 'started', stageId: UW, status: 'IN_PROGRESS', title: 'Re-underwriting started', timestamp: d26('15:05'), actor: ARJUN, systemId: 'los_workflow', reworkCycleId: 'rc-130-1' },
      { kind: 'completed', stageId: UW, activityId: 'uw_foir_analysis', status: 'COMPLETED', title: 'FOIR Analysis re-run', timestamp: d26('15:30'), actor: ARJUN, systemId: 'los_workflow', description: 'FOIR 51.2% with revised income' },
      { kind: 'completed', stageId: UW, activityId: 'uw_sanction_decision', status: 'COMPLETED', title: 'Sanction decision revised', timestamp: d26('15:50'), actor: ARJUN, systemId: 'los_workflow' },
      { kind: 'completed', stageId: UW, status: 'COMPLETED', title: 'Credit re-sanctioned (₹16L)', timestamp: d26('15:55'), actor: ARJUN, systemId: 'los_workflow' },
      { kind: 'resubmitted', stageId: 'grt', status: 'IN_PROGRESS', title: 'GRT re-opened with revised terms', timestamp: d26('16:05'), actor: MEERA, systemId: 'los_web', reworkCycleId: 'rc-130-1' },
      { kind: 'completed', stageId: 'grt', status: 'COMPLETED', title: 'GRT cleared', timestamp: d26('16:40'), actor: MEERA, systemId: 'los_web' },
      { kind: 'started', stageId: 'allocation', status: 'IN_PROGRESS', title: 'Allocation started', timestamp: d26('16:45'), actor: MEERA, systemId: 'los_workflow' },
      { kind: 'note', stageId: 'allocation', status: 'IN_PROGRESS', title: 'Escalated to regional office', timestamp: d26('17:10'), actor: MEERA, systemId: 'los_workflow' },
    ]),
  },
};

// ---------------------------------------------------------------------------
// Sparse: missing timestamps, no `current` (derived), no amount
// ---------------------------------------------------------------------------
export const scenarioSparseData: JourneyData = {
  schemaVersion: '2.0',
  definition: loanProcessDefinition,
  context: { reference: 'LN-2026-000131', title: 'Imported application (partial history)', product: 'MSME Secured Loan' },
  execution: {
    instanceId: 'LN-2026-000131',
    status: 'IN_PROGRESS',
    stageStates: [
      { stageId: 'lead_creation', status: 'COMPLETED' },
      { stageId: 'qde', status: 'COMPLETED', completedAt: '2026-11-20T11:05:00+05:30' },
      { stageId: 'dde', status: 'IN_PROGRESS' },
    ],
    events: seqd('131', [
      { kind: 'completed', stageId: 'lead_creation', status: 'COMPLETED', title: 'Lead imported from legacy CRM' },
      { kind: 'completed', stageId: 'qde', status: 'COMPLETED', title: 'QDE completed', timestamp: '2026-11-20T11:05:00+05:30' },
      { kind: 'started', stageId: 'dde', status: 'IN_PROGRESS', title: 'DDE started' },
    ]),
  },
};

// ---------------------------------------------------------------------------
// Empty: a new instance with no recorded history
// ---------------------------------------------------------------------------
export const scenarioEmptyHistory: JourneyData = {
  schemaVersion: '2.0',
  definition: loanProcessDefinition,
  context: { reference: 'LN-2026-000132', title: 'New application (not started)' },
  execution: { instanceId: 'LN-2026-000132', status: 'PENDING', events: [] },
};

// ---------------------------------------------------------------------------
// Non-loan process: retail account onboarding (3 lanes, nested activities in several stages)
// ---------------------------------------------------------------------------
const d27 = at('2026-11-27');
export const onboardingDefinition: ProcessDefinition = {
  id: 'retail-account-onboarding',
  name: 'Retail Account Onboarding',
  version: '3.1',
  lanes: [
    { id: 'customer', name: 'Customer', role: 'Applicant', accent: '#38bdf8' },
    { id: 'operations', name: 'Operations', role: 'Onboarding Analyst', accent: '#a78bfa' },
    { id: 'compliance', name: 'Compliance', role: 'KYC Officer', accent: '#f472b6' },
  ],
  systems: [
    { id: 'portal', name: 'Customer Portal', icon: 'web' },
    { id: 'kyc', name: 'KYC Screening Service', icon: 'api', category: 'Compliance' },
    { id: 'cbs', name: 'Core Banking', icon: 'bank' },
  ],
  stages: [
    { id: 'apply', name: 'Application', laneId: 'customer', systemId: 'portal' },
    {
      id: 'docs',
      name: 'Document Upload',
      laneId: 'customer',
      systemId: 'portal',
      activities: [
        { id: 'id_proof', name: 'Identity proof' },
        { id: 'address_proof', name: 'Address proof' },
        { id: 'selfie', name: 'Liveness selfie' },
      ],
    },
    {
      id: 'verify',
      name: 'Document Verification',
      laneId: 'operations',
      systemId: 'kyc',
      reworkAllowed: true,
      activities: [
        { id: 'ocr', name: 'OCR extraction' },
        { id: 'match', name: 'Face match' },
      ],
    },
    {
      id: 'screening',
      name: 'Sanctions & PEP Screening',
      laneId: 'compliance',
      systemId: 'kyc',
      activities: [
        { id: 'sanctions', name: 'Sanctions list' },
        { id: 'pep', name: 'PEP check' },
        { id: 'adverse', name: 'Adverse media' },
      ],
    },
    { id: 'approval', name: 'Compliance Approval', laneId: 'compliance' },
    { id: 'account', name: 'Account Opening', laneId: 'operations', systemId: 'cbs' },
    { id: 'welcome', name: 'Welcome Kit', laneId: 'customer', systemId: 'portal' },
  ],
};

const ANALYST = person('Fatima Shaikh', 'Onboarding Analyst');
const APPLICANT = person('Applicant');
export const scenarioOnboarding: JourneyData = {
  schemaVersion: '2.0',
  definition: onboardingDefinition,
  context: { reference: 'ONB-55102', title: 'Ananya Rao', product: 'Savings Account — Premium' },
  execution: {
    instanceId: 'ONB-55102',
    status: 'IN_PROGRESS',
    updatedAt: d27('15:30'),
    stageStates: [
      { stageId: 'apply', status: 'COMPLETED', startedAt: d27('10:00'), completedAt: d27('10:12'), owner: APPLICANT },
      { stageId: 'docs', status: 'COMPLETED', startedAt: d27('10:12'), completedAt: d27('13:40'), owner: APPLICANT },
      { stageId: 'verify', status: 'COMPLETED', startedAt: d27('10:40'), completedAt: d27('14:05'), owner: ANALYST },
      { stageId: 'screening', status: 'IN_PROGRESS', startedAt: d27('14:10'), owner: person('KYC Officer'), waitingReason: 'Adverse media hit under manual review' },
    ],
    activityStates: [
      { stageId: 'docs', activityId: 'id_proof', status: 'COMPLETED', completedAt: d27('10:20') },
      { stageId: 'docs', activityId: 'address_proof', status: 'COMPLETED', completedAt: d27('13:35') },
      { stageId: 'docs', activityId: 'selfie', status: 'COMPLETED', completedAt: d27('10:24') },
      { stageId: 'verify', activityId: 'ocr', status: 'COMPLETED' },
      { stageId: 'verify', activityId: 'match', status: 'COMPLETED' },
      { stageId: 'screening', activityId: 'sanctions', status: 'COMPLETED' },
      { stageId: 'screening', activityId: 'pep', status: 'COMPLETED' },
      { stageId: 'screening', activityId: 'adverse', status: 'IN_PROGRESS' },
    ],
    events: seqd('onb', [
      { kind: 'completed', stageId: 'apply', status: 'COMPLETED', title: 'Application submitted', timestamp: d27('10:12'), actor: APPLICANT, systemId: 'portal' },
      { kind: 'completed', stageId: 'docs', activityId: 'id_proof', status: 'COMPLETED', title: 'Identity proof uploaded', timestamp: d27('10:20'), actor: APPLICANT },
      { kind: 'completed', stageId: 'docs', activityId: 'address_proof', status: 'COMPLETED', title: 'Address proof uploaded', timestamp: d27('10:22'), actor: APPLICANT },
      { kind: 'completed', stageId: 'docs', activityId: 'selfie', status: 'COMPLETED', title: 'Selfie captured', timestamp: d27('10:24'), actor: APPLICANT },
      { kind: 'completed', stageId: 'docs', status: 'COMPLETED', title: 'Documents submitted', timestamp: d27('10:25'), actor: APPLICANT },
      { kind: 'completed', stageId: 'verify', activityId: 'ocr', status: 'COMPLETED', title: 'OCR extracted', timestamp: d27('10:41'), actor: { name: 'KYC Screening Service', automated: true }, systemId: 'kyc' },
      { kind: 'sent_back', stageId: 'verify', status: 'SENT_BACK', title: 'Address proof unreadable', timestamp: d27('11:05'), actor: ANALYST, description: 'Utility bill image is cropped; address line missing.' },
      { kind: 'resubmitted', stageId: 'verify', status: 'IN_PROGRESS', title: 'New address proof uploaded', timestamp: d27('13:35'), actor: APPLICANT, systemId: 'portal' },
      { kind: 'completed', stageId: 'verify', activityId: 'match', status: 'COMPLETED', title: 'Face match passed', timestamp: d27('13:58'), actor: { name: 'KYC Screening Service', automated: true }, systemId: 'kyc' },
      { kind: 'completed', stageId: 'verify', status: 'COMPLETED', title: 'Documents verified', timestamp: d27('14:05'), actor: ANALYST },
      { kind: 'completed', stageId: 'screening', activityId: 'sanctions', status: 'COMPLETED', title: 'Sanctions: no match', timestamp: d27('14:11'), actor: { name: 'KYC Screening Service', automated: true }, systemId: 'kyc' },
      { kind: 'completed', stageId: 'screening', activityId: 'pep', status: 'COMPLETED', title: 'PEP: no match', timestamp: d27('14:11'), actor: { name: 'KYC Screening Service', automated: true }, systemId: 'kyc' },
      { kind: 'progressed', stageId: 'screening', activityId: 'adverse', status: 'IN_PROGRESS', title: 'Adverse media hit — manual review', timestamp: d27('14:12'), actor: { name: 'KYC Screening Service', automated: true }, systemId: 'kyc' },
    ]),
  },
};

// ---------------------------------------------------------------------------
// Large generated journey (performance testing)
// ---------------------------------------------------------------------------
export interface LargeJourneyOptions {
  stages?: number;
  lanes?: number;
  /** Every n-th stage gets activities. */
  activitiesEvery?: number;
  activitiesPerStage?: number;
  /** Every n-th executed stage gets a rework cycle. */
  reworkEvery?: number;
  /** Fraction of stages already executed (0–1). */
  progress?: number;
}

/** Deterministic large journey for performance tests. Same options → identical payload. */
export function createLargeJourney(options: LargeJourneyOptions = {}): JourneyData {
  const { stages: stageCount = 48, lanes: laneCount = 7, activitiesEvery = 3, activitiesPerStage = 5, reworkEvery = 9, progress = 0.8 } = options;
  const lanes = Array.from({ length: laneCount }, (_, i) => ({ id: `lane_${i + 1}`, name: `Team ${String.fromCharCode(65 + i)}`, role: `Role ${i + 1}` }));
  const stages: StageDefinition[] = Array.from({ length: stageCount }, (_, i) => ({
    id: `s${i + 1}`,
    name: `Stage ${i + 1}`,
    shortName: `S${i + 1}`,
    laneId: lanes[(i * 3 + Math.floor(i / 4)) % laneCount]!.id,
    systemId: `sys_${(i % 4) + 1}`,
    ...(i % activitiesEvery === 0
      ? { activities: Array.from({ length: activitiesPerStage }, (_, j) => ({ id: `s${i + 1}_a${j + 1}`, name: `Activity ${i + 1}.${j + 1}` })) }
      : {}),
  }));
  const definition: ProcessDefinition = {
    id: 'generated-large',
    name: `Generated journey (${stageCount} stages)`,
    version: '1.0',
    lanes,
    systems: [1, 2, 3, 4].map((n) => ({ id: `sys_${n}`, name: `System ${n}` })),
    stages,
  };
  const executed = Math.max(1, Math.floor(stageCount * progress));
  const base = Date.parse('2026-10-01T09:00:00+05:30');
  let minute = 0;
  const iso = () => new Date(base + minute * 60000).toISOString();
  const events: ExecutionEvent[] = [];
  const stageStates: NonNullable<JourneyData['execution']['stageStates']> = [];
  const activityStates: NonNullable<JourneyData['execution']['activityStates']> = [];
  const reworkCycles: NonNullable<JourneyData['execution']['reworkCycles']> = [];
  let seq = 0;
  const push = (e: Omit<ExecutionEvent, 'id' | 'sequence'>) => {
    seq++;
    events.push({ id: `g${seq}`, sequence: seq, ...e });
  };
  for (let i = 0; i < executed; i++) {
    const s = stages[i]!;
    const last = i === executed - 1;
    const startedAt = iso();
    push({ kind: 'started', stageId: s.id, status: 'IN_PROGRESS', title: `${s.name} started`, timestamp: startedAt });
    minute += 7 + ((i * 13) % 40);
    for (const a of s.activities ?? []) {
      const aStart = iso();
      minute += 3 + ((i + a.id.length) % 9);
      if (!last) {
        push({ kind: 'completed', stageId: s.id, activityId: a.id, status: 'COMPLETED', title: `${a.name} completed`, timestamp: iso() });
        activityStates.push({ stageId: s.id, activityId: a.id, status: 'COMPLETED', startedAt: aStart, completedAt: iso() });
      }
    }
    if (i > 0 && i % reworkEvery === 0 && !last) {
      const id = `grc${i}`;
      push({ kind: 'sent_back', stageId: s.id, status: 'SENT_BACK', title: `${s.name} sent back`, timestamp: iso(), reworkCycleId: id });
      const requestedAt = iso();
      minute += 25;
      push({ kind: 'resubmitted', stageId: s.id, status: 'IN_PROGRESS', title: `${s.name} resubmitted`, timestamp: iso(), reworkCycleId: id });
      reworkCycles.push({
        id,
        stageId: s.id,
        attempt: 1,
        status: 'resolved',
        reason: `Generated clarification for ${s.name}`,
        requestedAt,
        resubmittedAt: iso(),
        returnTo: { laneId: lanes[(stages.indexOf(s) + 1) % laneCount]!.id },
        resolution: 'Resolved',
      });
    }
    if (last) {
      stageStates.push({ stageId: s.id, status: 'IN_PROGRESS', startedAt, waitingReason: 'Generated wait' });
    } else {
      minute += 5;
      push({ kind: 'completed', stageId: s.id, status: 'COMPLETED', title: `${s.name} completed`, timestamp: iso() });
      stageStates.push({ stageId: s.id, status: 'COMPLETED', startedAt, completedAt: iso() });
    }
    minute += 4;
  }
  return {
    schemaVersion: '2.0',
    definition,
    context: { reference: `GEN-${stageCount}`, title: `Generated journey — ${stageCount} stages, ${laneCount} lanes` },
    execution: {
      instanceId: `gen-${stageCount}-${laneCount}`,
      status: 'IN_PROGRESS',
      stageStates,
      activityStates,
      reworkCycles,
      events,
    },
  };
}
