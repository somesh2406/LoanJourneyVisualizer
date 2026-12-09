import type { ResolvedStatus } from '../../core/status/status';

/**
 * Shape-coded status glyph: each built-in status has a distinct silhouette, so status is
 * never conveyed by colour alone. Decorative; pair it with a text label.
 */
export function StatusGlyph({ status, size = 16, className }: { status: Pick<ResolvedStatus, 'glyph' | 'tone'>; size?: number; className?: string }) {
  const cls = `ljv-glyph ljv-tone-${status.tone}${className ? ` ${className}` : ''}`;
  const common = { width: size, height: size, viewBox: '0 0 16 16', 'aria-hidden': true as const, focusable: 'false' as const, className: cls };
  switch (status.glyph) {
    case 'check':
      return (
        <svg {...common}>
          <circle cx="8" cy="8" r="7" className="ljv-glyph-fill" />
          <path d="M4.8 8.2l2.1 2.1 4.3-4.5" className="ljv-glyph-ink" fill="none" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'progress':
      return (
        <svg {...common}>
          <circle cx="8" cy="8" r="6.2" className="ljv-glyph-track" fill="none" strokeWidth="1.6" />
          <path d="M8 1.8a6.2 6.2 0 0 1 6.2 6.2" className="ljv-glyph-arc" fill="none" strokeWidth="1.8" strokeLinecap="round" />
          <circle cx="8" cy="8" r="2.6" className="ljv-glyph-fill" />
        </svg>
      );
    case 'pending':
      return (
        <svg {...common}>
          <circle cx="8" cy="8" r="6" className="ljv-glyph-stroke" fill="none" strokeWidth="1.5" strokeDasharray="2.4 2.2" />
        </svg>
      );
    case 'rework':
      return (
        <svg {...common}>
          <rect x="1.6" y="1.6" width="12.8" height="12.8" rx="3.4" className="ljv-glyph-fill" />
          <path d="M10.8 6.4A3.2 3.2 0 1 0 11 9.4" className="ljv-glyph-ink" fill="none" strokeWidth="1.5" strokeLinecap="round" />
          <path d="M11.4 4.2v2.5H8.9" className="ljv-glyph-ink" fill="none" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'stop':
      return (
        <svg {...common}>
          <path d="M5.2 1.2h5.6l4 4v5.6l-4 4H5.2l-4-4V5.2z" className="ljv-glyph-fill" />
          <path d="M5.6 5.6l4.8 4.8M10.4 5.6l-4.8 4.8" className="ljv-glyph-ink" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );
    case 'skip':
      return (
        <svg {...common}>
          <circle cx="8" cy="8" r="6" className="ljv-glyph-stroke" fill="none" strokeWidth="1.5" />
          <path d="M4 12L12 4" className="ljv-glyph-stroke" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );
    case 'alert':
      return (
        <svg {...common}>
          <path d="M8 1.5l6.8 12.2H1.2z" className="ljv-glyph-fill" strokeLinejoin="round" />
          <path d="M8 6v3.6M8 11.6v.1" className="ljv-glyph-ink" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );
    default:
      return (
        <svg {...common}>
          <circle cx="8" cy="8" r="6" className="ljv-glyph-stroke" fill="none" strokeWidth="1.5" />
          <circle cx="8" cy="8" r="2.4" className="ljv-glyph-fill" />
        </svg>
      );
  }
}

export function StatusBadge({ status, size = 'md' }: { status: ResolvedStatus; size?: 'sm' | 'md' }) {
  return (
    <span className={`ljv-status-badge ljv-status-badge--${size} ljv-tone-${status.tone}`} title={status.description}>
      <StatusGlyph status={status} size={size === 'sm' ? 12 : 14} />
      <span>{status.label}</span>
    </span>
  );
}
