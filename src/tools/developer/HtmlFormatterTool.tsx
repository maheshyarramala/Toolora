import { Code2, Minimize2 } from 'lucide-react';
import { useState } from 'react';
import {
  DevCodeEditor,
  DevCodeOutput,
  DevErrorBanner,
  DevSuccessBanner,
} from '../../components/developer/DevCodePanel';
import { ToolWorkspace } from '../../components/engine/ToolWorkspace';
import {
  formatHtml,
  minifyHtml,
  SAMPLE_HTML,
  type CodeFormatError,
  type CodeIndentOption,
} from '../../services/developer/codeFormatService';
import { formatFileSize } from '../../services/fileService';
import type { ToolDefinition } from '../../types/tool';

export default function HtmlFormatterTool({ tool }: { tool: ToolDefinition }) {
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
      const result = mode === 'format' ? await formatHtml(input, tabWidth) : await minifyHtml(input);
      if (!result.ok) {
        setError(result.error ?? { message: 'Unable to process HTML.' });
        return;
      }
      setOutput(result.output ?? '');
      const outBytes = result.outputBytes ?? 0;
      const delta = result.originalBytes - outBytes;
      const pct = result.originalBytes > 0 ? Math.round((delta / result.originalBytes) * 100) : 0;
      setStatusMessage(
        mode === 'format'
          ? `Formatted HTML (${formatFileSize(result.originalBytes)} → ${formatFileSize(outBytes)}).`
          : `Minified HTML (${formatFileSize(result.originalBytes)} → ${formatFileSize(outBytes)}, ${pct >= 0 ? `-${pct}%` : `+${Math.abs(pct)}%`}). Code is never executed in the DOM.`,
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
                htmlFor="html-indent"
                className="text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Indent
              </label>
              <select
                id="html-indent"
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
                {busy ? 'Formatting...' : 'Format HTML'}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => handleAction('minify')}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" />
                Minify HTML
              </button>
            </div>
          </div>

          {error && (
            <DevErrorBanner
              title="HTML Syntax Error"
              message={error.message}
              line={error.line}
              column={error.column}
            />
          )}

          {statusMessage && !error && (
            <DevSuccessBanner title="HTML processed locally" detail={statusMessage} />
          )}

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <DevCodeEditor
              label="HTML Input"
              value={input}
              onChange={(next) => {
                setInput(next);
                setError(null);
              }}
              placeholder="Paste HTML markup here..."
              acceptFileTypes=".html,.htm,text/html"
              onLoadExample={() => {
                setInput(SAMPLE_HTML);
                setError(null);
                setStatusMessage(null);
              }}
              onFileError={(msg) => setError({ message: msg })}
            />

            <DevCodeOutput
              label="HTML Output (Plain Text — Never Executed)"
              value={output}
              placeholder="Formatted or minified HTML will appear here as plain text."
              downloadFileName="formatted.html"
              downloadMimeType="text/html;charset=utf-8"
            />
          </div>
        </div>
      }
    />
  );
}
