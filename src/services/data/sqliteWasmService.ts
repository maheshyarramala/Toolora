const SQLJS_VERSION = '1.13.0';
const SQLJS_BASE = `https://cdnjs.cloudflare.com/ajax/libs/sql.js/${SQLJS_VERSION}/`;

type SqlJsStatement = { step: () => boolean; getColumnNames: () => string[]; getAsObject: () => Record<string, unknown>; free: () => void };
type SqlJsDatabase = {
  prepare: (sql: string) => SqlJsStatement;
  close: () => void;
};
type SqlJsModule = { Database: new (data?: Uint8Array) => SqlJsDatabase };
type SqlJsWindow = Window & { initSqlJs?: (options: { locateFile: (file: string) => string }) => Promise<SqlJsModule> };

let sqlModulePromise: Promise<SqlJsModule> | null = null;

async function loadSqlJs(): Promise<SqlJsModule> {
  const target = window as SqlJsWindow;
  if (!target.initSqlJs) {
    await new Promise<void>((resolve, reject) => {
      const existing = document.querySelector<HTMLScriptElement>('script[data-toolora-sqljs="1"]');
      if (existing) {
        existing.addEventListener('load', () => resolve(), { once: true });
        existing.addEventListener('error', () => reject(new Error('Could not load the SQLite WebAssembly engine. Check your internet connection and retry.')), { once: true });
        if (target.initSqlJs) resolve();
        return;
      }
      const script = document.createElement('script');
      script.src = `${SQLJS_BASE}sql-wasm.js`;
      script.async = true;
      script.dataset.tooloraSqljs = '1';
      script.onload = () => resolve();
      script.onerror = () => reject(new Error('Could not load the SQLite WebAssembly engine. Check your internet connection and retry.'));
      document.head.appendChild(script);
    });
  }
  if (!target.initSqlJs) throw new Error('SQLite engine did not initialize.');
  return target.initSqlJs({ locateFile: (file) => `${SQLJS_BASE}${file}` });
}

export async function openSqliteReadOnly(file: File): Promise<{ database: SqlJsDatabase; tables: string[] }> {
  if (file.size > 50 * 1024 * 1024) throw new Error('SQLite files are limited to 50 MB in this browser workspace.');
  const bytes = new Uint8Array(await file.arrayBuffer());
  const header = new TextDecoder().decode(bytes.slice(0, 16));
  if (header !== 'SQLite format 3\u0000') throw new Error('This is not a valid SQLite 3 database file.');
  sqlModulePromise ??= loadSqlJs();
  const SQL = await sqlModulePromise;
  const database = new SQL.Database(bytes);
  const tablesResult = database.exec("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name");
  const tables = tablesResult[0]?.values.map((row) => String(row[0])) ?? [];
  return { database, tables };
}

export function runReadOnlySql(database: SqlJsDatabase, sql: string) {
  const statement = sql.trim();
  if (!statement) throw new Error('Enter a SQL query.');
  if (statement.length > 20_000) throw new Error('SQL queries are limited to 20,000 characters.');
  // Reject statement chaining even when a trailing semicolon is present. Semicolons inside
  // quoted strings/identifiers are not statement separators.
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
  const statementHandle = database.prepare(normalized);
  try {
    const columns = statementHandle.getColumnNames();
    const rows: unknown[][] = [];
    let totalRows = 0;
    while (statementHandle.step()) {
      totalRows += 1;
      if (rows.length < 1000) {
        const record = statementHandle.getAsObject();
        rows.push(columns.map((column) => record[column] ?? null));
      }
      if (totalRows > 1000) break;
    }
    return [{
      columns,
      rows,
      truncated: totalRows > 1000,
      totalRows,
    }];
  } finally {
    statementHandle.free();
  }
}

export type SqliteQueryResult = ReturnType<typeof runReadOnlySql>;
