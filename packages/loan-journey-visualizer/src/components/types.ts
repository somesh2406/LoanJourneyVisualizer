import type { CSSProperties, ReactNode } from 'react';
import type { ActivityDefinition, ActivityState, JourneyData, ReworkCycle, StageDefinition, StageState, StatusId } from '../core/contract/types';
import type { ReplayPhase } from '../core/replay/replay';
import type { ValidationIssue, ValidationResult } from '../core/validation/validate';
import type { MotionPreference } from '../hooks/useReducedMotion';
import type { ThemeMode } from './shared/Root';

/** What is selected in the journey. */
export type JourneySelection =
  | { kind: 'stage'; stageId: string }
  | { kind: 'activity'; stageId: string; activityId: string }
  /** A stage's rework history (opens the stage details on its Rework tab). */
  | { kind: 'rework'; stageId: string; cycleId?: string };

/** Payload of `onStageSelect`. */
export interface StageSelectInfo {
  stageId: string;
  name: string;
  laneId: string;
  status: StatusId;
  statusLabel: string;
  isCurrent: boolean;
  /** Number of execution attempts recorded in events (0 = never executed). */
  attempts: number;
  reworkCycles: ReworkCycle[];
  definition: StageDefinition;
  state?: StageState;
}

/** Payload of `onActivitySelect`. */
export interface ActivitySelectInfo {
  stageId: string;
  activityId: string;
  name: string;
  status: StatusId;
  statusLabel: string;
  isCurrent: boolean;
  attempts: number;
  definition: ActivityDefinition;
  state?: ActivityState;
}

/** Reported through `onReplayChange`. */
export interface ReplayInfo {
  phase: ReplayPhase;
  /** 0-based step; -1 when idle. */
  index: number;
  total: number;
  speed: number;
  eventId?: string;
}

export interface ReplayConfig {
  /** Base dwell time per event at 1× (ms). Default 1400. */
  stepMs?: number;
  /** Initial speed multiplier (0.5, 1, 2 or 4 in the UI). Default 1. */
  speed?: number;
  /** Start the replay as soon as the journey mounts. Default false. */
  autoPlay?: boolean;
  /** Move the camera to each step. Default true. */
  followCamera?: boolean;
}

/** Props shared by every SDK component. */
export interface CommonProps {
  /** Journey payload. Validated on every change; invalid payloads render an error state. */
  data: JourneyData;
  /** Colour theme. `auto` follows `prefers-color-scheme`. Default `dark`. */
  theme?: ThemeMode;
  /** BCP 47 locale for dates and money. Defaults to the browser locale. */
  locale?: string;
  /** IANA time zone used to display timestamps. Defaults to the browser time zone. */
  timeZone?: string;
  /**
   * Evaluation time for running durations and SLA (e.g. "as of" a report). Defaults to the
   * current time. Pass a fixed value for deterministic rendering.
   */
  now?: Date | number | string;
  /** Motion preference. `system` follows `prefers-reduced-motion`. Default `system`. */
  motion?: MotionPreference;
  className?: string;
  style?: CSSProperties;
  /** Rendered instead of the built-in error state when the payload is invalid. */
  errorFallback?: ReactNode | ((issues: ValidationIssue[]) => ReactNode);
  /** Called once per invalid payload. */
  onValidationError?: (result: ValidationResult) => void;
}

export type JourneyVariant = 'full' | 'card' | 'compact' | 'auto';

export interface LoanJourneyVisualizerProps extends CommonProps {
  /**
   * - `full`: interactive swimlane canvas (default)
   * - `card`: compact summary card for dashboards, with an "open journey" action
   * - `compact`: vertical journey for narrow containers
   * - `auto`: `compact` when the container is narrower than `compactBelow`, else `full`
   */
  variant?: JourneyVariant;
  /** Container width (px) under which `variant="auto"` uses the compact layout. Default 640. */
  compactBelow?: number;
  /** Height of the full canvas (CSS length or px). Default 640. */
  height?: number | string;
  /** Accessible name of the visualization. Defaults to the context title or process name. */
  ariaLabel?: string;

  // Canvas
  /** Initially expanded stages. Default `current` (the current stage, if it has activities). */
  defaultExpanded?: 'all' | 'none' | 'current' | string[];
  /** Initial camera. `current` centres the current stage; `fit` shows the whole journey. Default `current`. */
  initialView?: 'current' | 'fit';
  /** Show the context/progress header above the canvas. Default true. */
  showHeader?: boolean;
  showMinimap?: boolean;
  showLegend?: boolean;

  // Replay
  /** Enables replay controls. Default true. */
  replayEnabled?: boolean;
  replay?: ReplayConfig;
  onReplayChange?: (info: ReplayInfo) => void;

  // Selection & details
  /** `modal`: built-in details dialog on selection. `none`: selection only (host renders details). Default `modal`. */
  detailsMode?: 'modal' | 'none';
  /** Controlled selection. When it changes from outside, the canvas brings the item into view. */
  selection?: JourneySelection | null;
  defaultSelection?: JourneySelection | null;
  onSelectionChange?: (selection: JourneySelection | null) => void;
  onStageSelect?: (stage: StageSelectInfo) => void;
  onActivitySelect?: (activity: ActivitySelectInfo) => void;

  // Card variant
  /**
   * Card variant "Open journey" action. When omitted, the card opens the full journey in a
   * built-in full-screen dialog.
   */
  onOpenFullView?: () => void;
}

/** Imperative handle (`ref`) of `LoanJourneyVisualizer` (full variant). */
export interface JourneyVisualizerHandle {
  fitToView(): void;
  /** Brings a stage (or one of its activities) into view. */
  focus(selection: JourneySelection): void;
  zoomTo(zoom: number): void;
  expandAll(): void;
  collapseAll(): void;
  openDetails(selection: JourneySelection): void;
  closeDetails(): void;
  replay: {
    play(): void;
    pause(): void;
    restart(): void;
    stop(): void;
    next(): void;
    previous(): void;
    seek(index: number): void;
    setSpeed(speed: number): void;
  };
}
