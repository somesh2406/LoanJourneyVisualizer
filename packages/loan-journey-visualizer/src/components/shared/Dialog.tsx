import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { useIsomorphicLayoutEffect } from '../../hooks/useIsomorphicLayoutEffect';
import { createPortal } from 'react-dom';
import { IconClose } from './Icons';
import type { ThemeMode } from './Root';

export interface DialogProps {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  /** Short line under the title. */
  subtitle?: ReactNode;
  /** Header accessory (e.g. status badge). */
  accessory?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  theme: ThemeMode;
  reducedMotion: boolean;
  /** `drawer`: right side panel (full-height sheet on narrow screens). `center`: centred panel. `full`: near full-screen. */
  placement?: 'drawer' | 'center' | 'full';
  /** Element to focus when the dialog closes; defaults to the element focused before opening. */
  returnFocusRef?: { current: HTMLElement | null };
  /** Accessible label override when `title` is not plain text. */
  ariaLabel?: string;
  className?: string;
  /**
   * Element to render into. Defaults to `document.body`. Pass the fullscreen element while
   * one is active: the browser only paints the fullscreen element's subtree, so a dialog in
   * `document.body` would be open but invisible.
   */
  container?: Element | null | undefined;
}

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
const EXIT_MS = 180;

/**
 * Accessible modal dialog rendered into `document.body`, or `container` when given (never an iframe).
 * Focus moves into the dialog, Tab is trapped, Escape closes, focus is restored on close,
 * and the page behind does not scroll.
 */
export function Dialog({ open, onClose, title, subtitle, accessory, children, footer, theme, reducedMotion, placement = 'drawer', returnFocusRef, ariaLabel, className, container }: DialogProps) {
  const [mounted, setMounted] = useState(open);
  const [closing, setClosing] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);
  const restoreRef = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const titleId = useId();
  const descId = useId();

  useIsomorphicLayoutEffect(() => {
    if (open) {
      setMounted(true);
      setClosing(false);
      return;
    }
    if (!mounted) return;
    if (reducedMotion) {
      setMounted(false);
      return;
    }
    setClosing(true);
    const t = setTimeout(() => {
      setMounted(false);
      setClosing(false);
    }, EXIT_MS);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // Focus management: runs once per opening, not on every content change.
  useEffect(() => {
    if (!open) return;
    restoreRef.current = (document.activeElement as HTMLElement | null) ?? null;
    const frame = requestAnimationFrame(() => {
      const panel = panelRef.current;
      if (!panel || panel.contains(document.activeElement)) return;
      const first = panel.querySelector<HTMLElement>('[data-autofocus]') ?? panel.querySelector<HTMLElement>(FOCUSABLE);
      (first ?? panel).focus({ preventScroll: true });
    });
    const body = document.body;
    const prevOverflow = body.style.overflow;
    body.style.overflow = 'hidden';
    return () => {
      cancelAnimationFrame(frame);
      body.style.overflow = prevOverflow;
      const target = returnFocusRef?.current ?? restoreRef.current;
      if (target && target.isConnected) target.focus({ preventScroll: true });
    };
  }, [open, returnFocusRef]);

  // Moving to another container remounts the panel, which drops focus: put it back inside.
  useEffect(() => {
    if (!open) return;
    const panel = panelRef.current;
    if (panel && !panel.contains(document.activeElement)) panel.focus({ preventScroll: true });
  }, [container, open]);

  if (!mounted || typeof document === 'undefined') return null;

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.stopPropagation();
      e.preventDefault();
      onCloseRef.current();
      return;
    }
    if (e.key !== 'Tab') return;
    const panel = panelRef.current;
    if (!panel) return;
    const items = [...panel.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => el.offsetParent !== null || el === document.activeElement);
    if (items.length === 0) {
      e.preventDefault();
      return;
    }
    const first = items[0]!;
    const last = items[items.length - 1]!;
    if (e.shiftKey && (document.activeElement === first || document.activeElement === panel)) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  };

  return createPortal(
    <div className="ljv-root ljv-dialog-root" data-theme={theme} data-motion={reducedMotion ? 'reduced' : 'full'} data-state={closing ? 'closing' : 'open'}>
      <div className="ljv-dialog-scrim" onMouseDown={() => onCloseRef.current()} aria-hidden="true" />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={ariaLabel ? undefined : titleId}
        aria-label={ariaLabel}
        aria-describedby={subtitle ? descId : undefined}
        tabIndex={-1}
        className={`ljv-dialog ljv-dialog--${placement}${className ? ` ${className}` : ''}`}
        onKeyDown={onKeyDown}
      >
        <header className="ljv-dialog-head">
          <div className="ljv-dialog-titles">
            <h2 id={titleId} className="ljv-dialog-title">
              {title}
            </h2>
            {subtitle && (
              <div id={descId} className="ljv-dialog-subtitle">
                {subtitle}
              </div>
            )}
          </div>
          {accessory}
          <button type="button" className="ljv-icon-btn" onClick={() => onCloseRef.current()} aria-label="Close" data-tip="Close (Esc)">
            <IconClose size={18} />
          </button>
        </header>
        <div className="ljv-dialog-body">{children}</div>
        {footer && <footer className="ljv-dialog-foot">{footer}</footer>}
      </div>
    </div>,
    container ?? document.body,
  );
}
