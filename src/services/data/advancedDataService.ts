import Papa from 'papaparse';

export const ADVANCED_CSV_MAX_BYTES = 50 * 1024 * 1024;
export const ADVANCED_CSV_MAX_ROWS = 100_000;
export const ADVANCED_CSV_PREVIEW_ROWS = 2_000;

export interface AdvancedDataset {
  headers: string[];
  rows: string[][];
  totalRows: number;
  truncated: boolean;
}

export function normalizeDataset(input: unknown[][], rowLimit = ADVANCED_CSV_MAX_ROWS): AdvancedDataset {
  if (!Array.isArray(input) || input.length === 0) throw new Error('The file contains no tabular rows.');
  const width = Math.max(...input.slice(0, 20).map((row) => Array.isArray(row) ? row.length : 0));
  if (!width || width > 500) throw new Error('The dataset must contain between 1 and 500 columns.');
  const headers = (input[0] ?? []).map((value, i) => String(value ?? '').trim() || `column_${i + 1}`);
  const unique = new Map<string, number>();
  const safeHeaders = headers.map((header) => {
    const base = ['__proto__', 'prototype', 'constructor'].includes(header) ? `col_${header}` : header;
    const count = (unique.get(base) ?? 0) + 1; unique.set(base, count);
    return count === 1 ? base : `${base}_${count}`;
  });
  const data = input.slice(1);
  return {
    headers: safeHeaders,
    rows: data.slice(0, rowLimit).map((row) => safeHeaders.map((_, i) => String(row?.[i] ?? ''))),
    totalRows: data.length,
    truncated: data.length > rowLimit,
  };
}

export function profileDataset(dataset: AdvancedDataset) {
  return dataset.headers.map((name, column) => {
    const values = dataset.rows.map((row) => row[column] ?? '');
    const nonEmpty = values.filter((value) => value.trim() !== '');
    const numeric = nonEmpty.map(Number).filter(Number.isFinite);
    const counts = new Map<string, number>();
    for (const value of nonEmpty) counts.set(value, (counts.get(value) ?? 0) + 1);
    const sorted = [...numeric].sort((a, b) => a - b);
    const median = sorted.length ? (sorted[Math.floor((sorted.length - 1) / 2)] + sorted[Math.ceil((sorted.length - 1) / 2)]) / 2 : null;
    return {
      name, nonEmpty: nonEmpty.length, empty: values.length - nonEmpty.length,
      unique: counts.size, duplicates: nonEmpty.length - counts.size,
      numericCount: numeric.length, min: sorted[0] ?? null, max: sorted.at(-1) ?? null,
      average: numeric.length ? numeric.reduce((sum, value) => sum + value, 0) / numeric.length : null,
      median,
    };
  });
}

export function findDuplicateRows(dataset: AdvancedDataset) {
  const seen = new Map<string, number>();
  const duplicateIndexes: number[] = [];
  dataset.rows.forEach((row, index) => {
    const key = JSON.stringify(row);
    if (seen.has(key)) duplicateIndexes.push(index);
    else seen.set(key, index);
  });
  return { duplicateIndexes, duplicateCount: duplicateIndexes.length };
}

export function cleanDataset(dataset: AdvancedDataset, trim = true, removeEmptyRows = true): AdvancedDataset {
  const rows = dataset.rows.map((row) => row.map((cell) => trim ? cell.trim() : cell));
  const filtered = removeEmptyRows ? rows.filter((row) => row.some((cell) => cell !== '')) : rows;
  return { ...dataset, rows: filtered, totalRows: filtered.length, truncated: false };
}

export function pivotDataset(dataset: AdvancedDataset, groupColumn: number, valueColumn: number) {
  const groups = new Map<string, { count: number; sum: number }>();
  for (const row of dataset.rows) {
    const key = row[groupColumn] || '(blank)';
    const value = Number(row[valueColumn]);
    const current = groups.get(key) ?? { count: 0, sum: 0 };
    current.count += 1;
    if (Number.isFinite(value)) current.sum += value;
    groups.set(key, current);
  }
  return [...groups.entries()].map(([label, stats]) => ({ label, count: stats.count, sum: stats.sum }));
}

export function filterDataset(dataset: AdvancedDataset, query: string, column = -1, sortColumn = -1, direction: 'asc' | 'desc' = 'asc') {
  const needle = query.trim().toLocaleLowerCase();
  const rows = dataset.rows.filter((row) => !needle || (column < 0 ? row : [row[column] ?? '']).some((cell) => cell.toLocaleLowerCase().includes(needle)));
  if (sortColumn >= 0) rows.sort((a, b) => a[sortColumn].localeCompare(b[sortColumn], undefined, { numeric: true }) * (direction === 'asc' ? 1 : -1));
  return rows;
}

export function protectSpreadsheetCell(value: string) {
  let start = 0;
  while (start < value.length && value.charCodeAt(start) <= 0x20) start += 1;
  const first = value[start];
  const remainder = value.slice(start);
  const formulaLike = first === '=' || first === '+' || first === '@' ||
    (first === '-' && !/^-\\d+(?:\\.\\d+)?$/.test(remainder));
  return formulaLike ? `'${value}` : value;
}

export function exportDatasetCsv(dataset: AdvancedDataset) {
  const safe = [dataset.headers, ...dataset.rows].map((row) => row.map(protectSpreadsheetCell));
  return Papa.unparse(safe, { quotes: true, newline: '\r\n' });
}

export function exportDatasetSql(dataset: AdvancedDataset, tableName = 'imported_data') {
  const safeName = tableName.replace(/[^A-Za-z0-9_]/g, '_').replace(/^[^A-Za-z_]+/, '') || 'imported_data';
  const columns = dataset.headers.map((name) => `"${name.replace(/"/g, '""')}" TEXT`).join(', ');
  const inserts = dataset.rows.map((row) => `INSERT INTO "${safeName}" VALUES (${row.map((cell) => cell === '' ? 'NULL' : `'${cell.replace(/'/g, "''")}'`).join(', ')});`);
  return `CREATE TABLE "${safeName}" (${columns});\\n${inserts.join('\\n')}\\n`;
}

export function parseJsonSafely(source: string): { ok: true; formatted: string; value: unknown } | { ok: false; error: string } {
  try { const value: unknown = JSON.parse(source); return { ok: true, value, formatted: JSON.stringify(value, null, 2) }; }
  catch (error) { return { ok: false, error: error instanceof Error ? error.message : 'Invalid JSON.' }; }
}

export function validateXmlSafely(source: string) {
  if (typeof DOMParser === 'undefined') return { ok: false, error: 'XML parsing is not available in this environment.' };
  const doc = new DOMParser().parseFromString(source, 'application/xml');
  const issue = doc.querySelector('parsererror');
  return issue ? { ok: false, error: issue.textContent || 'Invalid XML.' } : { ok: true, root: doc.documentElement.tagName };
}
