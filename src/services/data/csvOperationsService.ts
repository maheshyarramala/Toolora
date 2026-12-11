import {
  countFormulaTriggerCells,
  serializeCsv,
  type ParsedCsvTable,
  type ResolvedCsvDelimiter,
} from './csvCoreService';

export interface NamedCsvDataset {
  id: string;
  fileName: string;
  table: ParsedCsvTable;
}

export type CsvMergeMode = 'strict' | 'flexible';

export interface CsvMergeOptions {
  mode: CsvMergeMode;
  ignoreHeaderCase?: boolean;
  removeDuplicates?: boolean;
  delimiter?: ResolvedCsvDelimiter;
  protectFormulaInjection?: boolean;
  includeUtf8Bom?: boolean;
}

export interface CsvMergeSourceSummary {
  id: string;
  fileName: string;
  rowCount: number;
  columnCount: number;
}

export interface CsvMergeResult {
  ok: boolean;
  error?: string;
  headers: string[];
  rows: string[][];
  csvText: string;
  sourceSummaries: CsvMergeSourceSummary[];
  totalInputRows: number;
  mergedRowCount: number;
  duplicateCountRemoved: number;
  duplicateCountDetected: number;
  protectedFormulaCells: number;
  warnings: string[];
}

export interface ColumnExtractionItem {
  sourceIndex: number;
  originalName: string;
  outputName: string;
}

export type EmptyRowFilterMode = 'none' | 'all-empty' | 'any-empty';

export interface CsvColumnExtractionOptions {
  columns: ColumnExtractionItem[];
  removeDuplicates?: boolean;
  filterEmptyMode?: EmptyRowFilterMode;
  delimiter?: ResolvedCsvDelimiter;
  protectFormulaInjection?: boolean;
  includeUtf8Bom?: boolean;
}

export interface CsvColumnExtractionResult {
  ok: boolean;
  error?: string;
  headers: string[];
  rows: string[][];
  csvText: string;
  inputRowCount: number;
  outputRowCount: number;
  emptyRowsFiltered: number;
  duplicateCountDetected: number;
  duplicateCountRemoved: number;
  protectedFormulaCells: number;
  warnings: string[];
}

function normalizeHeaderKey(header: string, ignoreCase: boolean): string {
  const trimmed = header.trim();
  return ignoreCase ? trimmed.toLowerCase() : trimmed;
}

function rowSignature(row: string[]): string {
  return JSON.stringify(row);
}

/**
 * Vertically merges two or more CSV datasets in user-specified order.
 * Supports strict header validation or flexible header union without replacing
 * missing cells with 0.
 */
export function mergeCsvDatasets(
  datasets: NamedCsvDataset[],
  options: CsvMergeOptions,
): CsvMergeResult {
  const ignoreHeaderCase = options.ignoreHeaderCase ?? false;
  const removeDuplicates = options.removeDuplicates ?? false;
  const delimiter = options.delimiter ?? ',';
  const protectFormulaInjection = options.protectFormulaInjection ?? true;
  const includeUtf8Bom = options.includeUtf8Bom ?? true;

  if (datasets.length < 2) {
    return {
      ok: false,
      error: 'Upload at least two CSV files to merge.',
      headers: [],
      rows: [],
      csvText: '',
      sourceSummaries: [],
      totalInputRows: 0,
      mergedRowCount: 0,
      duplicateCountRemoved: 0,
      duplicateCountDetected: 0,
      protectedFormulaCells: 0,
      warnings: [],
    };
  }

  const sourceSummaries: CsvMergeSourceSummary[] = datasets.map((ds) => ({
    id: ds.id,
    fileName: ds.fileName,
    rowCount: ds.table.rows.length,
    columnCount: ds.table.headers.length,
  }));

  const warnings: string[] = [];
  const unionHeaders: string[] = [];
  const headerKeyToTargetIndex = new Map<string, number>();

  // Register first file headers as canonical baseline
  const baseDataset = datasets[0];
  if (baseDataset.table.headers.length === 0) {
    return {
      ok: false,
      error: `"${baseDataset.fileName}" has no headers or columns to merge.`,
      headers: [],
      rows: [],
      csvText: '',
      sourceSummaries,
      totalInputRows: 0,
      mergedRowCount: 0,
      duplicateCountRemoved: 0,
      duplicateCountDetected: 0,
      protectedFormulaCells: 0,
      warnings: [],
    };
  }

  for (const h of baseDataset.table.headers) {
    const key = normalizeHeaderKey(h, ignoreHeaderCase);
    if (!headerKeyToTargetIndex.has(key)) {
      headerKeyToTargetIndex.set(key, unionHeaders.length);
      unionHeaders.push(h);
    }
  }

  const baseKeys = new Set(baseDataset.table.headers.map((h) => normalizeHeaderKey(h, ignoreHeaderCase)));

  for (let i = 1; i < datasets.length; i += 1) {
    const ds = datasets[i];
    const currentKeys = new Set(ds.table.headers.map((h) => normalizeHeaderKey(h, ignoreHeaderCase)));

    const missingFromCurrent = [...baseKeys].filter((k) => !currentKeys.has(k));
    const extraInCurrent = [...currentKeys].filter((k) => !baseKeys.has(k));

    if (options.mode === 'strict' && (missingFromCurrent.length > 0 || extraInCurrent.length > 0)) {
      const parts: string[] = [];
      if (missingFromCurrent.length > 0) {
        parts.push(`missing columns: ${missingFromCurrent.join(', ')}`);
      }
      if (extraInCurrent.length > 0) {
        parts.push(`extra columns: ${extraInCurrent.join(', ')}`);
      }
      return {
        ok: false,
        error: `Strict header mismatch in "${ds.fileName}" compared to "${baseDataset.fileName}" (${parts.join('; ')}). Switch to Flexible Union mode to merge files with differing columns.`,
        headers: [],
        rows: [],
        csvText: '',
        sourceSummaries,
        totalInputRows: datasets.reduce((sum, item) => sum + item.table.rows.length, 0),
        mergedRowCount: 0,
        duplicateCountRemoved: 0,
        duplicateCountDetected: 0,
        protectedFormulaCells: 0,
        warnings: [],
      };
    }

    if (options.mode === 'flexible') {
      for (const h of ds.table.headers) {
        const key = normalizeHeaderKey(h, ignoreHeaderCase);
        if (!headerKeyToTargetIndex.has(key)) {
          headerKeyToTargetIndex.set(key, unionHeaders.length);
          unionHeaders.push(h);
        }
      }
      if (missingFromCurrent.length > 0 || extraInCurrent.length > 0) {
        warnings.push(
          `"${ds.fileName}" has different columns than "${baseDataset.fileName}"; missing cells were left empty.`,
        );
      }
    }
  }

  const combinedRows: string[][] = [];
  let totalInputRows = 0;

  for (const ds of datasets) {
    const colMapping = ds.table.headers.map((h) =>
      headerKeyToTargetIndex.get(normalizeHeaderKey(h, ignoreHeaderCase)),
    );

    for (const row of ds.table.rows) {
      totalInputRows += 1;
      const outRow = Array<string>(unionHeaders.length).fill('');
      for (let colIdx = 0; colIdx < colMapping.length; colIdx += 1) {
        const targetIdx = colMapping[colIdx];
        if (targetIdx !== undefined) {
          outRow[targetIdx] = row[colIdx] ?? '';
        }
      }
      combinedRows.push(outRow);
    }
  }

  const seenRows = new Set<string>();
  const uniqueRows: string[][] = [];
  let duplicateCountDetected = 0;

  for (const row of combinedRows) {
    const sig = rowSignature(row);
    if (seenRows.has(sig)) {
      duplicateCountDetected += 1;
    } else {
      seenRows.add(sig);
      uniqueRows.push(row);
    }
  }

  const finalRows = removeDuplicates ? uniqueRows : combinedRows;
  const duplicateCountRemoved = removeDuplicates ? duplicateCountDetected : 0;

  const protectedFormulaCells = protectFormulaInjection
    ? countFormulaTriggerCells(unionHeaders, finalRows)
    : 0;

  const csvText = serializeCsv(unionHeaders, finalRows, {
    delimiter,
    protectFormulaInjection,
    includeUtf8Bom,
  });

  return {
    ok: true,
    headers: unionHeaders,
    rows: finalRows,
    csvText,
    sourceSummaries,
    totalInputRows,
    mergedRowCount: finalRows.length,
    duplicateCountRemoved,
    duplicateCountDetected,
    protectedFormulaCells,
    warnings,
  };
}

