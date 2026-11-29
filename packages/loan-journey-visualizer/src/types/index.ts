/**
 * Loan Journey Visualizer SDK
 * Public TypeScript Types & Data Contracts
 */

import type React from 'react';

/**
 * Standard business process status values across the loan lifecycle.
 */
export type ProcessStatus = 
  | 'COMPLETED' 
  | 'IN_PROGRESS' 
  | 'PENDING' 
  | 'SENT_BACK' 
  | 'REJECTED';

/**
 * Backward compatibility alias for ProcessStatus.
 */
export type JourneyStatus = ProcessStatus;

/**
 * Definition of a swimlane representing an operational department, role, or automated tier.
 */
export interface SwimlaneDefinition {
  /** Unique swimlane identifier (e.g., 'field_officer', 'credit_manager', 'shared_system') */
  id: string;
  /** Display title for the lane */
  title: string;
  /** Comprehensive description of the lane's role and responsibilities */
  roleDescription: string;
  /** Short badge text (e.g., 'Field Ops', 'Branch Desk', 'Credit Desk') */
  badge: string;
  /** Hex accent color used for lane headers, badges, and accents (e.g., '#10B981') */
  accentColor: string;
  /** Optional border color class or value */
  borderColor?: string;
  /** Optional background tint class or value */
  bgTint?: string;
}

/**
 * Definition of an individual sub-activity or checklist task inside a major journey stage.
 */
export interface ActivityDefinition {
  /** Unique activity identifier (e.g., 'uw_credit_score', 'uw_bureau_report') */
  id: string;
  /** Parent stage identifier referencing an existing StageDefinition.id */
  stageId: string;
  /** Display name of the activity */
  name: string;
  /** Optional abbreviated code */
  shortCode?: string;
  /** Assigned swimlane identifier */
  swimlane: string;
  /** Executing system or application name (e.g., 'los_workflow', 'mobile_app') */
  system: string;
  /** Detailed operational description */
  description: string;
  /** 1-based sequential order within the parent stage */
  order: number;
}

/**
 * Definition of a major milestone or stage in the loan origination journey.
 */
export interface StageDefinition {
  /** Unique stage identifier (e.g., 'lead_creation', 'credit_underwriting') */
  id: string;
  /** Human-readable stage title */
  name: string;
  /** Abbreviated code or label for compact display */
  shortCode: string;
  /** Assigned swimlane identifier */
  swimlane: string;
  /** Default execution system for this stage */
  defaultSystem: string;
  /** Detailed stage description */
  description: string;
  /** 1-based sequential order in the end-to-end journey topology */
  order: number;
  /** Optional list of sub-activities belonging to this stage for progressive disclosure */
  subActivities?: ActivityDefinition[];
  /** Flag indicating whether this stage has backward clarification/rework loop capabilities */
  hasClarificationLoop?: boolean;
}

/**
 * Complete workflow process topology definition.
 */
export interface JourneyDefinition {
  /** Unique definition identifier (e.g., 'retail_msme_lending') */
  id: string;
  /** Human-readable process name */
  name: string;
  /** Process version identifier (e.g., '2026.4') */
  version: string;
  /** Optional description */
  description?: string;
  /** Operational swimlanes ordered from top to bottom */
  swimlanes: SwimlaneDefinition[];
  /** Journey stages in chronological workflow order */
  stages: StageDefinition[];
}

/**
 * Backward compatibility alias for JourneyDefinition.
 */
export type ProcessDefinition = JourneyDefinition;

/**
 * Runtime execution state of an individual sub-activity.
 */
export interface ActivityRuntimeState {
  /** Activity identifier matching ActivityDefinition.id */
  id: string;
  /** Activity display name */
  name?: string;
  /** Current execution status */
  status: ProcessStatus;
  /** Timestamp when work on this activity began */
  startedAt?: string;
  /** Timestamp when this activity finished */
  completedAt?: string;
  /** Officer or user who handled the activity */
  owner?: string;
  /** System where this activity was executed */
  system?: string;
  /** Explanation if the activity is currently waiting or blocked */
  waitingReason?: string;
  /** Preceding step name or code */
  previousStep?: string;
  /** Next anticipated step */
  nextStep?: string;
  /** Free-form audit notes or logs */
  notes?: string;
}

