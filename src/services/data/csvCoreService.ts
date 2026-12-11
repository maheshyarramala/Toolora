import Papa from 'papaparse';
import { readFileAsText } from '../fileService';
import { validateSingleFile } from '../fileValidationService';
import type { FileValidationRule } from '../../types/engine';

export type CsvDelimiterOption = 'auto' | ',' | ';' | '\t' | '|';
export type ResolvedCsvDelimiter = ',' | ';' | '\t' | '|';

export interface CsvRowError {
  row: number;
  code: string;
  message: string;
}

export interface DelimiterDetectionResult {
  delimiter: ResolvedCsvDelimiter;
  ambiguous: boolean;
  scores: Record<ResolvedCsvDelimiter, number>;
}

export interface ParsedCsvTable {
  headers: string[];
  rows: string[][];
  delimiter: ResolvedCsvDelimiter;
  delimiterAmbiguous: boolean;
  hasBom: boolean;
  hasHeaderRow: boolean;
  errors: CsvRowError[];
  warnings: string[];
  rowCount: number;
  columnCount: number;
}

export interface ParseCsvOptions {
  delimiter?: CsvDelimiterOption;
  hasHeaderRow?: boolean;
  customHeaders?: string[];
  skipEmptyLines?: boolean;
}

export interface SerializeCsvOptions {
  delimiter?: ResolvedCsvDelimiter;
  protectFormulaInjection?: boolean;
  includeUtf8Bom?: boolean;
  newline?: '\r\n' | '\n';
}

export const CSV_MAX_FILE_SIZE_BYTES = 25 * 1024 * 1024; // 25 MB local browser safety cap
export const CSV_MAX_ROWS_WARNING = 25000;

export const CSV_FILE_VALIDATION_RULES: FileValidationRule = {
  allowedExtensions: ['.csv', '.tsv', '.txt'],
  allowedMimeTypes: [
    'text/csv',
    'text/tab-separated-values',
    'text/plain',
    'application/csv',
    'application/vnd.ms-excel',
  ],
  maxFileSizeBytes: CSV_MAX_FILE_SIZE_BYTES,
  allowEmptyFiles: false,
  verifySignature: true,
};

const DANGEROUS_PROTO_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const CANDIDATE_DELIMITERS: ResolvedCsvDelimiter[] = [',', ';', '\t', '|'];
const PURE_NEGATIVE_NUMBER_REGEX = /^-\d+(?:\.\d+)?$/;

export function stripUtf8Bom(text: string): { text: string; hasBom: boolean } {
  if (text.startsWith('\uFEFF')) {
    return { text: text.slice(1), hasBom: true };
  }
  return { text, hasBom: false };
}

export function formatDelimiterLabel(delimiter: ResolvedCsvDelimiter): string {
  switch (delimiter) {
    case ',':
      return 'Comma (,)';
    case ';':
      return 'Semicolon (;)';
    case '\t':
      return 'Tab (\\t)';
    case '|':
      return 'Pipe (|)';
  }
}

/**
 * Inspects up to the first 15 non-empty lines while respecting RFC 4180 quotes
 * to determine the most consistent field delimiter.
 */
