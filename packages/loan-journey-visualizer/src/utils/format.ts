/** Formatting options shared by all components. */
export interface FormatOptions {
  /** BCP 47 locale; defaults to the browser locale. */
  locale?: string;
  /** IANA time zone used to display timestamps; defaults to the browser time zone. */
  timeZone?: string;
}

const cache = new Map<string, Intl.DateTimeFormat>();

function dtf(opts: FormatOptions, o: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
  const key = JSON.stringify([opts.locale, opts.timeZone, o]);
  let f = cache.get(key);
  if (!f) {
    try {
      f = new Intl.DateTimeFormat(opts.locale, { ...o, ...(opts.timeZone ? { timeZone: opts.timeZone } : {}) });
    } catch {
      // Invalid locale or time zone from the host: fall back to defaults rather than crash.
      f = new Intl.DateTimeFormat(undefined, o);
    }
    if (cache.size > 64) cache.clear();
    cache.set(key, f);
  }
  return f;
}

export function parseTime(iso: string | undefined): number | undefined {
  if (!iso) return undefined;
  const t = Date.parse(iso);
  return Number.isNaN(t) ? undefined : t;
}

export function formatTime(iso: string | undefined, opts: FormatOptions = {}): string | undefined {
  const t = parseTime(iso);
  return t === undefined ? undefined : dtf(opts, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(t);
}

export function formatDate(iso: string | undefined, opts: FormatOptions = {}): string | undefined {
  const t = parseTime(iso);
  return t === undefined ? undefined : dtf(opts, { day: 'numeric', month: 'short', year: 'numeric' }).format(t);
}

export function formatDateTime(iso: string | undefined, opts: FormatOptions = {}): string | undefined {
  const t = parseTime(iso);
  return t === undefined
    ? undefined
    : dtf(opts, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(t);
}

/** Day key used to group events (in the display time zone). */
export function dayKey(iso: string | undefined, opts: FormatOptions = {}): string | undefined {
  const t = parseTime(iso);
  return t === undefined ? undefined : dtf(opts, { year: 'numeric', month: '2-digit', day: '2-digit' }).format(t);
}

/** Compact duration: "45s", "12m", "2h 05m", "3d 4h". */
export function formatDuration(ms: number | undefined): string | undefined {
  if (ms === undefined || !Number.isFinite(ms) || ms < 0) return undefined;
  const s = Math.round(ms / 1000);
  if (s < 60) return `${s}s`;
  const m = Math.round(s / 60);
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ${String(m % 60).padStart(2, '0')}m`;
  const d = Math.floor(h / 24);
  return `${d}d ${h % 24}h`;
}

export function formatMoney(value: number, currency: string, opts: FormatOptions = {}): string {
  try {
    return new Intl.NumberFormat(opts.locale, { style: 'currency', currency, maximumFractionDigits: 0 }).format(value);
  } catch {
    return `${currency} ${value.toLocaleString()}`;
  }
}
