import { Archive, Download, Loader2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  CopyTextButton,
  CsvExportSafetyToggles,
  DataErrorBanner,
  DataWarningList,
  ResolvedDelimiterSelect,
} from '../../components/data/DataControlsBar';
import { DataTablePreview } from '../../components/data/DataTablePreview';
import { FileUploader } from '../../components/engine/FileUploader';
import { ToolWorkspace } from '../../components/engine/ToolWorkspace';
import {
  createCsvBlob,
  type ResolvedCsvDelimiter,
} from '../../services/data/csvCoreService';
import {
  convertExcelSheetsToOutputs,
  convertExcelSheetToCsv,
  EXCEL_FILE_VALIDATION_RULES,
  parseExcelWorkbook,
  type ParsedExcelWorkbook,
} from '../../services/data/excelService';
import {
  createZipFromOutputs,
  downloadBlob,
  generateOutputFilename,
} from '../../services/fileService';
import { validateFiles } from '../../services/fileValidationService';
import type { FileValidationError, ValidatedFileItem } from '../../types/engine';
import type { ToolDefinition } from '../../types/tool';

export default function ExcelToCsvTool({ tool }: { tool: ToolDefinition }) {
  const [files, setFiles] = useState<ValidatedFileItem[]>([]);
  const [validationErrors, setValidationErrors] = useState<FileValidationError[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isZipping, setIsZipping] = useState(false);
  const [parseError, setParseError] = useState<string | null>(null);
  const [workbook, setWorkbook] = useState<ParsedExcelWorkbook | null>(null);
  const [selectedSheetNames, setSelectedSheetNames] = useState<string[]>([]);
  const [previewSheetName, setPreviewSheetName] = useState<string>('');
  const [delimiter, setDelimiter] = useState<ResolvedCsvDelimiter>(',');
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
      setSelectedSheetNames(parsed.sheetNames);
      setPreviewSheetName(parsed.sheetNames[0] ?? '');
    } catch (err) {
      setWorkbook(null);
      setSelectedSheetNames([]);
      setPreviewSheetName('');
      setParseError(err instanceof Error ? err.message : 'Unable to parse Excel file.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleClear = () => {
    setFiles([]);
    setWorkbook(null);
    setSelectedSheetNames([]);
    setPreviewSheetName('');
    setValidationErrors([]);
    setParseError(null);
  };

  const toggleSheet = (sheetName: string) => {
    setSelectedSheetNames((prev) =>
      prev.includes(sheetName)
        ? prev.filter((name) => name !== sheetName)
        : [...prev, sheetName],
    );
  };

  const previewSheet = useMemo(() => {
    if (!workbook) return null;
    return (
      workbook.sheets.find((s) => s.name === previewSheetName) ?? workbook.sheets[0] ?? null
    );
  }, [workbook, previewSheetName]);

  const previewConversion = useMemo(() => {
    if (!previewSheet) return null;
    return convertExcelSheetToCsv(previewSheet, {
      delimiter,
      valueMode,
      protectFormulaInjection,
      includeUtf8Bom,
    });
  }, [previewSheet, delimiter, valueMode, protectFormulaInjection, includeUtf8Bom]);

  const handleDownloadSingleCsv = (sheetName: string) => {
    if (!workbook) return;
    const sheet = workbook.sheets.find((s) => s.name === sheetName);
    if (!sheet) return;
    const converted = convertExcelSheetToCsv(sheet, {
      delimiter,
      valueMode,
      protectFormulaInjection,
      includeUtf8Bom,
    });
    const fileName = generateOutputFilename(workbook.fileName, sheet.name, '.csv');
    downloadBlob(createCsvBlob(converted.csvText), fileName);
  };

  const handleDownloadSelectedZip = async () => {
    if (!workbook || selectedSheetNames.length === 0) return;
    setIsZipping(true);
    try {
      const outputs = convertExcelSheetsToOutputs(workbook, selectedSheetNames, {
        delimiter,
        valueMode,
        protectFormulaInjection,
        includeUtf8Bom,
      });
      const zipName = generateOutputFilename(workbook.fileName, 'csv-sheets', '.zip');
      const zip = await createZipFromOutputs(outputs, zipName);
      downloadBlob(zip.blob, zip.fileName);
    } finally {
      setIsZipping(false);
    }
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
            title="Upload an Excel workbook (.xlsx or .xls) to convert to CSV"
            description="Export a single worksheet as CSV or bundle multiple sheets into a single ZIP archive locally."
          />

          {isLoading && (
            <div className="flex items-center justify-center gap-2.5 rounded-xl border border-slate-200 bg-white px-4 py-8 text-sm font-medium text-slate-600 dark:border-slate-800 dark:bg-slate-900/70 dark:text-slate-300">
              <Loader2 className="h-4 w-4 animate-spin text-indigo-600" aria-hidden="true" />
              Parsing Excel workbook locally…
            </div>
          )}

          <DataErrorBanner message={parseError} />

          {workbook && (
            <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900/70">
              {/* Conversion Options */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-3">
                  <ResolvedDelimiterSelect
                    id="excel-to-csv-delimiter"
                    label="CSV delimiter"
                    value={delimiter}
                    onChange={setDelimiter}
                  />

                  <div className="flex items-center gap-2">
                    <label
                      htmlFor="excel-to-csv-mode"
                      className="text-xs font-semibold text-slate-700 dark:text-slate-300"
                    >
                      Cell content
                    </label>
                    <select
                      id="excel-to-csv-mode"
                      value={valueMode}
                      onChange={(e) => setValueMode(e.target.value as 'values' | 'formulas')}
                      className="min-h-[36px] rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                    >
                      <option value="values">Evaluated values</option>
                      <option value="formulas">Raw formulas where present</option>
                    </select>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {previewSheet && (
                    <button
                      type="button"
                      onClick={() => handleDownloadSingleCsv(previewSheet.name)}
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                    >
                      <Download className="h-3.5 w-3.5" aria-hidden="true" />
                      Download &quot;{previewSheet.name}&quot; CSV
                    </button>
                  )}

                  {workbook.sheets.length > 1 && (
                    <button
                      type="button"
                      disabled={selectedSheetNames.length === 0 || isZipping}
                      onClick={() => void handleDownloadSelectedZip()}
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 text-xs font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <Archive className="h-3.5 w-3.5" aria-hidden="true" />
                      {isZipping
                        ? 'Building ZIP…'
                        : `Download ${selectedSheetNames.length} ${
                            selectedSheetNames.length === 1 ? 'Sheet' : 'Sheets'
                          } as ZIP`}
                    </button>
                  )}
                </div>
              </div>

              <CsvExportSafetyToggles
                protectFormulaInjection={protectFormulaInjection}
                onToggleFormulaProtection={setProtectFormulaInjection}
                includeUtf8Bom={includeUtf8Bom}
                onToggleUtf8Bom={setIncludeUtf8Bom}
                protectedCellCount={previewConversion?.protectedFormulaCells}
              />

              <DataWarningList
                warnings={[
                  ...workbook.warnings,
                  'Formatted Excel dates and custom number formats are exported using their displayed cell text.',
                ]}
              />

              {/* Worksheet Picker */}
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-slate-700 dark:text-slate-300">
                    Worksheets ({selectedSheetNames.length} / {workbook.sheets.length} selected for export)
                  </span>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setSelectedSheetNames(workbook.sheetNames)}
                      className="font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
                    >
                      Select all
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedSheetNames([])}
                      className="font-semibold text-slate-500 hover:underline dark:text-slate-400"
                    >
                      Clear selection
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {workbook.sheets.map((sheet) => {
                    const checked = selectedSheetNames.includes(sheet.name);
                    const isPreview = previewSheet?.name === sheet.name;
                    return (
                      <div
                        key={sheet.name}
                        className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs transition ${
                          isPreview
                            ? 'border-indigo-500 bg-indigo-50/70 dark:border-indigo-500 dark:bg-indigo-950/40'
                            : 'border-slate-200 bg-slate-50/60 dark:border-slate-800 dark:bg-slate-950/40'
                        }`}
                      >
                        <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleSheet(sheet.name)}
                            className="h-3.5 w-3.5 rounded border-slate-300 text-indigo-600"
                          />
                          <span className="truncate font-semibold text-slate-800 dark:text-slate-100">
                            {sheet.name}
                          </span>
                          <span className="shrink-0 text-[11px] text-slate-500 dark:text-slate-400">
                            ({sheet.rowCount}×{sheet.columnCount})
                          </span>
                        </label>
                        <div className="flex shrink-0 items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setPreviewSheetName(sheet.name)}
                            className="rounded px-2 py-1 text-[11px] font-semibold text-indigo-600 hover:bg-indigo-100/70 dark:text-indigo-400 dark:hover:bg-indigo-950"
                          >
                            Preview
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDownloadSingleCsv(sheet.name)}
                            title={`Download ${sheet.name} as CSV`}
                            aria-label={`Download ${sheet.name} as CSV`}
                            className="rounded p-1 text-slate-500 hover:bg-slate-200/70 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
                          >
                            <Download className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* CSV Text + Table Preview */}
              {previewSheet && previewConversion && (
                <div className="space-y-4 border-t border-slate-200 pt-4 dark:border-slate-800">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      CSV Preview — {previewSheet.name}
                    </span>
                    <CopyTextButton
                      text={previewConversion.csvText}
                      label="Copy Sheet CSV"
                    />
                  </div>
                  <textarea
                    readOnly
                    rows={7}
                    aria-label="Converted CSV preview"
                    value={previewConversion.csvText.replace(/^\uFEFF/, '')}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/70 p-3 font-mono text-xs text-slate-800 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                  <DataTablePreview
                    caption={`Preview rows — ${previewSheet.name}`}
                    headers={previewConversion.headers}
                    rows={previewConversion.rows}
                  />
                </div>
              )}
            </div>
          )}
        </div>
      }
    />
  );
}