export function detectCsvDelimiter(rawText: string): DelimiterDetectionResult {
  const { text } = stripUtf8Bom(rawText);
  const lines: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < text.length && lines.length < 15; i += 1) {
    const ch = text[i];
    if (ch === '"') {
      if (inQuotes && text[i + 1] === '"') {
        current += '""';
        i += 1;
      } else {
        inQuotes = !inQuotes;
        current += ch;
      }
    } else if (!inQuotes && (ch === '\n' || ch === '\r')) {
      if (ch === '\r' && text[i + 1] === '\n') {
        i += 1;
      }
      if (current.trim().length > 0) {
        lines.push(current);
      }
      current = '';
    } else {
      current += ch;
    }
  }
  if (current.trim().length > 0 && lines.length < 15) {
    lines.push(current);
  }

  const scores: Record<ResolvedCsvDelimiter, number> = {
    ',': 0,
    ';': 0,
    '\t': 0,
    '|': 0,
  };

  if (lines.length === 0) {
    return { delimiter: ',', ambiguous: false, scores };
  }

  for (const delim of CANDIDATE_DELIMITERS) {
    const counts = lines.map((line) => {
      let count = 0;
      let quoted = false;
      for (let i = 0; i < line.length; i += 1) {
        const ch = line[i];
        if (ch === '"') {
          if (quoted && line[i + 1] === '"') {
            i += 1;
          } else {
            quoted = !quoted;
          }
        } else if (!quoted && ch === delim) {
          count += 1;
        }
      }
      return count;
    });

    const nonZeroLines = counts.filter((c) => c > 0);
    if (nonZeroLines.length === 0) {
      scores[delim] = 0;
      continue;
    }

    const first = counts[0];
    const consistentCount = counts.filter((c) => c === first && c > 0).length;
    const consistencyRatio = consistentCount / lines.length;
    const avgCount = nonZeroLines.reduce((sum, n) => sum + n, 0) / lines.length;
    // Reward consistent delimiter counts across rows
    scores[delim] = Number((consistencyRatio * 100 + Math.min(avgCount, 20)).toFixed(2));
  }

  const ranked = [...CANDIDATE_DELIMITERS].sort((a, b) => scores[b] - scores[a]);
  const best = ranked[0];
  const second = ranked[1];

  if (scores[best] === 0) {
    return { delimiter: ',', ambiguous: false, scores };
  }

  const ambiguous = scores[second] > 0 && scores[best] - scores[second] < 8;
  return {
    delimiter: best,
    ambiguous,
    scores,
  };
}

/**
 * Generates safe, non-empty, unique column headers and neutralizes
 * prototype-pollution keys (__proto__, constructor, prototype).
 */
export function deduplicateHeaders(rawHeaders: string[]): {
  headers: string[];
  renamedNotices: string[];
} {
  const used = new Map<string, number>();
  const headers: string[] = [];
  const renamedNotices: string[] = [];

  for (let idx = 0; idx < rawHeaders.length; idx += 1) {
    const original = (rawHeaders[idx] ?? '').trim();
    let base = original;

    if (!base) {
      base = `column_${idx + 1}`;
      renamedNotices.push(`Empty header in column ${idx + 1} named "${base}".`);
    } else if (DANGEROUS_PROTO_KEYS.has(base)) {
      base = `col_${base}`;
      renamedNotices.push(`Reserved header "${original}" safely renamed to "${base}".`);
    }

    const seen = used.get(base) ?? 0;
    if (seen === 0) {
      used.set(base, 1);
      headers.push(base);
    } else {
      let suffix = seen + 1;
      let candidate = `${base}_${suffix}`;
      while (used.has(candidate)) {
        suffix += 1;
        candidate = `${base}_${suffix}`;
      }
      used.set(base, suffix);
      used.set(candidate, 1);
      headers.push(candidate);
      renamedNotices.push(`Duplicate header "${base}" renamed to "${candidate}".`);
    }
  }

  return { headers, renamedNotices };
}

/**
 * Parses CSV text cleanly without silently converting strings to numbers,
 * preserving leading zeros and exact cell values.
 */
