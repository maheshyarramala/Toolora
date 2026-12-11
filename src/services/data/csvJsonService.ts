import {
  countFormulaTriggerCells,
  deduplicateHeaders,
  parseCsvText,
  serializeCsv,
  type CsvDelimiterOption,
  type CsvRowError,
  type ResolvedCsvDelimiter,
} from './csvCoreService';

export type EmptyCellJsonMode = 'empty-string' | 'null' | 'omit';

export interface CsvToJsonOptions {
  delimiter?: CsvDelimiterOption;
  firstRowIsHeader?: boolean;
  customHeaders?: string[];
  emptyCellMode?: EmptyCellJsonMode;
  pretty?: boolean;
}

export interface CsvToJsonResult {
  ok: boolean;
  jsonText: string;
  records: Record<string, string | null>[];
  headers: string[];
  rowCount: number;
  columnCount: number;
  delimiter: ResolvedCsvDelimiter;
  errors: CsvRowError[];
  warnings: string[];
}

export type NestedJsonHandling = 'dot-flatten' | 'stringify';

export interface JsonToCsvOptions {
  delimiter?: ResolvedCsvDelimiter;
  nestedHandling?: NestedJsonHandling;
  selectedColumns?: string[];
  protectFormulaInjection?: boolean;
  includeUtf8Bom?: boolean;
}

export interface JsonToCsvResult {
  ok: boolean;
  error?: string;
  csvText: string;
  headers: string[];
  allDiscoveredColumns: string[];
  rows: string[][];
  rowCount: number;
  protectedFormulaCells: number;
  warnings: string[];
}

const DANGEROUS_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return false;
  }
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

/**
 * Converts CSV text into an array of JSON objects while strictly preserving
 * string values and leading zeros (no silent numeric coercion).
 */
export function convertCsvToJson(
  csvInput: string,
  options: CsvToJsonOptions = {},
): CsvToJsonResult {
  const firstRowIsHeader = options.firstRowIsHeader ?? true;
  const emptyCellMode = options.emptyCellMode ?? 'empty-string';
  const pretty = options.pretty ?? true;

  if (!csvInput.trim()) {
    return {
      ok: false,
      jsonText: '',
      records: [],
      headers: [],
      rowCount: 0,
      columnCount: 0,
      delimiter: ',',
      errors: [{ row: 1, code: 'EmptyInput', message: 'Please upload or paste CSV content first.' }],
      warnings: [],
    };
  }

  const cleanedCustomHeaders = options.customHeaders
    ?.map((h) => h.trim())
    .filter((_, _idx, arr) => arr.some((x) => x.length > 0));

  const parsed = parseCsvText(csvInput, {
    delimiter: options.delimiter ?? 'auto',
    hasHeaderRow: firstRowIsHeader,
    customHeaders:
      cleanedCustomHeaders && cleanedCustomHeaders.length > 0 ? cleanedCustomHeaders : undefined,
  });

  const warnings = [...parsed.warnings];

  // Surface any empty/duplicate header disambiguation notices explicitly
  if (firstRowIsHeader && !(cleanedCustomHeaders && cleanedCustomHeaders.length > 0)) {
    const rawFirstRow = parseCsvText(csvInput, {
      delimiter: parsed.delimiter,
      hasHeaderRow: false,
    }).rows[0];
    if (rawFirstRow) {
      const { renamedNotices } = deduplicateHeaders(rawFirstRow);
      warnings.push(...renamedNotices);
    }
  }

  const records: Record<string, string | null>[] = parsed.rows.map((row) => {
    const obj: Record<string, string | null> = {};
    for (let col = 0; col < parsed.headers.length; col += 1) {
      const key = parsed.headers[col];
      if (!key || DANGEROUS_KEYS.has(key)) continue;
      const cell = row[col] ?? '';
      if (cell === '') {
        if (emptyCellMode === 'omit') {
          continue;
        }
        obj[key] = emptyCellMode === 'null' ? null : '';
      } else {
        obj[key] = cell;
      }
    }
    return obj;
  });

  const jsonText = JSON.stringify(records, null, pretty ? 2 : 0);

  return {
    ok: true,
    jsonText,
    records,
    headers: parsed.headers,
    rowCount: records.length,
    columnCount: parsed.headers.length,
    delimiter: parsed.delimiter,
    errors: parsed.errors,
    warnings,
  };
}

