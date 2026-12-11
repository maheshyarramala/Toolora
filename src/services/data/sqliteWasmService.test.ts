import { describe, expect, it } from 'vitest';
import { validateReadOnlySql } from './sqliteWasmService';

describe('SQLite read-only query guard', () => {
  it('allows one SELECT statement and strips a final terminator', () => {
    expect(validateReadOnlySql('SELECT 1;')).toBe('SELECT 1');
  });

  it('allows semicolons inside quoted string values', () => {
    expect(validateReadOnlySql("SELECT 'a;b';")).toBe("SELECT 'a;b'");
  });

  it('allows safe inspection PRAGMAs', () => {
    expect(validateReadOnlySql('PRAGMA table_info(customers);')).toBe('PRAGMA table_info(customers)');
    expect(validateReadOnlySql('EXPLAIN SELECT * FROM customers')).toBe('EXPLAIN SELECT * FROM customers');
  });

  it('blocks writes and schema changes', () => {
    for (const sql of ['INSERT INTO t VALUES (1)', 'UPDATE t SET x=1', 'DELETE FROM t', 'DROP TABLE t', 'PRAGMA writable_schema=ON', 'ATTACH DATABASE "x" AS y']) {
      expect(() => validateReadOnlySql(sql)).toThrow();
    }
  });

  it('blocks chained statements even with a final semicolon', () => {
    expect(() => validateReadOnlySql('SELECT 1; PRAGMA writable_schema=ON;')).toThrow(/one SQL statement/i);
  });

  it('caps query length', () => {
    expect(() => validateReadOnlySql('SELECT ' + 'x'.repeat(20_001))).toThrow(/20,000/);
  });
});
