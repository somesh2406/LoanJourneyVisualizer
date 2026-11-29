import React, { useState } from 'react';
import {
  CheckCircle2,
  RotateCcw,
  XCircle,
  Circle,
  GripVertical,
  Minus,
  Maximize2,
} from 'lucide-react';
import { usePointerDrag } from '../hooks/usePointerDrag';

export interface LegendProps {
  containerRef?: React.RefObject<HTMLElement | null>;
  initialPosition?: { x: number; y: number };
}

export const Legend: React.FC<LegendProps> = ({
  containerRef,
  initialPosition = { x: 16, y: 460 },
}) => {
  const dummyRef = React.useRef<HTMLDivElement | null>(null);
  const activeContainerRef = containerRef || dummyRef;

  const [isMinimized, setIsMinimized] = useState<boolean>(false);

  const { position, elementRef, dragHandleProps } = usePointerDrag({
    containerRef: activeContainerRef,
    initialPosition,
    boundaryMargin: 12,
  });

  return (
    <div
      ref={elementRef}
      className={`ljv-legend-floating ${isMinimized ? 'is-minimized' : 'is-expanded'}`}
      role="region"
      aria-label="Process Status Legend"
      style={{
        transform: `translate3d(${position.x}px, ${position.y}px, 0)`,
      }}
    >
      {/* Header bar with drag handle, title, and minimize button */}
      <div className="ljv-legend-header" {...dragHandleProps} title="Drag to move legend">
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
          <GripVertical style={{ width: 14, height: 14, opacity: 0.6 }} />
          <span className="ljv-legend-title">Legend</span>
        </div>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setIsMinimized((prev) => !prev);
          }}
          className="ljv-legend-minimize-btn"
          title={isMinimized ? 'Expand status legend' : 'Minimize status legend'}
          aria-label={isMinimized ? 'Expand status legend' : 'Minimize status legend'}
        >
          {isMinimized ? (
            <Maximize2 style={{ width: 12, height: 12 }} />
          ) : (
            <Minus style={{ width: 12, height: 12 }} />
          )}
        </button>
      </div>

      {/* Expanded status items */}
      {!isMinimized && (
        <div className="ljv-legend-items">
          <div className="ljv-legend-item">
            <CheckCircle2 style={{ width: 13, height: 13, color: 'var(--ljv-status-completed)' }} />
            <span>Completed</span>
          </div>

          <div className="ljv-legend-item">
            <span
              style={{
                width: 7,
                height: 7,
                borderRadius: '50%',
                backgroundColor: 'var(--ljv-status-in-progress)',
                display: 'inline-block',
                boxShadow: '0 0 4px var(--ljv-status-in-progress)',
              }}
            />
            <span>In Progress</span>
          </div>

          <div className="ljv-legend-item">
            <Circle style={{ width: 13, height: 13, color: 'var(--ljv-status-pending)' }} />
            <span>Pending</span>
          </div>

          <div className="ljv-legend-item">
            <RotateCcw style={{ width: 13, height: 13, color: 'var(--ljv-status-sent-back)' }} />
            <span>Sent Back / Rework</span>
          </div>

          <div className="ljv-legend-item">
            <XCircle style={{ width: 13, height: 13, color: 'var(--ljv-status-rejected)' }} />
            <span>Rejected</span>
          </div>
        </div>
      )}
    </div>
  );
};