function flattenObject(
  input: Record<string, unknown>,
  nestedHandling: NestedJsonHandling,
  prefix = '',
  depth = 0,
  out: Record<string, string> = {},
): Record<string, string> {
  const MAX_DEPTH = 12;

  for (const [rawKey, value] of Object.entries(input)) {
    if (DANGEROUS_KEYS.has(rawKey)) continue;
    const key = prefix ? `${prefix}.${rawKey}` : rawKey;

    if (value === null || value === undefined) {
      out[key] = '';
    } else if (Array.isArray(value)) {
      out[key] = JSON.stringify(value);
    } else if (isPlainObject(value)) {
      if (nestedHandling === 'dot-flatten' && depth < MAX_DEPTH) {
        const entries = Object.entries(value);
        if (entries.length === 0) {
          out[key] = '{}';
        } else {
          flattenObject(value, nestedHandling, key, depth + 1, out);
        }
      } else {
        out[key] = JSON.stringify(value);
      }
    } else if (typeof value === 'string') {
      out[key] = value;
    } else if (typeof value === 'number' || typeof value === 'boolean') {
      out[key] = String(value);
    } else {
      out[key] = String(value);
    }
  }

  return out;
}

/**
 * Inspects JSON array of objects and returns all discovered column keys
 * in first-seen order without mutating source values.
 */
