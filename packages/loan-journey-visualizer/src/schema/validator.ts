import { LoanJourneyData, ProcessStatus, ValidationError, ValidationResult } from '../types';

const VALID_STATUSES: Set<ProcessStatus> = new Set([
  'COMPLETED',
  'IN_PROGRESS',
  'PENDING',
  'SENT_BACK',
  'REJECTED',
]);

/**
 * Validates an incoming data object against the LoanJourneyData contract.
 * Returns a ValidationResult with actionable, PII-free diagnostics.
 */
export function validateLoanJourneyData(input: unknown): ValidationResult {
  const errors: ValidationError[] = [];

  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return {
      isValid: false,
      errors: [
        {
          path: '',
          code: 'INVALID_TYPE',
          message: 'The journey data root payload must be a non-null object.',
        },
      ],
    };
  }

  const data = input as Partial<LoanJourneyData>;

  // 1. schemaVersion validation
  if (!data.schemaVersion) {
    errors.push({
      path: 'schemaVersion',
      code: 'MISSING_REQUIRED_FIELD',
      message: 'Missing required field: schemaVersion.',
    });
  } else if (data.schemaVersion !== '1.0.0') {
    errors.push({
      path: 'schemaVersion',
      code: 'INVALID_SCHEMA_VERSION',
      message: `Unsupported schemaVersion "${String(data.schemaVersion)}". Expected "1.0.0".`,
    });
  }

  // 2. Journey definition validation
  if (!data.journey || typeof data.journey !== 'object' || Array.isArray(data.journey)) {
    errors.push({
      path: 'journey',
      code: 'MISSING_REQUIRED_FIELD',
      message: 'Missing required object: journey definition.',
    });
  } else {
    const journey = data.journey;
    if (!journey.id || typeof journey.id !== 'string') {
      errors.push({
        path: 'journey.id',
        code: 'MISSING_REQUIRED_FIELD',
        message: 'Journey definition must have a valid string id.',
      });
    }
    if (!journey.name || typeof journey.name !== 'string') {
      errors.push({
        path: 'journey.name',
        code: 'MISSING_REQUIRED_FIELD',
        message: 'Journey definition must have a valid string name.',
      });
    }
    if (!journey.version || typeof journey.version !== 'string') {
      errors.push({
        path: 'journey.version',
        code: 'MISSING_REQUIRED_FIELD',
        message: 'Journey definition must have a valid string version.',
      });
    }

    // Swimlanes check
    const swimlaneIds = new Set<string>();
    if (!Array.isArray(journey.swimlanes) || journey.swimlanes.length === 0) {
      errors.push({
        path: 'journey.swimlanes',
        code: 'EMPTY_COLLECTION',
        message: 'journey.swimlanes must be a non-empty array of swimlane definitions.',
      });
    } else {
      journey.swimlanes.forEach((lane, idx) => {
        const lanePath = `journey.swimlanes[${idx}]`;
        if (!lane.id || typeof lane.id !== 'string') {
          errors.push({
            path: `${lanePath}.id`,
            code: 'MISSING_REQUIRED_FIELD',
            message: 'Swimlane definition must have a valid string id.',
          });
        } else if (swimlaneIds.has(lane.id)) {
          errors.push({
            path: `${lanePath}.id`,
            code: 'DUPLICATE_ID',
            message: `Duplicate swimlane id "${lane.id}" encountered.`,
          });
        } else {
          swimlaneIds.add(lane.id);
        }

        if (!lane.title || typeof lane.title !== 'string') {
          errors.push({
            path: `${lanePath}.title`,
            code: 'MISSING_REQUIRED_FIELD',
            message: `Swimlane "${lane.id || idx}" must have a title.`,
          });
        }
        if (!lane.accentColor || typeof lane.accentColor !== 'string') {
          errors.push({
            path: `${lanePath}.accentColor`,
            code: 'MISSING_REQUIRED_FIELD',
            message: `Swimlane "${lane.id || idx}" must have an accentColor.`,
          });
        }
      });
    }

    // Stages & Sub-activities check
    const stageIds = new Set<string>();
    const activityIds = new Set<string>();

    if (!Array.isArray(journey.stages) || journey.stages.length === 0) {
      errors.push({
        path: 'journey.stages',
        code: 'EMPTY_COLLECTION',
        message: 'journey.stages must be a non-empty array of stage definitions.',
      });
    } else {
      journey.stages.forEach((stage, idx) => {
        const stagePath = `journey.stages[${idx}]`;
        if (!stage.id || typeof stage.id !== 'string') {
          errors.push({
            path: `${stagePath}.id`,
            code: 'MISSING_REQUIRED_FIELD',
            message: 'Stage definition must have a valid string id.',
          });
        } else if (stageIds.has(stage.id)) {
          errors.push({
            path: `${stagePath}.id`,
            code: 'DUPLICATE_ID',
            message: `Duplicate stage id "${stage.id}" encountered.`,
          });
        } else {
          stageIds.add(stage.id);
        }

        if (!stage.name || typeof stage.name !== 'string') {
          errors.push({
            path: `${stagePath}.name`,
            code: 'MISSING_REQUIRED_FIELD',
            message: `Stage "${stage.id || idx}" must have a valid name.`,
          });
        }

        if (!stage.swimlane || !swimlaneIds.has(stage.swimlane)) {
          errors.push({
            path: `${stagePath}.swimlane`,
            code: 'UNRESOLVED_REFERENCE',
            message: `Stage "${stage.id || idx}" references unknown swimlane "${stage.swimlane}".`,
          });
        }

        if (typeof stage.order !== 'number' || stage.order < 1) {
          errors.push({
            path: `${stagePath}.order`,
            code: 'INVALID_TYPE',
            message: `Stage "${stage.id || idx}" must have a positive integer order.`,
          });
        }

        // Sub-activities
        if (stage.subActivities) {
          if (!Array.isArray(stage.subActivities)) {
            errors.push({
              path: `${stagePath}.subActivities`,
              code: 'INVALID_TYPE',
              message: `subActivities for stage "${stage.id}" must be an array.`,
            });
          } else {
            stage.subActivities.forEach((act, actIdx) => {
              const actPath = `${stagePath}.subActivities[${actIdx}]`;
              if (!act.id || typeof act.id !== 'string') {
                errors.push({
                  path: `${actPath}.id`,
                  code: 'MISSING_REQUIRED_FIELD',
                  message: `Activity in stage "${stage.id}" must have a valid string id.`,
                });
              } else if (activityIds.has(act.id)) {
                errors.push({
                  path: `${actPath}.id`,
                  code: 'DUPLICATE_ID',
                  message: `Duplicate activity id "${act.id}" encountered.`,
                });
              } else {
                activityIds.add(act.id);
              }

              if (act.stageId !== stage.id) {
                errors.push({
                  path: `${actPath}.stageId`,
                  code: 'UNRESOLVED_REFERENCE',
                  message: `Activity "${act.id}" has stageId "${act.stageId}" which does not match parent stage "${stage.id}".`,
                });
              }

              if (!act.swimlane || !swimlaneIds.has(act.swimlane)) {
                errors.push({
                  path: `${actPath}.swimlane`,
                  code: 'UNRESOLVED_REFERENCE',
                  message: `Activity "${act.id}" references unknown swimlane "${act.swimlane}".`,
                });
              }
            });
          }
        }
      });
    }

    // 3. Journey instance validation
    if (!data.instance || typeof data.instance !== 'object' || Array.isArray(data.instance)) {
      errors.push({
        path: 'instance',
        code: 'MISSING_REQUIRED_FIELD',
        message: 'Missing required object: instance runtime data.',
      });
    } else {
      const inst = data.instance;

      if (!inst.instanceId || typeof inst.instanceId !== 'string') {
        errors.push({
          path: 'instance.instanceId',
          code: 'MISSING_REQUIRED_FIELD',
          message: 'Instance must have a valid string instanceId.',
        });
      }

      if (!inst.applicationId || typeof inst.applicationId !== 'string') {
        errors.push({
          path: 'instance.applicationId',
          code: 'MISSING_REQUIRED_FIELD',
          message: 'Instance must have a valid string applicationId.',
        });
      }

      if (!inst.overallStatus || !VALID_STATUSES.has(inst.overallStatus)) {
        errors.push({
          path: 'instance.overallStatus',
          code: 'INVALID_STATUS',
          message: `Invalid overallStatus "${String(inst.overallStatus)}". Expected one of: ${Array.from(VALID_STATUSES).join(', ')}.`,
        });
      }

      if (!inst.currentStageId || typeof inst.currentStageId !== 'string') {
        errors.push({
          path: 'instance.currentStageId',
          code: 'MISSING_REQUIRED_FIELD',
          message: 'Instance must have a valid string currentStageId.',
        });
      } else if (!stageIds.has(inst.currentStageId)) {
        errors.push({
          path: 'instance.currentStageId',
          code: 'UNRESOLVED_REFERENCE',
          message: `currentStageId "${inst.currentStageId}" does not exist in journey definition stages.`,
        });
      }

      if (inst.currentActivityId) {
        if (!activityIds.has(inst.currentActivityId)) {
          errors.push({
            path: 'instance.currentActivityId',
            code: 'UNRESOLVED_REFERENCE',
            message: `currentActivityId "${inst.currentActivityId}" does not exist in journey subActivities.`,
          });
        }
      }

      // Stage runtime instances map
      if (!inst.stageInstances || typeof inst.stageInstances !== 'object' || Array.isArray(inst.stageInstances)) {
        errors.push({
          path: 'instance.stageInstances',
          code: 'MISSING_REQUIRED_FIELD',
          message: 'Instance must contain a stageInstances map.',
        });
      } else {
        for (const [stId, state] of Object.entries(inst.stageInstances)) {
          if (!stageIds.has(stId)) {
            errors.push({
              path: `instance.stageInstances["${stId}"]`,
              code: 'UNRESOLVED_REFERENCE',
              message: `stageInstances key "${stId}" is not defined in journey stages.`,
            });
          }
          if (!state || !VALID_STATUSES.has(state.status)) {
            errors.push({
              path: `instance.stageInstances["${stId}"].status`,
              code: 'INVALID_STATUS',
              message: `Invalid status "${String(state?.status)}" for stageInstance "${stId}".`,
            });
          }
        }
      }

      // Activity runtime instances map (optional)
      if (inst.activityInstances && typeof inst.activityInstances === 'object' && !Array.isArray(inst.activityInstances)) {
        for (const [actId, state] of Object.entries(inst.activityInstances)) {
          if (!activityIds.has(actId)) {
            errors.push({
              path: `instance.activityInstances["${actId}"]`,
              code: 'UNRESOLVED_REFERENCE',
              message: `activityInstances key "${actId}" is not defined in journey subActivities.`,
            });
          }
          if (!state || !VALID_STATUSES.has(state.status)) {
            errors.push({
              path: `instance.activityInstances["${actId}"].status`,
              code: 'INVALID_STATUS',
              message: `Invalid status "${String(state?.status)}" for activityInstance "${actId}".`,
            });
          }
        }
      }

      // actualPath
      if (!Array.isArray(inst.actualPath)) {
        errors.push({
          path: 'instance.actualPath',
          code: 'MISSING_REQUIRED_FIELD',
          message: 'instance.actualPath must be an array of step tokens.',
        });
      } else {
        inst.actualPath.forEach((token, pIdx) => {
          if (typeof token !== 'string') {
            errors.push({
              path: `instance.actualPath[${pIdx}]`,
              code: 'INVALID_PATH_TOKEN',
              message: `Path token at index ${pIdx} must be a string.`,
            });
            return;
          }

          if (token.includes(':')) {
            const [stId, actId] = token.split(':');
            if (!stageIds.has(stId) || !activityIds.has(actId)) {
              errors.push({
                path: `instance.actualPath[${pIdx}]`,
                code: 'UNRESOLVED_REFERENCE',
                message: `Path token "${token}" references unknown stage "${stId}" or activity "${actId}".`,
              });
            }
          } else {
            if (!stageIds.has(token)) {
              errors.push({
                path: `instance.actualPath[${pIdx}]`,
                code: 'UNRESOLVED_REFERENCE',
                message: `Path token "${token}" does not match any stage ID.`,
              });
            }
          }
        });
      }
    }
  }

  return {
    isValid: errors.length === 0,
    errors,
  };
}
