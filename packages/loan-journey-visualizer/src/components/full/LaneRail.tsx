import { forwardRef, memo, type CSSProperties } from 'react';
import type { LaneBox } from '../../core/layout/layout';
import type { JourneyModel } from '../../core/model/model';
import { IconChevronLeft, IconChevronRight } from '../shared/Icons';

export interface LaneRailProps {
  model: JourneyModel;
  lanes: LaneBox[];
  collapsed: boolean;
  activeLaneId: string | undefined;
  onToggle: () => void;
  onLane: (laneIndex: number) => void;
}

/** Sticky lane headers. Vertical position follows the camera through CSS custom properties. */
export const LaneRail = memo(
  forwardRef<HTMLDivElement, LaneRailProps>(function LaneRail({ model, lanes, collapsed, activeLaneId, onToggle, onLane }, ref) {
  return (
    <div ref={ref} className="ljv-rail" data-collapsed={collapsed || undefined} data-ljv-nopan="">
      <div className="ljv-rail-head">
        {!collapsed && <span className="ljv-rail-title">Swimlanes</span>}
        <button type="button" className="ljv-icon-btn ljv-icon-btn--sm" onClick={onToggle} aria-label={collapsed ? 'Expand lane headers' : 'Collapse lane headers'} aria-expanded={!collapsed} data-tip={collapsed ? 'Expand lanes' : 'Collapse lanes'}>
          {collapsed ? <IconChevronRight size={14} /> : <IconChevronLeft size={14} />}
        </button>
      </div>
      <div className="ljv-rail-track">
        {lanes.map((box) => {
          const lane = model.lanes[box.index]!;
          const stages = model.stages.filter((s) => s.lane.id === lane.id);
          const done = stages.filter((s) => s.status.tone === 'success').length;
          const active = lane.id === activeLaneId;
          return (
            <button
              type="button"
              key={lane.id}
              className="ljv-rail-lane"
              data-active={active || undefined}
              style={{ '--lane-y': box.y, '--lane-h': box.h, ...(lane.def.accent ? { '--lane-accent': lane.def.accent } : {}) } as CSSProperties}
              onClick={() => onLane(box.index)}
              aria-label={`${lane.name}${lane.def.role ? `, ${lane.def.role}` : ''}: ${done} of ${stages.length} stages completed${active ? ', active lane' : ''}. Bring into view.`}
              title={lane.def.description}
            >
              <span className="ljv-rail-accent" aria-hidden="true" />
              <span className="ljv-rail-body">
                <span className="ljv-rail-badge" aria-hidden="true">{lane.shortLabel}</span>
                {!collapsed && (
                  <span className="ljv-rail-text">
                    <span className="ljv-rail-name">{lane.name}</span>
                    {lane.def.role && <span className="ljv-rail-role">{lane.def.role}</span>}
                    <span className="ljv-rail-stats">
                      <span className="ljv-rail-pips" aria-hidden="true">
                        {stages.map((s) => (
                          <span key={s.id} className="ljv-rail-pip" data-tone={s.status.tone} data-current={s.isCurrent || undefined} />
                        ))}
                      </span>
                      <span className="ljv-rail-count">
                        {done}/{stages.length}
                      </span>
                      {active && <span className="ljv-rail-active">Active</span>}
                    </span>
                  </span>
                )}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}),
);
