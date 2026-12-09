/**
 * Headless entry: `@loan-journey-visualizer/sdk/core`.
 * The contract types, validation and the derived model/metrics, with no React and no CSS.
 * Safe to import in server code (Node, edge runtimes, React Server Components).
 */
// Contract
export * from './contract/types';
export {
  validateJourneyData,
  assertJourneyData,
  JourneyValidationError,
  CURRENT_SCHEMA_VERSION,
  SUPPORTED_SCHEMA_MAJOR,
  type ValidationCode,
  type ValidationIssue,
  type ValidationResult,
} from './validation/validate';
export { BUILT_IN_STATUSES, type ResolvedStatus } from './status/status';

// Headless helpers (for custom UIs and server-side summaries)
export { buildJourneyModel, type JourneyModel, type StageModel, type ActivityModel, type EventModel, type EdgeModel, type ReworkCycleModel } from './model/model';
export { computeJourneyMetrics, type JourneyMetrics, type StageMetrics, type DurationMetric, type SlaMetric } from './metrics/metrics';
