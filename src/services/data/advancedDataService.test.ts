import { describe, expect, it } from 'vitest';
import { cleanDataset, exportDatasetCsv, filterDataset, findDuplicateRows, normalizeDataset, protectSpreadsheetCell } from './advancedDataService';

const dataset = normalizeDataset([
  ['Name', 'Amount'],
  ['Aarav', '12'],
  ['Mira', '5'],
  ['Aarav', '12'],
  ['Zoya', '=1+1'],
]);

describe('Advanced Data Studio dataset operations', () => {
  it('profiles and removes exact duplicate rows without removing the first copy', () => {
    const duplicates = findDuplicateRows(dataset);
    expect(duplicates.duplicateIndexes).toEqual([2]);
    const cleaned = { ...dataset, rows: dataset.rows.filter((_, index) => !duplicates.duplicateIndexes.includes(index)) };
    expect(cleaned.rows).toHaveLength(3);
  });

  it('filters a selected column and sorts in both directions', () => {
    expect(filterDataset(dataset, 'aar', 0).map((row) => row[0])).toEqual(['Aarav', 'Aarav']);
    const numeric = normalizeDataset([['Name', 'Amount'], ['A', '12'], ['B', '5'], ['C', '2']]);
    expect(filterDataset(numeric, '', -1, 1, 'asc').map((row) => row[1])).toEqual(['2', '5', '12']);
    expect(filterDataset(numeric, '', -1, 1, 'desc').map((row) => row[1])).toEqual(['12', '5', '2']);
  });

  it('trims whitespace and removes fully empty rows', () => {
    const dirty = normalizeDataset([['Name', 'Amount'], ['  Mira  ', ' 4 '], ['', '   ']]);
    const cleaned = cleanDataset(dirty);
    expect(cleaned.rows).toEqual([['Mira', '4']]);
  });

  it('neutralizes spreadsheet formula-like values in CSV exports', () => {
    expect(protectSpreadsheetCell('=1+1')).toBe("'=1+1");
    expect(protectSpreadsheetCell('  @SUM(A1:A2)')).toBe("'  @SUM(A1:A2)");
    expect(protectSpreadsheetCell('-42')).toBe('-42');
    expect(exportDatasetCsv(dataset)).toContain("'=1+1");
  });
});