/**
 * Extracts, reorders, renames, filters, and optionally deduplicates selected CSV columns.
 */
export function extractCsvColumns(
  table: ParsedCsvTable,
  options: CsvColumnExtractionOptions,
): CsvColumnExtractionResult {
  const removeDuplicates = options.removeDuplicates ?? false;
  const filterEmptyMode = options.filterEmptyMode ?? 'none';
  const delimiter = options.delimiter ?? table.delimiter ?? ',';
  const protectFormulaInjection = options.protectFormulaInjection ?? true;
  const includeUtf8Bom = options.includeUtf8Bom ?? true;

  if (options.columns.length === 0) {
    return {
      ok: false,
      error: 'Select at least one column to extract.',
      headers: [],
      rows: [],
      csvText: '',
      inputRowCount: table.rows.length,
      outputRowCount: 0,
      emptyRowsFiltered: 0,
      duplicateCountDetected: 0,
      duplicateCountRemoved: 0,
      protectedFormulaCells: 0,
      warnings: [],
    };
  }

  const headers = options.columns.map(
    (col, idx) => col.outputName.trim() || col.originalName || `column_${idx + 1}`,
  );

  const projectedRows: string[][] = [];
  let emptyRowsFiltered = 0;

  for (const row of table.rows) {
    const nextRow = options.columns.map((col) => row[col.sourceIndex] ?? '');
    if (filterEmptyMode === 'all-empty' && nextRow.every((cell) => cell.trim() === '')) {
      emptyRowsFiltered += 1;
      continue;
    }
    if (filterEmptyMode === 'any-empty' && nextRow.some((cell) => cell.trim() === '')) {
      emptyRowsFiltered += 1;
      continue;
    }
    projectedRows.push(nextRow);
  }

  const seen = new Set<string>();
  const uniqueRows: string[][] = [];
  let duplicateCountDetected = 0;

  for (const row of projectedRows) {
    const sig = rowSignature(row);
    if (seen.has(sig)) {
      duplicateCountDetected += 1;
    } else {
      seen.add(sig);
      uniqueRows.push(row);
    }
  }

  const finalRows = removeDuplicates ? uniqueRows : projectedRows;
  const duplicateCountRemoved = removeDuplicates ? duplicateCountDetected : 0;

  const protectedFormulaCells = protectFormulaInjection
    ? countFormulaTriggerCells(headers, finalRows)
    : 0;

  const csvText = serializeCsv(headers, finalRows, {
    delimiter,
    protectFormulaInjection,
    includeUtf8Bom,
  });

  return {
    ok: true,
    headers,
    rows: finalRows,
    csvText,
    inputRowCount: table.rows.length,
    outputRowCount: finalRows.length,
    emptyRowsFiltered,
    duplicateCountDetected,
    duplicateCountRemoved,
    protectedFormulaCells,
    warnings: [],
  };
}
