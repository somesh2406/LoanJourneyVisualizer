import { memo } from 'react';
import type { JourneyModel } from '../../core/model/model';
import type { JourneyMetrics } from '../../core/metrics/metrics';
import { formatDateTime, formatMoney, type FormatOptions } from '../../utils/format';
import { ProgressRing } from '../shared/ProgressRing';
import { StatusBadge } from '../shared/StatusGlyph';

export const JourneyHeader = memo(function JourneyHeader({ model, metrics, format, compact }: { model: JourneyModel; metrics: JourneyMetrics; format: FormatOptions; compact: boolean }) {
  const ctx = model.data.context;
  const def = model.data.definition;
  const ex = model.data.execution;
  const title = ctx?.title ?? def.name;
  const chips = [ctx?.product, ctx?.amount ? formatMoney(ctx.amount.value, ctx.amount.currency, format) : undefined, ctx?.unit].filter(Boolean) as string[];
  const counts = metrics.statusCounts;
  const segs = model.statuses
    .all()
    .filter((s) => (counts[s.id] ?? 0) > 0)
    .map((s) => ({ value: counts[s.id] ?? 0, tone: s.tone }));
  const updated = formatDateTime(ex.updatedAt, format);

  return (
    <header className="ljv-header" data-compact={compact || undefined}>
      <div className="ljv-header-main">
        <div className="ljv-overline">
          <span>{def.name}</span>
          <span className="ljv-mono">v{def.version}</span>
        </div>
        <div className="ljv-header-title">
          <h2>{title}</h2>
          <span className="ljv-ref ljv-mono">{ctx?.reference ?? ex.instanceId}</span>
        </div>
        {(chips.length > 0 || updated) && (
          <div className="ljv-header-chips">
            {chips.map((c) => (
              <span key={c} className="ljv-header-chip">
                {c}
              </span>
            ))}
            {updated && <span className="ljv-header-updated">Updated {updated}</span>}
          </div>
        )}
      </div>
      <div className="ljv-header-stats">
        <StatusBadge status={model.overall} />
        <div className="ljv-header-progress">
          <ProgressRing segments={segs} total={metrics.totalStages} size={compact ? 40 : 48} stroke={5} label={`${metrics.completedStages}`} />
          <div className="ljv-header-progress-text">
            <span className="ljv-stat-value">
              {metrics.completedStages}
              <span>/{metrics.totalStages}</span>
            </span>
            <span className="ljv-stat-label">stages completed</span>
          </div>
        </div>
        {!compact && (
          <div className="ljv-header-stat">
            <span className="ljv-stat-value">{metrics.totalEvents}</span>
            <span className="ljv-stat-label">events</span>
          </div>
        )}
        {!compact && metrics.rework.totalCycles > 0 && (
          <div className="ljv-header-stat ljv-header-stat--rework">
            <span className="ljv-stat-value">{metrics.rework.totalCycles}</span>
            <span className="ljv-stat-label">rework {metrics.rework.totalCycles === 1 ? 'cycle' : 'cycles'}</span>
          </div>
        )}
        {!compact && metrics.reportedProgress !== undefined && (
          <div className="ljv-header-stat" title="Progress reported by the host system">
            <span className="ljv-stat-value">{metrics.reportedProgress}%</span>
            <span className="ljv-stat-label">reported progress</span>
          </div>
        )}
      </div>
    </header>
  );
});
