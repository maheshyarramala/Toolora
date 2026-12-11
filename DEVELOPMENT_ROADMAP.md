# Toolora Development Roadmap

Toolora is delivered through structured product phases to ensure every released utility is genuinely functional, accessible, and tested.

| Phase | Scope | Status |
| :--- | :--- | :--- |
| **Phase 1** | **Foundation:** Branding, design system, light/dark themes, homepage, header/footer, global search, 12 category pages, 106-tool registry, SEO, docs, and base tests. | **Completed** |
| **Phase 2** | **Reusable Tool Engine:** Shared `FileUploader`, drag-and-drop, binary magic-byte validation, 8-state processing lifecycle, genuine progress bar, `OutputPanel` + JSZip downloads, `ObjectUrlManager`, `ToolWorkspace`, and Web Worker runner. | **Completed** |
| **Phase 3** | **PDF Tools (12):** Merger, Splitter, Compressor, Rotator, Page Reorder, Extract Pages, Page Numbers, Watermark, Signer, PDF to Image, Protection/Unlocking, Viewer & Metadata (`pdf-lib`, `pdfjs-dist`, `jszip`). | **Completed — all 12 tools registered and implemented; latest production quality-gates workflow passed.** |
| **Phase 4** | **Image Tools (12):** Compressor, Resizer, Cropper, Converter, Rotator, Watermark, Filters, Color Extractor, Browser Background Removal, Metadata Viewer, Image ↔ Base64. | **Completed** — all 12 image tools are registered as available in `TOOL_REGISTRY.md`; browser-local Canvas/EXIF/background-removal implementations are documented. |
| **Phase 5** | **Developer Tools (15):** JSON/HTML/CSS/JS/XML/SQL Formatters, JSON Validator, Regex Tester, Base64, URL Codec, JWT Decoder, UUID, Hash, Timestamp, Markdown Editor. | **Completed** — all 15 developer tools are registered as available; safety notes and worker-based regex/diff processing are documented. |
| **Phase 6** | **Data & Spreadsheet Tools (8):** CSV Viewer, CSV Editor, CSV ↔ JSON, Excel to CSV, Duplicate Finder, Data Cleaner, Spreadsheet Analyzer (`papaparse`, `xlsx`). | **Completed** — all 8 original CSV/Excel tools are registered as available; Advanced Data Studio is tracked separately under Phase 15. |
| **Phase 7** | **Business (8), Calculators (10) & Text (10):** Invoices, Receipts, Quotations, Indian GST tools, P&L, EMI/Loan/Interest/Date calculators, Word/Char Counter, Diff, Text utilities. | **Completed** — 28 tools across Business, Calculators, and Text are registered as available. |
| **Phase 8** | **Design (8), QR & Barcode (5) & Productivity (8):** Color/CSS generators, WCAG Contrast, QR/Wi-Fi/vCard/Barcode tools, Unit Converter, Manual Currency Calculator, Timers, World Clock, Daily Planner. | **Completed** — 21 tools across Design, QR & Barcode, and Productivity are registered as available. |
| **Phase 9** | **Media (5) & Security (5):** Audio/Video browser API tools with codec disclosures, Web Crypto Password, SHA Hash, File Checksum, Secure Random, Text Encoding. | **Completed** — all 10 Media and Security tools are registered as available. |
| **Phase 10** | **Advanced PDF Studio:** Local PDF OCR, annotations, form filling, comparison, cropping, and metadata editing. | Completed |
| **Phase 11** | **Photo Editor Studio:** Layered browser-local image editing, filters, projects, and export. | Completed |
| **Phase 12** | **Media Studio:** Lazy-loaded browser-local audio/video conversion, trimming, merging, transformations, and metadata; finish real-browser codec verification. | **Implementation Completed** — Media Studio (#109) and its worker/tests are present; real-browser codec/device verification remains a deployment follow-up. |
| **Phase 13** | **Document Studio:** Browser-local Markdown document editor, templates, safe import/preview, HTML/Markdown/TXT export, and browser print-to-PDF. | Completed |
| **Phase 14** | **Final QA, Security, Performance & Launch:** Chromium smoke E2E, critical axe-core homepage accessibility gate, production bundle budgets, Cloudflare Pages security/cache headers, and optional credential-gated deployment. Firefox/WebKit, full accessibility review, and real-user Core Web Vitals remain follow-up work. | **CI Verified** — both production quality-gates and Chromium browser-QA workflows passed for the Phase 15 implementation commit. Cloudflare deployment was skipped because deployment credentials are not configured; launch is not verified. |


## Phase 15 — Advanced Data Studio (initial implementation)

Added a new Advanced Data Studio without replacing the existing Phase 6 data tools. The workspace includes CSV profiling and column statistics, exact duplicate detection/removal, pivot-style grouping and grouped-sum bar charts, filtering and cleanup, formula-safe CSV export, JSON/SQL export, JSON formatting and JSON-to-XLSX export, XML validation, Excel worksheet/formula metadata inspection, first-sheet workbook comparison, and JSON export from loaded spreadsheet data. CSV parsing uses PapaParse worker mode with a 50 MiB file cap and a 100,000-row retained-data cap. Formula and macro execution is disabled.

**Known follow-up work:** SQLite WASM table browsing/query runner, full interactive JSON/XML tree editing, and full multi-sheet Excel comparison are not complete in this initial implementation. See [docs/ADVANCED_DATA_STUDIO.md](docs/ADVANCED_DATA_STUDIO.md).


## Repository audit — 2026-12-11

This status was reconciled against the current `main` branch, `README.md`, `TOOL_REGISTRY.md`, the Phase 14/15 implementation notes, and GitHub Actions results.

- **Phases 1–11 and 13:** recorded as completed in the roadmap and supported by the current README/registry documentation.
- **Phase 12:** implementation is complete and Media Studio (#109) is registered as available. Real-browser codec/device verification remains outstanding; this is a validation follow-up, not a missing implementation.
- **Phase 14:** both GitHub Actions workflows passed on the Phase 15 implementation commit (production quality gates and Chromium browser QA). Cloudflare Pages deployment was skipped because `CLOUDFLARE_API_TOKEN` and/or `CLOUDFLARE_ACCOUNT_ID` are not configured. Therefore CI is verified, but deployment/launch is not.
- **Phase 15:** initial Advanced Data Studio beta is present and CI-verified; it is not complete. SQLite WASM browsing/query execution, full JSON/XML tree editing, dedicated XLSX-to-JSON export, and full multi-sheet Excel comparison remain open.
- **Tool-count discrepancy:** `README.md` currently claims 111 tools, while `TOOL_REGISTRY.md` is headed 110 tools and enumerates tools #1–#110. Reconcile the count and ensure the Phase 15 workspace is represented consistently in the registry before claiming 111 available tools.

### Current delivery summary

- **Completed implementation phases:** 1–11 and 13.
- **Completed implementation with validation follow-up:** 12.
- **CI-verified infrastructure phase; deployment not verified:** 14.
- **In progress:** 15.
