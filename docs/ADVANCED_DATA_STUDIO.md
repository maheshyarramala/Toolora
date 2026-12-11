# Advanced Data Studio — Phase 15 implementation

Advanced Data Studio (#111) extends the original Phase 6 data utilities without replacing them. Processing is browser-local; selected files and database contents are not uploaded.

## Available capabilities

- **CSV profiler and column statistics:** non-empty/empty/unique/duplicate counts and numeric min/max/average/median.
- **CSV pivot and chart:** group rows by a selected column, calculate row counts and numeric sums, and visualize grouped sums as a local bar chart.
- **CSV duplicate finder:** detect and remove exact duplicate rows.
- **CSV cleaner and filter:** trim cell whitespace, remove empty rows, search all columns or a selected column, and sort ascending/descending by a selected column.
- **Large CSV handling:** PapaParse worker mode; 50 MiB input cap, 100,000 retained data rows, and 500 columns. The preview is paginated and the clean/filter preview is bounded.
- **Safe exports:** formula-injection-neutralized CSV, JSON, and SQL CREATE/INSERT output.
- **JSON tree editor:** parse JSON into an editable recursive tree; edit scalar values, add object properties/array items, remove nodes, synchronize source JSON, and download formatted JSON. JSON-to-XLSX export is included.
- **XML tree editor:** parse a safe XML tree; edit element names, attributes, text, add/remove child elements, serialize and download XML. DOCTYPE and entity declarations are rejected to avoid entity-expansion attacks.
- **SQLite viewer and SQL runner:** lazy-load pinned [sql.js 1.13.0 (MIT)](https://cdnjs.com/libraries/sql.js/1.13.0) WebAssembly from cdnjs when a database is opened, validate SQLite 3 signature, list user tables, inspect tables, and run a restricted read-only SQL subset in a dedicated Web Worker. The WASM runtime is fetched from the public CDN; the database itself stays in worker memory.
- **Excel inspection:** inspect every worksheet, preview rows, list formula cell addresses/source expressions and cached values without executing formulas or VBA.
- **Excel comparison:** compare all sheet names in two workbooks, report missing sheets, differing row positions, and formula counts.
- **Excel to JSON:** export all workbook sheets as a named JSON object or as a flattened row list carrying sheet names and row numbers.
- **Data validation:** the existing Phase 6 Data Validator (#47) remains available and supports required, email, phone, numeric, integer, date, range, unique and allowlist checks with downloadable reports.

## Safety and resource limits

- CSV and Excel files are limited to 50 MiB each. CSV is limited to 100,000 retained data rows and 500 columns.
- SQLite files are limited to 50 MiB. SQL results are limited to 1,000 displayed rows per result set.
- SQLite query mode allows one SELECT, WITH, EXPLAIN, or an approved inspection PRAGMA at a time. Write statements, schema changes, transaction control, ATTACH/DETACH, and chained statements are blocked. Queries run against the in-memory sql.js database; no database file is written back.
- JSON and XML are parsed as data, never evaluated as code. XML DTD/entity declarations are rejected. The XML tree editor preserves element/attribute/text/child content but does not preserve comments, processing instructions, or original XML declaration.
- Excel formulas are inspected as formula strings and cached values; formulas and macros are never executed or recalculated. Workbook comparison is content-oriented and does not compare styles, charts, pivot caches, named ranges, or external links.
- CSV export neutralizes formula-like cell values to reduce spreadsheet formula injection.
- No upload endpoint is used for any Studio operation. SQLite engine code and its WASM binary are fetched from cdnjs on first use; this is a third-party static asset dependency and requires an internet connection for the first SQLite session.

## Validation

Automated tests cover the SQLite read-only SQL guard and chained-statement rejection, CSV filtering/sorting and formula-safe exports, XML tree parsing, escaping, and rejection of entity declarations/invalid XML names. The SQLite worker stops after collecting 1,001 rows and displays at most 1,000. The repository CI workflows run TypeScript, ESLint, Vitest, production build/bundle budgets, and Chromium smoke/accessibility tests.

## Known limitations

- SQLite is an in-memory, read-only viewer. Database write-back, editing, export, encryption/password support, extension loading, query cancellation, and large-database streaming are not provided.
- SQLite WASM runtime requires an internet connection on first use; it is not bundled into the app package.
- CSV parsing retains at most 100,000 data rows; additional rows are not available in the current in-memory workspace.
- CSV charts are grouped-sum bar charts, not a general-purpose chart designer.
- XML mixed-content ordering, comments, processing instructions, and declaration formatting are not retained by the tree model.
- Excel comparison checks worksheet names, row values, and formula counts; it does not reconcile formatting or advanced workbook objects.
- Browser memory, available codecs, and device performance can constrain larger workbooks and datasets.
