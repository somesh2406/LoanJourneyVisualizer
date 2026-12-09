import type { JourneyData } from '../contract/types';
import { BUILT_IN_STATUS_IDS } from '../status/status';

/** Machine-readable validation issue codes. */
export type ValidationCode =
  | 'type'
  | 'required'
  | 'format'
  | 'enum'
  | 'duplicate'
  | 'reference'
  | 'range'
  | 'version'
  | 'unknown-property'
  | 'order';

export interface ValidationIssue {
  /** JSON-pointer-like path, e.g. `/execution/events/3/stageId`. */
  path: string;
  code: ValidationCode;
  message: string;
}

export interface ValidationResult {
  valid: boolean;
  /** Blocking problems. When non-empty the components render their error state. */
  errors: ValidationIssue[];
  /** Non-blocking findings (unknown properties, newer minor schema version). */
  warnings: ValidationIssue[];
  /** The input, typed, when `valid` is true. */
  data?: JourneyData;
}

export const SUPPORTED_SCHEMA_MAJOR = 2;
export const CURRENT_SCHEMA_VERSION = '2.0' as const;

const ID_RE = /^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$/;
const STATUS_RE = /^[A-Z][A-Z0-9_]{0,63}$/;
/** ISO 8601 date-time with mandatory offset. */
const ISO_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,9})?)?(Z|[+-]\d{2}:\d{2})$/;
const CURRENCY_RE = /^[A-Z]{3}$/;
/** Safe colour syntaxes only: no url(), var(), expressions or keywords. */
const COLOR_RE = /^(#[0-9a-fA-F]{3}|#[0-9a-fA-F]{4}|#[0-9a-fA-F]{6}|#[0-9a-fA-F]{8}|(rgb|rgba|hsl|hsla|oklch|oklab)\(\s*[-0-9.%\s,/a-z]{1,60}\))$/;
const COLOR_FN_FORBIDDEN = /url|var|calc|expression|attr|env/i;

const SYSTEM_ICONS = ['mobile', 'web', 'engine', 'core', 'signature', 'bank', 'api', 'database', 'person', 'generic'];
const TONES = ['success', 'active', 'pending', 'rework', 'danger', 'neutral', 'info', 'warning'];
const TRANSITION_KINDS = ['sequential', 'conditional', 'rework'];
const EVENT_KINDS = ['started', 'progressed', 'completed', 'sent_back', 'resubmitted', 'rejected', 'skipped', 'note'];
const CYCLE_STATUSES = ['requested', 'resubmitted', 'resolved'];

type Obj = Record<string, unknown>;

function isObj(v: unknown): v is Obj {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

/** Collects issues while walking an untrusted payload. Never throws. */
class Checker {
  errors: ValidationIssue[] = [];
  warnings: ValidationIssue[] = [];

  err(path: string, code: ValidationCode, message: string): void {
    // Bound the report so a hostile payload cannot produce unbounded output.
    if (this.errors.length < 500) this.errors.push({ path, code, message });
  }

  warn(path: string, code: ValidationCode, message: string): void {
    if (this.warnings.length < 200) this.warnings.push({ path, code, message });
  }

  obj(v: unknown, path: string): v is Obj {
    if (!isObj(v)) {
      this.err(path, v === undefined ? 'required' : 'type', v === undefined ? 'Required object is missing' : 'Expected an object');
      return false;
    }
    return true;
  }

  arr(v: unknown, path: string, required = true): v is unknown[] {
    if (v === undefined && !required) return false;
    if (!Array.isArray(v)) {
      this.err(path, v === undefined ? 'required' : 'type', v === undefined ? 'Required array is missing' : 'Expected an array');
      return false;
    }
    return true;
  }

  str(o: Obj, key: string, path: string, required: boolean, opts: { nonEmpty?: boolean; max?: number } = {}): string | undefined {
    const v = o[key];
    const p = `${path}/${key}`;
    if (v === undefined) {
      if (required) this.err(p, 'required', `"${key}" is required`);
      return undefined;
    }
    if (typeof v !== 'string') {
      this.err(p, 'type', `"${key}" must be a string`);
      return undefined;
    }
    if ((opts.nonEmpty ?? required) && v.trim() === '') {
      this.err(p, 'required', `"${key}" must not be empty`);
      return undefined;
    }
    if (v.length > (opts.max ?? 4000)) {
      this.err(p, 'range', `"${key}" exceeds ${opts.max ?? 4000} characters`);
      return undefined;
    }
    return v;
  }

  id(o: Obj, key: string, path: string, required: boolean): string | undefined {
    const v = this.str(o, key, path, required, { max: 128 });
    if (v !== undefined && !ID_RE.test(v)) {
      this.err(`${path}/${key}`, 'format', `"${key}" must match ${ID_RE.source}`);
      return undefined;
    }
    return v;
  }

  date(o: Obj, key: string, path: string, required = false): string | undefined {
    const v = this.str(o, key, path, required, { max: 40 });
    if (v === undefined) return undefined;
    if (!ISO_RE.test(v) || Number.isNaN(Date.parse(v))) {
      this.err(`${path}/${key}`, 'format', `"${key}" must be an ISO 8601 date-time with an offset, e.g. 2026-11-24T14:15:00+05:30`);
      return undefined;
    }
    return v;
  }

  oneOf(o: Obj, key: string, path: string, allowed: string[], required: boolean): string | undefined {
    const v = this.str(o, key, path, required);
    if (v !== undefined && !allowed.includes(v)) {
      this.err(`${path}/${key}`, 'enum', `"${key}" must be one of: ${allowed.join(', ')}`);
      return undefined;
    }
    return v;
  }

  int(o: Obj, key: string, path: string, required: boolean, min: number): number | undefined {
    const v = o[key];
    const p = `${path}/${key}`;
    if (v === undefined) {
      if (required) this.err(p, 'required', `"${key}" is required`);
      return undefined;
    }
    if (typeof v !== 'number' || !Number.isInteger(v)) {
      this.err(p, 'type', `"${key}" must be an integer`);
      return undefined;
    }
    if (v < min) {
      this.err(p, 'range', `"${key}" must be >= ${min}`);
      return undefined;
    }
    return v;
  }

  num(o: Obj, key: string, path: string, required: boolean, min?: number, max?: number, exclusiveMin = false): number | undefined {
    const v = o[key];
    const p = `${path}/${key}`;
    if (v === undefined) {
      if (required) this.err(p, 'required', `"${key}" is required`);
      return undefined;
    }
    if (typeof v !== 'number' || !Number.isFinite(v)) {
      this.err(p, 'type', `"${key}" must be a finite number`);
      return undefined;
    }
    if (min !== undefined && (exclusiveMin ? v <= min : v < min)) {
      this.err(p, 'range', `"${key}" must be ${exclusiveMin ? '>' : '>='} ${min}`);
      return undefined;
    }
    if (max !== undefined && v > max) {
      this.err(p, 'range', `"${key}" must be <= ${max}`);
      return undefined;
    }
    return v;
  }

  bool(o: Obj, key: string, path: string): void {
    if (o[key] !== undefined && typeof o[key] !== 'boolean') this.err(`${path}/${key}`, 'type', `"${key}" must be a boolean`);
  }

  known(o: Obj, path: string, keys: readonly string[]): void {
    for (const k of Object.keys(o)) {
      if (!keys.includes(k)) this.warn(`${path}/${k}`, 'unknown-property', `Unknown property "${k}" is ignored`);
    }
  }

  actor(o: Obj, key: string, path: string): void {
    const v = o[key];
    if (v === undefined) return;
    const p = `${path}/${key}`;
    if (!this.obj(v, p)) return;
    this.known(v, p, ['name', 'role', 'automated']);
    this.str(v, 'name', p, true, { max: 200 });
    this.str(v, 'role', p, false, { max: 200 });
    this.bool(v, 'automated', p);
  }

  sla(o: Obj, path: string): void {
    const v = o.sla;
    if (v === undefined) return;
    const p = `${path}/sla`;
    if (!this.obj(v, p)) return;
    this.known(v, p, ['targetMinutes', 'warningMinutes']);
    const target = this.num(v, 'targetMinutes', p, true, 0, undefined, true);
    const warning = this.num(v, 'warningMinutes', p, false, 0, undefined, true);
    if (target !== undefined && warning !== undefined && warning > target) {
      this.err(`${p}/warningMinutes`, 'range', '"warningMinutes" must not exceed "targetMinutes"');
    }
  }
}

function checkUnique(c: Checker, ids: Array<string | undefined>, path: (i: number) => string, what: string): Set<string> {
  const seen = new Set<string>();
  ids.forEach((id, i) => {
    if (id === undefined) return;
    if (seen.has(id)) c.err(path(i), 'duplicate', `Duplicate ${what} id "${id}"`);
    seen.add(id);
  });
  return seen;
}

const STATE_KEYS = ['status', 'startedAt', 'completedAt', 'owner', 'systemId', 'waitingReason', 'notes', 'previousStepLabel', 'nextStepLabel', 'rejectionReason'];

/**
 * Validates an untrusted payload against the journey data contract (schema 2.x).
 *
 * Checks structure, formats (identifiers, ISO 8601 offsets, safe colours, currency codes),
 * uniqueness (ids, event sequence numbers) and referential integrity (lanes, systems,
 * stages, activities, statuses, rework cycles). It never throws.
 */
export function validateJourneyData(input: unknown): ValidationResult {
  const c = new Checker();
  try {
    run(c, input);
  } catch (error) {
    // Defensive: a bug in a rule must surface as an error, not crash the host.
    c.err('', 'type', `Validator failure: ${error instanceof Error ? error.message : String(error)}`);
  }
  const valid = c.errors.length === 0;
  return valid ? { valid, errors: c.errors, warnings: c.warnings, data: input as JourneyData } : { valid, errors: c.errors, warnings: c.warnings };
}

function run(c: Checker, input: unknown): void {
  if (!c.obj(input, '')) return;
  c.known(input, '', ['schemaVersion', 'definition', 'execution', 'context']);

  const version = input.schemaVersion;
  if (typeof version !== 'string') {
    c.err('/schemaVersion', version === undefined ? 'required' : 'type', '"schemaVersion" is required and must be a string such as "2.0"');
  } else {
    const m = /^(\d+)\.(\d+)$/.exec(version);
    if (!m || Number(m[1]) !== SUPPORTED_SCHEMA_MAJOR) {
      c.err('/schemaVersion', 'version', `Unsupported schemaVersion "${version}"; this SDK reads ${SUPPORTED_SCHEMA_MAJOR}.x`);
    } else if (Number(m[2]) > 0) {
      c.warn('/schemaVersion', 'version', `schemaVersion ${version} is newer than ${CURRENT_SCHEMA_VERSION}; unknown fields are ignored`);
    }
  }

  // ---------- definition ----------
  const laneIds = new Set<string>();
  const systemIds = new Set<string>();
  const stageIds = new Set<string>();
  const activityIds = new Map<string, Set<string>>();
  const statusIds = new Set<string>(BUILT_IN_STATUS_IDS);
  const def = input.definition;
  const D = '/definition';
  if (c.obj(def, D)) {
    c.known(def, D, ['id', 'name', 'version', 'description', 'lanes', 'systems', 'stages', 'transitions', 'statuses']);
    c.id(def, 'id', D, true);
    c.str(def, 'name', D, true, { max: 300 });
    c.str(def, 'version', D, true, { max: 64 });
    c.str(def, 'description', D, false);

    if (c.arr(def.statuses, `${D}/statuses`, false)) {
      (def.statuses as unknown[]).forEach((s, i) => {
        const p = `${D}/statuses/${i}`;
        if (!c.obj(s, p)) return;
        c.known(s, p, ['id', 'label', 'tone', 'description', 'terminal']);
        const id = c.str(s, 'id', p, true, { max: 64 });
        if (id !== undefined && !STATUS_RE.test(id)) c.err(`${p}/id`, 'format', `Status id must match ${STATUS_RE.source}`);
        else if (id !== undefined) statusIds.add(id);
        c.str(s, 'label', p, true, { max: 80 });
        c.oneOf(s, 'tone', p, TONES, true);
        c.str(s, 'description', p, false);
        c.bool(s, 'terminal', p);
      });
      const customIds = (def.statuses as unknown[]).map((s) => (isObj(s) && typeof s.id === 'string' ? s.id : undefined));
      checkUnique(c, customIds, (i) => `${D}/statuses/${i}/id`, 'status');
    }

    if (c.arr(def.lanes, `${D}/lanes`)) {
      const lanes = def.lanes as unknown[];
      if (lanes.length === 0) c.err(`${D}/lanes`, 'range', 'At least one lane is required');
      const ids = lanes.map((l, i) => {
        const p = `${D}/lanes/${i}`;
        if (!c.obj(l, p)) return undefined;
        c.known(l, p, ['id', 'name', 'shortLabel', 'role', 'description', 'accent']);
        const id = c.id(l, 'id', p, true);
        c.str(l, 'name', p, true, { max: 200 });
        c.str(l, 'shortLabel', p, false, { max: 24 });
        c.str(l, 'role', p, false, { max: 200 });
        c.str(l, 'description', p, false);
        const accent = c.str(l, 'accent', p, false, { max: 80 });
        if (accent !== undefined && (!COLOR_RE.test(accent.trim()) || COLOR_FN_FORBIDDEN.test(accent))) {
          c.err(`${p}/accent`, 'format', '"accent" must be a hex, rgb(), hsl(), oklch() or oklab() colour');
        }
        return id;
      });
      checkUnique(c, ids, (i) => `${D}/lanes/${i}/id`, 'lane').forEach((id) => laneIds.add(id));
    }

    if (c.arr(def.systems, `${D}/systems`, false)) {
      const ids = (def.systems as unknown[]).map((s, i) => {
        const p = `${D}/systems/${i}`;
        if (!c.obj(s, p)) return undefined;
        c.known(s, p, ['id', 'name', 'shortName', 'category', 'description', 'icon']);
        const id = c.id(s, 'id', p, true);
        c.str(s, 'name', p, true, { max: 200 });
        c.str(s, 'shortName', p, false, { max: 60 });
        c.str(s, 'category', p, false, { max: 200 });
        c.str(s, 'description', p, false);
        if (s.icon !== undefined && (typeof s.icon !== 'string' || !SYSTEM_ICONS.includes(s.icon))) {
          // Forward-compatible: unknown icons fall back to "generic".
          c.warn(`${p}/icon`, 'enum', `Unknown icon; "generic" is used. Known: ${SYSTEM_ICONS.join(', ')}`);
        }
        return id;
      });
      checkUnique(c, ids, (i) => `${D}/systems/${i}/id`, 'system').forEach((id) => systemIds.add(id));
    }

    if (c.arr(def.stages, `${D}/stages`)) {
      const stages = def.stages as unknown[];
      if (stages.length === 0) c.err(`${D}/stages`, 'range', 'At least one stage is required');
      const ids = stages.map((s, i) => {
        const p = `${D}/stages/${i}`;
        if (!c.obj(s, p)) return undefined;
        c.known(s, p, ['id', 'name', 'shortName', 'description', 'laneId', 'systemId', 'activities', 'reworkAllowed', 'sla']);
        const id = c.id(s, 'id', p, true);
        c.str(s, 'name', p, true, { max: 200 });
        c.str(s, 'shortName', p, false, { max: 40 });
        c.str(s, 'description', p, false);
        const laneId = c.id(s, 'laneId', p, true);
        if (laneId !== undefined && !laneIds.has(laneId)) c.err(`${p}/laneId`, 'reference', `Unknown lane "${laneId}"`);
        const systemId = c.id(s, 'systemId', p, false);
        if (systemId !== undefined && !systemIds.has(systemId)) c.err(`${p}/systemId`, 'reference', `Unknown system "${systemId}"`);
        c.bool(s, 'reworkAllowed', p);
        c.sla(s, p);
        const acts = new Set<string>();
        if (c.arr(s.activities, `${p}/activities`, false)) {
          const aIds = (s.activities as unknown[]).map((a, j) => {
            const ap = `${p}/activities/${j}`;
            if (!c.obj(a, ap)) return undefined;
            c.known(a, ap, ['id', 'name', 'shortName', 'description', 'laneId', 'systemId', 'sla']);
            const aid = c.id(a, 'id', ap, true);
            c.str(a, 'name', ap, true, { max: 200 });
            c.str(a, 'shortName', ap, false, { max: 40 });
            c.str(a, 'description', ap, false);
            const al = c.id(a, 'laneId', ap, false);
            if (al !== undefined && !laneIds.has(al)) c.err(`${ap}/laneId`, 'reference', `Unknown lane "${al}"`);
            const as = c.id(a, 'systemId', ap, false);
            if (as !== undefined && !systemIds.has(as)) c.err(`${ap}/systemId`, 'reference', `Unknown system "${as}"`);
            c.sla(a, ap);
            return aid;
          });
          checkUnique(c, aIds, (j) => `${p}/activities/${j}/id`, 'activity').forEach((a) => acts.add(a));
        }
        if (id !== undefined) activityIds.set(id, acts);
        return id;
      });
      checkUnique(c, ids, (i) => `${D}/stages/${i}/id`, 'stage').forEach((id) => stageIds.add(id));
    }

    if (c.arr(def.transitions, `${D}/transitions`, false)) {
      const tIds = (def.transitions as unknown[]).map((t, i) => {
        const p = `${D}/transitions/${i}`;
        if (!c.obj(t, p)) return undefined;
        c.known(t, p, ['id', 'from', 'to', 'kind', 'label']);
        const id = c.id(t, 'id', p, false);
        const from = c.id(t, 'from', p, true);
        const to = c.id(t, 'to', p, true);
        if (from !== undefined && !stageIds.has(from)) c.err(`${p}/from`, 'reference', `Unknown stage "${from}"`);
        if (to !== undefined && !stageIds.has(to)) c.err(`${p}/to`, 'reference', `Unknown stage "${to}"`);
        if (from !== undefined && from === to) c.err(`${p}/to`, 'reference', 'A transition cannot connect a stage to itself');
        c.oneOf(t, 'kind', p, TRANSITION_KINDS, false);
        c.str(t, 'label', p, false, { max: 80 });
        return id;
      });
      checkUnique(c, tIds, (i) => `${D}/transitions/${i}/id`, 'transition');
    }
  }

  const stageRef = (o: Obj, p: string, required: boolean): string | undefined => {
    const id = c.id(o, 'stageId', p, required);
    if (id !== undefined && stageIds.size > 0 && !stageIds.has(id)) {
      c.err(`${p}/stageId`, 'reference', `Unknown stage "${id}"`);
      return undefined;
    }
    return id;
  };
  const activityRef = (o: Obj, p: string, stageId: string | undefined, required: boolean): void => {
    const id = c.id(o, 'activityId', p, required);
    if (id === undefined || stageId === undefined) return;
    if (!activityIds.get(stageId)?.has(id)) c.err(`${p}/activityId`, 'reference', `Stage "${stageId}" has no activity "${id}"`);
  };
  const statusRef = (o: Obj, key: string, p: string, required: boolean): void => {
    const s = c.str(o, key, p, required, { max: 64 });
    if (s === undefined) return;
    if (!STATUS_RE.test(s)) c.err(`${p}/${key}`, 'format', `Status must match ${STATUS_RE.source}`);
    else if (!statusIds.has(s)) c.err(`${p}/${key}`, 'reference', `Unknown status "${s}"; declare it in definition.statuses`);
  };
  const systemRef = (o: Obj, p: string): void => {
    const s = c.id(o, 'systemId', p, false);
    if (s !== undefined && !systemIds.has(s)) c.err(`${p}/systemId`, 'reference', `Unknown system "${s}"`);
  };
  const timeOrder = (o: Obj, p: string, a: string, b: string): void => {
    const x = typeof o[a] === 'string' ? Date.parse(o[a] as string) : NaN;
    const y = typeof o[b] === 'string' ? Date.parse(o[b] as string) : NaN;
    if (!Number.isNaN(x) && !Number.isNaN(y) && y < x) c.err(`${p}/${b}`, 'order', `"${b}" is earlier than "${a}"`);
  };
  const runtime = (o: Obj, p: string): void => {
    statusRef(o, 'status', p, true);
    c.date(o, 'startedAt', p);
    c.date(o, 'completedAt', p);
    timeOrder(o, p, 'startedAt', 'completedAt');
    c.actor(o, 'owner', p);
    systemRef(o, p);
    for (const k of ['waitingReason', 'notes', 'previousStepLabel', 'nextStepLabel', 'rejectionReason']) c.str(o, k, p, false);
  };

  // ---------- execution ----------
  const ex = input.execution;
  const E = '/execution';
  if (c.obj(ex, E)) {
    c.known(ex, E, ['instanceId', 'status', 'startedAt', 'updatedAt', 'current', 'stageStates', 'activityStates', 'events', 'reworkCycles', 'rejection']);
    c.id(ex, 'instanceId', E, true);
    statusRef(ex, 'status', E, true);
    c.date(ex, 'startedAt', E);
    c.date(ex, 'updatedAt', E);

    if (ex.current !== undefined && c.obj(ex.current, `${E}/current`)) {
      const p = `${E}/current`;
      const cur = ex.current;
      c.known(cur, p, ['stageId', 'activityId', 'waitingReason', 'previousStepLabel', 'nextStepLabel']);
      const sid = stageRef(cur, p, true);
      activityRef(cur, p, sid, false);
      for (const k of ['waitingReason', 'previousStepLabel', 'nextStepLabel']) c.str(cur, k, p, false);
    }

    if (c.arr(ex.stageStates, `${E}/stageStates`, false)) {
      const keys = (ex.stageStates as unknown[]).map((s, i) => {
        const p = `${E}/stageStates/${i}`;
        if (!c.obj(s, p)) return undefined;
        c.known(s, p, ['stageId', ...STATE_KEYS]);
        const sid = stageRef(s, p, true);
        runtime(s, p);
        return sid;
      });
      checkUnique(c, keys, (i) => `${E}/stageStates/${i}/stageId`, 'stage state');
    }

    if (c.arr(ex.activityStates, `${E}/activityStates`, false)) {
      const keys = (ex.activityStates as unknown[]).map((s, i) => {
        const p = `${E}/activityStates/${i}`;
        if (!c.obj(s, p)) return undefined;
        c.known(s, p, ['stageId', 'activityId', ...STATE_KEYS]);
        const sid = stageRef(s, p, true);
        activityRef(s, p, sid, true);
        runtime(s, p);
        return sid !== undefined && typeof s.activityId === 'string' ? `${sid}/${s.activityId}` : undefined;
      });
      checkUnique(c, keys, (i) => `${E}/activityStates/${i}/activityId`, 'activity state');
    }

    const cycleIds = new Set<string>();
    if (c.arr(ex.reworkCycles, `${E}/reworkCycles`, false)) {
      const ids = (ex.reworkCycles as unknown[]).map((r, i) => {
        const p = `${E}/reworkCycles/${i}`;
        if (!c.obj(r, p)) return undefined;
        c.known(r, p, ['id', 'stageId', 'activityId', 'attempt', 'status', 'reason', 'requestedAt', 'requestedBy', 'returnTo', 'resubmittedAt', 'resubmittedBy', 'resubmissionNote', 'resolvedAt', 'resolution']);
        const id = c.id(r, 'id', p, true);
        const sid = stageRef(r, p, true);
        activityRef(r, p, sid, false);
        c.int(r, 'attempt', p, true, 1);
        c.oneOf(r, 'status', p, CYCLE_STATUSES, true);
        c.str(r, 'reason', p, true);
        c.date(r, 'requestedAt', p);
        c.date(r, 'resubmittedAt', p);
        c.date(r, 'resolvedAt', p);
        timeOrder(r, p, 'requestedAt', 'resubmittedAt');
        timeOrder(r, p, 'resubmittedAt', 'resolvedAt');
        c.actor(r, 'requestedBy', p);
        c.actor(r, 'resubmittedBy', p);
        c.str(r, 'resubmissionNote', p, false);
        c.str(r, 'resolution', p, false);
        if (r.returnTo !== undefined && c.obj(r.returnTo, `${p}/returnTo`)) {
          const rp = `${p}/returnTo`;
          const rt = r.returnTo;
          c.known(rt, rp, ['laneId', 'stageId']);
          const l = c.id(rt, 'laneId', rp, false);
          if (l !== undefined && !laneIds.has(l)) c.err(`${rp}/laneId`, 'reference', `Unknown lane "${l}"`);
          stageRef(rt, rp, false);
        }
        return id;
      });
      checkUnique(c, ids, (i) => `${E}/reworkCycles/${i}/id`, 'rework cycle').forEach((id) => cycleIds.add(id));
    }

    if (c.arr(ex.events, `${E}/events`)) {
      const events = ex.events as unknown[];
      const ids: Array<string | undefined> = [];
      const seqs: Array<string | undefined> = [];
      events.forEach((ev, i) => {
        const p = `${E}/events/${i}`;
        if (!c.obj(ev, p)) {
          ids.push(undefined);
          seqs.push(undefined);
          return;
        }
        c.known(ev, p, ['id', 'sequence', 'kind', 'stageId', 'activityId', 'status', 'timestamp', 'title', 'description', 'actor', 'systemId', 'attempt', 'reworkCycleId']);
        ids.push(c.id(ev, 'id', p, true));
        const seq = c.int(ev, 'sequence', p, true, 0);
        seqs.push(seq === undefined ? undefined : String(seq));
        c.oneOf(ev, 'kind', p, EVENT_KINDS, true);
        const sid = stageRef(ev, p, true);
        activityRef(ev, p, sid, false);
        statusRef(ev, 'status', p, true);
        c.date(ev, 'timestamp', p);
        c.str(ev, 'title', p, false, { max: 300 });
        c.str(ev, 'description', p, false);
        c.actor(ev, 'actor', p);
        systemRef(ev, p);
        c.int(ev, 'attempt', p, false, 1);
        const rc = c.id(ev, 'reworkCycleId', p, false);
        if (rc !== undefined && !cycleIds.has(rc)) c.err(`${p}/reworkCycleId`, 'reference', `Unknown rework cycle "${rc}"`);
      });
      checkUnique(c, ids, (i) => `${E}/events/${i}/id`, 'event');
      const seen = new Set<string>();
      seqs.forEach((s, i) => {
        if (s === undefined) return;
        if (seen.has(s)) c.err(`${E}/events/${i}/sequence`, 'duplicate', `Duplicate event sequence ${s}; ordering must be explicit`);
        seen.add(s);
      });
    }

    if (ex.rejection !== undefined && c.obj(ex.rejection, `${E}/rejection`)) {
      const p = `${E}/rejection`;
      const r = ex.rejection;
      c.known(r, p, ['stageId', 'activityId', 'reason', 'at', 'by']);
      const sid = stageRef(r, p, true);
      activityRef(r, p, sid, false);
      c.str(r, 'reason', p, true);
      c.date(r, 'at', p);
      c.actor(r, 'by', p);
    }
  }

  // ---------- context ----------
  const ctx = input.context;
  const C = '/context';
  if (ctx !== undefined && c.obj(ctx, C)) {
    c.known(ctx, C, ['reference', 'title', 'product', 'amount', 'unit', 'reportedProgress', 'attributes']);
    for (const k of ['reference', 'title', 'product', 'unit']) c.str(ctx, k, C, false, { max: 300 });
    c.num(ctx, 'reportedProgress', C, false, 0, 100);
    if (ctx.amount !== undefined && c.obj(ctx.amount, `${C}/amount`)) {
      const p = `${C}/amount`;
      c.known(ctx.amount, p, ['value', 'currency']);
      c.num(ctx.amount, 'value', p, true);
      const cur = c.str(ctx.amount, 'currency', p, true, { max: 3 });
      if (cur !== undefined && !CURRENCY_RE.test(cur)) c.err(`${p}/currency`, 'format', '"currency" must be an ISO 4217 code such as "INR"');
    }
    if (c.arr(ctx.attributes, `${C}/attributes`, false)) {
      (ctx.attributes as unknown[]).forEach((a, i) => {
        const p = `${C}/attributes/${i}`;
        if (!c.obj(a, p)) return;
        c.known(a, p, ['label', 'value']);
        c.str(a, 'label', p, true, { max: 120 });
        c.str(a, 'value', p, true, { max: 500 });
      });
    }
  }
}

/** Throws a `JourneyValidationError` when the payload is invalid; returns the typed data otherwise. */
export function assertJourneyData(input: unknown): JourneyData {
  const result = validateJourneyData(input);
  if (!result.valid || !result.data) throw new JourneyValidationError(result.errors);
  return result.data;
}

export class JourneyValidationError extends Error {
  readonly issues: ValidationIssue[];

  constructor(issues: ValidationIssue[]) {
    super(`Invalid journey data: ${issues.length} issue(s). First: ${issues[0]?.path || '/'} ${issues[0]?.message ?? ''}`);
    this.name = 'JourneyValidationError';
    this.issues = issues;
  }
}
