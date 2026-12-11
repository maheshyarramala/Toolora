import React, { useMemo, useState } from 'react';
import { CalendarDays, Check, Copy } from 'lucide-react';
import { ToolWorkspace } from '../../components/engine/ToolWorkspace';
import {
  formatCalendarDate,
  getLocalTodayCalendarDate,
} from '../../services/calculators/dateCalculators';
import {
  addBusinessDays,
  addCalendarOffset,
} from '../../services/productivity/productivityService';
import type { ToolWorkspaceProps } from '../../types/tool';

type DateCalcMode = 'calendar' | 'business';

export const DateCalculatorTool: React.FC<ToolWorkspaceProps> = ({ tool }) => {
  const defaultToday = useMemo(() => formatCalendarDate(getLocalTodayCalendarDate()), []);

  const [mode, setMode] = useState<DateCalcMode>('calendar');
  const [startIso, setStartIso] = useState(defaultToday);
  const [direction, setDirection] = useState<'add' | 'subtract'>('add');

  const [years, setYears] = useState(0);
  const [months, setMonths] = useState(1);
  const [weeks, setWeeks] = useState(0);
  const [days, setDays] = useState(15);

  const [businessDays, setBusinessDays] = useState(10);
  const [holidaysText, setHolidaysText] = useState('');
  const [copied, setCopied] = useState(false);

  const holidayIsos = useMemo(
    () =>
      holidaysText
        .split(/[\n,]+/)
        .map((s) => s.trim())
        .filter(Boolean),
    [holidaysText],
  );

  const calendarResult = useMemo(
    () => addCalendarOffset(startIso, { direction, years, months, weeks, days }),
    [startIso, direction, years, months, weeks, days],
  );

  const businessResult = useMemo(
    () => addBusinessDays(startIso, businessDays, direction, holidayIsos),
    [startIso, businessDays, direction, holidayIsos],
  );

  const activeResult = mode === 'calendar' ? calendarResult : businessResult;

  const handleCopy = async () => {
    if (!activeResult.valid || !activeResult.isoDate) return;
    try {
      await navigator.clipboard.writeText(activeResult.isoDate);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard unavailable
    }
  };

  const handleReset = () => {
    setMode('calendar');
    setStartIso(defaultToday);
    setDirection('add');
    setYears(0);
    setMonths(1);
    setWeeks(0);
    setDays(15);
    setBusinessDays(10);
    setHolidaysText('');
  };

  return (
    <ToolWorkspace tool={tool} onReset={handleReset}>
      <div className="space-y-6">
        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Date calculation mode">
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'calendar'}
            onClick={() => setMode('calendar')}
            className={`rounded-lg px-4 py-2 text-xs font-semibold border transition-colors ${
              mode === 'calendar'
                ? 'bg-blue-600 text-white border-blue-600'
                : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
            }`}
          >
            Add / Subtract Calendar Units
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'business'}
            onClick={() => setMode('business')}
            className={`rounded-lg px-4 py-2 text-xs font-semibold border transition-colors ${
              mode === 'business'
                ? 'bg-blue-600 text-white border-blue-600'
                : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
            }`}
          >
            Add / Subtract Business Days
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="date-calc-start"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
                >
                  Start Date
                </label>
                <input
                  id="date-calc-start"
                  type="date"
                  value={startIso}
                  onChange={(e) => setStartIso(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm font-mono text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Operation
                </span>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setDirection('add')}
                    className={`rounded-lg py-2 text-xs font-semibold border transition-colors ${
                      direction === 'add'
                        ? 'bg-blue-600 text-white border-blue-600'
                        : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    + Add
                  </button>
                  <button
                    type="button"
                    onClick={() => setDirection('subtract')}
                    className={`rounded-lg py-2 text-xs font-semibold border transition-colors ${
                      direction === 'subtract'
                        ? 'bg-blue-600 text-white border-blue-600'
                        : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    − Subtract
                  </button>
                </div>
              </div>
            </div>

            {mode === 'calendar' ? (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-slate-200 dark:border-slate-800">
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-slate-600 dark:text-slate-300">Years</span>
                  <input
                    type="number"
                    min={0}
                    max={500}
                    value={years}
                    onChange={(e) => setYears(Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm font-mono text-slate-900 dark:text-white"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-slate-600 dark:text-slate-300">Months</span>
                  <input
                    type="number"
                    min={0}
                    max={6000}
                    value={months}
                    onChange={(e) => setMonths(Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm font-mono text-slate-900 dark:text-white"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-slate-600 dark:text-slate-300">Weeks</span>
                  <input
                    type="number"
                    min={0}
                    max={10000}
                    value={weeks}
                    onChange={(e) => setWeeks(Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm font-mono text-slate-900 dark:text-white"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-slate-600 dark:text-slate-300">Days</span>
                  <input
                    type="number"
                    min={0}
                    max={50000}
                    value={days}
                    onChange={(e) => setDays(Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm font-mono text-slate-900 dark:text-white"
                  />
                </label>
              </div>
            ) : (
              <div className="space-y-4 pt-2 border-t border-slate-200 dark:border-slate-800">
                <div>
                  <label
                    htmlFor="business-days-count"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
                  >
                    Number of Business Days (Mon–Fri)
                  </label>
                  <input
                    id="business-days-count"
                    type="number"
                    min={0}
                    max={10000}
                    value={businessDays}
                    onChange={(e) => setBusinessDays(Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm font-mono text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label
                    htmlFor="business-holidays"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
                  >
                    Optional Holidays to Skip (YYYY-MM-DD, comma or newline separated)
                  </label>
                  <textarea
                    id="business-holidays"
                    rows={2}
                    value={holidaysText}
                    onChange={(e) => setHolidaysText(e.target.value)}
                    placeholder="2026-12-25, 2027-01-01"
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs font-mono text-slate-900 dark:text-white"
                  />
                </div>
              </div>
            )}
          </div>

          <div className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <CalendarDays className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                Resulting Date
              </div>
              {activeResult.valid && (
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline"
                >
                  {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  {copied ? 'Copied ISO' : 'Copy ISO'}
                </button>
              )}
            </div>

            {activeResult.valid ? (
              <div className="space-y-3">
                <div className="rounded-xl border border-blue-200 dark:border-blue-900/60 bg-blue-50/70 dark:bg-blue-950/30 p-4">
                  <div className="text-lg font-bold text-slate-900 dark:text-white">
                    {activeResult.readableDate}
                  </div>
                  <div className="mt-1 font-mono text-sm font-semibold text-blue-700 dark:text-blue-300">
                    {activeResult.isoDate}
                  </div>
                </div>

                <dl className="grid grid-cols-2 gap-2.5 text-xs">
                  <div className="rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-2.5">
                    <dt className="text-slate-500 dark:text-slate-400">Day of Week</dt>
                    <dd className="mt-0.5 font-semibold text-slate-900 dark:text-white">
                      {activeResult.weekday}
                    </dd>
                  </div>
                  <div className="rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-2.5">
                    <dt className="text-slate-500 dark:text-slate-400">Calendar Delta</dt>
                    <dd className="mt-0.5 font-mono font-semibold text-slate-900 dark:text-white">
                      {(activeResult.totalDayDelta ?? 0) >= 0 ? '+' : ''}
                      {activeResult.totalDayDelta} days
                    </dd>
                  </div>
                  <div className="rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-2.5">
                    <dt className="text-slate-500 dark:text-slate-400">Target Year</dt>
                    <dd className="mt-0.5 font-semibold text-slate-900 dark:text-white">
                      {activeResult.isLeapYear ? 'Leap Year (366d)' : 'Common Year (365d)'}
                    </dd>
                  </div>
                  {mode === 'business' && (
                    <div className="rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-2.5">
                      <dt className="text-slate-500 dark:text-slate-400">Skipped Days</dt>
                      <dd className="mt-0.5 font-semibold text-slate-900 dark:text-white">
                        {businessResult.skippedWeekends ?? 0} wknd · {businessResult.skippedHolidays ?? 0} hol
                      </dd>
                    </div>
                  )}
                </dl>
              </div>
            ) : (
              <p className="text-xs text-amber-700 dark:text-amber-300">{activeResult.error}</p>
            )}
          </div>
        </div>
      </div>
    </ToolWorkspace>
  );
};

export default DateCalculatorTool;
