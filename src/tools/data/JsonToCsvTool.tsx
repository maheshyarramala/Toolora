import { Download, Sparkles, Table, Trash2, Upload } from 'lucide-react';
import { useMemo, useRef, useState, type ChangeEvent } from 'react';
import {
  CopyTextButton,
  CsvExportSafetyToggles,
  DataErrorBanner,
  DataWarningList,
  ResolvedDelimiterSelect,
} from '../../components/data/DataControlsBar';
import { DataTablePreview } from '../../components/data/DataTablePreview';
import { ToolWorkspace } from '../../components/engine/ToolWorkspace';
import {
  createCsvBlob,
  type ResolvedCsvDelimiter,
} from '../../services/data/csvCoreService';
import {
  convertJsonToCsv,
  inspectJsonColumns,
  SAMPLE_JSON_RECORDS,
  type NestedJsonHandling,
} from '../../services/data/csvJsonService';
import { downloadBlob, generateOutputFilename, readFileAsText } from '../../services/fileService';
import { validateSingleFile } from '../../services/fileValidationService';
import type { FileValidationRule } from '../../types/engine';
import type { ToolDefinition } from '../../types/tool';

const JSON_UPLOAD_RULES: FileValidationRule = {
  allowedExtensions: ['.json', '.txt'],
  allowedMimeTypes: ['application/json', 'text/plain'],
  maxFileSizeBytes: 25 * 1024 * 1024,
  allowEmptyFiles: false,
  verifySignature: true,
};

