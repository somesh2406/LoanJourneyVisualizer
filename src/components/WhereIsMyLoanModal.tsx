import React from 'react';
import { LoanApplication, StageDefinition, ActivityDefinition } from '../types';
import { 
  X, 
  MapPin, 
  UserCheck, 
  Server, 
  Hourglass, 
  CheckCircle, 
  ArrowRight, 
  ShieldAlert, 
  FileText, 
  RotateCcw, 
  Clock 
} from 'lucide-react';

interface WhereIsMyLoanModalProps {
  isOpen: boolean;
  onClose: () => void;
  application: LoanApplication;
  currentStage?: StageDefinition;
  currentActivity?: ActivityDefinition;
}

export const WhereIsMyLoanModal: React.FC<WhereIsMyLoanModalProps> = ({
  isOpen,
  onClose,
  application,
  currentStage,
  currentActivity,
}) => {
  if (!isOpen) return null;

  // Extract dynamically from runtime state
  const stageInstance = application.stageInstances[application.currentStageId];
  const activityInstance = application.currentActivityId 
    ? application.activityInstances[application.currentActivityId] 
    : undefined;

  const stageName = currentStage?.name || application.currentStageId;
  const activityName = activityInstance?.name || currentActivity?.name || 'Underwriting Assessment';
  const handledBy = activityInstance?.owner || stageInstance?.owner || 'Assigned Officer';
  const system = activityInstance?.system || stageInstance?.system || 'LOS System';
  const waitingFor = activityInstance?.waitingReason || stageInstance?.waitingReason || application.waitingFor;
  const previousStep = application.previousCompletedStep || activityInstance?.previousStep || stageInstance?.previousStep || 'Previous Verification Stage';
  const nextStep = application.nextExpectedStep || activityInstance?.nextStep || stageInstance?.nextStep || 'Subsequent Review';

  const isSentBack = application.overallStatus === 'SENT_BACK';
  const isRejected = application.overallStatus === 'REJECTED';
  const isCompleted = application.overallStatus === 'COMPLETED';

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div 
        id="where-is-my-loan-modal"
        className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-xl w-full overflow-hidden transform transition-all animate-in fade-in zoom-in-95 duration-200"
        role="dialog"
        aria-modal="true"
      >
        {/* Modal Header */}
        <div className="bg-slate-900 px-6 py-4 text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center font-bold text-white shadow-xs">
              <MapPin className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-semibold text-base text-slate-100">Where Is My Loan?</h3>
              <p className="text-xs text-slate-400">Instant Operational Status & Queue Breakdown</p>
            </div>
          </div>
          <button
            id="close-where-is-my-loan-modal"
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Application Banner */}
        <div className="bg-slate-50 px-6 py-3 border-b border-slate-200 flex items-center justify-between text-xs">
          <div className="flex items-center gap-2">
            <span className="font-mono font-bold text-slate-900 bg-white px-2 py-0.5 rounded border border-slate-200">
              {application.applicationId}
            </span>
            <span className="text-slate-600 font-medium">{application.borrowerName}</span>
          </div>
          <div className="text-slate-500 font-medium">
            {application.loanProduct} ({application.currency}{application.loanAmount.toLocaleString()})
          </div>
        </div>

        {/* Core Operational Insights Panel */}
        <div className="p-6 space-y-4">
          
          {/* Main Stage & Activity Highlight Card */}
          <div className={`p-4 rounded-xl border ${
            isRejected
              ? 'bg-rose-50/70 border-rose-200 text-rose-950'
              : isSentBack
              ? 'bg-amber-50/70 border-amber-200 text-amber-950'
              : isCompleted
              ? 'bg-emerald-50/70 border-emerald-200 text-emerald-950'
              : 'bg-blue-50/70 border-blue-200 text-slate-900'
          }`}>
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
              Your application is currently in:
            </div>
            <div className="text-xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
              {stageName}
              {isSentBack && (
                <span className="text-xs px-2 py-0.5 rounded bg-amber-200 text-amber-900 font-medium flex items-center gap-1">
                  <RotateCcw className="w-3 h-3" /> Clarification Rework
                </span>
              )}
              {isRejected && (
                <span className="text-xs px-2 py-0.5 rounded bg-rose-200 text-rose-900 font-medium flex items-center gap-1">
                  <ShieldAlert className="w-3 h-3" /> Terminated
                </span>
              )}
            </div>

            <div className="mt-3 pt-3 border-t border-slate-200/60 grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <span className="text-xs font-medium text-slate-500 block">Current activity:</span>
                <span className="text-sm font-semibold text-slate-900">{activityName}</span>
              </div>
              <div>
                <span className="text-xs font-medium text-slate-500 block">Handled by:</span>
                <span className="text-sm font-semibold text-slate-900 flex items-center gap-1">
                  <UserCheck className="w-3.5 h-3.5 text-blue-600" />
                  {handledBy}
                </span>
              </div>
            </div>

            <div className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <span className="text-xs font-medium text-slate-500 block">System / Product:</span>
                <span className="text-sm font-semibold text-slate-800 flex items-center gap-1 font-mono">
                  <Server className="w-3.5 h-3.5 text-slate-600" />
                  {system}
                </span>
              </div>
              <div>
                <span className="text-xs font-medium text-slate-500 block">Waiting for:</span>
                <span className="text-xs font-semibold text-blue-900 flex items-start gap-1">
                  <Hourglass className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                  <span>{waitingFor}</span>
                </span>
              </div>
            </div>
          </div>

          {/* Sequential Handoff Summary */}
          <div className="bg-slate-50 rounded-xl p-4 border border-slate-200 space-y-3">
            <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Journey Flow Context
            </div>
            
            <div className="flex items-center gap-3">
              <div className="flex-1 bg-white p-2.5 rounded-lg border border-slate-200">
                <span className="text-[10px] font-medium text-emerald-700 block uppercase tracking-wider">
                  Previous completed step:
                </span>
                <span className="text-xs font-semibold text-slate-900 flex items-center gap-1 mt-0.5">
                  <CheckCircle className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  <span className="truncate">{previousStep}</span>
                </span>
              </div>

              <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />

              <div className="flex-1 bg-white p-2.5 rounded-lg border border-slate-200">
                <span className="text-[10px] font-medium text-blue-700 block uppercase tracking-wider">
                  Next expected step:
                </span>
                <span className="text-xs font-semibold text-slate-900 flex items-center gap-1 mt-0.5">
                  <Clock className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                  <span className="truncate">{nextStep}</span>
                </span>
              </div>
            </div>
          </div>

          {/* If there is rework / clarification history, highlight it clearly */}
          {application.clarificationHistory && application.clarificationHistory.length > 0 && (
            <div className="bg-amber-50 rounded-xl p-3.5 border border-amber-200 text-xs">
              <div className="font-semibold text-amber-900 flex items-center gap-1.5 mb-1.5">
                <RotateCcw className="w-3.5 h-3.5 text-amber-700" />
                <span>Clarification Rework Loop Active ({application.clarificationHistory.length} Attempts)</span>
              </div>
              <p className="text-amber-800 leading-relaxed">
                {application.clarificationHistory[application.clarificationHistory.length - 1].reason}
              </p>
            </div>
          )}

          {/* Close & Action button */}
          <div className="pt-2 flex justify-end">
            <button
              onClick={onClose}
              className="px-4 py-2 bg-slate-900 text-white rounded-lg text-xs font-semibold hover:bg-slate-800 transition-colors shadow-xs"
            >
              Got it, Close Summary
            </button>
          </div>

        </div>
      </div>
    </div>
  );
};
