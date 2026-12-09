import { memo, type ReactNode } from 'react';
import {
  IconCollapse,
  IconExitFullscreen,
  IconExpand,
  IconFit,
  IconFullscreen,
  IconLocate,
  IconMinus,
  IconPlus,
  IconReplay,
  IconTarget,
} from '../shared/Icons';

export interface ToolbarProps {
  zoom: number;
  compact: boolean;
  canExpand: boolean;
  replayEnabled: boolean;
  replayActive: boolean;
  hasHistory: boolean;
  fullscreen: boolean;
  hasCurrent: boolean;
  onExpandAll: () => void;
  onCollapseAll: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onZoomReset: () => void;
  onFit: () => void;
  onCurrent: () => void;
  onReplay: () => void;
  onFullscreen: () => void;
  onWhere: () => void;
}

function Btn({ label, tip, onClick, children, disabled, pressed }: { label: string; tip?: string; onClick: () => void; children: ReactNode; disabled?: boolean; pressed?: boolean }) {
  return (
    <button type="button" className="ljv-tool" aria-label={label} data-tip={tip ?? label} onClick={onClick} disabled={disabled} aria-pressed={pressed}>
      {children}
    </button>
  );
}

export const Toolbar = memo(function Toolbar(p: ToolbarProps) {
  return (
    <div className="ljv-toolbar" role="toolbar" aria-label="Journey controls" data-compact={p.compact || undefined}>
      {/* Narrow containers keep navigation + actions; stages can still be expanded individually. */}
      {p.canExpand && !p.compact && (
        <div className="ljv-tool-group">
          <Btn label="Expand all stages" tip="Expand all" onClick={p.onExpandAll}>
            <IconExpand size={16} />
          </Btn>
          <Btn label="Collapse all stages" tip="Collapse all" onClick={p.onCollapseAll}>
            <IconCollapse size={16} />
          </Btn>
        </div>
      )}
      <div className="ljv-tool-group">
        <Btn label="Zoom out" tip="Zoom out (−)" onClick={p.onZoomOut}>
          <IconMinus size={16} />
        </Btn>
        {!p.compact && (
        <button type="button" className="ljv-tool ljv-tool--zoom" onClick={p.onZoomReset} aria-label={`Zoom ${Math.round(p.zoom * 100)} percent. Reset to 100%`} data-tip="Reset to 100%">
          {Math.round(p.zoom * 100)}%
        </button>
        )}
        <Btn label="Zoom in" tip="Zoom in (+)" onClick={p.onZoomIn}>
          <IconPlus size={16} />
        </Btn>
        <Btn label="Fit journey to view" tip="Fit to view (0)" onClick={p.onFit}>
          <IconFit size={16} />
        </Btn>
        {p.hasCurrent && (
          <Btn label="Go to current stage" tip="Go to current" onClick={p.onCurrent}>
            <IconTarget size={16} />
          </Btn>
        )}
      </div>
      <div className="ljv-tool-group">
        {p.hasCurrent && !p.compact && (
          <button type="button" className="ljv-tool ljv-tool--text" onClick={p.onWhere} data-tip="Plain-language status">
            <IconLocate size={15} />
            <span>Where is it?</span>
          </button>
        )}
        {p.hasCurrent && p.compact && (
          <Btn label="Where is it? Plain-language status" tip="Where is it?" onClick={p.onWhere}>
            <IconLocate size={16} />
          </Btn>
        )}
        {p.replayEnabled && (
          <button
            type="button"
            className="ljv-tool ljv-tool--text ljv-tool--primary"
            onClick={p.onReplay}
            disabled={!p.hasHistory}
            aria-pressed={p.replayActive}
            data-tip={p.hasHistory ? (p.replayActive ? 'Exit replay' : 'Replay the recorded journey') : 'No recorded events to replay'}
          >
            <IconReplay size={16} />
            {!p.compact && <span>{p.replayActive ? 'Exit replay' : 'Replay'}</span>}
            {p.compact && <span className="ljv-sr-only">{p.replayActive ? 'Exit replay' : 'Replay'}</span>}
          </button>
        )}
        <Btn label={p.fullscreen ? 'Exit fullscreen' : 'Enter fullscreen'} tip={p.fullscreen ? 'Exit fullscreen (Esc)' : 'Fullscreen'} onClick={p.onFullscreen} pressed={p.fullscreen}>
          {p.fullscreen ? <IconExitFullscreen size={16} /> : <IconFullscreen size={16} />}
        </Btn>
      </div>
    </div>
  );
});
