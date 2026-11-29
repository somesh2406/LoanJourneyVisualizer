import { useCallback, useEffect, useMemo, useRef } from 'react';
import type { RefObject } from 'react';

/** Minimum and maximum canvas zoom levels shared by gestures and toolbar controls. */
export const MIN_ZOOM = 0.25;
export const MAX_ZOOM = 2;

export function clampZoom(zoom: number): number {
  if (!Number.isFinite(zoom)) return 1;
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom));
}

/** Pan offset (screen px, relative to the content inset) and zoom factor. */
export interface CanvasView {
  x: number;
  y: number;
  zoom: number;
}

export interface CanvasViewportSize {
  width: number;
  height: number;
}

export interface SetViewOptions {
  animate?: boolean;
  /** Report the resulting zoom to the owner even if it did not change (keeps toolbars in sync). */
  forceCommit?: boolean;
}

export interface UseCanvasNavigationOptions {
  containerRef: RefObject<HTMLDivElement | null>;
  /** Unscaled content size in canvas units. */
  contentWidth: number;
  contentHeight: number;
  /** Screen-space area on the left / top covered by pinned overlays (header rail, top bar). */
  insetLeft: number;
  insetTop: number;
  initialZoom: number;
  /**
   * Writes the view to the DOM. Called inside an animation frame; must not set React state.
   */
  onRender: (view: CanvasView) => void;
  /** Notifies the owner (throttled) that a gesture or animation changed the zoom level. */
  onZoomCommit: (zoom: number) => void;
  /** Called whenever the measured viewport size changes (including the first measurement). */
  onResize?: (size: CanvasViewportSize, previous: CanvasViewportSize) => void;
}

export interface CanvasNavigation {
  getView: () => CanvasView;
  getViewportSize: () => CanvasViewportSize;
  /** Moves the view. Animated moves are cancelled by any user gesture. */
  setView: (next: Partial<CanvasView>, options?: SetViewOptions) => void;
  /** Zooms by `factor` keeping the point under (clientX, clientY) fixed; defaults to the viewport centre. */
  zoomAtPoint: (factor: number, clientX?: number, clientY?: number, options?: { animate?: boolean }) => void;
  /** Applies a zoom level coming from outside (e.g. toolbar), anchored on the viewport centre. */
  syncExternalZoom: (zoom: number) => void;
  /** Re-renders the current view synchronously (after layout changes). */
  renderNow: () => void;
  /** Converts a client (viewport) point to canvas content coordinates. Single source of truth. */
  clientToWorld: (clientX: number, clientY: number) => { x: number; y: number };
  /** Pans by a screen-space delta (used e.g. for edge auto-scroll while dragging an item). */
  panBy: (dx: number, dy: number) => void;
  /** Abandons an in-progress canvas pan / pinch (e.g. when a long-press turns into an item drag). */
  cancelPointerGesture: () => void;
}

/** Sentinel for `committedZoomRef`: our own view change will report its zoom shortly. */
const FORCED_COMMIT_PENDING = -1;
const PAN_THRESHOLD_MOUSE = 3;
const PAN_THRESHOLD_TOUCH = 8;
const ZOOM_COMMIT_DELAY_MS = 60;
const INTERACTION_IDLE_MS = 160;
const ANIMATION_MS = 320;
const WHEEL_ZOOM_SENSITIVITY = 0.0025;
const MAX_WHEEL_ZOOM_DELTA = 60;
/**
 * Notched mouse wheels deliver large discrete deltas (~100px or 3 lines). Applied in one frame
 * they make the canvas jump; spreading them over a few frames reads as continuous motion, the
 * way browsers smooth-scroll pages. Each frame applies this fraction of the remaining distance
 * (~95% within 7 frames). Trackpad deltas are small and frequent and are applied immediately,
 * so smoothing never adds latency to already-continuous input.
 */
const WHEEL_SMOOTHING = 0.35;
const NOTCHED_WHEEL_MIN_DELTA = 50;

