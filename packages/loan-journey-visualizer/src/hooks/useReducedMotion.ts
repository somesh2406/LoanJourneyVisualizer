import { useSyncExternalStore } from 'react';

export type MotionPreference = 'system' | 'reduced' | 'full';

const QUERY = '(prefers-reduced-motion: reduce)';

function mediaQuery(): MediaQueryList | undefined {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return undefined;
  return window.matchMedia(QUERY) ?? undefined;
}

function subscribe(onChange: () => void): () => void {
  const mq = mediaQuery();
  if (!mq) return () => {};
  mq.addEventListener?.('change', onChange);
  return () => mq.removeEventListener?.('change', onChange);
}

const getSnapshot = (): boolean => mediaQuery()?.matches === true;
/** Server render (and hydration) assume full motion; the client corrects it right after hydrating. */
const getServerSnapshot = (): boolean => false;

/** True when non-essential motion should be reduced. Follows the OS setting unless overridden. */
export function useReducedMotion(preference: MotionPreference = 'system'): boolean {
  const system = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  return preference === 'reduced' ? true : preference === 'full' ? false : system;
}
