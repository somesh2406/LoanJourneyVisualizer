import { useCallback, useEffect, useRef } from 'react';
import type { MutableRefObject, RefObject } from 'react';
import { laneIndexAt } from '../layout/laneGeometry';
import type { LaneBounds } from '../layout/laneGeometry';
import type { CanvasNavigation } from './useCanvasNavigation';

/**
 * Pointer interaction for moving a stage to another swimlane (opt-in).
 *
 * Interaction model (aligned with established canvas / drag-and-drop tools):
 * - Mouse / pen: press a stage and move ≥ 4px to pick it up; a plain click still selects.
 * - Touch: long-press (250ms, 5px tolerance) picks the stage up; a normal swipe keeps panning.
 * - While dragging, the stage tracks the pointer 1:1 (no transitions), the swimlane under the
 *   pointer is highlighted and a snap-preview slot shows where the stage will land.
 * - Near the canvas edges the view auto-pans so off-screen lanes stay reachable.
 * - Release over a different lane → `onDrop`; anywhere else, Escape, pointer cancel or window
 *   blur → the stage settles back to its origin.
 * - After a drop the stage animates (FLIP) from where it was released to its laid-out position.
 *
 * The hook never mutates journey data: the owner decides whether to apply the move.
 */

const MOUSE_DRAG_THRESHOLD = 4;
const TOUCH_LONG_PRESS_MS = 250;
const TOUCH_LONG_PRESS_TOLERANCE = 5;
const EDGE_ZONE = 40;
const EDGE_MAX_SPEED = 14;
const SETTLE_FALLBACK_MS = 320;

const CONTROL_SELECTOR = 'button, a[href], input, select, textarea, [contenteditable="true"]';

export interface UseStageDragOptions {
  enabled: boolean;
  containerRef: RefObject<HTMLDivElement | null>;
  nav: Pick<CanvasNavigation, 'clientToWorld' | 'panBy' | 'cancelPointerGesture'>;
  /** Current lane bounds in canvas coordinates. */
  getLaneBounds: () => readonly LaneBounds[];
  /** Index of the lane the stage currently belongs to. */
  getStageLaneIndex: (stageId: string) => number;
  /** Canvas-space top-left of the stage if laid out in `laneIndex` (current column). */
  getSlot: (stageId: string, laneIndex: number) => { x: number; y: number } | null;
  laneBandRefs: MutableRefObject<Array<HTMLDivElement | null>>;
  laneHeaderRefs: MutableRefObject<Array<HTMLDivElement | null>>;
  placeholderRef: RefObject<HTMLDivElement | null>;
  onDrop: (stageId: string, toLaneIndex: number) => void;
}

export interface StageDragController {
  /** Applies a pending post-drop settle animation; call from a layout effect after each render. */
  flushSettle: () => void;
}

interface PendingPress {
  pointerId: number;
  pointerType: string;
  startX: number;
  startY: number;
  stageId: string;
  node: HTMLElement;
  timer: ReturnType<typeof setTimeout> | null;
}

interface ActiveDrag {
  pointerId: number;
  stageId: string;
  node: HTMLElement;
  fromLane: number;
  targetLane: number;
  origin: { x: number; y: number };
  grab: { x: number; y: number };
  current: { x: number; y: number };
  clientX: number;
  clientY: number;
  frame: number | null;
  /** Auto-pan zones are measured from the visible content area (right of the rail, below the bar). */
  edge: { left: number; right: number; top: number; bottom: number };
  /** Whole canvas: the rail is a valid drop surface for its lane. */
  bounds: { left: number; right: number; top: number; bottom: number };
}

function stageNodeIn(container: HTMLElement, stageId: string): HTMLElement | null {
  for (const node of Array.from(container.querySelectorAll<HTMLElement>('[data-ljv-stage-id]'))) {
    if (node.dataset.ljvStageId === stageId) return node;
  }
  return null;
}

