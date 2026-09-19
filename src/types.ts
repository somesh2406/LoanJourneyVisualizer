export type ProcessStatus = 
  | 'COMPLETED' 
  | 'IN_PROGRESS' 
  | 'PENDING' 
  | 'SENT_BACK' 
  | 'REJECTED';

export type SwimlaneId = 
  | 'field_officer' 
  | 'branch_manager' 
  | 'credit_manager' 
  | 'shared_system';

export type SystemId = 
  | 'mobile_app' 
  | 'los_web' 
  | 'los_workflow' 
  | 'lms' 
  | 'esign_service' 
  | 'banking_gateway';

export interface SwimlaneDefinition {
  id: SwimlaneId;
  title: string;
  roleDescription: string;
  badge: string;
  accentColor: string;
  borderColor: string;
  bgTint: string;
}

export interface SystemDefinition {
  id: SystemId;
  name: string;
  shortName: string;
  category: string;
  description: string;
  colorClass: string;
}

export interface ActivityDefinition {
  id: string;
  stageId: string;
  name: string;
  shortCode?: string;
  swimlane: SwimlaneId;
  system: SystemId;
  description: string;
  order: number;
}

export interface StageDefinition {
  id: string;
  name: string;
  shortCode: string;
  swimlane: SwimlaneId;
  defaultSystem: SystemId;
  description: string;
  order: number;
  subActivities?: ActivityDefinition[];
  hasClarificationLoop?: boolean;
}

export interface ProcessDefinition {
  name: string;
  version: string;
  swimlanes: SwimlaneDefinition[];
  stages: StageDefinition[];
}

export interface ActivityRuntimeState {
  id: string;
  name: string;
  status: ProcessStatus;
  startedAt?: string;
  completedAt?: string;
  owner: string;
  system: string;
  waitingReason?: string;
  previousStep?: string;
  nextStep?: string;
  notes?: string;
}

export interface StageRuntimeState {
  id: string;
  status: ProcessStatus;
  startedAt?: string;
  completedAt?: string;
  owner: string;
  system: string;
  waitingReason?: string;
  previousStep?: string;
  nextStep?: string;
  notes?: string;
  reworkCount?: number;
  rejectionReason?: string;
}

export interface TimelineEvent {
  id: string;
  timestamp: string;
  title: string;
  stageId: string;
  status: ProcessStatus;
  description?: string;
  actor: string;
  system: string;
  isRework?: boolean;
  attemptNumber?: number;
}

export interface ClarificationCycle {
  attempt: number;
  title: string;
  timestamp: string;
  actor: string;
  reason: string;
  resolution?: string;
  status: 'requested' | 'resubmitted' | 'resolved';
}

export interface LoanApplication {
  applicationId: string;
  borrowerName: string;
  loanProduct: string;
  loanAmount: number;
  currency: string;
  branchName: string;
  overallStatus: ProcessStatus;
  currentStageId: string;
  currentActivityId?: string;
  progressPercentage: number;
  lastUpdated: string;
  waitingFor: string;
  previousCompletedStep: string;
  nextExpectedStep: string;
  stageInstances: Record<string, StageRuntimeState>;
  activityInstances: Record<string, ActivityRuntimeState>;
  timeline: TimelineEvent[];
  clarificationHistory?: ClarificationCycle[];
  actualPath: string[];
}

export type ViewMode = 'journey' | 'system';