export function parseCsvText(rawInput: string, options: ParseCsvOptions = {}): ParsedCsvTable {
  const { text, hasBom } = stripUtf8Bom(rawInput);
  const hasHeaderRow = options.hasHeaderRow ?? true;
  const skipEmptyLines = options.skipEmptyLines ?? true;

  const detected =
    !options.delimiter || options.delimiter === 'auto'
      ? detectCsvDelimiter(text)
      : {
          delimiter: options.delimiter,
          ambiguous: false,
          scores: { ',': 0, ';': 0, '\t': 0, '|': 0 },
        };

  if (text.trim().length === 0) {
    return {
      headers: [],
      rows: [],
      delimiter: detected.delimiter,
      delimiterAmbiguous: false,
      hasBom,
      hasHeaderRow,
      errors: [],
      warnings: [],
      rowCount: 0,
      columnCount: 0,
    };
  }

  const parsed = Papa.parse<string[]>(text, {
    delimiter: detected.delimiter,
    header: false,
    dynamicTyping: false,
    skipEmptyLines: skipEmptyLines ? 'greedy' : false,
  });

  const warnings: string[] = [];
  if (detected.ambiguous) {
    warnings.push(
      `Delimiter auto-detection was ambiguous; defaulted to ${formatDelimiterLabel(detected.delimiter)}. You can switch delimiters manually above.`,
    );
  }

  const errors: CsvRowError[] = parsed.errors.map((err) => ({
    row: typeof err.row === 'number' ? err.row + 1 : 1,
    code: err.code || 'ParseError',
    message: err.message || 'Malformed CSV row detected.',
  }));

  const rawRows = parsed.data.map((row) =>
    Array.isArray(row) ? row.map((cell) => (cell === null || cell === undefined ? '' : String(cell))) : [],
  );

  if (rawRows.length === 0) {
    return {
      headers: [],
      rows: [],
      delimiter: detected.delimiter,
      delimiterAmbiguous: detected.ambiguous,
      hasBom,
      hasHeaderRow,
      errors,
      warnings,
      rowCount: 0,
      columnCount: 0,
    };
  }

  const maxColsFromData = rawRows.reduce((max, row) => Math.max(max, row.length), 0);
  const customLen = options.customHeaders?.length ?? 0;
  const columnCount = Math.max(maxColsFromData, customLen);

  let rawHeaders: string[];
  let dataRows: string[][];

  if (options.customHeaders && options.customHeaders.length > 0) {
    rawHeaders = Array.from({ length: columnCount }, (_, idx) => options.customHeaders?.[idx] ?? '');
    dataRows = hasHeaderRow ? rawRows.slice(1) : rawRows;
  } else if (hasHeaderRow) {
    rawHeaders = Array.from({ length: columnCount }, (_, idx) => rawRows[0]?.[idx] ?? '');
    dataRows = rawRows.slice(1);
  } else {
    rawHeaders = Array.from({ length: columnCount }, (_, idx) => `column_${idx + 1}`);
    dataRows = rawRows;
  }

  const { headers } = deduplicateHeaders(rawHeaders);

  // Normalize ragged rows by padding missing trailing cells with empty string (never 0)
  let raggedCount = 0;
  const normalizedRows = dataRows.map((row) => {
    if (row.length < columnCount) {
      raggedCount += 1;
      return [...row, ...Array<string>(columnCount - row.length).fill('')];
    }
    return row;
  });

  if (raggedCount > 0) {
    warnings.push(
      `${raggedCount} ${raggedCount === 1 ? 'row had' : 'rows had'} fewer columns than the header and were padded with empty cells.`,
    );
  }

  if (normalizedRows.length > CSV_MAX_ROWS_WARNING) {
    warnings.push(
      `Large dataset (${normalizedRows.length.toLocaleString()} rows). Table preview is paginated to keep your browser responsive.`,
    );
  }

  return {
    headers,
    rows: normalizedRows,
    delimiter: detected.delimiter,
    delimiterAmbiguous: detected.ambiguous,
    hasBom,
    hasHeaderRow,
    errors,
    warnings,
    rowCount: normalizedRows.length,
    columnCount: headers.length,
  };
}

/**
 * Detects whether a cell value could be interpreted as a spreadsheet formula
 * (CSV/DDE injection vector: leading =, +, @, Tab, CR, or non-numeric -).
 * Preserves pure finite negative numeric literals such as "-42" or "-12.50".
 */
export function isFormulaTriggerCell(value: string): boolean {
  if (!value) return false;
  const first = value[0];
  if (first === '=' || first === '+' || first === '@' || first === '\t' || first === '\r') {
    return true;
  }
  if (first === '-') {
    return !PURE_NEGATIVE_NUMBER_REGEX.test(value.trim());
  }
  return false;
}

/**
 * Neutralizes spreadsheet formula injection triggers by prefixing a single quote
 * so Excel, LibreOffice Calc, and Google Sheets treat the cell strictly as text.
 */
export function sanitizeFormulaCell(value: string): string {
  if (isFormulaTriggerCell(value)) {
    return `'${value}`;
  }
  return value;
}

export function countFormulaTriggerCells(headers: string[], rows: string[][]): number {
  let count = 0;
  for (const h of headers) {
    if (isFormulaTriggerCell(h)) count += 1;
  }
  for (const row of rows) {
    for (const cell of row) {
      if (isFormulaTriggerCell(cell)) count += 1;
    }
  }
  return count;
}

