import { useState, useEffect, useLayoutEffect, RefObject } from 'react';

// Measure before paint in the browser (so responsive layouts never flash the wrong density),
// while staying SSR-safe where layout effects are unavailable.
const useIsomorphicLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect;

export interface Dimensions {
  width: number;
  height: number;
}

export function useContainerDimensions(ref: RefObject<HTMLElement | null>): Dimensions {
  const [dimensions, setDimensions] = useState<Dimensions>({ width: 0, height: 0 });

  useIsomorphicLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;

    // Initial measurement
    const updateSize = () => {
      if (el) {
        const rect = el.getBoundingClientRect();
        setDimensions({
          width: Math.round(rect.width),
          height: Math.round(rect.height),
        });
      }
    };

    updateSize();

    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver((entries) => {
        for (const entry of entries) {
          const { width, height } = entry.contentRect;
          setDimensions({
            width: Math.round(width),
            height: Math.round(height),
          });
        }
      });

      observer.observe(el);
      return () => {
        observer.disconnect();
      };
    } else {
      window.addEventListener('resize', updateSize);
      return () => {
        window.removeEventListener('resize', updateSize);
      };
    }
  }, [ref]);

  return dimensions;
}
