import { useMemo, useState } from 'react';
import { ToolWorkspace } from '../../components/engine/ToolWorkspace';
import { TextActionToolbar } from '../../components/text/TextToolShared';
import { analyzeLines } from '../../services/text/textProcessingService';
import type { ToolDefinition } from '../../types/tool';

const SAMPLE_LINES = `Line one: short
Line two: medium length example line

Line four after a blank line
Line five: longest line in this quick sample dataset for inspection`;

export default function LineCounterTool({ tool }: { tool: ToolDefinition }) {
  const [text, setText] = useState(SAMPLE_LINES);
  const stats = useMemo(() => analyzeLines(text), [text]);

  return (
    <ToolWorkspace tool={tool} hideResetButton>
      <div className="space-y-4">
        <TextActionToolbar
          onLoadExample={() => setText(SAMPLE_LINES)}
          onUploadText={setText}
          onClear={() => setText('')}
          onCopy={() => text}
          copyDisabled={!text}
          onDownload={() => text}
          downloadDisabled={!text}
          downloadFileName="line-counter-text.txt"
        />

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {[
            { label: 'Total Lines', value: stats.totalLines.toLocaleString(), testId: 'lc-total' },
            { label: 'Non-Empty Lines', value: stats.nonEmptyLines.toLocaleString(), testId: 'lc-non-empty' },
            { label: 'Blank Lines', value: stats.blankLines.toLocaleString(), testId: 'lc-blank' },
            { label: 'Longest Line (chars)', value: stats.longestLineLength.toLocaleString(), testId: 'lc-longest' },
            { label: 'Shortest Non-Empty', value: stats.shortestNonEmptyLength.toLocaleString(), testId: 'lc-shortest' },
            { label: 'Average Length', value: String(stats.averageLineLength), testId: 'lc-avg' },
          ].map((item) => (
            <div
              key={item.label}
              className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900/70"
            >
              <p className="text-[11px] font-semibold text-slate-500">{item.label}</p>
              <p
                data-testid={item.testId}
                className="mt-1 font-mono text-xl font-extrabold text-slate-900 dark:text-white"
              >
                {item.value}
              </p>
            </div>
          ))}
        </div>

        <textarea
          aria-label="Line counter input"
          rows={12}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Paste multi-line text, logs, or lists to count total, non-empty, and blank lines..."
          className="w-full rounded-xl border border-slate-200 bg-white p-4 font-mono text-xs leading-relaxed text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
        />
      </div>
    </ToolWorkspace>
  );
}
