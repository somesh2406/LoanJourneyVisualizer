import React, { useState, useEffect, useRef } from 'react';
import { 
  ProcessDefinition, 
  LoanApplication, 
  StageDefinition, 
  ActivityDefinition,
  ProcessStatus,
  SwimlaneId
} from '../types';
import { 
  CheckCircle2, 
  Clock, 
  RotateCcw, 
  XCircle, 
  Circle, 
  Maximize2, 
  Minimize2,
  ZoomIn, 
  ZoomOut, 
  Play, 
  Pause, 
  RotateCcw as ResetIcon,
  ChevronDown, 
  ChevronUp, 
  UserCheck, 
  Server, 
  ArrowRight,
  Sparkles,
  ShieldAlert,
  ChevronRight,
  Layers,
  HelpCircle,
  Eye,
  Info
} from 'lucide-react';
import { Legend } from './Legend';

interface JourneyCanvasProps {
  processDefinition: ProcessDefinition;
  application: LoanApplication;
  selectedStageId: string | null;
  selectedActivityId: string | null;
  onSelectStage: (stage: StageDefinition) => void;
  onSelectActivity: (stage: StageDefinition, activity: ActivityDefinition) => void;
  isFullscreen?: boolean;
  onToggleFullscreen?: () => void;
}

// Fixed swimlane row indices
const SWIMLANE_ROWS: Record<SwimlaneId, number> = {
  field_officer: 0,
  branch_manager: 1,
  credit_manager: 2,
  shared_system: 3,
};

