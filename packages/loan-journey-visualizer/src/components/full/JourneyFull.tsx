import { forwardRef, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react';
import { useIsomorphicLayoutEffect } from '../../hooks/useIsomorphicLayoutEffect';
import { contentBounds, layoutJourney, type Box } from '../../core/layout/layout';
import type { JourneyModel } from '../../core/model/model';
import { nodeLabel } from '../../core/model/model';
import { computeJourneyMetrics } from '../../core/metrics/metrics';
import type { ReplayAction } from '../../core/replay/replay';
import { useCamera, type CameraView } from '../../hooks/useCamera';
import { useContainerSize } from '../../hooks/useContainerSize';
import { useFullscreen } from '../../hooks/useFullscreen';
import { useJourneyReplay } from '../../hooks/useJourneyReplay';
import { formatDateTime, type FormatOptions } from '../../utils/format';
import { DetailsDialog } from '../details/DetailsDialog';
import { SummaryContent } from '../companions/SummaryContent';
import { Dialog } from '../shared/Dialog';
import { Root, type ThemeMode } from '../shared/Root';
import { activityInfo, resolveSelection, selectionKey, stageInfo } from '../shared/selection';
import type { JourneySelection, JourneyVisualizerHandle, LoanJourneyVisualizerProps } from '../types';
import { liveDisplay, replayDisplay } from './display';
import { JourneyHeader } from './JourneyHeader';
import { LaneRail } from './LaneRail';
import { Legend } from './Legend';
import { Minimap, type MinimapHandle } from './Minimap';
import { ReplayBar } from './ReplayBar';
import { Scene } from './Scene';
import { Toolbar } from './Toolbar';

export interface JourneyFullProps
  extends Pick<
    LoanJourneyVisualizerProps,
    | 'height'
    | 'ariaLabel'
    | 'defaultExpanded'
    | 'initialView'
    | 'showHeader'
    | 'showMinimap'
    | 'showLegend'
    | 'replayEnabled'
    | 'replay'
    | 'onReplayChange'
    | 'detailsMode'
    | 'selection'
    | 'defaultSelection'
    | 'onSelectionChange'
    | 'onStageSelect'
    | 'onActivitySelect'
    | 'className'
    | 'style'
  > {
  model: JourneyModel;
  theme: ThemeMode;
  reducedMotion: boolean;
  format: FormatOptions;
  now: number;
}

const RAIL_W = 212;
const RAIL_W_COLLAPSED = 60;

function initialExpanded(model: JourneyModel, mode: JourneyFullProps['defaultExpanded']): Set<string> {
  const withActs = model.stages.filter((s) => s.activities.length > 0);
  if (mode === 'all') return new Set(withActs.map((s) => s.id));
  if (mode === 'none') return new Set();
  if (Array.isArray(mode)) return new Set(mode.filter((id) => model.stageById.get(id)?.activities.length));
  const cur = model.current ? model.stageById.get(model.current.stageId) : undefined;
  return new Set(cur && cur.activities.length ? [cur.id] : []);
}

export const JourneyFull = forwardRef<JourneyVisualizerHandle, JourneyFullProps>(function JourneyFull(props, ref) {
  const { model, theme, reducedMotion, format, now } = props;
  const rootRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const minimapRef = useRef<MinimapHandle>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const liveRef = useRef<HTMLDivElement>(null);
  const worldRef = useRef<HTMLDivElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const railRef = useRef<HTMLDivElement>(null);
  const varTargets = useMemo(() => [gridRef, railRef], []);

  const size = useContainerSize(frameRef);
  const narrow = size.width > 0 && size.width < 760;
  const [railCollapsed, setRailCollapsed] = useState<boolean | null>(null);
  const rail = railCollapsed ?? (size.width > 0 && size.width < 680);
  const [zoom, setZoom] = useState(1);
  const [whereOpen, setWhereOpen] = useState(false);
  const fullscreen = useFullscreen(rootRef);
  // While fullscreen, only the root's subtree is painted, so dialogs must render inside it.
  const dialogContainer = fullscreen.active ? rootRef.current : null;

  // ---- expansion (kept across data updates of the same instance) ----
  const instanceId = model.data.execution.instanceId;
  const [expanded, setExpanded] = useState(() => initialExpanded(model, props.defaultExpanded));
  const lastInstance = useRef(instanceId);
  useEffect(() => {
    if (lastInstance.current !== instanceId) {
      lastInstance.current = instanceId;
      setExpanded(initialExpanded(model, props.defaultExpanded));
    } else {
      setExpanded((prev) => new Set([...prev].filter((id) => model.stageById.has(id))));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [model]);

  const layout = useMemo(() => layoutJourney(model, expanded), [model, expanded]);
  const metrics = useMemo(() => computeJourneyMetrics(model, now), [model, now]);

  // ---- replay ----
  const replayEnabled = props.replayEnabled ?? true;
  const replay = useJourneyReplay(model, props.replay ?? {});
  const display = useMemo(() => (replay.snapshot ? replayDisplay(model, replay.snapshot) : liveDisplay(model)), [model, replay.snapshot]);

  // ---- camera ----
  const insets = useMemo(
    () => ({ left: (rail ? RAIL_W_COLLAPSED : RAIL_W) + 8, top: 60, right: 12, bottom: replay.active ? (narrow ? 168 : 132) : 16 }),
    [rail, replay.active, narrow],
  );
  const onFrame = useCallback((v: CameraView) => {
    const el = viewportRef.current;
    if (el) minimapRef.current?.update(v, { width: el.clientWidth, height: el.clientHeight });
  }, []);
  const camera = useCamera({
    viewportRef,
    transformRef: worldRef,
    varTargets,
    world: { width: layout.width, height: layout.height },
    insets,
    reducedMotion,
    onZoomChange: setZoom,
    onFrame,
  });

  const boxFor = useCallback(
    (key: string | undefined): Box | undefined => {
      if (!key) return undefined;
      if (key.endsWith('#rework')) {
        const sid = key.slice(0, -7);
        return layout.excursions.find((e) => e.stageId === sid) ?? layout.stages.get(sid);
      }
      return layout.activities.get(key) ?? layout.stages.get(key);
    },
    [layout],
  );

  const goToCurrent = useCallback(
    (animate = true) => {
      const key = model.current?.stageId;
      const box = key ? layout.stages.get(key) : undefined;
      if (!box) {
        camera.fit({ animate, box: contentBounds(layout) });
        return;
      }
      // Show the current stage with one column of context on each side when that stays
      // readable (zoom >= 0.6); otherwise frame the current stage alone.
      const span = 360;
      const availW = size.width - insets.left - insets.right - 96;
      const wide = { x: box.x - span, y: box.y - 40, w: box.w + span * 2, h: box.h + 80 };
      const target = availW / wide.w >= 0.6 ? wide : { x: box.x - 40, y: box.y - 40, w: box.w + 80, h: box.h + 80 };
      camera.focus(target, { animate, zoom: 0.9 });
    },
    [camera, layout, model, size.width, insets],
  );

  // Initial view once the viewport has a size, and again when a different instance loads.
  // While the user has not moved the camera since homing, a resize (e.g. the host layout
  // settling after first paint) re-applies the initial view instead of merely clamping.
  const homed = useRef<{ id: string; view: CameraView } | null>(null);
  useIsomorphicLayoutEffect(() => {
    if (size.width === 0 || size.height === 0) return;
    const h = homed.current;
    if (h && h.id === instanceId) {
      const v = camera.getView();
      const untouched = v.x === h.view.x && v.y === h.view.y && v.zoom === h.view.zoom;
      if (!untouched) {
        camera.refresh();
        return;
      }
    }
    if ((props.initialView ?? 'current') === 'fit' || !model.current) camera.fit({ animate: false, box: contentBounds(layout) });
    else goToCurrent(false);
    homed.current = { id: instanceId, view: camera.getView() };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [size.width, size.height, instanceId, rail]);
  // Layout changes (expand/collapse, data updates) keep the camera where it is, clamped.
  useIsomorphicLayoutEffect(() => {
    if (homed.current) camera.refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layout]);

  // ---- selection ----
  const controlled = props.selection !== undefined;
  const [inner, setInner] = useState<JourneySelection | null>(props.defaultSelection ?? null);
  const selection = resolveSelection(model, controlled ? props.selection : inner);
  const selKey = selectionKey(selection);
  const lastInternal = useRef<string | undefined>(undefined);

  const commitSelection = useCallback(
    (sel: JourneySelection | null, el?: HTMLElement) => {
      if (el) returnFocusRef.current = el;
      lastInternal.current = selectionKey(sel);
      if (!controlled) setInner(sel);
      props.onSelectionChange?.(sel);
      if (sel?.kind === 'stage' || sel?.kind === 'rework') {
        const info = stageInfo(model, sel.stageId);
        if (info) props.onStageSelect?.(info);
      } else if (sel?.kind === 'activity') {
        const info = activityInfo(model, sel.stageId, sel.activityId);
        if (info) props.onActivitySelect?.(info);
      }
      if (sel && replay.state.phase === 'playing') replay.dispatch({ type: 'pause' });
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [controlled, model, props.onSelectionChange, props.onStageSelect, props.onActivitySelect, replay.state.phase],
  );

  // Selection changed from outside (e.g. a timeline): bring it into view.
  useEffect(() => {
    if (!selKey || selKey === lastInternal.current) return;
    lastInternal.current = selKey;
    if (selection?.kind === 'activity' && !expanded.has(selection.stageId)) {
      setExpanded((prev) => new Set(prev).add(selection.stageId));
      return; // the next run (after layout) focuses the activity row
    }
    const box = boxFor(selKey);
    if (box) camera.focus(box, { ifNeeded: true, padding: 80 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selKey]);
  useEffect(() => {
    if (selection?.kind === 'activity' && lastInternal.current === selKey) {
      const box = layout.activities.get(selKey ?? '');
      if (box) camera.focus(box, { ifNeeded: true, padding: 80 });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layout]);

  const onSelectStage = useCallback((stageId: string, el: HTMLElement) => commitSelection({ kind: 'stage', stageId }, el), [commitSelection]);
  const onSelectActivity = useCallback((stageId: string, activityId: string, el: HTMLElement) => commitSelection({ kind: 'activity', stageId, activityId }, el), [commitSelection]);
  const onSelectRework = useCallback((stageId: string, el: HTMLElement) => commitSelection({ kind: 'rework', stageId }, el), [commitSelection]);
  const onToggle = useCallback((stageId: string) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(stageId)) next.delete(stageId);
      else next.add(stageId);
      return next;
    });
  }, []);
  const onFocusNode = useCallback(
    (key: string) => {
      const box = boxFor(key);
      if (box) camera.focus(box, { ifNeeded: true, padding: 32 });
    },
    [boxFor, camera],
  );

  // ---- replay follow, auto-expand, announcements ----
  const follow = props.replay?.followCamera ?? true;
  const snap = replay.snapshot;
  useEffect(() => {
    if (!snap) return;
    if (snap.focusActivityKey && !expanded.has(snap.focusStageId)) {
      setExpanded((prev) => new Set(prev).add(snap.focusStageId));
    }
    const ev = model.events[snap.index];
    if (ev && liveRef.current) {
      liveRef.current.textContent = `Step ${snap.index + 1} of ${model.events.length}: ${ev.title ?? ev.resolvedStatus.label}. ${nodeLabel(model, ev.nodeKey)}. ${[formatDateTime(ev.timestamp, format), ev.actor?.name].filter(Boolean).join(', ')}`;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [snap]);
  useEffect(() => {
    if (!snap || !follow) return;
    const box = boxFor(snap.focusActivityKey ?? snap.focusStageId) ?? layout.stages.get(snap.focusStageId);
    if (box) camera.focus(box, { ifNeeded: true, padding: 140, zoom: Math.max(0.7, camera.getView().zoom) });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [snap, layout]);
  useEffect(() => {
    if (replay.state.phase === 'ended' && liveRef.current) liveRef.current.textContent = 'Replay complete. Showing the latest recorded event.';
    const ev = model.events[replay.state.index];
    props.onReplayChange?.({ phase: replay.state.phase, index: replay.state.index, total: replay.state.total, speed: replay.state.speed, ...(ev ? { eventId: ev.id } : {}) });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [replay.state]);

  // Auto-play once (on mount or when a new instance loads).
  const autoPlayed = useRef<string | null>(null);
  useEffect(() => {
    if (props.replay?.autoPlay && replayEnabled && autoPlayed.current !== instanceId && model.events.length > 0) {
      autoPlayed.current = instanceId;
      replay.dispatch({ type: 'start' });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [instanceId]);

  const toggleReplay = useCallback(() => {
    if (replay.active) {
      replay.dispatch({ type: 'stop' });
      if (liveRef.current) liveRef.current.textContent = 'Replay closed. Showing the live journey.';
    } else {
      commitSelection(null);
      replay.dispatch({ type: 'start' });
    }
  }, [replay, commitSelection]);

  // Keyboard: arrows move between nodes when a node has focus.
  const onViewportKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement;
    if (!target.dataset.ljvNode) return;
    const keys: Record<string, number> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };
    if (e.key === 'Home' || e.key === 'End' || keys[e.key]) {
      const nodes = [...(viewportRef.current?.querySelectorAll<HTMLElement>('[data-ljv-node]') ?? [])];
      const i = nodes.indexOf(target);
      const next = e.key === 'Home' ? nodes[0] : e.key === 'End' ? nodes[nodes.length - 1] : nodes[i + (keys[e.key] ?? 0)];
      if (next) {
        e.preventDefault();
        next.focus({ preventScroll: true });
      }
    } else if (e.key === 'Escape' && replay.active) {
      replay.dispatch({ type: 'stop' });
    }
  };

  const allExpandable = useMemo(() => model.stages.filter((s) => s.activities.length > 0).map((s) => s.id), [model]);

  useImperativeHandle(
    ref,
    () => ({
      fitToView: () => camera.fit({ box: contentBounds(layout) }),
      focus: (sel) => {
        const key = selectionKey(resolveSelection(model, sel));
        const box = boxFor(key) ?? (sel ? layout.stages.get(sel.stageId) : undefined);
        if (box) camera.focus(box, { padding: 80 });
      },
      zoomTo: (z) => camera.zoomTo(z, { animate: true }),
      expandAll: () => setExpanded(new Set(allExpandable)),
      collapseAll: () => setExpanded(new Set()),
      openDetails: (sel) => commitSelection(resolveSelection(model, sel)),
      closeDetails: () => commitSelection(null),
      replay: {
        play: () => replay.dispatch({ type: 'play' }),
        pause: () => replay.dispatch({ type: 'pause' }),
        restart: () => replay.dispatch({ type: 'restart' }),
        stop: () => replay.dispatch({ type: 'stop' }),
        next: () => replay.dispatch({ type: 'next' }),
        previous: () => replay.dispatch({ type: 'prev' }),
        seek: (index: number) => replay.dispatch({ type: 'seek', index }),
        setSpeed: (speed: number) => replay.dispatch({ type: 'speed', speed }),
      },
    }),
    [camera, layout, model, boxFor, allExpandable, commitSelection, replay],
  );

  const height = props.height ?? 640;
  const activeLaneId = !replay.active && model.current && !model.finished ? model.stageById.get(model.current.stageId)?.lane.id : undefined;
  const label = props.ariaLabel ?? `${model.data.context?.title ?? model.data.definition.name} journey`;
  const showDetails = (props.detailsMode ?? 'modal') === 'modal';

  return (
    <Root ref={rootRef} theme={theme} reducedMotion={reducedMotion} className={`ljv-full${props.className ? ` ${props.className}` : ''}`} style={props.style} data-fullscreen={fullscreen.active || undefined}>
      {(props.showHeader ?? true) && <JourneyHeader model={model} metrics={metrics} format={format} compact={narrow} />}
      <div
        ref={frameRef}
        className="ljv-frame"
        style={{ height: fullscreen.active ? undefined : typeof height === 'number' ? `${height}px` : height, '--ljv-rail-w': `${rail ? RAIL_W_COLLAPSED : RAIL_W}px` } as CSSProperties}
        data-replay={replay.active || undefined}
      >
        <div
          ref={viewportRef}
          className="ljv-viewport"
          tabIndex={0}
          role="region"
          aria-roledescription="journey canvas"
          aria-label={`${label}. ${model.stages.length} stages in ${model.lanes.length} lanes. Use Tab to move between stages, arrow keys to pan when the canvas is focused.`}
          onKeyDown={onViewportKey}
        >
          <div ref={gridRef} className="ljv-grid" aria-hidden="true" />
          <Scene
            ref={worldRef}
            model={model}
            layout={layout}
            display={display}
            selectedKey={selKey}
            now={now}
            format={format}
            reducedMotion={reducedMotion}
            onSelectStage={onSelectStage}
            onSelectActivity={onSelectActivity}
            onSelectRework={onSelectRework}
            onToggle={onToggle}
            onFocusNode={onFocusNode}
          />
          <LaneRail ref={railRef} model={model} lanes={layout.lanes} collapsed={rail} activeLaneId={activeLaneId} onToggle={() => setRailCollapsed(!rail)} onLane={(i) => {
            const lane = layout.lanes[i];
            if (lane) camera.setView({ y: insets.top + 8 - lane.y * camera.getView().zoom }, { animate: true });
          }} />
        </div>
        <Toolbar
          zoom={zoom}
          compact={narrow}
          canExpand={allExpandable.length > 0}
          replayEnabled={replayEnabled}
          replayActive={replay.active}
          hasHistory={model.events.length > 0}
          fullscreen={fullscreen.active}
          hasCurrent={!!model.current}
          onExpandAll={() => setExpanded(new Set(allExpandable))}
          onCollapseAll={() => setExpanded(new Set())}
          onZoomIn={() => camera.zoomBy(1.2, { animate: true })}
          onZoomOut={() => camera.zoomBy(1 / 1.2, { animate: true })}
          onZoomReset={() => camera.zoomTo(1, { animate: true })}
          onFit={() => camera.fit({ box: contentBounds(layout) })}
          onCurrent={() => goToCurrent(true)}
          onReplay={toggleReplay}
          onFullscreen={fullscreen.toggle}
          onWhere={() => setWhereOpen(true)}
        />
        {(props.showLegend ?? true) && !narrow && <Legend model={model} />}
        {(props.showMinimap ?? true) && !narrow && !replay.active && (
          <Minimap
            ref={minimapRef}
            layout={layout}
            display={display}
            onNavigate={(wx, wy) => {
              const v = camera.getView();
              const el = viewportRef.current;
              if (!el) return;
              camera.setView({ x: insets.left + (el.clientWidth - insets.left - insets.right) / 2 - wx * v.zoom, y: insets.top + (el.clientHeight - insets.top - insets.bottom) / 2 - wy * v.zoom });
            }}
          />
        )}
        {replay.active && (
          <ReplayBar model={model} state={replay.state} dispatch={replay.dispatch as (a: ReplayAction) => void} format={format} compact={narrow} onClose={toggleReplay} />
        )}
        <div ref={liveRef} className="ljv-sr-only" aria-live="polite" aria-atomic="true" />
      </div>
      {showDetails && (
        <DetailsDialog
          model={model}
          selection={selection}
          onClose={() => commitSelection(null)}
          onNavigate={(sel) => {
            commitSelection(sel);
            const box = boxFor(selectionKey(sel));
            if (box) camera.focus(box, { ifNeeded: true, padding: 80 });
          }}
          format={format}
          now={now}
          theme={theme}
          reducedMotion={reducedMotion}
          returnFocusRef={returnFocusRef}
          container={dialogContainer}
        />
      )}
      <Dialog open={whereOpen} onClose={() => setWhereOpen(false)} title="Where is it?" subtitle={model.data.context?.reference ?? model.data.execution.instanceId} theme={theme} reducedMotion={reducedMotion} placement="center" container={dialogContainer}>
        <SummaryContent
          model={model}
          format={format}
          now={now}
          onSelectStage={(id) => {
            setWhereOpen(false);
            const box = layout.stages.get(id);
            if (box) camera.focus(box, { padding: 80 });
          }}
        />
      </Dialog>
    </Root>
  );
});
