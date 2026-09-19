import React from 'react';
import { LoanApplication, ProcessDefinition } from '../types';
import { SYSTEMS } from '../data/mockData';
import { 
  Server, 
  Smartphone, 
  Globe, 
  Workflow, 
  Database, 
  FileSignature, 
  CreditCard,
  ArrowRight,
  ArrowDown,
  CheckCircle2,
  Clock,
  RotateCcw,
  XCircle,
  AlertCircle,
  Radio,
  Zap,
  Layers,
  Cpu
} from 'lucide-react';

interface SystemViewCanvasProps {
  application: LoanApplication;
  processDefinition: ProcessDefinition;
  onSelectStageId: (stageId: string) => void;
}

export const SystemViewCanvas: React.FC<SystemViewCanvasProps> = ({
  application,
  processDefinition,
  onSelectStageId,
}) => {
  const currentStage = processDefinition.stages.find(s => s.id === application.currentStageId);
  const activeSystemId = currentStage?.defaultSystem;

  const getSystemIcon = (id: string) => {
    switch (id) {
      case 'mobile_app':
        return <Smartphone className="w-5 h-5" />;
      case 'los_web':
        return <Globe className="w-5 h-5" />;
      case 'los_workflow':
        return <Workflow className="w-5 h-5" />;
      case 'lms':
        return <Database className="w-5 h-5" />;
      case 'esign_service':
        return <FileSignature className="w-5 h-5" />;
      case 'banking_gateway':
        return <CreditCard className="w-5 h-5" />;
      default:
        return <Server className="w-5 h-5" />;
    }
  };

  // Group steps by their system handoffs
  const systemSteps = processDefinition.stages.map((stage) => {
    const stageState = application.stageInstances[stage.id];
    const status = stageState?.status || 'PENDING';
    const isCurrent = stage.id === application.currentStageId;
    const system = SYSTEMS[stage.defaultSystem];

    return {
      stage,
      stageState,
      status,
      isCurrent,
      system,
    };
  });

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
      {/* Top Banner explaining the System / Application View */}
      <div className="bg-slate-900 text-white p-5 border-b border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="px-2 py-0.5 rounded bg-blue-500/20 text-blue-300 border border-blue-500/30 text-xs font-bold uppercase tracking-wider">
              System Architecture & Multi-Product Flow
            </span>
            <span className="text-xs text-slate-400 font-mono">6 Connected Platforms</span>
          </div>
          <h2 className="text-lg font-bold text-white mt-1">
            Application Processing Across Enterprise Systems
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Demonstrates how this single loan journey traverses across Mobile, LOS Web, LOS Decision Workflow, LMS Core, E-Sign, and Banking Gateways.
          </p>
        </div>

        {/* Current active system callout */}
        <div className="bg-slate-800/90 border border-slate-700 rounded-xl p-3 flex items-center gap-3 shrink-0">
          <div className="relative">
            <div className="w-9 h-9 rounded-lg bg-blue-600 flex items-center justify-center text-white">
              <Cpu className="w-5 h-5" />
            </div>
            <span className="absolute -top-1 -right-1 flex h-2.5 w-2.5">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-blue-500"></span>
            </span>
          </div>
          <div>
            <div className="text-[10px] uppercase font-bold text-slate-400">Currently Processing In:</div>
            <div className="text-xs font-bold text-white flex items-center gap-1.5">
              <span>{SYSTEMS[activeSystemId || '']?.name || 'LOS Workflow'}</span>
              <span className="px-1.5 py-0.2 rounded bg-blue-500/30 text-blue-300 text-[10px] font-mono">ACTIVE</span>
            </div>
          </div>
        </div>
      </div>

      {/* Systems Grid Overview */}
      <div className="p-6 bg-slate-50 border-b border-slate-200">
        <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-3">
          Participating Systems in this Loan Lifecycle
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {Object.values(SYSTEMS).map((sys) => {
            const isTargetActive = activeSystemId === sys.id;
            return (
              <div
                key={sys.id}
                className={`p-3.5 rounded-xl border transition-all ${
                  isTargetActive
                    ? 'bg-white border-blue-500 shadow-md ring-2 ring-blue-500/20'
                    : 'bg-white border-slate-200 hover:border-slate-300'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className={`p-2 rounded-lg ${sys.colorClass}`}>
                      {getSystemIcon(sys.id)}
                    </div>
                    <div>
                      <h4 className="font-semibold text-xs text-slate-900">{sys.name}</h4>
                      <span className="text-[10px] text-slate-500">{sys.category}</span>
                    </div>
                  </div>
                  {isTargetActive && (
                    <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-blue-100 text-blue-700 border border-blue-200">
                      Processing Now
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-slate-600 mt-2 line-clamp-2 leading-relaxed">
                  {sys.description}
                </p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Sequential Multi-Product Pipeline Flow */}
      <div className="p-6">
        <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-4 flex items-center justify-between">
          <span>End-to-End System-by-Step Handoff Pipeline</span>
          <span className="text-[11px] font-mono text-slate-400">Left-to-Right System Handoff Sequence</span>
        </div>

        <div className="relative">
          {/* Scrollable multi-product pipeline */}
          <div className="flex items-center gap-3 overflow-x-auto pb-6 pt-2 px-1">
            {systemSteps.map((step, index) => {
              const isLast = index === systemSteps.length - 1;
              const isCurrent = step.isCurrent;
              const isCompleted = step.status === 'COMPLETED';
              const isSentBack = step.status === 'SENT_BACK';
              const isRejected = step.status === 'REJECTED';

              return (
                <React.Fragment key={step.stage.id}>
                  {/* Step Card */}
                  <div 
                    onClick={() => onSelectStageId(step.stage.id)}
                    className={`shrink-0 w-64 rounded-xl border p-4 cursor-pointer transition-all ${
                      isCurrent
                        ? 'bg-blue-50/80 border-blue-500 ring-2 ring-blue-500/30 shadow-lg scale-102'
                        : isCompleted
                        ? 'bg-white border-emerald-300 hover:border-emerald-400 shadow-2xs'
                        : isSentBack
                        ? 'bg-amber-50/80 border-amber-400 ring-2 ring-amber-400/20'
                        : isRejected
                        ? 'bg-rose-50/80 border-rose-400 ring-2 ring-rose-400/20'
                        : 'bg-slate-50 border-slate-200 opacity-60 hover:opacity-100'
                    }`}
                  >
                    {/* Stage & System Header */}
                    <div className="flex items-center justify-between mb-2">
                      <span className="font-mono text-[10px] font-bold text-slate-400">
                        STEP 0{step.stage.order}
                      </span>
                      {isCurrent ? (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-600 text-white flex items-center gap-1 animate-pulse">
                          <Radio className="w-2.5 h-2.5" /> CURRENT
                        </span>
                      ) : isCompleted ? (
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-emerald-100 text-emerald-800 flex items-center gap-1">
                          <CheckCircle2 className="w-2.5 h-2.5 text-emerald-600" /> Done
                        </span>
                      ) : isSentBack ? (
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-amber-100 text-amber-800 flex items-center gap-1">
                          <RotateCcw className="w-2.5 h-2.5 text-amber-600" /> Rework
                        </span>
                      ) : isRejected ? (
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-rose-100 text-rose-800 flex items-center gap-1">
                          <XCircle className="w-2.5 h-2.5 text-rose-600" /> Rejected
                        </span>
                      ) : (
                        <span className="px-1.5 py-0.5 rounded text-[10px] text-slate-500 bg-slate-100">
                          Pending
                        </span>
                      )}
                    </div>

                    <h4 className="font-bold text-sm text-slate-900 truncate">
                      {step.stage.name}
                    </h4>

                    {/* Target System Tag */}
                    <div className="mt-3 pt-3 border-t border-slate-200/80 space-y-1.5">
                      <div className="text-[10px] uppercase font-semibold text-slate-500">
                        Responsible Product:
                      </div>
                      <div className={`p-2 rounded-lg flex items-center gap-2 border ${step.system?.colorClass}`}>
                        {getSystemIcon(step.system?.id || '')}
                        <div className="truncate">
                          <div className="font-bold text-xs truncate">{step.system?.shortName}</div>
                          <div className="text-[10px] opacity-80 truncate">{step.system?.name}</div>
                        </div>
                      </div>
                    </div>

                    {/* Assigned Owner */}
                    <div className="mt-2 text-[10px] text-slate-500 flex items-center justify-between">
                      <span>Owner:</span>
                      <span className="font-medium text-slate-800 truncate max-w-[120px]">
                        {step.stageState?.owner || 'Role Queue'}
                      </span>
                    </div>
                  </div>

                  {/* Arrow Connector between steps */}
                  {!isLast && (
                    <div className="shrink-0 flex flex-col items-center justify-center text-slate-400">
                      <ArrowRight className="w-5 h-5 text-slate-400 stroke-2" />
                      <span className="text-[9px] font-mono uppercase tracking-widest text-slate-400 mt-1">
                        API Sync
                      </span>
                    </div>
                  )}
                </React.Fragment>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