export function inspectJsonColumns(
  jsonInput: string,
  nestedHandling: NestedJsonHandling = 'dot-flatten',
): { ok: true; columns: string[]; recordCount: number } | { ok: false; error: string } {
  const trimmed = jsonInput.trim();
  if (!trimmed) {
    return { ok: false, error: 'Please paste or upload a JSON array of objects.' };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch (err) {
    return {
      ok: false,
      error: `Invalid JSON syntax: ${err instanceof Error ? err.message : 'unable to parse JSON.'}`,
    };
  }

  if (!Array.isArray(parsed)) {
    return {
      ok: false,
      error:
        'JSON to CSV expects a top-level JSON array of objects (for example: [{"name":"Aarav","id":"001"}]).',
    };
  }

  if (parsed.length === 0) {
    return {
      ok: false,
      error: 'The JSON array is empty. Add at least one object record to convert to CSV.',
    };
  }

  const columns: string[] = [];
  const seen = new Set<string>();

  for (let i = 0; i < parsed.length; i += 1) {
    const item = parsed[i];
    if (!isPlainObject(item)) {
      return {
        ok: false,
        error: `Item at index ${i} is not a JSON object. Every element in the JSON array must be an object.`,
      };
    }
    const flat = flattenObject(item, nestedHandling);
    for (const key of Object.keys(flat)) {
      if (!seen.has(key)) {
        seen.add(key);
        columns.push(key);
      }
    }
  }

  return { ok: true, columns, recordCount: parsed.length };
}

/**
 * Converts a JSON array of plain objects into RFC 4180 CSV with selectable
 * nested handling, column subset selection, formula-injection protection,
 * and UTF-8 BOM support.
 */
export function convertJsonToCsv(
  jsonInput: string,
  options: JsonToCsvOptions = {},
): JsonToCsvResult {
  const delimiter = options.delimiter ?? ',';
  const nestedHandling = options.nestedHandling ?? 'dot-flatten';
  const protectFormulaInjection = options.protectFormulaInjection ?? true;
  const includeUtf8Bom = options.includeUtf8Bom ?? true;

  const trimmed = jsonInput.trim();
  if (!trimmed) {
    return {
      ok: false,
      error: 'Please paste or upload a JSON array of objects.',
      csvText: '',
      headers: [],
      allDiscoveredColumns: [],
      rows: [],
      rowCount: 0,
      protectedFormulaCells: 0,
      warnings: [],
    };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch (err) {
    return {
      ok: false,
      error: `Invalid JSON syntax: ${err instanceof Error ? err.message : 'unable to parse JSON.'}`,
      csvText: '',
      headers: [],
      allDiscoveredColumns: [],
      rows: [],
      rowCount: 0,
      protectedFormulaCells: 0,
      warnings: [],
    };
  }

  if (!Array.isArray(parsed)) {
    return {
      ok: false,
      error:
        'JSON to CSV requires a JSON array of objects (e.g. [{"id":"001","name":"Maya"}]). Objects, strings, or numbers alone cannot form CSV rows.',
      csvText: '',
      headers: [],
      allDiscoveredColumns: [],
      rows: [],
      rowCount: 0,
      protectedFormulaCells: 0,
      warnings: [],
    };
  }

  if (parsed.length === 0) {
    return {
      ok: false,
      error: 'The JSON array is empty. Provide at least one object record.',
      csvText: '',
      headers: [],
      allDiscoveredColumns: [],
      rows: [],
      rowCount: 0,
      protectedFormulaCells: 0,
      warnings: [],
    };
  }

  const flattenedRecords: Record<string, string>[] = [];
  const discoveredColumns: string[] = [];
  const seen = new Set<string>();
  const warnings: string[] = [];
  let hasNestedWarning = false;

  for (let i = 0; i < parsed.length; i += 1) {
    const item = parsed[i];
    if (!isPlainObject(item)) {
      return {
        ok: false,
        error: `Incompatible JSON structure at index ${i}: expected an object, received ${item === null ? 'null' : Array.isArray(item) ? 'array' : typeof item}.`,
        csvText: '',
        headers: [],
        allDiscoveredColumns: [],
        rows: [],
        rowCount: 0,
        protectedFormulaCells: 0,
        warnings: [],
      };
    }

    if (!hasNestedWarning) {
      for (const val of Object.values(item)) {
        if (isPlainObject(val) || Array.isArray(val)) {
          hasNestedWarning = true;
          break;
        }
      }
    }

    const flat = flattenObject(item, nestedHandling);
    flattenedRecords.push(flat);
    for (const key of Object.keys(flat)) {
      if (!seen.has(key)) {
        seen.add(key);
        discoveredColumns.push(key);
      }
    }
  }

  if (discoveredColumns.length === 0) {
    return {
      ok: false,
      error: 'The JSON objects have no keys to export as CSV columns.',
      csvText: '',
      headers: [],
      allDiscoveredColumns: [],
      rows: [],
      rowCount: 0,
      protectedFormulaCells: 0,
      warnings: [],
    };
  }

  const headers =
    options.selectedColumns && options.selectedColumns.length > 0
      ? options.selectedColumns.filter((col) => seen.has(col))
      : discoveredColumns;

  if (headers.length === 0) {
    return {
      ok: false,
      error: 'Select at least one column to generate CSV output.',
      csvText: '',
      headers: [],
      allDiscoveredColumns: discoveredColumns,
      rows: [],
      rowCount: 0,
      protectedFormulaCells: 0,
      warnings: [],
    };
  }

  if (hasNestedWarning) {
    warnings.push(
      nestedHandling === 'dot-flatten'
        ? 'Nested objects were flattened using dot notation (arrays were serialized as JSON strings).'
        : 'Nested objects and arrays were preserved as JSON-stringified cell values.',
    );
  }

  const rows: string[][] = flattenedRecords.map((record) =>
    headers.map((col) => (Object.prototype.hasOwnProperty.call(record, col) ? record[col] : '')),
  );

  const protectedFormulaCells = protectFormulaInjection
    ? countFormulaTriggerCells(headers, rows)
    : 0;

  const csvText = serializeCsv(headers, rows, {
    delimiter,
    protectFormulaInjection,
    includeUtf8Bom,
  });

  return {
    ok: true,
    csvText,
    headers,
    allDiscoveredColumns: discoveredColumns,
    rows,
    rowCount: rows.length,
    protectedFormulaCells,
    warnings,
  };
}

export const SAMPLE_JSON_RECORDS = JSON.stringify(
  [
    {
      id: '00101',
      name: 'Aarav Patel',
      role: 'Staff Engineer',
      active: true,
      contact: {
        email: 'aarav.patel@example.com',
        postalCode: '01100',
      },
      tags: ['platform', 'typescript'],
    },
    {
      id: '00102',
      name: 'Maya Lin',
      role: 'Design Lead',
      active: true,
      contact: {
        email: 'maya.lin@example.com',
        postalCode: '02139',
      },
      notes: 'Uses "design tokens", commas, and quotes',
    },
    {
      id: '00103',
      name: 'Sofia García',
      role: 'Data Analyst',
      active: false,
      contact: {
        email: 'sofia.garcia@example.com',
        postalCode: null,
      },
    },
  ],
  null,
  2,
);
