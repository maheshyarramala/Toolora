import { useMemo, useState } from 'react';
import { ToolWorkspace } from '../../components/engine/ToolWorkspace';
import { TextActionToolbar } from '../../components/text/TextToolShared';
import {
  analyzeCharacters,
  CHARACTER_LIMIT_PRESETS,
} from '../../services/text/textProcessingService';
import type { ToolDefinition } from '../../types/tool';

const SAMPLE_CHAR_TEXT =
  'Launching Toolora v0.7 locally in the browser 🚀 — Unicode-safe counting for emoji 👨‍👩‍👧‍👦 and café accents!';

export default function CharacterCounterTool({ tool }: { tool: ToolDefinition }) {
  const [text, setText] = useState(SAMPLE_CHAR_TEXT);
  const [limitInput, setLimitInput] = useState('280');

  const parsedLimit = limitInput.trim() === '' ? null : Number(limitInput);
  const stats = useMemo(() => analyzeCharacters(text, parsedLimit), [text, parsedLimit]);

  return (
    <ToolWorkspace tool={tool} hideResetButton>
      <div className="space-y-4">
        <TextActionToolbar
          onLoadExample={() => setText(SAMPLE_CHAR_TEXT)}
          onUploadText={setText}
          onClear={() => setText('')}
          onCopy={() => text}
          copyDisabled={!text}
          onDownload={() => text}
          downloadDisabled={!text}
          downloadFileName="character-counter-text.txt"
        />

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900/70">
          <div className="flex items-center gap-2">
            <label htmlFor="char-limit-input" className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Custom Limit:
            </label>
            <input
              id="char-limit-input"
              type="number"
              min="1"
              step="1"
              value={limitInput}
              onChange={(e) => setLimitInput(e.target.value)}
              placeholder="None"
              className="min-h-[34px] w-24 rounded-lg border border-slate-200 bg-white px-2.5 text-right font-mono text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {CHARACTER_LIMIT_PRESETS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => setLimitInput(String(preset.limit))}
                className={`min-h-[30px] rounded-lg border px-2.5 text-[11px] font-semibold transition ${
                  Number(limitInput) === preset.limit
                    ? 'border-indigo-500 bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-200'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          <div className="rounded-xl border border-indigo-200 bg-indigo-50/70 p-3.5 dark:border-indigo-900/60 dark:bg-indigo-950/30">
            <p className="text-[11px] font-semibold text-indigo-700 dark:text-indigo-300">Characters (Graphemes)</p>
            <p data-testid="cc-graphemes" className="mt-1 font-mono text-2xl font-extrabold text-indigo-950 dark:text-white">
              {stats.graphemesWithSpaces.toLocaleString()}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900/70">
            <p className="text-[11px] font-semibold text-slate-500">Without Spaces</p>
            <p data-testid="cc-no-spaces" className="mt-1 font-mono text-xl font-bold text-slate-900 dark:text-white">
              {stats.graphemesWithoutSpaces.toLocaleString()}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900/70">
            <p className="text-[11px] font-semibold text-slate-500">UTF-8 Bytes</p>
            <p data-testid="cc-utf8-bytes" className="mt-1 font-mono text-xl font-bold text-slate-900 dark:text-white">
              {stats.utf8Bytes.toLocaleString()}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900/70">
            <p className="text-[11px] font-semibold text-slate-500">UTF-16 Code Units</p>
            <p className="mt-1 font-mono text-xl font-bold text-slate-900 dark:text-white">
              {stats.codeUnits.toLocaleString()}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900/70">
            <p className="text-[11px] font-semibold text-slate-500">Words / Lines</p>
            <p className="mt-1 font-mono text-lg font-bold text-slate-900 dark:text-white">
              {stats.words} / {stats.lines}
            </p>
          </div>
          <div
            className={`rounded-xl border p-3.5 ${
              stats.isOverLimit
                ? 'border-rose-300 bg-rose-50 dark:border-rose-900/60 dark:bg-rose-950/30'
                : 'border-emerald-200 bg-emerald-50/70 dark:border-emerald-900/60 dark:bg-emerald-950/30'
            }`}
          >
            <p className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
              {stats.limit !== null ? `Limit (${stats.limit})` : 'No Limit Set'}
            </p>
            <p data-testid="cc-remaining" className="mt-1 font-mono text-xl font-extrabold text-slate-950 dark:text-white">
              {stats.remaining === null
                ? '—'
                : stats.isOverLimit
                  ? `${Math.abs(stats.remaining)} over`
                  : `${stats.remaining} left`}
            </p>
          </div>
        </div>

        <textarea
          aria-label="Character counter text input"
          rows={10}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Type or paste text to inspect exact Unicode grapheme and UTF-8 byte counts..."
          className="w-full rounded-xl border border-slate-200 bg-white p-4 text-sm leading-relaxed text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
        />
      </div>
    </ToolWorkspace>
  );
}
