import { parseCsvText } from '../data/csvCoreService';
import {
  getExcelSheetStringMatrix,
  parseExcelWorkbook,
  type ExcelSheetData,
  type ParsedExcelWorkbook,
} from '../data/excelService';
import { readFileAsText, sanitizeFilename } from '../fileService';
import {
  buildDocxBlob,
  type DocxBlock,
  type DocxThemeId,
} from './docxService';

export interface UnifiedSheet {
  name: string;
  matrix: string[][];
  rowCount: number;
  columnCount: number;
  hasFormulas: boolean;
}

export interface UnifiedTabularData {
  fileName: string;
  sourceKind: 'excel' | 'csv' | 'pasted';
  sheets: UnifiedSheet[];
  warnings: string[];
}

export interface ExcelToWordOptions {
  documentTitle?: string;
  selectedSheetNames: string[];
  orientation: 'portrait' | 'landscape';
  theme: DocxThemeId;
  firstRowAsHeader: boolean;
  repeatHeader: boolean;
  stripedRows: boolean;
  pageBreakBetweenSheets: boolean;
  includeSheetHeadings: boolean;
  maxRowsPerSheet?: number;
}

export interface ExcelToJsonOptions {
  shape: 'objects' | 'arrays' | 'keyed' | 'workbook';
  firstRowAsHeader: boolean;
  parseTypes: boolean;
  trimValues: boolean;
  keyColumnIndex: number;
  indent: 0 | 2 | 4;
}

export interface ExcelToHtmlOptions {
  stylePreset: 'styled' | 'semantic' | 'standalone';
  firstRowAsHeader: boolean;
  stripedRows: boolean;
  responsiveWrapper: boolean;
  caption?: string;
  accentColor?: string;
  title?: string;
}

export const SAMPLE_SPREADSHEET_CSV = `Product,Category,Units Sold,Unit Price,Total Revenue,In Stock
Wireless Mouse,Accessories,145,24.99,3623.55,true
Mechanical Keyboard,Accessories,88,79.50,6996.00,true
27" 4K Monitor,Displays,42,329.00,13818.00,true
USB-C Docking Station,Connectivity,64,119.00,7616.00,false
Noise-Canceling Headset,Audio,110,149.99,16498.90,true`;

function excelSheetToUnified(
  sheet: ExcelSheetData,
  valueMode: 'values' | 'formulas' = 'values',
): UnifiedSheet {
  const matrix = getExcelSheetStringMatrix(sheet, valueMode);
  return {
    name: sheet.name,
    matrix,
    rowCount: matrix.length,
    columnCount: sheet.columnCount,
    hasFormulas: sheet.hasFormulas,
  };
}

export function unifiedFromParsedWorkbook(
  workbook: ParsedExcelWorkbook,
  valueMode: 'values' | 'formulas' = 'values',
): UnifiedTabularData {
  return {
    fileName: workbook.fileName,
    sourceKind: 'excel',
    sheets: workbook.sheets.map((s) => excelSheetToUnified(s, valueMode)),
    warnings: workbook.warnings,
  };
}

export function unifiedFromCsvText(
  csvText: string,
  fileName = 'pasted-data.csv',
  sourceKind: 'csv' | 'pasted' = 'pasted',
): UnifiedTabularData {
  const parsed = parseCsvText(csvText, { hasHeaderRow: false });
  const matrix = parsed.rows.filter((r) => r.some((c) => c.trim().length > 0));
  const colCount = matrix.reduce((m, r) => Math.max(m, r.length), 0);
  const normalized = matrix.map((r) =>
    Array.from({ length: colCount }, (_, i) => r[i] ?? ''),
  );
  return {
    fileName,
    sourceKind,
    sheets: [
      {
        name: fileName.replace(/\.(csv|tsv|txt)$/i, '') || 'Sheet1',
        matrix: normalized,
        rowCount: normalized.length,
        columnCount: colCount,
        hasFormulas: false,
      },
    ],
    warnings: parsed.warnings,
  };
}

