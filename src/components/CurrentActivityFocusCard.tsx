import React from 'react';
import { LoanApplication, ActivityDefinition } from '../types';
import { 
  Zap, 
  User, 
  Server, 
  Hourglass, 
  ArrowLeft, 
  ArrowRight, 
  Info,
  CheckCircle2,
  AlertTriangle,
  RotateCcw
} from 'lucide-react';

interface CurrentActivityFocusCardProps {
  application: LoanApplication;
  currentActivity?: ActivityDefinition;
  onActivityClick?: (activityId: string) => void;
}

export const CurrentActivityFocusCard: React.FC<CurrentActivityFocusCardProps> = ({
  application,
  currentActivity,
  onActivityClick,
}) => {
  const activityInstance = application.currentActivityId 
    ? application.activityInstances[application.currentActivityId]
    : undefined;
  
  const stageInstance = application.stageInstances[application.currentStageId];

  const activityName = activityInstance?.name || currentActivity?.name || 'Underwriting Assessment';
  const owner = activityInstance?.owner || stageInstance?.owner || 'Credit Manager';
  const system = activityInstance?.system || stageInstance?.system || 'LOS';
  const waitingFor = activityInstance?.waitingReason || stageInstance?.waitingReason || application.waitingFor;
  const previous = application.previousCompletedStep || activityInstance?.previousStep || 'Credit Bureau Report';
  const next = application.nextExpectedStep || activityInstance?.nextStep || 'Sanction Decision';

  const isRework = application.overallStatus === 'SENT_BACK';

  return (
    <div 
      id="current-activity-focus-card" 
      className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden transition-all hover:shadow-md"
    >
      <div className="bg-slate-900 text-white px-4 py-2.5 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 rounded-md bg-blue-600 flex items-center justify-center text-white">
            <Zap className="w-3.5 h-3.5" />
          </div>
          <div>
            <span className="text-[10px] uppercase font-bold tracking-wider text-slate-300 block leading-tight">
              CURRENT ACTIVITY FOCUS
            </span>
            <span className="text-xs font-semibold text-white truncate max-w-[200px] block">
              {activityName}
            </span>
          </div>
        </div>
        {isRework ? (
          <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/40 text-[10px] font-semibold flex items-center gap-1">
            <RotateCcw className="w-2.5 h-2.5" /> Clarification Rework
          </span>
        ) : (
          <span className="px-2 py-0.5 rounded bg-blue-500/20 text-blue-300 border border-blue-500/30 text-[10px] font-semibold flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-blue-400 animate-pulse"></span>
            Active Work-in-Progress
          </span>
        )}
      </div>

      <div className="p-4 space-y-3 text-xs">
        {/* Core Attributes Grid */}
        <div className="grid grid-cols-2 gap-2.5">
          <div className="bg-slate-50 p-2.5 rounded-lg border border-slate-100">
            <span className="text-[10px] text-slate-600 uppercase font-semibold block">Owner:</span>
            <span className="font-semibold text-slate-800 flex items-center gap-1 mt-0.5">
              <User className="w-3 h-3 text-slate-600 shrink-0" />
              <span className="truncate">{owner}</span>
            </span>
          </div>

          <div className="bg-slate-50 p-2.5 rounded-lg border border-slate-100">
            <span className="text-[10px] text-slate-600 uppercase font-semibold block">System:</span>
            <span className="font-semibold text-slate-800 flex items-center gap-1 mt-0.5 font-mono">
              <Server className="w-3 h-3 text-slate-600 shrink-0" />
              <span className="truncate">{system}</span>
            </span>
          </div>
        </div>

        {/* Waiting For Reason */}
        <div className="bg-amber-50/70 p-2.5 rounded-lg border border-amber-200/80">
          <div className="flex items-center gap-1 text-[10px] text-amber-800 uppercase font-bold mb-0.5">
            <Hourglass className="w-3 h-3 text-amber-600" />
            <span>Waiting For:</span>
          </div>
          <p className="font-medium text-slate-900 text-xs leading-relaxed">
            {waitingFor}
          </p>
        </div>

        {/* Previous and Next steps */}
        <div className="grid grid-cols-2 gap-2 pt-1 border-t border-slate-100 text-[11px]">
          <div>
            <span className="text-[10px] text-slate-600 font-semibold block">Previous:</span>
            <div className="font-medium text-slate-700 flex items-center gap-1 mt-0.5 truncate" title={previous}>
              <ArrowLeft className="w-3 h-3 text-slate-600 shrink-0" />
              <span className="truncate">{previous}</span>
            </div>
          </div>
          <div>
            <span className="text-[10px] text-slate-600 font-semibold block">Next:</span>
            <div className="font-medium text-slate-700 flex items-center gap-1 mt-0.5 truncate" title={next}>
              <ArrowRight className="w-3 h-3 text-blue-500 shrink-0" />
              <span className="truncate">{next}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
