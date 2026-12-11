# Toolora Development Roadmap

Toolora is delivered through structured product phases to ensure every released utility is genuinely functional, accessible, and tested.

| Phase | Scope | Status |
| :--- | :--- | :--- |
| **Phase 1** | **Foundation:** Branding, design system, light/dark themes, homepage, header/footer, global search, 12 category pages, 106-tool registry, SEO, docs, and base tests. | **Completed** |
| **Phase 2** | **Reusable Tool Engine:** Shared `FileUploader`, drag-and-drop, binary magic-byte validation, 8-state processing lifecycle, genuine progress bar, `OutputPanel` + JSZip downloads, `ObjectUrlManager`, `ToolWorkspace`, and Web Worker runner. | **Completed** |
| **Phase 3** | **PDF Tools (12):** Merger, Splitter, Compressor, Rotator, Page Reorder, Extract Pages, Page Numbers, Watermark, Signer, PDF to Image, Protection/Unlocking, Viewer & Metadata (`pdf-lib`, `pdfjs-dist`, `jszip`). | **Completed — all 12 tools registered and implemented; latest production quality-gates workflow passed.** |
| **Phase 4** | **Image Tools (12):** Compressor, Resizer, Cropper, Converter, Rotator, Watermark, Filters, Color Extractor, Browser Background Removal, Metadata Viewer, Image ↔ Base64. | Planned |
| **Phase 5** | **Developer Tools (15):** JSON/HTML/CSS/JS/XML/SQL Formatters, JSON Validator, Regex Tester, Base64, URL Codec, JWT Decoder, UUID, Hash, Timestamp, Markdown Editor. | Planned |
| **Phase 6** | **Data & Spreadsheet Tools (8):** CSV Viewer, CSV Editor, CSV ↔ JSON, Excel to CSV, Duplicate Finder, Data Cleaner, Spreadsheet Analyzer (`papaparse`, `xlsx`). | Planned |
| **Phase 7** | **Business (8), Calculators (10) & Text (10):** Invoices, Receipts, Quotations, Indian GST tools, P&L, EMI/Loan/Interest/Date calculators, Word/Char Counter, Diff, Text utilities. | Planned |
| **Phase 8** | **Design (8), QR & Barcode (5) & Productivity (8):** Color/CSS generators, WCAG Contrast, QR/Wi-Fi/vCard/Barcode tools, Unit Converter, Manual Currency Calculator, Timers, World Clock, Daily Planner. | Planned |
| **Phase 9** | **Media (5) & Security (5):** Audio/Video browser API tools with codec disclosures, Web Crypto Password, SHA Hash, File Checksum, Secure Random, Text Encoding. | Planned |
| **Phase 10** | **Advanced PDF Studio:** Local PDF OCR, annotations, form filling, comparison, cropping, and metadata editing. | Completed |
| **Phase 11** | **Photo Editor Studio:** Layered browser-local image editing, filters, projects, and export. | Completed |
| **Phase 12** | **Media Studio:** Lazy-loaded browser-local audio/video conversion, trimming, merging, transformations, and metadata; finish real-browser codec verification. | In Progress |
| **Phase 13** | **Document Studio:** Browser-local Markdown document editor, templates, safe import/preview, HTML/Markdown/TXT export, and browser print-to-PDF. | Completed |
| **Phase 14** | **Final QA, Security, Performance & Launch:** Chromium smoke E2E, critical axe-core homepage accessibility gate, production bundle budgets, Cloudflare Pages security/cache headers, and optional credential-gated deployment. Firefox/WebKit, full accessibility review, and real-user Core Web Vitals remain follow-up work. | Implementation Added — CI Validation Pending |


## Phase 15 — Advanced Data Studio (initial implementation)

Added a new Advanced Data Studio without replacing the existing Phase 6 data tools. The workspace includes CSV profiling and column statistics, exact duplicate detection/removal, pivot-style grouping and grouped-sum bar charts, filtering and cleanup, formula-safe CSV export, JSON/SQL export, JSON formatting and JSON-to-XLSX export, XML validation, Excel worksheet/formula metadata inspection, first-sheet workbook comparison, and JSON export from loaded spreadsheet data. CSV parsing uses PapaParse worker mode with a 50 MiB file cap and a 100,000-row retained-data cap. Formula and macro execution is disabled.

**Known follow-up work:** SQLite WASM table browsing/query runner, full interactive JSON/XML tree editing, and full multi-sheet Excel comparison are not complete in this initial implementation. See [docs/ADVANCED_DATA_STUDIO.md](docs/ADVANCED_DATA_STUDIO.md).
