import './styles/index.css';

// Components
export { LoanJourneyVisualizer } from './components/LoanJourneyVisualizer';
export { JourneyTimeline, type JourneyTimelineProps } from './components/companions/JourneyTimeline';
export { JourneyInsights, type JourneyInsightsProps } from './components/companions/JourneyInsights';
export { JourneyStatusSummary, type JourneyStatusSummaryProps } from './components/companions/JourneyStatusSummary';
export type {
  ActivitySelectInfo,
  CommonProps,
  JourneySelection,
  JourneyVariant,
  JourneyVisualizerHandle,
  LoanJourneyVisualizerProps,
  ReplayConfig,
  ReplayInfo,
  StageSelectInfo,
} from './components/types';
export type { ThemeMode } from './components/shared/Root';
export type { MotionPreference } from './hooks/useReducedMotion';

// Contract, validation and headless helpers (also available React-free from `/core`)
export * from './core/index';