/**
 * Loads either an Excel workbook (.xlsx/.xls) or a CSV/TSV file into a unified sheet model.
 */
export async function loadSpreadsheetOrCsvFile(
  file: File,
  valueMode: 'values' | 'formulas' = 'values',
): Promise<UnifiedTabularData> {
  const lower = file.name.toLowerCase();
  if (lower.endsWith('.csv') || lower.endsWith('.tsv') || lower.endsWith('.txt') || file.type === 'text/csv') {
    if (file.size === 0) {
      throw new Error(`"${file.name}" is empty (0 bytes).`);
    }
    if (file.size > 25 * 1024 * 1024) {
      throw new Error(`"${file.name}" exceeds the 25 MB browser spreadsheet limit.`);
    }
    const text = await readFileAsText(file);
    return unifiedFromCsvText(text, file.name, 'csv');
  }

  const workbook = await parseExcelWorkbook(file);
  return unifiedFromParsedWorkbook(workbook, valueMode);
}

/**
 * Converts selected worksheets from an Excel/CSV file into a formatted Microsoft Word (.docx) document.
 */
export async function convertWorkbookToWordDocx(
  data: UnifiedTabularData,
  options: ExcelToWordOptions,
): Promise<{ blob: Blob; fileName: string; exportedSheets: number; exportedRows: number }> {
  const selectedSet = new Set(options.selectedSheetNames);
  const targets = data.sheets.filter((s) => selectedSet.has(s.name));
  if (targets.length === 0) {
    throw new Error('Select at least one worksheet to export to Word.');
  }

  const maxRows = options.maxRowsPerSheet ?? 2500;
  const blocks: DocxBlock[] = [];

  if (options.documentTitle?.trim()) {
    blocks.push({ type: 'heading', level: 1, text: options.documentTitle.trim() });
    blocks.push({
      type: 'paragraph',
      text: `Exported from ${data.fileName} · ${targets.length} ${targets.length === 1 ? 'worksheet' : 'worksheets'}`,
      muted: true,
      italic: true,
    });
  }

  let exportedRows = 0;

  targets.forEach((sheet, idx) => {
    if (idx > 0 && options.pageBreakBetweenSheets) {
      blocks.push({ type: 'pageBreak' });
    }
    if (options.includeSheetHeadings) {
      blocks.push({ type: 'heading', level: 2, text: sheet.name });
    }

    const sliced = sheet.matrix.slice(0, maxRows);
    exportedRows += sliced.length;

    if (sliced.length === 0) {
      blocks.push({ type: 'paragraph', text: '(Worksheet has no data rows)', italic: true, muted: true });
      return;
    }

    if (options.firstRowAsHeader && sliced.length >= 1) {
      const [headers, ...rows] = sliced;
      blocks.push({
        type: 'table',
        headers,
        rows,
        repeatHeader: options.repeatHeader,
        striped: options.stripedRows,
      });
    } else {
      blocks.push({
        type: 'table',
        rows: sliced,
        repeatHeader: false,
        striped: options.stripedRows,
      });
    }

    if (sheet.matrix.length > maxRows) {
      blocks.push({
        type: 'paragraph',
        text: `Note: Showing first ${maxRows.toLocaleString()} of ${sheet.matrix.length.toLocaleString()} rows in "${sheet.name}".`,
        italic: true,
        muted: true,
      });
    }
  });

  const blob = await buildDocxBlob({
    title: options.documentTitle?.trim() || data.fileName,
    orientation: options.orientation,
    theme: options.theme,
    blocks,
  });

  const stem = sanitizeFilename(data.fileName.replace(/\.(xlsx|xls|csv|tsv)$/i, ''), 'spreadsheet');
  return {
    blob,
    fileName: `${stem}.docx`,
    exportedSheets: targets.length,
    exportedRows,
  };
}

