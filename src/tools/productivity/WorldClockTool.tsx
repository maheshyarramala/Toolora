import React, { useEffect, useMemo, useState } from 'react';
import { Clock, Moon, Plus, Sun, Trash2 } from 'lucide-react';
import { ToolWorkspace } from '../../components/engine/ToolWorkspace';
import {
  formatWorldClockCity,
  WORLD_CLOCK_CITIES,
} from '../../services/productivity/productivityService';
import type { ToolWorkspaceProps } from '../../types/tool';

const DEFAULT_CITY_IDS = ['nyc', 'lon', 'del', 'tok', 'syd'];

export const WorldClockTool: React.FC<ToolWorkspaceProps> = ({ tool }) => {
  const [selectedIds, setSelectedIds] = useState<string[]>(DEFAULT_CITY_IDS);
  const [cityToAdd, setCityToAdd] = useState('par');
  const [use24Hour, setUse24Hour] = useState(false);
  const [offsetMinutes, setOffsetMinutes] = useState(0);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  const displayDate = useMemo(
    () => new Date(nowMs + offsetMinutes * 60_000),
    [nowMs, offsetMinutes],
  );

  const selectedCities = useMemo(
    () =>
      selectedIds
        .map((id) => WORLD_CLOCK_CITIES.find((c) => c.id === id))
        .filter((c): c is (typeof WORLD_CLOCK_CITIES)[number] => Boolean(c)),
    [selectedIds],
  );

  const availableToAdd = useMemo(
    () => WORLD_CLOCK_CITIES.filter((c) => !selectedIds.includes(c.id)),
    [selectedIds],
  );

  const handleAddCity = () => {
    const target = availableToAdd.find((c) => c.id === cityToAdd) ?? availableToAdd[0];
    if (!target) return;
    setSelectedIds((prev) => [...prev, target.id]);
    const remaining = availableToAdd.filter((c) => c.id !== target.id);
    if (remaining[0]) setCityToAdd(remaining[0].id);
  };

  const handleRemoveCity = (id: string) => {
    setSelectedIds((prev) => prev.filter((item) => item !== id));
  };

  const handleReset = () => {
    setSelectedIds(DEFAULT_CITY_IDS);
    setUse24Hour(false);
    setOffsetMinutes(0);
  };

  const offsetHours = offsetMinutes / 60;

  return (
    <ToolWorkspace tool={tool} onReset={handleReset}>
      <div className="space-y-6">
        {/* Controls Bar */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Choose a city to add"
                value={
                  availableToAdd.some((c) => c.id === cityToAdd)
                    ? cityToAdd
                    : (availableToAdd[0]?.id ?? '')
                }
                disabled={availableToAdd.length === 0}
                onChange={(e) => setCityToAdd(e.target.value)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-1.5 text-xs font-medium text-slate-900 dark:text-white disabled:opacity-40"
              >
                {availableToAdd.length === 0 ? (
                  <option value="">All curated cities added</option>
                ) : (
                  availableToAdd.map((city) => (
                    <option key={city.id} value={city.id}>
                      {city.city}, {city.country} ({city.timeZone})
                    </option>
                  ))
                )}
              </select>
              <button
                type="button"
                disabled={availableToAdd.length === 0}
                onClick={handleAddCity}
                className="inline-flex items-center gap-1 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-40 text-white text-xs font-semibold px-3 py-1.5 transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                Add City
              </button>
            </div>

            <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 overflow-hidden">
              <button
                type="button"
                onClick={() => setUse24Hour(false)}
                className={`px-3 py-1.5 text-xs font-semibold transition-colors ${
                  !use24Hour
                    ? 'bg-blue-600 text-white'
                    : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                }`}
              >
                12-Hour
              </button>
              <button
                type="button"
                onClick={() => setUse24Hour(true)}
                className={`px-3 py-1.5 text-xs font-semibold transition-colors ${
                  use24Hour
                    ? 'bg-blue-600 text-white'
                    : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                }`}
              >
                24-Hour
              </button>
            </div>
          </div>

          {/* Meeting Time Offset Scrubber */}
          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                Meeting Planner Time Shift:{' '}
                <strong className="font-mono text-blue-700 dark:text-blue-300">
                  {offsetMinutes === 0
                    ? 'Live Current Time'
                    : `${offsetHours > 0 ? '+' : ''}${offsetHours}h from now`}
                </strong>
              </span>
              {offsetMinutes !== 0 && (
                <button
                  type="button"
                  onClick={() => setOffsetMinutes(0)}
                  className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline"
                >
                  Snap Back to Live Time
                </button>
              )}
            </div>
            <input
              type="range"
              aria-label="Shift meeting preview time in 30-minute increments"
              min={-720}
              max={720}
              step={30}
              value={offsetMinutes}
              onChange={(e) => setOffsetMinutes(Number(e.target.value))}
              className="w-full accent-blue-600"
            />
          </div>
        </div>

        {/* City Clock Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {selectedCities.map((city) => {
            const info = formatWorldClockCity(displayDate, city.timeZone, use24Hour);
            return (
              <div
                key={city.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col justify-between gap-4"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-base font-bold text-slate-900 dark:text-white">
                      {city.city}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {city.country} · <span className="font-mono">{info.offsetLabel}</span>
                    </p>
                  </div>
                  <button
                    type="button"
                    aria-label={`Remove ${city.city}`}
                    onClick={() => handleRemoveCity(city.id)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div>
                  <div className="text-2xl sm:text-3xl font-mono font-bold tracking-tight text-slate-900 dark:text-white tabular-nums">
                    {info.timeText}
                  </div>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    {info.dateText}
                  </p>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800 text-[11px]">
                  <span className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-300">
                    {info.isDaytime ? (
                      <Sun className="w-3.5 h-3.5 text-amber-500" />
                    ) : (
                      <Moon className="w-3.5 h-3.5 text-indigo-400" />
                    )}
                    {info.isDaytime ? 'Daytime' : 'Night'}
                  </span>
                  <span
                    className={`font-semibold px-2 py-0.5 rounded-md ${
                      info.isBusinessHours
                        ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
                        : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                    }`}
                  >
                    {info.isBusinessHours ? 'Working Hours (9–5)' : 'Off Hours'}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </ToolWorkspace>
  );
};

export default WorldClockTool;
