/**
 * Loan Journey Visualizer SDK
 * Production-ready React visualizer for end-to-end loan application lifecycles.
 */

// Public Components
export { LoanJourneyVisualizer } from './components/LoanJourneyVisualizer';
export { JourneyCanvas } from './components/JourneyCanvas';
export { CompactJourneyView } from './components/CompactJourneyView';
export { Toolbar } from './components/Toolbar';
// export { Legend } from './components/Legend';
export { DetailsModal } from './components/DetailsModal';

// Validation & Schemas
export { validateLoanJourneyData } from './schema/validator';
export { default as journeySchema } from './schema/journeySchema.json';

// Layout & Replay Utilities
export { LayoutEngine, DEFAULT_LAYOUT } from './layout/layoutEngine';
export { useReplayController } from './hooks/useReplayController';
export { useContainerDimensions } from './hooks/useContainerDimensions';

// Types
export type {
  ProcessStatus,
  JourneyStatus,
  SwimlaneDefinition,
  ActivityDefinition,
  StageDefinition,
  JourneyDefinition,
  ProcessDefinition,
  StageRuntimeState,
  ActivityRuntimeState,
  ClarificationCycle,
  JourneyInstance,
  LoanJourneyData,
  ValidationError,
  ValidationResult,
  SelectedItemDetails,
  LoanJourneyVisualizerProps,
  StageMoveEvent,
} from './types';

// Fixtures
export {
  standardProcessDefinition,
  validStandardJourney,
  validSentBackJourney,
  validRejectedJourney,
  validMinimalJourney,
} from './fixtures';
