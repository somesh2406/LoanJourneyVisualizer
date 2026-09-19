import { 
  ProcessDefinition, 
  LoanApplication, 
  SystemDefinition,
  StageDefinition,
  ActivityDefinition 
} from '../types';

export const SYSTEMS: Record<string, SystemDefinition> = {
  mobile_app: {
    id: 'mobile_app',
    name: 'Field Mobility App',
    shortName: 'Mobile App',
    category: 'Field & Lead Capture',
    description: 'Android mobility app used by Field Officers for Geo-tagged lead capture, KYC OCR scan, and house verification visits.',
    colorClass: 'bg-emerald-50 text-emerald-700 border-emerald-200 ring-emerald-500/20'
  },
  los_web: {
    id: 'los_web',
    name: 'LOS Operations Portal',
    shortName: 'LOS Web App',
    category: 'Origination & Branch Desk',
    description: 'Web dashboard used by Branch Operations and Branch Managers for Detailed Data Entry (DDE), document indexing, and GRT certification.',
    colorClass: 'bg-blue-50 text-blue-700 border-blue-200 ring-blue-500/20'
  },
  los_workflow: {
    id: 'los_workflow',
    name: 'LOS Credit Decision Engine',
    shortName: 'LOS Workflow',
    category: 'Underwriting & Policy Rules',
    description: 'Automated policy rule engine, credit bureau connector (CIBIL/Equifax), and credit manager underwriting decision workbench.',
    colorClass: 'bg-indigo-50 text-indigo-700 border-indigo-200 ring-indigo-500/20'
  },
  lms: {
    id: 'lms',
    name: 'Core Loan Management System',
    shortName: 'LMS',
    category: 'Servicing & Booking',
    description: 'Enterprise loan servicing core responsible for loan account generation, repayment schedule calculation, and ledger creation.',
    colorClass: 'bg-amber-50 text-amber-700 border-amber-200 ring-amber-500/20'
  },
  esign_service: {
    id: 'esign_service',
    name: 'National E-Sign & Stamp Service',
    shortName: 'E-Sign Service',
    category: 'Digital Legal Agreement',
    description: 'Legally compliant Aadhaar OTP / biometric electronic contract stamping and borrower signature acquisition engine.',
    colorClass: 'bg-purple-50 text-purple-700 border-purple-200 ring-purple-500/20'
  },
  banking_gateway: {
    id: 'banking_gateway',
    name: 'Core Banking & Settlement Gateway',
    shortName: 'Banking Integration',
    category: 'Disbursement & Fund Transfer',
    description: 'Direct banking API integration facilitating penny-drop bank account validation and instant NEFT/RTGS payout.',
    colorClass: 'bg-teal-50 text-teal-700 border-teal-200 ring-teal-500/20'
  }
};

export const UNDERWRITING_SUB_ACTIVITIES: ActivityDefinition[] = [
  {
    id: 'uw_credit_score',
    stageId: 'credit_underwriting',
    name: 'Internal Credit Score Check',
    shortCode: 'Score Check',
    swimlane: 'credit_manager',
    system: 'los_workflow',
    description: 'Algorithmic assessment of borrower financial stability, internal repayment scorecard, and debt-to-income benchmarks.',
    order: 1
  },
  {
    id: 'uw_bureau_report',
    stageId: 'credit_underwriting',
    name: 'Credit Bureau Report',
    shortCode: 'Bureau Report',
    swimlane: 'credit_manager',
    system: 'los_workflow',
    description: 'Instant multi-bureau pull (CIBIL, Experian, CRIF Highmark) to detect active obligations, defaults, and write-offs.',
    order: 2
  },
  {
    id: 'uw_foir_analysis',
    stageId: 'credit_underwriting',
    name: 'FOIR Analysis',
    shortCode: 'FOIR Check',
    swimlane: 'credit_manager',
    system: 'los_workflow',
    description: 'Fixed Obligation to Income Ratio calculation to confirm borrower repayment cushion does not breach 60% ceiling.',
    order: 3
  },
  {
    id: 'uw_financial_check',
    stageId: 'credit_underwriting',
    name: 'Financial Check',
    shortCode: 'Financials',
    swimlane: 'credit_manager',
    system: 'los_workflow',
    description: 'Detailed analysis of submitted 6-month bank statements, GST returns, business cash flow registers, and tax filings.',
    order: 4
  },
  {
    id: 'uw_sanction_decision',
    stageId: 'credit_underwriting',
    name: 'Sanction Decision',
    shortCode: 'Decision',
    swimlane: 'credit_manager',
    system: 'los_workflow',
    description: 'Credit committee / underwriter sign-off confirming requested loan amount, applicable interest rate, and tenure.',
    order: 5
  },
  {
    id: 'uw_sanction_letter',
    stageId: 'credit_underwriting',
    name: 'Sanction Letter Generation',
    shortCode: 'Sanction Letter',
    swimlane: 'credit_manager',
    system: 'los_workflow',
    description: 'Automated synthesis of official sanction letter with amortization schedule, covenants, and collateral terms.',
    order: 6
  }
];