function coerceJsonValue(raw: string, trimValues: boolean, parseTypes: boolean): unknown {
  const val = trimValues ? raw.trim() : raw;
  if (!parseTypes) return val;
  if (val === '') return null;
  const lower = val.toLowerCase();
  if (lower === 'true') return true;
  if (lower === 'false') return false;
  if (lower === 'null') return null;
  if (/^-?(?:0|[1-9]\d*)(?:\.\d+)?$/.test(val)) {
    const num = Number(val);
    if (Number.isFinite(num)) return num;
  }
  return val;
}

function makeUniqueHeaders(rawHeaders: string[], colCount: number): string[] {
  const seen = new Map<string, number>();
  return Array.from({ length: colCount }, (_, i) => {
    const base = (rawHeaders[i] ?? '').trim() || `column_${i + 1}`;
    const count = seen.get(base) ?? 0;
    seen.set(base, count + 1);
    return count === 0 ? base : `${base}_${count + 1}`;
  });
}

function sheetToJsonStructure(sheet: UnifiedSheet, options: ExcelToJsonOptions): unknown {
  const matrix = sheet.matrix;
  if (matrix.length === 0) {
    return options.shape === 'keyed' ? {} : [];
  }

  if (options.shape === 'arrays') {
    return matrix.map((row) =>
      row.map((cell) => coerceJsonValue(cell, options.trimValues, options.parseTypes)),
    );
  }

  const colCount = Math.max(sheet.columnCount, matrix[0]?.length ?? 0);
  const headers = options.firstRowAsHeader
    ? makeUniqueHeaders(matrix[0] ?? [], colCount)
    : Array.from({ length: colCount }, (_, i) => `column_${i + 1}`);
  const dataRows = options.firstRowAsHeader ? matrix.slice(1) : matrix;

  if (options.shape === 'keyed') {
    const keyIdx = Math.max(0, Math.min(colCount - 1, options.keyColumnIndex));
    const keyed: Record<string, Record<string, unknown>> = {};
    dataRows.forEach((row, rIdx) => {
      const rawKey = (row[keyIdx] ?? '').trim() || `row_${rIdx + 1}`;
      const record: Record<string, unknown> = {};
      headers.forEach((header, cIdx) => {
        record[header] = coerceJsonValue(row[cIdx] ?? '', options.trimValues, options.parseTypes);
      });
      keyed[rawKey] = record;
    });
    return keyed;
  }

  return dataRows.map((row) => {
    const record: Record<string, unknown> = {};
    headers.forEach((header, cIdx) => {
      record[header] = coerceJsonValue(row[cIdx] ?? '', options.trimValues, options.parseTypes);
    });
    return record;
  });
}

/**
 * Converts an active sheet (or entire multi-sheet workbook) into formatted or minified JSON.
 */
export function convertTabularToJson(
  data: UnifiedTabularData,
  activeSheetIndex: number,
  options: ExcelToJsonOptions,
): { jsonText: string; recordCount: number } {
  if (options.shape === 'workbook') {
    const workbookObj: Record<string, unknown> = {};
    let total = 0;
    for (const sheet of data.sheets) {
      const rows = sheetToJsonStructure(sheet, { ...options, shape: 'objects' });
      workbookObj[sheet.name] = rows;
      if (Array.isArray(rows)) total += rows.length;
    }
    return {
      jsonText: JSON.stringify(workbookObj, null, options.indent === 0 ? undefined : options.indent),
      recordCount: total,
    };
  }

  const sheet = data.sheets[activeSheetIndex] ?? data.sheets[0];
  if (!sheet) {
    return { jsonText: '[]', recordCount: 0 };
  }

  const structured = sheetToJsonStructure(sheet, options);
  const recordCount = Array.isArray(structured)
    ? structured.length
    : Object.keys(structured as Record<string, unknown>).length;

  return {
    jsonText: JSON.stringify(structured, null, options.indent === 0 ? undefined : options.indent),
    recordCount,
  };
}