export function useStageDrag(options: UseStageDragOptions): StageDragController {
  const optionsRef = useRef(options);
  optionsRef.current = options;
  const settleRef = useRef<{ stageId: string; from: { x: number; y: number } } | null>(null);

  /** FLIP: start the stage at its release position, then transition to its laid-out position. */
  const flushSettle = useCallback(() => {
    const pending = settleRef.current;
    const container = optionsRef.current.containerRef.current;
    if (!pending || !container) return;
    settleRef.current = null;
    const node = stageNodeIn(container, pending.stageId);
    if (!node) return;
    const left = parseFloat(node.style.left);
    const top = parseFloat(node.style.top);
    if (!Number.isFinite(left) || !Number.isFinite(top)) {
      node.style.transform = '';
      return;
    }
    node.classList.remove('is-settling');
    node.style.transform = `translate3d(${pending.from.x - left}px, ${pending.from.y - top}px, 0)`;
    // Commit the start position once per drop (not per frame) so the transition has an origin.
    void node.offsetWidth;
    node.classList.add('is-settling');
    node.style.transform = '';
    const done = () => {
      node.classList.remove('is-settling');
      node.removeEventListener('transitionend', done);
    };
    node.addEventListener('transitionend', done);
    setTimeout(done, SETTLE_FALLBACK_MS);
  }, []);

  useEffect(() => {
    const el = options.containerRef.current;
    if (!el) return;

    let pending: PendingPress | null = null;
    let drag: ActiveDrag | null = null;
    let suppressClick = false;

    const setTargetHighlight = (previous: number, next: number) => {
      const { laneBandRefs, laneHeaderRefs } = optionsRef.current;
      if (previous >= 0) {
        laneBandRefs.current[previous]?.classList.remove('is-drop-target');
        laneHeaderRefs.current[previous]?.classList.remove('is-drop-target');
      }
      if (next >= 0) {
        laneBandRefs.current[next]?.classList.add('is-drop-target');
        laneHeaderRefs.current[next]?.classList.add('is-drop-target');
      }
    };

    const clearPending = () => {
      if (pending?.timer) clearTimeout(pending.timer);
      pending = null;
    };

    const renderFrame = () => {
      if (!drag) return;
      drag.frame = null;
      const { nav, getLaneBounds, getSlot, placeholderRef } = optionsRef.current;

      // Edge auto-pan: only while the pointer is inside an edge zone; speed grows linearly towards
      // the edge. Outside the canvas the drop is invalid and the view must stay still.
      const { edge } = drag;
      const speed = (distance: number) =>
        distance < 0 || distance >= EDGE_ZONE ? 0 : ((EDGE_ZONE - distance) / EDGE_ZONE) * EDGE_MAX_SPEED;
      const vx = speed(drag.clientX - edge.left) - speed(edge.right - drag.clientX);
      const vy = speed(drag.clientY - edge.top) - speed(edge.bottom - drag.clientY);
      if (vx !== 0 || vy !== 0) nav.panBy(vx, vy);

      const world = nav.clientToWorld(drag.clientX, drag.clientY);
      drag.current = { x: world.x - drag.grab.x, y: world.y - drag.grab.y };
      drag.node.style.transform = `translate3d(${drag.current.x - drag.origin.x}px, ${drag.current.y - drag.origin.y}px, 0)`;

      const { bounds } = drag;
      const inside =
        drag.clientX >= bounds.left &&
        drag.clientX <= bounds.right &&
        drag.clientY >= bounds.top &&
        drag.clientY <= bounds.bottom;
      const lane = inside ? laneIndexAt(getLaneBounds(), world.y) : -1;
      if (lane !== drag.targetLane) {
        setTargetHighlight(drag.targetLane, lane);
        drag.targetLane = lane;
        el.classList.toggle('is-drop-invalid', lane === -1);
        const slot = lane >= 0 ? getSlot(drag.stageId, lane) : null;
        const placeholder = placeholderRef.current;
        if (placeholder) {
          placeholder.hidden = !slot || lane === drag.fromLane;
          if (slot) {
            placeholder.style.left = `${slot.x}px`;
            placeholder.style.top = `${slot.y}px`;
          }
        }
      }
      // Keep auto-panning while the pointer rests in an edge zone.
      if (vx !== 0 || vy !== 0) drag.frame = requestAnimationFrame(renderFrame);
    };

    const scheduleFrame = () => {
      if (drag && drag.frame === null) drag.frame = requestAnimationFrame(renderFrame);
    };

    const activate = () => {
      if (!pending) return;
      const { nav, getStageLaneIndex, getSlot, placeholderRef } = optionsRef.current;
      const press = pending;
      clearPending();
      const fromLane = getStageLaneIndex(press.stageId);
      const origin = getSlot(press.stageId, fromLane);
      if (fromLane < 0 || !origin) return;

      nav.cancelPointerGesture();
      try {
        el.setPointerCapture(press.pointerId);
      } catch (error) {
        console.warn('[LoanJourneyVisualizer] Unable to capture pointer for stage dragging.', error);
      }

      const startWorld = nav.clientToWorld(press.startX, press.startY);
      const rect = el.getBoundingClientRect();
      const rail = el.querySelector('.ljv-pinned-header-rail')?.getBoundingClientRect();
      const bar = el.querySelector('.ljv-rail-top-bar')?.getBoundingClientRect();
      drag = {
        pointerId: press.pointerId,
        stageId: press.stageId,
        node: press.node,
        fromLane,
        targetLane: -2, // forces the first frame to compute highlight / placeholder
        origin,
        grab: { x: startWorld.x - origin.x, y: startWorld.y - origin.y },
        current: origin,
        clientX: press.startX,
        clientY: press.startY,
        frame: null,
        edge: {
          left: rail ? rail.right : rect.left,
          right: rect.right,
          top: bar ? bar.bottom : rect.top,
          bottom: rect.bottom,
        },
        bounds: { left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom },
      };
      suppressClick = true;

      const placeholder = placeholderRef.current;
      if (placeholder) {
        placeholder.style.width = `${press.node.offsetWidth}px`;
        placeholder.style.height = `${press.node.offsetHeight}px`;
      }
      press.node.classList.add('is-dragging');
      el.classList.add('is-dragging-item');
      renderFrame();
    };

    const finish = (commit: boolean) => {
      if (!drag) return;
      const finished = drag;
      drag = null;
      if (finished.frame !== null) cancelAnimationFrame(finished.frame);
      setTargetHighlight(finished.targetLane, -1);
      el.classList.remove('is-dragging-item', 'is-drop-invalid');
      finished.node.classList.remove('is-dragging');
      const placeholder = optionsRef.current.placeholderRef.current;
      if (placeholder) placeholder.hidden = true;

      settleRef.current = { stageId: finished.stageId, from: finished.current };
      if (commit && finished.targetLane >= 0 && finished.targetLane !== finished.fromLane) {
        optionsRef.current.onDrop(finished.stageId, finished.targetLane);
      }
      // If the owner re-renders synchronously the canvas layout effect settles before paint;
      // otherwise (move rejected / async) settle back on the next frame.
      requestAnimationFrame(flushSettle);
    };

    const onPointerDown = (e: PointerEvent) => {
      suppressClick = false;
      if (!optionsRef.current.enabled) return;
      if (drag) return;
      if (pending) {
        // A second pointer (pinch) cancels a pending long-press.
        clearPending();
        return;
      }
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (el.classList.contains('is-space-pan')) return; // Space+drag always pans
      const target = e.target instanceof Element ? e.target : null;
      if (!target || target.closest(CONTROL_SELECTOR)) return;
      const item = target.closest<HTMLElement>('[data-ljv-item]');
      if (!item || !item.hasAttribute('data-ljv-draggable')) return; // sub-activities are not handles
      const stageId = item.dataset.ljvStageId;
      if (!stageId) return;

      pending = {
        pointerId: e.pointerId,
        pointerType: e.pointerType,
        startX: e.clientX,
        startY: e.clientY,
        stageId,
        node: item,
        timer: null,
      };
      if (e.pointerType !== 'mouse') {
        pending.timer = setTimeout(activate, TOUCH_LONG_PRESS_MS);
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (pending && e.pointerId === pending.pointerId) {
        const distance = Math.hypot(e.clientX - pending.startX, e.clientY - pending.startY);
        if (pending.pointerType === 'mouse') {
          if (e.buttons === 0) clearPending();
          else if (distance >= MOUSE_DRAG_THRESHOLD) activate();
        } else if (distance > TOUCH_LONG_PRESS_TOLERANCE) {
          clearPending(); // a swipe: leave it to canvas panning
        }
      }
      if (drag && e.pointerId === drag.pointerId) {
        drag.clientX = e.clientX;
        drag.clientY = e.clientY;
        scheduleFrame();
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      if (pending && e.pointerId === pending.pointerId) clearPending();
      if (drag && e.pointerId === drag.pointerId) finish(true);
    };

    const onPointerCancel = (e: PointerEvent) => {
      if (pending && e.pointerId === pending.pointerId) clearPending();
      if (drag && e.pointerId === drag.pointerId) finish(false);
    };

    const onLostPointerCapture = (e: PointerEvent) => {
      // Only a capture lost by the canvas itself ends the drag (see useCanvasNavigation).
      if (e.target === el && drag && e.pointerId === drag.pointerId) finish(false);
    };

    const onClickCapture = (e: MouseEvent) => {
      if (!suppressClick) return;
      suppressClick = false;
      e.stopPropagation();
      e.preventDefault();
    };

    const onContextMenu = (e: Event) => {
      // Long-press on touch devices would otherwise open the context menu mid-drag.
      if (drag || pending) e.preventDefault();
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && drag) {
        e.preventDefault();
        e.stopPropagation();
        finish(false);
      }
    };

    const onBlur = () => {
      clearPending();
      finish(false);
    };

    el.addEventListener('pointerdown', onPointerDown);
    el.addEventListener('pointermove', onPointerMove);
    el.addEventListener('pointerup', onPointerUp);
    el.addEventListener('pointercancel', onPointerCancel);
    el.addEventListener('lostpointercapture', onLostPointerCapture);
    el.addEventListener('click', onClickCapture, true);
    el.addEventListener('contextmenu', onContextMenu);
    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('blur', onBlur);

    return () => {
      clearPending();
      if (drag) finish(false);
      el.removeEventListener('pointerdown', onPointerDown);
      el.removeEventListener('pointermove', onPointerMove);
      el.removeEventListener('pointerup', onPointerUp);
      el.removeEventListener('pointercancel', onPointerCancel);
      el.removeEventListener('lostpointercapture', onLostPointerCapture);
      el.removeEventListener('click', onClickCapture, true);
      el.removeEventListener('contextmenu', onContextMenu);
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('blur', onBlur);
    };
  }, [options.containerRef, flushSettle]);

  return { flushSettle };
}
