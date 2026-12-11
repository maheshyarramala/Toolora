import { Download, FileSpreadsheet, Loader2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  CsvExportSafetyToggles,
  DataErrorBanner,
  DataWarningList,
} from '../../components/data/DataControlsBar';
import { DataTablePreview } from '../../components/data/DataTablePreview';
import { FileUploader } from '../../components/engine/FileUploader';
import { ToolWorkspace } from '../../components/engine/ToolWorkspace';
import { createCsvBlob } from '../../services/data/csvCoreService';
import {
  convertExcelSheetToCsv,
  EXCEL_FILE_VALIDATION_RULES,
  getExcelSheetStringMatrix,
  parseExcelWorkbook,
  type ParsedExcelWorkbook,
} from '../../services/data/excelService';
import { downloadBlob, formatFileSize, generateOutputFilename } from '../../services/fileService';
import { validateFiles } from '../../services/fileValidationService';
import type { FileValidationError, ValidatedFileItem } from '../../types/engine';
import type { ToolDefinition } from '../../types/tool';

export default function ExcelViewerTool({ tool }: { tool: ToolDefinition }) {
  const [files, setFiles] = useState<ValidatedFileItem[]>([]);
  const [validationErrors, setValidationErrors] = useState<FileValidationError[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [parseError, setParseError] = useState<string | null>(null);
  const [workbook, setWorkbook] = useState<ParsedExcelWorkbook | null>(null);
  const [activeSheetIndex, setActiveSheetIndex] = useState(0);
  const [valueMode, setValueMode] = useState<'values' | 'formulas'>('values');
  const [protectFormulaInjection, setProtectFormulaInjection] = useState(true);
  const [includeUtf8Bom, setIncludeUtf8Bom] = useState(true);

  const handleFilesSelected = async (incoming: FileList | File[]) => {
    setParseError(null);
    setValidationErrors([]);
    const list = Array.from(incoming).slice(0, 1);
    const result = await validateFiles(list, [], {
      ...EXCEL_FILE_VALIDATION_RULES,
      maxFiles: 1,
    });

    if (result.errors.length > 0) {
      setValidationErrors(result.errors);
      return;
    }

    const picked = result.accepted[0];
    if (!picked) return;

    setFiles([picked]);
    setIsLoading(true);
    try {
      const parsed = await parseExcelWorkbook(picked.file);
      setWorkbook(parsed);
      setActiveSheetIndex(0);
      setValueMode('values');
    } catch (err) {
      setWorkbook(null);
      setParseError(err instanceof Error ? err.message : 'Unable to inspect Excel file.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleClear = () => {
    setFiles([]);
    setWorkbook(null);
    setValidationErrors([]);
    setParseError(null);
    setActiveSheetIndex(0);
  };

  const activeSheet = workbook?.sheets[activeSheetIndex] ?? null;

  const matrix = useMemo(() => {
    if (!activeSheet) return [];
    return getExcelSheetStringMatrix(activeSheet, valueMode);
  }, [activeSheet, valueMode]);

  const formulaMatrix = useMemo(() => {
    if (!activeSheet) return undefined;
    return activeSheet.rows.map((row) => row.map((cell) => cell.formula));
  }, [activeSheet]);

  const handleExportActiveSheetCsv = () => {
    if (!workbook || !activeSheet) return;
    const converted = convertExcelSheetToCsv(activeSheet, {
      valueMode,
      protectFormulaInjection,
      includeUtf8Bom,
    });
    const fileName = generateOutputFilename(workbook.fileName, activeSheet.name, '.csv');
    downloadBlob(createCsvBlob(converted.csvText), fileName);
  };

  return (
    <ToolWorkspace
      tool={tool}
      workspaceOverride={
        <div className="space-y-5">
          <FileUploader
            files={files}
            multiple={false}
            validationRules={{ ...EXCEL_FILE_VALIDATION_RULES, maxFiles: 1 }}
            validationErrors={validationErrors}
            onFilesSelected={handleFilesSelected}
            onRemoveFile={handleClear}
            onClearAll={handleClear}
            title="Upload an Excel workbook (.xlsx or .xls)"
            description="Inspect multiple worksheets, search cells, sort columns, and export any sheet to CSV locally."
          />

          {isLoading && (
            <div className="flex items-center justify-center gap-2.5 rounded-xl border border-slate-200 bg-white px-4 py-8 text-sm font-medium text-slate-600 dark:border-slate-800 dark:bg-slate-900/70 dark:text-slate-300">
              <Loader2 className="h-4 w-4 animate-spin text-indigo-600" aria-hidden="true" />
              Loading Excel engine and parsing worksheets locally…
            </div>
          )}

          <DataErrorBanner message={parseError} />

          {workbook && activeSheet && (
            <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900/70">
              {/* Workbook Header */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <FileSpreadsheet className="h-5 w-5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                  <div>
                    <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {workbook.fileName}
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {formatFileSize(workbook.fileSizeBytes)} · {workbook.sheetNames.length}{' '}
                      {workbook.sheetNames.length === 1 ? 'worksheet' : 'worksheets'}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {activeSheet.hasFormulas && (
                    <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs dark:border-slate-800 dark:bg-slate-950">
                      <button
                        type="button"
                        onClick={() => setValueMode('values')}
                        className={`rounded-md px-2.5 py-1 font-semibold transition ${
                          valueMode === 'values'
                            ? 'bg-white text-indigo-600 shadow-xs dark:bg-slate-800 dark:text-indigo-400'
                            : 'text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        Values
                      </button>
                      <button
                        type="button"
                        onClick={() => setValueMode('formulas')}
                        className={`rounded-md px-2.5 py-1 font-semibold transition ${
                          valueMode === 'formulas'
                            ? 'bg-white text-indigo-600 shadow-xs dark:bg-slate-800 dark:text-indigo-400'
                            : 'text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        Formulas
                      </button>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={handleExportActiveSheetCsv}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 text-xs font-semibold text-white transition hover:bg-indigo-700"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    Export Sheet as CSV
                  </button>
                </div>
              </div>

              {/* Sheet Tabs */}
              <div
                role="tablist"
                aria-label="Excel worksheets"
                className="flex flex-wrap items-center gap-1.5 border-b border-slate-200 pb-3 dark:border-slate-800"
              >
                {workbook.sheets.map((sheet, idx) => {
                  const isActive = idx === activeSheetIndex;
                  return (
                    <button
                      key={sheet.name}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      onClick={() => setActiveSheetIndex(idx)}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                        isActive
                          ? 'border-indigo-500 bg-indigo-50 text-indigo-700 dark:border-indigo-500 dark:bg-indigo-950/60 dark:text-indigo-300'
                          : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400 dark:hover:bg-slate-900'
                      }`}
                    >
                      <span>{sheet.name}</span>
                      <span className="rounded bg-slate-200/70 px-1.5 py-0.5 text-[10px] font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                        {sheet.rowCount}×{sheet.columnCount}
                      </span>
                    </button>
                  );
                })}
              </div>

              <DataWarningList warnings={workbook.warnings} />

              <CsvExportSafetyToggles
                protectFormulaInjection={protectFormulaInjection}
                onToggleFormulaProtection={setProtectFormulaInjection}
                includeUtf8Bom={includeUtf8Bom}
                onToggleUtf8Bom={setIncludeUtf8Bom}
              />

              <DataTablePreview
                caption={`Worksheet: ${activeSheet.name}`}
                headers={activeSheet.headers}
                rows={matrix}
                cellFormulas={formulaMatrix}
                emptyMessage={`Worksheet "${activeSheet.name}" is empty.`}
              />
            </div>
          )}
        </div>
      }
    />
  );
}
