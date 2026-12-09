import type { ProcessDefinition } from '../core/contract/types';

/**
 * Loan Against Property (LAP) origination on the LOS, as drawn in the "LAP LOS FLOW" diagram.
 *
 * - Lanes are the platforms the work happens on: the LOS mobile app, the LOS web app,
 *   collateral evaluation (no stage is drawn there yet) and the BR.NET LMS.
 * - Stages are the numbered steps of the diagram, in flow order. The diagram has no step 4.
 *   Step 7 has no title in the diagram and is named after its activities.
 * - Decision points (dedupe, BRE, deviation approval) and the "send back" arrows are
 *   conditional flows and are not declared: stages run in order, and a send-back that
 *   actually happened is drawn from the scenario's rework cycle.
 *
 * Demonstration data only: the SDK does not depend on it.
 */
export const lapProcessDefinition: ProcessDefinition = {
  id: 'lap-los-flow',
  name: 'LAP LOS Flow',
  version: '1.0',
  description: 'Loan Against Property origination from lead to disbursement across the LOS mobile app, LOS web app and LMS.',
  lanes: [
    { id: 'los_mobile', name: 'LOS Mobile App', shortLabel: 'MOB', role: 'Sales Officer', description: 'Lead capture and loan application initiation on the LOS mobile and web app.', accent: '#f5c26b' },
    { id: 'los_web', name: 'LOS Web App', shortLabel: 'WEB', role: 'Credit & Operations', description: 'Tele-verification, sanction, loan confirmation and pre-disbursement checks.', accent: '#6cb6e0' },
    { id: 'collateral', name: 'Collateral Evaluation', shortLabel: 'COL', role: 'Technical & Legal', description: 'Property valuation and legal evaluation of the collateral.', accent: '#a3a3a3' },
    { id: 'lms', name: 'LMS', shortLabel: 'LMS', role: 'Loan Operations', description: 'Loan booking, document generation and disbursement on BR.NET.', accent: '#b9a27a' },
  ],
  systems: [
    { id: 'los_mobile_app', name: 'LOS Mobile & Web App', shortName: 'LOS Mobile', category: 'Sourcing', icon: 'mobile', description: 'Lead management, dedupe, bureau check and loan application capture.' },
    { id: 'los_web_app', name: 'LOS Web App', shortName: 'LOS Web', category: 'Credit & Operations', icon: 'web', description: 'Approval, tele-verification, sanction, loan confirmation and document verification.' },
    { id: 'lms', name: 'BR.NET LMS', shortName: 'BR.NET', category: 'Loan Management', icon: 'core', description: 'Client creation, loan booking, document generation and disbursement.' },
  ],
  stages: [
    {
      id: 'lead_management',
      name: 'Lead Management',
      laneId: 'los_mobile',
      systemId: 'los_mobile_app',
      description: 'Capture applicant and co-applicant details, run dedupe and the credit bureau check.',
      sla: { targetMinutes: 1440 },
      activities: [
        { id: 'basic_details', name: 'Applicant & Co-Applicant Basic Details' },
        { id: 'dedupe', name: 'Dedupe Check' },
        { id: 'personal_details', name: 'Personal & Address Details' },
        { id: 'cb_check', name: 'Credit Bureau Check (CB BRE / CRIF)' },
      ],
    },
    {
      id: 'loan_application',
      name: 'Loan Application Initiation',
      laneId: 'los_mobile',
      systemId: 'los_mobile_app',
      description: 'Capture applicant, co-applicant, guarantor and income holder details, loan details and run the BRE.',
      sla: { targetMinutes: 2880 },
      activities: [
        { id: 'party_details', name: 'Applicant, Co-Applicant & Guarantor Details' },
        { id: 'loan_details', name: 'Loan Product, Disbursement & FOIR Details' },
        { id: 'bre', name: 'BRE Deviation Rules Execution' },
        { id: 'submission', name: 'Loan Application Submission' },
      ],
    },
    {
      id: 'approval_tvr',
      name: 'Approval & Tele-Verification',
      laneId: 'los_web',
      systemId: 'los_web_app',
      description: 'Check financial details, verify documents and complete tele-verification for every applicant.',
      sla: { targetMinutes: 2880, warningMinutes: 2160 },
      activities: [
        { id: 'financial_check', name: 'Financial Details Check' },
        { id: 'document_verification', name: 'Documents Verification & Re-upload' },
        { id: 'profile_check', name: 'Profile, Address & Reference Details' },
        { id: 'tvr', name: 'TVR Questionnaire' },
      ],
    },
    {
      id: 'sanction',
      name: 'Sanction',
      laneId: 'los_web',
      systemId: 'los_web_app',
      description: 'Credit assessment, CAM and BSA review, sanction decision and sanction letter.',
      sla: { targetMinutes: 2880, warningMinutes: 2160 },
      activities: [
        { id: 'credit_score', name: 'Internal Credit Score Check' },
        { id: 'bureau_report', name: 'Credit Bureau Report Check' },
        { id: 'foir', name: 'FOIR Analysis' },
        { id: 'tvr_report', name: 'TVR & Report' },
        { id: 'covenants', name: 'Covenant Selection' },
        { id: 'decision', name: 'Sanction Decision' },
        { id: 'sanction_letter', name: 'Sanction Letter Generation' },
      ],
    },
    {
      id: 'loan_confirmation',
      name: 'Loan Confirmation',
      laneId: 'los_web',
      systemId: 'los_web_app',
      description: 'Borrower confirms the loan offer with OTP, chooses the repayment mode and receives the KFS.',
      sla: { targetMinutes: 4320 },
      activities: [
        { id: 'offer_confirmation', name: 'Loan Offer Confirmation' },
        { id: 'otp', name: 'OTP Confirmation' },
        { id: 'repayment_mode', name: 'Repayment Mode & Bank Details' },
        { id: 'kfs', name: 'Key Fact Statement (KFS)' },
        { id: 'document_verification', name: 'Document Verification' },
      ],
    },
    {
      id: 'loan_booking',
      name: 'Loan Booking',
      laneId: 'lms',
      systemId: 'lms',
      description: 'Create the client, book the loan, generate loan documents and trigger e-sign and e-NACH.',
      activities: [
        { id: 'client_creation', name: 'Client Creation & Loan Booking' },
        { id: 'document_generation', name: 'Loan Documents Generation' },
        { id: 'esign_trigger', name: 'e-Sign & e-NACH Mandate Trigger' },
      ],
    },
    {
      id: 'pre_disbursement_check',
      name: 'Pre-Disbursement Check',
      laneId: 'los_web',
      systemId: 'los_web_app',
      description: 'Collect signed agreements, mandates, insurance payment and PDCs before disbursement.',
      sla: { targetMinutes: 2880 },
      activities: [
        { id: 'estamp_esign', name: 'E-stamp & E-sign Initiation' },
        { id: 'mandate_status', name: 'ENACH / E-sign / UPI Mandate Status' },
        { id: 'agreement_upload', name: 'Loan Agreement Physical Sign Upload' },
        { id: 'insurance', name: 'Insurance Payment Collection' },
        { id: 'pdc_collection', name: 'PDC / SPDC Collection' },
      ],
    },
    {
      id: 'pre_disbursement_verification',
      name: 'Pre-Disbursement Document Verification',
      shortName: 'Pre-Disb. Doc Verification',
      laneId: 'los_web',
      systemId: 'los_web_app',
      description: 'Verify e-stamp, mandate, PDC and loan documents, then raise the disbursement request.',
      sla: { targetMinutes: 1440 },
      activities: [
        { id: 'estamp_verification', name: 'E-stamp & E-sign Document Verification' },
        { id: 'mandate_verification', name: 'Mandate Details Verification' },
        { id: 'pdc_verification', name: 'PDC / SPDC Verification' },
        { id: 'documents_verification', name: 'Documents Verification' },
        { id: 'disbursement_request', name: 'Disbursement Request' },
      ],
    },
    {
      id: 'disbursement',
      name: 'Disbursement',
      laneId: 'lms',
      systemId: 'lms',
      description: 'Disburse the loan and transfer funds to the borrower.',
      sla: { targetMinutes: 1440 },
      activities: [
        { id: 'disbursement', name: 'Disbursement' },
        { id: 'fund_transfer', name: 'Fund Transfer' },
      ],
    },
  ],
};
