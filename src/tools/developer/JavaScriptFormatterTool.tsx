import { Code2, Info, Minimize2 } from 'lucide-react';
import { useState } from 'react';
import {
  DevCodeEditor,
  DevCodeOutput,
  DevErrorBanner,
  DevSuccessBanner,
} from '../../components/developer/DevCodePanel';
import { ToolWorkspace } from '../../components/engine/ToolWorkspace';
import {
  formatJavaScript,
  minifyJavaScript,
  SAMPLE_JAVASCRIPT,
  type CodeFormatError,
  type CodeIndentOption,
} from '../../services/developer/codeFormatService';
import { formatFileSize } from '../../services/fileService';
import type { ToolDefinition } from '../../types/tool';

export default function JavaScriptFormatterTool({ tool }: { tool: ToolDefinition }) {
  const [input, setInput] = useState('');
  const [output, setOutput] = useState('');
  const [tabWidth, setTabWidth] = useState<CodeIndentOption>(2);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<CodeFormatError | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const handleAction = async (mode: 'format' | 'minify') => {
    setBusy(true);
    setError(null);
    setStatusMessage(null);
    try {
      const result =
        mode === 'format' ? await formatJavaScript(input, tabWidth) : await minifyJavaScript(input);
      if (!result.ok) {
        setError(result.error ?? { message: 'Unable to process JavaScript.' });
        return;
      }
      setOutput(result.output ?? '');
      const outBytes = result.outputBytes ?? 0;
      const delta = result.originalBytes - outBytes;
      const pct = result.originalBytes > 0 ? Math.round((delta / result.originalBytes) * 100) : 0;
      setStatusMessage(
        mode === 'format'
          ? `Formatted JavaScript (${formatFileSize(result.originalBytes)} → ${formatFileSize(outBytes)}).`
          : `Minified JavaScript with Terser (${formatFileSize(result.originalBytes)} → ${formatFileSize(outBytes)}, ${pct >= 0 ? `-${pct}%` : `+${Math.abs(pct)}%`}).`,
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <ToolWorkspace
      tool={tool}
      workspaceOverride={
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900/70">
            <div className="flex items-center gap-2">
              <label
                htmlFor="js-indent"
                className="text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Indent
              </label>
              <select
                id="js-indent"
                value={String(tabWidth)}
                onChange={(e) => setTabWidth(e.target.value === '4' ? 4 : 2)}
                className="min-h-[36px] rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              >
                <option value="2">2 spaces</option>
                <option value="4">4 spaces</option>
              </select>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => handleAction('format')}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-indigo-700 px-4 text-xs font-semibold text-white transition-colors hover:bg-indigo-800 disabled:opacity-50 dark:bg-indigo-600 dark:hover:bg-indigo-500"
              >
                <Code2 className="h-3.5 w-3.5" aria-hidden="true" />
                {busy ? 'Working...' : 'Format JS'}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => handleAction('minify')}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" />
                Minify JS
              </button>
            </div>
          </div>

          <div className="flex items-start gap-2.5 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-900/50 dark:text-slate-400">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
            <span>
              Code is parsed via Prettier/Terser AST pipelines only and is never evaluated or executed. Minification mangles local identifiers and removes comments, reducing readability—keep your unminified source for development.
            </span>
          </div>

          {error && (
            <DevErrorBanner
              title="JavaScript Syntax Error"
              message={error.message}
              line={error.line}
              column={error.column}
            />
          )}

          {statusMessage && !error && (
            <DevSuccessBanner title="JavaScript processed locally" detail={statusMessage} />
          )}

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <DevCodeEditor
              label="JavaScript Input"
              value={input}
              onChange={(next) => {
                setInput(next);
                setError(null);
              }}
              placeholder="Paste JavaScript (ES2022+ / ESM) here..."
              acceptFileTypes=".js,.mjs,.cjs,text/javascript,application/javascript"
              onLoadExample={() => {
                setInput(SAMPLE_JAVASCRIPT);
                setError(null);
                setStatusMessage(null);
              }}
              onFileError={(msg) => setError({ message: msg })}
            />

            <DevCodeOutput
              label="Formatted / Minified JavaScript"
              value={output}
              placeholder="Formatted or minified JavaScript will appear here."
              downloadFileName="script.js"
              downloadMimeType="text/javascript;charset=utf-8"
            />
          </div>
        </div>
      }
    />
  );
}
