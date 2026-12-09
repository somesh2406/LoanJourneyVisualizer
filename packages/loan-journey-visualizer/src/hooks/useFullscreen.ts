import { useCallback, useEffect, useState, type RefObject } from 'react';

/**
 * Fullscreen for one element. Uses the Fullscreen API when available, otherwise a CSS
 * fallback (`data-ljv-pseudo-fullscreen`), which Escape also exits.
 */
export function useFullscreen(ref: RefObject<HTMLElement | null>): { active: boolean; toggle: () => void; exit: () => void } {
  const [native, setNative] = useState(false);
  const [pseudo, setPseudo] = useState(false);

  useEffect(() => {
    const on = () => setNative(typeof document !== 'undefined' && document.fullscreenElement === ref.current && ref.current !== null);
    document.addEventListener('fullscreenchange', on);
    return () => document.removeEventListener('fullscreenchange', on);
  }, [ref]);

  useEffect(() => {
    if (!pseudo) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.defaultPrevented) setPseudo(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [pseudo]);

  const exit = useCallback(() => {
    if (document.fullscreenElement === ref.current && document.exitFullscreen) void document.exitFullscreen().catch(() => setNative(false));
    setPseudo(false);
  }, [ref]);

  const toggle = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    if (native || pseudo) {
      exit();
      return;
    }
    if (typeof el.requestFullscreen === 'function' && document.fullscreenEnabled !== false) {
      el.requestFullscreen().catch(() => setPseudo(true));
    } else {
      setPseudo(true);
    }
  }, [ref, native, pseudo, exit]);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (pseudo) el.setAttribute('data-ljv-pseudo-fullscreen', '');
    else el.removeAttribute('data-ljv-pseudo-fullscreen');
  }, [pseudo, ref]);

  return { active: native || pseudo, toggle, exit };
}
