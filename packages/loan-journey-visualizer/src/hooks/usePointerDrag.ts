import { useState, useRef, useCallback, useEffect, useLayoutEffect } from 'react';
import type { PointerEvent as ReactPointerEvent, RefObject } from 'react';

export interface UsePointerDragOptions {
  containerRef: RefObject<HTMLElement | null>;
  initialPosition?: { x: number; y: number };
  boundaryMargin?: number;
  /**
   * 'start' (default) positions the element at `initialPosition`. 'end' docks it to the
   * right edge of the container (using `initialPosition.y`) until the user drags it.
   */
  initialAlign?: 'start' | 'end';
}

export function usePointerDrag({
  containerRef,
  initialPosition = { x: 16, y: 16 },
  boundaryMargin = 12,
  initialAlign = 'start',
}: UsePointerDragOptions) {
  const [position, setPosition] = useState<{ x: number; y: number }>(initialPosition);
  const [isDragging, setIsDragging] = useState(false);
  const dragStartRef = useRef<{ pointerX: number; pointerY: number; startPosX: number; startPosY: number }>({
    pointerX: 0,
    pointerY: 0,
    startPosX: initialPosition.x,
    startPosY: initialPosition.y,
  });
  const elementRef = useRef<HTMLDivElement | null>(null);
  const userMovedRef = useRef(false);

  // Boundary clamping helper
  const clampPosition = useCallback(
    (x: number, y: number) => {
      const container = containerRef.current;
      const element = elementRef.current;
      if (!container || !element) return { x, y };

      const cRect = container.getBoundingClientRect();
      const eRect = element.getBoundingClientRect();

      const minX = boundaryMargin;
      const maxX = Math.max(minX, cRect.width - eRect.width - boundaryMargin);

      const minY = boundaryMargin;
      const maxY = Math.max(minY, cRect.height - eRect.height - boundaryMargin);

      return {
        x: Math.round(Math.min(maxX, Math.max(minX, x))),
        y: Math.round(Math.min(maxY, Math.max(minY, y))),
      };
    },
    [containerRef, boundaryMargin]
  );

  const handlePointerDown = useCallback(
    (e: ReactPointerEvent) => {
      // Only drag from primary left click
      if (e.button !== 0) return;

      // Don't drag if clicking interactive buttons or inputs inside handle
      const target = e.target as HTMLElement;
      if (target.closest('button') || target.closest('input') || target.closest('select')) {
        return;
      }

      e.preventDefault();
      userMovedRef.current = true;
      setIsDragging(true);

      try {
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      } catch (error) {
        // Pointer already released; the drag still follows while the pointer is over the handle.
        console.warn('[LoanJourneyVisualizer] Unable to capture pointer for toolbar dragging.', error);
      }

      dragStartRef.current = {
        pointerX: e.clientX,
        pointerY: e.clientY,
        startPosX: position.x,
        startPosY: position.y,
      };
    },
    [position.x, position.y]
  );

  const handlePointerMove = useCallback(
    (e: ReactPointerEvent) => {
      if (!isDragging) return;
      const deltaX = e.clientX - dragStartRef.current.pointerX;
      const deltaY = e.clientY - dragStartRef.current.pointerY;

      const rawX = dragStartRef.current.startPosX + deltaX;
      const rawY = dragStartRef.current.startPosY + deltaY;

      setPosition(clampPosition(rawX, rawY));
    },
    [isDragging, clampPosition]
  );

  // The browser releases capture automatically on pointerup / pointercancel; ending the drag on
  // `lostpointercapture` as well guarantees the handle can never stay stuck in a dragging state.
  const endDrag = useCallback(() => {
    setIsDragging(false);
  }, []);

  // Re-clamp when the window or the container itself resizes (e.g. embedded in a resizable panel).
  useEffect(() => {
    const handleResize = () => {
      setPosition((prev) => {
        const dockedToEnd = initialAlign === 'end' && !userMovedRef.current;
        const next = clampPosition(dockedToEnd ? Number.MAX_SAFE_INTEGER : prev.x, prev.y);
        return next.x === prev.x && next.y === prev.y ? prev : next;
      });
    };
    window.addEventListener('resize', handleResize);
    const container = containerRef.current;
    let observer: ResizeObserver | null = null;
    if (container && typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(handleResize);
      observer.observe(container);
      // The dragged element can change size too (e.g. responsive toolbar labels); re-dock / re-clamp.
      if (elementRef.current) observer.observe(elementRef.current);
    }
    return () => {
      window.removeEventListener('resize', handleResize);
      observer?.disconnect();
    };
  }, [clampPosition, containerRef, initialAlign]);

  // Initial docking happens before paint so the element never flashes at the start position.
  useLayoutEffect(() => {
    if (initialAlign === 'end' && !userMovedRef.current) {
      setPosition(clampPosition(Number.MAX_SAFE_INTEGER, initialPosition.y));
    }
    // Only on mount; later docking is handled by the resize observer above.
  }, []);

  return {
    position,
    setPosition,
    isDragging,
    elementRef,
    dragHandleProps: {
      onPointerDown: handlePointerDown,
      onPointerMove: handlePointerMove,
      onPointerUp: endDrag,
      onPointerCancel: endDrag,
      onLostPointerCapture: endDrag,
      style: { touchAction: 'none' as const, cursor: isDragging ? 'grabbing' : 'grab' },
    },
  };
}
