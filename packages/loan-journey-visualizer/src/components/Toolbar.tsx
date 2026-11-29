import React, { useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Minimize2,
  Play,
  Pause,
  GripVertical,
  Layers,
  LocateFixed,
} from 'lucide-react';
import { usePointerDrag } from '../hooks/usePointerDrag';

export interface ToolbarProps {
  zoomLevel: number;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onFit: () => void;
  onExpandAll: () => void;
  onCollapseAll: () => void;
  replayEnabled?: boolean;
  isPlaying: boolean;
  stepIndex: number;
  totalSteps: number;
  onToggleReplay: () => void;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  containerRef?: React.RefObject<HTMLElement | null>;
  isAllExpanded?: boolean;
  onToggleExpandAll?: () => void;
  /** Resets pan and zoom to the initial view. The control is hidden when omitted. */
  onResetView?: () => void;
}

export const Toolbar: React.FC<ToolbarProps> = ({
  zoomLevel,
  onZoomIn,
  onZoomOut,
  onFit,
  onExpandAll,
  onCollapseAll,
  replayEnabled = true,
  isPlaying,
  stepIndex,
  totalSteps,
  onToggleReplay,
  isFullscreen,
  onToggleFullscreen,
  containerRef,
  isAllExpanded = false,
  onToggleExpandAll,
  onResetView,
}) => {
  const dummyRef = React.useRef<HTMLDivElement | null>(null);
  const activeContainerRef = containerRef || dummyRef;

  const [isCollapsed, setIsCollapsed] = useState<boolean>(false);
  const [internalExpanded, setInternalExpanded] = useState<boolean>(false);

  const { position, elementRef, dragHandleProps } = usePointerDrag({
    containerRef: activeContainerRef,
    initialPosition: { x: 12, y: 12 },
    boundaryMargin: 12,
    // Dock top-right so the toolbar never covers the pinned swimlane rail.
    initialAlign: 'end',
  });

  const handleSingleToggle = () => {
    if (onToggleExpandAll) {
      onToggleExpandAll();
    } else {
      if (internalExpanded) {
        onCollapseAll();
        setInternalExpanded(false);
      } else {
        onExpandAll();
        setInternalExpanded(true);
      }
    }
  };

  const currentExpanded = onToggleExpandAll ? isAllExpanded : internalExpanded;

  return (
    <div
      ref={elementRef}
      className={`ljv-toolbar-floating ${isCollapsed ? 'is-collapsed' : 'is-expanded'}`}
      role="toolbar"
      aria-label="Journey Visualizer Controls"
      style={{
        transform: `translate3d(${position.x}px, ${position.y}px, 0)`,
      }}
    >
      {isCollapsed ? (
        /* Collapsed State: Drag Handle + Compact Title + Expand Chevron */
        <div className="ljv-toolbar-pill">
          <div className="ljv-toolbar-drag-handle" {...dragHandleProps} title="Drag toolbar">
            <GripVertical className="ljv-icon-sm ljv-grip" aria-hidden="true" />
            <span className="ljv-toolbar-title">Controls</span>
          </div>

          <button
            type="button"
            onClick={() => setIsCollapsed(false)}
            className="ljv-toolbar-icon-btn"
            title="Expand controls toolbar"
            aria-label="Expand controls toolbar"
          >
            <ChevronDown className="ljv-icon-sm" aria-hidden="true" />
          </button>
        </div>
      ) : (
        /* Expanded State: Full Controls */
        <div className="ljv-toolbar-expanded-inner">
          {/* Drag Handle & Title */}
          <div className="ljv-toolbar-drag-handle" {...dragHandleProps} title="Drag toolbar">
            <GripVertical className="ljv-icon-sm ljv-grip" aria-hidden="true" />
            <span className="ljv-toolbar-title">Controls</span>
          </div>

          <div className="ljv-toolbar-divider" />

          {/* Replay Button (icon only) + Progress Indicator */}
          {replayEnabled && (
            <div className="ljv-btn-group" role="group" aria-label="Replay controls">
              <button
                type="button"
                id="ljv-replay-btn"
                onClick={onToggleReplay}
                className={`ljv-btn-replay-icon ${isPlaying ? 'is-playing' : ''}`}
                title="Play Journey Replay"
                aria-label={isPlaying ? 'Pause Journey Replay' : 'Play Journey Replay'}
              >
                {isPlaying ? (
                  <Pause className="ljv-icon-sm" aria-hidden="true" />
                ) : (
                  <Play className="ljv-icon-sm ljv-icon-filled" aria-hidden="true" />
                )}
              </button>

              <span
                className="ljv-replay-progress"
                aria-label={`Replay progress: ${stepIndex >= 0 ? stepIndex + 1 : 0} of ${totalSteps} steps`}
                title={`Step ${stepIndex >= 0 ? stepIndex + 1 : 0} of ${totalSteps}`}
              >
                {isPlaying ? `Replaying ${stepIndex >= 0 ? stepIndex + 1 : 0}/${totalSteps}` : `${stepIndex >= 0 ? stepIndex + 1 : 0}/${totalSteps}`}
              </span>
            </div>
          )}

          {/* Single Expand / Collapse Toggle for all stages */}
          <div className="ljv-btn-group ljv-toolbar-disclosure" role="group" aria-label="Progressive disclosure controls">
            <button
              type="button"
              id="ljv-toggle-all-btn"
              onClick={handleSingleToggle}
              className="ljv-btn"
              title={currentExpanded ? 'Collapse all stages' : 'Expand all stages'}
              aria-label="Toggle all stages"
            >
              <Layers className="ljv-icon-sm" aria-hidden="true" />
              <span className="ljv-btn-label">{currentExpanded ? 'Collapse' : 'Expand'}</span>
            </button>
            <div className="ljv-btn-group-divider" />
            <button
              type="button"
              id="ljv-expand-all-btn"
              onClick={onExpandAll}
              className="ljv-btn-icon-only"
              title="Expand all stages to show sub-activities"
              aria-label="Expand all stages"
            >
              <ChevronDown className="ljv-icon-sm" aria-hidden="true" />
            </button>
            <button
              type="button"
              id="ljv-collapse-all-btn"
              onClick={onCollapseAll}
              className="ljv-btn-icon-only"
              title="Collapse all stages to compact cards"
              aria-label="Collapse all stages"
            >
              <ChevronUp className="ljv-icon-sm" aria-hidden="true" />
            </button>
          </div>

          {/* Zoom Out, Percentage, Zoom In, Fit */}
          <div className="ljv-btn-group" role="group" aria-label="Zoom and canvas controls">
            <button
              type="button"
              id="ljv-zoom-out-btn"
              onClick={onZoomOut}
              className="ljv-btn-icon-only"
              title="Zoom Out (-15%)"
              aria-label="Zoom Out"
            >
              <ZoomOut className="ljv-icon-sm" aria-hidden="true" />
            </button>
            <span className="ljv-zoom-value" aria-label={`Current Zoom: ${Math.round(zoomLevel * 100)}%`}>
              {Math.round(zoomLevel * 100)}%
            </span>
            <button
              type="button"
              id="ljv-zoom-in-btn"
              onClick={onZoomIn}
              className="ljv-btn-icon-only"
              title="Zoom In (+15%)"
              aria-label="Zoom In"
            >
              <ZoomIn className="ljv-icon-sm" aria-hidden="true" />
            </button>
            <div className="ljv-btn-group-divider" />
            <button
              type="button"
              id="ljv-fit-btn"
              onClick={onFit}
              className="ljv-btn"
              title="Fit journey to container view"
              aria-label="Fit journey to view"
            >
              <Maximize2 className="ljv-icon-xs" aria-hidden="true" />
              <span className="ljv-btn-label">Fit</span>
            </button>
            {onResetView && (
              <button
                type="button"
                onClick={onResetView}
                className="ljv-btn-icon-only ljv-toolbar-reset"
                title="Reset view (100%, journey start)"
                aria-label="Reset view"
              >
                <LocateFixed className="ljv-icon-sm" aria-hidden="true" />
              </button>
            )}
          </div>

          {/* Fullscreen Button (icon only) */}
          <button
            type="button"
            id="ljv-fullscreen-btn"
            onClick={onToggleFullscreen}
            className="ljv-btn-icon-only ljv-fullscreen-btn"
            title={isFullscreen ? 'Exit Fullscreen (Esc)' : 'Enter Fullscreen Mode'}
            aria-label={isFullscreen ? 'Exit Fullscreen Mode' : 'Enter Fullscreen Mode'}
          >
            {isFullscreen ? (
              <Minimize2 className="ljv-icon-sm ljv-icon-accent" aria-hidden="true" />
            ) : (
              <Maximize2 className="ljv-icon-sm" aria-hidden="true" />
            )}
          </button>

          {/* Collapse Toolbar Button */}
          <button
            type="button"
            onClick={() => setIsCollapsed(true)}
            className="ljv-toolbar-icon-btn"
            title="Collapse toolbar to compact pill"
            aria-label="Collapse toolbar to compact pill"
          >
            <ChevronUp className="ljv-icon-sm" aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
};
