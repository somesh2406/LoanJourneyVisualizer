import React from 'react';
import { LoanApplication, ProcessStatus } from '../types';
import { 
  HelpCircle, 
  Clock, 
  CheckCircle2, 
  AlertTriangle, 
  XCircle, 
  RotateCcw, 
  Calendar, 
  MapPin, 
  ShieldCheck, 
  ArrowRight
} from 'lucide-react';

interface ApplicationHeaderProps {
  application: LoanApplication;
  currentStageName: string;
  currentActivityName?: string;
  onOpenWhereIsMyLoan: () => void;
  onSelectAppId: (id: string) => void;
  availableAppIds: string[];
}

export const ApplicationHeader: React.FC<ApplicationHeaderProps> = ({
  application,
  currentStageName,
  currentActivityName,
  onOpenWhereIsMyLoan,
  onSelectAppId,
  availableAppIds,
}) => {
  const getStatusBadge = (status: ProcessStatus) => {
    switch (status) {
      case 'COMPLETED':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 border border-emerald-300">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
            COMPLETED
          </span>
        );
      case 'IN_PROGRESS':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-blue-100 text-blue-800 border border-blue-300">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-blue-600"></span>
            </span>
            IN PROGRESS
          </span>
        );
      case 'SENT_BACK':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-100 text-amber-900 border border-amber-300">
            <RotateCcw className="w-3.5 h-3.5 text-amber-700 animate-spin-slow" />
            CLARIFICATION REQUIRED
          </span>
        );
      case 'REJECTED':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-rose-100 text-rose-800 border border-rose-300">
            <XCircle className="w-3.5 h-3.5 text-rose-600" />
            REJECTED
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-700 border border-slate-300">
            <Clock className="w-3.5 h-3.5 text-slate-500" />
            PENDING
          </span>
        );
    }
  };

  const getProgressBarColor = (status: ProcessStatus) => {
    switch (status) {
      case 'COMPLETED':
        return 'bg-emerald-500';
      case 'REJECTED':
        return 'bg-rose-500';
      case 'SENT_BACK':
        return 'bg-amber-500';
      default:
        return 'bg-blue-600';
    }
  };

  return (
    <div className="bg-white border-b border-slate-200 shadow-xs">
      {/* Quick switcher tabs */}
      <div className="bg-slate-50 border-b border-slate-200 px-4 sm:px-6 lg:px-8 py-2">
        <div className="max-w-7xl mx-auto flex items-center justify-between flex-wrap gap-2 text-xs">
          <div className="flex items-center gap-2 text-slate-500 font-medium">
            <span>Demo Scenarios:</span>
            <div className="flex items-center gap-1.5 flex-wrap">
              {availableAppIds.map((id) => {
                const isActive = id === application.applicationId;
                let label = id;
                if (id === 'LN-2026-000123') label = '123 (In Progress)';
                else if (id === 'LN-2026-000124') label = '124 (Clarification Loop)';
                else if (id === 'LN-2026-000125') label = '125 (Approved)';
                else if (id === 'LN-2026-000126') label = '126 (Rejected)';
                else if (id === 'LN-2026-000127') label = '127 (E-Sign Pending)';
                else if (id === 'LN-2026-000128') label = '128 (Disbursed)';

                return (
                  <button
                    key={id}
                    id={`demo-chip-${id}`}
                    onClick={() => onSelectAppId(id)}
                    className={`px-2 py-1 rounded text-[11px] font-medium transition-all ${
                      isActive
                        ? 'bg-slate-900 text-white font-semibold shadow-xs'
                        : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100 hover:border-slate-300'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>
          <div className="flex items-center gap-3 text-slate-500 text-[11px]">
            <span className="flex items-center gap-1">
              <Calendar className="w-3 h-3 text-slate-400" />
              Updated: {application.lastUpdated}
            </span>
            <span className="flex items-center gap-1">
              <MapPin className="w-3 h-3 text-slate-400" />
              {application.branchName}
            </span>
          </div>
        </div>
      </div>

      {/* Main summary panel */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          
          {/* Left Column: Identifiers & Core Metadata */}
          <div className="space-y-1.5">
            <div className="flex items-center gap-3 flex-wrap">
              <span className="font-mono font-bold text-slate-900 text-xl tracking-tight bg-slate-100 px-2.5 py-0.5 rounded border border-slate-200">
                {application.applicationId}
              </span>
              {getStatusBadge(application.overallStatus)}
              <span className="text-xs font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-600 border border-slate-200">
                {application.loanProduct}
              </span>
            </div>
            <div className="flex items-center gap-3 text-slate-600 text-sm">
              <span className="font-medium text-slate-800">{application.borrowerName}</span>
              <span>•</span>
              <span className="font-semibold text-slate-900">
                Sanction Limit: {application.currency}{application.loanAmount.toLocaleString()}
              </span>
            </div>
          </div>

          {/* Center Column: Current Stage & Progress */}
          <div className="flex-1 max-w-md bg-slate-50 rounded-xl p-3 border border-slate-200">
            <div className="flex items-center justify-between mb-1.5">
              <div className="flex items-center gap-1.5 text-xs text-slate-500 font-medium">
                <span>Current Stage:</span>
                <span className="font-semibold text-slate-900">{currentStageName}</span>
              </div>
              <span className="text-xs font-bold text-slate-800">{application.progressPercentage}% Complete</span>
            </div>
            
            {/* Progress bar */}
            <div className="w-full bg-slate-200 rounded-full h-2 overflow-hidden mb-1.5">
              <div
                className={`h-2 rounded-full transition-all duration-500 ${getProgressBarColor(application.overallStatus)}`}
                style={{ width: `${application.progressPercentage}%` }}
              ></div>
            </div>

            <div className="flex items-center justify-between text-[11px] text-slate-500">
              <div className="truncate">
                <span className="font-medium text-slate-600">Current Activity: </span>
                <span className="font-semibold text-blue-700">{currentActivityName || 'In Review'}</span>
              </div>
              <span className="shrink-0 text-slate-400 font-mono text-[10px]">Step {application.actualPath.length}</span>
            </div>
          </div>

          {/* Right Column: "WHERE IS MY LOAN?" Action */}
          <div className="shrink-0 flex items-center gap-3">
            <button
              id="where-is-my-loan-btn"
              onClick={onOpenWhereIsMyLoan}
              className="relative inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl font-semibold text-sm text-white bg-linear-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 shadow-md hover:shadow-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 transition-all cursor-pointer group"
            >
              <span className="absolute -top-1 -right-1 flex h-3 w-3">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-3 w-3 bg-amber-500"></span>
              </span>
              <HelpCircle className="w-4 h-4 text-blue-100 group-hover:rotate-12 transition-transform" />
              <span className="tracking-wide font-bold">WHERE IS MY LOAN?</span>
              <ArrowRight className="w-4 h-4 text-blue-200 group-hover:translate-x-0.5 transition-transform" />
            </button>
          </div>

        </div>
      </div>
    </div>
  );
};
