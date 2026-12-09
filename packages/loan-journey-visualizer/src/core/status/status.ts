import type { BuiltInStatus, StatusDefinition, StatusId, StatusTone } from '../contract/types';

/** Resolved status metadata used by every renderer. */
export interface ResolvedStatus {
  id: StatusId;
  label: string;
  tone: StatusTone;
  description: string;
  /** Finished: no more work expected on the item. */
  terminal: boolean;
  /** Glyph shape; differs per built-in status so status is never conveyed by colour alone. */
  glyph: StatusGlyph;
}

export type StatusGlyph = 'check' | 'progress' | 'pending' | 'rework' | 'stop' | 'skip' | 'alert' | 'dot';

export const BUILT_IN_STATUSES: Readonly<Record<BuiltInStatus, ResolvedStatus>> = {
  COMPLETED: {
    id: 'COMPLETED',
    label: 'Completed',
    tone: 'success',
    description: 'Finished successfully',
    terminal: true,
    glyph: 'check',
  },
  IN_PROGRESS: {
    id: 'IN_PROGRESS',
    label: 'In progress',
    tone: 'active',
    description: 'Currently being worked on',
    terminal: false,
    glyph: 'progress',
  },
  PENDING: {
    id: 'PENDING',
    label: 'Pending',
    tone: 'pending',
    description: 'Not started yet',
    terminal: false,
    glyph: 'pending',
  },
  SENT_BACK: {
    id: 'SENT_BACK',
    label: 'Sent back',
    tone: 'rework',
    description: 'Returned for clarification or correction',
    terminal: false,
    glyph: 'rework',
  },
  REJECTED: {
    id: 'REJECTED',
    label: 'Rejected',
    tone: 'danger',
    description: 'Terminated; the journey did not continue',
    terminal: true,
    glyph: 'stop',
  },
  SKIPPED: {
    id: 'SKIPPED',
    label: 'Skipped',
    tone: 'neutral',
    description: 'Deliberately not executed',
    terminal: true,
    glyph: 'skip',
  },
};

const TONE_GLYPH: Record<StatusTone, StatusGlyph> = {
  success: 'check',
  active: 'progress',
  pending: 'pending',
  rework: 'rework',
  danger: 'stop',
  neutral: 'skip',
  info: 'dot',
  warning: 'alert',
};

export const BUILT_IN_STATUS_IDS = Object.keys(BUILT_IN_STATUSES) as BuiltInStatus[];

export function isBuiltInStatus(id: string): id is BuiltInStatus {
  return Object.prototype.hasOwnProperty.call(BUILT_IN_STATUSES, id);
}

/** Status registry for one definition: built-ins plus `definition.statuses`. */
export class StatusRegistry {
  private readonly map = new Map<string, ResolvedStatus>();

  constructor(custom: readonly StatusDefinition[] = []) {
    for (const s of BUILT_IN_STATUS_IDS) this.map.set(s, BUILT_IN_STATUSES[s]);
    for (const def of custom) {
      const base = isBuiltInStatus(def.id) ? BUILT_IN_STATUSES[def.id] : undefined;
      this.map.set(def.id, {
        id: def.id,
        label: def.label,
        tone: def.tone,
        description: def.description ?? base?.description ?? def.label,
        terminal: def.terminal ?? base?.terminal ?? false,
        glyph: base && base.tone === def.tone ? base.glyph : TONE_GLYPH[def.tone],
      });
    }
  }

  has(id: string): boolean {
    return this.map.has(id);
  }

  /** Unknown ids resolve to a neutral "info" status so rendering never fails. */
  get(id: string): ResolvedStatus {
    return (
      this.map.get(id) ?? {
        id,
        label: humanize(id),
        tone: 'info',
        description: humanize(id),
        terminal: false,
        glyph: 'dot',
      }
    );
  }

  all(): ResolvedStatus[] {
    return [...this.map.values()];
  }
}

export function humanize(id: string): string {
  const s = id.replace(/[_-]+/g, ' ').toLowerCase().trim();
  return s.charAt(0).toUpperCase() + s.slice(1);
}
