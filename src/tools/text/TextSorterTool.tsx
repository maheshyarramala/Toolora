import { useMemo, useState } from 'react';
import { ToolWorkspace } from '../../components/engine/ToolWorkspace';
import { TextActionToolbar } from '../../components/text/TextToolShared';
import { sortTextLines, type TextSortMode } from '../../services/text/textProcessingService';
import type { ToolDefinition } from '../../types/tool';

const SAMPLE_SORT = `Item 10
Item 2
Item 1
Apple
banana
Cherry`;

export default function TextSorterTool({ tool }: { tool: ToolDefinition }) {
  const [input, setInput] = useState(SAMPLE_SORT);
  const [mode, setMode] = useState<TextSortMode>('natural-asc');
  const [caseSensitive, setCaseSensitive] = useState(false);
  const [removeDuplicates, setRemoveDuplicates] = useState(false);
  const [preserveBlankLines, setPreserveBlankLines] = useState(false);

  const output = useMemo(
    () =>
      sortTextLines(input, {
        mode,
        caseSensitive,
        removeDuplicates,
        preserveBlankLines,
      }),
    [input, mode, caseSensitive, removeDuplicates, preserveBlankLines],
  );

  return (
    <ToolWorkspace tool={tool} hideResetButton>
      <div className="space-y-4">
        <TextActionToolbar
          onLoadExample={() => setInput(SAMPLE_SORT)}
          onUploadText={setInput}
          onClear={() => setInput('')}
          onCopy={() => output}
          copyDisabled={!output}
          onDownload={() => output}
          downloadDisabled={!output}
          downloadFileName="sorted-lines.txt"
        />

        <div className="flex flex-wrap items-center gap-4 rounded-xl border border-slate-200 bg-white p-3.5 text-xs dark:border-slate-800 dark:bg-slate-900/70">
          <div className="flex items-center gap-2">
            <label htmlFor="sort-mode" className="font-semibold text-slate-700 dark:text-slate-300">
              Sort Order:
            </label>
            <select
              id="sort-mode"
              value={mode}
              onChange={(e) => setMode(e.target.value as TextSortMode)}
              className="min-h-[34px] rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              <option value="natural-asc">Natural (Item 1, 2, 10)</option>
              <option value="natural-desc">Natural Descending</option>
              <option value="az">Alphabetical A → Z</option>
              <option value="za">Alphabetical Z → A</option>
              <option value="numeric-asc">Numeric Ascending</option>
              <option value="numeric-desc">Numeric Descending</option>
              <option value="reverse">Reverse Line Order</option>
            </select>
          </div>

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
              checked={removeDuplicates}
              onChange={(e) => setRemoveDuplicates(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-indigo-600"
            />
            Remove duplicates
          </label>
          <label className="inline-flex cursor-pointer items-center gap-2 font-medium text-slate-700 dark:text-slate-300">
            <input
              type="checkbox"
              checked={preserveBlankLines}
              onChange={(e) => setPreserveBlankLines(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-indigo-600"
            />
            Preserve blank line positions
          </label>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div>
            <label htmlFor="sort-input" className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-400">
              Unsorted Lines
            </label>
            <textarea
              id="sort-input"
              rows={11}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Enter lines to sort..."
              className="w-full rounded-xl border border-slate-200 bg-white p-3.5 font-mono text-xs text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>
          <div>
            <label htmlFor="sort-output" className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-400">
              Sorted Output
            </label>
            <textarea
              id="sort-output"
              data-testid="sort-output"
              readOnly
              rows={11}
              value={output}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3.5 font-mono text-xs text-slate-900 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100"
            />
          </div>
        </div>
      </div>
    </ToolWorkspace>
  );
}
