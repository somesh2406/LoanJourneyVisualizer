import { memo, type CSSProperties } from 'react';
import type { JourneyModel } from '../../core/model/model';
import { nodeLabel, systemName } from '../../core/model/model';
import { REPLAY_SPEEDS, type ReplayAction, type ReplayState } from '../../core/replay/replay';
import { formatDateTime, type FormatOptions } from '../../utils/format';
import { IconClose, IconNext, IconPause, IconPlay, IconPrev, IconRestart } from '../shared/Icons';
import { StatusGlyph } from '../shared/StatusGlyph';

export interface ReplayBarProps {
  model: JourneyModel;
  state: ReplayState;
  dispatch: (a: ReplayAction) => void;
  format: FormatOptions;
  compact: boolean;
  onClose: () => void;
}

/** Transport controls, scrubber and caption for the replay. */
export const ReplayBar = memo(function ReplayBar({ model, state, dispatch, format, compact, onClose }: ReplayBarProps) {
  const ev = model.events[state.index];
  const playing = state.phase === 'playing';
  const ended = state.phase === 'ended';
  const total = state.total;
  const progress = total > 1 ? state.index / (total - 1) : 1;
  const caption = ev
    ? [formatDateTime(ev.timestamp, format), ev.actor?.name, systemName(model, ev.systemId, true)].filter(Boolean).join(' · ')
    : '';

  return (
    <div className="ljv-replay" role="group" aria-label="Replay controls" data-ljv-nopan="" data-ljv-nowheel="" data-compact={compact || undefined}>
      <div className="ljv-replay-caption">
        {ev && <StatusGlyph status={ev.resolvedStatus} size={16} />}
        <div className="ljv-replay-text">
          <span className="ljv-replay-title">
            {ended ? 'Replay complete — ' : ''}
            {ev?.title ?? (ev ? nodeLabel(model, ev.nodeKey) : 'Ready')}
            {ev?.isRework && <span className="ljv-chip ljv-chip--rework">Rework{ev.stageAttempt > 1 ? ` · attempt ${ev.stageAttempt}` : ''}</span>}
          </span>
          <span className="ljv-replay-sub">
            {ev ? nodeLabel(model, ev.nodeKey) : ''}
            {caption ? ` · ${caption}` : ''}
          </span>
        </div>
        <span className="ljv-replay-count" aria-hidden="true">
          {state.index + 1}<span>/{total}</span>
        </span>
      </div>
      <div className="ljv-replay-track" style={{ '--p': progress } as CSSProperties}>
        <div className="ljv-replay-ticks" aria-hidden="true">
          {model.events.map((e, i) => (
            <span key={e.id} className="ljv-replay-tick" data-tone={e.resolvedStatus.tone} data-done={i <= state.index || undefined} style={{ left: `${total > 1 ? (i / (total - 1)) * 100 : 50}%` }} />
          ))}
        </div>
        <input
          type="range"
          className="ljv-replay-range"
          min={0}
          max={Math.max(0, total - 1)}
          step={1}
          value={Math.max(0, state.index)}
          aria-label="Replay position"
          aria-valuetext={ev ? `Step ${state.index + 1} of ${total}: ${ev.title ?? nodeLabel(model, ev.nodeKey)}` : 'Not started'}
          onChange={(e) => dispatch({ type: 'seek', index: Number(e.target.value) })}
        />
      </div>
      <div className="ljv-replay-controls">
        <button type="button" className="ljv-icon-btn" onClick={() => dispatch({ type: 'restart' })} aria-label="Restart replay" data-tip="Restart">
          <IconRestart size={16} />
        </button>
        <button type="button" className="ljv-icon-btn" onClick={() => dispatch({ type: 'prev' })} disabled={state.index <= 0} aria-label="Previous event" data-tip="Previous event">
          <IconPrev size={15} />
        </button>
        <button type="button" className="ljv-replay-play" onClick={() => dispatch({ type: ended ? 'restart' : 'toggle' })} aria-label={playing ? 'Pause replay' : ended ? 'Replay again' : 'Play replay'} data-autofocus="">
          {playing ? <IconPause size={16} /> : ended ? <IconRestart size={16} /> : <IconPlay size={16} />}
        </button>
        <button type="button" className="ljv-icon-btn" onClick={() => dispatch({ type: 'next' })} disabled={ended} aria-label="Next event" data-tip="Next event">
          <IconNext size={15} />
        </button>
        <div className="ljv-speed" role="radiogroup" aria-label="Playback speed">
          {REPLAY_SPEEDS.map((s) => (
            <button key={s} type="button" role="radio" aria-checked={state.speed === s} className="ljv-speed-opt" onClick={() => dispatch({ type: 'speed', speed: s })}>
              {s}×
            </button>
          ))}
        </div>
        <button type="button" className="ljv-icon-btn" onClick={onClose} aria-label="Exit replay and show the live journey" data-tip="Exit replay">
          <IconClose size={16} />
        </button>
      </div>
    </div>
  );
});
