import { format, type KeywordCase, type SqlLanguage } from 'sql-formatter';

export type SqlDialectOption = 'sql' | 'postgresql' | 'mysql' | 'sqlite' | 'tsql';
export type SqlKeywordCaseOption = 'upper' | 'lower' | 'preserve';
export type SqlIndentOption = 2 | 4;

export interface SqlFormatOptions {
  language?: SqlDialectOption;
  keywordCase?: SqlKeywordCaseOption;
  tabWidth?: SqlIndentOption;
}

export interface SqlFormatResult {
  ok: boolean;
  output?: string;
  error?: string;
}

export const SQL_DIALECT_LABELS: Record<SqlDialectOption, string> = {
  sql: 'Standard SQL',
  postgresql: 'PostgreSQL',
  mysql: 'MySQL',
  sqlite: 'SQLite',
  tsql: 'T-SQL (SQL Server)',
};

export const SAMPLE_SQL = `select u.id, u.full_name, count(o.id) as total_orders, sum(o.amount) as revenue from users u inner join orders o on o.user_id = u.id where o.status = 'completed' and o.created_at >= '2026-01-01' group by u.id, u.full_name having count(o.id) >= 2 order by revenue desc limit 25;`;

const MAX_SQL_BYTES = 2 * 1024 * 1024; // 2 MB safe cap

export function formatSqlQuery(input: string, options: SqlFormatOptions = {}): SqlFormatResult {
  if (!input.trim()) {
    return {
      ok: false,
      error: 'Enter a SQL query to format.',
    };
  }
  if (new TextEncoder().encode(input).byteLength > MAX_SQL_BYTES) {
    return {
      ok: false,
      error: 'SQL input exceeds the 2 MB browser-safe formatting limit.',
    };
  }

  try {
    const formatted = format(input, {
      language: (options.language ?? 'sql') as SqlLanguage,
      keywordCase: (options.keywordCase ?? 'upper') as KeywordCase,
      tabWidth: options.tabWidth ?? 2,
      linesBetweenQueries: 2,
    });
    return {
      ok: true,
      output: formatted,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Unable to format SQL query.',
    };
  }
}
