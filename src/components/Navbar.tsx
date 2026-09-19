import React from 'react';
import { ViewMode, LoanApplication } from '../types';
import { 
  GitBranch, 
  Layers, 
  Search, 
  Compass, 
  Building2, 
  CheckCircle2, 
  Clock, 
  AlertCircle, 
  XCircle, 
  RotateCcw 
} from 'lucide-react';

interface NavbarProps {
  currentAppId: string;
  onSelectAppId: (id: string) => void;
  applications: Record<string, LoanApplication>;
  viewMode: ViewMode;
  onViewModeChange: (mode: ViewMode) => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  currentAppId,
  onSelectAppId,
  applications,
  viewMode,
  onViewModeChange,
}) => {
  const [searchQuery, setSearchQuery] = React.useState('');
  const [dropdownOpen, setDropdownOpen] = React.useState(false);

  const appList: LoanApplication[] = Object.values(applications);

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'COMPLETED':
        return <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200"><CheckCircle2 className="w-3 h-3 text-emerald-600" /> Completed</span>;
      case 'IN_PROGRESS':
        return <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[11px] font-semibold bg-blue-50 text-blue-700 border border-blue-200"><Clock className="w-3 h-3 text-blue-600 animate-spin" /> In Progress</span>;
      case 'SENT_BACK':
        return <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-300"><RotateCcw className="w-3 h-3 text-amber-600" /> Clarification</span>;
      case 'REJECTED':
        return <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[11px] font-semibold bg-rose-50 text-rose-700 border border-rose-200"><XCircle className="w-3 h-3 text-rose-600" /> Rejected</span>;
      default:
        return <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[11px] font-semibold bg-slate-100 text-slate-600 border border-slate-200"><AlertCircle className="w-3 h-3" /> Pending</span>;
    }
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = searchQuery.trim().toUpperCase();
    if (applications[trimmed]) {
      onSelectAppId(trimmed);
      setSearchQuery('');
      setDropdownOpen(false);
    } else {
      const match = appList.find(app => app.applicationId.includes(trimmed) || app.borrowerName.toLowerCase().includes(trimmed.toLowerCase()));
      if (match) {
        onSelectAppId(match.applicationId);
        setSearchQuery('');
        setDropdownOpen(false);
      }
    }
  };

  return (
    <header className="bg-slate-900 text-white border-b border-slate-800 sticky top-0 z-30 shadow-md">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 gap-4">
          
          {/* Logo & Platform Name */}
          <div className="flex items-center gap-3 shrink-0">
            <div className="w-9 h-9 rounded-lg bg-blue-600 flex items-center justify-center text-white shadow-inner font-bold">
              <GitBranch className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-semibold text-slate-100 text-base tracking-tight">Loan Journey Visualizer</span>
                <span className="text-[10px] uppercase font-bold tracking-wider px-1.5 py-0.5 rounded bg-blue-500/20 text-blue-300 border border-blue-500/30">
                  Fintech Ops MVP
                </span>
              </div>
              <p className="text-xs text-slate-400 hidden sm:block">End-to-end Process Instance Lifecycle</p>
            </div>
          </div>

          {/* Search & Demo Application Selector */}
          <div className="relative flex-1 max-w-md">
            <form onSubmit={handleSearchSubmit} className="relative">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                id="loan-search-input"
                type="text"
                placeholder="Enter Application ID (e.g., LN-2026-000123)..."
                value={searchQuery}
                onFocus={() => setDropdownOpen(true)}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setDropdownOpen(true);
                }}
                className="w-full pl-9 pr-24 py-1.5 bg-slate-800/90 border border-slate-700 rounded-lg text-sm text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
              />
              <button
                type="button"
                onClick={() => setDropdownOpen(!dropdownOpen)}
                className="absolute right-1 top-1/2 -translate-y-1/2 px-2 py-0.5 text-xs text-slate-300 hover:text-white bg-slate-700/80 hover:bg-slate-700 rounded transition-colors"
              >
                Demo IDs ▾
              </button>
            </form>

            {/* Quick Demo Dropdown */}
            {dropdownOpen && (
              <div 
                className="absolute left-0 right-0 mt-2 bg-slate-900 border border-slate-700 rounded-xl shadow-2xl py-2 z-50 text-slate-200 divide-y divide-slate-800"
                onMouseLeave={() => setDropdownOpen(false)}
              >
                <div className="px-3 py-1.5 text-[11px] font-semibold text-slate-400 uppercase tracking-wider flex items-center justify-between">
                  <span>Select Mock Loan Application</span>
                  <span className="text-slate-500 text-[10px]">6 Preconfigured Scenarios</span>
                </div>
                <div className="max-h-72 overflow-y-auto py-1">
                  {appList.map((app) => (
                    <button
                      key={app.applicationId}
                      id={`select-${app.applicationId}`}
                      onClick={() => {
                        onSelectAppId(app.applicationId);
                        setDropdownOpen(false);
                        setSearchQuery('');
                      }}
                      className={`w-full text-left px-3 py-2 text-xs flex items-center justify-between hover:bg-slate-800 transition-colors ${
                        currentAppId === app.applicationId ? 'bg-blue-950/40 border-l-2 border-blue-500' : ''
                      }`}
                    >
                      <div className="space-y-0.5">
                        <div className="font-mono font-medium text-slate-200 flex items-center gap-1.5">
                          <span>{app.applicationId}</span>
                          <span className="text-slate-500">•</span>
                          <span className="text-slate-300 font-sans font-normal truncate max-w-[140px]">{app.borrowerName}</span>
                        </div>
                        <div className="text-[11px] text-slate-400">
                          {app.loanProduct} • {app.currency}{app.loanAmount.toLocaleString()}
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        {getStatusBadge(app.overallStatus)}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* View Mode Toggle: Journey View vs System View */}
          <div className="flex items-center gap-2">
            <div className="bg-slate-800 p-0.5 rounded-lg border border-slate-700 flex items-center">
              <button
                id="view-toggle-journey"
                onClick={() => onViewModeChange('journey')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-all ${
                  viewMode === 'journey'
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'text-slate-300 hover:text-white hover:bg-slate-700/50'
                }`}
                title="View process across horizontal business role swimlanes"
              >
                <Compass className="w-3.5 h-3.5" />
                <span>Journey View</span>
              </button>
              <button
                id="view-toggle-system"
                onClick={() => onViewModeChange('system')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-all ${
                  viewMode === 'system'
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'text-slate-300 hover:text-white hover:bg-slate-700/50'
                }`}
                title="View which software system/product is processing the application"
              >
                <Layers className="w-3.5 h-3.5" />
                <span>System View</span>
              </button>
            </div>
          </div>

        </div>
      </div>
    </header>
  );
};
