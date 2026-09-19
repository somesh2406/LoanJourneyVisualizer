import React from 'react';
import { CheckCircle2, Clock, RotateCcw, XCircle, Circle } from 'lucide-react';

export const Legend: React.FC = () => {
  return (
    <div className="flex items-center gap-4 text-xs text-slate-600 bg-white/95 px-3 py-1.5 rounded-lg border border-slate-200 shadow-xs flex-wrap">
      <span className="text-[10px] font-bold text-slate-600 uppercase tracking-wider">Legend:</span>
      
      <div className="flex items-center gap-1">
        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
        <span className="font-medium text-slate-700">✓ Completed</span>
      </div>

      <div className="flex items-center gap-1">
        <span className="w-2.5 h-2.5 rounded-full bg-blue-600 inline-block animate-pulse"></span>
        <span className="font-medium text-slate-700">● In Progress</span>
      </div>

      <div className="flex items-center gap-1">
        <Circle className="w-3.5 h-3.5 text-slate-400 stroke-2" />
        <span className="font-medium text-slate-600">○ Pending</span>
      </div>

      <div className="flex items-center gap-1">
        <RotateCcw className="w-3.5 h-3.5 text-amber-600" />
        <span className="font-medium text-amber-800">↩ Sent Back / Rework</span>
      </div>

      <div className="flex items-center gap-1">
        <XCircle className="w-3.5 h-3.5 text-rose-600" />
        <span className="font-medium text-rose-700">✕ Rejected</span>
      </div>
    </div>
  );
};