function isNotchedWheel(e: WheelEvent): boolean {
  if (e.deltaMode !== 0) return true;
  const ax = Math.abs(e.deltaX);
  const ay = Math.abs(e.deltaY);
  return (ax === 0 && ay >= NOTCHED_WHEEL_MIN_DELTA && Number.isInteger(e.deltaY)) ||
    (ay === 0 && ax >= NOTCHED_WHEEL_MIN_DELTA && Number.isInteger(e.deltaX));
}

/** Native controls keep their default behaviour; the canvas never pans from them. */
const CONTROL_SELECTOR = 'button, a[href], input, select, textarea, [contenteditable="true"]';
/** Journey items: clicking selects; mouse drags starting on them do not pan. */
const ITEM_SELECTOR = '[data-ljv-item]';

type Gesture =
  | { kind: 'pending' | 'pan'; pointerId: number; pointerType: string; startX: number; startY: number; lastX: number; lastY: number }
  | { kind: 'pinch'; startDistance: number; startZoom: number; lastMidX: number; lastMidY: number };

function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
    : false;
}

function isTextEntryTarget(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  return !!target.closest('input, textarea, select, [contenteditable="true"]');
}

/**
 * Imperative pan / zoom controller for the journey canvas.
 *
 * All pointer, wheel and keyboard handling uses native listeners so that
 * - `preventDefault()` works for wheel / touch (React registers wheel listeners as passive), and
 * - continuous movement never triggers React re-renders: the view lives in a ref and is
 *   written to the DOM at most once per animation frame through `onRender`.
 */
