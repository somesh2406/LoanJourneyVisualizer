import React from 'react';
import { 
  StageDefinition, 
  ActivityDefinition, 
  StageRuntimeState, 
  ActivityRuntimeState, 
  ProcessStatus,
  LoanApplication
} from '../types';
import { 
  X, 
  Clock, 
  CheckCircle2, 
  AlertCircle, 
  RotateCcw, 
  XCircle, 
  User, 
  Server, 
  Hourglass, 
  ArrowLeft, 
  ArrowRight, 
  ShieldCheck, 
  FileCheck,
  Calendar,
  Layers
} from 'lucide-react';

interface SelectedItem {
  type: 'stage' | 'activity';
  stageDef: StageDefinition;
  activityDef?: ActivityDefinition;
  stageState?: StageRuntimeState;
  activityState?: ActivityRuntimeState;
}

interface ActivityDetailsDrawerProps {
  selectedItem: SelectedItem | null;
  onClose: () => void;
  application: LoanApplication;
}

export const ActivityDetailsDrawer: React.FC<ActivityDetailsDrawerProps> = ({
  selectedItem,
  onClose,
  application,
}) => {
  if (!selectedItem) return null;

  const isStage = selectedItem.type === 'stage';
  const name = isStage ? selectedItem.stageDef.name : selectedItem.activityDef?.name || '';
  const description = isStage ? selectedItem.stageDef.description : selectedItem.activityDef?.description || '';
  
  const status: ProcessStatus = isStage 
    ? selectedItem.stageState?.status || 'PENDING'
    : selectedItem.activityState?.status || 'PENDING';

  const owner = isStage 
    ? selectedItem.stageState?.owner || 'Assigned Business Role'
    : selectedItem.activityState?.owner || selectedItem.stageState?.owner || 'Role Officer';

  const system = isStage 
    ? selectedItem.stageState?.system || selectedItem.stageDef.defaultSystem
    : selectedItem.activityState?.system || selectedItem.activityDef?.system || 'Core System';

  const startedTime = isStage 
    ? selectedItem.stageState?.startedAt 
    : selectedItem.activityState?.startedAt;

  const completedTime = isStage 
    ? selectedItem.stageState?.completedAt 
    : selectedItem.activityState?.completedAt;

  const waitingReason = isStage 
    ? selectedItem.stageState?.waitingReason 
    : selectedItem.activityState?.waitingReason;

  const previousStep = isStage
    ? selectedItem.stageState?.previousStep
    : selectedItem.activityState?.previousStep;

  const nextStep = isStage
    ? selectedItem.stageState?.nextStep
    : selectedItem.activityState?.nextStep;

  const notes = isStage
    ? selectedItem.stageState?.notes
    : selectedItem.activityState?.notes;

  const rejectionReason = isStage ? selectedItem.stageState?.rejectionReason : undefined;

  const getStatusBadge = (st: ProcessStatus) => {
    switch (st) {
      case 'COMPLETED':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 border border-emerald-200">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
            COMPLETED
          </span>
        );
      case 'IN_PROGRESS':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-blue-100 text-blue-800 border border-blue-200">
            <Clock className="w-3.5 h-3.5 text-blue-600 animate-spin" />
            IN PROGRESS
          </span>
        );
      case 'SENT_BACK':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-100 text-amber-900 border border-amber-300">
            <RotateCcw className="w-3.5 h-3.5 text-amber-700" />
            SENT BACK / CLARIFICATION
          </span>
        );
      case 'REJECTED':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-rose-100 text-rose-800 border border-rose-200">
            <XCircle className="w-3.5 h-3.5 text-rose-600" />
            REJECTED
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-600 border border-slate-200">
            <AlertCircle className="w-3.5 h-3.5" />
            PENDING
          </span>
        );
    }
  };

  return (
    <div 
      id="activity-details-drawer"
      className="fixed inset-y-0 right-0 z-50 w-full max-w-md bg-white shadow-2xl border-l border-slate-200 flex flex-col transform transition-all duration-300 animate-in slide-in-from-right"
    >
      {/* Drawer Header */}
      <div className="bg-slate-900 text-white p-5 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center font-bold text-white">
            {isStage ? <Layers className="w-4 h-4" /> : <FileCheck className="w-4 h-4" />}
          </div>
          <div>
            <div className="text-[10px] uppercase font-bold tracking-wider text-slate-400">
              {isStage ? 'Major Journey Stage' : 'Sub-Activity Details'}
            </div>
            <h3 className="font-semibold text-base text-white truncate max-w-[280px]">
              {name}
            </h3>
          </div>
        </div>
        <button
          onClick={onClose}
          className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800 transition-colors"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Content Body */}
      <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs">
        
        {/* Status & Overview */}
        <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 flex items-center justify-between">
          <div>
            <span className="text-slate-500 font-medium block text-[11px] mb-1">Execution Status:</span>
            {getStatusBadge(status)}
          </div>
          <div className="text-right">
            <span className="text-slate-500 font-medium block text-[11px] mb-0.5">Context ID:</span>
            <span className="font-mono text-slate-700 font-semibold text-xs">
              {isStage ? selectedItem.stageDef.id : selectedItem.activityDef?.id}
            </span>
          </div>
        </div>

        {/* Description */}
        <div className="space-y-1">
          <span className="font-semibold text-slate-700 uppercase tracking-wider text-[10px]">Description</span>
          <p className="text-slate-600 leading-relaxed bg-white p-3 rounded-lg border border-slate-200">
            {description}
          </p>
        </div>

        {/* Primary Metadata Attributes */}
        <div className="grid grid-cols-2 gap-3">
          <div className="bg-slate-50 p-3 rounded-lg border border-slate-200">
            <span className="text-[10px] text-slate-500 uppercase font-semibold block">Business Owner / Role</span>
            <div className="font-semibold text-slate-900 flex items-center gap-1.5 mt-1">
              <User className="w-3.5 h-3.5 text-blue-600 shrink-0" />
              <span className="truncate">{owner}</span>
            </div>
          </div>

          <div className="bg-slate-50 p-3 rounded-lg border border-slate-200">
            <span className="text-[10px] text-slate-500 uppercase font-semibold block">Application / System</span>
            <div className="font-semibold text-slate-900 flex items-center gap-1.5 mt-1 font-mono">
              <Server className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
              <span className="truncate">{system}</span>
            </div>
          </div>
        </div>

        {/* Timestamps */}
        <div className="bg-slate-50 p-3 rounded-lg border border-slate-200 grid grid-cols-2 gap-3">
          <div>
            <span className="text-[10px] text-slate-500 uppercase font-semibold block">Started Time</span>
            <div className="font-semibold text-slate-800 flex items-center gap-1 mt-1">
              <Clock className="w-3.5 h-3.5 text-slate-400" />
              <span>{startedTime || 'Not started yet'}</span>
            </div>
          </div>

          <div>
            <span className="text-[10px] text-slate-500 uppercase font-semibold block">Completed Time</span>
            <div className="font-semibold text-slate-800 flex items-center gap-1 mt-1">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
              <span>{completedTime || 'Incomplete'}</span>
            </div>
          </div>
        </div>

        {/* Waiting Reason if applicable */}
        {waitingReason && (
          <div className="bg-amber-50 p-3.5 rounded-lg border border-amber-200">
            <div className="flex items-center gap-1 text-[10px] text-amber-800 uppercase font-bold mb-1">
              <Hourglass className="w-3 h-3 text-amber-600" />
              <span>Current Waiting Reason</span>
            </div>
            <p className="text-amber-900 font-medium leading-relaxed">
              {waitingReason}
            </p>
          </div>
        )}

        {/* Rejection Reason if applicable */}
        {rejectionReason && (
          <div className="bg-rose-50 p-3.5 rounded-lg border border-rose-200">
            <div className="flex items-center gap-1 text-[10px] text-rose-800 uppercase font-bold mb-1">
              <XCircle className="w-3 h-3 text-rose-600" />
              <span>Rejection / Termination Reason</span>
            </div>
            <p className="text-rose-900 font-medium leading-relaxed">
              {rejectionReason}
            </p>
          </div>
        )}

        {/* Previous & Next Steps */}
        <div className="space-y-2 pt-2 border-t border-slate-200">
          <span className="font-semibold text-slate-700 uppercase tracking-wider text-[10px]">Process Transitions</span>
          
          <div className="grid grid-cols-2 gap-2">
            <div className="bg-white p-2.5 rounded-lg border border-slate-200">
              <span className="text-[10px] text-slate-500 font-medium block">Previous step:</span>
              <span className="font-medium text-slate-800 flex items-center gap-1 mt-0.5 truncate">
                <ArrowLeft className="w-3 h-3 text-slate-400 shrink-0" />
                <span className="truncate">{previousStep || 'Initiation'}</span>
              </span>
            </div>

            <div className="bg-white p-2.5 rounded-lg border border-slate-200">
              <span className="text-[10px] text-slate-500 font-medium block">Next step:</span>
              <span className="font-medium text-slate-800 flex items-center gap-1 mt-0.5 truncate">
                <ArrowRight className="w-3 h-3 text-blue-500 shrink-0" />
                <span className="truncate">{nextStep || 'Subsequent Stage'}</span>
              </span>
            </div>
          </div>
        </div>

        {/* Operational Audit Log Notes */}
        {notes && (
          <div className="space-y-1 pt-1">
            <span className="font-semibold text-slate-700 uppercase tracking-wider text-[10px]">Operations Log / Notes</span>
            <div className="p-3 bg-slate-100 rounded-lg text-slate-700 font-mono text-[11px] leading-relaxed border border-slate-200">
              {notes}
            </div>
          </div>
        )}

      </div>

      {/* Footer */}
      <div className="p-4 bg-slate-50 border-t border-slate-200 flex justify-end">
        <button
          onClick={onClose}
          className="px-4 py-2 bg-slate-900 text-white rounded-lg font-medium hover:bg-slate-800 transition-colors shadow-xs text-xs"
        >
          Close Details
        </button>
      </div>
    </div>
  );
};
