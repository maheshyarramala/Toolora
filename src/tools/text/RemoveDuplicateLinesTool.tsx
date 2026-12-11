import { useMemo, useState } from 'react';
import { ToolWorkspace } from '../../components/engine/ToolWorkspace';
import { TextActionToolbar } from '../../components/text/TextToolShared';
import { removeDuplicateLines } from '../../services/text/textProcessingService';
import type { ToolDefinition } from '../../types/tool';

const SAMPLE_DEDUP = `alpha@example.com
beta@example.com
ALPHA@example.com
gamma@example.com
  beta@example.com  
delta@example.com`;

export default function RemoveDuplicateLinesTool({ tool }: { tool: ToolDefinition }) {
  const [input, setInput] = useState(SAMPLE_DEDUP);
  const [caseSensitive, setCaseSensitive] = useState(false);
  const [trimWhitespace, setTrimWhitespace] = useState(true);
  const [keep, setKeep] = useState<'first' | 'last'>('first');

  const result = useMemo(
    () => removeDuplicateLines(input, { caseSensitive, trimWhitespace, keep }),
    [input, caseSensitive, trimWhitespace, keep],
  );

  return (
    <ToolWorkspace tool={tool} hideResetButton>
      <div className="space-y-4">
        <TextActionToolbar
          onLoadExample={() => setInput(SAMPLE_DEDUP)}
          onUploadText={setInput}
          onClear={() => setInput('')}
          onCopy={() => result.output}
          copyDisabled={!result.output}
          onDownload={() => result.output}
          downloadDisabled={!result.output}
          downloadFileName="deduplicated-lines.txt"
        />

        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-3.5 text-xs dark:border-slate-800 dark:bg-slate-900/70">
          <div className="flex flex-wrap items-center gap-4">
            <label className="inline-flex cursor-pointer items-center gap-2 font-medium text-slate-700 dark:text-slate-300">
              <input
                type="checkbox"
                checked={caseSensitive}
                onChange={(e) => setCaseSensitive(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-indigo-600"
              />
              Case-sensitive
            </label>
            <label className="inline-flex cursor-pointer items-center gap-2 font-medium text-slate-700 dark:text-slate-300">
              <input
                type="checkbox"
                checked={trimWhitespace}
                onChange={(e) => setTrimWhitespace(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-indigo-600"
              />
              Trim leading/trailing spaces
            </label>
            <div className="inline-flex items-center gap-2">
              <span className="font-semibold text-slate-600 dark:text-slate-400">Keep:</span>
              <select
                aria-label="Which duplicate occurrence to keep"
                value={keep}
                onChange={(e) => setKeep(e.target.value as 'first' | 'last')}
                className="min-h-[32px] rounded-lg border border-slate-200 bg-white px-2 text-xs font-medium dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              >
                <option value="first">First occurrence</option>
                <option value="last">Last occurrence</option>
              </select>
            </div>
          </div>

          <div className="flex items-center gap-3 font-mono text-xs">
            <span className="text-slate-500">Original: {result.originalLineCount}</span>
            <span className="text-emerald-700 dark:text-emerald-300">Unique: {result.uniqueLineCount}</span>
            <span data-testid="dedup-removed-count" className="font-bold text-indigo-700 dark:text-indigo-300">
              Removed: {result.removedCount}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div>
            <label htmlFor="dedup-input" className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-400">
              Input Lines
            </label>
            <textarea
              id="dedup-input"
              rows={11}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Paste one item per line..."
              className="w-full rounded-xl border border-slate-200 bg-white p-3.5 font-mono text-xs text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>
          <div>
            <label htmlFor="dedup-output" className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-400">
              Unique Lines (Original Order Preserved)
            </label>
            <textarea
              id="dedup-output"
              data-testid="dedup-output"
              readOnly
              rows={11}
              value={result.output}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3.5 font-mono text-xs text-slate-900 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100"
            />
          </div>
        </div>
      </div>
    </ToolWorkspace>
  );
}
