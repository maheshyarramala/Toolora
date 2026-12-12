import { ArrowRightLeft, Download, Sparkles, Trash2, Upload } from 'lucide-react';
import { useMemo, useRef, useState, type ChangeEvent } from 'react';
import {
  CopyTextButton,
  DataErrorBanner,
  DataWarningList,
  DelimiterSelect,
} from '../../components/data/DataControlsBar';
import { ToolWorkspace } from '../../components/engine/ToolWorkspace';
import {
  formatDelimiterLabel,
  SAMPLE_CSV_EMPLOYEES,
  validateAndReadCsvFile,
  type CsvDelimiterOption,
} from '../../services/data/csvCoreService';
import {
  convertCsvToJson,
  type EmptyCellJsonMode,
} from '../../services/data/csvJsonService';
import { downloadBlob, generateOutputFilename } from '../../services/fileService';
import type { ToolDefinition } from '../../types/tool';

export default function CsvToJsonTool({ tool }: { tool: ToolDefinition }) {
  const [csvText, setCsvText] = useState('');
  const [sourceName, setSourceName] = useState('data.csv');
  const [delimiter, setDelimiter] = useState<CsvDelimiterOption>('auto');
  const [firstRowIsHeader, setFirstRowIsHeader] = useState(true);
  const [customHeadersInput, setCustomHeadersInput] = useState('');
  const [emptyCellMode, setEmptyCellMode] = useState<EmptyCellJsonMode>('empty-string');
  const [pretty, setPretty] = useState(true);
  const [fileError, setFileError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const customHeaders = useMemo(() => {
    if (!customHeadersInput.trim()) return undefined;
    return customHeadersInput.split(',').map((h) => h.trim());
  }, [customHeadersInput]);

  const conversion = useMemo(() => {
    if (!csvText.trim()) return null;
    return convertCsvToJson(csvText, {
      delimiter,
      firstRowIsHeader,
      customHeaders,
      emptyCellMode,
      pretty,
    });
  }, [csvText, delimiter, firstRowIsHeader, customHeaders, emptyCellMode, pretty]);

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setFileError(null);
    const read = await validateAndReadCsvFile(file);
    if (!read.ok) {
      setFileError(read.error);
      return;
    }
    setSourceName(read.fileName);
    setCsvText(read.text);
  };

  const handleDownloadJson = () => {
    if (!conversion?.ok || !conversion.jsonText) return;
    const blob = new Blob([conversion.jsonText], { type: 'application/json;charset=utf-8' });
    const fileName = generateOutputFilename(sourceName, 'converted', '.json');
    downloadBlob(blob, fileName);
  };

  const errorMessages = useMemo(() => {
    const list: string[] = [];
    if (fileError) list.push(fileError);
    if (conversion?.errors.length) {
      for (const err of conversion.errors) {
        list.push(`Row ${err.row}: ${err.message}`);
      }
    }
    return list;
  }, [fileError, conversion]);

  return (
    <ToolWorkspace
      tool={tool}
      workspaceOverride={
        <div className="space-y-5">
          {/* Options Bar */}
          <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900/70">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3">
                <DelimiterSelect
                  id="csv-to-json-delimiter"
                  value={delimiter}
                  onChange={setDelimiter}
                />

                <div className="flex items-center gap-2">
                  <label
                    htmlFor="csv-to-json-empty"
                    className="text-xs font-semibold text-slate-700 dark:text-slate-300"
                  >
                    Empty cells
                  </label>
                  <select
                    id="csv-to-json-empty"
                    value={emptyCellMode}
                    onChange={(e) => setEmptyCellMode(e.target.value as EmptyCellJsonMode)}
                    className="min-h-[36px] rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  >
                    <option value="empty-string">Empty string (&quot;&quot;)</option>
                    <option value="null">null</option>
                    <option value="omit">Omit key</option>
                  </select>
                </div>

                <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={firstRowIsHeader}
                    onChange={(e) => setFirstRowIsHeader(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                  />
                  First row headers
                </label>

                <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={pretty}
                    onChange={(e) => setPretty(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                  />
                  Pretty-print JSON
                </label>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".csv,.tsv,.txt,text/csv,text/plain"
                  onChange={(e) => void handleFileChange(e)}
                  className="sr-only"
                  aria-label="Upload CSV file"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                  Upload CSV
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setFileError(null);
                    setSourceName('employees-sample.csv');
                    setCsvText(SAMPLE_CSV_EMPLOYEES);
                  }}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-3 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-100 dark:border-indigo-900/60 dark:bg-indigo-950/50 dark:text-indigo-300"
                >
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  Load Example
                </button>
                {csvText && (
                  <button
                    type="button"
                    onClick={() => {
                      setCsvText('');
                      setFileError(null);
                    }}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Clear
                  </button>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
              <label
                htmlFor="csv-to-json-custom-headers"
                className="text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Custom headers (optional, comma-separated):
              </label>
              <input
                id="csv-to-json-custom-headers"
                type="text"
                value={customHeadersInput}
                onChange={(e) => setCustomHeadersInput(e.target.value)}
                placeholder="e.g. id, full_name, department, email"
                className="min-h-[34px] flex-1 min-w-[220px] rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-800 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
          </div>

          {errorMessages.length > 0 && <DataErrorBanner message={errorMessages.join(' ')} />}
          {conversion && <DataWarningList warnings={conversion.warnings} />}

          {/* Dual Panes */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div className="flex flex-col rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900/70">
              <div className="mb-2 flex items-center justify-between">
                <label
                  htmlFor="csv-to-json-input"
                  className="text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400"
                >
                  CSV Input
                </label>
                {conversion && (
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    Detected: {formatDelimiterLabel(conversion.delimiter)}
                  </span>
                )}
              </div>
              <textarea
                id="csv-to-json-input"
                rows={14}
                value={csvText}
                onChange={(e) => setCsvText(e.target.value)}
                placeholder={'employee_id,full_name,postal_code\n00101,Aarav Patel,01100'}
                className="flex-1 rounded-xl border border-slate-200 bg-slate-50/70 p-3 font-mono text-xs text-slate-800 focus:border-indigo-500 focus:bg-white focus:text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:focus:border-indigo-400 dark:focus:bg-slate-900 dark:focus:text-slate-100"
              />
            </div>

            <div className="flex flex-col rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900/70">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <ArrowRightLeft className="h-3.5 w-3.5 text-indigo-500" aria-hidden="true" />
                  <span className="text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">
                    JSON Output
                  </span>
                  {conversion?.ok && (
                    <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                      {conversion.rowCount.toLocaleString()} records · {conversion.columnCount}{' '}
                      keys
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <CopyTextButton
                    text={conversion?.jsonText ?? ''}
                    label="Copy JSON"
                    disabled={!conversion?.ok}
                  />
                  <button
                    type="button"
                    onClick={handleDownloadJson}
                    disabled={!conversion?.ok}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-indigo-600 px-3 text-xs font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    Download JSON
                  </button>
                </div>
              </div>
              <textarea
                readOnly
                aria-label="Converted JSON output"
                rows={14}
                value={conversion?.jsonText ?? ''}
                placeholder="Converted JSON array will appear here..."
                className="flex-1 rounded-xl border border-slate-200 bg-slate-50/70 p-3 font-mono text-xs text-slate-800 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
              <p className="mt-2 text-[11px] text-slate-500 dark:text-slate-400">
                Strings and leading zeros (such as postal codes or IDs like &quot;00101&quot;) are preserved verbatim without silent numeric conversion.
              </p>
            </div>
          </div>
        </div>
      }
    />
  );
}
