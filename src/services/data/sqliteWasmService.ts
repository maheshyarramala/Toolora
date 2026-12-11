const SQLJS_VERSION = '1.13.0';
const SQLJS_BASE = `https://cdnjs.cloudflare.com/ajax/libs/sql.js/${SQLJS_VERSION}/`;

export type SqliteQueryResult = Array<{
  columns: string[];
  rows: unknown[][];
  truncated: boolean;
  totalRows: number;
}>;

type PendingRequest = { resolve: (value: unknown) => void; reject: (reason: Error) => void };
export type SqliteSession = {
  worker: Worker;
  tables: string[];
  pending: Map<number, PendingRequest>;
  nextId: number;
};

const SQLITE_WORKER_SOURCE = `
let database = null;
let SQL = null;
const base = '${SQLJS_BASE}';
self.onmessage = async (event) => {
  const { id, type, buffer, sql } = event.data || {};
  try {
    if (type === 'open') {
      importScripts(base + 'sql-wasm.js');
      SQL = await self.initSqlJs({ locateFile: (file) => base + file });
      database = new SQL.Database(new Uint8Array(buffer));
      const found = database.exec("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name");
      const tables = found[0]?.values.map((row) => String(row[0])) || [];
      self.postMessage({ id, ok: true, tables });
      return;
    }
    if (type === 'query') {
      if (!database) throw new Error('Open a database first.');
      const statement = database.prepare(sql);
      try {
        const columns = statement.getColumnNames();
        const rows = [];
        let totalRows = 0;
        while (statement.step()) {
          totalRows += 1;
          if (rows.length < 1000) {
            const record = statement.getAsObject();
            rows.push(columns.map((column) => record[column] ?? null));
          }
          if (totalRows > 1000) break;
        }
        self.postMessage({ id, ok: true, result: [{ columns, rows, truncated: totalRows > 1000, totalRows }] });
      } finally {
        statement.free();
      }
    }
  } catch (error) {
    self.postMessage({ id, ok: false, error: error instanceof Error ? error.message : 'SQLite operation failed.' });
  }
};
`;

export function validateReadOnlySql(sql: string) {
  const statement = sql.trim();
  if (!statement) throw new Error('Enter a SQL query.');
  if (statement.length > 20_000) throw new Error('SQL queries are limited to 20,000 characters.');
  let quote = '';
  for (let index = 0; index < statement.length; index += 1) {
    const char = statement[index];
    if (quote) {
      if (char === quote && statement[index + 1] === quote) { index += 1; continue; }
      if (char === quote) quote = '';
      continue;
    }
    if (char === "'" || char === '"' || char === '`' || char === '[') { quote = char === '[' ? ']' : char; continue; }
    if (char === ';' && statement.slice(index + 1).trim()) throw new Error('Run one SQL statement at a time.');
  }
  const normalized = statement.endsWith(';') ? statement.slice(0, -1).trim() : statement;
  if (!/^(SELECT|WITH|EXPLAIN|PRAGMA\s+(table_info|table_xinfo|index_list|index_info|foreign_key_list|integrity_check|quick_check|database_list|compile_options)\b)/i.test(normalized)) {
    throw new Error('Read-only mode permits SELECT, WITH, EXPLAIN, and approved inspection PRAGMAs only. INSERT, UPDATE, DELETE, schema changes, ATTACH, and writes are blocked.');
  }
  if (/\b(INSERT|UPDATE|DELETE|REPLACE|CREATE|ALTER|DROP|VACUUM|REINDEX|ATTACH|DETACH|BEGIN|COMMIT|ROLLBACK|SAVEPOINT|RELEASE)\b/i.test(normalized)) {
    throw new Error('Write or database-control statements are blocked in read-only mode.');
  }
  return normalized;
}

function request<T>(session: SqliteSession, type: 'open' | 'query', payload: Record<string, unknown>, transfer: Transferable[] = []): Promise<T> {
  const id = session.nextId++;
  return new Promise<T>((resolve, reject) => {
    session.pending.set(id, { resolve: resolve as (value: unknown) => void, reject });
    session.worker.postMessage({ id, type, ...payload }, transfer);
  });
}

export async function openSqliteReadOnly(file: File): Promise<SqliteSession> {
  if (file.size > 50 * 1024 * 1024) throw new Error('SQLite files are limited to 50 MB in this browser workspace.');
  const buffer = await file.arrayBuffer();
  const header = new TextDecoder().decode(buffer.slice(0, 16));
  if (header !== 'SQLite format 3\u0000') throw new Error('This is not a valid SQLite 3 database file.');
  const workerUrl = URL.createObjectURL(new Blob([SQLITE_WORKER_SOURCE], { type: 'text/javascript' }));
  const worker = new Worker(workerUrl);
  const session: SqliteSession = { worker, tables: [], pending: new Map(), nextId: 1 };
  worker.onmessage = (event: MessageEvent<{ id: number; ok: boolean; tables?: string[]; result?: SqliteQueryResult; error?: string }>) => {
    const pending = session.pending.get(event.data.id);
    if (!pending) return;
    session.pending.delete(event.data.id);
    if (!event.data.ok) pending.reject(new Error(event.data.error || 'SQLite operation failed.'));
    else pending.resolve(event.data.tables ?? event.data.result ?? []);
  };
  worker.onerror = () => {
    for (const pending of session.pending.values()) pending.reject(new Error('SQLite worker stopped unexpectedly.'));
    session.pending.clear();
  };
  try {
    const tables = await request<string[]>(session, 'open', { buffer }, [buffer]);
    session.tables = tables;
    URL.revokeObjectURL(workerUrl);
    return session;
  } catch (error) {
    URL.revokeObjectURL(workerUrl);
    worker.terminate();
    throw error;
  }
}

export async function runReadOnlySql(session: SqliteSession, sql: string): Promise<SqliteQueryResult> {
  const normalized = validateReadOnlySql(sql);
  return request<SqliteQueryResult>(session, 'query', { sql: normalized });
}
