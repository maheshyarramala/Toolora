import { CheckCircle2, Code2, Minimize2 } from 'lucide-react';
import { useState } from 'react';
import {
  DevCodeEditor,
  DevCodeOutput,
  DevErrorBanner,
  DevSuccessBanner,
} from '../../components/developer/DevCodePanel';
import { ToolWorkspace } from '../../components/engine/ToolWorkspace';
import {
  processJsonAsync,
  SAMPLE_JSON,
  type JsonErrorLocation,
  type JsonIndentOption,
  type JsonStats,
} from '../../services/developer/jsonService';
import type { ToolDefinition } from '../../types/tool';

export default function JsonFormatterTool({ tool }: { tool: ToolDefinition }) {
  const [input, setInput] = useState('');
  const [output, setOutput] = useState('');
  const [indent, setIndent] = useState<JsonIndentOption>(2);
  const [sortKeys, setSortKeys] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<JsonErrorLocation | null>(null);
  const [stats, setStats] = useState<JsonStats | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const runAction = async (mode: 'format' | 'minify' | 'validate') => {
    setBusy(true);
    setError(null);
    setStatusMessage(null);
    try {
      const result = await processJsonAsync(input, mode, { indent, sortKeys });
      if (!result.valid) {
        setError(result.error ?? { message: 'Invalid JSON syntax.' });
        setStats(null);
        return;
      }
      setStats(result.stats ?? null);
      if (mode === 'validate') {
        setStatusMessage(
          `Valid JSON (${result.stats?.topLevelType ?? 'document'}, ${result.stats?.keyCount ?? 0} keys, max depth ${result.stats?.maxDepth ?? 1}).`,
        );
      } else {
        setOutput(result.output ?? '');
        setStatusMessage(
          mode === 'format'
            ? `Formatted valid JSON (${result.stats?.lines ?? 0} lines, ${result.stats?.keyCount ?? 0} keys).`
            : `Minified valid JSON (${result.stats?.bytes ?? 0} bytes).`,
        );
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <ToolWorkspace
      tool={tool}
      workspaceOverride={
        <div className="space-y-5">
          {/* Controls bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900/70">
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2">
                <label
                  htmlFor="json-indent"
                  className="text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Indent
                </label>
                <select
                  id="json-indent"
                  value={indent === '\t' ? 'tab' : String(indent)}
                  onChange={(e) => {
                    const val = e.target.value;
                    setIndent(val === 'tab' ? '\t' : val === '4' ? 4 : 2);
                  }}
                  className="min-h-[36px] rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                >
                  <option value="2">2 spaces</option>
                  <option value="4">4 spaces</option>
                  <option value="tab">Tabs</option>
                </select>
              </div>

              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={sortKeys}
                  onChange={(e) => setSortKeys(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                />
                Sort keys alphabetically
              </label>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => runAction('format')}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-indigo-700 px-4 text-xs font-semibold text-white transition-colors hover:bg-indigo-800 disabled:opacity-50 dark:bg-indigo-600 dark:hover:bg-indigo-500"
              >
                <Code2 className="h-3.5 w-3.5" aria-hidden="true" />
                {busy ? 'Working...' : 'Format JSON'}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => runAction('minify')}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" />
                Minify
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => runAction('validate')}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-emerald-300 bg-emerald-50 px-3.5 text-xs font-semibold text-emerald-800 transition-colors hover:bg-emerald-100 disabled:opacity-50 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300 dark:hover:bg-emerald-950"
              >
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                Validate
              </button>
            </div>
          </div>

          {error && (
            <DevErrorBanner
              title="Invalid JSON"
              message={error.message}
              line={error.line}
              column={error.column}
            />
          )}

          {statusMessage && !error && (
            <DevSuccessBanner
              title="Valid JSON"
              detail={
                stats
                  ? `${statusMessage} Top-level: ${stats.topLevelType}, depth: ${stats.maxDepth}.`
                  : statusMessage
              }
            />
          )}

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <DevCodeEditor
              label="JSON Input"
              value={input}
              onChange={(next) => {
                setInput(next);
                setError(null);
              }}
              placeholder='Paste JSON here, e.g. {"hello": "world"}'
              acceptFileTypes=".json,application/json,text/plain"
              maxUploadBytes={15 * 1024 * 1024}
              onLoadExample={() => {
                setInput(SAMPLE_JSON);
                setError(null);
                setStatusMessage(null);
              }}
              onFileError={(msg) => setError({ message: msg })}
            />

            <DevCodeOutput
              label="Formatted / Minified JSON"
              value={output}
              placeholder="Formatted or minified JSON output will appear here."
              downloadFileName="formatted.json"
              downloadMimeType="application/json;charset=utf-8"
            />
          </div>
        </div>
      }
    />
  );
}
