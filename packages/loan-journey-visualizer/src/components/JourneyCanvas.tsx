import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  JourneyDefinition,
  JourneyInstance,
  StageDefinition,
  ActivityDefinition,
  ProcessStatus,
  StageMoveEvent,
} from '../types';
import { ChevronLeft, ChevronRight, Info } from 'lucide-react';
import { LayoutEngine } from '../layout/layoutEngine';
import {
  DENSITY_TIERS,
  RAIL_COLLAPSED_WIDTH,
  RAIL_TOP_BAR_HEIGHT,
  getDensityTier,
} from '../layout/density';
import { laneBandBox, laneHeaderBox, laneTrackTransform } from '../layout/laneGeometry';
import { useCanvasNavigation, clampZoom } from '../hooks/useCanvasNavigation';
import { useStageDrag } from '../hooks/useStageDrag';
import type { CanvasView } from '../hooks/useCanvasNavigation';
import { StageNode, statusClassName } from './StageNode';

export interface JourneyCanvasProps {
  journey: JourneyDefinition;
  instance: JourneyInstance;
  selectedStageId: string | null;
  selectedActivityId: string | null;
  onSelectStage: (stage: StageDefinition) => void;
  onSelectActivity: (stage: StageDefinition, activity: ActivityDefinition) => void;
  zoomLevel: number;
  onZoomChange: (zoom: number) => void;
  expandedStages: Record<string, boolean>;
  onToggleExpandStage: (stageId: string) => void;
  isReplaying: boolean;
  replayStepIndex: number;
  containerWidth: number;
  containerHeight: number;
  fitTrigger?: number;
  /** Incrementing this value resets the view to 100% at the start of the journey. */
  resetViewTrigger?: number;
  instanceId?: string;
  /** Enables moving stages between swimlanes; see `LoanJourneyVisualizerProps.onStageMove`. */
  onStageMove?: (event: StageMoveEvent) => void;
}

/** Background dot-grid spacing in canvas units. */
const GRID_SIZE = 24;
/** Approximate vertical centre of a stage used when centring the camera on it. */
const STAGE_FOCUS_OFFSET_Y = 60;

type ConnectorVariant = 'completed' | 'active' | 'pending' | 'rework' | 'rejected';

function connectorVariant(current: ProcessStatus, next: ProcessStatus): ConnectorVariant {
  if (next === 'REJECTED') return current === 'COMPLETED' ? 'rejected' : 'pending';
  if (next === 'SENT_BACK') return 'rework';
  if (current === 'COMPLETED' && next === 'IN_PROGRESS') return 'active';
  if (current === 'COMPLETED' && next === 'COMPLETED') return 'completed';
  return 'pending';
}

const MARKER_VARIANTS: ConnectorVariant[] = ['completed', 'active', 'pending', 'rework', 'rejected'];

