import { describe, expect, it, vi } from 'vitest';
import { runReadOnlySql } from './sqliteWasmService';

function fakeDatabase() {
  return { exec: vi.fn((sql: string): Array<{ columns: string[]; values: unknown[][] }> => [{ columns: ['value'], values: [[sql]] }]), close: vi.fn() };
}

describe('SQLite read-only query guard', () => {
  it('allows one SELECT statement and strips a final terminator', () => {
    const db = fakeDatabase();
    const result = runReadOnlySql(db, 'SELECT 1;');
    expect(db.exec).toHaveBeenCalledWith('SELECT 1');
    expect(result[0].rows).toHaveLength(1);
  });

  it('allows semicolons inside quoted string values', () => {
    const db = fakeDatabase();
    expect(() => runReadOnlySql(db, "SELECT 'a;b';")).not.toThrow();
  });

  it('blocks writes and schema changes', () => {
    const db = fakeDatabase();
    for (const sql of ['INSERT INTO t VALUES (1)', 'UPDATE t SET x=1', 'DELETE FROM t', 'DROP TABLE t', 'PRAGMA writable_schema=ON']) {
      expect(() => runReadOnlySql(db, sql)).toThrow();
    }
    expect(db.exec).not.toHaveBeenCalled();
  });

  it('blocks chained statements even with a final semicolon', () => {
    const db = fakeDatabase();
    expect(() => runReadOnlySql(db, 'SELECT 1; PRAGMA writable_schema=ON;')).toThrow(/one SQL statement/i);
    expect(db.exec).not.toHaveBeenCalled();
  });

  it('caps query length and returned rows', () => {
    const db = fakeDatabase();
    expect(() => runReadOnlySql(db, 'SELECT ' + 'x'.repeat(20_001))).toThrow(/20,000/);
    db.exec.mockReturnValue([{ columns: ['value'], values: Array.from({ length: 1001 }, (_, i) => [i]) }]);
    const result = runReadOnlySql(db, 'SELECT value FROM items');
    expect(result[0].rows).toHaveLength(1000);
    expect(result[0].truncated).toBe(true);
    expect(result[0].totalRows).toBe(1001);
  });
});
