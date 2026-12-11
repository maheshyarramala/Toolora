# Advanced Data Studio — implementation notes

The Advanced Data Studio adds a browser-local workspace alongside the original Phase 6 data tools. Existing CSV and spreadsheet utilities are preserved.

## Included in this release
- CSV profiling: empty/non-empty/unique/duplicate counts and numeric min/max/average/median.
- Exact duplicate-row detection and removal.
- Pivot-style grouping with row counts and numeric sums.
- Search filtering, trim/empty-row cleaning, and paginated previews.
- Safe CSV export (formula-injection neutralization), JSON export, and SQL INSERT/CREATE export with quoted values and sanitized identifiers.
- JSON validation/formatting and XML parser validation. Uploaded content is treated as data; it is never evaluated as code.
- Excel workbook sheet and formula-count inspection, first-sheet comparison between two workbooks, and JSON-to-XLSX export. XLSX VBA is not loaded and formulas are not executed.
- SQLite file signature inspection in read-only mode.

## Limits and remaining capabilities
- CSV input is capped at 50 MiB and 100,000 retained data rows (500 columns). PapaParse worker mode is enabled. The browser retains a bounded row set; the full source is not retained in application state.
- Excel input is capped at 50 MiB. SheetJS reads values/formula strings; formulas and macros are not executed.
- The JSON and XML panels currently provide safe validation/formatting rather than a full drag-and-drop tree mutation editor.
- SQLite query execution/table browsing, full recursive JSON/XML tree editing, and XLSX-to-JSON dedicated export remain follow-up work. Excel comparison currently compares first-sheet row content only; it does not reconcile formatting, formulas or multiple sheets. CSV charts visualize grouped sums as local bar charts. This UI does not claim those functions are complete.
