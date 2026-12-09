export interface RingSegment {
  value: number;
  tone: string;
}

/**
 * Segmented progress ring. Values are counts; the ring shows their share of `total`.
 * Purely visual: pair it with text (the center label) for assistive technology.
 */
export function ProgressRing({ segments, total, size = 64, stroke = 6, label, sublabel }: { segments: RingSegment[]; total: number; size?: number; stroke?: number; label?: string; sublabel?: string }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  let offset = 0;
  const gap = total > 1 ? Math.min(3, c / total / 4) : 0;
  return (
    <div className="ljv-ring" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} className="ljv-ring-track" />
        {total > 0 &&
          segments.map((s, i) => {
            const len = (s.value / total) * c;
            const el =
              len > 0 ? (
                <circle
                  key={i}
                  cx={size / 2}
                  cy={size / 2}
                  r={r}
                  fill="none"
                  strokeWidth={stroke}
                  strokeLinecap="butt"
                  className={`ljv-ring-seg ljv-tone-${s.tone}`}
                  strokeDasharray={`${Math.max(0, len - gap)} ${c}`}
                  strokeDashoffset={-offset}
                  transform={`rotate(-90 ${size / 2} ${size / 2})`}
                />
              ) : null;
            offset += len;
            return el;
          })}
      </svg>
      {(label || sublabel) && (
        <div className="ljv-ring-label">
          {label && <span className="ljv-ring-value">{label}</span>}
          {sublabel && <span className="ljv-ring-sub">{sublabel}</span>}
        </div>
      )}
    </div>
  );
}
