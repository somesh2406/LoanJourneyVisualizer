import { memo, type CSSProperties } from 'react';
import type { StageBox, Box } from '../../core/layout/layout';
import type { JourneyModel, StageModel } from '../../core/model/model';
import { systemName } from '../../core/model/model';
import type { DurationMetric } from '../../core/metrics/metrics';
import type { ResolvedStatus } from '../../core/status/status';
import { formatDuration } from '../../utils/format';
import { IconChevronDown, IconLoop, SystemIconGlyph } from '../shared/Icons';
import { StatusGlyph } from '../shared/StatusGlyph';

export interface ActivityView {
  key: string;
  id: string;
  name: string;
  status: ResolvedStatus;
  ghost: boolean;
  current: boolean;
  selected: boolean;
  attempts: number;
  systemLabel?: string;
  duration?: string;
}

export interface StageNodeProps {
  model: JourneyModel;
  stage: StageModel;
  box: StageBox;
  activityBoxes: Map<string, Box>;
  status: ResolvedStatus;
  ghost: boolean;
  current: boolean;
  terminalHere: boolean;
  selected: boolean;
  activities: ActivityView[];
  duration: DurationMetric;
  replay: boolean;
  total: number;
  onSelectStage: (stageId: string, el: HTMLElement) => void;
  onSelectActivity: (stageId: string, activityId: string, el: HTMLElement) => void;
  onToggle: (stageId: string) => void;
  onFocusNode: (key: string) => void;
}

function durationLabel(d: DurationMetric): { text: string; title: string } | null {
  if (d.kind === 'measured') return { text: formatDuration(d.ms)!, title: 'Measured duration (start → completion)' };
  if (d.kind === 'running') return { text: formatDuration(d.ms)!, title: 'Running for (since start)' };
  return null;
}

