import { Check, Copy, Download, RefreshCw } from 'lucide-react';
import { useState } from 'react';
import { DevErrorBanner } from '../../components/developer/DevCodePanel';
import { ToolWorkspace } from '../../components/engine/ToolWorkspace';
import { useToast } from '../../hooks/useToast';
import {
  formatUuidsAsCsv,
  formatUuidsAsTxt,
  generateBulkUuids,
  MAX_UUID_BULK_COUNT,
} from '../../services/developer/uuidService';
import { downloadBlob } from '../../services/fileService';
import type { ToolDefinition } from '../../types/tool';

export default function UuidGeneratorTool({ tool }: { tool: ToolDefinition }) {
  const [count, setCount] = useState(5);
  const [uppercase, setUppercase] = useState(false);
  const [hyphens, setHyphens] = useState(true);
  const [uuids, setUuids] = useState<string[]>(() =>
    generateBulkUuids({ count: 5, uppercase: false, hyphens: true }),
  );
  const [error, setError] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const { showToast } = useToast();

  const handleGenerate = (overrideCount?: number) => {
    setError(null);
    const targetCount = overrideCount ?? count;
    try {
      const next = generateBulkUuids({ count: targetCount, uppercase, hyphens });
      setUuids(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate UUIDs.');
    }
  };

  const copyValue = async (text: string, key: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      showToast({ title: 'Copied', description: `${label} copied to clipboard.`, variant: 'success' });
      window.setTimeout(() => setCopiedKey(null), 1500);
    } catch {
      showToast({
        title: 'Clipboard unavailable',
        description: 'Copy the generated UUID manually.',
        variant: 'error',
      });
    }
  };

  const handleDownload = (format: 'txt' | 'csv') => {
    const content = format === 'csv' ? formatUuidsAsCsv(uuids) : formatUuidsAsTxt(uuids);
    const mimeType = format === 'csv' ? 'text/csv;charset=utf-8' : 'text/plain;charset=utf-8';
    const fileName = downloadBlob(new Blob([content], { type: mimeType }), `uuids.${format}`);
    showToast({ title: 'Download started', description: `Saved ${fileName}.`, variant: 'success' });
  };

  return (
    <ToolWorkspace
      tool={tool}
      workspaceOverride={
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900/70">
            <div className="flex flex-wrap items-center gap-4">
              <div className="flex items-center gap-2">
                <label
                  htmlFor="uuid-count"
                  className="text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Quantity (1–{MAX_UUID_BULK_COUNT})
                </label>
                <input
                  id="uuid-count"
                  type="number"
                  min={1}
                  max={MAX_UUID_BULK_COUNT}
                  value={count}
                  onChange={(e) => setCount(Number.parseInt(e.target.value, 10) || 1)}
                  className="min-h-[36px] w-24 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-900 tabular-nums dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                />
              </div>

              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={uppercase}
                  onChange={(e) => setUppercase(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                />
                Uppercase
              </label>

              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={hyphens}
                  onChange={(e) => setHyphens(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                />
                Include hyphens
              </label>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => handleGenerate()}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-indigo-700 px-4 text-xs font-semibold text-white transition-colors hover:bg-indigo-800 dark:bg-indigo-600 dark:hover:bg-indigo-500"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                Generate UUIDs
              </button>
              <button
                type="button"
                onClick={() => copyValue(formatUuidsAsTxt(uuids), 'all', `${uuids.length} UUIDs`)}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              >
                {copiedKey === 'all' ? (
                  <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                ) : (
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                Copy All
              </button>
              <button
                type="button"
                onClick={() => handleDownload('txt')}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                TXT
              </button>
              <button
                type="button"
                onClick={() => handleDownload('csv')}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                CSV
              </button>
            </div>
          </div>

          {error && <DevErrorBanner title="Generation Error" message={error} />}

          <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900/70">
            <div className="flex items-center justify-between border-b border-slate-200 px-4 py-2.5 text-xs font-semibold uppercase tracking-wider text-slate-600 dark:border-slate-800 dark:text-slate-300">
              <span>Generated RFC 4122 v4 UUIDs ({uuids.length})</span>
              <span className="font-normal normal-case text-slate-500 dark:text-slate-400">
                Web Crypto API (CSPRNG)
              </span>
            </div>
            <ul
              aria-label="Generated UUID list"
              className="max-h-96 divide-y divide-slate-100 overflow-auto dark:divide-slate-800"
            >
              {uuids.map((id, idx) => (
                <li
                  key={`${id}-${idx}`}
                  className="flex items-center justify-between gap-3 px-4 py-2.5 font-mono text-xs text-slate-900 sm:text-sm dark:text-slate-100"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="w-8 shrink-0 text-right text-[11px] text-slate-400 tabular-nums">
                      {idx + 1}.
                    </span>
                    <span className="truncate">{id}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => copyValue(id, id, `UUID #${idx + 1}`)}
                    aria-label={`Copy UUID ${id}`}
                    className="inline-flex min-h-[30px] shrink-0 items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                  >
                    {copiedKey === id ? (
                      <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    Copy
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>
      }
    />
  );
}