export const PROCESS_DEFINITION: ProcessDefinition = {
  name: 'Retail & MSME Lending Processing Journey',
  version: '2026.4',
  swimlanes: [
    {
      id: 'field_officer',
      title: 'Center / Field Officer',
      roleDescription: 'On-ground field agents driving physical borrower onboarding, Geo-tagged KYC, and residence visits',
      badge: 'Field Ops',
      accentColor: '#10B981', // emerald
      borderColor: 'border-emerald-200',
      bgTint: 'bg-emerald-50/40'
    },
    {
      id: 'branch_manager',
      title: 'Branch Manager',
      roleDescription: 'Branch leadership executing detailed verification, documentation audits, and group recognition tests',
      badge: 'Branch Desk',
      accentColor: '#2563EB', // blue
      borderColor: 'border-blue-200',
      bgTint: 'bg-blue-50/40'
    },
    {
      id: 'credit_manager',
      title: 'Credit Manager',
      roleDescription: 'Risk assessment officers managing bureau scoring, FOIR analysis, policy exceptions, and sanction authority',
      badge: 'Credit Desk',
      accentColor: '#4F46E5', // indigo
      borderColor: 'border-indigo-200',
      bgTint: 'bg-indigo-50/40'
    },
    {
      id: 'shared_system',
      title: 'Shared / Configurable',
      roleDescription: 'Automated backend middleware, Core LMS booking, legal e-sign integration, and payment gateways',
      badge: 'LOS / LMS & Core',
      accentColor: '#D97706', // amber
      borderColor: 'border-amber-200',
      bgTint: 'bg-amber-50/40'
    }
  ],
  stages: [
    {
      id: 'lead_creation',
      name: 'Lead Creation',
      shortCode: 'Lead',
      swimlane: 'field_officer',
      defaultSystem: 'mobile_app',
      description: 'Initial borrower prospect registration, basic contact verification, and primary loan intent capture.',
      order: 1
    },
    {
      id: 'qde',
      name: 'QDE (Quick Data Entry)',
      shortCode: 'QDE',
      swimlane: 'field_officer',
      defaultSystem: 'mobile_app',
      description: 'High-speed field capture of Aadhaar/PAN, demographic details, and preliminary eligibility evaluation.',
      order: 2
    },
    {
      id: 'dde',
      name: 'DDE (Detailed Data Entry)',
      shortCode: 'DDE',
      swimlane: 'branch_manager',
      defaultSystem: 'los_web',
      description: 'Comprehensive business income records, bank statement uploads, family dependency, and liability details.',
      order: 3
    },
    {
      id: 'cgt',
      name: 'CGT (Credit Group Training)',
      shortCode: 'CGT',
      swimlane: 'field_officer',
      defaultSystem: 'mobile_app',
      description: 'Orientation session conducting borrower education on EMI discipline, joint liability, and financial literacy.',
      order: 4
    },
    {
      id: 'house_visit',
      name: 'House Visit',
      shortCode: 'House Visit',
      swimlane: 'field_officer',
      defaultSystem: 'mobile_app',
      description: 'Mandatory physical verification of residence stability, household asset inventory, and standard of living audit.',
      order: 5
    },
    {
      id: 'credit_underwriting',
      name: 'Credit Underwriting',
      shortCode: 'Underwriting',
      swimlane: 'credit_manager',
      defaultSystem: 'los_workflow',
      description: 'Comprehensive risk appraisal including credit bureau check, FOIR calculation, and formal sanction decision.',
      order: 6,
      subActivities: UNDERWRITING_SUB_ACTIVITIES,
      hasClarificationLoop: true
    },
    {
      id: 'grt',
      name: 'GRT (Group Resolution Test)',
      shortCode: 'GRT',
      swimlane: 'branch_manager',
      defaultSystem: 'los_web',
      description: 'Final branch level interview validating borrower comprehension, identity re-verification, and loan terms confirmation.',
      order: 7
    },
    {
      id: 'allocation',
      name: 'Allocation',
      shortCode: 'Allocation',
      swimlane: 'branch_manager',
      defaultSystem: 'los_workflow',
      description: 'Branch fund allocation, portfolio limit reserve confirmation, and manager sign-off for LMS handoff.',
      order: 8
    },
    {
      id: 'lms_submission',
      name: 'LMS Submission',
      shortCode: 'LMS',
      swimlane: 'shared_system',
      defaultSystem: 'lms',
      description: 'Payload sync transferring verified applicant files from LOS to the enterprise Loan Management System.',
      order: 9
    },
    {
      id: 'esign',
      name: 'E-Sign',
      shortCode: 'E-Sign',
      swimlane: 'shared_system',
      defaultSystem: 'esign_service',
      description: 'Digital agreement execution via legally binding Aadhaar e-Sign OTP and automated stamp duty payment.',
      order: 10
    },
    {
      id: 'disbursement',
      name: 'Disbursement',
      shortCode: 'Disbursement',
      swimlane: 'shared_system',
      defaultSystem: 'banking_gateway',
      description: 'Automated penny-drop validation followed by instant core banking RTGS/NEFT loan disbursement to borrower account.',
      order: 11
    }
  ]
};