export const StageNode = memo(function StageNode(p: StageNodeProps) {
  const { stage, box, status, ghost, current, selected, activities, model } = p;
  const sys = model.systems.get(stage.systemId ?? '');
  const sysLabel = systemName(model, stage.systemId, true);
  const owner = stage.state?.owner;
  const done = activities.filter((a) => a.status.tone === 'success' || (a.status.terminal && a.status.tone !== 'danger')).length;
  const dur = p.replay ? null : durationLabel(p.duration);
  const attempts = stage.attempts;
  const tone = ghost ? 'ghost' : status.tone;
  const unreachable = !p.replay && stage.unreachable;
  const index = String(stage.index + 1).padStart(2, '0');

  const label = [
    `Stage ${stage.index + 1} of ${p.total}: ${stage.def.name}`,
    ghost ? 'not reached yet at this replay step' : status.label,
    `${stage.lane.name} lane`,
    current ? (p.terminalHere ? 'journey ended here' : 'current position') : '',
    attempts > 1 ? `${attempts} attempts` : '',
    stage.reworkCycles.length ? `${stage.reworkCycles.length} rework ${stage.reworkCycles.length === 1 ? 'cycle' : 'cycles'}` : '',
    unreachable ? 'not reached, journey terminated earlier' : '',
  ]
    .filter(Boolean)
    .join(', ');

  const style = { '--x': `${box.x}px`, '--y': `${box.y}px`, width: box.w, height: box.h } as CSSProperties;

  return (
    <div
      className="ljv-node"
      data-tone={tone}
      data-current={current || undefined}
      data-selected={selected || undefined}
      data-ghost={ghost || undefined}
      data-unreachable={unreachable || undefined}
      data-expanded={box.expanded || undefined}
      data-terminal={p.terminalHere || undefined}
      style={style}
    >
      {current && !ghost && (
        <span className={`ljv-now-tag${p.terminalHere ? ' ljv-now-tag--end' : ''}`} aria-hidden="true">
          <span className="ljv-now-dot" />
          {p.replay ? 'Replay' : p.terminalHere ? 'Ended here' : 'Now'}
        </span>
      )}
      <button
        type="button"
        className="ljv-node-main"
        data-ljv-node={stage.id}
        aria-label={label}
        aria-pressed={selected}
        onClick={(e) => p.onSelectStage(stage.id, e.currentTarget)}
        onFocus={() => p.onFocusNode(stage.id)}
      >
        <span className="ljv-node-stripe" aria-hidden="true" />
        <span className="ljv-node-top">
          <span className="ljv-node-index">{index}</span>
          {stage.def.shortName && <span className="ljv-node-code">{stage.def.shortName}</span>}
          <span className="ljv-node-status">
            <StatusGlyph status={ghost ? model.statuses.get('PENDING') : status} size={14} />
            <span>{ghost ? 'Not yet' : unreachable ? 'Not reached' : status.label}</span>
          </span>
        </span>
        <span className="ljv-node-title">{stage.def.name}</span>
        <span className="ljv-node-meta">
          {sysLabel && (
            <span className="ljv-node-sys" title={sys?.name}>
              <SystemIconGlyph icon={sys?.icon} size={13} />
              {sysLabel}
            </span>
          )}
          {owner && (
            <span className="ljv-node-owner" title={owner.role ? `${owner.name} · ${owner.role}` : owner.name}>
              {owner.name}
            </span>
          )}
        </span>
        <span className="ljv-node-foot">
          {activities.length > 0 ? (
            <span className="ljv-node-acts" aria-hidden="true">
              <span className="ljv-segs">
                {activities.map((a) => (
                  <span key={a.key} className="ljv-seg" data-tone={a.ghost ? 'ghost' : a.status.tone} />
                ))}
              </span>
              <span className="ljv-node-acts-count">
                {done}/{activities.length}
              </span>
            </span>
          ) : (
            <span className="ljv-node-lane-hint">{stage.lane.def.role ?? stage.lane.name}</span>
          )}
          <span className="ljv-node-badges">
            {attempts > 1 && (
              <span className="ljv-chip ljv-chip--rework" title={`${attempts} execution attempts`}>
                <IconLoop size={11} />×{attempts}
              </span>
            )}
            {dur && (
              <span className={`ljv-node-dur${p.duration.kind === 'running' ? ' ljv-node-dur--running' : ''}`} title={dur.title}>
                {dur.text}
              </span>
            )}
          </span>
        </span>
      </button>
      {activities.length > 0 && (
        <button
          type="button"
          className="ljv-node-toggle"
          aria-expanded={box.expanded}
          aria-label={`${box.expanded ? 'Hide' : 'Show'} ${activities.length} activities of ${stage.def.name}`}
          data-tip={box.expanded ? 'Collapse activities' : 'Expand activities'}
          onClick={() => p.onToggle(stage.id)}
        >
          <IconChevronDown size={14} />
        </button>
      )}
      {box.expanded && (
        <ul className="ljv-acts" aria-label={`${stage.def.name} activities`}>
          {activities.map((a, i) => {
            const ab = p.activityBoxes.get(a.key);
            return (
              <li key={a.key} style={{ top: ab ? ab.y - box.y : 0, height: ab?.h, animationDelay: `${i * 28}ms` }}>
                <button
                  type="button"
                  className="ljv-act"
                  data-ljv-node={a.key}
                  data-tone={a.ghost ? 'ghost' : a.status.tone}
                  data-current={a.current || undefined}
                  data-selected={a.selected || undefined}
                  aria-pressed={a.selected}
                  aria-label={`Activity ${i + 1} of ${activities.length}: ${a.name}, ${a.ghost ? 'not reached yet' : a.status.label}${a.current ? ', current' : ''}${a.attempts > 1 ? `, ${a.attempts} attempts` : ''}`}
                  onClick={(e) => p.onSelectActivity(stage.id, a.id, e.currentTarget)}
                  onFocus={() => p.onFocusNode(a.key)}
                >
                  <StatusGlyph status={a.ghost ? model.statuses.get('PENDING') : a.status} size={13} />
                  <span className="ljv-act-name">{a.name}</span>
                  {a.attempts > 1 && <span className="ljv-act-attempt">×{a.attempts}</span>}
                  {a.duration && <span className="ljv-act-dur">{a.duration}</span>}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
});
