import React, { useEffect, useRef, useState } from 'react';
import { Bell, BellOff, CheckCircle2, Pause, Play, RotateCcw, Volume2 } from 'lucide-react';
import { ToolWorkspace } from '../../components/engine/ToolWorkspace';
import {
  formatCountdownMs,
  playWebAudioChime,
} from '../../services/productivity/productivityService';
import type { ToolWorkspaceProps } from '../../types/tool';

const PRESETS = [
  { label: '1 min', seconds: 60 },
  { label: '5 min', seconds: 300 },
  { label: '10 min', seconds: 600 },
  { label: '15 min', seconds: 900 },
  { label: '25 min (Pomodoro)', seconds: 1500 },
  { label: '45 min', seconds: 2700 },
];

export const CountdownTimerTool: React.FC<ToolWorkspaceProps> = ({ tool }) => {
  const [hours, setHours] = useState(0);
  const [minutes, setMinutes] = useState(5);
  const [seconds, setSeconds] = useState(0);

  const [totalDurationMs, setTotalDurationMs] = useState(5 * 60 * 1000);
  const [remainingMs, setRemainingMs] = useState(5 * 60 * 1000);
  const [running, setRunning] = useState(false);
  const [completed, setCompleted] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);

  const endPerfRef = useRef(0);
  const intervalRef = useRef<number | null>(null);

  const applyDurationSeconds = (totalSec: number) => {
    const safeSec = Math.max(0, Math.min(359999, Math.floor(totalSec)));
    const h = Math.floor(safeSec / 3600);
    const m = Math.floor((safeSec % 3600) / 60);
    const s = safeSec % 60;
    setRunning(false);
    setCompleted(false);
    setHours(h);
    setMinutes(m);
    setSeconds(s);
    setTotalDurationMs(safeSec * 1000);
    setRemainingMs(safeSec * 1000);
  };

  const updateField = (nextH: number, nextM: number, nextS: number) => {
    const h = Math.max(0, Math.min(99, Math.floor(nextH || 0)));
    const m = Math.max(0, Math.min(59, Math.floor(nextM || 0)));
    const s = Math.max(0, Math.min(59, Math.floor(nextS || 0)));
    setHours(h);
    setMinutes(m);
    setSeconds(s);
    const ms = (h * 3600 + m * 60 + s) * 1000;
    setTotalDurationMs(ms);
    setRemainingMs(ms);
    setCompleted(false);
    setRunning(false);
  };

  useEffect(() => {
    if (!running) return;
    intervalRef.current = window.setInterval(() => {
      const left = endPerfRef.current - performance.now();
      if (left <= 0) {
        if (intervalRef.current !== null) {
          window.clearInterval(intervalRef.current);
          intervalRef.current = null;
        }
        setRemainingMs(0);
        setRunning(false);
        setCompleted(true);
        if (soundEnabled) {
          playWebAudioChime();
        }
      } else {
        setRemainingMs(left);
      }
    }, 100);

    return () => {
      if (intervalRef.current !== null) {
        window.clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };
  }, [running, soundEnabled]);

  const handleStartPause = () => {
    if (running) {
      const left = Math.max(0, endPerfRef.current - performance.now());
      setRemainingMs(left);
      setRunning(false);
      return;
    }

    const startFrom = remainingMs > 0 ? remainingMs : totalDurationMs;
    if (startFrom <= 0) return;
    setCompleted(false);
    setRemainingMs(startFrom);
    endPerfRef.current = performance.now() + startFrom;
    setRunning(true);
  };

  const handleReset = () => {
    setRunning(false);
    setCompleted(false);
    const ms = (hours * 3600 + minutes * 60 + seconds) * 1000;
    setTotalDurationMs(ms);
    setRemainingMs(ms);
  };

  const progressPct =
    totalDurationMs > 0 ? Math.min(100, Math.max(0, (remainingMs / totalDurationMs) * 100)) : 0;

  return (
    <ToolWorkspace tool={tool} onReset={handleReset}>
      <div className="space-y-6">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-10 text-center space-y-6">
          <div className="text-5xl sm:text-6xl font-mono font-bold tracking-tight text-slate-900 dark:text-white tabular-nums">
            {formatCountdownMs(remainingMs)}
          </div>

          {/* Progress Bar */}
          <div className="max-w-md mx-auto h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div
              className={`h-full transition-[width] duration-150 motion-reduce:transition-none ${
                completed ? 'bg-emerald-500' : 'bg-blue-600'
              }`}
              style={{ width: `${progressPct}%` }}
            />
          </div>

          {completed && (
            <div
              role="status"
              aria-live="polite"
              className="inline-flex items-center gap-2 rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/30 px-4 py-2 text-sm font-semibold text-emerald-800 dark:text-emerald-300"
            >
              <CheckCircle2 className="w-4 h-4" />
              Time is up! Countdown completed.
            </div>
          )}

          {/* Controls */}
          <div className="flex flex-wrap justify-center gap-3">
            <button
              type="button"
              disabled={totalDurationMs === 0}
              onClick={handleStartPause}
              className={`inline-flex items-center gap-2 rounded-xl px-6 py-3 text-sm font-semibold text-white disabled:opacity-40 transition-colors ${
                running ? 'bg-amber-600 hover:bg-amber-700' : 'bg-blue-600 hover:bg-blue-700'
              }`}
            >
              {running ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              {running ? 'Pause' : remainingMs < totalDurationMs && remainingMs > 0 ? 'Resume' : 'Start Timer'}
            </button>

            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 px-5 py-3 text-sm font-semibold transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
              Reset
            </button>

            <button
              type="button"
              onClick={() => setSoundEnabled((prev) => !prev)}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 px-4 py-3 text-xs font-semibold transition-colors"
            >
              {soundEnabled ? <Bell className="w-4 h-4 text-blue-600" /> : <BellOff className="w-4 h-4 text-slate-400" />}
              {soundEnabled ? 'Chime On' : 'Chime Muted'}
            </button>

            <button
              type="button"
              onClick={() => playWebAudioChime()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 px-3.5 py-3 text-xs font-medium transition-colors"
            >
              <Volume2 className="w-3.5 h-3.5" />
              Test Chime
            </button>
          </div>
        </div>

        {/* Duration Setup & Quick Presets */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Custom Duration
            </h3>
            <div className="grid grid-cols-3 gap-3">
              <label className="block space-y-1">
                <span className="text-xs font-medium text-slate-600 dark:text-slate-300">Hours</span>
                <input
                  type="number"
                  min={0}
                  max={99}
                  disabled={running}
                  value={hours}
                  onChange={(e) => updateField(Number(e.target.value), minutes, seconds)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm font-mono font-semibold text-slate-900 dark:text-white disabled:opacity-50"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-medium text-slate-600 dark:text-slate-300">Minutes</span>
                <input
                  type="number"
                  min={0}
                  max={59}
                  disabled={running}
                  value={minutes}
                  onChange={(e) => updateField(hours, Number(e.target.value), seconds)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm font-mono font-semibold text-slate-900 dark:text-white disabled:opacity-50"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-medium text-slate-600 dark:text-slate-300">Seconds</span>
                <input
                  type="number"
                  min={0}
                  max={59}
                  disabled={running}
                  value={seconds}
                  onChange={(e) => updateField(hours, minutes, Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm font-mono font-semibold text-slate-900 dark:text-white disabled:opacity-50"
                />
              </label>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Quick Presets
            </h3>
            <div className="flex flex-wrap gap-2">
              {PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => applyDurationSeconds(preset.seconds)}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-blue-50 dark:hover:bg-blue-950/40 hover:border-blue-300 dark:hover:border-blue-800 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 transition-colors"
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </ToolWorkspace>
  );
};

export default CountdownTimerTool;
