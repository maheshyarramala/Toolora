import { describe, expect, it } from 'vitest';
import { cleanDataset, exportDatasetCsv, exportDatasetSql, findDuplicateRows, normalizeDataset, parseJsonSafely, profileDataset, protectSpreadsheetCell, validateXmlSafely } from '../services/data/advancedDataService';

describe('Advanced Data Studio services', () => {
  it('caps retained rows while reporting the original row count for large datasets', () => {
    const input: unknown[][] = [['id','value'], ...Array.from({length: 120_000}, (_, i) => [String(i), String(i * 2)])];
    const result = normalizeDataset(input, 100_000);
    expect(result.rows).toHaveLength(100_000);
    expect(result.totalRows).toBe(120_000);
    expect(result.truncated).toBe(true);
  });
  it('rejects malformed or empty tabular input and deduplicates unsafe headers', () => {
    expect(() => normalizeDataset([])).toThrow();
    expect(normalizeDataset([['__proto__','name','name'],['x','A','B']]).headers).toEqual(['col___proto__','name','name_2']);
  });
  it('profiles columns and finds exact duplicate rows', () => {
    const data = normalizeDataset([['region','amount'],['West','10'],['West','10'],['East','5']]);
    expect(profileDataset(data)[1].average).toBeCloseTo(8.333, 2);
    expect(findDuplicateRows(data).duplicateCount).toBe(1);
    expect(cleanDataset({...data, rows:[['  West  ','10'],['','']]}).rows).toEqual([['West','10']]);
  });
  it('neutralizes formula injection in spreadsheet CSV exports', () => {
    const data = normalizeDataset([['name','payload'],['Alice','=HYPERLINK("x")'],['Bob','+cmd'],['C','-4'],['D','-cmd']]);
    const csv = exportDatasetCsv(data);
    expect(csv).toContain("'=HYPERLINK");
    expect(csv).toContain("'+cmd");
    expect(csv).toContain('-4');
    expect(csv).toContain("'-cmd");
    expect(protectSpreadsheetCell('\\t=1+1')).toBe("'\\t=1+1");
    expect(protectSpreadsheetCell('\\r@SUM(1)')).toBe("'\\r@SUM(1)");
  });
  it('quotes SQL literals and sanitizes SQL table identifiers', () => {
    const sql = exportDatasetSql(normalizeDataset([['name'],["O'Brien"]]), 'bad table; DROP TABLE users');
    expect(sql).toContain('bad_table__DROP_TABLE_users');
    expect(sql).toContain("O''Brien");
  });
  it('rejects malformed JSON and validates XML without executing content', () => {
    expect(parseJsonSafely('{oops').ok).toBe(false);
    expect(parseJsonSafely('{"a":1}').ok).toBe(true);
    expect(validateXmlSafely('<root/>').ok).toBe(true);
    expect(validateXmlSafely('<root>').ok).toBe(false);
  });
});