/**
 * Runtime execution state of a major stage.
 */
export interface StageRuntimeState {
  /** Stage identifier matching StageDefinition.id */
  id: string;
  /** Current execution status */
  status: ProcessStatus;
  /** Timestamp when the stage began */
  startedAt?: string;
  /** Timestamp when the stage completed */
  completedAt?: string;
  /** Current or last assigned owner */
  owner?: string;
  /** Primary system used */
  system?: string;
  /** Explanation if the stage is paused or waiting */
  waitingReason?: string;
  /** Preceding stage or milestone */
  previousStep?: string;
  /** Next anticipated stage */
  nextStep?: string;
  /** Audit log notes */
  notes?: string;
  /** Number of times this stage has undergone rework or clarification */
  reworkCount?: number;
  /** Formal justification if the stage was rejected */
  rejectionReason?: string;
}

/**
 * Record of a rework or clarification loop attempt.
 */
export interface ClarificationCycle {
  /** 1-based attempt sequence number */
  attempt: number;
  /** Summary of the request */
  title: string;
  /** When the clarification was requested */
  timestamp: string;
  /** Role or user who requested clarification */
  actor: string;
  /** Business rationale for the return */
  reason: string;
  /** Resolution or borrower response upon resubmission */
  resolution?: string;
  /** State of the clarification request */
  status: 'requested' | 'resubmitted' | 'resolved';
}

/**
 * Runtime instance state for a specific loan application.
 */
export interface JourneyInstance {
  /** Unique execution instance ID */
  instanceId: string;
  /** Business loan application reference (e.g., 'LN-2026-000123') */
  applicationId: string;
  /** Primary borrower or entity name */
  borrowerName?: string;
  /** Loan product category */
  loanProduct?: string;
  /** Loan amount */
  loanAmount?: number;
  /** Currency code or symbol */
  currency?: string;
  /** Branch or office name */
  branchName?: string;
  /** Overall loan processing status */
  overallStatus: ProcessStatus;
  /** Currently active major stage ID */
  currentStageId: string;
  /** Currently active sub-activity ID, if applicable */
  currentActivityId?: string;
  /** High-level progress percentage (0 to 100) */
  progressPercentage?: number;
  /** Last updated human-readable or ISO timestamp */
  lastUpdated?: string;
  /** High-level waiting reason */
  waitingFor?: string;
  /** Previous completed milestone name */
  previousCompletedStep?: string;
  /** Next expected milestone name */
  nextExpectedStep?: string;
  /** Map of stage ID to its runtime state */
  stageInstances: Record<string, StageRuntimeState>;
  /** Map of activity ID to its runtime state */
  activityInstances?: Record<string, ActivityRuntimeState>;
  /**
   * Chronological path of steps executed.
   * Elements can be major stage IDs ("lead_creation") or composite stage/activity tokens ("credit_underwriting:uw_bureau_report").
   */
  actualPath: string[];
  /** Historical clarification or rework loop records */
  clarificationHistory?: ClarificationCycle[];
}

/**
 * Root aggregate payload contract for the Loan Journey Visualizer.
 */
export interface LoanJourneyData {
  /** Schema version identifier. Must be "1.0.0" */
  schemaVersion: '1.0.0';
  /** Workflow topology definition */
  journey: JourneyDefinition;
  /** Execution runtime instance for this loan */
  instance: JourneyInstance;
}

/**
 * Structured validation error returned by the contract validator.
 */
export interface ValidationError {
  /** JSON-path or field identifier where the failure occurred */
  path: string;
  /** Machine-readable error code */
  code: 
    | 'INVALID_SCHEMA_VERSION'
    | 'MISSING_REQUIRED_FIELD'
    | 'INVALID_TYPE'
    | 'INVALID_STATUS'
    | 'DUPLICATE_ID'
    | 'UNRESOLVED_REFERENCE'
    | 'EMPTY_COLLECTION'
    | 'INVALID_PATH_TOKEN';
  /** Human-readable explanation suitable for developer diagnostics (without PII) */
  message: string;
}

