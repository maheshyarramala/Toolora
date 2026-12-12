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


## Phase 15 — Advanced Data Studio

**Implementation complete; automated CI verification pending for this commit.** Advanced Data Studio (#111) extends the existing Phase 6 data tools and preserves their routes and behavior.

Implemented scope:
- CSV profiler and column statistics; pivot grouping and grouped-sum bar charts; exact duplicate detection/removal; whitespace cleaning; column-scoped filtering and sorting; bounded large-CSV preview.
- Formula-injection-safe CSV, JSON, and SQL exports.
- Recursive JSON tree editing (scalar updates, add/remove object properties and array items) with JSON-to-XLSX and JSON download.
- Recursive XML tree editing (element names, attributes, text and child elements) with safe serialization/export. DOCTYPE/entity declarations are rejected.
- SQLite 3 database table listing and read-only query runner using a pinned sql.js WebAssembly runtime loaded on demand inside a dedicated Web Worker. Only one SELECT/WITH/EXPLAIN or approved inspection PRAGMA is allowed; write/schema/transaction statements and chained queries are blocked.
- Excel inspection across all worksheets, formula address/source/cached-value listing without formula execution, comparison of worksheet names/row contents/formula counts across two workbooks, and exports to sheet-keyed or row-oriented JSON.
- Existing Phase 6 Data Validator (#47) remains the dedicated validation tool.

Resource and privacy boundaries: CSV/Excel/SQLite files are limited to 50 MiB; CSV is capped at 100,000 retained rows and 500 columns; SQLite results display at most 1,000 rows. Selected files are not uploaded. SQLite's pinned WASM runtime is fetched from cdnjs on first use; database bytes stay in the worker. Formula and VBA execution is disabled.

See [Advanced Data Studio implementation notes](docs/ADVANCED_DATA_STUDIO.md). Known limitations include no SQLite write-back, database editing, encryption support, query cancellation or large-database streaming; XML comments/processing instructions/mixed-content ordering are not preserved; Excel comparison does not compare styles or advanced workbook objects.


## Phase 16 — Website & SEO Studio

**Implemented in the current main-branch delivery.** Website & SEO Studio (#112) adds a browser-local workspace with:
- Meta title/description and canonical tag generation, Open Graph and X/Twitter tags, plus approximate search/social previews.
- robots.txt generation with validated user-agent and path directives.
- XML sitemap generation from up to 5,000 unique absolute HTTP/HTTPS URLs.
- Schema.org JSON-LD builders for Organization, LocalBusiness, Article, Product, WebSite, and Person, plus basic JSON-LD syntax/context/type validation.
- SVG favicon generator with editable text, shape, and colors.
- Pasted HTML source audit for title, description, canonical, viewport, document language, H1 count, image alt attributes, Open Graph tags, descriptive links, and duplicate IDs.
- Keyword phrase occurrences/density, word/sentence/character counts, and approximate English Flesch Reading Ease score.

All processing is local to the browser; inputs are not uploaded or automatically persisted. The audit does not crawl live sites or inspect rendered JavaScript, HTTP headers, backlinks, performance, or rankings. JSON-LD validation is a basic structural check, not Google Rich Results Test. Readability scoring is an English-only heuristic.

See [Website & SEO Studio implementation notes](docs/WEBSITE_SEO_STUDIO.md).

## Repository audit — 2026-12-11

This status was reconciled against the current `main` branch, `README.md`, `TOOL_REGISTRY.md`, the Phase 14/15 implementation notes, and GitHub Actions results.

- **Phases 1–11 and 13:** recorded as completed in the roadmap and supported by the current README/registry documentation.
- **Phase 12:** implementation is complete and Media Studio (#109) is registered as available. Real-browser codec/device verification remains outstanding; this is a validation follow-up, not a missing implementation.
- **Phase 14:** both GitHub Actions workflows passed on the Phase 15 implementation commit (production quality gates and Chromium browser QA). Cloudflare Pages deployment was skipped because `CLOUDFLARE_API_TOKEN` and/or `CLOUDFLARE_ACCOUNT_ID` are not configured. Therefore CI is verified, but deployment/launch is not.
- **Phase 15:** Advanced Data Studio implementation is complete in source and includes SQLite WASM read-only browsing/querying, editable JSON/XML trees, multi-sheet Excel comparison/formula inspection, and workbook JSON exports. Core quality gates passed; browser QA and deployment status are recorded in GitHub Actions.
- **Tool count:** reconciled to 112 available tools; `TOOL_REGISTRY.md` now includes Advanced Data Studio (#111).

### Current delivery summary

- **Completed implementation phases:** 1–11 and 13.
- **Completed implementation with validation follow-up:** 12.
- **CI-verified infrastructure phase; deployment not verified:** 14.
- **Implemented; CI verified:** 15.
- **Implemented; verification pending on current commit:** 16.


## Phase 17 — PDF Redaction Studio

**Implemented in main; automated CI verification pending.** PDF Redaction Studio (#113) extends the existing PDF suite without duplicating the Phase 10 Advanced PDF Studio or the Phase 3 page organizer.

- Mouse/touch redaction rectangles across multiple pages, with page navigation, undo-last, clear-current-page, and clear-all controls.
- 150, 200, or 300 DPI output, capped at 20 megapixels per page.
- Export renders every page to pixels, applies opaque black pixels to marked areas, and rebuilds a new image-only PDF. It does not copy the original page text objects into the output.
- Explicit destructive-export acknowledgement, processing progress/cancellation, preview, and download.
- Local-only processing; no PDF upload. Maximum 100 pages per export.

Important trade-offs: every page is rasterized, so selectable/searchable text, forms, links, comments, bookmarks, attachments, layers, accessibility tags, and digital signatures are not preserved. Redaction is not legally certified; users must ensure boxes fully cover the intended content and inspect the exported file before sharing. See [PDF Redaction Studio notes](docs/PDF_REDACTION_STUDIO.md).

## Phase 18 — Professional Advanced Features Upgrade

**Implementation completed & locally verified (43 test files / 348 tests passing, 0 TS errors, 0 ESLint errors, 38.03 MiB build budget passed); CI / Cloudflare Pages deployment pending external credentials.**

- Conducted a full 113-tool audit ([`docs/PHASE18_FEATURE_AUDIT.md`](./docs/PHASE18_FEATURE_AUDIT.md)) and added zero new npm dependencies.
- Built a reusable browser-local Batch Processing Engine (`useBatchProcessor` + `BatchQueuePanel`) with bounded concurrency, cancellation, per-item & retry-all-failed recovery, filename deduplication, `ObjectUrlManager` cleanup, and ZIP export.
- Deeply upgraded flagship studios and category suites across all 12 categories: Advanced PDF Studio (#107), Photo Editor Studio (#108), Media Studio (#109) + Audio Tools (#89–#90), Website & SEO Studio (#112, including removal of `dangerouslySetInnerHTML`), Advanced Data Studio (#111), Developer tools (#25, #27, #30, #31), Security tools (#95, #98), Business tools (#48–#51, #55), Calculators (#58, #61, #62), Text tools (#66, #67, #71), Design tools (#77, #81), and Document Studio (#110).
- Preserved all 113 registered routes, browser-local privacy architecture, and backward compatibility with existing tests.

