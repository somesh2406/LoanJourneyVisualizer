import { forwardRef, memo, useId, useMemo, type CSSProperties } from 'react';
import type { JourneyLayout, PathGeometry, PathTone } from '../../core/layout/layout';
import type { JourneyModel } from '../../core/model/model';
import { activityDuration, stageDurationMetric } from '../../core/metrics/metrics';
import { formatDuration, formatTime, type FormatOptions } from '../../utils/format';
import { IconLoop } from '../shared/Icons';
import type { SceneDisplay } from './display';
import { StageNode, type ActivityView } from './StageNode';

export interface SceneProps {
  model: JourneyModel;
  layout: JourneyLayout;
  display: SceneDisplay;
  selectedKey: string | undefined;
  now: number;
  format: FormatOptions;
  reducedMotion: boolean;
  onSelectStage: (stageId: string, el: HTMLElement) => void;
  onSelectActivity: (stageId: string, activityId: string, el: HTMLElement) => void;
  onSelectRework: (stageId: string, el: HTMLElement) => void;
  onToggle: (stageId: string) => void;
  onFocusNode: (key: string) => void;
}

const MARKER_TONES: PathTone[] = ['traversed', 'active', 'pending', 'deviation', 'rework', 'rework-pending', 'rejected', 'cancelled', 'skipped'];

/** Tone of a path at the current display (live or a replay step). */
function displayTone(p: PathGeometry, d: SceneDisplay): PathTone | 'future' {
  if (!d.replay) return p.tone;
  if (p.cycleId) return d.cycleVisible(p.cycleId) ? p.tone : 'future';
  if (p.tone === 'rejected') return 'future';
  if (p.key && d.traversed(p.key)) return p.key === d.enteredVia ? 'active' : p.tone === 'deviation' ? 'deviation' : 'traversed';
  return 'future';
}

