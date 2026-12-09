import { useCallback, useEffect, useMemo, useRef, type RefObject } from 'react';
import type { Box } from '../core/layout/layout';

export const MIN_ZOOM = 0.2;
export const MAX_ZOOM = 2;

export interface CameraView {
  x: number;
  y: number;
  zoom: number;
}

export interface CameraInsets {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface CameraOptions {
  /** Element receiving gestures; its size is the viewport. */
  viewportRef: RefObject<HTMLElement | null>;
  /** Element whose `transform` places the world (compositor-only; no descendant restyle). */
  transformRef: RefObject<HTMLElement | null>;
  /**
   * Small elements that receive the `--ljv-cam-x/-y/-z` custom properties (lane rail, grid).
   * Keep these subtrees small: custom properties inherit, so every descendant is restyled
   * on each camera frame.
   */
  varTargets: ReadonlyArray<RefObject<HTMLElement | null>>;
  world: { width: number; height: number };
  /** Screen areas covered by overlays (lane rail, toolbar, replay bar). */
  insets: CameraInsets;
  reducedMotion: boolean;
  /** Called (throttled) when the zoom level settles, to update zoom read-outs. */
  onZoomChange: (zoom: number) => void;
  /** Called on every rendered frame; must not set React state. */
  onFrame?: (view: CameraView) => void;
}

export interface FocusOptions {
  animate?: boolean;
  /** Only move when the box is not already fully visible. */
  ifNeeded?: boolean;
  /** Screen padding around the box. */
  padding?: number;
  /** Target zoom; defaults to the current zoom (clamped so the box fits). */
  zoom?: number;
}

export interface Camera {
  getView(): CameraView;
  setView(view: Partial<CameraView>, opts?: { animate?: boolean }): void;
  zoomBy(factor: number, opts?: { clientX?: number; clientY?: number; animate?: boolean }): void;
  zoomTo(zoom: number, opts?: { animate?: boolean }): void;
  fit(opts?: { animate?: boolean; box?: Box }): void;
  focus(box: Box, opts?: FocusOptions): void;
  /** Re-applies clamping and renders, e.g. after the world size changed. */
  refresh(): void;
  /** Cancels any running camera animation. */
  stop(): void;
}

const ANIM_MS = 520;
const PAN_THRESHOLD = { mouse: 4, pen: 4, touch: 8 } as Record<string, number>;
const WHEEL_ZOOM_SENSITIVITY = 0.0022;
const KEY_PAN = 60;

export const clampZoom = (z: number) => (Number.isFinite(z) ? Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, z)) : 1);
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

/** Pure: clamps a view so at least `keep` px of the world stays visible on each axis. */
export function clampView(view: CameraView, viewport: { width: number; height: number }, world: { width: number; height: number }, insets: CameraInsets): CameraView {
  const zoom = clampZoom(view.zoom);
  const w = world.width * zoom;
  const h = world.height * zoom;
  const left = insets.left;
  const top = insets.top;
  const right = viewport.width - insets.right;
  const bottom = viewport.height - insets.bottom;
  const keepX = Math.min(160, w * 0.5);
  const keepY = Math.min(120, h * 0.5);
  // When the world fits, centre it in the available area on that axis.
  const x = w <= right - left ? left + (right - left - w) / 2 : Math.min(right - keepX, Math.max(left + keepX - w, view.x));
  const y = h <= bottom - top ? Math.max(top, Math.min(view.y, bottom - h)) : Math.min(bottom - keepY, Math.max(top + keepY - h, view.y));
  return { x, y, zoom };
}

/** Pure: the view that fits `box` into the available viewport area. */
export function fitView(box: Box, viewport: { width: number; height: number }, insets: CameraInsets, padding = 24, maxZoom = 1): CameraView {
  const aw = Math.max(1, viewport.width - insets.left - insets.right - padding * 2);
  const ah = Math.max(1, viewport.height - insets.top - insets.bottom - padding * 2);
  const zoom = clampZoom(Math.min(maxZoom, aw / Math.max(1, box.w), ah / Math.max(1, box.h)));
  return {
    zoom,
    x: insets.left + padding + (aw - box.w * zoom) / 2 - box.x * zoom,
    y: insets.top + padding + (ah - box.h * zoom) / 2 - box.y * zoom,
  };
}

/**
 * Imperative pan/zoom camera. The view lives in a ref and is written as CSS custom
 * properties at most once per animation frame; continuous gestures never render React.
 */
