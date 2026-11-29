import { describe, it, expect } from 'vitest';
import { validateLoanJourneyData } from '../src/schema/validator';
import {
  validStandardJourney,
  validSentBackJourney,
  validRejectedJourney,
  validMinimalJourney,
} from '../src/fixtures';

describe('Loan Journey Contract Validator', () => {
  it('validates a standard in-progress journey successfully', () => {
    const result = validateLoanJourneyData(validStandardJourney);
    expect(result.isValid).toBe(true);
    expect(result.errors).toHaveLength(0);
  });

  it('validates a sent-back journey with clarification loops successfully', () => {
    const result = validateLoanJourneyData(validSentBackJourney);
    expect(result.isValid).toBe(true);
    expect(result.errors).toHaveLength(0);
  });

  it('validates a rejected journey successfully', () => {
    const result = validateLoanJourneyData(validRejectedJourney);
    expect(result.isValid).toBe(true);
    expect(result.errors).toHaveLength(0);
  });

  it('validates a minimal 2-stage journey successfully', () => {
    const result = validateLoanJourneyData(validMinimalJourney);
    expect(result.isValid).toBe(true);
    expect(result.errors).toHaveLength(0);
  });

  it('rejects null and non-object inputs', () => {
    expect(validateLoanJourneyData(null).isValid).toBe(false);
    expect(validateLoanJourneyData(undefined).isValid).toBe(false);
    expect(validateLoanJourneyData('random string').isValid).toBe(false);
    expect(validateLoanJourneyData([]).isValid).toBe(false);
  });

  it('rejects missing or unsupported schemaVersion', () => {
    const noVersion = { ...validMinimalJourney, schemaVersion: undefined };
    const res1 = validateLoanJourneyData(noVersion);
    expect(res1.isValid).toBe(false);
    expect(res1.errors.some((e) => e.code === 'MISSING_REQUIRED_FIELD')).toBe(true);

    const badVersion = { ...validMinimalJourney, schemaVersion: '2.0.0' };
    const res2 = validateLoanJourneyData(badVersion);
    expect(res2.isValid).toBe(false);
    expect(res2.errors.some((e) => e.code === 'INVALID_SCHEMA_VERSION')).toBe(true);
  });

  it('rejects empty swimlanes or stages collections', () => {
    const emptyLanes = JSON.parse(JSON.stringify(validMinimalJourney));
    emptyLanes.journey.swimlanes = [];
    const res1 = validateLoanJourneyData(emptyLanes);
    expect(res1.isValid).toBe(false);
    expect(res1.errors.some((e) => e.code === 'EMPTY_COLLECTION')).toBe(true);

    const emptyStages = JSON.parse(JSON.stringify(validMinimalJourney));
    emptyStages.journey.stages = [];
    const res2 = validateLoanJourneyData(emptyStages);
    expect(res2.isValid).toBe(false);
    expect(res2.errors.some((e) => e.code === 'EMPTY_COLLECTION')).toBe(true);
  });

  it('detects duplicate swimlane and stage IDs', () => {
    const dupLanes = JSON.parse(JSON.stringify(validMinimalJourney));
    dupLanes.journey.swimlanes.push({
      id: 'ops', // duplicate
      title: 'Duplicate Ops',
      roleDescription: 'test',
      badge: 'Dup',
      accentColor: '#123456',
    });
    const res1 = validateLoanJourneyData(dupLanes);
    expect(res1.isValid).toBe(false);
    expect(res1.errors.some((e) => e.code === 'DUPLICATE_ID')).toBe(true);

    const dupStages = JSON.parse(JSON.stringify(validMinimalJourney));
    dupStages.journey.stages.push({
      id: 'stage_init', // duplicate
      name: 'Dup Init',
      shortCode: 'DUP',
      swimlane: 'ops',
      defaultSystem: 'web_portal',
      description: 'test',
      order: 3,
    });
    const res2 = validateLoanJourneyData(dupStages);
    expect(res2.isValid).toBe(false);
    expect(res2.errors.some((e) => e.code === 'DUPLICATE_ID')).toBe(true);
  });

  it('detects unresolved swimlane references in stages', () => {
    const badLaneStage = JSON.parse(JSON.stringify(validMinimalJourney));
    badLaneStage.journey.stages[0].swimlane = 'non_existent_lane';
    const res = validateLoanJourneyData(badLaneStage);
    expect(res.isValid).toBe(false);
    expect(res.errors.some((e) => e.code === 'UNRESOLVED_REFERENCE')).toBe(true);
  });

  it('detects invalid status values', () => {
    const badStatus = JSON.parse(JSON.stringify(validMinimalJourney));
    badStatus.instance.overallStatus = 'UNKNOWN_STATUS';
    const res1 = validateLoanJourneyData(badStatus);
    expect(res1.isValid).toBe(false);
    expect(res1.errors.some((e) => e.code === 'INVALID_STATUS')).toBe(true);

    const badStageStatus = JSON.parse(JSON.stringify(validMinimalJourney));
    badStageStatus.instance.stageInstances['stage_init'].status = 'INVALID_STAGE_STATUS';
    const res2 = validateLoanJourneyData(badStageStatus);
    expect(res2.isValid).toBe(false);
    expect(res2.errors.some((e) => e.code === 'INVALID_STATUS')).toBe(true);
  });

  it('detects unresolved currentStageId and currentActivityId', () => {
    const badCurrent = JSON.parse(JSON.stringify(validMinimalJourney));
    badCurrent.instance.currentStageId = 'unknown_stage_id';
    const res = validateLoanJourneyData(badCurrent);
    expect(res.isValid).toBe(false);
    expect(res.errors.some((e) => e.code === 'UNRESOLVED_REFERENCE')).toBe(true);
  });

  it('detects invalid tokens in actualPath', () => {
    const badPath = JSON.parse(JSON.stringify(validMinimalJourney));
    badPath.instance.actualPath.push('unknown_stage_token');
    const res1 = validateLoanJourneyData(badPath);
    expect(res1.isValid).toBe(false);
    expect(res1.errors.some((e) => e.code === 'UNRESOLVED_REFERENCE')).toBe(true);

    const badSubToken = JSON.parse(JSON.stringify(validStandardJourney));
    badSubToken.instance.actualPath.push('credit_underwriting:non_existent_act');
    const res2 = validateLoanJourneyData(badSubToken);
    expect(res2.isValid).toBe(false);
    expect(res2.errors.some((e) => e.code === 'UNRESOLVED_REFERENCE')).toBe(true);
  });
});
