import { CalendarClock, Check, Clock, Copy } from 'lucide-react';
import { useEffect, useState } from 'react';
import { DevErrorBanner } from '../../components/developer/DevCodePanel';
import { ToolWorkspace } from '../../components/engine/ToolWorkspace';
import { useToast } from '../../hooks/useToast';
import {
  convertDateStringToUnix,
  convertUnixTimestamp,
  getCurrentTimestampSnapshot,
  type TimestampConversionResult,
  type TimestampUnitMode,
} from '../../services/developer/timestampService';
import type { ToolDefinition } from '../../types/tool';

export default function TimestampConverterTool({ tool }: { tool: ToolDefinition }) {
  const [nowSnapshot, setNowSnapshot] = useState(() => getCurrentTimestampSnapshot());
  const [unixInput, setUnixInput] = useState(() => String(Math.floor(Date.now() / 1000)));
  const [unitMode, setUnitMode] = useState<TimestampUnitMode>('auto');
  const [unixResult, setUnixResult] = useState<TimestampConversionResult>(() =>
    convertUnixTimestamp(String(Math.floor(Date.now() / 1000)), 'auto'),
  );

  const [dateInput, setDateInput] = useState(() => new Date().toISOString());
  const [dateResult, setDateResult] = useState<TimestampConversionResult>(() =>
    convertDateStringToUnix(new Date().toISOString()),
  );

  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const { showToast } = useToast();

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNowSnapshot(getCurrentTimestampSnapshot());
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const handleCopy = async (value: string, key: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      showToast({ title: 'Copied', description: `${label} copied to clipboard.`, variant: 'success' });
      window.setTimeout(() => setCopiedKey(null), 1500);
    } catch {
      showToast({
        title: 'Clipboard unavailable',
        description: 'Copy the timestamp value manually.',
        variant: 'error',
      });
    }
  };

  const runUnixConversion = (value: string = unixInput, mode: TimestampUnitMode = unitMode) => {
    setUnixResult(convertUnixTimestamp(value, mode));
  };

  const runDateConversion = (value: string = dateInput) => {
    setDateResult(convertDateStringToUnix(value));
  };

  return (
    <ToolWorkspace
      tool={tool}
      workspaceOverride={
        <div className="space-y-6">
          {/* Live Current Unix Timestamp */}
          <div className="rounded-xl border border-indigo-200 bg-indigo-50/70 p-5 dark:border-indigo-900/60 dark:bg-indigo-950/30">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-indigo-700 dark:text-indigo-300">
                  <Clock className="h-4 w-4" aria-hidden="true" />
                  Current Unix Epoch Time (Live)
                </div>
                <div className="mt-2 flex flex-wrap items-baseline gap-x-5 gap-y-1 font-mono tabular-nums">
                  <span className="text-2xl font-extrabold text-slate-950 dark:text-white">
                    {nowSnapshot.unixSeconds}
                  </span>
                  <span className="text-xs text-slate-600 dark:text-slate-300">
                    seconds · {nowSnapshot.unixMilliseconds} ms
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                  UTC: {nowSnapshot.iso8601}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    handleCopy(String(nowSnapshot.unixSeconds), 'now-sec', 'Current Unix seconds')
                  }
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-indigo-200 bg-white px-3 text-xs font-semibold text-indigo-700 hover:bg-indigo-50 dark:border-indigo-800 dark:bg-slate-900 dark:text-indigo-300"
                >
                  {copiedKey === 'now-sec' ? (
                    <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  Copy Seconds
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const current = String(nowSnapshot.unixSeconds);
                    setUnixInput(current);
                    runUnixConversion(current, 'seconds');
                  }}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-indigo-700 px-3 text-xs font-semibold text-white hover:bg-indigo-800 dark:bg-indigo-600"
                >
                  Use Current
                </button>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {/* Unix -> Human Date */}
            <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900/70">
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
                <h2 className="font-display text-base font-bold text-slate-950 dark:text-white">
                  Unix Timestamp to Date
                </h2>
              </div>

              <div className="flex flex-wrap gap-2">
                <div className="min-w-[180px] flex-1">
                  <label
                    htmlFor="unix-timestamp-input"
                    className="block text-xs font-semibold text-slate-600 dark:text-slate-300"
                  >
                    Unix Timestamp
                  </label>
                  <input
                    id="unix-timestamp-input"
                    type="text"
                    value={unixInput}
                    onChange={(e) => setUnixInput(e.target.value)}
                    placeholder="e.g. 1700000000 or 1700000000000"
                    className="mt-1 min-h-[40px] w-full rounded-lg border border-slate-200 bg-slate-50 px-3 font-mono text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label
                    htmlFor="unix-unit-select"
                    className="block text-xs font-semibold text-slate-600 dark:text-slate-300"
                  >
                    Unit
                  </label>
                  <select
                    id="unix-unit-select"
                    value={unitMode}
                    onChange={(e) => setUnitMode(e.target.value as TimestampUnitMode)}
                    className="mt-1 min-h-[40px] rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  >
                    <option value="auto">Auto-detect</option>
                    <option value="seconds">Seconds</option>
                    <option value="milliseconds">Milliseconds</option>
                  </select>
                </div>
              </div>

              <button
                type="button"
                onClick={() => runUnixConversion()}
                className="inline-flex min-h-[38px] items-center rounded-lg bg-indigo-700 px-4 text-xs font-semibold text-white hover:bg-indigo-800 dark:bg-indigo-600"
              >
                Convert Timestamp
              </button>

              {!unixResult.ok && (
                <DevErrorBanner
                  title="Invalid Timestamp"
                  message={unixResult.error ?? 'Unable to convert timestamp.'}
                />
              )}

              {unixResult.ok && (
                <dl className="space-y-2.5 rounded-lg border border-slate-200 bg-slate-50 p-4 text-xs dark:border-slate-800 dark:bg-slate-950/60">
                  <div className="flex items-center justify-between gap-2">
                    <dt className="font-semibold text-slate-500">Detected Unit</dt>
                    <dd className="font-mono font-semibold text-indigo-700 dark:text-indigo-300">
                      {unixResult.detectedUnit}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <dt className="font-semibold text-slate-500">ISO 8601 (UTC)</dt>
                    <dd className="flex items-center gap-2 font-mono text-slate-900 dark:text-slate-100">
                      <span>{unixResult.iso8601}</span>
                      <button
                        type="button"
                        onClick={() =>
                          handleCopy(unixResult.iso8601 ?? '', 'unix-iso', 'ISO 8601 date')
                        }
                        aria-label="Copy ISO 8601 date"
                        className="text-slate-400 hover:text-indigo-600"
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </button>
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <dt className="font-semibold text-slate-500">UTC String</dt>
                    <dd className="font-mono text-slate-900 dark:text-slate-100">
                      {unixResult.utcString}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <dt className="font-semibold text-slate-500">Local Time</dt>
                    <dd className="font-mono text-slate-900 dark:text-slate-100">
                      {unixResult.localString}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <dt className="font-semibold text-slate-500">Relative</dt>
                    <dd className="text-slate-700 dark:text-slate-300">
                      {unixResult.relativeDescription}
                    </dd>
                  </div>
                </dl>
              )}
            </section>

            {/* Human Date -> Unix */}
            <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900/70">
              <div className="flex items-center gap-2">
                <CalendarClock
                  className="h-4 w-4 text-indigo-600 dark:text-indigo-400"
                  aria-hidden="true"
                />
                <h2 className="font-display text-base font-bold text-slate-950 dark:text-white">
                  Date / ISO 8601 to Unix Timestamp
                </h2>
              </div>

              <div>
                <label
                  htmlFor="human-date-input"
                  className="block text-xs font-semibold text-slate-600 dark:text-slate-300"
                >
                  Date &amp; Time (ISO 8601 or RFC 2822)
                </label>
                <input
                  id="human-date-input"
                  type="text"
                  value={dateInput}
                  onChange={(e) => setDateInput(e.target.value)}
                  placeholder="2026-05-19T12:00:00Z"
                  className="mt-1 min-h-[40px] w-full rounded-lg border border-slate-200 bg-slate-50 px-3 font-mono text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>

              <button
                type="button"
                onClick={() => runDateConversion()}
                className="inline-flex min-h-[38px] items-center rounded-lg bg-indigo-700 px-4 text-xs font-semibold text-white hover:bg-indigo-800 dark:bg-indigo-600"
              >
                Convert Date
              </button>

              {!dateResult.ok && (
                <DevErrorBanner
                  title="Invalid Date Format"
                  message={dateResult.error ?? 'Unable to parse date.'}
                />
              )}

              {dateResult.ok && (
                <dl className="space-y-2.5 rounded-lg border border-slate-200 bg-slate-50 p-4 text-xs dark:border-slate-800 dark:bg-slate-950/60">
                  <div className="flex items-center justify-between gap-2">
                    <dt className="font-semibold text-slate-500">Unix Seconds</dt>
                    <dd className="flex items-center gap-2 font-mono font-bold text-slate-950 dark:text-white">
                      <span>{dateResult.unixSeconds}</span>
                      <button
                        type="button"
                        onClick={() =>
                          handleCopy(String(dateResult.unixSeconds), 'date-sec', 'Unix seconds')
                        }
                        aria-label="Copy Unix seconds"
                        className="text-slate-400 hover:text-indigo-600"
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </button>
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <dt className="font-semibold text-slate-500">Unix Milliseconds</dt>
                    <dd className="flex items-center gap-2 font-mono text-slate-900 dark:text-slate-100">
                      <span>{dateResult.unixMilliseconds}</span>
                      <button
                        type="button"
                        onClick={() =>
                          handleCopy(
                            String(dateResult.unixMilliseconds),
                            'date-ms',
                            'Unix milliseconds',
                          )
                        }
                        aria-label="Copy Unix milliseconds"
                        className="text-slate-400 hover:text-indigo-600"
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </button>
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <dt className="font-semibold text-slate-500">ISO 8601 (UTC)</dt>
                    <dd className="font-mono text-slate-900 dark:text-slate-100">
                      {dateResult.iso8601}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <dt className="font-semibold text-slate-500">Local Time</dt>
                    <dd className="font-mono text-slate-900 dark:text-slate-100">
                      {dateResult.localString}
                    </dd>
                  </div>
                </dl>
              )}
            </section>
          </div>
        </div>
      }
    />
  );
}
