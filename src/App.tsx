import React, { useState, useEffect } from 'react';
import { 
  MOCK_APPLICATIONS, 
  PROCESS_DEFINITION 
} from './data/mockData';
import { 
  ViewMode, 
  StageDefinition, 
  ActivityDefinition 
} from './types';
import { Navbar } from './components/Navbar';
import { ApplicationHeader } from './components/ApplicationHeader';
import { WhereIsMyLoanModal } from './components/WhereIsMyLoanModal';
import { CurrentActivityFocusCard } from './components/CurrentActivityFocusCard';
import { JourneyCanvas } from './components/JourneyCanvas';
import { SystemViewCanvas } from './components/SystemViewCanvas';
import { TimelinePanel } from './components/TimelinePanel';
import { ActivityDetailsDrawer } from './components/ActivityDetailsDrawer';
import { 
  Sparkles, 
  ShieldCheck, 
  Clock, 
  Layers, 
  GitPullRequest,
  CheckCircle2,
  HelpCircle
} from 'lucide-react';

export default function App() {
  const [currentAppId, setCurrentAppId] = useState<string>('LN-2026-000123');
  const [viewMode, setViewMode] = useState<ViewMode>('journey');
  const [isWhereIsMyLoanOpen, setIsWhereIsMyLoanOpen] = useState<boolean>(false);
  const [isJourneyFullscreen, setIsJourneyFullscreen] = useState<boolean>(false);

  // Inspector Drawer State
  const [selectedDrawerItem, setSelectedDrawerItem] = useState<{
    type: 'stage' | 'activity';
    stageDef: StageDefinition;
    activityDef?: ActivityDefinition;
    stageState?: any;
    activityState?: any;
  } | null>(null);

  // Escape key listener to exit fullscreen cleanly
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isJourneyFullscreen) {
        setIsJourneyFullscreen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isJourneyFullscreen]);

  const currentApplication = MOCK_APPLICATIONS[currentAppId] || MOCK_APPLICATIONS['LN-2026-000123'];

  // Identify current stage & activity definition objects
  const currentStage = PROCESS_DEFINITION.stages.find(s => s.id === currentApplication.currentStageId);
  const currentActivity = currentStage?.subActivities?.find(a => a.id === currentApplication.currentActivityId);

  // Handle stage selection for Drawer
  const handleSelectStage = (stage: StageDefinition) => {
    setSelectedDrawerItem({
      type: 'stage',
      stageDef: stage,
      stageState: currentApplication.stageInstances[stage.id],
    });
  };

  // Handle sub-activity selection for Drawer
  const handleSelectActivity = (stage: StageDefinition, activity: ActivityDefinition) => {
    setSelectedDrawerItem({
      type: 'activity',
      stageDef: stage,
      activityDef: activity,
      stageState: currentApplication.stageInstances[stage.id],
      activityState: currentApplication.activityInstances[activity.id],
    });
  };

  const handleSelectStageById = (stageId: string) => {
    const stage = PROCESS_DEFINITION.stages.find(s => s.id === stageId);
    if (stage) {
      handleSelectStage(stage);
    }
  };

  return (
    <div className={`min-h-screen ${isJourneyFullscreen ? 'bg-slate-950 overflow-hidden h-screen' : 'bg-slate-100'} text-slate-900 flex flex-col font-sans antialiased selection:bg-blue-600 selection:text-white`}>
      
      {/* Platform Navigation Bar - hidden in fullscreen */}
      {!isJourneyFullscreen && (
        <Navbar
          currentAppId={currentAppId}
          onSelectAppId={(id) => {
            setCurrentAppId(id);
            setSelectedDrawerItem(null);
          }}
          applications={MOCK_APPLICATIONS}
          viewMode={viewMode}
          onViewModeChange={setViewMode}
        />
      )}

      {/* Main Loan Instance Summary Header with "WHERE IS MY LOAN?" - hidden in fullscreen */}
      {!isJourneyFullscreen && (
        <ApplicationHeader
          application={currentApplication}
          currentStageName={currentStage?.name || currentApplication.currentStageId}
          currentActivityName={currentActivity?.name}
          onOpenWhereIsMyLoan={() => setIsWhereIsMyLoanOpen(true)}
          onSelectAppId={(id) => {
            setCurrentAppId(id);
            setSelectedDrawerItem(null);
          }}
          availableAppIds={Object.keys(MOCK_APPLICATIONS)}
        />
      )}

      {/* Main Operational Body */}
      <main className={isJourneyFullscreen ? "w-full h-full flex-1 p-0 m-0 max-w-none flex flex-col overflow-hidden" : "flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6"}>
        
        {/* View Switcher Container */}
        {viewMode === 'journey' ? (
          <>
            {/* Primary Visual Journey: 4 Horizontal Swimlanes */}
            <section aria-label="Process Journey Flow" className={isJourneyFullscreen ? "w-full h-full flex-1 flex flex-col" : ""}>
              <JourneyCanvas
                processDefinition={PROCESS_DEFINITION}
                application={currentApplication}
                selectedStageId={selectedDrawerItem?.stageDef.id || null}
                selectedActivityId={selectedDrawerItem?.activityDef?.id || null}
                onSelectStage={handleSelectStage}
                onSelectActivity={handleSelectActivity}
                isFullscreen={isJourneyFullscreen}
                onToggleFullscreen={() => setIsJourneyFullscreen(prev => !prev)}
              />
            </section>

            {/* Supporting Operational Insights: Focus Card + Audit Timeline - hidden in fullscreen */}
            {!isJourneyFullscreen && (
              <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                {/* Left Column (5 Cols): Focus Card & Quick Process Context */}
                <div className="lg:col-span-5 space-y-6">
                  <CurrentActivityFocusCard
                    application={currentApplication}
                    currentActivity={currentActivity}
                  />

                  {/* Process Definition Overview Box */}
                  <div className="bg-white rounded-xl p-4 border border-slate-200 shadow-xs text-xs space-y-3">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                      <span className="font-bold text-slate-800 uppercase tracking-wider text-[11px] flex items-center gap-1.5">
                        <Layers className="w-3.5 h-3.5 text-blue-600" />
                        Process Model Structure
                      </span>
                      <span className="font-mono text-[10px] text-slate-500">v{PROCESS_DEFINITION.version}</span>
                    </div>

                    <p className="text-slate-600 leading-relaxed text-[11px]">
                      The journey separates the immutable <strong>Process Definition</strong> (11 standard sequential stages, policy criteria, and 4 operational swimlanes) from this active <strong>Process Instance</strong> ({currentApplication.applicationId}).
                    </p>

                    <div className="grid grid-cols-2 gap-2 text-[11px] pt-1">
                      <div className="bg-slate-50 p-2 rounded border border-slate-100">
                        <span className="text-slate-500 block text-[10px]">Active Swimlane</span>
                        <span className="font-semibold text-slate-900">
                          {currentStage?.swimlane.replace('_', ' ').toUpperCase()}
                        </span>
                      </div>
                      <div className="bg-slate-50 p-2 rounded border border-slate-100">
                        <span className="text-slate-500 block text-[10px]">Processing Node</span>
                        <span className="font-semibold text-slate-900">
                          Stage {currentStage?.order} of 11
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Right Column (7 Cols): Selected Application Timeline & Audit Trail */}
                <div className="lg:col-span-7">
                  <TimelinePanel
                    application={currentApplication}
                    onSelectStageId={handleSelectStageById}
                  />
                </div>
              </section>
            )}
          </>
        ) : (
          /* System View: Demonstrating Multi-Product Architecture */
          <div className="space-y-6">
            <SystemViewCanvas
              application={currentApplication}
              processDefinition={PROCESS_DEFINITION}
              onSelectStageId={handleSelectStageById}
            />

            {/* Compact timeline below system view */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-5">
                <CurrentActivityFocusCard
                  application={currentApplication}
                  currentActivity={currentActivity}
                />
              </div>
              <div className="lg:col-span-7">
                <TimelinePanel
                  application={currentApplication}
                  onSelectStageId={handleSelectStageById}
                />
              </div>
            </div>
          </div>
        )}

      </main>

      {/* Modal: "WHERE IS MY LOAN?" Concise Status Explanation */}
      <WhereIsMyLoanModal
        isOpen={isWhereIsMyLoanOpen}
        onClose={() => setIsWhereIsMyLoanOpen(false)}
        application={currentApplication}
        currentStage={currentStage}
        currentActivity={currentActivity}
      />

      {/* Activity Details Drawer */}
      <ActivityDetailsDrawer
        selectedItem={selectedDrawerItem}
        onClose={() => setSelectedDrawerItem(null)}
        application={currentApplication}
      />

      {/* Footer - hidden in fullscreen */}
      {!isJourneyFullscreen && (
        <footer className="bg-white border-t border-slate-200 py-4 mt-8">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-slate-700">Loan Journey Visualizer</span>
              <span>•</span>
              <span>Fictional Demonstration Prototype</span>
            </div>
            <div className="flex items-center gap-4 text-[11px]">
              <span>Field Mobility</span>
              <span>•</span>
              <span>LOS Web & Workflow</span>
              <span>•</span>
              <span>Core LMS</span>
              <span>•</span>
              <span>Digital E-Sign</span>
            </div>
          </div>
        </footer>
      )}

    </div>
  );
}