export const MOCK_APPLICATIONS: Record<string, LoanApplication> = {
  'LN-2026-000123': {
    applicationId: 'LN-2026-000123',
    borrowerName: 'Rajesh Sharma & Sons Enterprises',
    loanProduct: 'MSME Secured Loan',
    loanAmount: 1250000,
    currency: '₹',
    branchName: 'Pune Central Hub (MH-04)',
    overallStatus: 'IN_PROGRESS',
    currentStageId: 'credit_underwriting',
    currentActivityId: 'uw_financial_check',
    progressPercentage: 72,
    lastUpdated: 'Today at 17:05 IST',
    waitingFor: 'Financial assessment completion',
    previousCompletedStep: 'Credit Bureau Report',
    nextExpectedStep: 'Sanction Decision',
    actualPath: [
      'lead_creation',
      'qde',
      'dde',
      'cgt',
      'house_visit',
      'credit_underwriting:uw_credit_score',
      'credit_underwriting:uw_bureau_report',
      'credit_underwriting:uw_foir_analysis',
      'credit_underwriting:uw_financial_check'
    ],
    stageInstances: {
      lead_creation: {
        id: 'lead_creation',
        status: 'COMPLETED',
        startedAt: '09:15 AM',
        completedAt: '09:32 AM',
        owner: 'Field Officer (Sunil Verma)',
        system: 'Mobile App',
        notes: 'Borrower KYC docs pre-scanned on field device'
      },
      qde: {
        id: 'qde',
        status: 'COMPLETED',
        startedAt: '09:32 AM',
        completedAt: '10:05 AM',
        owner: 'Field Officer (Sunil Verma)',
        system: 'Mobile App',
        notes: 'PAN verified instantly with NSDL API'
      },
      dde: {
        id: 'dde',
        status: 'COMPLETED',
        startedAt: '10:06 AM',
        completedAt: '10:47 AM',
        owner: 'Branch Manager (Amitabh Roy)',
        system: 'LOS Web App',
        notes: '3-year balance sheets uploaded & indexed'
      },
      cgt: {
        id: 'cgt',
        status: 'COMPLETED',
        startedAt: '10:50 AM',
        completedAt: '11:30 AM',
        owner: 'Field Officer (Sunil Verma)',
        system: 'Mobile App',
        notes: 'Group training video completed by applicant'
      },
      house_visit: {
        id: 'house_visit',
        status: 'COMPLETED',
        startedAt: '12:30 PM',
        completedAt: '14:15 PM',
        owner: 'Field Officer (Sunil Verma)',
        system: 'Mobile App',
        notes: 'Residence verified. Geo-coordinates tagged: 18.5204° N, 73.8567° E'
      },
      credit_underwriting: {
        id: 'credit_underwriting',
        status: 'IN_PROGRESS',
        startedAt: '16:42 PM',
        owner: 'Credit Manager (Pooja Deshmukh)',
        system: 'LOS Workflow',
        waitingReason: 'Financial assessment completion',
        previousStep: 'House Visit',
        nextStep: 'GRT'
      },
      grt: {
        id: 'grt',
        status: 'PENDING',
        owner: 'Branch Manager',
        system: 'LOS Web App',
        waitingReason: 'Awaiting Credit Underwriting sanction'
      },
      allocation: {
        id: 'allocation',
        status: 'PENDING',
        owner: 'Branch Manager',
        system: 'LOS Workflow'
      },
      lms_submission: {
        id: 'lms_submission',
        status: 'PENDING',
        owner: 'Shared / Configurable',
        system: 'LMS'
      },
      esign: {
        id: 'esign',
        status: 'PENDING',
        owner: 'Shared / Configurable',
        system: 'E-Sign Service'
      },
      disbursement: {
        id: 'disbursement',
        status: 'PENDING',
        owner: 'Shared / Configurable',
        system: 'Banking Integration'
      }
    },
    activityInstances: {
      uw_credit_score: {
        id: 'uw_credit_score',
        name: 'Internal Credit Score Check',
        status: 'COMPLETED',
        startedAt: '16:42 PM',
        completedAt: '16:45 PM',
        owner: 'Credit Manager',
        system: 'LOS Workflow',
        notes: 'Internal score: 785 / 900 (Low Risk)'
      },
      uw_bureau_report: {
        id: 'uw_bureau_report',
        name: 'Credit Bureau Report',
        status: 'COMPLETED',
        startedAt: '16:45 PM',
        completedAt: '16:51 PM',
        owner: 'Credit Manager',
        system: 'LOS Workflow',
        notes: 'CIBIL: 762. Zero overdue in past 24 months'
      },
      uw_foir_analysis: {
        id: 'uw_foir_analysis',
        name: 'FOIR Analysis',
        status: 'COMPLETED',
        startedAt: '16:52 PM',
        completedAt: '17:02 PM',
        owner: 'Credit Manager',
        system: 'LOS Workflow',
        notes: 'Calculated FOIR: 42.4% (Threshold < 60%)'
      },
      uw_financial_check: {
        id: 'uw_financial_check',
        name: 'Financial Check',
        status: 'IN_PROGRESS',
        startedAt: '17:05 PM',
        owner: 'Credit Manager',
        system: 'LOS Workflow',
        waitingReason: 'Financial assessment completion',
        previousStep: 'Credit Bureau Report',
        nextStep: 'Sanction Decision',
        notes: 'Validating GST returns vs bank account deposits'
      },
      uw_sanction_decision: {
        id: 'uw_sanction_decision',
        name: 'Sanction Decision',
        status: 'PENDING',
        owner: 'Credit Manager',
        system: 'LOS Workflow',
        waitingReason: 'Pending financial audit signoff',
        previousStep: 'Financial Check',
        nextStep: 'Sanction Letter Generation'
      },
      uw_sanction_letter: {
        id: 'uw_sanction_letter',
        name: 'Sanction Letter Generation',
        status: 'PENDING',
        owner: 'Credit Manager',
        system: 'LOS Workflow',
        waitingReason: 'Pending sanction approval',
        previousStep: 'Sanction Decision'
      }
    },
    timeline: [
      {
        id: 't-1',
        timestamp: '09:32',
        title: 'Lead Created',
        stageId: 'lead_creation',
        status: 'COMPLETED',
        actor: 'Field Officer (Sunil Verma)',
        system: 'Mobile App',
        description: 'New loan inquiry logged with preliminary borrower profile'
      },
      {
        id: 't-2',
        timestamp: '10:05',
        title: 'QDE Completed',
        stageId: 'qde',
        status: 'COMPLETED',
        actor: 'Field Officer (Sunil Verma)',
        system: 'Mobile App',
        description: 'Primary demographic & KYC credentials validated'
      },
      {
        id: 't-3',
        timestamp: '10:47',
        title: 'DDE Completed',
        stageId: 'dde',
        status: 'COMPLETED',
        actor: 'Branch Manager (Amitabh Roy)',
        system: 'LOS Web App',
        description: 'Detailed business financials & collateral parameters indexed'
      },
      {
        id: 't-4',
        timestamp: '11:30',
        title: 'CGT Completed',
        stageId: 'cgt',
        status: 'COMPLETED',
        actor: 'Field Officer (Sunil Verma)',
        system: 'Mobile App',
        description: 'Borrower attended group training and liability workshop'
      },
      {
        id: 't-5',
        timestamp: '14:15',
        title: 'House Visit Completed',
        stageId: 'house_visit',
        status: 'COMPLETED',
        actor: 'Field Officer (Sunil Verma)',
        system: 'Mobile App',
        description: 'On-site residence audit conducted and geo-tagged'
      },
      {
        id: 't-6',
        timestamp: '16:42',
        title: 'Sent to Underwriting',
        stageId: 'credit_underwriting',
        status: 'IN_PROGRESS',
        actor: 'System Automated Router',
        system: 'LOS Workflow',
        description: 'Package routed to Credit Manager queue'
      },
      {
        id: 't-7',
        timestamp: '17:05',
        title: 'Financial Check Started',
        stageId: 'credit_underwriting',
        status: 'IN_PROGRESS',
        actor: 'Credit Manager (Pooja Deshmukh)',
        system: 'LOS Workflow',
        description: 'Analyst assessing last 6-month bank statement anomalies'
      }
    ]
  },

  'LN-2026-000124': {
    applicationId: 'LN-2026-000124',
    borrowerName: 'Kaveri Agro Tech & Dairy Cooperative',
    loanProduct: 'Agri-Machinery Term Loan',
    loanAmount: 850000,
    currency: '₹',
    branchName: 'Nashik Rural Hub (MH-12)',
    overallStatus: 'SENT_BACK',
    currentStageId: 'credit_underwriting',
    currentActivityId: 'uw_foir_analysis',
    progressPercentage: 58,
    lastUpdated: 'Today at 15:40 IST',
    waitingFor: 'Borrower land revenue record & 6-month bank statement re-upload',
    previousCompletedStep: 'Credit Bureau Report',
    nextExpectedStep: 'Response / Resubmission & Underwriting Re-assessment',
    actualPath: [
      'lead_creation',
      'qde',
      'dde',
      'cgt',
      'house_visit',
      'credit_underwriting:uw_credit_score',
      'credit_underwriting:uw_bureau_report',
      'credit_underwriting:clarification_loop_1',
      'credit_underwriting:clarification_loop_2'
    ],
    clarificationHistory: [
      {
        attempt: 1,
        title: 'Clarification Requested by Underwriter',
        timestamp: '14:20 PM',
        actor: 'Credit Manager (Pooja Deshmukh)',
        reason: 'Mismatch between stated turnover (₹42L) and submitted Q3 bank statement deposits. Missing official 7/12 land revenue extract.',
        status: 'requested'
      },
      {
        attempt: 2,
        title: 'Information Resubmitted by Field Team',
        timestamp: '15:15 PM',
        actor: 'Field Officer (Sunil Verma)',
        reason: 'Field officer visited applicant, acquired updated certified bank passbook and uploaded digital 7/12 revenue extract.',
        status: 'resubmitted'
      },
      {
        attempt: 3,
        title: 'Underwriting Review In-Flight',
        timestamp: '15:40 PM',
        actor: 'Credit Manager (Pooja Deshmukh)',
        reason: 'Resubmitted financial proof currently being recalculated under FOIR parameters.',
        status: 'resolved'
      }
    ],
    stageInstances: {
      lead_creation: {
        id: 'lead_creation',
        status: 'COMPLETED',
        startedAt: '08:45 AM',
        completedAt: '09:10 AM',
        owner: 'Field Officer',
        system: 'Mobile App'
      },
      qde: {
        id: 'qde',
        status: 'COMPLETED',
        startedAt: '09:12 AM',
        completedAt: '09:40 AM',
        owner: 'Field Officer',
        system: 'Mobile App'
      },
      dde: {
        id: 'dde',
        status: 'COMPLETED',
        startedAt: '09:45 AM',
        completedAt: '10:30 AM',
        owner: 'Branch Manager',
        system: 'LOS Web App'
      },
      cgt: {
        id: 'cgt',
        status: 'COMPLETED',
        startedAt: '10:40 AM',
        completedAt: '11:20 AM',
        owner: 'Field Officer',
        system: 'Mobile App'
      },
      house_visit: {
        id: 'house_visit',
        status: 'COMPLETED',
        startedAt: '11:45 AM',
        completedAt: '13:00 PM',
        owner: 'Field Officer',
        system: 'Mobile App'
      },
      credit_underwriting: {
        id: 'credit_underwriting',
        status: 'SENT_BACK',
        startedAt: '13:30 PM',
        owner: 'Credit Manager',
        system: 'LOS Workflow',
        reworkCount: 2,
        waitingReason: 'Clarification Required: Verification of revised income proof',
        previousStep: 'Clarification Requested',
        nextStep: 'Response / Resubmission'
      },
      grt: { id: 'grt', status: 'PENDING', owner: 'Branch Manager', system: 'LOS Web App' },
      allocation: { id: 'allocation', status: 'PENDING', owner: 'Branch Manager', system: 'LOS Workflow' },
      lms_submission: { id: 'lms_submission', status: 'PENDING', owner: 'Shared / Configurable', system: 'LMS' },
      esign: { id: 'esign', status: 'PENDING', owner: 'Shared / Configurable', system: 'E-Sign Service' },
      disbursement: { id: 'disbursement', status: 'PENDING', owner: 'Shared / Configurable', system: 'Banking Integration' }
    },
    activityInstances: {
      uw_credit_score: {
        id: 'uw_credit_score',
        name: 'Internal Credit Score Check',
        status: 'COMPLETED',
        startedAt: '13:30 PM',
        completedAt: '13:35 PM',
        owner: 'Credit Manager',
        system: 'LOS Workflow'
      },
      uw_bureau_report: {
        id: 'uw_bureau_report',
        name: 'Credit Bureau Report',
        status: 'COMPLETED',
        startedAt: '13:36 PM',
        completedAt: '13:42 PM',
        owner: 'Credit Manager',
        system: 'LOS Workflow'
      },
      uw_foir_analysis: {
        id: 'uw_foir_analysis',
        name: 'FOIR Analysis',
        status: 'SENT_BACK',
        startedAt: '13:45 PM',
        owner: 'Credit Manager',
        system: 'LOS Workflow',
        waitingReason: 'Awaiting revised cashflow recomputation post-clarification',
        previousStep: 'Clarification Requested (Attempt 1)',
        nextStep: 'Response Resubmitted (Attempt 2)'
      },
      uw_financial_check: {
        id: 'uw_financial_check',
        name: 'Financial Check',
        status: 'PENDING',
        owner: 'Credit Manager',
        system: 'LOS Workflow'
      },
      uw_sanction_decision: {
        id: 'uw_sanction_decision',
        name: 'Sanction Decision',
        status: 'PENDING',
        owner: 'Credit Manager',
        system: 'LOS Workflow'
      },
      uw_sanction_letter: {
        id: 'uw_sanction_letter',
        name: 'Sanction Letter Generation',
        status: 'PENDING',
        owner: 'Credit Manager',
        system: 'LOS Workflow'
      }
    },
    timeline: [
      {
        id: 't-1',
        timestamp: '09:10',
        title: 'Lead Created',
        stageId: 'lead_creation',
        status: 'COMPLETED',
        actor: 'Field Officer',
        system: 'Mobile App'
      },
      {
        id: 't-2',
        timestamp: '09:40',
        title: 'QDE Completed',
        stageId: 'qde',
        status: 'COMPLETED',
        actor: 'Field Officer',
        system: 'Mobile App'
      },
      {
        id: 't-3',
        timestamp: '10:30',
        title: 'DDE Completed',
        stageId: 'dde',
        status: 'COMPLETED',
        actor: 'Branch Manager',
        system: 'LOS Web App'
      },
      {
        id: 't-4',
        timestamp: '13:00',
        title: 'House Visit Completed',
        stageId: 'house_visit',
        status: 'COMPLETED',
        actor: 'Field Officer',
        system: 'Mobile App'
      },
      {
        id: 't-5',
        timestamp: '14:20',
        title: 'Clarification Requested (Attempt 1)',
        stageId: 'credit_underwriting',
        status: 'SENT_BACK',
        isRework: true,
        attemptNumber: 1,
        actor: 'Credit Manager',
        system: 'LOS Workflow',
        description: 'Sent back to Field Officer: Turnover discrepancy vs deposits'
      },
      {
        id: 't-6',
        timestamp: '15:15',
        title: 'Information Resubmitted (Attempt 2)',
        stageId: 'credit_underwriting',
        status: 'IN_PROGRESS',
        isRework: true,
        attemptNumber: 2,
        actor: 'Field Officer',
        system: 'Mobile App',
        description: 'Resubmitted with verified agricultural mandi receipts'
      },
      {
        id: 't-7',
        timestamp: '15:40',
        title: 'Re-assessment In Progress',
        stageId: 'credit_underwriting',
        status: 'SENT_BACK',
        isRework: true,
        attemptNumber: 3,
        actor: 'Credit Manager',
        system: 'LOS Workflow',
        description: 'Underwriter assessing resubmitted proofs under rework loop'
      }
    ]
  },

  'LN-2026-000125': {
    applicationId: 'LN-2026-000125',
    borrowerName: 'Priyanka Garments & Textile Traders',
    loanProduct: 'Micro-Enterprise Expansion Loan',
    loanAmount: 500000,
    currency: '₹',
    branchName: 'Ahmedabad East (GJ-01)',
    overallStatus: 'COMPLETED',
    currentStageId: 'allocation',
    currentActivityId: 'alloc_pool_reserve',
    progressPercentage: 82,
    lastUpdated: 'Today at 16:15 IST',
    waitingFor: 'Branch allocation sign-off and payload staging to Core LMS',
    previousCompletedStep: 'GRT (Group Resolution Test)',
    nextExpectedStep: 'LMS Submission',
    actualPath: [
      'lead_creation',
      'qde',
      'dde',
      'cgt',
      'house_visit',
      'credit_underwriting',
      'grt',
      'allocation'
    ],
    stageInstances: {
      lead_creation: { id: 'lead_creation', status: 'COMPLETED', completedAt: '09:00 AM', owner: 'Field Officer', system: 'Mobile App' },
      qde: { id: 'qde', status: 'COMPLETED', completedAt: '09:30 AM', owner: 'Field Officer', system: 'Mobile App' },
      dde: { id: 'dde', status: 'COMPLETED', completedAt: '10:15 AM', owner: 'Branch Manager', system: 'LOS Web App' },
      cgt: { id: 'cgt', status: 'COMPLETED', completedAt: '11:00 AM', owner: 'Field Officer', system: 'Mobile App' },
      house_visit: { id: 'house_visit', status: 'COMPLETED', completedAt: '12:30 PM', owner: 'Field Officer', system: 'Mobile App' },
      credit_underwriting: { id: 'credit_underwriting', status: 'COMPLETED', completedAt: '14:45 PM', owner: 'Credit Manager', system: 'LOS Workflow', notes: 'Sanction approved for full requested amount ₹5,00,000 @ 13.5% p.a.' },
      grt: { id: 'grt', status: 'COMPLETED', completedAt: '15:50 PM', owner: 'Branch Manager', system: 'LOS Web App', notes: 'GRT cleared with 100% borrower group affirmative rating' },
      allocation: { id: 'allocation', status: 'IN_PROGRESS', startedAt: '16:00 PM', owner: 'Branch Manager', system: 'LOS Workflow', waitingReason: 'Allocating branch liquidity pool limits' },
      lms_submission: { id: 'lms_submission', status: 'PENDING', owner: 'Shared / Configurable', system: 'LMS' },
      esign: { id: 'esign', status: 'PENDING', owner: 'Shared / Configurable', system: 'E-Sign Service' },
      disbursement: { id: 'disbursement', status: 'PENDING', owner: 'Shared / Configurable', system: 'Banking Integration' }
    },
    activityInstances: {
      uw_credit_score: { id: 'uw_credit_score', name: 'Internal Credit Score Check', status: 'COMPLETED', owner: 'Credit Manager', system: 'LOS Workflow' },
      uw_bureau_report: { id: 'uw_bureau_report', name: 'Credit Bureau Report', status: 'COMPLETED', owner: 'Credit Manager', system: 'LOS Workflow' },
      uw_foir_analysis: { id: 'uw_foir_analysis', name: 'FOIR Analysis', status: 'COMPLETED', owner: 'Credit Manager', system: 'LOS Workflow' },
      uw_financial_check: { id: 'uw_financial_check', name: 'Financial Check', status: 'COMPLETED', owner: 'Credit Manager', system: 'LOS Workflow' },
      uw_sanction_decision: { id: 'uw_sanction_decision', name: 'Sanction Decision', status: 'COMPLETED', owner: 'Credit Manager', system: 'LOS Workflow' },
      uw_sanction_letter: { id: 'uw_sanction_letter', name: 'Sanction Letter Generation', status: 'COMPLETED', owner: 'Credit Manager', system: 'LOS Workflow' }
    },
    timeline: [
      { id: 't-1', timestamp: '09:00', title: 'Lead Registered', stageId: 'lead_creation', status: 'COMPLETED', actor: 'Field Officer', system: 'Mobile App' },
      { id: 't-2', timestamp: '10:15', title: 'DDE Certified', stageId: 'dde', status: 'COMPLETED', actor: 'Branch Manager', system: 'LOS Web App' },
      { id: 't-3', timestamp: '12:30', title: 'Residence Verification Done', stageId: 'house_visit', status: 'COMPLETED', actor: 'Field Officer', system: 'Mobile App' },
      { id: 't-4', timestamp: '14:45', title: 'Sanction Letter Issued', stageId: 'credit_underwriting', status: 'COMPLETED', actor: 'Credit Manager', system: 'LOS Workflow' },
      { id: 't-5', timestamp: '15:50', title: 'GRT Interview Cleared', stageId: 'grt', status: 'COMPLETED', actor: 'Branch Manager', system: 'LOS Web App' },
      { id: 't-6', timestamp: '16:00', title: 'Allocation Staging Started', stageId: 'allocation', status: 'IN_PROGRESS', actor: 'Branch Manager', system: 'LOS Workflow' }
    ]
  },

  'LN-2026-000126': {
    applicationId: 'LN-2026-000126',
    borrowerName: 'Apex Logistics & Fleet Services',
    loanProduct: 'Retail Working Capital Loan',
    loanAmount: 1500000,
    currency: '₹',
    branchName: 'Indore Central (MP-02)',
    overallStatus: 'REJECTED',
    currentStageId: 'credit_underwriting',
    currentActivityId: 'uw_sanction_decision',
    progressPercentage: 60,
    lastUpdated: 'Yesterday at 18:20 IST',
    waitingFor: 'Process terminated: High delinquency risk identified during Underwriting',
    previousCompletedStep: 'FOIR Analysis (Failed Threshold)',
    nextExpectedStep: 'Journey Terminated (Adverse Credit Bureau Action)',
    actualPath: [
      'lead_creation',
      'qde',
      'dde',
      'cgt',
      'house_visit',
      'credit_underwriting:uw_credit_score',
      'credit_underwriting:uw_bureau_report',
      'credit_underwriting:uw_foir_analysis',
      'credit_underwriting:rejected'
    ],
    stageInstances: {
      lead_creation: { id: 'lead_creation', status: 'COMPLETED', completedAt: '10:00 AM', owner: 'Field Officer', system: 'Mobile App' },
      qde: { id: 'qde', status: 'COMPLETED', completedAt: '10:45 AM', owner: 'Field Officer', system: 'Mobile App' },
      dde: { id: 'dde', status: 'COMPLETED', completedAt: '11:50 AM', owner: 'Branch Manager', system: 'LOS Web App' },
      cgt: { id: 'cgt', status: 'COMPLETED', completedAt: '12:30 PM', owner: 'Field Officer', system: 'Mobile App' },
      house_visit: { id: 'house_visit', status: 'COMPLETED', completedAt: '14:00 PM', owner: 'Field Officer', system: 'Mobile App' },
      credit_underwriting: {
        id: 'credit_underwriting',
        status: 'REJECTED',
        startedAt: '15:10 PM',
        completedAt: '18:20 PM',
        owner: 'Credit Manager',
        system: 'LOS Workflow',
        rejectionReason: 'FOIR calculated at 78.6% (Strict maximum limit 60%). Detected 2 recent 90+ DPD write-offs in Commercial Vehicle segment.',
        waitingReason: 'Terminated - Adverse Bureau Profile'
      },
      grt: { id: 'grt', status: 'PENDING', owner: 'Branch Manager', system: 'LOS Web App' },
      allocation: { id: 'allocation', status: 'PENDING', owner: 'Branch Manager', system: 'LOS Workflow' },
      lms_submission: { id: 'lms_submission', status: 'PENDING', owner: 'Shared / Configurable', system: 'LMS' },
      esign: { id: 'esign', status: 'PENDING', owner: 'Shared / Configurable', system: 'E-Sign Service' },
      disbursement: { id: 'disbursement', status: 'PENDING', owner: 'Shared / Configurable', system: 'Banking Integration' }
    },
    activityInstances: {
      uw_credit_score: { id: 'uw_credit_score', name: 'Internal Credit Score Check', status: 'COMPLETED', owner: 'Credit Manager', system: 'LOS Workflow', notes: 'Internal score: 540 / 900 (High Risk)' },
      uw_bureau_report: { id: 'uw_bureau_report', name: 'Credit Bureau Report', status: 'COMPLETED', owner: 'Credit Manager', system: 'LOS Workflow', notes: 'CIBIL: 590. Write-off detected in Dec 2025' },
      uw_foir_analysis: { id: 'uw_foir_analysis', name: 'FOIR Analysis', status: 'REJECTED', owner: 'Credit Manager', system: 'LOS Workflow', notes: 'FOIR calculated at 78.6% — breaches policy limit' },
      uw_sanction_decision: { id: 'uw_sanction_decision', name: 'Sanction Decision', status: 'REJECTED', owner: 'Credit Manager', system: 'LOS Workflow', notes: 'Formal rejection registered by Credit Underwriter' },
      uw_financial_check: { id: 'uw_financial_check', name: 'Financial Check', status: 'PENDING', owner: 'Credit Manager', system: 'LOS Workflow' },
      uw_sanction_letter: { id: 'uw_sanction_letter', name: 'Sanction Letter Generation', status: 'PENDING', owner: 'Credit Manager', system: 'LOS Workflow' }
    },
    timeline: [
      { id: 't-1', timestamp: '10:00', title: 'Lead Created', stageId: 'lead_creation', status: 'COMPLETED', actor: 'Field Officer', system: 'Mobile App' },
      { id: 't-2', timestamp: '11:50', title: 'DDE Completed', stageId: 'dde', status: 'COMPLETED', actor: 'Branch Manager', system: 'LOS Web App' },
      { id: 't-3', timestamp: '14:00', title: 'House Visit Completed', stageId: 'house_visit', status: 'COMPLETED', actor: 'Field Officer', system: 'Mobile App' },
      { id: 't-4', timestamp: '16:15', title: 'Bureau Report Flagged Defaults', stageId: 'credit_underwriting', status: 'SENT_BACK', actor: 'Credit Manager', system: 'LOS Workflow' },
      { id: 't-5', timestamp: '18:20', title: 'Application Rejected', stageId: 'credit_underwriting', status: 'REJECTED', actor: 'Credit Committee', system: 'LOS Workflow', description: 'Journey terminated due to high risk index & overdue credit defaults' }
    ]
  },

  'LN-2026-000127': {
    applicationId: 'LN-2026-000127',
    borrowerName: 'Vardhman Green Tech Solutions',
    loanProduct: 'Solar Rooftop Commercial Loan',
    loanAmount: 2000000,
    currency: '₹',
    branchName: 'Jaipur Industrial (RJ-03)',
    overallStatus: 'IN_PROGRESS',
    currentStageId: 'esign',
    currentActivityId: 'esign_otp_consent',
    progressPercentage: 91,
    lastUpdated: 'Today at 16:50 IST',
    waitingFor: 'Borrower & Co-applicant Aadhaar OTP verification on digital contract',
    previousCompletedStep: 'LMS Submission & Loan Account Creation',
    nextExpectedStep: 'Penny-Drop Bank Verification & Final Disbursement',
    actualPath: [
      'lead_creation',
      'qde',
      'dde',
      'cgt',
      'house_visit',
      'credit_underwriting',
      'grt',
      'allocation',
      'lms_submission',
      'esign'
    ],
    stageInstances: {
      lead_creation: { id: 'lead_creation', status: 'COMPLETED', completedAt: '09:00 AM', owner: 'Field Officer', system: 'Mobile App' },
      qde: { id: 'qde', status: 'COMPLETED', completedAt: '09:40 AM', owner: 'Field Officer', system: 'Mobile App' },
      dde: { id: 'dde', status: 'COMPLETED', completedAt: '10:30 AM', owner: 'Branch Manager', system: 'LOS Web App' },
      cgt: { id: 'cgt', status: 'COMPLETED', completedAt: '11:15 AM', owner: 'Field Officer', system: 'Mobile App' },
      house_visit: { id: 'house_visit', status: 'COMPLETED', completedAt: '12:45 PM', owner: 'Field Officer', system: 'Mobile App' },
      credit_underwriting: { id: 'credit_underwriting', status: 'COMPLETED', completedAt: '14:20 PM', owner: 'Credit Manager', system: 'LOS Workflow' },
      grt: { id: 'grt', status: 'COMPLETED', completedAt: '15:10 PM', owner: 'Branch Manager', system: 'LOS Web App' },
      allocation: { id: 'allocation', status: 'COMPLETED', completedAt: '15:45 PM', owner: 'Branch Manager', system: 'LOS Workflow' },
      lms_submission: { id: 'lms_submission', status: 'COMPLETED', completedAt: '16:15 PM', owner: 'Shared / Configurable', system: 'LMS', notes: 'Loan account LAN-8891002 generated in Core LMS' },
      esign: {
        id: 'esign',
        status: 'IN_PROGRESS',
        startedAt: '16:20 PM',
        owner: 'Shared / Configurable',
        system: 'E-Sign Service',
        waitingReason: 'SMS invitation dispatched with Aadhaar eSign link to primary promoter mobile (+91 9823***410)'
      },
      disbursement: { id: 'disbursement', status: 'PENDING', owner: 'Shared / Configurable', system: 'Banking Integration' }
    },
    activityInstances: {
      uw_credit_score: { id: 'uw_credit_score', name: 'Internal Credit Score Check', status: 'COMPLETED', owner: 'Credit Manager', system: 'LOS Workflow' },
      uw_bureau_report: { id: 'uw_bureau_report', name: 'Credit Bureau Report', status: 'COMPLETED', owner: 'Credit Manager', system: 'LOS Workflow' },
      uw_foir_analysis: { id: 'uw_foir_analysis', name: 'FOIR Analysis', status: 'COMPLETED', owner: 'Credit Manager', system: 'LOS Workflow' },
      uw_financial_check: { id: 'uw_financial_check', name: 'Financial Check', status: 'COMPLETED', owner: 'Credit Manager', system: 'LOS Workflow' },
      uw_sanction_decision: { id: 'uw_sanction_decision', name: 'Sanction Decision', status: 'COMPLETED', owner: 'Credit Manager', system: 'LOS Workflow' },
      uw_sanction_letter: { id: 'uw_sanction_letter', name: 'Sanction Letter Generation', status: 'COMPLETED', owner: 'Credit Manager', system: 'LOS Workflow' }
    },
    timeline: [
      { id: 't-1', timestamp: '09:00', title: 'Lead Registered', stageId: 'lead_creation', status: 'COMPLETED', actor: 'Field Officer', system: 'Mobile App' },
      { id: 't-2', timestamp: '14:20', title: 'Credit Sanction Granted', stageId: 'credit_underwriting', status: 'COMPLETED', actor: 'Credit Manager', system: 'LOS Workflow' },
      { id: 't-3', timestamp: '15:45', title: 'Funds Allocated', stageId: 'allocation', status: 'COMPLETED', actor: 'Branch Manager', system: 'LOS Workflow' },
      { id: 't-4', timestamp: '16:15', title: 'Loan Account Booked in LMS', stageId: 'lms_submission', status: 'COMPLETED', actor: 'LMS Sync Agent', system: 'LMS' },
      { id: 't-5', timestamp: '16:20', title: 'E-Sign Contract Dispatched', stageId: 'esign', status: 'IN_PROGRESS', actor: 'E-Sign Gateway', system: 'E-Sign Service', description: 'Pending borrower OTP signing' }
    ]
  },

  'LN-2026-000128': {
    applicationId: 'LN-2026-000128',
    borrowerName: 'Gokul Dairy Livestock & Cold Chain',
    loanProduct: 'Dairy Farm Equipment Credit',
    loanAmount: 620000,
    currency: '₹',
    branchName: 'Kolhapur Agri Belt (MH-09)',
    overallStatus: 'COMPLETED',
    currentStageId: 'disbursement',
    currentActivityId: 'disburse_utr_complete',
    progressPercentage: 100,
    lastUpdated: 'Today at 17:30 IST',
    waitingFor: 'Journey Complete: Funds disbursed directly to supplier / beneficiary account',
    previousCompletedStep: 'E-Sign Legal Contract Execution',
    nextExpectedStep: 'Journey Completed (Active Servicing in LMS)',
    actualPath: [
      'lead_creation',
      'qde',
      'dde',
      'cgt',
      'house_visit',
      'credit_underwriting',
      'grt',
      'allocation',
      'lms_submission',
      'esign',
      'disbursement'
    ],
    stageInstances: {
      lead_creation: { id: 'lead_creation', status: 'COMPLETED', completedAt: '08:30 AM', owner: 'Field Officer', system: 'Mobile App' },
      qde: { id: 'qde', status: 'COMPLETED', completedAt: '09:05 AM', owner: 'Field Officer', system: 'Mobile App' },
      dde: { id: 'dde', status: 'COMPLETED', completedAt: '10:00 AM', owner: 'Branch Manager', system: 'LOS Web App' },
      cgt: { id: 'cgt', status: 'COMPLETED', completedAt: '10:45 AM', owner: 'Field Officer', system: 'Mobile App' },
      house_visit: { id: 'house_visit', status: 'COMPLETED', completedAt: '12:00 PM', owner: 'Field Officer', system: 'Mobile App' },
      credit_underwriting: { id: 'credit_underwriting', status: 'COMPLETED', completedAt: '13:30 PM', owner: 'Credit Manager', system: 'LOS Workflow' },
      grt: { id: 'grt', status: 'COMPLETED', completedAt: '14:15 PM', owner: 'Branch Manager', system: 'LOS Web App' },
      allocation: { id: 'allocation', status: 'COMPLETED', completedAt: '14:50 PM', owner: 'Branch Manager', system: 'LOS Workflow' },
      lms_submission: { id: 'lms_submission', status: 'COMPLETED', completedAt: '15:20 PM', owner: 'Shared / Configurable', system: 'LMS' },
      esign: { id: 'esign', status: 'COMPLETED', completedAt: '16:10 PM', owner: 'Shared / Configurable', system: 'E-Sign Service' },
      disbursement: {
        id: 'disbursement',
        status: 'COMPLETED',
        startedAt: '16:15 PM',
        completedAt: '17:30 PM',
        owner: 'Shared / Configurable',
        system: 'Banking Integration',
        notes: 'UTR: CMS789211048992. ₹6,20,000 credited to Bank of Baroda A/c ***4912'
      }
    },
    activityInstances: {
      uw_credit_score: { id: 'uw_credit_score', name: 'Internal Credit Score Check', status: 'COMPLETED', owner: 'Credit Manager', system: 'LOS Workflow' },
      uw_bureau_report: { id: 'uw_bureau_report', name: 'Credit Bureau Report', status: 'COMPLETED', owner: 'Credit Manager', system: 'LOS Workflow' },
      uw_foir_analysis: { id: 'uw_foir_analysis', name: 'FOIR Analysis', status: 'COMPLETED', owner: 'Credit Manager', system: 'LOS Workflow' },
      uw_financial_check: { id: 'uw_financial_check', name: 'Financial Check', status: 'COMPLETED', owner: 'Credit Manager', system: 'LOS Workflow' },
      uw_sanction_decision: { id: 'uw_sanction_decision', name: 'Sanction Decision', status: 'COMPLETED', owner: 'Credit Manager', system: 'LOS Workflow' },
      uw_sanction_letter: { id: 'uw_sanction_letter', name: 'Sanction Letter Generation', status: 'COMPLETED', owner: 'Credit Manager', system: 'LOS Workflow' }
    },
    timeline: [
      { id: 't-1', timestamp: '08:30', title: 'Lead Registered', stageId: 'lead_creation', status: 'COMPLETED', actor: 'Field Officer', system: 'Mobile App' },
      { id: 't-2', timestamp: '10:00', title: 'DDE Verification Complete', stageId: 'dde', status: 'COMPLETED', actor: 'Branch Manager', system: 'LOS Web App' },
      { id: 't-3', timestamp: '13:30', title: 'Credit Approved & Sanctioned', stageId: 'credit_underwriting', status: 'COMPLETED', actor: 'Credit Manager', system: 'LOS Workflow' },
      { id: 't-4', timestamp: '15:20', title: 'LMS Sync Completed', stageId: 'lms_submission', status: 'COMPLETED', actor: 'System Core', system: 'LMS' },
      { id: 't-5', timestamp: '16:10', title: 'E-Sign Completed', stageId: 'esign', status: 'COMPLETED', actor: 'Borrower OTP Stamped', system: 'E-Sign Service' },
      { id: 't-6', timestamp: '17:30', title: 'Disbursement Success', stageId: 'disbursement', status: 'COMPLETED', actor: 'RTGS Gateway', system: 'Banking Integration', description: 'Loan funds successfully remitted with UTR reference CMS789211048992' }
    ]
  }
};