export const JourneyCanvas: React.FC<JourneyCanvasProps> = ({
  processDefinition,
  application,
  selectedStageId,
  selectedActivityId,
  onSelectStage,
  onSelectActivity,
  isFullscreen = false,
  onToggleFullscreen,
}) => {
  // Zoom & Pan state
  const [zoomLevel, setZoomLevel] = useState<number>(1);
  const [panOffset, setPanOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

  // Progressive Disclosure: Expanded stages
  const [expandedStages, setExpandedStages] = useState<Record<string, boolean>>({
    credit_underwriting: true, // Default open for rich underwriting view
  });

  // Journey Replay Animation State
  const [isReplaying, setIsReplaying] = useState(false);
  const [replayStepIndex, setReplayStepIndex] = useState<number>(-1);
  const replayTimerRef = useRef<NodeJS.Timeout | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);

  // Column spacing & layout dimensions
  const colWidth = 240;
  const colGap = 60;
  const laneHeaderWidth = 220;
  const rowHeight = 165; // Base height per swimlane
  const underwritingExpandExtra = expandedStages['credit_underwriting'] ? 180 : 0;

  // Toggle stage expansion
  const toggleStageExpand = (stageId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setExpandedStages(prev => ({
      ...prev,
      [stageId]: !prev[stageId]
    }));
  };

  const handleExpandAll = () => {
    const allExpanded: Record<string, boolean> = {};
    processDefinition.stages.forEach(s => {
      if (s.subActivities && s.subActivities.length > 0) {
        allExpanded[s.id] = true;
      }
    });
    setExpandedStages(allExpanded);
  };

  const handleCollapseAll = () => {
    setExpandedStages({});
  };

  const handleZoomIn = () => {
    setZoomLevel(prev => Math.min(prev + 0.15, 1.8));
  };

  const handleZoomOut = () => {
    setZoomLevel(prev => Math.max(prev - 0.15, 0.65));
  };

  const handleFitJourney = () => {
    setZoomLevel(1);
    setPanOffset({ x: 0, y: 0 });
    if (containerRef.current) {
      containerRef.current.scrollTo({ left: 0, top: 0, behavior: 'smooth' });
    }
  };

  // Journey Replay logic
  const handleStartReplay = () => {
    if (isReplaying) {
      if (replayTimerRef.current) clearInterval(replayTimerRef.current);
      setIsReplaying(false);
      setReplayStepIndex(-1);
    } else {
      setPanOffset({ x: 0, y: 0 });
      setIsReplaying(true);
      setReplayStepIndex(0);
    }
  };

  // Reset replay if the user switches to a different loan application
  useEffect(() => {
    if (isReplaying) {
      if (replayTimerRef.current) clearInterval(replayTimerRef.current);
      setIsReplaying(false);
      setReplayStepIndex(-1);
    }
  }, [application.applicationId]);

  useEffect(() => {
    if (isReplaying) {
      const pathLength = application.actualPath.length;
      replayTimerRef.current = setInterval(() => {
        setReplayStepIndex(prev => {
          if (prev >= pathLength - 1) {
            if (replayTimerRef.current) clearInterval(replayTimerRef.current);
            setIsReplaying(false);
            return prev;
          }
          return prev + 1;
        });
      }, 700);
    } else {
      if (replayTimerRef.current) clearInterval(replayTimerRef.current);
    }
    return () => {
      if (replayTimerRef.current) clearInterval(replayTimerRef.current);
    };
  }, [isReplaying, application.actualPath.length]);

  // Mouse pan handlers
  const handleMouseDown = (e: React.MouseEvent) => {
    if ((e.target as HTMLElement).closest('.interactive-node')) return;
    setIsDragging(true);
    setDragStart({ x: e.clientX - panOffset.x, y: e.clientY - panOffset.y });
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDragging) return;
    setPanOffset({
      x: e.clientX - dragStart.x,
      y: e.clientY - dragStart.y
    });
  };

  const handleMouseUp = () => {
    setIsDragging(false);
  };

  // Helper for stage status
  const getStageStatus = (stageId: string): ProcessStatus => {
    const st = application.stageInstances[stageId];
    return st ? st.status : 'PENDING';
  };

  // Calculate Node positions
  // Stages in sequence:
  // 0: Lead Creation (field_officer, row 0)
  // 1: QDE (field_officer, row 0)
  // 2: DDE (branch_manager, row 1)
  // 3: CGT (field_officer, row 0)
  // 4: House Visit (field_officer, row 0)
  // 5: Credit Underwriting (credit_manager, row 2)
  // 6: GRT (branch_manager, row 1)
  // 7: Allocation (branch_manager, row 1)
  // 8: LMS Submission (shared_system, row 3)
  // 9: E-Sign (shared_system, row 3)
  // 10: Disbursement (shared_system, row 3)

  const getStageCoordinates = (stageIndex: number, swimlane: SwimlaneId) => {
    const x = laneHeaderWidth + 40 + stageIndex * (colWidth + colGap);
    const rowIndex = SWIMLANE_ROWS[swimlane];
    
    // Y offset calculation
    let y = 30 + rowIndex * rowHeight;
    // If rowIndex > 2 (shared_system) and credit_underwriting is expanded, push down
    if (rowIndex > 2 && expandedStages['credit_underwriting']) {
      y += underwritingExpandExtra;
    }
    return { x, y };
  };

  const totalWidth = laneHeaderWidth + 80 + processDefinition.stages.length * (colWidth + colGap) + 150;
  // Ensure the canvas container has sufficient vertical scrollable bounds (scrollHeight)
  // so that bottom-lane stages (Shared Systems: LMS Submission, E-Sign, Disbursement)
  // can calculate enough downward offset to be fully rendered in the middle of the viewport without clipping
  const baseContentHeight = (rowHeight * 4) + underwritingExpandExtra;
  const totalHeight = Math.max(
    baseContentHeight + 480,
    Math.round((baseContentHeight + 200) * Math.max(1, zoomLevel)) + 360
  );

  // Auto-scroll in both horizontal and vertical axes following the active step during journey replay
  useEffect(() => {
    if (!isReplaying || replayStepIndex < 0) return;

    const currentToken = application.actualPath[replayStepIndex];
    if (!currentToken) return;

    const [stageId] = currentToken.split(':');
    const stageIndex = processDefinition.stages.findIndex(s => s.id === stageId);
    if (stageIndex === -1) return;

    const stage = processDefinition.stages[stageIndex];
    const stageCoord = getStageCoordinates(stageIndex, stage.swimlane);
    const stageCenterX = stageCoord.x + colWidth / 2;

    if (containerRef.current) {
      const container = containerRef.current;
      const containerRect = container.getBoundingClientRect();
      const containerHeight = container.clientHeight;
      const containerWidth = container.clientWidth;
      const isBottomLane = stage.swimlane === 'shared_system' || SWIMLANE_ROWS[stage.swimlane] === 3;

      // Active card element in DOM (full stage card)
      const activeCard = document.getElementById(`stage-node-${stageId}`);

      let targetX: number;
      let targetY: number;

      if (activeCard) {
        const cardRect = activeCard.getBoundingClientRect();
        const cardHeight = cardRect.height;
        const cardWidth = cardRect.width;

        // Card top position relative to container's scroll content coordinate system
        const cardTopInScroll = container.scrollTop + (cardRect.top - containerRect.top);
        const cardLeftInScroll = container.scrollLeft + (cardRect.left - containerRect.left);

        // Fully center the active card in the visible viewport:
        // factor in both the container's height and the active card's height
        if (cardHeight >= containerHeight) {
          // If card is taller than container, align top with 24px padding so header and contents remain visible
          targetY = Math.max(0, cardTopInScroll - 24);
        } else {
          // Perfectly center the active card in the visible viewport
          targetY = cardTopInScroll - ((containerHeight - cardHeight) / 2);
        }

        // For bottom-lane nodes (Shared Systems: LMS Submission, E-Sign, Disbursement),
        // guarantee targetY calculates enough downward offset so the entire card and its bottom
        // boundary are positioned comfortably in the middle of the viewport without being cut off
        if (isBottomLane) {
          const centeredTargetYForBottom = cardTopInScroll - ((containerHeight - cardHeight) / 2);
          targetY = Math.max(targetY, centeredTargetYForBottom);
        }

        // Center card horizontally
        targetX = cardLeftInScroll + (cardWidth / 2) - (containerWidth / 2);
      } else {
        // Fallback calculation factoring in stage coordinates, active card height, and container dimensions
        const estimatedCardHeight = (expandedStages[stage.id] && stage.subActivities && stage.subActivities.length > 0)
          ? 280
          : 130;
        const cardCenterY = (stageCoord.y + (estimatedCardHeight / 2)) * zoomLevel;
        const cardCenterX = stageCenterX * zoomLevel;

        targetY = cardCenterY - (containerHeight / 2);
        targetX = cardCenterX - (containerWidth / 2);
      }

      // Constrain within actual maximum scrollable dimensions of container
      const maxScrollTop = Math.max(0, container.scrollHeight - containerHeight);
      const maxScrollLeft = Math.max(0, container.scrollWidth - containerWidth);
      targetY = Math.min(Math.max(0, targetY), maxScrollTop);
      targetX = Math.min(Math.max(0, targetX), maxScrollLeft);

      container.scrollTo({
        left: targetX,
        top: targetY,
        behavior: 'smooth'
      });
    }
  }, [isReplaying, replayStepIndex, application.actualPath, zoomLevel, processDefinition.stages, expandedStages]);

  // Determine if a stage is active during replay or in standard view
  const isNodeHighlightedInReplay = (stageId: string, activityId?: string) => {
    if (!isReplaying || replayStepIndex < 0) return false;
    const currentReplayToken = application.actualPath[replayStepIndex];
    if (!currentReplayToken) return false;
    
    if (activityId) {
      return currentReplayToken === `${stageId}:${activityId}`;
    }
    return currentReplayToken.startsWith(stageId);
  };

  return (
    <div className={`bg-slate-900 flex flex-col relative overflow-hidden transition-all duration-150 ${
      isFullscreen 
        ? 'fixed inset-0 z-40 w-screen h-screen rounded-none border-0' 
        : 'rounded-2xl border border-slate-800 shadow-xl'
    }`}>
      
      {/* Top Canvas Toolbar */}
      <div className="bg-slate-950/90 backdrop-blur-md px-5 py-3 border-b border-slate-800 flex flex-wrap items-center justify-between gap-4 z-20 sticky top-0 shrink-0">
        
        {/* Left: Legend & Status Indicators */}
        <div className="flex items-center gap-3">
          <Legend />
        </div>

        {/* Right: Controls (Fit, Zoom In, Zoom Out, Expand All, Collapse All, Replay, Fullscreen) */}
        <div className="flex items-center gap-2 flex-wrap">
          
          {/* Progressive disclosure toggles */}
          <div className="flex items-center bg-slate-800 p-0.5 rounded-lg border border-slate-700 text-xs text-slate-300">
            <button
              id="expand-all-stages-btn"
              onClick={handleExpandAll}
              className="px-2.5 py-1 hover:text-white hover:bg-slate-700/60 rounded font-medium transition-colors flex items-center gap-1"
              title="Expand all stages to show sub-activities"
            >
              <ChevronDown className="w-3.5 h-3.5" />
              <span>Expand All</span>
            </button>
            <div className="w-px h-3.5 bg-slate-700"></div>
            <button
              id="collapse-all-stages-btn"
              onClick={handleCollapseAll}
              className="px-2.5 py-1 hover:text-white hover:bg-slate-700/60 rounded font-medium transition-colors flex items-center gap-1"
              title="Collapse all stages to compact cards"
            >
              <ChevronUp className="w-3.5 h-3.5" />
              <span>Collapse All</span>
            </button>
          </div>

          {/* Zoom controls */}
          <div className="flex items-center bg-slate-800 p-0.5 rounded-lg border border-slate-700 text-slate-300 text-xs">
            <button
              id="zoom-out-btn"
              onClick={handleZoomOut}
              className="p-1.5 hover:text-white hover:bg-slate-700/60 rounded transition-colors"
              title="Zoom Out"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <span className="px-2 font-mono text-[11px] font-semibold text-slate-400">
              {Math.round(zoomLevel * 100)}%
            </span>
            <button
              id="zoom-in-btn"
              onClick={handleZoomIn}
              className="p-1.5 hover:text-white hover:bg-slate-700/60 rounded transition-colors"
              title="Zoom In"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
            <div className="w-px h-3.5 bg-slate-700"></div>
            <button
              id="fit-journey-btn"
              onClick={handleFitJourney}
              className="px-2 py-1 hover:text-white hover:bg-slate-700/60 rounded font-medium transition-colors flex items-center gap-1"
              title="Reset View to 100%"
            >
              <Maximize2 className="w-3 h-3" />
              <span>Fit</span>
            </button>
          </div>

          {/* Journey Replay Button */}
          <button
            id="replay-journey-btn"
            onClick={handleStartReplay}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
              isReplaying
                ? 'bg-amber-500 hover:bg-amber-600 text-slate-950 shadow-md animate-pulse'
                : 'bg-blue-600 hover:bg-blue-700 text-white shadow-sm'
            }`}
            title="Animate the loan application path from lead capture to current milestone"
          >
            {isReplaying ? (
              <>
                <Pause className="w-3.5 h-3.5" />
                <span>Replaying Step {replayStepIndex + 1}/{application.actualPath.length}...</span>
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>Replay Journey</span>
              </>
            )}
          </button>

          {/* Fullscreen Toggle Button */}
          <button
            id="fullscreen-journey-toggle-btn"
            onClick={onToggleFullscreen}
            className={`p-1.5 rounded-lg text-xs font-medium transition-colors border flex items-center gap-1.5 ${
              isFullscreen
                ? 'bg-blue-600/25 text-blue-400 border-blue-500/50 hover:bg-blue-600/35 hover:text-white'
                : 'bg-slate-800 text-slate-300 border-slate-700 hover:text-white hover:bg-slate-700/80'
            }`}
            title={isFullscreen ? "Exit Fullscreen (Esc)" : "Enter Fullscreen Mode"}
            aria-label={isFullscreen ? "Exit Fullscreen Mode" : "Enter Fullscreen Mode"}
          >
            {isFullscreen ? (
              <Minimize2 className="w-3.5 h-3.5 text-blue-400" />
            ) : (
              <Maximize2 className="w-3.5 h-3.5 text-slate-300" />
            )}
            <span className="hidden sm:inline font-semibold">
              {isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
            </span>
          </button>
        </div>

      </div>

      {/* Main Interactive Canvas Area */}
      <div 
        ref={containerRef}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        className="w-full flex-1 overflow-auto relative cursor-grab active:cursor-grabbing bg-slate-950 select-none min-h-[640px] [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
        style={{ height: isFullscreen ? 'calc(100vh - 58px)' : '700px' }}
      >
        {/* Transformable Canvas Content */}
        <div 
          className="absolute origin-top-left transition-transform duration-75"
          style={{
            transform: `translate(${panOffset.x}px, ${panOffset.y}px) scale(${zoomLevel})`,
            width: `${totalWidth}px`,
            height: `${totalHeight}px`
          }}
        >
          {/* Swimlane Background Bands */}
          <div className="absolute inset-0 pointer-events-none">
            {processDefinition.swimlanes.map((lane, index) => {
              let top = index * rowHeight;
              let height = rowHeight;
              
              if (index === 2 && expandedStages['credit_underwriting']) {
                height += underwritingExpandExtra;
              } else if (index > 2 && expandedStages['credit_underwriting']) {
                top += underwritingExpandExtra;
              }

              return (
                <div
                  key={lane.id}
                  className={`absolute left-0 right-0 border-b border-slate-800/80 transition-all ${
                    index % 2 === 0 ? 'bg-slate-900/30' : 'bg-slate-900/60'
                  }`}
                  style={{ top: `${top}px`, height: `${height}px` }}
                >
                  {/* Subtle lane guideline */}
                  <div className="w-full h-px bg-slate-800/40 absolute top-1/2 -translate-y-1/2"></div>
                </div>
              );
            })}
          </div>

          {/* Sticky-Style Swimlane Headers on Left */}
          <div className="absolute left-4 top-4 z-10 space-y-0 pointer-events-none">
            {processDefinition.swimlanes.map((lane, index) => {
              let top = index * rowHeight;
              let height = rowHeight;
              
              if (index === 2 && expandedStages['credit_underwriting']) {
                height += underwritingExpandExtra;
              } else if (index > 2 && expandedStages['credit_underwriting']) {
                top += underwritingExpandExtra;
              }

              return (
                <div
                  key={lane.id}
                  className="absolute left-0 rounded-xl p-3.5 bg-slate-900/90 border border-slate-700/80 shadow-md backdrop-blur-xs flex flex-col justify-between"
                  style={{ 
                    top: `${top}px`, 
                    width: `${laneHeaderWidth - 10}px`,
                    height: `${height - 16}px`
                  }}
                >
                  <div>
                    <div className="flex items-center justify-between gap-1 mb-1">
                      <span 
                        className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded"
                        style={{ backgroundColor: `${lane.accentColor}20`, color: lane.accentColor }}
                      >
                        {lane.badge}
                      </span>
                      <span className="text-[10px] font-mono text-slate-500">Lane 0{index + 1}</span>
                    </div>
                    <h3 className="font-bold text-xs text-slate-100 mt-1 leading-tight">
                      {lane.title}
                    </h3>
                  </div>

                  <p className="text-[10px] text-slate-400 leading-snug line-clamp-2">
                    {lane.roleDescription}
                  </p>
                </div>
              );
            })}
          </div>

          {/* SVG Connectors & Transitions (Left to Right) */}
          <svg 
            className="absolute inset-0 pointer-events-none"
            style={{ width: `${totalWidth}px`, height: `${totalHeight}px` }}
          >
            <defs>
              {/* Markers for arrows */}
              <marker id="arrow-completed" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                <path d="M 0 1 L 10 5 L 0 9 z" fill="#10B981" />
              </marker>
              <marker id="arrow-active" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                <path d="M 0 1 L 10 5 L 0 9 z" fill="#3B82F6" />
              </marker>
              <marker id="arrow-pending" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                <path d="M 0 1 L 10 5 L 0 9 z" fill="#64748B" />
              </marker>
              <marker id="arrow-rework" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                <path d="M 0 1 L 10 5 L 0 9 z" fill="#F59E0B" />
              </marker>
              <marker id="arrow-rejected" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                <path d="M 0 1 L 10 5 L 0 9 z" fill="#F43F5E" />
              </marker>
            </defs>

            {/* Render Sequential Connectors between stages */}
            {processDefinition.stages.map((stage, idx) => {
              if (idx === processDefinition.stages.length - 1) return null;
              const nextStage = processDefinition.stages[idx + 1];

              const currentCoord = getStageCoordinates(idx, stage.swimlane);
              const nextCoord = getStageCoordinates(idx + 1, nextStage.swimlane);

              // Source center right
              const sourceX = currentCoord.x + colWidth;
              const sourceY = currentCoord.y + 48; // approximate vertical center of card

              // Target center left
              const targetX = nextCoord.x;
              const targetY = nextCoord.y + 48;

              const currentStatus = getStageStatus(stage.id);
              const nextStatus = getStageStatus(nextStage.id);

              const isTraversed = currentStatus === 'COMPLETED' && (nextStatus === 'COMPLETED' || nextStatus === 'IN_PROGRESS' || nextStatus === 'SENT_BACK');
              const isActiveLead = currentStatus === 'COMPLETED' && nextStatus === 'IN_PROGRESS';

              // Smooth cubic bezier curve for natural swimlane transitions
              const dx = targetX - sourceX;
              const control1X = sourceX + dx * 0.5;
              const control1Y = sourceY;
              const control2X = sourceX + dx * 0.5;
              const control2Y = targetY;

              const pathD = `M ${sourceX} ${sourceY} C ${control1X} ${control1Y}, ${control2X} ${control2Y}, ${targetX} ${targetY}`;

              let strokeColor = '#334155'; // default slate-700
              let marker = 'url(#arrow-pending)';
              let strokeDasharray = '5,5';
              let strokeWidth = 2;

              if (isTraversed) {
                strokeColor = '#10B981'; // emerald
                marker = 'url(#arrow-completed)';
                strokeDasharray = 'none';
                strokeWidth = 2.5;
              } else if (isActiveLead) {
                strokeColor = '#3B82F6'; // blue
                marker = 'url(#arrow-active)';
                strokeDasharray = 'none';
                strokeWidth = 3;
              }

              return (
                <g key={`conn-${stage.id}-${nextStage.id}`}>
                  <path
                    d={pathD}
                    fill="none"
                    stroke={strokeColor}
                    strokeWidth={strokeWidth}
                    strokeDasharray={strokeDasharray}
                    markerEnd={marker}
                    className={isActiveLead || isReplaying ? 'transition-all duration-300' : ''}
                  />
                </g>
              );
            })}

            {/* Clarification Loop for LN-2026-000124 (Backward Rework Path) */}
            {application.overallStatus === 'SENT_BACK' && (
              <g id="clarification-rework-loop-svg">
                {(() => {
                  const uwCoord = getStageCoordinates(5, 'credit_manager');
                  const fieldCoord = getStageCoordinates(0, 'field_officer'); // loops back to field/branch
                  
                  // Curved return arc from bottom of Underwriting back left toward Field/Branch
                  const startX = uwCoord.x + 80;
                  const startY = uwCoord.y + 110;
                  const endX = uwCoord.x - 70;
                  const endY = uwCoord.y - 40;

                  return (
                    <>
                      <path
                        d={`M ${startX} ${startY} C ${startX + 40} ${startY + 90}, ${endX - 80} ${endY + 140}, ${endX} ${endY}`}
                        fill="none"
                        stroke="#F59E0B"
                        strokeWidth="2.5"
                        strokeDasharray="6,4"
                        markerEnd="url(#arrow-rework)"
                        className="animate-pulse"
                      />
                      <rect 
                        x={endX - 90} 
                        y={startY + 35} 
                        width="180" 
                        height="26" 
                        rx="6" 
                        fill="#78350F" 
                        stroke="#F59E0B" 
                        strokeWidth="1.5"
                      />
                      <text 
                        x={endX} 
                        y={startY + 52} 
                        fill="#FEF3C7" 
                        fontSize="10" 
                        fontWeight="bold" 
                        textAnchor="middle" 
                        fontFamily="sans-serif"
                      >
                        ↩ Clarification Loop (2 Attempts)
                      </text>
                    </>
                  );
                })()}
              </g>
            )}

            {/* Rejection Branch for LN-2026-000126 (Termination Path) */}
            {application.overallStatus === 'REJECTED' && (
              <g id="rejection-branch-svg">
                {(() => {
                  const uwCoord = getStageCoordinates(5, 'credit_manager');
                  const startX = uwCoord.x + colWidth - 20;
                  const startY = uwCoord.y + 70;
                  const endX = startX + 110;
                  const endY = startY + 70;

                  return (
                    <>
                      <path
                        d={`M ${startX} ${startY} L ${endX} ${endY}`}
                        fill="none"
                        stroke="#F43F5E"
                        strokeWidth="3"
                        markerEnd="url(#arrow-rejected)"
                      />
                      <rect 
                        x={endX + 10} 
                        y={endY - 20} 
                        width="150" 
                        height="40" 
                        rx="8" 
                        fill="#881337" 
                        stroke="#F43F5E" 
                        strokeWidth="2" 
                      />
                      <text 
                        x={endX + 85} 
                        y={endY - 3} 
                        fill="#FFE4E6" 
                        fontSize="11" 
                        fontWeight="bold" 
                        textAnchor="middle"
                      >
                        ✕ REJECTED
                      </text>
                      <text 
                        x={endX + 85} 
                        y={endY + 12} 
                        fill="#FDA4AF" 
                        fontSize="9" 
                        textAnchor="middle"
                      >
                        Terminated Branch
                      </text>
                    </>
                  );
                })()}
              </g>
            )}
          </svg>

          {/* Interactive Stage Nodes */}
          {processDefinition.stages.map((stage, idx) => {
            const coord = getStageCoordinates(idx, stage.swimlane);
            const status = getStageStatus(stage.id);
            const isCurrent = stage.id === application.currentStageId;
            const isSelected = selectedStageId === stage.id;
            const isExpanded = !!expandedStages[stage.id];
            const hasSubActivities = stage.subActivities && stage.subActivities.length > 0;
            const isReplayingThisNode = isNodeHighlightedInReplay(stage.id);

            const stageInstance = application.stageInstances[stage.id];

            // Card Styling based on status
            let cardBg = 'bg-slate-900 border-slate-700 text-slate-300';
            let statusBadge = (
              <span className="text-[10px] text-slate-400 bg-slate-800 px-1.5 py-0.5 rounded border border-slate-700">
                Pending
              </span>
            );

            if (status === 'COMPLETED') {
              cardBg = 'bg-slate-900 border-emerald-500/80 shadow-md ring-1 ring-emerald-500/20';
              statusBadge = (
                <span className="text-[10px] font-semibold text-emerald-300 bg-emerald-950/80 px-1.5 py-0.5 rounded border border-emerald-500/40 flex items-center gap-1">
                  <CheckCircle2 className="w-2.5 h-2.5 text-emerald-400" /> Done
                </span>
              );
            } else if (status === 'IN_PROGRESS') {
              cardBg = 'bg-slate-900 border-blue-500 shadow-xl ring-2 ring-blue-500/50';
              statusBadge = (
                <span className="text-[10px] font-bold text-blue-200 bg-blue-900 px-2 py-0.5 rounded-full flex items-center gap-1 animate-pulse">
                  <span className="w-1.5 h-1.5 rounded-full bg-blue-400"></span> Current
                </span>
              );
            } else if (status === 'SENT_BACK') {
              cardBg = 'bg-slate-900 border-amber-500 shadow-lg ring-2 ring-amber-500/40';
              statusBadge = (
                <span className="text-[10px] font-bold text-amber-200 bg-amber-950 px-1.5 py-0.5 rounded border border-amber-500/50 flex items-center gap-1">
                  <RotateCcw className="w-2.5 h-2.5 text-amber-400" /> Sent Back
                </span>
              );
            } else if (status === 'REJECTED') {
              cardBg = 'bg-slate-900 border-rose-500 shadow-lg ring-2 ring-rose-500/40';
              statusBadge = (
                <span className="text-[10px] font-bold text-rose-200 bg-rose-950 px-1.5 py-0.5 rounded border border-rose-500/50 flex items-center gap-1">
                  <XCircle className="w-2.5 h-2.5 text-rose-400" /> Rejected
                </span>
              );
            }

            return (
              <div
                key={stage.id}
                id={`stage-node-${stage.id}`}
                onClick={() => onSelectStage(stage)}
                className={`interactive-node absolute rounded-xl border p-3 cursor-pointer transition-all duration-200 ${cardBg} ${
                  isSelected ? 'ring-2 ring-white shadow-2xl scale-102' : 'hover:scale-101 hover:shadow-lg'
                } ${isReplayingThisNode ? 'ring-4 ring-amber-400 scale-105 shadow-2xl' : ''}`}
                style={{
                  left: `${coord.x}px`,
                  top: `${coord.y}px`,
                  width: `${colWidth}px`,
                }}
              >
                {/* Active step pulsing halo if it's the current loan position */}
                {isCurrent && (
                  <span className="absolute -top-1.5 -right-1.5 flex h-3.5 w-3.5">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue-400 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-3.5 w-3.5 bg-blue-500 border-2 border-slate-900"></span>
                  </span>
                )}

                {/* Node Top Header */}
                <div className="flex items-center justify-between gap-1 mb-1.5">
                  <span className="font-mono text-[10px] font-semibold text-slate-400">
                    Step {idx + 1}
                  </span>
                  {statusBadge}
                </div>

                {/* Stage Title */}
                <h4 className="font-bold text-xs text-white truncate leading-snug">
                  {stage.name}
                </h4>

                {/* Stage System & Owner Info */}
                <div className="mt-2 pt-2 border-t border-slate-800 flex items-center justify-between text-[10px] text-slate-400">
                  <span className="font-mono truncate max-w-[110px]">
                    {stageInstance?.system || stage.defaultSystem}
                  </span>
                  <span className="truncate max-w-[100px] text-right">
                    {stageInstance?.owner?.split(' ')[0] || 'Unassigned'}
                  </span>
                </div>

                {/* Progressive Disclosure Toggle if stage has sub-activities */}
                {hasSubActivities && (
                  <div className="mt-2 pt-1.5 border-t border-slate-800/80 flex items-center justify-between">
                    <button
                      id={`toggle-subactivities-${stage.id}`}
                      onClick={(e) => toggleStageExpand(stage.id, e)}
                      className="w-full py-1 px-2 rounded bg-slate-800/90 hover:bg-slate-800 text-[10px] font-medium text-slate-300 flex items-center justify-between transition-colors"
                    >
                      <span className="flex items-center gap-1">
                        <Layers className="w-3 h-3 text-blue-400" />
                        <span>{stage.subActivities?.length} Sub-Activities</span>
                      </span>
                      {isExpanded ? (
                        <ChevronUp className="w-3 h-3 text-slate-400" />
                      ) : (
                        <ChevronDown className="w-3 h-3 text-slate-400" />
                      )}
                    </button>
                  </div>
                )}

                {/* Expanded Sub-Activities Panel (Progressive Disclosure) */}
                {hasSubActivities && isExpanded && (
                  <div 
                    className="mt-2 pt-2 border-t border-slate-800 space-y-1.5 animate-in fade-in duration-150"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="text-[9px] uppercase font-bold text-slate-400 tracking-wider mb-1">
                      Underwriting Breakdown:
                    </div>
                    {stage.subActivities?.map((subAct) => {
                      const subState = application.activityInstances[subAct.id];
                      const subStatus = subState ? subState.status : 'PENDING';
                      const isSubCurrent = application.currentActivityId === subAct.id;
                      const isSubSelected = selectedActivityId === subAct.id;
                      const isSubReplaying = isNodeHighlightedInReplay(stage.id, subAct.id);

                      let subStatusIcon = <Circle className="w-2.5 h-2.5 text-slate-500" />;
                      let subBg = 'bg-slate-950/80 border-slate-800 text-slate-300';

                      if (subStatus === 'COMPLETED') {
                        subStatusIcon = <CheckCircle2 className="w-2.5 h-2.5 text-emerald-400" />;
                        subBg = 'bg-emerald-950/40 border-emerald-800/60 text-emerald-200';
                      } else if (subStatus === 'IN_PROGRESS' || isSubCurrent) {
                        subStatusIcon = <span className="w-2 h-2 rounded-full bg-blue-400 animate-pulse"></span>;
                        subBg = 'bg-blue-950/60 border-blue-600 text-blue-100 ring-1 ring-blue-500/40';
                      } else if (subStatus === 'SENT_BACK') {
                        subStatusIcon = <RotateCcw className="w-2.5 h-2.5 text-amber-400" />;
                        subBg = 'bg-amber-950/50 border-amber-700/60 text-amber-200';
                      } else if (subStatus === 'REJECTED') {
                        subStatusIcon = <XCircle className="w-2.5 h-2.5 text-rose-400" />;
                        subBg = 'bg-rose-950/60 border-rose-700/60 text-rose-200';
                      }

                      return (
                        <div
                          key={subAct.id}
                          id={`subactivity-${subAct.id}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectActivity(stage, subAct);
                          }}
                          className={`p-1.5 rounded-md border flex items-center justify-between text-[11px] cursor-pointer transition-all hover:bg-slate-800/70 ${subBg} ${
                            isSubSelected ? 'ring-1 ring-white font-bold' : ''
                          } ${isSubReplaying ? 'ring-2 ring-amber-400 scale-102 font-bold' : ''}`}
                        >
                          <div className="flex items-center gap-1.5 truncate">
                            {subStatusIcon}
                            <span className="truncate">{subAct.name}</span>
                          </div>
                          <span className="text-[9px] font-mono text-slate-500 shrink-0">
                            #{subAct.order}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}

              </div>
            );
          })}

        </div>
      </div>

      {/* Bottom status bar hint */}
      <div className="bg-slate-950 px-5 py-2 border-t border-slate-800 text-[11px] text-slate-400 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Info className="w-3.5 h-3.5 text-blue-400 shrink-0" />
          <span>Click on any stage or sub-activity card to inspect real-time SLA, ownership, and step transition details.</span>
        </div>
        <div className="hidden sm:block text-slate-500">
          Drag to pan canvas • Scroll/Zoom buttons to inspect
        </div>
      </div>
    </div>
  );
};
