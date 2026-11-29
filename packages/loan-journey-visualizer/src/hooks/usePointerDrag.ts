import { useState, useRef, useCallback, useEffect } from 'react';

export interface UsePointerDragOptions {
  containerRef: React.RefObject<HTMLElement | null>;
  initialPosition?: { x: number; y: number };
  boundaryMargin?: number;
}

export function usePointerDrag({
  containerRef,
  initialPosition = { x: 16, y: 16 },
  boundaryMargin = 12,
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
    (e: React.PointerEvent) => {
      // Only drag from primary left click
      if (e.button !== 0) return;

      // Don't drag if clicking interactive buttons or inputs inside handle
      const target = e.target as HTMLElement;
      if (target.closest('button') || target.closest('input') || target.closest('select')) {
        return;
      }

      e.preventDefault();
      setIsDragging(true);

      try {
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      } catch {}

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
    (e: React.PointerEvent) => {
      if (!isDragging) return;
      const deltaX = e.clientX - dragStartRef.current.pointerX;
      const deltaY = e.clientY - dragStartRef.current.pointerY;

      const rawX = dragStartRef.current.startPosX + deltaX;
      const rawY = dragStartRef.current.startPosY + deltaY;

      setPosition(clampPosition(rawX, rawY));
    },
    [isDragging, clampPosition]
  );

  const handlePointerUp = useCallback((e: React.PointerEvent) => {
    if (isDragging) {
      try {
        (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
      } catch {}
      setIsDragging(false);
    }
  }, [isDragging]);

  const handlePointerCancel = useCallback((e: React.PointerEvent) => {
    if (isDragging) {
      try {
        (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
      } catch {}
      setIsDragging(false);
    }
  }, [isDragging]);

  // Re-clamp on container resize
  useEffect(() => {
    const handleResize = () => {
      setPosition((prev) => clampPosition(prev.x, prev.y));
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [clampPosition]);

  return {
    position,
    setPosition,
    isDragging,
    elementRef,
    dragHandleProps: {
      onPointerDown: handlePointerDown,
      onPointerMove: handlePointerMove,
      onPointerUp: handlePointerUp,
      onPointerCancel: handlePointerCancel,
      style: { touchAction: 'none' as const, cursor: isDragging ? 'grabbing' : 'grab' },
    },
  };
}
