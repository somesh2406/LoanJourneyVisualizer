import type { ValidationIssue } from '../../core/validation/validate';
import { IconAlert } from './Icons';

/** Shown when the payload is invalid. Lists paths and messages only, never payload values. */
export function ErrorState({ issues, compact = false }: { issues: ValidationIssue[]; compact?: boolean }) {
  const shown = issues.slice(0, compact ? 3 : 8);
  return (
    <div className="ljv-error" role="alert">
      <div className="ljv-error-head">
        <IconAlert size={18} />
        <strong>Journey data could not be displayed</strong>
      </div>
      <p className="ljv-error-sub">
        {issues.length} validation {issues.length === 1 ? 'issue' : 'issues'} found. The host application should correct the payload.
      </p>
      <ul className="ljv-error-list">
        {shown.map((i, n) => (
          <li key={n}>
            <code>{i.path || '/'}</code> {i.message}
          </li>
        ))}
      </ul>
      {issues.length > shown.length && <p className="ljv-error-more">…and {issues.length - shown.length} more</p>}
    </div>
  );
}