export const Scene = memo(
  forwardRef<HTMLDivElement, SceneProps>(function Scene(p, ref) {
  const { model, layout, display } = p;
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const marker = (tone: string) => `ljv-m-${uid}-${tone}`;

  const paths = useMemo(
    () => layout.paths.map((path) => ({ path, tone: displayTone(path, display) })),
    [layout.paths, display],
  );

  return (
    <div ref={ref} className="ljv-world" style={{ width: layout.width, height: layout.height }}>
      {/* Lane bands */}
      {layout.lanes.map((lane) => {
        const def = model.lanes[lane.index]!;
        const active = model.current?.stageId ? model.stageById.get(model.current.stageId)?.lane.id === lane.id && !display.replay : false;
        return (
          <div
            key={lane.id}
            className="ljv-lane-band"
            data-odd={lane.index % 2 === 1 || undefined}
            data-active={active || undefined}
            style={{ top: lane.y, height: lane.h, width: layout.width, ...(def.def.accent ? ({ '--lane-accent': def.def.accent } as CSSProperties) : {}) }}
          />
        );
      })}

      {/* Connectors */}
      <svg className="ljv-links" width={layout.width} height={layout.height} viewBox={`0 0 ${layout.width} ${layout.height}`} aria-hidden="true" focusable="false">
        <defs>
          {MARKER_TONES.map((t) => (
            <marker key={t} id={marker(t)} viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse" markerUnits="userSpaceOnUse">
              <path d="M1 1.2L9 5 1 8.8z" className={`ljv-arrow ljv-arrow--${t}`} />
            </marker>
          ))}
        </defs>
        {paths.map(({ path, tone }) => {
          const showMarker = tone !== 'future' && tone !== 'skipped' && tone !== 'cancelled';
          return (
            <g key={path.id} className={`ljv-link ljv-link--${tone}`} data-key={path.key}>
              <path d={path.d} className="ljv-link-path" style={{ d: `path("${path.d}")` } as CSSProperties} markerEnd={showMarker ? `url(#${marker(tone)})` : undefined} />
              {tone === 'active' && !p.reducedMotion && (
                <>
                  <path d={path.d} className="ljv-link-flow" />
                  <circle r="3.6" className="ljv-link-pulse" style={{ offsetPath: `path("${path.d}")` } as CSSProperties} />
                </>
              )}
              {display.replay && path.key && path.key === display.enteredVia && !p.reducedMotion && (
                <path key={`draw-${display.currentKey}`} d={path.d} className="ljv-link-draw" pathLength={1} />
              )}
            </g>
          );
        })}
      </svg>

      {/* Connector labels */}
      {paths.map(({ path, tone }) =>
        path.label && tone !== 'future' ? (
          <span key={`l-${path.id}`} className={`ljv-link-label ljv-link-label--${tone}`} style={{ left: path.labelX, top: path.labelY }}>
            {path.label}
          </span>
        ) : null,
      )}

      {/* Stages */}
      {model.stages.map((stage) => {
        const box = layout.stages.get(stage.id)!;
        const ghost = display.ghost(stage.id);
        const acts: ActivityView[] = stage.activities.map((a) => {
          const d = display.replay ? undefined : activityDuration(model, a.key, p.now);
          return {
            key: a.key,
            id: a.id,
            name: a.def.name,
            status: display.activityStatus(a.key),
            ghost: display.activityGhost(a.key) && display.replay,
            current: display.currentKey === a.key,
            selected: p.selectedKey === a.key,
            attempts: a.attempts,
            ...(d && d.kind !== 'unknown' ? { duration: formatDuration(d.ms)! } : {}),
          };
        });
        const isCurrent = display.currentKey === stage.id || display.currentKey?.startsWith(`${stage.id}/`) === true;
        return (
          <StageNode
            key={stage.id}
            model={model}
            stage={stage}
            box={box}
            activityBoxes={layout.activities}
            status={display.stageStatus(stage.id)}
            ghost={ghost}
            current={isCurrent}
            terminalHere={!display.replay && model.finished && model.overall.tone !== 'success' && isCurrent}
            selected={p.selectedKey === stage.id || p.selectedKey === `${stage.id}#rework`}
            activities={acts}
            duration={stageDurationMetric(model, stage.id, p.now)}
            replay={display.replay}
            total={model.stages.length}
            onSelectStage={p.onSelectStage}
            onSelectActivity={p.onSelectActivity}
            onToggle={p.onToggle}
            onFocusNode={p.onFocusNode}
          />
        );
      })}

      {/* Rework excursions */}
      {layout.excursions.map((ex) => {
        const visible = ex.cycles.filter((c) => display.cycleVisible(c.id));
        if (visible.length === 0) return null;
        const lane = model.laneById.get(ex.laneId)!;
        const open = visible.some((c) => c.status === 'requested') && !model.finished;
        return (
          <button
            type="button"
            key={ex.id}
            className="ljv-excursion"
            data-open={open || undefined}
            data-ljv-node={`${ex.stageId}#rework`}
            style={{ '--x': `${ex.x}px`, '--y': `${ex.y}px`, width: ex.w, minHeight: ex.h } as CSSProperties}
            aria-label={`Rework: ${visible.length} clarification ${visible.length === 1 ? 'cycle' : 'cycles'} from ${model.stageById.get(ex.stageId)?.def.name}, returned to ${lane.name}. ${open ? 'Awaiting resubmission.' : ''}`}
            onClick={(e) => p.onSelectRework(ex.stageId, e.currentTarget)}
            onFocus={() => p.onFocusNode(`${ex.stageId}#rework`)}
          >
            <span className="ljv-excursion-head">
              <IconLoop size={13} />
              <span>Clarification loop</span>
              <span className="ljv-excursion-lane">{lane.def.role ?? lane.name}</span>
            </span>
            {visible.map((c) => (
              <span key={c.id} className="ljv-excursion-row" data-status={c.status}>
                <span className="ljv-excursion-attempt">#{c.attempt}</span>
                <span className="ljv-excursion-text">
                  <span className="ljv-excursion-line">
                    Sent back {formatTime(c.requestedAt, p.format) ?? ''}
                    {c.resubmittedAt ? ` → resubmitted ${formatTime(c.resubmittedAt, p.format)}` : ''}
                  </span>
                  <span className="ljv-excursion-state">{c.status === 'requested' ? (model.finished ? 'Not resubmitted' : 'Awaiting resubmission') : c.status === 'resubmitted' ? 'Resubmitted' : 'Resolved'}</span>
                </span>
              </span>
            ))}
          </button>
        );
      })}

      {/* Terminal markers */}
      {!display.replay &&
        layout.terminals.map((t) => (
          <div key={t.stageId} className="ljv-terminal" style={{ left: t.x, top: t.y, width: t.w, height: t.h }} aria-hidden="true">
            <svg viewBox="0 0 34 34" width={t.w} height={t.h}>
              <path d="M11 1.5h12l9.5 9.5v12L23 32.5H11L1.5 23V11z" className="ljv-terminal-shape" />
              <path d="M12 12l10 10M22 12L12 22" className="ljv-terminal-x" />
            </svg>
            <span className="ljv-terminal-label">
              Terminated
              {model.rejection?.at ? <em>{formatTime(model.rejection.at, p.format)}</em> : null}
            </span>
          </div>
        ))}
    </div>
  );
}),
);