export function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Converts a spreadsheet/CSV sheet into XSS-safe Semantic, Styled, or Standalone HTML Table markup.
 */
export function convertSheetToHtmlTable(
  sheet: UnifiedSheet,
  options: ExcelToHtmlOptions,
): { htmlText: string; rowCount: number } {
  const matrix = sheet.matrix;
  if (matrix.length === 0) {
    return { htmlText: '<table><tbody></tbody></table>', rowCount: 0 };
  }

  const accent = /^#[0-9a-fA-F]{3,8}$/.test(options.accentColor ?? '')
    ? (options.accentColor as string)
    : '#1e40af';

  const hasHeader = options.firstRowAsHeader && matrix.length >= 1;
  const headerRow = hasHeader ? matrix[0] : null;
  const bodyRows = hasHeader ? matrix.slice(1) : matrix;

  const isStyled = options.stylePreset === 'styled' || options.stylePreset === 'standalone';

  const tableStyle = isStyled
    ? ' style="width:100%;border-collapse:collapse;font-family:system-ui,-apple-system,sans-serif;font-size:14px;line-height:1.45;border:1px solid #cbd5e1;"'
    : '';
  const thStyle = isStyled
    ? ` style="background:${accent};color:#ffffff;font-weight:600;text-align:left;padding:10px 12px;border:1px solid #cbd5e1;"`
    : '';
  const tdBaseStyle = 'padding:9px 12px;border:1px solid #e2e8f0;color:#0f172a;';

  const lines: string[] = [];
  if (options.responsiveWrapper) {
    lines.push('<div style="overflow-x:auto;">');
  }
  lines.push(`<table${tableStyle}>`);

  if (options.caption?.trim()) {
    const capStyle = isStyled
      ? ' style="caption-side:top;text-align:left;font-weight:700;font-size:16px;padding:0 0 10px 0;color:#0f172a;"'
      : '';
    lines.push(`  <caption${capStyle}>${escapeHtml(options.caption.trim())}</caption>`);
  }

  if (headerRow) {
    lines.push('  <thead>');
    lines.push('    <tr>');
    for (const cell of headerRow) {
      lines.push(`      <th${thStyle}>${escapeHtml(cell)}</th>`);
    }
    lines.push('    </tr>');
    lines.push('  </thead>');
  }

  lines.push('  <tbody>');
  bodyRows.forEach((row, rIdx) => {
    const stripe = isStyled && options.stripedRows && rIdx % 2 === 1 ? 'background:#f8fafc;' : 'background:#ffffff;';
    const tdStyle = isStyled ? ` style="${tdBaseStyle}${stripe}"` : '';
    lines.push('    <tr>');
    for (const cell of row) {
      lines.push(`      <td${tdStyle}>${escapeHtml(cell)}</td>`);
    }
    lines.push('    </tr>');
  });
  lines.push('  </tbody>');
  lines.push('</table>');
  if (options.responsiveWrapper) {
    lines.push('</div>');
  }

  const fragment = lines.join('\n');

  if (options.stylePreset === 'standalone') {
    const safeTitle = escapeHtml(options.title?.trim() || sheet.name || 'HTML Table');
    const standalone = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${safeTitle}</title>
  <style>
    body { margin: 24px; background: #f8fafc; color: #0f172a; font-family: system-ui, -apple-system, sans-serif; }
    .container { max-width: 1120px; margin: 0 auto; background: #ffffff; padding: 24px; border-radius: 12px; box-shadow: 0 1px 3px rgba(15,23,42,0.08); }
  </style>
</head>
<body>
  <div class="container">
${fragment}
  </div>
</body>
</html>`;
    return { htmlText: standalone, rowCount: bodyRows.length };
  }

  return { htmlText: fragment, rowCount: bodyRows.length };
}
