import { memo, useState } from 'react';
import type { JourneyModel } from '../../core/model/model';
import { IconLegend, IconClose } from '../shared/Icons';
import { StatusGlyph } from '../shared/StatusGlyph';

const LINKS: Array<[string, string]> = [
  ['traversed', 'Completed path'],
  ['active', 'Active handoff'],
  ['pending', 'Expected path'],
  ['skipped', 'Branch not taken'],
  ['rework', 'Send-back / resubmission'],
  ['deviation', 'Unplanned transition'],
  ['rejected', 'Termination'],
];

export const Legend = memo(function Legend({ model }: { model: JourneyModel }) {
  const [open, setOpen] = useState(false);
  const used = new Set<string>([...model.stages.map((s) => s.status.id), ...model.events.map((e) => e.status), 'COMPLETED', 'IN_PROGRESS', 'PENDING', 'SENT_BACK', 'REJECTED']);
  const statuses = model.statuses.all().filter((s) => used.has(s.id));
  return (
    <div className="ljv-legend" data-open={open || undefined} data-ljv-nopan="" data-ljv-nowheel="">
      <button type="button" className="ljv-legend-toggle" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        {open ? <IconClose size={14} /> : <IconLegend size={14} />}
        <span>Legend</span>
      </button>
      {open && (
        <div className="ljv-legend-panel" role="region" aria-label="Legend">
          <div className="ljv-legend-section">
            <h3>Status</h3>
            <ul>
              {statuses.map((s) => (
                <li key={s.id}>
                  <StatusGlyph status={s} size={14} />
                  <span>{s.label}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="ljv-legend-section">
            <h3>Connectors</h3>
            <ul>
              {LINKS.map(([tone, label]) => (
                <li key={tone}>
                  <svg width="28" height="10" aria-hidden="true" className={`ljv-link ljv-link--${tone}`}>
                    <path d="M1 5h26" className="ljv-link-path" />
                  </svg>
                  <span>{label}</span>
                </li>
              ))}
            </ul>
          </div>
          <p className="ljv-legend-hint">Drag or scroll to pan · Ctrl/⌘ + scroll or pinch to zoom · Focus the canvas to use arrow keys, + / − and 0 to fit · Tab moves between stages.</p>
        </div>
      )}
    </div>
  );
});
