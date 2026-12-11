import { useMemo, useState } from 'react';
import { ToolWorkspace } from '../../components/engine/ToolWorkspace';
import { TextActionToolbar } from '../../components/text/TextToolShared';
import {
  generateLoremIpsum,
  type LoremStyle,
  type LoremUnit,
} from '../../services/text/textProcessingService';
import type { ToolDefinition } from '../../types/tool';

export default function LoremIpsumGeneratorTool({ tool }: { tool: ToolDefinition }) {
  const [unit, setUnit] = useState<LoremUnit>('paragraphs');
  const [count, setCount] = useState('3');
  const [style, setStyle] = useState<LoremStyle>('classic');

  const output = useMemo(
    () =>
      generateLoremIpsum({
        unit,
        count: Math.max(1, Math.min(200, Number(count) || 1)),
        style,
      }),
    [unit, count, style],
  );

  return (
    <ToolWorkspace
      tool={tool}
      onReset={() => {
        setUnit('paragraphs');
        setCount('3');
        setStyle('classic');
      }}
    >
      <div className="space-y-4">
        <TextActionToolbar
          onCopy={() => output}
          copyDisabled={!output}
          onDownload={() => output}
          downloadDisabled={!output}
          downloadFileName={`placeholder-${style}-${count}-${unit}.txt`}
        />

        <div className="grid grid-cols-1 gap-4 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-3 dark:border-slate-800 dark:bg-slate-900/70">
          <div>
            <label htmlFor="lorem-unit" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Generate By
            </label>
            <select
              id="lorem-unit"
              value={unit}
              onChange={(e) => setUnit(e.target.value as LoremUnit)}
              className="mt-1 min-h-[38px] w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              <option value="paragraphs">Paragraphs</option>
              <option value="sentences">Sentences</option>
              <option value="words">Words</option>
            </select>
          </div>
          <div>
            <label htmlFor="lorem-count" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Quantity (1–200)
            </label>
            <input
              id="lorem-count"
              type="number"
              min="1"
              max="200"
              step="1"
              value={count}
              onChange={(e) => setCount(e.target.value)}
              className="mt-1 min-h-[38px] w-full rounded-lg border border-slate-200 bg-white px-3 font-mono text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>
          <div>
            <label htmlFor="lorem-style" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Copy Style
            </label>
            <select
              id="lorem-style"
              value={style}
              onChange={(e) => setStyle(e.target.value as LoremStyle)}
              className="mt-1 min-h-[38px] w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              <option value="classic">Classic Lorem Ipsum (Latin)</option>
              <option value="neutral">Neutral English Placeholder Copy</option>
            </select>
          </div>
        </div>

        <textarea
          aria-label="Generated placeholder text"
          data-testid="lorem-output"
          readOnly
          rows={12}
          value={output}
          className="w-full rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm leading-relaxed text-slate-900 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100"
        />
      </div>
    </ToolWorkspace>
  );
}