/**
 * Serializes headers and rows to RFC 4180 CSV with optional formula-injection
 * neutralization and UTF-8 BOM for Unicode compatibility in Excel.
 */
export function serializeCsv(
  headers: string[],
  rows: string[][],
  options: SerializeCsvOptions = {},
): string {
  const delimiter = options.delimiter ?? ',';
  const protectFormulaInjection = options.protectFormulaInjection ?? true;
  const includeUtf8Bom = options.includeUtf8Bom ?? true;
  const newline = options.newline ?? '\r\n';

  const safeHeaders = protectFormulaInjection ? headers.map(sanitizeFormulaCell) : headers;
  const safeRows = protectFormulaInjection
    ? rows.map((row) => row.map((cell) => sanitizeFormulaCell(cell ?? '')))
    : rows.map((row) => row.map((cell) => cell ?? ''));

  const dataMatrix = safeHeaders.length > 0 ? [safeHeaders, ...safeRows] : safeRows;
  const csvBody = Papa.unparse(dataMatrix, {
    delimiter,
    newline,
    quotes: false,
    escapeChar: '"',
    quoteChar: '"',
  });

  return includeUtf8Bom ? `\uFEFF${csvBody}` : csvBody;
}

export async function validateAndReadCsvFile(
  file: File,
): Promise<{ ok: true; text: string; fileName: string } | { ok: false; error: string }> {
  const validation = await validateSingleFile(file, CSV_FILE_VALIDATION_RULES);
  if (!validation.valid) {
    return {
      ok: false,
      error: validation.errors[0]?.message ?? 'Invalid CSV file selected.',
    };
  }

  try {
    const text = await readFileAsText(file);
    if (text.trim().length === 0) {
      return {
        ok: false,
        error: `"${file.name}" does not contain any text data.`,
      };
    }
    return { ok: true, text, fileName: file.name };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Unable to read the selected CSV file.',
    };
  }
}

export function createCsvBlob(csvContent: string): Blob {
  return new Blob([csvContent], { type: 'text/csv;charset=utf-8' });
}

export const SAMPLE_CSV_EMPLOYEES = [
  'employee_id,full_name,department,email,postal_code,salary_usd,notes',
  '00101,Aarav Patel,Engineering,aarav.patel@example.com,01100,118500,"Lead, Platform Systems"',
  '00102,Maya Lin,Design,maya.lin@example.com,02139,104000,"Prefers ""light"" UI tokens"',
  '00103,Sofia García,Analytics,sofia.garcia@example.com,08001,112000,"Quarterly KPI review\nQ1–Q4"',
  '00104,Liam O\'Connor,Operations,liam.oconnor@example.com,07030,96500,Remote — Dublin',
  '00105,Kenji Sato,Engineering,kenji.sato@example.com,00412,126000,Unicode check: 東京オフィス',
].join('\n');

export const SAMPLE_CSV_ORDERS_A = [
  'order_id,customer_email,country,amount_usd,order_date',
  'ORD-001,alice@example.com,US,149.50,2026-01-12',
  'ORD-002,bob@example.com,IN,89.00,2026-01-14',
  'ORD-003,clara@example.com,UK,215.25,2026-01-15',
].join('\n');

export const SAMPLE_CSV_ORDERS_B = [
  'order_id,customer_email,country,amount_usd,order_date,promo_code',
  'ORD-003,clara@example.com,UK,215.25,2026-01-15,WELCOME10',
  'ORD-004,diego@example.com,ES,64.00,2026-01-18,',
  'ORD-005,elena@example.com,DE,310.80,2026-01-20,VIP25',
].join('\n');

export const SAMPLE_CSV_VALIDATION = [
  'account_id,full_name,email,phone,age,signup_date,tier,postal_code',
  '001,Priya Sharma,priya.sharma@example.com,+91 9876543210,29,2026-02-14,pro,00123',
  '002,David Kim,invalid-email,555-123-4567,17,2026-02-30,enterprise,02138',
  '002,,maria.lopez@example.com,+1 415-555-0199,thirty,2026-03-01,unknown,09012',
  '004,Noah Brooks,noah.brooks@example.com,+44 7700 900123,41,2026-03-10,free,00450',
].join('\n');
