import { useState, type RefObject } from 'react';
import { useIsomorphicLayoutEffect } from './useIsomorphicLayoutEffect';

export interface Size {
  width: number;
  height: number;
}

/**
 * Measures an element with ResizeObserver. Updates are batched to animation frames and
 * ignore sub-pixel changes, so a resize can never cause a render loop.
 */
export function useContainerSize(ref: RefObject<HTMLElement | null>, enabled = true): Size {
  const [size, setSize] = useState<Size>({ width: 0, height: 0 });
  useIsomorphicLayoutEffect(() => {
    const el = ref.current;
    if (!el || !enabled) return;
    let frame = 0;
    const read = (w: number, h: number) => {
      setSize((prev) => (Math.abs(prev.width - w) < 1 && Math.abs(prev.height - h) < 1 ? prev : { width: Math.round(w), height: Math.round(h) }));
    };
    read(el.clientWidth, el.clientHeight);
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver((entries) => {
      const r = entries[0]?.contentRect;
      if (!r) return;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => read(r.width, r.height));
    });
    ro.observe(el);
    return () => {
      cancelAnimationFrame(frame);
      ro.disconnect();
    };
  }, [ref, enabled]);
  return size;
}
