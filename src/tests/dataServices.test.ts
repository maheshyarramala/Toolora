import JSZip from 'jszip';
import * as XLSX from 'xlsx';
import { describe, expect, it } from 'vitest';
import {
  countFormulaTriggerCells,
  detectCsvDelimiter,
  isFormulaTriggerCell,
  parseCsvText,
  sanitizeFormulaCell,
  serializeCsv,
  stripUtf8Bom,
} from '../services/data/csvCoreService';
import {
  convertCsvToJson,
  convertJsonToCsv,
  inspectJsonColumns,
} from '../services/data/csvJsonService';
import {
  extractCsvColumns,
  mergeCsvDatasets,
} from '../services/data/csvOperationsService';
import {
  buildInvalidRowsCsv,
  buildValidationReportCsv,
  buildValidationReportJson,
  validateDataset,
  type ColumnValidationRule,
} from '../services/data/dataValidatorService';
import {
  convertExcelSheetsToOutputs,
  convertExcelSheetToCsv,
  parseExcelWorkbook,
} from '../services/data/excelService';
import { createZipFromOutputs } from '../services/fileService';

function createRealExcelFile(bookType: 'xlsx' | 'xls', fileName: string): File {
  const wb = XLSX.utils.book_new();
  const sheet1 = XLSX.utils.aoa_to_sheet([
    ['Item', 'Qty', 'UnitPrice', 'Total'],
    ['Notebook', 2, 15, { t: 'n', v: 30, f: 'B2*C2' }],
    ['Pen, Blue', 5, 2.5, { t: 'n', v: 12.5, f: 'B3*C3' }],
  ]);
  const sheet2 = XLSX.utils.aoa_to_sheet([
    ['Code', 'Region', 'Status'],
    ['00105', '東京', 'Active'],
    ['00208', 'EU', ''],
  ]);
  XLSX.utils.book_append_sheet(wb, sheet1, 'Sales');
  XLSX.utils.book_append_sheet(wb, sheet2, 'Regions');

  const out = XLSX.write(wb, { bookType, type: 'array' }) as ArrayBuffer | Uint8Array;
  const bytes = out instanceof Uint8Array ? out : new Uint8Array(out);
  const buffer = bytes.slice().buffer;
  const mime =
    bookType === 'xlsx'
      ? 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      : 'application/vnd.ms-excel';
  return new File([buffer], fileName, { type: mime });
}

describe('Phase 6 — Core CSV Parsing, Escaping, BOM & Formula-Injection Protection', () => {
  it('parses RFC 4180 CSV with commas, escaped quotes, embedded newlines, Unicode, UTF-8 BOM, and preserves leading zeros', () => {
    const raw =
      '\uFEFFid,name,postal_code,note\n' +
      '00101,"Patel, Aarav",01100,"Says ""hello""\nfrom 東京"\n' +
      '00102,Sofia García,08001,Regular note';

    const parsed = parseCsvText(raw);
    expect(parsed.hasBom).toBe(true);
    expect(parsed.delimiter).toBe(',');
    expect(parsed.headers).toEqual(['id', 'name', 'postal_code', 'note']);
    expect(parsed.rows).toHaveLength(2);
    expect(parsed.rows[0]).toEqual([
      '00101',
      'Patel, Aarav',
      '01100',
      'Says "hello"\nfrom 東京',
    ]);
    expect(parsed.rows[1][0]).toBe('00102');
    expect(parsed.rows[1][2]).toBe('08001');
  });

  it('auto-detects comma, semicolon, tab, and pipe delimiters accurately', () => {
    expect(detectCsvDelimiter('a;b;c\n1;2;3').delimiter).toBe(';');
    expect(detectCsvDelimiter('a\tb\tc\n1\t2\t3').delimiter).toBe('\t');
    expect(detectCsvDelimiter('a|b|c\n1|2|3').delimiter).toBe('|');
    expect(detectCsvDelimiter('a,b,c\n"1;2",3,4').delimiter).toBe(',');
  });

  it('neutralizes formula-injection triggers while preserving negative numbers', () => {
    expect(isFormulaTriggerCell('=SUM(A1:A5)')).toBe(true);
    expect(isFormulaTriggerCell('+cmd|calc')).toBe(true);
    expect(isFormulaTriggerCell('@SUM(1+1)')).toBe(true);
    expect(isFormulaTriggerCell('-cmd|calc')).toBe(true);
    expect(isFormulaTriggerCell('\t=1+1')).toBe(true);
    expect(isFormulaTriggerCell('\r=1+1')).toBe(true);
    // Pure negative numeric literals stay intact
    expect(isFormulaTriggerCell('-42')).toBe(false);
    expect(isFormulaTriggerCell('-12.75')).toBe(false);

    expect(sanitizeFormulaCell('=HYPERLINK("https://example.com")')).toBe(
      '\'=HYPERLINK("https://example.com")',
    );
    expect(sanitizeFormulaCell('-42.5')).toBe('-42.5');

    const headers = ['label', 'amount', 'payload'];
    const rows = [['Refund', '-42.50', '=1+1']];
    expect(countFormulaTriggerCells(headers, rows)).toBe(1);

    const exported = serializeCsv(headers, rows, {
      protectFormulaInjection: true,
      includeUtf8Bom: true,
    });
    expect(stripUtf8Bom(exported).hasBom).toBe(true);
    expect(exported).toContain("'=1+1");
    expect(exported).toContain('-42.50');
  });

  it('handles 5,000-row CSV datasets cleanly without data loss', () => {
    const lines = ['row_id,code,amount'];
    for (let i = 1; i <= 5000; i += 1) {
      lines.push(`${String(i).padStart(5, '0')},ITEM-${i},${(i * 1.5).toFixed(2)}`);
    }
    const parsed = parseCsvText(lines.join('\n'));
    expect(parsed.rowCount).toBe(5000);
    expect(parsed.rows[0][0]).toBe('00001');
    expect(parsed.rows[4999][0]).toBe('05000');
  });
});