export const JourneyCanvas: React.FC<JourneyCanvasProps> = ({
  journey,
  instance,
  selectedStageId,
  selectedActivityId,
  onSelectStage,
  onSelectActivity,
  zoomLevel,
  onZoomChange,
  expandedStages,
  onToggleExpandStage,
  isReplaying,
  replayStepIndex,
  containerWidth,
  fitTrigger,
  resetViewTrigger,
  instanceId = 'ljv-inst',
  onStageMove,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const laneTrackRef = useRef<HTMLDivElement>(null);
  const headerTrackRef = useRef<HTMLDivElement>(null);
  const laneBandRefs = useRef<Array<HTMLDivElement | null>>([]);
  const laneHeaderRefs = useRef<Array<HTMLDivElement | null>>([]);
  const dropSlotRef = useRef<HTMLDivElement>(null);
  const liveRegionRef = useRef<HTMLSpanElement>(null);

  // ---------------------------------------------------------------------------
  // Responsive density & layout
  // ---------------------------------------------------------------------------
  const tier = getDensityTier(containerWidth);
  const tierConfig = DENSITY_TIERS[tier];
  const [railPreference, setRailPreference] = useState<boolean | null>(null);
  const isRailCollapsed = railPreference ?? tierConfig.collapseRailByDefault;
  const railWidth = isRailCollapsed ? RAIL_COLLAPSED_WIDTH : tierConfig.railWidth;

  // A new tier gets its own default rail state.
  useEffect(() => {
    setRailPreference(null);
  }, [tier]);

  const layout = useMemo(
    () => new LayoutEngine(journey, expandedStages, { ...tierConfig.layout, isHeaderRailCollapsed: isRailCollapsed }),
    [journey, expandedStages, tierConfig, isRailCollapsed]
  );
  const dims = layout.getDimensions();

  const laneBounds = useMemo(
    () => journey.swimlanes.map((_, index) => layout.getSwimlaneBounds(index)),
    [journey.swimlanes, layout]
  );

  const stageCoords = useMemo(
    () => journey.stages.map((stage, index) => layout.getStageCoordinates(index, stage.swimlane)),
    [journey.stages, layout]
  );

  // Visible content extents (used for pan clamping and fit-to-view).
  const contentWidth = stageCoords.length
    ? stageCoords[stageCoords.length - 1].x + dims.colWidth + 48
    : dims.totalWidth;
  const lastLane = laneBounds[laneBounds.length - 1];
  const contentHeight = lastLane ? lastLane.top + lastLane.height : dims.totalHeight;

  const getStageStatus = useCallback(
    (stageId: string): ProcessStatus => instance.stageInstances[stageId]?.status ?? 'PENDING',
    [instance.stageInstances]
  );

  // ---------------------------------------------------------------------------
  // View rendering (imperative, once per animation frame)
  // ---------------------------------------------------------------------------
  const geometryRef = useRef({ laneBounds, railWidth });
  geometryRef.current = { laneBounds, railWidth };
  const renderedLaneStateRef = useRef<{ zoom: number; bounds: typeof laneBounds | null }>({ zoom: -1, bounds: null });

  const renderView = useCallback((view: CanvasView) => {
    const { laneBounds: bounds, railWidth: inset } = geometryRef.current;
    const tx = view.x + inset;
    const ty = view.y + RAIL_TOP_BAR_HEIGHT;

    if (viewportRef.current) {
      viewportRef.current.style.transform = `translate3d(${tx}px, ${ty}px, 0) scale(${view.zoom})`;
    }
    // Both lane tracks are anchored at the bottom edge of the rail title bar (via CSS), so they
    // share one transform: the vertical pan. Header/band alignment therefore holds by construction.
    const laneTransform = laneTrackTransform(view.y);
    if (laneTrackRef.current) laneTrackRef.current.style.transform = laneTransform;
    if (headerTrackRef.current) headerTrackRef.current.style.transform = laneTransform;

    const container = containerRef.current;
    if (container) {
      const gridSize = GRID_SIZE * view.zoom;
      container.style.backgroundSize = `${gridSize}px ${gridSize}px`;
      container.style.backgroundPosition = `${tx}px ${ty}px`;
    }

    // Lane geometry only depends on zoom and layout; skip DOM writes while panning.
    const rendered = renderedLaneStateRef.current;
    if (rendered.zoom === view.zoom && rendered.bounds === bounds) return;
    renderedLaneStateRef.current = { zoom: view.zoom, bounds };

    bounds.forEach((bound, index) => {
      const band = laneBandRefs.current[index];
      if (band) {
        const box = laneBandBox(bound, view.zoom);
        band.style.top = `${box.top}px`;
        band.style.height = `${box.height}px`;
      }
      const header = laneHeaderRefs.current[index];
      if (header) {
        const box = laneHeaderBox(bound, view.zoom);
        header.style.top = `${box.top}px`;
        header.style.height = `${box.height}px`;
        header.classList.toggle('is-condensed', box.height < 104);
        header.classList.toggle('is-tiny', box.height < 60);
      }
    });
  }, []);

  const pendingHomeRef = useRef(true);
  const goHomeRef = useRef<() => void>(() => undefined);

  const nav = useCanvasNavigation({
    containerRef,
    contentWidth,
    contentHeight,
    insetLeft: railWidth,
    insetTop: RAIL_TOP_BAR_HEIGHT,
    initialZoom: zoomLevel,
    onRender: renderView,
    onZoomCommit: onZoomChange,
    onResize: (size) => {
      if (pendingHomeRef.current && size.width > 0 && size.height > 0) goHomeRef.current();
    },
  });

  // Apply the current view after every render so layout changes (expansion, tier, rail) are reflected
  // before paint. Pan / zoom themselves never cause a render.
  // ---------------------------------------------------------------------------
  // Moving stages between swimlanes (opt-in via onStageMove)
  // ---------------------------------------------------------------------------
  const moveContextRef = useRef({ journey, layout, laneBounds, onStageMove });
  moveContextRef.current = { journey, layout, laneBounds, onStageMove };

  const announce = useCallback((message: string) => {
    if (liveRegionRef.current) liveRegionRef.current.textContent = message;
  }, []);

  const requestMove = useCallback(
    (stageId: string, toLaneIndex: number, source: StageMoveEvent['source']) => {
      const { journey: current, onStageMove: handler } = moveContextRef.current;
      const stage = current.stages.find((s) => s.id === stageId);
      const toLane = current.swimlanes[toLaneIndex];
      if (!handler || !stage || !toLane || toLane.id === stage.swimlane) return;
      handler({ stage, fromSwimlaneId: stage.swimlane, toSwimlaneId: toLane.id, source });
      announce(`${stage.name}: move to ${toLane.title} requested.`);
    },
    [announce]
  );

  const stageDrag = useStageDrag({
    enabled: !!onStageMove,
    containerRef,
    nav,
    getLaneBounds: () => moveContextRef.current.laneBounds,
    getStageLaneIndex: (stageId) => {
      const { journey: current } = moveContextRef.current;
      const stage = current.stages.find((s) => s.id === stageId);
      return stage ? current.swimlanes.findIndex((lane) => lane.id === stage.swimlane) : -1;
    },
    getSlot: (stageId, laneIndex) => {
      const { journey: current, layout: currentLayout } = moveContextRef.current;
      const stageIndex = current.stages.findIndex((s) => s.id === stageId);
      const lane = current.swimlanes[laneIndex];
      return stageIndex >= 0 && lane ? currentLayout.getStageCoordinates(stageIndex, lane.id) : null;
    },
    laneBandRefs,
    laneHeaderRefs,
    placeholderRef: dropSlotRef,
    onDrop: (stageId, toLaneIndex) => requestMove(stageId, toLaneIndex, 'pointer'),
  });

  const handleKeyboardMove = useCallback(
    (stage: StageDefinition, direction: -1 | 1) => {
      const lanes = moveContextRef.current.journey.swimlanes;
      const from = lanes.findIndex((lane) => lane.id === stage.swimlane);
      const to = from + direction;
      if (from < 0 || to < 0 || to >= lanes.length) {
        announce(`${stage.name} is already in the ${direction < 0 ? 'first' : 'last'} swimlane.`);
        return;
      }
      requestMove(stage.id, to, 'keyboard');
    },
    [announce, requestMove]
  );

  // Apply the current view after every render so layout changes (expansion, tier, rail, moved
  // stages) are reflected before paint, and let a just-dropped stage settle from where it was
  // released. Pan / zoom themselves never cause a render.
  useLayoutEffect(() => {
    nav.renderNow();
    stageDrag.flushSettle();
  });

  const availableSize = useCallback(() => {
    const size = nav.getViewportSize();
    return { width: size.width - railWidth, height: size.height - RAIL_TOP_BAR_HEIGHT };
  }, [nav, railWidth]);

  /** Initial view: start of the journey, scrolled so the current stage is visible. */
  const goHome = useCallback(
    (zoom: number = nav.getView().zoom, animate = false) => {
      const available = availableSize();
      if (available.width <= 0 || available.height <= 0) {
        pendingHomeRef.current = true;
        return;
      }
      pendingHomeRef.current = false;
      let x = 0;
      let y = 0;
      const index = journey.stages.findIndex((s) => s.id === instance.currentStageId);
      if (index >= 0) {
        const coord = stageCoords[index];
        const centreX = (coord.x + dims.colWidth / 2) * zoom;
        if (centreX > available.width * 0.7) x = available.width / 2 - centreX;
        const focusY = (coord.y + STAGE_FOCUS_OFFSET_Y) * zoom;
        if (focusY > available.height * 0.75) y = available.height / 2 - focusY;
      }
      nav.setView({ x, y, zoom }, { animate, forceCommit: true });
    },
    [availableSize, dims.colWidth, instance.currentStageId, journey.stages, nav, stageCoords]
  );
  goHomeRef.current = () => goHome();

  const fitToView = useCallback(() => {
    const available = availableSize();
    if (available.width <= 0 || available.height <= 0) return;
    const padding = 24;
    const zoom = clampZoom(
      Math.min(
        (available.width - padding * 2) / contentWidth,
        (available.height - padding * 2) / contentHeight,
        1
      )
    );
    const x = Math.max(padding, (available.width - contentWidth * zoom) / 2);
    const y = Math.max(padding / 2, (available.height - contentHeight * zoom) / 2);
    nav.setView({ x: contentWidth * zoom > available.width ? 0 : x, y, zoom }, { animate: true, forceCommit: true });
  }, [availableSize, contentHeight, contentWidth, nav]);

  const focusStage = useCallback(
    (stageId: string, animate = true) => {
      const index = journey.stages.findIndex((s) => s.id === stageId);
      if (index === -1) return;
      const available = availableSize();
      if (available.width <= 0) return;
      const { zoom } = nav.getView();
      const coord = stageCoords[index];
      nav.setView(
        {
          x: available.width / 2 - (coord.x + dims.colWidth / 2) * zoom,
          y: available.height / 2 - (coord.y + STAGE_FOCUS_OFFSET_Y) * zoom,
        },
        { animate }
      );
    },
    [availableSize, dims.colWidth, journey.stages, nav, stageCoords]
  );

  // Toolbar-driven zoom, fit and reset. Zoom changes made by gestures are echoed back by the
  // owner through `zoomLevel` and ignored by `syncExternalZoom`.
  const previousTriggersRef = useRef({ fit: fitTrigger, reset: resetViewTrigger });
  useEffect(() => {
    const previous = previousTriggersRef.current;
    previousTriggersRef.current = { fit: fitTrigger, reset: resetViewTrigger };
    if (fitTrigger !== previous.fit && fitTrigger) {
      fitToView();
      return;
    }
    if (resetViewTrigger !== previous.reset && resetViewTrigger) {
      goHome(1, true);
      return;
    }
    nav.syncExternalZoom(zoomLevel);
  }, [zoomLevel, fitTrigger, resetViewTrigger, fitToView, goHome, nav]);

  // Re-establish a sensible view when the loan or the density tier changes (e.g. rotation).
  const homeKey = `${instance.instanceId}|${tier}`;
  const homeKeyRef = useRef(homeKey);
  useEffect(() => {
    if (homeKeyRef.current === homeKey) return;
    homeKeyRef.current = homeKey;
    goHome();
  }, [homeKey, goHome]);

  // ---------------------------------------------------------------------------
  // Replay camera
  // ---------------------------------------------------------------------------
  const replayToken =
    isReplaying && replayStepIndex >= 0 ? instance.actualPath[replayStepIndex] ?? null : null;

  useEffect(() => {
    if (!replayToken) return;
    focusStage(replayToken.split(':')[0]);
    // Intentionally keyed on replay steps only: focusStage changes identity with layout, and
    // re-centring on every layout change would fight the user while replay is running.
  }, [replayToken, replayStepIndex]);

  // ---------------------------------------------------------------------------
  // Connectors & overlays (memoised; independent of pan / zoom)
  // ---------------------------------------------------------------------------
  const isMini = tier === 'mini';
  const { colWidth, colGap } = dims;
  const { anchorY, tileSize } = tierConfig;

  const stageEdges = useCallback(
    (index: number) => {
      const coord = stageCoords[index];
      if (isMini) {
        const centre = coord.x + colWidth / 2;
        return { left: centre - tileSize / 2 - 5, right: centre + tileSize / 2 + 2, y: coord.y + anchorY, centre };
      }
      return { left: coord.x - 4, right: coord.x + colWidth, y: coord.y + anchorY, centre: coord.x + colWidth / 2 };
    },
    [anchorY, colWidth, isMini, stageCoords, tileSize]
  );

  const connectors = useMemo(
    () =>
      journey.stages.slice(0, -1).map((stage, index) => {
        const next = journey.stages[index + 1];
        const from = stageEdges(index);
        const to = stageEdges(index + 1);
        const variant = connectorVariant(getStageStatus(stage.id), getStageStatus(next.id));
        const sx = from.right;
        const sy = from.y;
        const tx = to.left;
        const ty = to.y;
        const bend = Math.max((tx - sx) * 0.5, 24);
        const d =
          Math.abs(sy - ty) < 1
            ? `M ${sx} ${sy} L ${tx} ${ty}`
            : `M ${sx} ${sy} C ${sx + bend} ${sy}, ${tx - bend} ${ty}, ${tx} ${ty}`;
        return (
          <path
            key={`conn-${stage.id}-${next.id}`}
            d={d}
            className={`ljv-connector is-${variant}`}
            markerEnd={`url(#${instanceId}-arrow-${variant})`}
          />
        );
      }),
    [journey.stages, stageEdges, getStageStatus, instanceId]
  );

  const clarificationLoop = useMemo(() => {
    if (instance.overallStatus !== 'SENT_BACK' || journey.stages.length === 0) return null;
    let index = journey.stages.findIndex((s) => getStageStatus(s.id) === 'SENT_BACK');
    if (index === -1) index = journey.stages.findIndex((s) => s.hasClarificationLoop);
    if (index === -1) index = Math.min(Math.floor(journey.stages.length / 2), journey.stages.length - 1);
    const coord = stageCoords[index];
    // Regular/compact: the loop sits over the left half of the card so it never collides with the
    // rework flag (top-right). Mini: centred over the tile.
    const centre = isMini ? coord.x + colWidth / 2 : coord.x + colWidth * 0.32;
    const spread = isMini ? 14 : Math.min(56, colWidth * 0.22);
    const top = coord.y - 2;
    const lift = isMini ? 22 : 28;
    return (
      <g className="ljv-clarification-loop">
        <path
          d={`M ${centre + spread} ${top} C ${centre + spread} ${top - lift}, ${centre - spread} ${top - lift}, ${centre - spread} ${top}`}
          className="ljv-connector is-rework is-loop"
          markerEnd={`url(#${instanceId}-arrow-rework)`}
        />
        {!isMini && (
          <g className="ljv-loop-label">
            <rect x={centre - 38} y={top - 30} width={76} height={16} rx={8} />
            <text x={centre} y={top - 19} textAnchor="middle">
              ↺ Clarification
            </text>
          </g>
        )}
        <title>Returned for clarification</title>
      </g>
    );
  }, [instance.overallStatus, journey.stages, getStageStatus, stageCoords, colWidth, isMini, instanceId]);

  const rejectionBranch = useMemo(() => {
    if (instance.overallStatus !== 'REJECTED' || journey.stages.length === 0) return null;
    const found = journey.stages.findIndex((s) => s.id === instance.currentStageId);
    const index = found >= 0 ? found : 0;
    const edge = stageEdges(index);
    const radius = isMini ? 8 : 11;
    const sx = edge.right;
    const sy = edge.y + (isMini ? 14 : 22);
    const cx = stageCoords[index].x + colWidth + colGap / 2;
    const cy = sy + (isMini ? 20 : 28);
    const cross = radius * 0.42;
    return (
      <g className="ljv-rejection-branch">
        <path d={`M ${sx} ${sy} Q ${cx} ${sy}, ${cx} ${cy - radius}`} className="ljv-connector is-rejected is-terminal" />
        <circle cx={cx} cy={cy} r={radius} className="ljv-terminal-node" />
        <path
          d={`M ${cx - cross} ${cy - cross} L ${cx + cross} ${cy + cross} M ${cx + cross} ${cy - cross} L ${cx - cross} ${cy + cross}`}
          className="ljv-terminal-cross"
        />
        {!isMini && (
          <text x={cx} y={cy + radius + 13} textAnchor="middle" className="ljv-terminal-label">
            Rejected
          </text>
        )}
        <title>Journey terminated: rejected</title>
      </g>
    );
  }, [instance.overallStatus, instance.currentStageId, journey.stages, stageEdges, stageCoords, colWidth, colGap, isMini]);

  // ---------------------------------------------------------------------------
  // Render
  // ---------------------------------------------------------------------------
  const helpId = `${instanceId}-canvas-help`;

  return (
    <>
      <div
        ref={containerRef}
        className={`ljv-canvas-scroll ljv-density-${tier}`}
        data-ljv-density={tier}
        style={{ '--ljv-rail-top-bar-height': `${RAIL_TOP_BAR_HEIGHT}px` } as React.CSSProperties}
        role="region"
        aria-label="Interactive Journey Swimlane Canvas"
        aria-describedby={helpId}
        tabIndex={0}
      >
        <span id={helpId} className="ljv-visually-hidden">
          Drag or use the arrow keys to pan. Use Ctrl plus scroll, pinch, or the plus and minus keys to zoom.
          Press Tab to move between stages and Enter to open details.
          {onStageMove && ' Drag a stage, or press Alt plus Up or Down arrow, to move it to another swimlane.'}
        </span>
        <span ref={liveRegionRef} className="ljv-visually-hidden" role="status" aria-live="polite" />

        {/* Layer 1: swimlane bands (full width, follow vertical pan) */}
        <div className="ljv-stationary-lanes-layer" aria-hidden="true">
          <div ref={laneTrackRef} className="ljv-lane-track">
            {journey.swimlanes.map((lane, index) => (
              <div
                key={lane.id}
                ref={(el) => {
                  laneBandRefs.current[index] = el;
                }}
                className={`ljv-lane-band ${index % 2 === 0 ? 'is-odd' : 'is-even'}`}
                style={{ '--ljv-lane-accent': lane.accentColor } as React.CSSProperties}
              />
            ))}
          </div>
        </div>

        {/* Layer 2: journey content (pans and zooms) */}
        <div
          ref={viewportRef}
          className="ljv-canvas-viewport"
          style={{ width: `${dims.totalWidth}px`, height: `${dims.totalHeight}px` }}
        >
          <svg
            className="ljv-connector-layer"
            width={dims.totalWidth}
            height={dims.totalHeight}
            aria-hidden="true"
            focusable="false"
          >
            <defs>
              {MARKER_VARIANTS.map((variant) => (
                <marker
                  key={variant}
                  id={`${instanceId}-arrow-${variant}`}
                  viewBox="0 0 10 10"
                  refX="8"
                  refY="5"
                  markerWidth="9"
                  markerHeight="9"
                  markerUnits="userSpaceOnUse"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 1 L 10 5 L 0 9 z" className={`ljv-marker is-${variant}`} />
                </marker>
              ))}
            </defs>
            {connectors}
            {clarificationLoop}
            {rejectionBranch}
          </svg>

          {onStageMove && <div ref={dropSlotRef} className="ljv-drop-slot" hidden aria-hidden="true" />}

          {journey.stages.map((stage, index) => {
            const coord = stageCoords[index];
            const ownsSelection = selectedStageId === stage.id;
            const ownsReplay =
              replayToken !== null && (replayToken === stage.id || replayToken.startsWith(`${stage.id}:`));
            return (
              <StageNode
                key={stage.id}
                stage={stage}
                index={index}
                x={coord.x}
                y={coord.y}
                width={colWidth}
                tier={tier}
                status={getStageStatus(stage.id)}
                stageState={instance.stageInstances[stage.id]}
                activityStates={instance.activityInstances}
                isCurrent={stage.id === instance.currentStageId}
                isSelected={ownsSelection && !selectedActivityId}
                selectedActivityId={ownsSelection ? selectedActivityId : null}
                isExpanded={!!expandedStages[stage.id]}
                replayToken={ownsReplay ? replayToken : null}
                onSelectStage={onSelectStage}
                onSelectActivity={onSelectActivity}
                onToggleExpandStage={onToggleExpandStage}
                onMoveByKeyboard={onStageMove ? handleKeyboardMove : undefined}
              />
            );
          })}
        </div>

        {/* Layer 3: pinned swimlane header rail (fixed horizontally, follows vertical pan) */}
        <div
          className={`ljv-pinned-header-rail ${isRailCollapsed ? 'is-collapsed' : 'is-expanded'}`}
          style={{ width: `${railWidth}px` }}
        >
          {/* Fixed title region: never transformed, never overlapped. */}
          <div className="ljv-rail-top-bar">
            {!isRailCollapsed && <span className="ljv-rail-title">Swimlanes</span>}
            <button
              type="button"
              onClick={() => setRailPreference(!isRailCollapsed)}
              className="ljv-rail-toggle-btn"
              title={isRailCollapsed ? 'Expand swimlane headers' : 'Collapse headers to glance view'}
              aria-label={isRailCollapsed ? 'Expand swimlane headers' : 'Collapse headers to glance view'}
              aria-expanded={!isRailCollapsed}
            >
              {isRailCollapsed ? (
                <ChevronRight className="ljv-icon-sm" aria-hidden="true" />
              ) : (
                <ChevronLeft className="ljv-icon-sm" aria-hidden="true" />
              )}
            </button>
          </div>

          {/* Lane headers live in their own clipped viewport below the title bar. */}
          <div className="ljv-rail-lanes">
            <div ref={headerTrackRef} className="ljv-rail-track">
              {journey.swimlanes.map((lane, index) => {
                const stagesInLane = journey.stages.filter((s) => s.swimlane === lane.id);
                const badge = lane.badge || lane.title || '';
                return (
                  <div
                    key={lane.id}
                    ref={(el) => {
                      laneHeaderRefs.current[index] = el;
                    }}
                    className={`ljv-lane-header ${isRailCollapsed ? 'is-collapsed' : 'is-expanded'}`}
                    style={{ '--ljv-lane-accent': lane.accentColor } as React.CSSProperties}
                  >
                    {isRailCollapsed ? (
                      <div className="ljv-glance-view">
                        <span className="ljv-glance-badge" title={`${lane.title} (${badge})`}>
                          {badge.slice(0, 3)}
                        </span>
                        <div className="ljv-glance-pips" title="Stage status distribution (click to navigate)">
                          {stagesInLane.map((stage) => {
                            const status = getStageStatus(stage.id);
                            return (
                              <button
                                key={stage.id}
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  focusStage(stage.id);
                                }}
                                className={`ljv-glance-pip is-${statusClassName(status)}`}
                                title={`${stage.name}: ${status} (click to navigate)`}
                                aria-label={`Navigate to ${stage.name}, status ${status}`}
                              />
                            );
                          })}
                        </div>
                      </div>
                    ) : (
                      <div className="ljv-lane-header-content">
                        <div className="ljv-lane-header-top">
                          <span className="ljv-lane-badge">{badge}</span>
                          <span className="ljv-lane-number">Lane {String(index + 1).padStart(2, '0')}</span>
                        </div>
                        <h3 className="ljv-lane-title" title={lane.title}>
                          {lane.title}
                        </h3>
                        <p className="ljv-lane-desc">{lane.roleDescription}</p>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Status bar hint */}
      <div className={`ljv-status-bar ljv-density-${tier}`}>
        <div className="ljv-status-hint">
          <Info className="ljv-icon-sm ljv-status-hint-icon" aria-hidden="true" />
          <span className="ljv-hint-long">
            Select any stage or sub-activity to inspect ownership, timing and step transitions.
          </span>
          <span className="ljv-hint-short">Tap a stage for details</span>
        </div>
        <div className="ljv-status-keys" aria-hidden="true">
          <span className="ljv-keys-pointer">
            <kbd>Drag</kbd> pan · <kbd>Ctrl</kbd> + <kbd>Scroll</kbd> zoom
          </span>
          <span className="ljv-keys-touch">Drag to pan · pinch to zoom</span>
        </div>
      </div>
    </>
  );
};