export function useCamera(options: CameraOptions): Camera {
  const opts = useRef(options);
  opts.current = options;
  const view = useRef<CameraView>({ x: 0, y: 0, zoom: 1 });
  const frame = useRef(0);
  const tween = useRef(0);
  const zoomTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const lastZoom = useRef(1);

  const viewportSize = () => {
    const el = opts.current.viewportRef.current;
    return { width: el?.clientWidth ?? 0, height: el?.clientHeight ?? 0 };
  };

  const write = useCallback(() => {
    frame.current = 0;
    const v = view.current;
    const x = `${v.x.toFixed(2)}px`;
    const y = `${v.y.toFixed(2)}px`;
    const z = v.zoom.toFixed(4);
    const world = opts.current.transformRef.current;
    if (world) world.style.transform = `translate3d(${x}, ${y}, 0) scale(${z})`;
    for (const ref of opts.current.varTargets) {
      const el = ref.current;
      if (!el) continue;
      el.style.setProperty('--ljv-cam-x', x);
      el.style.setProperty('--ljv-cam-y', y);
      el.style.setProperty('--ljv-cam-z', z);
    }
    opts.current.onFrame?.(v);
    if (Math.abs(v.zoom - lastZoom.current) > 0.0005) {
      lastZoom.current = v.zoom;
      clearTimeout(zoomTimer.current);
      zoomTimer.current = setTimeout(() => opts.current.onZoomChange(view.current.zoom), 80);
    }
  }, []);

  const schedule = useCallback(() => {
    if (!frame.current) frame.current = requestAnimationFrame(write);
  }, [write]);

  const apply = useCallback(
    (next: CameraView) => {
      view.current = clampView(next, viewportSize(), opts.current.world, opts.current.insets);
      schedule();
    },
    [schedule],
  );

  const stop = useCallback(() => {
    if (tween.current) cancelAnimationFrame(tween.current);
    tween.current = 0;
  }, []);

  const animateTo = useCallback(
    (target: CameraView, animate: boolean) => {
      stop();
      const to = clampView(target, viewportSize(), opts.current.world, opts.current.insets);
      if (!animate || opts.current.reducedMotion) {
        // Instant moves are written synchronously so the first paint is already placed.
        view.current = to;
        if (frame.current) cancelAnimationFrame(frame.current);
        write();
        return;
      }
      const from = { ...view.current };
      const start = performance.now();
      const step = (now: number) => {
        const t = Math.min(1, (now - start) / ANIM_MS);
        const k = ease(t);
        // Interpolate zoom geometrically so zooming feels uniform.
        const zoom = from.zoom * Math.pow(to.zoom / from.zoom, k);
        apply({ x: from.x + (to.x - from.x) * k, y: from.y + (to.y - from.y) * k, zoom });
        tween.current = t < 1 ? requestAnimationFrame(step) : 0;
      };
      tween.current = requestAnimationFrame(step);
    },
    [apply, stop, write],
  );

  const zoomAround = useCallback(
    (factor: number, sx: number, sy: number, animate = false) => {
      const v = view.current;
      const zoom = clampZoom(v.zoom * factor);
      const k = zoom / v.zoom;
      const next = { zoom, x: sx - (sx - v.x) * k, y: sy - (sy - v.y) * k };
      if (animate) animateTo(next, true);
      else apply(next);
    },
    [animateTo, apply],
  );

  const camera = useMemo<Camera>(
    () => ({
      getView: () => ({ ...view.current }),
      setView: (v, o) => animateTo({ ...view.current, ...v }, o?.animate ?? false),
      zoomBy: (factor, o) => {
        const el = opts.current.viewportRef.current;
        const rect = el?.getBoundingClientRect();
        const { insets } = opts.current;
        const size = viewportSize();
        const sx = o?.clientX !== undefined && rect ? o.clientX - rect.left : insets.left + (size.width - insets.left - insets.right) / 2;
        const sy = o?.clientY !== undefined && rect ? o.clientY - rect.top : insets.top + (size.height - insets.top - insets.bottom) / 2;
        zoomAround(factor, sx, sy, o?.animate ?? false);
      },
      zoomTo: (zoom, o) => {
        const { insets } = opts.current;
        const size = viewportSize();
        zoomAround(clampZoom(zoom) / view.current.zoom, insets.left + (size.width - insets.left - insets.right) / 2, insets.top + (size.height - insets.top - insets.bottom) / 2, o?.animate ?? false);
      },
      fit: (o) => {
        const { world, insets } = opts.current;
        animateTo(fitView(o?.box ?? { x: 0, y: 0, w: world.width, h: world.height }, viewportSize(), insets, 16, 1), o?.animate ?? true);
      },
      focus: (box, o = {}) => {
        const { insets } = opts.current;
        const size = viewportSize();
        const pad = o.padding ?? 48;
        const v = view.current;
        const zoom = clampZoom(o.zoom ?? v.zoom);
        if (o.ifNeeded && o.zoom === undefined) {
          const sx = box.x * v.zoom + v.x;
          const sy = box.y * v.zoom + v.y;
          const visible =
            sx >= insets.left + 8 && sy >= insets.top + 8 && sx + box.w * v.zoom <= size.width - insets.right - 8 && sy + box.h * v.zoom <= size.height - insets.bottom - 8;
          if (visible) return;
        }
        const availW = size.width - insets.left - insets.right;
        const availH = size.height - insets.top - insets.bottom;
        // Never zoom in so far that the box (plus padding) does not fit.
        const fitZoom = Math.min(zoom, (availW - pad * 2) / Math.max(1, box.w), (availH - pad * 2) / Math.max(1, box.h));
        const z = clampZoom(Math.max(MIN_ZOOM, fitZoom));
        const cx = insets.left + availW / 2;
        const cy = insets.top + availH / 2;
        animateTo({ zoom: z, x: cx - (box.x + box.w / 2) * z, y: cy - (box.y + box.h / 2) * z }, o.animate ?? true);
      },
      refresh: () => apply(view.current),
      stop,
    }),
    [animateTo, apply, stop, zoomAround],
  );

  // ---- gestures ----
  useEffect(() => {
    const el = options.viewportRef.current;
    if (!el) return;
    const pointers = new Map<number, { x: number; y: number; type: string }>();
    let pan: { id: number; startX: number; startY: number; lastX: number; lastY: number; active: boolean } | null = null;
    let pinch: { dist: number; zoom: number; midX: number; midY: number } | null = null;
    let suppressClick = false;
    let spaceDown = false;

    const local = (cx: number, cy: number) => {
      const r = el.getBoundingClientRect();
      return { x: cx - r.left, y: cy - r.top };
    };

    const twoPointers = () => {
      const it = pointers.values();
      return [it.next().value!, it.next().value!] as const;
    };

    const onPointerDown = (e: PointerEvent) => {
      if (e.button !== 0 && e.button !== 1) return;
      const target = e.target as Element | null;
      if (target?.closest('[data-ljv-nopan]')) return;
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, type: e.pointerType });
      if (pointers.size === 2) {
        const [a, b] = twoPointers();
        const mid = local((a.x + b.x) / 2, (a.y + b.y) / 2);
        pinch = { dist: Math.hypot(a.x - b.x, a.y - b.y), zoom: view.current.zoom, midX: mid.x, midY: mid.y };
        pan = null;
        stop();
        return;
      }
      pan = { id: e.pointerId, startX: e.clientX, startY: e.clientY, lastX: e.clientX, lastY: e.clientY, active: e.button === 1 || spaceDown };
      if (pan.active) {
        stop();
        el.setPointerCapture?.(e.pointerId);
        el.dataset.ljvPanning = '';
        e.preventDefault();
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!pointers.has(e.pointerId)) return;
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, type: e.pointerType });
      if (pinch && pointers.size >= 2) {
        const [a, b] = twoPointers();
        const dist = Math.hypot(a.x - b.x, a.y - b.y);
        const mid = local((a.x + b.x) / 2, (a.y + b.y) / 2);
        const v = view.current;
        const zoom = clampZoom((pinch.zoom * dist) / Math.max(1, pinch.dist));
        const k = zoom / v.zoom;
        apply({ zoom, x: mid.x - (mid.x - v.x) * k + (mid.x - pinch.midX), y: mid.y - (mid.y - v.y) * k + (mid.y - pinch.midY) });
        pinch.midX = mid.x;
        pinch.midY = mid.y;
        suppressClick = true;
        return;
      }
      if (!pan || pan.id !== e.pointerId) return;
      if (!pan.active) {
        const threshold = PAN_THRESHOLD[e.pointerType] ?? 4;
        if (Math.hypot(e.clientX - pan.startX, e.clientY - pan.startY) < threshold) return;
        pan.active = true;
        stop();
        el.setPointerCapture?.(e.pointerId);
        el.dataset.ljvPanning = '';
      }
      const v = view.current;
      apply({ ...v, x: v.x + e.clientX - pan.lastX, y: v.y + e.clientY - pan.lastY });
      pan.lastX = e.clientX;
      pan.lastY = e.clientY;
      suppressClick = true;
    };

    const end = (e: PointerEvent) => {
      pointers.delete(e.pointerId);
      if (pointers.size < 2) pinch = null;
      if (pan && pan.id === e.pointerId) {
        pan = null;
        delete el.dataset.ljvPanning;
      }
      if (pointers.size === 0) setTimeout(() => (suppressClick = false), 0);
    };

    const onClickCapture = (e: MouseEvent) => {
      if (suppressClick) {
        e.stopPropagation();
        e.preventDefault();
        suppressClick = false;
      }
    };

    const onWheel = (e: WheelEvent) => {
      if ((e.target as Element | null)?.closest('[data-ljv-nowheel]')) return;
      e.preventDefault();
      stop();
      const scale = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? el.clientHeight : 1;
      const dx = e.deltaX * scale;
      const dy = e.deltaY * scale;
      if (e.ctrlKey || e.metaKey) {
        const p = local(e.clientX, e.clientY);
        const factor = Math.exp(-Math.max(-80, Math.min(80, dy)) * WHEEL_ZOOM_SENSITIVITY * 2.2);
        zoomAround(factor, p.x, p.y);
      } else {
        const v = view.current;
        apply({ ...v, x: v.x - (e.shiftKey && dx === 0 ? dy : dx), y: v.y - (e.shiftKey && dx === 0 ? 0 : dy) });
      }
    };

    // Safari trackpad pinch.
    let gestureStart = 1;
    const onGestureStart = (e: Event) => {
      e.preventDefault();
      gestureStart = view.current.zoom;
    };
    const onGestureChange = (e: Event) => {
      e.preventDefault();
      const ge = e as Event & { scale: number; clientX: number; clientY: number };
      const p = local(ge.clientX, ge.clientY);
      zoomAround((gestureStart * ge.scale) / view.current.zoom, p.x, p.y);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === ' ' && e.target === el) {
        spaceDown = true;
        e.preventDefault();
        return;
      }
      if (e.target !== el || e.altKey || e.ctrlKey || e.metaKey) return;
      const step = e.shiftKey ? KEY_PAN * 4 : KEY_PAN;
      const v = view.current;
      const moves: Record<string, [number, number]> = { ArrowLeft: [step, 0], ArrowRight: [-step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] };
      const m = moves[e.key];
      if (m) {
        e.preventDefault();
        animateTo({ ...v, x: v.x + m[0], y: v.y + m[1] }, false);
      } else if (e.key === '+' || e.key === '=') {
        e.preventDefault();
        camera.zoomBy(1.2, { animate: true });
      } else if (e.key === '-' || e.key === '_') {
        e.preventDefault();
        camera.zoomBy(1 / 1.2, { animate: true });
      } else if (e.key === '0') {
        e.preventDefault();
        camera.fit();
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === ' ') spaceDown = false;
    };
    const onBlur = () => {
      spaceDown = false;
    };

    el.addEventListener('pointerdown', onPointerDown);
    el.addEventListener('pointermove', onPointerMove);
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
    el.addEventListener('lostpointercapture', end);
    el.addEventListener('click', onClickCapture, true);
    el.addEventListener('wheel', onWheel, { passive: false });
    el.addEventListener('gesturestart', onGestureStart as EventListener);
    el.addEventListener('gesturechange', onGestureChange as EventListener);
    el.addEventListener('keydown', onKeyDown);
    el.addEventListener('keyup', onKeyUp);
    el.addEventListener('blur', onBlur);
    return () => {
      el.removeEventListener('pointerdown', onPointerDown);
      el.removeEventListener('pointermove', onPointerMove);
      el.removeEventListener('pointerup', end);
      el.removeEventListener('pointercancel', end);
      el.removeEventListener('lostpointercapture', end);
      el.removeEventListener('click', onClickCapture, true);
      el.removeEventListener('wheel', onWheel);
      el.removeEventListener('gesturestart', onGestureStart as EventListener);
      el.removeEventListener('gesturechange', onGestureChange as EventListener);
      el.removeEventListener('keydown', onKeyDown);
      el.removeEventListener('keyup', onKeyUp);
      el.removeEventListener('blur', onBlur);
    };
  }, [options.viewportRef, apply, animateTo, zoomAround, stop, camera]);

  useEffect(
    () => () => {
      cancelAnimationFrame(frame.current);
      cancelAnimationFrame(tween.current);
      clearTimeout(zoomTimer.current);
    },
    [],
  );

  return camera;
}