export function useCanvasNavigation(options: UseCanvasNavigationOptions): CanvasNavigation {
  const optionsRef = useRef(options);
  optionsRef.current = options;

  const viewRef = useRef<CanvasView>({ x: 0, y: 0, zoom: clampZoom(options.initialZoom) });
  const sizeRef = useRef<CanvasViewportSize>({ width: 0, height: 0 });
  const frameRef = useRef<number | null>(null);
  const tweenRef = useRef<number | null>(null);
  const commitTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const committedZoomRef = useRef<number>(viewRef.current.zoom);
  const cancelGestureRef = useRef<() => void>(() => undefined);

  const clampView = useCallback((view: CanvasView): CanvasView => {
    const { width, height } = sizeRef.current;
    const { contentWidth, contentHeight, insetLeft, insetTop } = optionsRef.current;
    const availableWidth = width - insetLeft;
    const availableHeight = height - insetTop;
    if (availableWidth <= 0 || availableHeight <= 0) return view;

    const scaledWidth = contentWidth * view.zoom;
    const scaledHeight = contentHeight * view.zoom;
    // Allow a bounded overscroll margin, but always keep part of the journey on screen.
    const marginX = Math.min(availableWidth * 0.4, 240);
    const marginY = Math.min(availableHeight * 0.4, 160);
    const minX = Math.min(0, availableWidth - scaledWidth) - marginX;
    const minY = Math.min(0, availableHeight - scaledHeight) - marginY;

    return {
      zoom: view.zoom,
      x: Math.min(marginX, Math.max(minX, view.x)),
      y: Math.min(marginY, Math.max(minY, view.y)),
    };
  }, []);

  const flush = useCallback(() => {
    frameRef.current = null;
    viewRef.current = clampView(viewRef.current);
    optionsRef.current.onRender(viewRef.current);
  }, [clampView]);

  const scheduleRender = useCallback(() => {
    if (frameRef.current !== null) return;
    if (typeof requestAnimationFrame === 'undefined') {
      flush();
      return;
    }
    frameRef.current = requestAnimationFrame(flush);
  }, [flush]);

  const renderNow = useCallback(() => {
    if (frameRef.current !== null && typeof cancelAnimationFrame !== 'undefined') {
      cancelAnimationFrame(frameRef.current);
    }
    flush();
  }, [flush]);

  const commitZoom = useCallback(() => {
    if (commitTimerRef.current !== null) return;
    commitTimerRef.current = setTimeout(() => {
      commitTimerRef.current = null;
      const zoom = viewRef.current.zoom;
      if (Math.abs(zoom - committedZoomRef.current) > 1e-4) {
        committedZoomRef.current = zoom;
        optionsRef.current.onZoomCommit(zoom);
      }
    }, ZOOM_COMMIT_DELAY_MS);
  }, []);

  // Pending smoothed wheel input (see WHEEL_SMOOTHING).
  const smoothRef = useRef<{
    frame: number | null;
    panX: number;
    panY: number;
    zoomTarget: number | null;
    anchorX: number;
    anchorY: number;
  }>({ frame: null, panX: 0, panY: 0, zoomTarget: null, anchorX: 0, anchorY: 0 });

  const stopSmoothing = useCallback(() => {
    const smooth = smoothRef.current;
    if (smooth.frame !== null) cancelAnimationFrame(smooth.frame);
    smooth.frame = null;
    smooth.panX = 0;
    smooth.panY = 0;
    smooth.zoomTarget = null;
  }, []);

  const cancelAnimation = useCallback(() => {
    if (tweenRef.current !== null) {
      cancelAnimationFrame(tweenRef.current);
      tweenRef.current = null;
    }
    stopSmoothing();
  }, [stopSmoothing]);

  const setView = useCallback(
    (next: Partial<CanvasView>, { animate = false, forceCommit = false }: SetViewOptions = {}) => {
      cancelAnimation();
      const from = viewRef.current;
      const target = clampView({
        x: next.x ?? from.x,
        y: next.y ?? from.y,
        zoom: clampZoom(next.zoom ?? from.zoom),
      });
      if (forceCommit) committedZoomRef.current = FORCED_COMMIT_PENDING;
      const zoomChanged = forceCommit || target.zoom !== from.zoom;

      if (!animate || prefersReducedMotion() || typeof requestAnimationFrame === 'undefined') {
        viewRef.current = target;
        scheduleRender();
        if (zoomChanged) commitZoom();
        return;
      }

      const startTime = performance.now();
      const step = (now: number) => {
        const t = Math.min(1, (now - startTime) / ANIMATION_MS);
        const eased = 1 - Math.pow(1 - t, 3);
        viewRef.current = {
          x: from.x + (target.x - from.x) * eased,
          y: from.y + (target.y - from.y) * eased,
          zoom: from.zoom + (target.zoom - from.zoom) * eased,
        };
        optionsRef.current.onRender(viewRef.current);
        if (t < 1) {
          tweenRef.current = requestAnimationFrame(step);
        } else {
          tweenRef.current = null;
          viewRef.current = target;
          if (zoomChanged) commitZoom();
        }
      };
      tweenRef.current = requestAnimationFrame(step);
    },
    [cancelAnimation, clampView, commitZoom, scheduleRender]
  );

  /** Computes the view that zooms to `zoom` while keeping the local point (px, py) fixed. */
  const viewForZoomAt = useCallback((zoom: number, localX: number, localY: number): CanvasView => {
    const view = viewRef.current;
    const { insetLeft, insetTop } = optionsRef.current;
    const px = localX - insetLeft;
    const py = localY - insetTop;
    const worldX = (px - view.x) / view.zoom;
    const worldY = (py - view.y) / view.zoom;
    return { zoom, x: px - worldX * zoom, y: py - worldY * zoom };
  }, []);

  const toLocalPoint = useCallback((clientX?: number, clientY?: number) => {
    const el = optionsRef.current.containerRef.current;
    const size = sizeRef.current;
    const { insetLeft, insetTop } = optionsRef.current;
    if (!el || clientX === undefined || clientY === undefined) {
      return { x: insetLeft + (size.width - insetLeft) / 2, y: insetTop + (size.height - insetTop) / 2 };
    }
    const rect = el.getBoundingClientRect();
    return { x: clientX - rect.left, y: clientY - rect.top };
  }, []);

  const panBy = useCallback(
    (dx: number, dy: number) => {
      const view = viewRef.current;
      viewRef.current = clampView({ zoom: view.zoom, x: view.x + dx, y: view.y + dy });
      scheduleRender();
    },
    [clampView, scheduleRender]
  );

  const clientToWorld = useCallback(
    (clientX: number, clientY: number) => {
      const local = toLocalPoint(clientX, clientY);
      const view = viewRef.current;
      const { insetLeft, insetTop } = optionsRef.current;
      return { x: (local.x - insetLeft - view.x) / view.zoom, y: (local.y - insetTop - view.y) / view.zoom };
    },
    [toLocalPoint]
  );

  const stepSmoothing = useCallback(() => {
    const smooth = smoothRef.current;
    smooth.frame = null;
    let next = viewRef.current;

    if (smooth.zoomTarget !== null) {
      const remaining = smooth.zoomTarget - next.zoom;
      const zoom = Math.abs(remaining) < 1e-3 ? smooth.zoomTarget : next.zoom + remaining * WHEEL_SMOOTHING;
      // Re-anchor every frame so the point under the cursor stays fixed throughout.
      next = viewForZoomAt(zoom, smooth.anchorX, smooth.anchorY);
      if (zoom === smooth.zoomTarget) smooth.zoomTarget = null;
      commitZoom();
    }

    if (smooth.panX !== 0 || smooth.panY !== 0) {
      const stepX = Math.abs(smooth.panX) < 0.5 ? smooth.panX : smooth.panX * WHEEL_SMOOTHING;
      const stepY = Math.abs(smooth.panY) < 0.5 ? smooth.panY : smooth.panY * WHEEL_SMOOTHING;
      next = { zoom: next.zoom, x: next.x + stepX, y: next.y + stepY };
      smooth.panX -= stepX;
      smooth.panY -= stepY;
    }

    viewRef.current = clampView(next);
    optionsRef.current.onRender(viewRef.current);
    if (smooth.zoomTarget !== null || smooth.panX !== 0 || smooth.panY !== 0) {
      smooth.frame = requestAnimationFrame(stepSmoothing);
    }
  }, [clampView, commitZoom, viewForZoomAt]);

  const startSmoothing = useCallback(() => {
    if (smoothRef.current.frame === null) smoothRef.current.frame = requestAnimationFrame(stepSmoothing);
  }, [stepSmoothing]);

  const zoomAtPoint = useCallback(
    (factor: number, clientX?: number, clientY?: number, { animate = false }: { animate?: boolean } = {}) => {
      const zoom = clampZoom(viewRef.current.zoom * factor);
      if (zoom === viewRef.current.zoom) return;
      const point = toLocalPoint(clientX, clientY);
      const target = viewForZoomAt(zoom, point.x, point.y);
      if (animate) {
        setView(target, { animate: true });
        return;
      }
      cancelAnimation();
      viewRef.current = target;
      scheduleRender();
      commitZoom();
    },
    [cancelAnimation, commitZoom, scheduleRender, setView, toLocalPoint, viewForZoomAt]
  );

  const syncExternalZoom = useCallback(
    (zoom: number) => {
      // While a fit / reset is animating, the owner still holds the previous zoom; that value is
      // stale and must not cancel the animation. The animation reports its own zoom when done.
      if (committedZoomRef.current === FORCED_COMMIT_PENDING) return;
      const next = clampZoom(zoom);
      if (Math.abs(next - committedZoomRef.current) < 1e-4) return; // echo of our own commit
      committedZoomRef.current = next;
      if (Math.abs(next - viewRef.current.zoom) < 1e-4) return;
      const centre = toLocalPoint();
      setView(viewForZoomAt(next, centre.x, centre.y), { animate: true });
    },
    [setView, toLocalPoint, viewForZoomAt]
  );

  // Re-clamp whenever the content size or overlay insets change.
  useEffect(() => {
    scheduleRender();
  }, [options.contentWidth, options.contentHeight, options.insetLeft, options.insetTop, scheduleRender]);

  // Native event wiring. Handlers read everything through refs, so this runs once per element.
  useEffect(() => {
    const el = options.containerRef.current;
    if (!el) return;

    const pointers = new Map<number, { x: number; y: number }>();
    let gesture: Gesture | null = null;
    let suppressClick = false;
    let spaceHeld = false;
    let hovering = false;
    let gestureStartZoom = 1;
    let idleTimer: ReturnType<typeof setTimeout> | null = null;

    const markInteracting = () => {
      el.classList.add('is-interacting');
      if (idleTimer !== null) clearTimeout(idleTimer);
      idleTimer = setTimeout(() => {
        idleTimer = null;
        if (!gesture) el.classList.remove('is-interacting');
      }, INTERACTION_IDLE_MS);
    };

    const capture = (pointerId: number) => {
      try {
        el.setPointerCapture(pointerId);
      } catch (error) {
        // The pointer is no longer active (e.g. released between events). Panning still
        // works while the pointer remains over the canvas, so report and continue.
        console.warn('[LoanJourneyVisualizer] Unable to capture pointer for canvas panning.', error);
      }
    };

    const endGesture = () => {
      gesture = null;
      el.classList.remove('is-panning');
      markInteracting();
    };

    cancelGestureRef.current = () => {
      pointers.clear();
      suppressClick = false;
      if (gesture) endGesture();
    };

    const startPinch = () => {
      const [a, b] = Array.from(pointers.values());
      gesture = {
        kind: 'pinch',
        startDistance: Math.max(1, Math.hypot(b.x - a.x, b.y - a.y)),
        startZoom: viewRef.current.zoom,
        lastMidX: (a.x + b.x) / 2,
        lastMidY: (a.y + b.y) / 2,
      };
      suppressClick = true;
      pointers.forEach((_, id) => capture(id));
      el.classList.add('is-panning');
    };

    const updatePinch = () => {
      if (!gesture || gesture.kind !== 'pinch' || pointers.size < 2) return;
      const [a, b] = Array.from(pointers.values());
      const midX = (a.x + b.x) / 2;
      const midY = (a.y + b.y) / 2;
      const distance = Math.max(1, Math.hypot(b.x - a.x, b.y - a.y));
      const zoom = clampZoom((gesture.startZoom * distance) / gesture.startDistance);
      const rect = el.getBoundingClientRect();
      // Keep the world point under the previous midpoint under the new midpoint (zoom + pan).
      const anchored = viewForZoomAt(zoom, gesture.lastMidX - rect.left, gesture.lastMidY - rect.top);
      viewRef.current = clampView({
        zoom,
        x: anchored.x + (midX - gesture.lastMidX),
        y: anchored.y + (midY - gesture.lastMidY),
      });
      gesture.lastMidX = midX;
      gesture.lastMidY = midY;
      scheduleRender();
      commitZoom();
      markInteracting();
    };

    const onPointerDown = (e: PointerEvent) => {
      suppressClick = false;
      if (e.pointerType === 'mouse' && e.button !== 0 && e.button !== 1) return;
      const target = e.target instanceof Element ? e.target : null;
      if (target?.closest(CONTROL_SELECTOR)) return;

      const onItem = !!target?.closest(ITEM_SELECTOR);
      // Journey items are not draggable. With a mouse, pressing on an item selects it and
      // never pans; Space+drag or the middle button pan from anywhere. Touch input may pan
      // from items (they cover most of a small screen) once the touch moves past a threshold.
      if (e.pointerType === 'mouse' && onItem && !spaceHeld && e.button !== 1) return;

      cancelAnimation();
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

      if (pointers.size === 2) {
        startPinch();
        return;
      }
      if (pointers.size > 2) return;

      gesture = {
        kind: 'pending',
        pointerId: e.pointerId,
        pointerType: e.pointerType,
        startX: e.clientX,
        startY: e.clientY,
        lastX: e.clientX,
        lastY: e.clientY,
      };

      if (e.pointerType === 'mouse' && (!onItem || e.button === 1)) {
        // Prevent text selection / middle-click autoscroll, but keep keyboard focus on the canvas.
        e.preventDefault();
        el.focus({ preventScroll: true });
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      const point = pointers.get(e.pointerId);
      if (!point) return;

      // A mouse released outside the canvas before capture started: abandon the gesture.
      if (e.pointerType === 'mouse' && e.buttons === 0) {
        pointers.delete(e.pointerId);
        endGesture();
        return;
      }

      point.x = e.clientX;
      point.y = e.clientY;

      if (!gesture) return;
      if (gesture.kind === 'pinch') {
        updatePinch();
        return;
      }
      if (gesture.pointerId !== e.pointerId) return;

      if (gesture.kind === 'pending') {
        const threshold = gesture.pointerType === 'mouse' ? PAN_THRESHOLD_MOUSE : PAN_THRESHOLD_TOUCH;
        if (Math.hypot(e.clientX - gesture.startX, e.clientY - gesture.startY) < threshold) return;
        gesture.kind = 'pan';
        suppressClick = true;
        capture(e.pointerId);
        el.classList.add('is-panning');
      }

      panBy(e.clientX - gesture.lastX, e.clientY - gesture.lastY);
      gesture.lastX = e.clientX;
      gesture.lastY = e.clientY;
      markInteracting();
    };

    const onPointerEnd = (e: PointerEvent) => {
      if (!pointers.has(e.pointerId)) return;
      pointers.delete(e.pointerId);

      if (gesture?.kind === 'pinch') {
        if (pointers.size === 1) {
          // Continue as a one-finger pan from the remaining pointer without jumping.
          const [[id, p]] = Array.from(pointers.entries());
          gesture = { kind: 'pan', pointerId: id, pointerType: 'touch', startX: p.x, startY: p.y, lastX: p.x, lastY: p.y };
        } else if (pointers.size === 0) {
          endGesture();
        }
        return;
      }
      if (gesture && gesture.pointerId === e.pointerId) endGesture();
    };

    // Touch pointers are implicitly captured by the element under the finger; when the pan starts
    // the canvas takes over capture and that child fires a (bubbling) lostpointercapture. Only a
    // capture lost by the canvas itself ends the gesture.
    const onLostPointerCapture = (e: PointerEvent) => {
      if (e.target === el) onPointerEnd(e);
    };

    const onPointerLeave = (e: PointerEvent) => {
      hovering = false;
      // Without pointer capture we cannot track a pending press outside the canvas.
      if (gesture && gesture.kind === 'pending' && gesture.pointerId === e.pointerId) {
        pointers.delete(e.pointerId);
        endGesture();
      }
    };

    const onPointerEnter = () => {
      hovering = true;
    };

    const onClickCapture = (e: MouseEvent) => {
      if (!suppressClick) return;
      // The press turned into a pan / pinch: it must not also select the item under it.
      suppressClick = false;
      e.stopPropagation();
      e.preventDefault();
    };

    const onWheel = (e: WheelEvent) => {
      // The canvas owns wheel input inside its bounds: no page scroll and no browser zoom.
      e.preventDefault();
      if (tweenRef.current !== null) {
        cancelAnimationFrame(tweenRef.current);
        tweenRef.current = null;
      }
      const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? sizeRef.current.height || 800 : 1;
      const dx = e.deltaX * unit;
      const dy = e.deltaY * unit;
      const smooth = smoothRef.current;
      const smoothed = isNotchedWheel(e) && !prefersReducedMotion();
      if (!smoothed) stopSmoothing();

      if (e.ctrlKey || e.metaKey) {
        // Ctrl/Cmd + wheel, and trackpad pinch (reported as ctrl + wheel), zoom at the pointer.
        const delta = Math.max(-MAX_WHEEL_ZOOM_DELTA, Math.min(MAX_WHEEL_ZOOM_DELTA, dy));
        const factor = Math.exp(-delta * WHEEL_ZOOM_SENSITIVITY);
        if (smoothed) {
          const local = toLocalPoint(e.clientX, e.clientY);
          smooth.zoomTarget = clampZoom((smooth.zoomTarget ?? viewRef.current.zoom) * factor);
          smooth.anchorX = local.x;
          smooth.anchorY = local.y;
          startSmoothing();
        } else {
          zoomAtPoint(factor, e.clientX, e.clientY);
        }
      } else {
        // Shift + vertical wheel scrolls horizontally (mouse users); otherwise pan in both axes.
        const panX = e.shiftKey && dx === 0 ? -dy : -dx;
        const panY = e.shiftKey && dx === 0 ? 0 : -dy;
        if (smoothed) {
          smooth.panX += panX;
          smooth.panY += panY;
          startSmoothing();
        } else {
          panBy(panX, panY);
        }
      }
      markInteracting();
    };

    // Safari (macOS trackpad) reports pinch as non-standard gesture events instead of ctrl + wheel.
    const onGestureStart = (e: Event) => {
      e.preventDefault();
      gestureStartZoom = viewRef.current.zoom;
    };
    const onGestureChange = (e: Event) => {
      e.preventDefault();
      if (pointers.size >= 2) return; // touch pinch is already handled by pointer events
      const ge = e as Event & { scale?: number; clientX?: number; clientY?: number };
      if (typeof ge.scale !== 'number') return;
      const targetZoom = clampZoom(gestureStartZoom * ge.scale);
      zoomAtPoint(targetZoom / viewRef.current.zoom, ge.clientX, ge.clientY);
      markInteracting();
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target !== el) return; // only when the canvas surface itself has focus
      const step = e.shiftKey ? 240 : 60;
      switch (e.key) {
        case 'ArrowLeft':
          panBy(step, 0);
          break;
        case 'ArrowRight':
          panBy(-step, 0);
          break;
        case 'ArrowUp':
          panBy(0, step);
          break;
        case 'ArrowDown':
          panBy(0, -step);
          break;
        case '+':
        case '=':
          zoomAtPoint(1.2, undefined, undefined, { animate: true });
          break;
        case '-':
        case '_':
          zoomAtPoint(1 / 1.2, undefined, undefined, { animate: true });
          break;
        default:
          return;
      }
      e.preventDefault();
    };

    // Registered in the capture phase: while the pointer is over this canvas, Space means
    // "pan mode" even if a stage card has focus (Enter still activates cards). Native controls
    // and text fields keep their own Space behaviour.
    const onWindowKeyDown = (e: KeyboardEvent) => {
      if (e.code !== 'Space') return;
      if (spaceHeld) {
        // Swallow auto-repeat so a held Space never activates the focused item.
        e.preventDefault();
        e.stopPropagation();
        return;
      }
      if (!hovering || isTextEntryTarget(e.target)) return;
      if (e.target instanceof Element && e.target.closest('button')) return;
      spaceHeld = true;
      el.classList.add('is-space-pan');
      e.preventDefault();
      e.stopPropagation();
    };

    const onWindowKeyUp = (e: KeyboardEvent) => {
      if (e.code !== 'Space' || !spaceHeld) return;
      spaceHeld = false;
      el.classList.remove('is-space-pan');
      // Native buttons activate on Space keyup; the press was consumed as pan mode.
      e.preventDefault();
      e.stopPropagation();
    };

    const onWindowBlur = () => {
      pointers.clear();
      spaceHeld = false;
      el.classList.remove('is-space-pan');
      if (gesture) endGesture();
    };

    const measure = () => {
      const previous = sizeRef.current;
      const next = { width: el.clientWidth, height: el.clientHeight };
      if (next.width === previous.width && next.height === previous.height) return;
      sizeRef.current = next;
      optionsRef.current.onResize?.(next, previous);
      scheduleRender();
    };

    measure();
    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(measure);
      observer.observe(el);
    } else {
      window.addEventListener('resize', measure);
    }

    el.addEventListener('pointerdown', onPointerDown);
    el.addEventListener('pointermove', onPointerMove);
    el.addEventListener('pointerup', onPointerEnd);
    el.addEventListener('pointercancel', onPointerEnd);
    el.addEventListener('lostpointercapture', onLostPointerCapture);
    el.addEventListener('pointerenter', onPointerEnter);
    el.addEventListener('pointerleave', onPointerLeave);
    el.addEventListener('click', onClickCapture, true);
    el.addEventListener('wheel', onWheel, { passive: false });
    el.addEventListener('gesturestart', onGestureStart);
    el.addEventListener('gesturechange', onGestureChange);
    el.addEventListener('keydown', onKeyDown);
    window.addEventListener('keydown', onWindowKeyDown, true);
    window.addEventListener('keyup', onWindowKeyUp, true);
    window.addEventListener('blur', onWindowBlur);

    return () => {
      observer?.disconnect();
      if (!observer) window.removeEventListener('resize', measure);
      el.removeEventListener('pointerdown', onPointerDown);
      el.removeEventListener('pointermove', onPointerMove);
      el.removeEventListener('pointerup', onPointerEnd);
      el.removeEventListener('pointercancel', onPointerEnd);
      el.removeEventListener('lostpointercapture', onLostPointerCapture);
      el.removeEventListener('pointerenter', onPointerEnter);
      el.removeEventListener('pointerleave', onPointerLeave);
      el.removeEventListener('click', onClickCapture, true);
      el.removeEventListener('wheel', onWheel);
      el.removeEventListener('gesturestart', onGestureStart);
      el.removeEventListener('gesturechange', onGestureChange);
      el.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keydown', onWindowKeyDown, true);
      window.removeEventListener('keyup', onWindowKeyUp, true);
      window.removeEventListener('blur', onWindowBlur);
      if (idleTimer !== null) clearTimeout(idleTimer);
      cancelGestureRef.current = () => undefined;
      el.classList.remove('is-panning', 'is-space-pan', 'is-interacting');
    };
  }, [
    options.containerRef,
    cancelAnimation,
    clampView,
    commitZoom,
    panBy,
    scheduleRender,
    startSmoothing,
    stopSmoothing,
    toLocalPoint,
    viewForZoomAt,
    zoomAtPoint,
  ]);

  // Cancel any outstanding frame, animation or pending zoom commit on unmount.
  useEffect(() => {
    return () => {
      if (frameRef.current !== null && typeof cancelAnimationFrame !== 'undefined') {
        cancelAnimationFrame(frameRef.current);
      }
      if (tweenRef.current !== null) cancelAnimationFrame(tweenRef.current);
      if (commitTimerRef.current !== null) clearTimeout(commitTimerRef.current);
      if (smoothRef.current.frame !== null) cancelAnimationFrame(smoothRef.current.frame);
      smoothRef.current.frame = null;
      frameRef.current = null;
      tweenRef.current = null;
      commitTimerRef.current = null;
    };
  }, []);

  return useMemo(
    () => ({
      getView: () => viewRef.current,
      getViewportSize: () => sizeRef.current,
      setView,
      zoomAtPoint,
      syncExternalZoom,
      renderNow,
      clientToWorld,
      panBy,
      cancelPointerGesture: () => cancelGestureRef.current(),
    }),
    [setView, zoomAtPoint, syncExternalZoom, renderNow, clientToWorld, panBy]
  );
}
