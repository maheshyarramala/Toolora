import {
  CheckCircle2,
  Download,
  Plus,
  ShieldAlert,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { useMemo, useRef, useState, type ChangeEvent } from 'react';
import {
  CsvExportSafetyToggles,
  DataErrorBanner,
  DelimiterSelect,
} from '../../components/data/DataControlsBar';
import { DataTablePreview } from '../../components/data/DataTablePreview';
import { ToolWorkspace } from '../../components/engine/ToolWorkspace';
import {
  createCsvBlob,
  parseCsvText,
  SAMPLE_CSV_VALIDATION,
  validateAndReadCsvFile,
  type CsvDelimiterOption,
  type ParsedCsvTable,
} from '../../services/data/csvCoreService';
import {
  buildInvalidRowsCsv,
  buildValidationReportCsv,
  buildValidationReportJson,
  validateDataset,
  VALIDATION_RULE_LABELS,
  type CellValidationError,
  type ColumnValidationRule,
  type PhoneCountryPreset,
  type ValidationRuleType,
} from '../../services/data/dataValidatorService';
import { downloadBlob, generateOutputFilename } from '../../services/fileService';
import type { ToolDefinition } from '../../types/tool';

const RULE_TYPES_WITH_THRESHOLD = new Set<ValidationRuleType>([
  'min-value',
  'max-value',
  'min-length',
  'max-length',
]);

function makeSampleRules(headers: string[]): ColumnValidationRule[] {
  const findCol = (name: string) => headers.findIndex((h) => h.toLowerCase() === name);
  const rules: ColumnValidationRule[] = [];

  const idIdx = findCol('account_id');
  if (idIdx >= 0) {
    rules.push({ id: 'r-id-req', columnIndex: idIdx, type: 'required' });
    rules.push({ id: 'r-id-uniq', columnIndex: idIdx, type: 'unique' });
  }
  const nameIdx = findCol('full_name');
  if (nameIdx >= 0) {
    rules.push({ id: 'r-name-req', columnIndex: nameIdx, type: 'required' });
  }
  const emailIdx = findCol('email');
  if (emailIdx >= 0) {
    rules.push({ id: 'r-email', columnIndex: emailIdx, type: 'email' });
  }
  const phoneIdx = findCol('phone');
  if (phoneIdx >= 0) {
    rules.push({
      id: 'r-phone',
      columnIndex: phoneIdx,
      type: 'phone',
      phoneCountry: 'international',
    });
  }
  const ageIdx = findCol('age');
  if (ageIdx >= 0) {
    rules.push({ id: 'r-age-int', columnIndex: ageIdx, type: 'integer' });
    rules.push({ id: 'r-age-min', columnIndex: ageIdx, type: 'min-value', threshold: 18 });
  }
  const dateIdx = findCol('signup_date');
  if (dateIdx >= 0) {
    rules.push({ id: 'r-date', columnIndex: dateIdx, type: 'date' });
  }
  const tierIdx = findCol('tier');
  if (tierIdx >= 0) {
    rules.push({
      id: 'r-tier',
      columnIndex: tierIdx,
      type: 'allowed-values',
      allowedValues: ['free', 'pro', 'enterprise'],
      caseSensitive: false,
    });
  }
  return rules;
}

export default function DataValidatorTool({ tool }: { tool: ToolDefinition }) {
  const [rawCsv, setRawCsv] = useState('');
  const [sourceName, setSourceName] = useState('dataset.csv');
  const [delimiter, setDelimiter] = useState<CsvDelimiterOption>('auto');
  const [table, setTable] = useState<ParsedCsvTable | null>(null);
  const [rules, setRules] = useState<ColumnValidationRule[]>([]);
  const [onlyInvalidRows, setOnlyInvalidRows] = useState(false);
  const [protectFormulaInjection, setProtectFormulaInjection] = useState(true);
  const [includeUtf8Bom, setIncludeUtf8Bom] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Rule builder form state
  const [draftColIndex, setDraftColIndex] = useState(0);
  const [draftRuleType, setDraftRuleType] = useState<ValidationRuleType>('required');
  const [draftThreshold, setDraftThreshold] = useState('0');
  const [draftPhoneCountry, setDraftPhoneCountry] = useState<PhoneCountryPreset>('international');
  const [draftAllowedValues, setDraftAllowedValues] = useState('');
  const [draftCaseSensitive, setDraftCaseSensitive] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const loadCsv = (
    text: string,
    fileName: string,
    delim: CsvDelimiterOption = delimiter,
    withSampleRules = false,
  ) => {
    setErrorMessage(null);
    const parsed = parseCsvText(text, { delimiter: delim, hasHeaderRow: true });
    if (parsed.headers.length === 0) {
      setTable(null);
      setRules([]);
      setErrorMessage('No CSV columns were detected.');
      return;
    }
    setRawCsv(text);
    setSourceName(fileName);
    setTable(parsed);
    setDraftColIndex(0);
    setOnlyInvalidRows(false);
    setRules(withSampleRules ? makeSampleRules(parsed.headers) : []);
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

  const handleAddRule = () => {
    if (!table) return;
    const rule: ColumnValidationRule = {
      id: `rule-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      columnIndex: Math.min(draftColIndex, table.headers.length - 1),
      type: draftRuleType,
    };

    if (RULE_TYPES_WITH_THRESHOLD.has(draftRuleType)) {
      const parsedNum = Number(draftThreshold);
      if (!Number.isFinite(parsedNum)) {
        setErrorMessage('Enter a valid numeric threshold for this rule.');
        return;
      }
      rule.threshold = parsedNum;
    } else if (draftRuleType === 'phone') {
      rule.phoneCountry = draftPhoneCountry;
    } else if (draftRuleType === 'allowed-values') {
      const values = draftAllowedValues
        .split(',')
        .map((v) => v.trim())
        .filter(Boolean);
      if (values.length === 0) {
        setErrorMessage('Enter at least one comma-separated allowed value.');
        return;
      }
      rule.allowedValues = values;
      rule.caseSensitive = draftCaseSensitive;
    } else if (draftRuleType === 'unique') {
      rule.caseSensitive = draftCaseSensitive;
    }

    setErrorMessage(null);
    setRules((prev) => [...prev, rule]);
  };

  const handleRemoveRule = (ruleId: string) => {
    setRules((prev) => prev.filter((r) => r.id !== ruleId));
  };

  const summary = useMemo(() => {
    if (!table) return null;
    return validateDataset(table.headers, table.rows, rules);
  }, [table, rules]);

  const validationErrorsByRow = useMemo(() => {
    if (!summary) return undefined;
    const map: Record<number, Record<number, CellValidationError>> = {};
    for (const rowRes of summary.rowResults) {
      if (!rowRes.valid) {
        map[rowRes.rowIndex] = rowRes.cellErrors;
      }
    }
    return map;
  }, [summary]);

  const handleDownloadInvalidRows = () => {
    if (!table || !summary || summary.invalidRowCount === 0) return;
    const csv = buildInvalidRowsCsv(table.headers, table.rows, summary, {
      delimiter: table.delimiter,
      protectFormulaInjection,
      includeUtf8Bom,
    });
    const fileName = generateOutputFilename(sourceName, 'invalid-rows', '.csv');
    downloadBlob(createCsvBlob(csv), fileName);
  };

  const handleDownloadReportCsv = () => {
    if (!summary) return;
    const csv = buildValidationReportCsv(summary, {
      protectFormulaInjection,
      includeUtf8Bom,
    });
    const fileName = generateOutputFilename(sourceName, 'validation-report', '.csv');
    downloadBlob(createCsvBlob(csv), fileName);
  };

  const handleDownloadReportJson = () => {
    if (!table || !summary) return;
    const json = buildValidationReportJson(summary, rules, table.headers);
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const fileName = generateOutputFilename(sourceName, 'validation-report', '.json');
    downloadBlob(blob, fileName);
  };

  return (
    <ToolWorkspace
      tool={tool}
      workspaceOverride={
        <div className="space-y-5">
          {/* Upload / Paste Header */}
          <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900/70">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <DelimiterSelect
                id="validator-delimiter"
                value={delimiter}
                onChange={(next) => {
                  setDelimiter(next);
                  if (rawCsv.trim()) {
                    loadCsv(rawCsv, sourceName, next, false);
                  }
                }}
              />

              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".csv,.tsv,.txt,text/csv,text/plain"
                  onChange={(e) => void handleFileChange(e)}
                  className="sr-only"
                  aria-label="Upload CSV file to validate"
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
                  onClick={() =>
                    loadCsv(SAMPLE_CSV_VALIDATION, 'accounts-sample.csv', ',', true)
                  }
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-3 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-100 dark:border-indigo-900/60 dark:bg-indigo-950/50 dark:text-indigo-300"
                >
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  Load Example &amp; Rules
                </button>
                {table && (
                  <button
                    type="button"
                    onClick={() => {
                      setRawCsv('');
                      setTable(null);
                      setRules([]);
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
                <label htmlFor="validator-paste-input" className="sr-only">
                  Paste CSV dataset
                </label>
                <textarea
                  id="validator-paste-input"
                  rows={5}
                  value={rawCsv}
                  onChange={(e) => setRawCsv(e.target.value)}
                  placeholder="Paste CSV text here or upload a CSV file above to validate columns..."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/70 p-3 font-mono text-xs text-slate-800 focus:border-indigo-500 focus:bg-white focus:text-slate-900 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:focus:border-indigo-400 dark:focus:bg-slate-900 dark:focus:text-slate-100"
                />
                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={!rawCsv.trim()}
                    onClick={() => loadCsv(rawCsv, 'pasted-dataset.csv')}
                    className="inline-flex min-h-[36px] items-center rounded-lg bg-indigo-600 px-4 text-xs font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Load Dataset
                  </button>
                </div>
              </div>
            )}
          </div>

          <DataErrorBanner message={errorMessage} />

          {/* Rule Builder */}
          {table && (
            <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900/70">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">
                  Column Validation Rules (Original data is never modified)
                </h2>
                {rules.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setRules([])}
                    className="text-xs font-semibold text-rose-600 hover:underline dark:text-rose-400"
                  >
                    Clear all rules
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-end gap-2.5">
                <div className="flex flex-col gap-1">
                  <label
                    htmlFor="validator-col-select"
                    className="text-[11px] font-semibold text-slate-600 dark:text-slate-400"
                  >
                    Column
                  </label>
                  <select
                    id="validator-col-select"
                    value={draftColIndex}
                    onChange={(e) => setDraftColIndex(Number(e.target.value))}
                    className="min-h-[36px] rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  >
                    {table.headers.map((header, idx) => (
                      <option key={`col-opt-${idx}`} value={idx}>
                        {header}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex flex-col gap-1">
                  <label
                    htmlFor="validator-rule-select"
                    className="text-[11px] font-semibold text-slate-600 dark:text-slate-400"
                  >
                    Rule
                  </label>
                  <select
                    id="validator-rule-select"
                    value={draftRuleType}
                    onChange={(e) => setDraftRuleType(e.target.value as ValidationRuleType)}
                    className="min-h-[36px] rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  >
                    {(Object.keys(VALIDATION_RULE_LABELS) as ValidationRuleType[]).map((type) => (
                      <option key={type} value={type}>
                        {VALIDATION_RULE_LABELS[type]}
                      </option>
                    ))}
                  </select>
                </div>

                {RULE_TYPES_WITH_THRESHOLD.has(draftRuleType) && (
                  <div className="flex flex-col gap-1">
                    <label
                      htmlFor="validator-threshold"
                      className="text-[11px] font-semibold text-slate-600 dark:text-slate-400"
                    >
                      Threshold
                    </label>
                    <input
                      id="validator-threshold"
                      type="number"
                      value={draftThreshold}
                      onChange={(e) => setDraftThreshold(e.target.value)}
                      className="min-h-[36px] w-28 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                    />
                  </div>
                )}

                {draftRuleType === 'phone' && (
                  <div className="flex flex-col gap-1">
                    <label
                      htmlFor="validator-phone-country"
                      className="text-[11px] font-semibold text-slate-600 dark:text-slate-400"
                    >
                      Country format
                    </label>
                    <select
                      id="validator-phone-country"
                      value={draftPhoneCountry}
                      onChange={(e) => setDraftPhoneCountry(e.target.value as PhoneCountryPreset)}
                      className="min-h-[36px] rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                    >
                      <option value="international">International (7–15 digits)</option>
                      <option value="IN">India (+91 / 10 digits)</option>
                      <option value="US">United States / Canada (+1 / 10 digits)</option>
                      <option value="UK">United Kingdom (+44 / 0…)</option>
                    </select>
                  </div>
                )}

                {draftRuleType === 'allowed-values' && (
                  <div className="flex flex-col gap-1">
                    <label
                      htmlFor="validator-allowed-values"
                      className="text-[11px] font-semibold text-slate-600 dark:text-slate-400"
                    >
                      Allowed values (comma-separated)
                    </label>
                    <input
                      id="validator-allowed-values"
                      type="text"
                      value={draftAllowedValues}
                      onChange={(e) => setDraftAllowedValues(e.target.value)}
                      placeholder="free, pro, enterprise"
                      className="min-h-[36px] w-56 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                    />
                  </div>
                )}

                {(draftRuleType === 'allowed-values' || draftRuleType === 'unique') && (
                  <label className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-300">
                    <input
                      type="checkbox"
                      checked={draftCaseSensitive}
                      onChange={(e) => setDraftCaseSensitive(e.target.checked)}
                      className="h-3.5 w-3.5 rounded border-slate-300 text-indigo-600"
                    />
                    Case-sensitive
                  </label>
                )}

                <button
                  type="button"
                  onClick={handleAddRule}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 text-xs font-semibold text-white transition hover:bg-indigo-700"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  Add Rule
                </button>
              </div>

              {/* Active Rules List */}
              {rules.length === 0 ? (
                <p className="rounded-lg bg-slate-50 px-3 py-2.5 text-xs text-slate-500 dark:bg-slate-950/60 dark:text-slate-400">
                  No rules configured yet. Add one or more column rules above to inspect row validity.
                </p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {rules.map((rule) => {
                    const colName = table.headers[rule.columnIndex] ?? `column_${rule.columnIndex + 1}`;
                    let detail = '';
                    if (typeof rule.threshold === 'number') detail = ` (${rule.threshold})`;
                    else if (rule.phoneCountry) detail = ` (${rule.phoneCountry})`;
                    else if (rule.allowedValues?.length) {
                      detail = ` [${rule.allowedValues.join(', ')}]`;
                    }
                    return (
                      <span
                        key={rule.id}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50/80 px-2.5 py-1 text-xs font-medium text-indigo-900 dark:border-indigo-900/60 dark:bg-indigo-950/50 dark:text-indigo-200"
                      >
                        <span className="font-mono font-semibold">{colName}</span>
                        <span>→ {rule.type}{detail}</span>
                        <button
                          type="button"
                          onClick={() => handleRemoveRule(rule.id)}
                          aria-label={`Remove ${rule.type} rule on ${colName}`}
                          className="rounded p-0.5 text-indigo-500 hover:bg-indigo-200/70 hover:text-indigo-900 dark:hover:bg-indigo-900"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </span>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Summary Metrics & Export Controls */}
          {table && summary && (
            <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900/70">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-950/50">
                  <div className="text-[11px] font-semibold uppercase text-slate-500 dark:text-slate-400">
                    Rows Checked
                  </div>
                  <div className="mt-1 font-mono text-xl font-bold text-slate-900 dark:text-slate-100">
                    {summary.totalRowsChecked.toLocaleString()}
                  </div>
                </div>
                <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-3 dark:border-emerald-900/60 dark:bg-emerald-950/30">
                  <div className="flex items-center gap-1 text-[11px] font-semibold uppercase text-emerald-700 dark:text-emerald-400">
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Valid Rows
                  </div>
                  <div className="mt-1 font-mono text-xl font-bold text-emerald-800 dark:text-emerald-300">
                    {summary.validRowCount.toLocaleString()}
                  </div>
                </div>
                <div className="rounded-lg border border-rose-200 bg-rose-50/70 p-3 dark:border-rose-900/60 dark:bg-rose-950/30">
                  <div className="flex items-center gap-1 text-[11px] font-semibold uppercase text-rose-700 dark:text-rose-400">
                    <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
                    Invalid Rows
                  </div>
                  <div className="mt-1 font-mono text-xl font-bold text-rose-800 dark:text-rose-300">
                    {summary.invalidRowCount.toLocaleString()}
                  </div>
                </div>
                <div className="rounded-lg border border-amber-200 bg-amber-50/70 p-3 dark:border-amber-900/60 dark:bg-amber-950/30">
                  <div className="text-[11px] font-semibold uppercase text-amber-700 dark:text-amber-400">
                    Total Errors
                  </div>
                  <div className="mt-1 font-mono text-xl font-bold text-amber-800 dark:text-amber-300">
                    {summary.totalErrors.toLocaleString()}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <CsvExportSafetyToggles
                  protectFormulaInjection={protectFormulaInjection}
                  onToggleFormulaProtection={setProtectFormulaInjection}
                  includeUtf8Bom={includeUtf8Bom}
                  onToggleUtf8Bom={setIncludeUtf8Bom}
                />

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={summary.invalidRowCount === 0}
                    onClick={handleDownloadInvalidRows}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 text-xs font-semibold text-rose-700 transition hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-40 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-300"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    Download Invalid Rows (CSV)
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadReportCsv}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    Report (CSV)
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadReportJson}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 text-xs font-semibold text-white transition hover:bg-indigo-700"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    Report (JSON)
                  </button>
                </div>
              </div>

              <DataTablePreview
                caption="Validation Results Grid"
                headers={table.headers}
                rows={table.rows}
                validationErrorsByRow={validationErrorsByRow}
                onlyInvalidRows={onlyInvalidRows}
                onToggleOnlyInvalidRows={setOnlyInvalidRows}
              />
            </div>
          )}
        </div>
      }
    />
  );
}