/**
 * Result of validating a LoanJourneyData payload.
 */
export interface ValidationResult {
  /** True if the payload strictly satisfies the contract */
  isValid: boolean;
  /** List of all validation errors detected */
  errors: ValidationError[];
}

/**
 * Details modal item representation.
 */
export interface SelectedItemDetails {
  type: 'stage' | 'activity';
  stageDef: StageDefinition;
  activityDef?: ActivityDefinition;
  stageState?: StageRuntimeState;
  activityState?: ActivityRuntimeState;
}

/**
 * Request to move a stage to another swimlane, emitted by drag-and-drop, the keyboard
 * (Alt+ArrowUp / Alt+ArrowDown) or the details panel.
 */
export interface StageMoveEvent {
  stage: StageDefinition;
  fromSwimlaneId: string;
  toSwimlaneId: string;
  /** How the move was requested. */
  source: 'pointer' | 'keyboard' | 'details';
}

/**
 * Public component properties for the LoanJourneyVisualizer React component.
 */
export interface LoanJourneyVisualizerProps {
  /**
   * The complete loan journey data payload, containing both workflow definition
   * and runtime execution state.
   */
  data: LoanJourneyData;

  /**
   * Presentation variant:
   * - 'full': Interactive multi-swimlane canvas with zoom, pan, and curved connectors.
   * - 'compact': Responsive vertical card list ideal for sidebar or narrow containers.
   * - 'auto': Automatically adapts based on container width (< 768px triggers compact).
   * @default 'full'
   */
  variant?: 'full' | 'compact' | 'auto';

  /**
   * Visual theme mode:
   * - 'dark': High-contrast fintech dark canvas (default)
   * - 'light': Clean enterprise light background
   * - 'auto': Follows system prefers-color-scheme
   * @default 'dark'
   */
  theme?: 'dark' | 'light' | 'auto';

  /**
   * Whether the interactive step-by-step path replay feature is enabled.
   * @default true
   */
  replayEnabled?: boolean;

  /**
   * Duration in milliseconds between steps during replay.
   * @default 700
   */
  replaySpeed?: number;

  /**
   * Details presentation mode when a node is clicked:
   * - 'modal': Built-in accessible modal dialog.
   * - 'none': Do not open the internal dialog; rely exclusively on callbacks.
   * @default 'modal'
   */
  detailsMode?: 'modal' | 'none';

  /**
   * Initially selected stage or activity ID upon component mount.
   */
  initialSelectedId?: string;

  /**
   * Callback fired when a major stage card is selected.
   */
  onStageSelect?: (stage: StageDefinition, runtime?: StageRuntimeState) => void;

  /**
   * Enables moving stages between swimlanes (drag-and-drop, Alt+Arrow keys, details panel).
   * Moving is disabled when omitted. The visualizer never mutates `data`: apply the change to
   * your data (ideally synchronously, so the stage animates straight into its new lane) or
   * ignore it to reject the move.
   */
  onStageMove?: (event: StageMoveEvent) => void;

  /**
   * Callback fired when a sub-activity is selected.
   */
  onActivitySelect?: (
    stage: StageDefinition,
    activity: ActivityDefinition,
    runtime?: ActivityRuntimeState
  ) => void;

  /**
   * Callback fired whenever the selection changes or is cleared.
   */
  onSelectionChange?: (selected: SelectedItemDetails | null) => void;

  /**
   * Custom renderer for handling invalid data payloads gracefully.
   */
  errorFallback?: (errors: ValidationError[]) => React.ReactNode;

  /**
   * Additional CSS class name applied to the outer container.
   */
  className?: string;

  /**
   * Optional inline styles for the container.
   */
  style?: React.CSSProperties;

  /**
   * Accessible label for the visualizer region.
   * @default 'Loan Journey Process Visualizer'
   */
  ariaLabel?: string;
}