describe('Phase 6 — CSV to JSON & JSON to CSV Services', () => {
  it('converts CSV to JSON with duplicate/empty headers, custom headers, empty cell modes, and leading zeros intact', () => {
    const csv = 'id,name,name,,__proto__\n001,Maya,Lin,,safe';
    const res = convertCsvToJson(csv, { emptyCellMode: 'null', pretty: false });
    expect(res.ok).toBe(true);
    expect(res.headers).toEqual(['id', 'name', 'name_2', 'column_4', 'col___proto__']);
    expect(res.records[0]).toEqual({
      id: '001',
      name: 'Maya',
      name_2: 'Lin',
      column_4: null,
      col___proto__: 'safe',
    });
    expect(res.warnings.length).toBeGreaterThan(0);

    const omitRes = convertCsvToJson('a,b\n1,', { emptyCellMode: 'omit' });
    expect(omitRes.records[0]).toEqual({ a: '1' });

    const customRes = convertCsvToJson('001,Alice', {
      firstRowIsHeader: false,
      customHeaders: ['code', 'person'],
    });
    expect(customRes.records[0]).toEqual({ code: '001', person: 'Alice' });
  });

  it('converts JSON arrays to CSV with dot-flattening, stringify mode, column selection, and invalid JSON rejection', () => {
    const json = JSON.stringify([
      { id: '001', user: { email: 'a@example.com' }, note: 'hello, "world"', extra: null },
      { id: '002', user: { email: 'b@example.com' } },
    ]);

    const inspected = inspectJsonColumns(json, 'dot-flatten');
    expect(inspected.ok).toBe(true);
    if (inspected.ok) {
      expect(inspected.columns).toEqual(['id', 'user.email', 'note', 'extra']);
    }

    const flatRes = convertJsonToCsv(json, {
      nestedHandling: 'dot-flatten',
      selectedColumns: ['id', 'user.email', 'extra'],
      includeUtf8Bom: false,
    });
    expect(flatRes.ok).toBe(true);
    expect(flatRes.headers).toEqual(['id', 'user.email', 'extra']);
    // Missing/null fields remain empty string, never 0
    expect(flatRes.rows[0]).toEqual(['001', 'a@example.com', '']);
    expect(flatRes.rows[1]).toEqual(['002', 'b@example.com', '']);

    const strRes = convertJsonToCsv(json, { nestedHandling: 'stringify', includeUtf8Bom: false });
    expect(strRes.ok).toBe(true);
    expect(strRes.headers).toContain('user');
    expect(strRes.rows[0][1]).toBe('{"email":"a@example.com"}');

    const badObj = convertJsonToCsv('{"not":"array"}');
    expect(badObj.ok).toBe(false);
    expect(badObj.error).toMatch(/array of objects/i);

    const badPrimitive = convertJsonToCsv('[1, 2, 3]');
    expect(badPrimitive.ok).toBe(false);
    expect(badPrimitive.error).toMatch(/expected an object/i);
  });
});