export default function JsonToCsvTool({ tool }: { tool: ToolDefinition }) {
  const [jsonText, setJsonText] = useState('');
  const [sourceName, setSourceName] = useState('records.json');
  const [delimiter, setDelimiter] = useState<ResolvedCsvDelimiter>(',');
  const [nestedHandling, setNestedHandling] = useState<NestedJsonHandling>('dot-flatten');
  const [excludedColumns, setExcludedColumns] = useState<string[]>([]);
  const [protectFormulaInjection, setProtectFormulaInjection] = useState(true);
  const [includeUtf8Bom, setIncludeUtf8Bom] = useState(true);
  const [fileError, setFileError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const inspection = useMemo(() => {
    if (!jsonText.trim()) return null;
    return inspectJsonColumns(jsonText, nestedHandling);
  }, [jsonText, nestedHandling]);

  const activeColumns = useMemo(() => {
    if (!inspection?.ok) return [];
    const excludedSet = new Set(excludedColumns);
    return inspection.columns.filter((col) => !excludedSet.has(col));
  }, [inspection, excludedColumns]);

  const conversion = useMemo(() => {
    if (!jsonText.trim()) return null;
    return convertJsonToCsv(jsonText, {
      delimiter,
      nestedHandling,
      selectedColumns: activeColumns.length > 0 ? activeColumns : undefined,
      protectFormulaInjection,
      includeUtf8Bom,
    });
  }, [
    jsonText,
    delimiter,
    nestedHandling,
    activeColumns,
    protectFormulaInjection,
    includeUtf8Bom,
  ]);

  const handleToggleColumn = (col: string) => {
    setExcludedColumns((prev) =>
      prev.includes(col) ? prev.filter((item) => item !== col) : [...prev, col],
    );
  };

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setFileError(null);
    const check = await validateSingleFile(file, JSON_UPLOAD_RULES);
    if (!check.valid) {
      setFileError(check.errors[0]?.message ?? 'Invalid JSON file.');
      return;
    }
    try {
      const content = await readFileAsText(file);
      setSourceName(file.name);
      setJsonText(content);
      setExcludedColumns([]);
    } catch (err) {
      setFileError(err instanceof Error ? err.message : 'Unable to read JSON file.');
    }
  };

  const handleDownloadCsv = () => {
    if (!conversion?.ok || !conversion.csvText) return;
    const fileName = generateOutputFilename(sourceName, 'converted', '.csv');
    downloadBlob(createCsvBlob(conversion.csvText), fileName);
  };

  const errorBanner = fileError ?? (conversion && !conversion.ok ? (conversion.error ?? null) : null);

  return (
    <ToolWorkspace
      tool={tool}
      workspaceOverride={
        <div className="space-y-5">
          {/* Controls */}
          <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900/70">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3">
                <ResolvedDelimiterSelect
                  id="json-to-csv-delimiter"
                  label="CSV delimiter"
                  value={delimiter}
                  onChange={setDelimiter}
                />

                <div className="flex items-center gap-2">
                  <label
                    htmlFor="json-to-csv-nested"
                    className="text-xs font-semibold text-slate-700 dark:text-slate-300"
                  >
                    Nested objects
                  </label>
                  <select
                    id="json-to-csv-nested"
                    value={nestedHandling}
                    onChange={(e) => {
                      setNestedHandling(e.target.value as NestedJsonHandling);
                      setExcludedColumns([]);
                    }}
                    className="min-h-[36px] rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  >
                    <option value="dot-flatten">Flatten with dot notation (user.email)</option>
                    <option value="stringify">Keep as JSON string</option>
                  </select>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".json,application/json,text/plain"
                  onChange={(e) => void handleFileChange(e)}
                  className="sr-only"
                  aria-label="Upload JSON file"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                  Upload JSON
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setFileError(null);
                    setSourceName('records-sample.json');
                    setJsonText(SAMPLE_JSON_RECORDS);
                    setExcludedColumns([]);
                  }}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-3 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-100 dark:border-indigo-900/60 dark:bg-indigo-950/50 dark:text-indigo-300"
                >
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  Load Example
                </button>
                {jsonText && (
                  <button
                    type="button"
                    onClick={() => {
                      setJsonText('');
                      setExcludedColumns([]);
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

            <CsvExportSafetyToggles
              protectFormulaInjection={protectFormulaInjection}
              onToggleFormulaProtection={setProtectFormulaInjection}
              includeUtf8Bom={includeUtf8Bom}
              onToggleUtf8Bom={setIncludeUtf8Bom}
              protectedCellCount={conversion?.protectedFormulaCells}
            />

            {/* Column Selection */}
            {inspection?.ok && inspection.columns.length > 0 && (
              <div className="space-y-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-slate-700 dark:text-slate-300">
                    Columns to export ({activeColumns.length} / {inspection.columns.length} selected)
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setExcludedColumns([])}
                      className="text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
                    >
                      Select all
                    </button>
                    <button
                      type="button"
                      onClick={() => setExcludedColumns(inspection.columns.slice(1))}
                      className="text-xs font-semibold text-slate-500 hover:underline dark:text-slate-400"
                    >
                      First column only
                    </button>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  {inspection.columns.map((col) => {
                    const checked = !excludedColumns.includes(col);
                    return (
                      <label
                        key={col}
                        className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                          checked
                            ? 'border-indigo-300 bg-indigo-50 text-indigo-800 dark:border-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-200'
                            : 'border-slate-200 bg-slate-50 text-slate-500 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-500'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => handleToggleColumn(col)}
                          className="h-3.5 w-3.5 rounded border-slate-300 text-indigo-600"
                        />
                        <span className="font-mono">{col}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          <DataErrorBanner message={errorBanner} />
          {conversion?.ok && <DataWarningList warnings={conversion.warnings} />}

          {/* Input & CSV Output */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div className="flex flex-col rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900/70">
              <label
                htmlFor="json-to-csv-input"
                className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400"
              >
                JSON Input (Array of Objects)
              </label>
              <textarea
                id="json-to-csv-input"
                rows={13}
                value={jsonText}
                onChange={(e) => {
                  setJsonText(e.target.value);
                  setExcludedColumns([]);
                }}
                placeholder={'[\n  { "id": "001", "name": "Aarav Patel", "city": "Bengaluru" }\n]'}
                className="flex-1 rounded-xl border border-slate-200 bg-slate-50/70 p-3 font-mono text-xs text-slate-800 focus:border-indigo-500 focus:bg-white focus:text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:focus:border-indigo-400 dark:focus:bg-slate-900 dark:focus:text-slate-100"
              />
            </div>

            <div className="flex flex-col rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900/70">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Table className="h-3.5 w-3.5 text-indigo-500" aria-hidden="true" />
                  <span className="text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">
                    CSV Output
                  </span>
                  {conversion?.ok && (
                    <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                      {conversion.rowCount.toLocaleString()} rows · {conversion.headers.length}{' '}
                      columns
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <CopyTextButton
                    text={conversion?.csvText ?? ''}
                    label="Copy CSV"
                    disabled={!conversion?.ok}
                  />
                  <button
                    type="button"
                    onClick={handleDownloadCsv}
                    disabled={!conversion?.ok}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-indigo-600 px-3 text-xs font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    Download CSV
                  </button>
                </div>
              </div>
              <textarea
                readOnly
                aria-label="Converted CSV output"
                rows={13}
                value={conversion?.ok ? conversion.csvText.replace(/^\uFEFF/, '') : ''}
                placeholder="Converted CSV text will appear here..."
                className="flex-1 rounded-xl border border-slate-200 bg-slate-50/70 p-3 font-mono text-xs text-slate-800 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
          </div>

          {/* Tabular Preview */}
          {conversion?.ok && conversion.headers.length > 0 && (
            <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900/70">
              <DataTablePreview
                caption="Converted Table Preview"
                headers={conversion.headers}
                rows={conversion.rows}
              />
            </div>
          )}
        </div>
      }
    />
  );
}
