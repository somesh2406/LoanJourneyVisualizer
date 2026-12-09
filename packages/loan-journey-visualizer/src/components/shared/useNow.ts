import { useEffect, useState } from 'react';

/**
 * Evaluation time in ms. A fixed `now` is used as-is (deterministic). Otherwise the clock
 * ticks once a minute so running durations stay current without per-second renders.
 */
export function useNow(now: Date | number | string | undefined): number {
  const fixed = now === undefined ? undefined : typeof now === 'number' ? now : new Date(now).getTime();
  const [tick, setTick] = useState(() => Date.now());
  useEffect(() => {
    if (fixed !== undefined) return;
    const t = setInterval(() => setTick(Date.now()), 60_000);
    return () => clearInterval(t);
  }, [fixed]);
  return fixed !== undefined && Number.isFinite(fixed) ? fixed : tick;
}