describe('Phase 6 — Excel Viewer & Excel to CSV Services (.xlsx and .xls)', () => {
  it('parses real multi-sheet .xlsx and .xls workbooks, exposes formulas and values, and exports CSV & ZIP', async () => {
    const xlsxFile = createRealExcelFile('xlsx', 'quarterly.xlsx');
    const wb = await parseExcelWorkbook(xlsxFile);

    expect(wb.sheetNames).toEqual(['Sales', 'Regions']);
    expect(wb.sheets[0].hasFormulas).toBe(true);
    expect(wb.sheets[0].rows[1][3].displayValue).toBe('30');
    expect(wb.sheets[0].rows[1][3].formula).toBe('=B2*C2');
    expect(wb.sheets[1].rows[1][0].displayValue).toBe('00105');
    expect(wb.sheets[1].rows[1][1].displayValue).toBe('東京');

    const csvValues = convertExcelSheetToCsv(wb.sheets[0], {
      valueMode: 'values',
      includeUtf8Bom: false,
    });
    expect(csvValues.headers).toEqual(['Item', 'Qty', 'UnitPrice', 'Total']);
    expect(csvValues.rows[0][3]).toBe('30');

    const csvFormulas = convertExcelSheetToCsv(wb.sheets[0], {
      valueMode: 'formulas',
      protectFormulaInjection: true,
      includeUtf8Bom: false,
    });
    expect(csvFormulas.protectedFormulaCells).toBe(2);
    expect(csvFormulas.csvText).toContain("'=B2*C2");

    // Multi-sheet ZIP export
    const outputs = convertExcelSheetsToOutputs(wb, wb.sheetNames, { includeUtf8Bom: true });
    expect(outputs).toHaveLength(2);
    const zipResult = await createZipFromOutputs(outputs, 'quarterly-csv.zip');
    const loadedZip = await JSZip.loadAsync(await zipResult.blob.arrayBuffer());
    expect(Object.keys(loadedZip.files)).toHaveLength(2);

    // Legacy .xls support
    const xlsFile = createRealExcelFile('xls', 'legacy.xls');
    const xlsWb = await parseExcelWorkbook(xlsFile);
    expect(xlsWb.sheetNames).toEqual(['Sales', 'Regions']);
    expect(xlsWb.sheets[0].rows[1][0].displayValue).toBe('Notebook');
  });

  it('rejects disguised or corrupted files passed as .xlsx', async () => {
    const fakeFile = new File(['not a real excel archive'], 'spoofed.xlsx', {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    await expect(parseExcelWorkbook(fakeFile)).rejects.toThrow();
  });
});

describe('Phase 6 — CSV Merger & CSV Column Extractor Services', () => {
  it('merges CSV files in strict and flexible union modes with duplicate detection and removal', () => {
    const ds1 = {
      id: '1',
      fileName: 'a.csv',
      table: parseCsvText('id,name\n1,Alice\n2,Bob'),
    };
    const ds2 = {
      id: '2',
      fileName: 'b.csv',
      table: parseCsvText('ID,Name,City\n2,Bob,Delhi\n3,Cara,Pune'),
    };

    const strictFail = mergeCsvDatasets([ds1, ds2], { mode: 'strict' });
    expect(strictFail.ok).toBe(false);
    expect(strictFail.error).toMatch(/Strict header mismatch/i);

    const flex = mergeCsvDatasets([ds1, ds2], {
      mode: 'flexible',
      ignoreHeaderCase: true,
      removeDuplicates: false,
    });
    expect(flex.ok).toBe(true);
    expect(flex.headers).toEqual(['id', 'name', 'City']);
    expect(flex.mergedRowCount).toBe(4);
    // Missing City cells in ds1 stay empty string
    expect(flex.rows[0]).toEqual(['1', 'Alice', '']);

    // Duplicate removal test
    const ds3 = {
      id: '3',
      fileName: 'dup.csv',
      table: parseCsvText('id,name\n1,Alice\n4,Dan'),
    };
    const dedup = mergeCsvDatasets([ds1, ds3], {
      mode: 'strict',
      removeDuplicates: true,
    });
    expect(dedup.ok).toBe(true);
    expect(dedup.duplicateCountDetected).toBe(1);
    expect(dedup.duplicateCountRemoved).toBe(1);
    expect(dedup.mergedRowCount).toBe(3);
  });

  it('extracts, reorders, renames, filters empty rows, and deduplicates CSV columns', () => {
    const table = parseCsvText(
      'id,dept,email\n1,Eng,a@example.com\n2,Eng,a@example.com\n3,,\n4,Ops,b@example.com',
    );
    const extracted = extractCsvColumns(table, {
      columns: [
        { sourceIndex: 2, originalName: 'email', outputName: 'contact_email' },
        { sourceIndex: 1, originalName: 'dept', outputName: 'team' },
      ],
      filterEmptyMode: 'all-empty',
      removeDuplicates: true,
      includeUtf8Bom: false,
    });

    expect(extracted.ok).toBe(true);
    expect(extracted.headers).toEqual(['contact_email', 'team']);
    expect(extracted.emptyRowsFiltered).toBe(1);
    expect(extracted.duplicateCountRemoved).toBe(1);
    expect(extracted.rows).toEqual([
      ['a@example.com', 'Eng'],
      ['b@example.com', 'Ops'],
    ]);
  });
});

describe('Phase 6 — Data Validator Service (All 12 Rules & Reports)', () => {
  it('validates all 12 rules without mutating original data and builds invalid-rows & JSON/CSV reports', () => {
    const table = parseCsvText(
      [
        'id,name,email,phone,score,age,joined,tier',
        '001,Priya,priya@example.com,+91 9876543210,88.5,25,2026-02-28,pro',
        '001,,bad-email,123,120.5,16.5,2026-02-30,vip',
        '003,Al,ok@example.com,+1 415-555-0199,-5,30,15/03/2026,free',
      ].join('\n'),
    );

    const originalSnapshot = JSON.stringify(table.rows);

    const rules: ColumnValidationRule[] = [
      { id: 'r1', columnIndex: 0, type: 'unique' },
      { id: 'r2', columnIndex: 1, type: 'required' },
      { id: 'r3', columnIndex: 1, type: 'min-length', threshold: 3 },
      { id: 'r4', columnIndex: 1, type: 'max-length', threshold: 20 },
      { id: 'r5', columnIndex: 2, type: 'email' },
      { id: 'r6', columnIndex: 3, type: 'phone', phoneCountry: 'international' },
      { id: 'r7', columnIndex: 4, type: 'numeric' },
      { id: 'r8', columnIndex: 4, type: 'min-value', threshold: 0 },
      { id: 'r9', columnIndex: 4, type: 'max-value', threshold: 100 },
      { id: 'r10', columnIndex: 5, type: 'integer' },
      { id: 'r11', columnIndex: 6, type: 'date' },
      {
        id: 'r12',
        columnIndex: 7,
        type: 'allowed-values',
        allowedValues: ['free', 'pro', 'enterprise'],
      },
    ];

    const summary = validateDataset(table.headers, table.rows, rules);

    // Original data must never be mutated
    expect(JSON.stringify(table.rows)).toBe(originalSnapshot);

    expect(summary.totalRowsChecked).toBe(3);
    expect(summary.invalidRowCount).toBe(3); // row 1 fails unique id '001', row 2 fails many, row 3 fails min-length & min-value
    expect(summary.rowResults[0].cellErrors[0]?.reasons[0]).toMatch(/Duplicate value/i);
    expect(summary.rowResults[1].cellErrors[1]?.reasons[0]).toMatch(/Required/i);
    expect(summary.rowResults[1].cellErrors[2]?.reasons[0]).toMatch(/email/i);
    expect(summary.rowResults[1].cellErrors[3]?.reasons[0]).toMatch(/phone/i);
    expect(summary.rowResults[1].cellErrors[4]?.reasons[0]).toMatch(/exceeds maximum/i);
    expect(summary.rowResults[1].cellErrors[5]?.reasons[0]).toMatch(/whole integer/i);
    expect(summary.rowResults[1].cellErrors[6]?.reasons[0]).toMatch(/Invalid calendar date/i);
    expect(summary.rowResults[1].cellErrors[7]?.reasons[0]).toMatch(/allowed list/i);
    expect(summary.rowResults[2].cellErrors[1]?.reasons[0]).toMatch(/shorter than minimum/i);
    expect(summary.rowResults[2].cellErrors[4]?.reasons[0]).toMatch(/below minimum/i);

    const invalidCsv = buildInvalidRowsCsv(table.headers, table.rows, summary, {
      includeUtf8Bom: false,
    });
    expect(invalidCsv).toContain('validation_errors');
    expect(invalidCsv).toContain('Invalid calendar date');

    const reportCsv = buildValidationReportCsv(summary, { includeUtf8Bom: false });
    expect(reportCsv).toContain('row_number,column_name,cell_value,error_reasons');

    const reportJson = JSON.parse(buildValidationReportJson(summary, rules, table.headers));
    expect(reportJson.summary.totalRowsChecked).toBe(3);
    expect(reportJson.errors.length).toBeGreaterThan(5);
  });
});
