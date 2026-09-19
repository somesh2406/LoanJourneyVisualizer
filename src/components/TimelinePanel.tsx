import React from 'react';
import { LoanApplication, TimelineEvent, ProcessStatus } from '../types';
import { 
  CheckCircle2, 
  Clock, 
  RotateCcw, 
  XCircle, 
  AlertCircle, 
  ArrowRight,
  History,
  Repeat,
  Sparkles,
  Server
} from 'lucide-react';

interface TimelinePanelProps {
  application: LoanApplication;
  onSelectStageId?: (stageId: string) => void;
}

export const TimelinePanel: React.FC<TimelinePanelProps> = ({
  application,
  onSelectStageId,
}) => {
  const getEventIcon = (event: TimelineEvent) => {
    if (event.isRework) {
      return (
        <div className="w-6 h-6 rounded-full bg-amber-100 border-2 border-amber-500 flex items-center justify-center text-amber-700 shadow-xs shrink-0">
          <RotateCcw className="w-3 h-3 text-amber-600" />
        </div>
      );
    }
    switch (event.status) {
      case 'COMPLETED':
        return (
          <div className="w-6 h-6 rounded-full bg-emerald-100 border-2 border-emerald-500 flex items-center justify-center text-emerald-700 shadow-xs shrink-0">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
          </div>
        );
      case 'IN_PROGRESS':
        return (
          <div className="w-6 h-6 rounded-full bg-blue-100 border-2 border-blue-600 flex items-center justify-center text-blue-700 shadow-xs shrink-0">
            <span className="w-2 h-2 rounded-full bg-blue-600 animate-ping"></span>
          </div>
        );
      case 'SENT_BACK':
        return (
          <div className="w-6 h-6 rounded-full bg-amber-100 border-2 border-amber-500 flex items-center justify-center text-amber-700 shadow-xs shrink-0">
            <RotateCcw className="w-3 h-3 text-amber-600" />
          </div>
        );
      case 'REJECTED':
        return (
          <div className="w-6 h-6 rounded-full bg-rose-100 border-2 border-rose-600 flex items-center justify-center text-rose-700 shadow-xs shrink-0">
            <XCircle className="w-3.5 h-3.5 text-rose-600" />
          </div>
        );
      default:
        return (
          <div className="w-6 h-6 rounded-full bg-slate-100 border-2 border-slate-400 flex items-center justify-center text-slate-500 shrink-0">
            <Clock className="w-3 h-3" />
          </div>
        );
    }
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
      {/* Header */}
      <div className="bg-slate-900 text-white px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <History className="w-4 h-4 text-blue-400" />
          <h3 className="font-semibold text-xs text-white uppercase tracking-wider">
            Application Audit Timeline
          </h3>
        </div>
        <span className="text-[11px] text-slate-400 font-mono">
          {application.timeline.length} Recorded Milestones
        </span>
      </div>

      {/* Clarification Rework Highlight Card if application has clarification cycles */}
      {application.clarificationHistory && application.clarificationHistory.length > 0 && (
        <div className="bg-amber-50 border-b border-amber-200 p-3.5">
          <div className="flex items-center gap-2 text-amber-900 font-bold text-xs uppercase tracking-wider mb-2">
            <Repeat className="w-4 h-4 text-amber-700" />
            <span>Clarification / Rework Loop History</span>
          </div>
          
          <div className="space-y-2">
            {application.clarificationHistory.map((cycle) => (
              <div 
                key={cycle.attempt}
                className="bg-white/90 p-2.5 rounded-lg border border-amber-300 text-xs shadow-2xs space-y-1"
              >
                <div className="flex items-center justify-between font-semibold">
                  <div className="flex items-center gap-1.5 text-amber-900">
                    <span className="px-1.5 py-0.5 rounded bg-amber-200 text-amber-900 text-[10px] font-bold">
                      Attempt {cycle.attempt}
                    </span>
                    <span>→ {cycle.title}</span>
                  </div>
                  <span className="text-[10px] text-slate-500 font-mono">{cycle.timestamp}</span>
                </div>
                <p className="text-slate-600 text-[11px] leading-relaxed pl-1">
                  {cycle.reason}
                </p>
                <div className="text-[10px] text-slate-500 flex items-center justify-between pt-1 border-t border-amber-100">
                  <span>Owner: {cycle.actor}</span>
                  <span className="capitalize font-semibold text-amber-800">Status: {cycle.status}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Chronological Event Log */}
      <div className="p-4 max-h-96 overflow-y-auto">
        <div className="relative border-l-2 border-slate-200 ml-3 space-y-4 py-1">
          {application.timeline.map((event, idx) => {
            const isLast = idx === application.timeline.length - 1;
            return (
              <div 
                key={event.id}
                onClick={() => onSelectStageId?.(event.stageId)}
                className={`relative pl-6 group cursor-pointer transition-all ${
                  isLast ? 'pb-1' : ''
                }`}
              >
                {/* Connector Dot */}
                <div className="absolute -left-[13px] top-0">
                  {getEventIcon(event)}
                </div>

                {/* Event Card */}
                <div className={`p-2.5 rounded-lg border transition-all ${
                  event.isRework
                    ? 'bg-amber-50/60 border-amber-200 group-hover:bg-amber-100/50'
                    : isLast
                    ? 'bg-blue-50/70 border-blue-200 group-hover:bg-blue-100/50'
                    : 'bg-slate-50 border-slate-200 group-hover:bg-slate-100'
                }`}>
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-mono text-[11px] font-bold text-slate-700">
                      {event.timestamp}
                    </span>
                    <span className="text-[10px] text-slate-500 font-mono flex items-center gap-1">
                      <Server className="w-2.5 h-2.5 text-slate-400" />
                      {event.system}
                    </span>
                  </div>

                  <div className="font-semibold text-xs text-slate-900 mt-0.5">
                    {event.title}
                  </div>

                  {event.description && (
                    <p className="text-[11px] text-slate-600 mt-1 leading-snug">
                      {event.description}
                    </p>
                  )}

                  <div className="mt-1.5 flex items-center justify-between text-[10px] text-slate-500">
                    <span>By: {event.actor}</span>
                    <span className="text-blue-600 group-hover:underline flex items-center gap-0.5">
                      View stage <ArrowRight className="w-2.5 h-2.5" />
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
