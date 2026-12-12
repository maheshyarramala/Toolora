import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Download,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { useMemo, useRef, useState, type ChangeEvent } from 'react';
import {
  CopyTextButton,
  CsvExportSafetyToggles,
  DataErrorBanner,
  DelimiterSelect,
  ResolvedDelimiterSelect,
} from '../../components/data/DataControlsBar';
import { DataTablePreview } from '../../components/data/DataTablePreview';
import { ToolWorkspace } from '../../components/engine/ToolWorkspace';
import {
  createCsvBlob,
  parseCsvText,
  SAMPLE_CSV_EMPLOYEES,
  validateAndReadCsvFile,
  type CsvDelimiterOption,
  type ParsedCsvTable,
  type ResolvedCsvDelimiter,
} from '../../services/data/csvCoreService';
import {
  extractCsvColumns,
  type ColumnExtractionItem,
  type EmptyRowFilterMode,
} from '../../services/data/csvOperationsService';
import { downloadBlob, generateOutputFilename } from '../../services/fileService';
import type { ToolDefinition } from '../../types/tool';

export default function CsvColumnExtractorTool({ tool }: { tool: ToolDefinition }) {
  const [rawCsv, setRawCsv] = useState('');
  const [sourceName, setSourceName] = useState('data.csv');
  const [inputDelimiter, setInputDelimiter] = useState<CsvDelimiterOption>('auto');
  const [outputDelimiter, setOutputDelimiter] = useState<ResolvedCsvDelimiter>(',');
  const [table, setTable] = useState<ParsedCsvTable | null>(null);
  const [selectedColumns, setSelectedColumns] = useState<ColumnExtractionItem[]>([]);
  const [filterEmptyMode, setFilterEmptyMode] = useState<EmptyRowFilterMode>('none');
  const [removeDuplicates, setRemoveDuplicates] = useState(false);
  const [protectFormulaInjection, setProtectFormulaInjection] = useState(true);
  const [includeUtf8Bom, setIncludeUtf8Bom] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const loadCsv = (text: string, name: string, delim: CsvDelimiterOption = inputDelimiter) => {
    setErrorMessage(null);
    const parsed = parseCsvText(text, { delimiter: delim, hasHeaderRow: true });
    if (parsed.headers.length === 0) {
      setTable(null);
      setSelectedColumns([]);
      setErrorMessage('No CSV columns were detected.');
      return;
    }
    setRawCsv(text);
    setSourceName(name);
    setTable(parsed);
    setOutputDelimiter(parsed.delimiter);
    setSelectedColumns(
      parsed.headers.map((header, idx) => ({
        sourceIndex: idx,
        originalName: header,
        outputName: header,
      })),
    );
  };

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setErrorMessage(null);
    const read = await validateAndReadCsvFile(file);
    if (!read.ok) {
      setErrorMessage(read.error);
      return;
    }
    loadCsv(read.text, read.fileName);
  };

  const toggleSourceColumn = (sourceIndex: number, originalName: string) => {
    setSelectedColumns((prev) => {
      const exists = prev.some((item) => item.sourceIndex === sourceIndex);
      if (exists) {
        return prev.filter((item) => item.sourceIndex !== sourceIndex);
      }
      return [...prev, { sourceIndex, originalName, outputName: originalName }];
    });
  };

  const moveSelectedColumn = (fromIdx: number, toIdx: number) => {
    if (toIdx < 0 || toIdx >= selectedColumns.length) return;
    setSelectedColumns((prev) => {
      const next = [...prev];
      const [moved] = next.splice(fromIdx, 1);
      next.splice(toIdx, 0, moved);
      return next;
    });
  };

  const renameSelectedColumn = (sourceIndex: number, nextName: string) => {
    setSelectedColumns((prev) =>
      prev.map((col) =>
        col.sourceIndex === sourceIndex ? { ...col, outputName: nextName } : col,
      ),
    );
  };

  const extracted = useMemo(() => {
    if (!table) return null;
    return extractCsvColumns(table, {
      columns: selectedColumns,
      removeDuplicates,
      filterEmptyMode,
      delimiter: outputDelimiter,
      protectFormulaInjection,
      includeUtf8Bom,
    });
  }, [
    table,
    selectedColumns,
    removeDuplicates,
    filterEmptyMode,
    outputDelimiter,
    protectFormulaInjection,
    includeUtf8Bom,
  ]);

  const handleDownload = () => {
    if (!extracted?.ok || !extracted.csvText) return;
    const fileName = generateOutputFilename(sourceName, 'extracted-columns', '.csv');
    downloadBlob(createCsvBlob(extracted.csvText), fileName);
  };

  return (
    <ToolWorkspace
      tool={tool}
      workspaceOverride={
        <div className="space-y-5">
          {/* Source Bar */}
          <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900/70">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3">
                <DelimiterSelect
                  id="extractor-input-delimiter"
                  label="Input delimiter"
                  value={inputDelimiter}
                  onChange={(next) => {
                    setInputDelimiter(next);
                    if (rawCsv.trim()) {
                      loadCsv(rawCsv, sourceName, next);
                    }
                  }}
                />
                <ResolvedDelimiterSelect
                  id="extractor-output-delimiter"
                  label="Output delimiter"
                  value={outputDelimiter}
                  onChange={setOutputDelimiter}
                />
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
                  onClick={() => loadCsv(SAMPLE_CSV_EMPLOYEES, 'employees-sample.csv')}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-3 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-100 dark:border-indigo-900/60 dark:bg-indigo-950/50 dark:text-indigo-300"
                >
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  Load Example
                </button>
                {table && (
                  <button
                    type="button"
                    onClick={() => {
                      setRawCsv('');
                      setTable(null);
                      setSelectedColumns([]);
                      setErrorMessage(null);
                    }}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Clear
                  </button>
                )}
              </div>
            </div>

            {!table && (
              <div className="space-y-2">
                <label htmlFor="extractor-paste-input" className="sr-only">
                  Paste CSV text
                </label>
                <textarea
                  id="extractor-paste-input"
                  rows={5}
                  value={rawCsv}
                  onChange={(e) => setRawCsv(e.target.value)}
                  placeholder="Paste CSV text here or upload a CSV file above..."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/70 p-3 font-mono text-xs text-slate-800 focus:border-indigo-500 focus:bg-white focus:text-slate-900 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:focus:border-indigo-400 dark:focus:bg-slate-900 dark:focus:text-slate-100"
                />
                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={!rawCsv.trim()}
                    onClick={() => loadCsv(rawCsv, 'pasted-data.csv')}
                    className="inline-flex min-h-[36px] items-center rounded-lg bg-indigo-600 px-4 text-xs font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Load CSV Columns
                  </button>
                </div>
              </div>
            )}
          </div>

          <DataErrorBanner message={errorMessage} />

          {/* Column Selection & Ordering */}
          {table && (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {/* Available Columns Checklist */}
              <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900/70">
                <div className="flex items-center justify-between text-xs">
                  <h2 className="font-semibold text-slate-800 dark:text-slate-100">
                    1. Choose Columns ({selectedColumns.length} / {table.headers.length} selected)
                  </h2>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setSelectedColumns(
                          table.headers.map((header, idx) => ({
                            sourceIndex: idx,
                            originalName: header,
                            outputName: header,
                          })),
                        )
                      }
                      className="font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
                    >
                      Select all
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedColumns([])}
                      className="font-semibold text-slate-500 hover:underline dark:text-slate-400"
                    >
                      Deselect all
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  {table.headers.map((header, idx) => {
                    const checked = selectedColumns.some((c) => c.sourceIndex === idx);
                    return (
                      <label
                        key={`src-col-${idx}`}
                        className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
                          checked
                            ? 'border-indigo-400 bg-indigo-50 text-indigo-800 dark:border-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-200'
                            : 'border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleSourceColumn(idx, header)}
                          className="h-3.5 w-3.5 rounded border-slate-300 text-indigo-600"
                        />
                        <span className="font-mono">{header}</span>
                      </label>
                    );
                  })}
                </div>

                {/* Row Filtering & Deduplication */}
                <div className="space-y-2.5 border-t border-slate-100 pt-3 dark:border-slate-800">
                  <div className="flex flex-wrap items-center gap-2">
                    <label
                      htmlFor="extractor-empty-filter"
                      className="text-xs font-semibold text-slate-700 dark:text-slate-300"
                    >
                      Empty rows
                    </label>
                    <select
                      id="extractor-empty-filter"
                      value={filterEmptyMode}
                      onChange={(e) => setFilterEmptyMode(e.target.value as EmptyRowFilterMode)}
                      className="min-h-[34px] rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                    >
                      <option value="none">Keep all rows</option>
                      <option value="all-empty">Drop rows where all extracted cells are empty</option>
                      <option value="any-empty">Drop rows where any extracted cell is empty</option>
                    </select>
                  </div>

                  <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300">
                    <input
                      type="checkbox"
                      checked={removeDuplicates}
                      onChange={(e) => setRemoveDuplicates(e.target.checked)}
                      className="h-4 w-4 rounded border-slate-300 text-indigo-600"
                    />
                    Remove duplicate extracted rows
                  </label>

                  {extracted?.ok && extracted.duplicateCountDetected > 0 && (
                    <div
                      role="status"
                      className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200"
                    >
                      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" aria-hidden="true" />
                      <span>
                        {removeDuplicates
                          ? `${extracted.duplicateCountRemoved} duplicate ${
                              extracted.duplicateCountRemoved === 1 ? 'row' : 'rows'
                            } excluded from the extracted CSV.`
                          : `${extracted.duplicateCountDetected} duplicate ${
                              extracted.duplicateCountDetected === 1 ? 'row' : 'rows'
                            } detected in the extracted column subset (currently preserved).`}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {/* Order & Rename Output Columns */}
              <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900/70">
                <h2 className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                  2. Order &amp; Rename Output Headers
                </h2>
                {selectedColumns.length === 0 ? (
                  <p className="py-6 text-center text-xs text-slate-500 dark:text-slate-400">
                    Select at least one column on the left to configure its output order and name.
                  </p>
                ) : (
                  <ul className="max-h-60 space-y-2 overflow-y-auto pr-1">
                    {selectedColumns.map((col, idx) => (
                      <li
                        key={`sel-${col.sourceIndex}`}
                        className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50/70 px-2.5 py-1.5 text-xs dark:border-slate-800 dark:bg-slate-950/50"
                      >
                        <span className="w-5 text-center font-mono text-[11px] text-slate-400">
                          {idx + 1}
                        </span>
                        <input
                          type="text"
                          value={col.outputName}
                          onChange={(e) => renameSelectedColumn(col.sourceIndex, e.target.value)}
                          aria-label={`Output name for column ${col.originalName}`}
                          className="min-h-[30px] flex-1 rounded border border-slate-200 bg-white px-2 font-mono text-xs text-slate-800 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                        />
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => moveSelectedColumn(idx, idx - 1)}
                          aria-label={`Move ${col.outputName} up`}
                          className="rounded p-1 text-slate-500 hover:bg-slate-200/70 disabled:opacity-30 dark:hover:bg-slate-800"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === selectedColumns.length - 1}
                          onClick={() => moveSelectedColumn(idx, idx + 1)}
                          aria-label={`Move ${col.outputName} down`}
                          className="rounded p-1 text-slate-500 hover:bg-slate-200/70 disabled:opacity-30 dark:hover:bg-slate-800"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}

          {/* Extracted Output Preview */}
          {extracted && !extracted.ok && <DataErrorBanner message={extracted.error ?? null} />}

          {extracted?.ok && (
            <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900/70">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="rounded-md bg-emerald-50 px-2.5 py-1 font-semibold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                    Extracted: {extracted.outputRowCount.toLocaleString()} rows ·{' '}
                    {extracted.headers.length} columns
                  </span>
                  {extracted.emptyRowsFiltered > 0 && (
                    <span className="text-slate-500 dark:text-slate-400">
                      ({extracted.emptyRowsFiltered} empty rows filtered)
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <CopyTextButton text={extracted.csvText} label="Copy Extracted CSV" />
                  <button
                    type="button"
                    onClick={handleDownload}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 text-xs font-semibold text-white transition hover:bg-indigo-700"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    Download Extracted CSV
                  </button>
                </div>
              </div>

              <CsvExportSafetyToggles
                protectFormulaInjection={protectFormulaInjection}
                onToggleFormulaProtection={setProtectFormulaInjection}
                includeUtf8Bom={includeUtf8Bom}
                onToggleUtf8Bom={setIncludeUtf8Bom}
                protectedCellCount={extracted.protectedFormulaCells}
              />

              <DataTablePreview
                caption="Extracted CSV Preview"
                headers={extracted.headers}
                rows={extracted.rows}
              />
            </div>
          )}
        </div>
      }
    />
  );
}
