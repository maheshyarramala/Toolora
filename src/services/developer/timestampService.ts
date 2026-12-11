export type TimestampUnitMode = 'auto' | 'seconds' | 'milliseconds';

export interface TimestampConversionResult {
  ok: boolean;
  detectedUnit?: 'seconds' | 'milliseconds';
  unixSeconds?: number;
  unixMilliseconds?: number;
  iso8601?: string;
  utcString?: string;
  localString?: string;
  relativeDescription?: string;
  error?: string;
}

// JavaScript Date safe range: ±8,640,000,000,000,000 ms (approx ±271,821 years)
const MAX_SAFE_DATE_MS = 8_640_000_000_000_000;

export function describeRelativeTime(targetMs: number, referenceMs: number = Date.now()): string {
  const diffSeconds = Math.round((targetMs - referenceMs) / 1000);
  const abs = Math.abs(diffSeconds);
  const suffix = diffSeconds >= 0 ? 'from now' : 'ago';

  if (abs < 5) return 'Just now';
  if (abs < 60) return `${abs} second${abs === 1 ? '' : 's'} ${suffix}`;

  const minutes = Math.round(abs / 60);
  if (minutes < 60) return `${minutes} minute${minutes === 1 ? '' : 's'} ${suffix}`;

  const hours = Math.round(abs / 3600);
  if (hours < 48) return `${hours} hour${hours === 1 ? '' : 's'} ${suffix}`;

  const days = Math.round(abs / 86400);
  if (days < 365) return `${days} day${days === 1 ? '' : 's'} ${suffix}`;

  const years = (days / 365.25).toFixed(1);
  return `${years} years ${suffix}`;
}

/**
 * Converts a Unix timestamp (seconds or milliseconds) to UTC, local, and ISO 8601 dates.
 */
export function convertUnixTimestamp(
  rawInput: string,
  unitMode: TimestampUnitMode = 'auto',
  referenceMs: number = Date.now(),
): TimestampConversionResult {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return { ok: false, error: 'Enter a Unix timestamp in seconds or milliseconds.' };
  }

  if (!/^[+-]?\d+(?:\.\d+)?$/.test(trimmed)) {
    return {
      ok: false,
      error: 'Invalid timestamp format. Enter a numeric Unix timestamp (e.g. 1700000000 or 1700000000000).',
    };
  }

  const numeric = Number(trimmed);
  if (!Number.isFinite(numeric)) {
    return { ok: false, error: 'Timestamp is out of finite numeric range.' };
  }

  // Heuristic for auto-detection: >= 1e11 (~year 5138 in seconds, or 1973 in ms) is treated as milliseconds
  const resolvedUnit: 'seconds' | 'milliseconds' =
    unitMode === 'auto' ? (Math.abs(numeric) >= 1e11 ? 'milliseconds' : 'seconds') : unitMode;

  const ms = resolvedUnit === 'seconds' ? Math.round(numeric * 1000) : Math.round(numeric);
  if (Math.abs(ms) > MAX_SAFE_DATE_MS) {
    return {
      ok: false,
      error: 'Timestamp is outside the valid JavaScript Date range (±8.64e15 milliseconds).',
    };
  }

  const date = new Date(ms);
  if (Number.isNaN(date.getTime())) {
    return { ok: false, error: 'Unable to construct a valid date from this timestamp.' };
  }

  return {
    ok: true,
    detectedUnit: resolvedUnit,
    unixSeconds: Math.floor(ms / 1000),
    unixMilliseconds: ms,
    iso8601: date.toISOString(),
    utcString: date.toUTCString(),
    localString: date.toLocaleString(),
    relativeDescription: describeRelativeTime(ms, referenceMs),
  };
}

/**
 * Converts an ISO 8601 or date-time string to Unix seconds & milliseconds.
 */
export function convertDateStringToUnix(
  dateInput: string,
  referenceMs: number = Date.now(),
): TimestampConversionResult {
  const trimmed = dateInput.trim();
  if (!trimmed) {
    return { ok: false, error: 'Enter a date/time string (e.g. 2026-05-19T12:00:00Z).' };
  }

  const parsedMs = Date.parse(trimmed);
  if (Number.isNaN(parsedMs)) {
    return {
      ok: false,
      error: 'Unable to parse date. Use ISO 8601 format such as 2026-05-19T12:00:00Z or 2026-05-19 12:00.',
    };
  }

  const date = new Date(parsedMs);
  return {
    ok: true,
    detectedUnit: 'milliseconds',
    unixSeconds: Math.floor(parsedMs / 1000),
    unixMilliseconds: parsedMs,
    iso8601: date.toISOString(),
    utcString: date.toUTCString(),
    localString: date.toLocaleString(),
    relativeDescription: describeRelativeTime(parsedMs, referenceMs),
  };
}

export function getCurrentTimestampSnapshot(): {
  unixSeconds: number;
  unixMilliseconds: number;
  iso8601: string;
  utcString: string;
  localString: string;
} {
  const now = new Date();
  const ms = now.getTime();
  return {
    unixSeconds: Math.floor(ms / 1000),
    unixMilliseconds: ms,
    iso8601: now.toISOString(),
    utcString: now.toUTCString(),
    localString: now.toLocaleString(),
  };
}
