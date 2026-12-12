# Changelog

All notable changes to Toolora are documented in this file.

## [1.1.0] — Phase 18: Professional Advanced Features Upgrade

### Security & Architecture
- **Zero New Dependencies:** Implemented all Phase 18 upgrades using existing audited packages and native Web APIs (`package.json` unchanged).
- **SVG Preview Hardening (#112 & #81):** Eliminated `dangerouslySetInnerHTML` from Website & SEO Studio favicon preview and implemented sanitized SVG icon previews using `DOMPurify` + `data:image/svg+xml;charset=utf-8` inside `<img>`.
- **Sandboxed Live Playground (#27):** Added an isolated HTML/CSS/JS live preview inside HTML Formatter strictly constrained to `<iframe sandbox="allow-scripts">` (never `allow-same-origin`) with origin-agnostic `postMessage` console capture.
- **Safe Formula Evaluation (#111):** Built a pure recursive-descent arithmetic expression evaluator for computed dataset columns (zero `eval`/`Function`).
- **Reusable Batch Processing Engine (`src/hooks/useBatchProcessor.ts`, `src/components/engine/BatchQueuePanel.tsx`):** Per-file status queue, bounded concurrency, `AbortController` cancel, single-item & batch retry, duplicate output filename deduplication, `ObjectUrlManager` cleanup, and individual/ZIP downloads.

### Upgraded Tools Across All 12 Categories
- **PDF (#107 Advanced PDF Studio):** Page operations (insert blank, duplicate, delete, rotate, reorder, extract range), header/footer/watermark engine, sticky-note annotations, pixel-diff comparison view, AcroForm validation + flatten option, optimization presets with before/after size readout, and page-range OCR with confidence & searchable PDF export.
- **Image (#108 Photo Editor Studio):** Layer lock, inline rename, duplicate, group/ungroup, blend modes, alignment/distribution, snapping/grid, zoom/pan, keyboard shortcuts, labeled Undo/Redo history panel, expanded adjustments (exposure, temperature, tint, highlights, shadows, gamma, vignette), circular/rounded clip masks, and integrated Batch Resize/Convert/Optimize tab.
- **Media (#109 Media Studio, #89 Audio Converter, #90 Audio Trimmer):** Live local audio/video preview players, decoded audio waveform preview, video resolution/FPS/bitrate controls, Audio Converter batch queue + gain/fade DSP + multi-clip WAV merge, and Audio Trimmer gain/fade controls.
- **SEO (#112 Website & SEO Studio):** Severity-ranked HTML/heading/link/Twitter/accessibility audit, robots.txt & XML sitemap validators, JSON-LD rich-snippet preview, and PDF/CSV/JSON report exports.
- **Data (#111 Advanced Data Studio):** Multi-column filters/sorts, column split/merge/find-replace/key-dedup/type-normalization, safe computed columns, 7 SVG chart types (Bar/Line/Area/Pie/Donut/Scatter/Histogram) with SVG/PNG export, JSON Schema/JSONPath/Diff/TypeScript/JSON↔XML/XML XPath workbench, Excel cell-level diff & stats, and SQLite schema explorer + `EXPLAIN QUERY PLAN` + query history + execution timing + CSV/JSON result export.
- **Developer & Security (#25, #27, #30, #31, #95, #98):** JSON Formatter Schema/JSONPath/TypeScript/Diff tabs, HTML Formatter sandboxed playground, SQL Formatter structural diagnostics, Regex Tester token-by-token explainer, File Signature Inspector PEM/ASN.1 DER X.509 certificate parser + Web Crypto SHA-256 fingerprint, and Text Encoding file-to-Base64 & Base64-to-file mode.
- **Business, Calculators, Text, Design & Document (#48–#51, #55, #58, #61–#62, #66–#67, #71, #77, #81, #110):** Per-line GST slabs, round-off, Delivery Challan mode, signature embedding, named local templates; Cash Flow Statement + PDF export; Loan EMI prepayment simulator, yearly amortization, Scenario A/B & CSV export; Compound Interest SIP/FD presets, inflation-adjusted real value, scenario bands & CSV export; Multi-Item GST slab breakdown & CSV export; Word Counter readability & keyword density; Character Counter Unicode/UTF-8 inspector; Find & Replace multi-file `.txt` batch mode; Color Palette W3C Design Tokens, Tailwind v4 `@theme` & typography preview; CSS Button responsive viewport frame & sanitized SVG icon inspector; Document Studio direct browser-local `pdf-lib` PDF export & readability indicator.

### Verification
- **Audit & Tests:** Added `docs/PHASE18_FEATURE_AUDIT.md`, `src/tests/phase18AdvancedFeatures.test.ts`, and `src/tests/phase18AdvancedUi.test.tsx`. Verified **43/43 test files (348/348 tests)** passing, `tsc --noEmit` (0 errors), `eslint .` (0 errors), Vite build passing, and bundle budget check passing (**38.03 MiB** across 206 files).

## [1.0.0] — Phase 17: PDF Redaction Studio

### Added
- **PDF Redaction Studio (#113):** New browser-local workflow for drawing multi-page redaction boxes with mouse/touch, navigating pages, undoing the last box, clearing the current page or all boxes, choosing 150/200/300 DPI, and exporting with explicit destructive confirmation.
- **Pixel-level rebuild:** Every page is rendered to pixels, opaque black redaction rectangles are applied, and a new image-only PDF is built. Original text objects and hidden PDF objects are not copied. Generic creator/producer metadata replaces source metadata.
- **Safety boundaries:** 100-page export cap, 20-megapixel per-page cap, progress/cancellation, preview and download. Output loses searchable text, forms, links, comments, bookmarks, attachments, layers, accessibility tags and signatures; redaction is not legally certified.
- **Tests and documentation:** Added rectangle validation tests and `docs/PDF_REDACTION_STUDIO.md`.



## [0.9.0] — Phase 9: Media Tools + Security Tools + Final 106-Tool Completion

### Added
- **Single Audited Dependency (`gifenc@1.0.3`, MIT, zero dependencies, 0 advisories):** Selected after evaluating and rejecting `ffmpeg.wasm` (~31 MB WASM + COOP/COEP header conflicts) and `lamejs` (unmaintained since 2018, broken ESM globals). All other Media & Security tools use native browser APIs (Web Audio API, HTML5 Canvas, `MediaRecorder`, Web Crypto API).
- **Shared Media Processing Infrastructure (`src/services/media/`, `src/workers/gif.worker.ts`, `src/components/media/MediaShared.tsx`):** Runtime codec/capability detection (`codecSupportService`), Web Audio decoding + genuine 16/32-bit RIFF/WAVE PCM encoding + channel mixing/resampling + MediaRecorder encoding (`audioEngineService`), Canvas + `captureStream` + Web Audio audio-preserving real-time video re-encoding (`videoEngineService`), off-main-thread GIF89a quantization/LZW Web Worker (`gif.worker.ts` + `gifEncoderService`), and shared Media UI (`MediaCapabilityBanner`, `MediaMetadataPanel`, `MediaProgressBar`, `MediaTimelineControls`, `AudioWaveformView`).
- **5 Functional Media Tools (`src/tools/media/`):**
  89. **Audio Converter** (`/tools/audio-converter`) — Multi-file batch conversion with ZIP export; instant offline 16-bit PCM & 32-bit Float WAV plus runtime-probed `MediaRecorder` formats (WebM Opus, OGG Opus, M4A AAC); sample rate & Mono/Stereo controls; honest disclosure explaining why native browser MP3 encoding is omitted.
  90. **Audio Trimmer** (`/tools/audio-trimmer`) — Decoded SVG waveform visualization, start/end sliders and numeric bounds, segment audition playback, WAV & runtime-probed MediaRecorder export.
  91. **Video Trimmer** (`/tools/video-trimmer`) — Video preview, start/end timeline bounds, segment audition, preserve-audio toggle, real-time Canvas + `MediaRecorder` re-encoding with explicit non-stream-copy disclosure and 3-minute safety cap.
  92. **Video to GIF** (`/tools/video-to-gif`) — Dedicated Web Worker `gifenc` GIF89a creation with FPS (2–20), width (64–960px), palette (64/128/256), quality, loop, estimated size, and strict 15-second / 300-frame browser memory caps.
  93. **Video Compressor** (`/tools/video-compressor`) — Real-time Canvas resolution scaling (Original/720p/480p/360p) and bitrate presets (600 kbps / 1.2 Mbps / 2.5 Mbps) with honest measured size reduction reporting and explicit warning whenever output is larger than input.
- **Duplicate Tool Resolution (#33 vs #95):** Preserved Phase 5 `#33 Hash Generator` (`/tools/hash-generator`) intact, reused and extended `src/services/developer/hashService.ts` (`verifyExpectedChecksum`) for `#96 File Checksum Calculator`, added a canonical redirect from `/tools/sha-hash-generator` → `/tools/hash-generator`, and filled slot `#95` with the distinct **File Type & Signature Inspector** (`/tools/file-signature-inspector`).
- **5 Functional Security Tools (`src/services/security/`, `src/tools/security/`):**
  94. **Password Generator** (`/tools/password-generator`) — Exclusive `crypto.getRandomValues()` with unbiased rejection sampling & Fisher–Yates shuffle (zero `Math.random()`), length 4–128, character class toggles, ambiguous filter, custom charset, batch 1–50, honest entropy guidance, zero `localStorage`.
  95. **File Type & Signature Inspector** (`/tools/file-signature-inspector`) — Reads strictly the first 256 bytes locally; detects 25+ magic-byte signatures, flags extension mismatches, double extensions, and disguised executables (PE/MZ, ELF, Mach-O, WASM), displays a 128-byte Hex/ASCII dump, and discloses non-antivirus scope.
  96. **File Checksum Calculator** (`/tools/file-checksum-calculator`) — Web Crypto `SHA-256`, `SHA-384`, and `SHA-512` up to 150 MB, expected-digest Match/Mismatch/Invalid verification, `.txt` report export, and integrity-vs-safety disclosure (MD5/SHA-1 excluded).
  97. **Secure Random Generator** (`/tools/secure-random-generator`) — Exclusive `crypto.getRandomValues()` CSPRNG supporting unbiased bounded integers, Hex, Base64, Base64URL, byte arrays, and RFC 4122 UUID v4 (batch 1–100, zero `localStorage`).
  98. **Text Encoding / Decoding Tool** (`/tools/text-encoding-decoding`) — UTF-8-safe Base64/Base64URL, URL (component/full URI), pure-JS HTML Entities (never `innerHTML`), Unicode Escapes (`\uXXXX` & `\u{XXXXX}`), and Hex with strict malformed-input errors, swap, `.txt` download, and prominent Encoding-vs-Encryption notice.
- **106 / 106 Tool Completion & Automated Tests:** Flipped all remaining 10 tools to `available` (**106 / 106 = 100% live, 0 Coming Soon** across all 12 categories), updated Home/About/FAQ copy, and expanded Vitest coverage to **26 test files / 261 passing tests** (`mediaServices.test.ts`, `securityServices.test.ts`, `phase9ToolsUi.test.tsx`).

## [0.8.0] — Phase 8: Design Tools + QR & Barcode Tools + Productivity Tools (21 Functional Tools)

### Added
- **New Audited Dependencies (QR & Barcode only; 0 new advisories):** Installed `qrcode@1.5.4` (MIT), `@types/qrcode@1.5.6` (MIT), `jsqr@1.4.0` (Apache-2.0), and `jsbarcode@3.12.3` (MIT). Zero new dependencies added for Design or Productivity tools.
- **Shared Design Engine (`src/services/design/colorService.ts`, `src/components/design/DesignShared.tsx`, `src/hooks/useHistoryState.ts`):** Exact sRGB/HSL/HSV/CMYK conversion, WCAG 2.1 relative luminance & contrast solver, 6 harmony rules, multi-stop CSS gradients, layered box shadows, 4-corner/elliptical border radius, and bounded Undo/Redo history state.
- **8 Functional Design Tools (`src/tools/design/`):**
  76. **Color Picker** (`/tools/color-picker`) — Interactive HSB/HSV canvas, alpha slider, HEX/RGB/HSL/CMYK readouts, 11-step tint/shade scale, optional native `EyeDropper` where supported, WCAG contrast badges, and session swatch history.
  77. **Color Palette Generator** (`/tools/color-palette-generator`) — 6 harmony rules (Complementary, Analogous, Triadic, Split-Complementary, Tetradic, Monochrome), per-swatch lock & lightness nudge, Undo/Redo, WCAG badges, PNG/SVG/CSS/JSON/Tailwind export.
  78. **Gradient Generator** (`/tools/gradient-generator`) — Linear, Radial, and Conic CSS gradients, multi-stop editor, angle/position controls, presets, Undo/Redo, copyable CSS & PNG export.
  79. **CSS Shadow Generator** (`/tools/css-shadow-generator`) — Multi-layer outer & inset `box-shadow` builder, visibility toggles, duplicate/reorder, presets, Undo/Redo, copyable CSS.
  80. **Border Radius Generator** (`/tools/border-radius-generator`) — Independent 4-corner & 8-value elliptical blob radius, `px`/`%`/`rem` units, presets, Undo/Redo, copyable CSS.
  81. **CSS Button Generator** (`/tools/css-button-generator`) — Interactive Default/Hover/Active/Focus-visible states, typography/padding/border/shadow controls, live WCAG contrast check, copyable HTML & CSS.
  82. **Contrast Checker** (`/tools/contrast-checker`) — Exact WCAG 2.1 contrast ratio, AA/AAA badges for Normal Text, Large Text, and UI Components, Swap, Suggest Nearest AA/AAA solver, and CSS export.
  83. **HEX / RGB / HSL Converter** (`/tools/color-converter`) — Live bidirectional HEX/HEXA, RGB/RGBA, HSL/HSLA, HSV, and CMYK approximation with alpha support and copyable CSS.
- **5 Functional QR & Barcode Tools (`src/services/qr/qrBarcodeService.ts`, `src/components/qr/QrPreviewPanel.tsx`, `src/tools/qr/`):**
  84. **QR Code Generator** (`/tools/qr-code-generator`) — Text, URL, Email, Phone, and SMS payloads; size/margin/ECC (`L`/`M`/`Q`/`H`) & foreground/background color controls with WCAG contrast warning; PNG & SVG download.
  85. **QR Code Scanner** (`/tools/qr-code-scanner`) — Local image upload + strictly opt-in video-only (`audio: false`) live camera scanner via `jsQR`; guaranteed `track.stop()` cleanup; never auto-opens URLs; blocks dangerous schemes (`javascript:`, `data:`, `vbscript:`).
  86. **Wi-Fi QR Generator** (`/tools/wifi-qr-generator`) — ZXing-escaped `WIFI:` payloads (WPA/WPA2/WPA3, WEP, Open, Hidden SSID), password visibility toggle, printable guest card, PNG & SVG download, zero `localStorage`.
  87. **vCard QR Generator** (`/tools/vcard-qr-generator`) — Standards-compliant vCard 3.0 contact QR builder with raw payload inspection, PNG & SVG export, zero `localStorage`.
  88. **Barcode Generator** (`/tools/barcode-generator`) — `CODE128`, `EAN-13`, `EAN-8`, `UPC-A`, `CODE39`, and `ITF-14` via `jsbarcode`, strict GS1 Mod-10 check-digit math & validation, SVG & 2× PNG export.
- **8 Functional Productivity Tools (`src/services/productivity/productivityService.ts`, `src/tools/productivity/`):**
  99. **Unit Converter** (`/tools/unit-converter`) — 8 SI/NIST/IEC categories (Length, Mass, Temperature, Area, Volume, Speed, Time, Data Storage decimal vs binary), swap, precision selector, and conversion formula readout.
  100. **Currency Calculator** (`/tools/currency-calculator`) — Manual user-entered exchange rate calculator with swap, inverse rate, multi-amount reference table, and explicit no-live-FX-feed disclosure.
  101. **Stopwatch** (`/tools/stopwatch`) — Monotonic `performance.now()` timer, Start/Pause/Lap/Reset, fastest/slowest lap highlights, keyboard shortcuts, and formula-safe lap CSV export.
  102. **Countdown Timer** (`/tools/countdown-timer`) — Preset & custom H/M/S durations, live ring progress, Pause/Resume/Reset, optional local Web Audio chime with mute toggle.
  103. **Date Calculator** (`/tools/date-calculator`) — DST-immune Add/Subtract days/weeks/months/years (with month-end clamping), exact calendar span, and Mon–Fri business days excluding custom holidays.
  104. **Calendar Generator** (`/tools/calendar-generator`) — Single-month & 12-month printable calendars, Sunday/Monday start, ISO week numbers, custom event/holiday tags, Print & SVG export.
  105. **World Clock** (`/tools/world-clock`) — Live multi-city IANA timezone clock via `Intl.DateTimeFormat`, 12/24-hour toggle, UTC offset, DST indicator, and interactive Meeting Time Planner.
  106. **Daily Planner** (`/tools/daily-planner`) — Time-blocked tasks, priority & status filters, print view, strict prototype-safe JSON backup import/export, session-only by default with explicit opt-in browser save (`toolora_daily_planner_v1`) and one-click Clear.
- **Registry, Pages & Tests:** Connected all 21 Phase 8 tools via `React.lazy` (`96` available = 90.6%; `10` Phase 9 Media & Security tools #89–#98 remain strictly `coming-soon`), updated Home/About/FAQ progress copy, and expanded the Vitest suite to **23 test files / 228 passing tests** (adding `designServices.test.ts`, `qrBarcodeServices.test.ts`, `productivityServices.test.ts`, and `phase8ToolsUi.test.tsx`).

## [0.7.0] — Phase 7: Business Tools + Calculators + Text Tools (28 Functional Tools) & `xlsx` Security Remediation

### Security Remediation
- **Patched SheetJS `xlsx` Advisories:** Upgraded `xlsx` from `0.18.5` to official patched Apache-2.0 `xlsx@0.20.3`, remediating both `GHSA-4r6h-8v6p-xvw6` (Prototype Pollution) and `GHSA-5pgg-2g8v-p4x9` (ReDoS). Verified all 19 Phase 6 Data & Spreadsheet tests pass without regression.

### Added
- **Shared Business Document & Local PDF Engine (`src/services/business/`, `src/components/business/`):** Decimal-safe integer minor-unit money math (`moneyMath.ts`), pure commercial/payroll/expense/P&L engines (`businessDocTypes.ts`), lazy-loaded `pdf-lib` multi-page A4 & 3.5"×2" business card vector PDF generator (`businessPdfService.ts`), print-ready `@media print` stylesheet rules, and reusable `BusinessDocShared` + `CommercialDocumentEditor` components — zero new npm dependencies.
- **8 Functional Business Tools (`src/tools/business/`):**
  48. **Invoice Generator** (`/tools/invoice-generator`) — Multi-currency, logo upload, line items, discounts, flat/CGST+SGST/IGST taxes, opt-in local sender template save/load/clear, print & vector PDF.
  49. **Quotation Generator** (`/tools/quotation-generator`) — Validity dates, scope/terms, print & PDF, 1-click in-memory Convert to Invoice handoff.
  50. **Receipt Generator** (`/tools/receipt-generator`) — Payment method, reference #, optional balance due, print & PDF.
  51. **Purchase Order Generator** (`/tools/purchase-order-generator`) — Buyer/supplier & delivery address, line items, print & PDF.
  52. **Business Card Maker** (`/tools/business-card-maker`) — 3 original templates (`Modern Stripe`, `Executive Dark`, `Minimal Editorial`), Front/Back live preview, 300 DPI (`1050×600px`) PNG export & 2-page `3.5"×2"` print-ready PDF.
  53. **Payslip Generator** (`/tools/payslip-generator`) — Dynamic earnings/deductions, net salary, print & PDF with prominent non-statutory disclosure.
  54. **Expense Report Generator** (`/tools/expense-report-generator`) — Category totals, session-only PNG/JPG receipt image attachments embedded in PDF appendix, print, PDF & formula-safe CSV export.
  55. **Profit & Loss Statement Generator** (`/tools/profit-loss-statement-generator`) — Revenue, COGS, Gross Profit/Margin, Operating Expenses, Other Income/Expenses, Net Profit/Loss & Margin, print, PDF & CSV with non-audited disclosure.
- **10 Functional Calculator Tools (`src/services/calculators/`, `src/tools/calculators/`):**
  56. **Percentage Calculator** — 4 calculation modes + formula breakdown & zero-division guards.
  57. **Discount Calculator** — Single & stacked sequential discounts, effective combined %, optional post-discount tax.
  58. **GST Calculator** — Defaults to INR, 0/5/12/18/28% slabs + custom, Exclusive & Inclusive, CGST+SGST & IGST splits, tax estimate notice.
  59. **Profit Margin Calculator** — Forward margin vs. markup comparison + reverse target-margin solver.
  60. **Profit & Loss Calculator** — Multi-unit profit, loss, and break-even analysis.
  61. **Loan EMI Calculator** — Reducing-balance amortization with exact 0.00 closing balance, 0% interest support, accessible SVG Principal vs. Interest chart, estimate notice.
  62. **Compound Interest Calculator** — 5 compounding frequencies, optional monthly contributions, accessible SVG yearly growth chart.
  63. **Simple Interest Calculator** — Years or months duration with formula readout.
  64. **Age Calculator** — Exact local Y/M/D via Howard Hinnant civil-day math (DST-immune), leap-year Feb 29 next-birthday countdown, strict calendar date validation.
  65. **Date Difference Calculator** — Calendar difference, inclusive end-date toggle, Mon–Fri working days excluding weekends & custom user holidays.
- **10 Functional Text Tools (`src/services/text/`, `src/components/text/`, `src/tools/text/`):**
  66. **Word Counter**, 67. **Character Counter** (Unicode graphemes via `Intl.Segmenter` & UTF-8 bytes), 68. **Case Converter** (9 modes), 69. **Remove Duplicate Lines**, 70. **Text Sorter** (natural/alpha/numeric/reverse), 71. **Find & Replace Text** (safe ReDoS-guarded regex + React `<mark>` highlights), 72. **Whitespace Cleaner**, 73. **Line Counter**, 74. **Lorem Ipsum Generator** (Classic Latin + Neutral English), and 75. **Text Reverser** (grapheme-safe emoji/ZWJ preservation).
- **Registry, ToolWorkspace & Automated Tests:** Extended `ToolWorkspace` with inline `children` & `hideResetButton` support, wired all 28 Phase 7 tools via `React.lazy` (`75` available = 70.8%; `31` coming-soon), updated homepage/about progress copy, and expanded test coverage to 19 test files / 184 passing tests.

## [0.6.0] — Phase 6: Data & Spreadsheet Suite (8 Functional Browser-Based Tools)

### Added
- **Browser-Local Data & Spreadsheet Services (`src/services/data/`) & Shared Spreadsheet UI (`src/components/data/`):** Built 5 modular browser-local services (`csvCoreService`, `csvJsonService`, `excelService`, `csvOperationsService`, `dataValidatorService`) and reusable paginated/searchable/sortable `DataTablePreview` + `DataControlsBar` components.
- **8 Functional Browser-Local Data & Spreadsheet Tools (`src/tools/data/`):**
  40. **CSV Viewer & Editor** (`/tools/csv-viewer-editor`) — Upload or paste CSV/TSV, auto-detect delimiters (`,`, `;`, `\t`, `|`) with manual override, paginated search & sort, inline cell & header editing, add/delete rows & columns, reset edits, and safe RFC 4180 CSV export.
  41. **CSV to JSON Converter** (`/tools/csv-to-json`) — Convert CSV files or text into JSON arrays with first-row or custom headers, duplicate/empty header disambiguation, configurable empty-cell handling (`""`, `null`, or omit), pretty/compact JSON, and strict leading-zero preservation.
  42. **JSON to CSV Converter** (`/tools/json-to-csv`) — Convert JSON arrays of objects into CSV with selectable dot-notation flattening or JSON stringification for nested objects, column selection checkboxes, live table preview, and clear validation errors for non-tabular JSON.
  43. **Excel Viewer** (`/tools/excel-viewer`) — Lazy-loaded SheetJS parsing for `.xlsx` and `.xls` workbooks (up to 25 MB, VBA/macros disabled), multi-sheet tab switcher, row/column dimensions, Evaluated Values vs Formulas toggle, search/sort, honest feature disclosure, and single-sheet CSV export.
  44. **Excel to CSV Converter** (`/tools/excel-to-csv`) — Convert single or multiple Excel worksheets to CSV with delimiter & value/formula options, live CSV & table previews, individual CSV downloads, and batch ZIP archive export via `JSZip`.
  45. **CSV Merger** (`/tools/csv-merger`) — Vertically merge 2+ CSV files in user-controlled order with Strict Header Match vs Flexible Union mode, optional case-insensitive header matching, per-file row summaries, advance duplicate-row warning, and optional exact-duplicate removal.
  46. **CSV Column Extractor** (`/tools/csv-column-extractor`) — Select specific columns, reorder output columns, rename headers inline, filter empty rows (`none`, `all-empty`, `any-empty`), optionally deduplicate with count warning, and export clean CSV.
  47. **Data Validator** (`/tools/data-validator`) — Validate CSV columns against 12 non-mutating rules (`required`, `email`, `phone` with international/IN/US/UK presets, `numeric`, `integer`, strict calendar `date`, `min-value`, `max-value`, `min-length`, `max-length`, `unique`, `allowed-values`), highlight invalid cells inline, filter to invalid rows, and export invalid rows CSV or full JSON/CSV reports.
- **Data Integrity & Security Safeguards:** Enabled default CSV formula-injection neutralization (`=`, `+`, `@`, `\t`, `\r`, and formula-style `-`, while preserving pure negative numbers like `-42.5`), UTF-8 BOM strip on import and optional BOM on export for Excel Unicode compatibility, zero silent string-to-number coercion, and prototype-pollution key blocking.
- **Registry & Automated Tests:** Connected all 8 Data & Spreadsheet tools via `React.lazy` (`47` available total = 44.3%: 12 PDF + 12 Image + 15 Developer + 8 Data; `59` coming-soon), updated registry/app/engine tests, and added `dataServices.test.ts` and `dataToolsUi.test.tsx`.

## [0.5.0] — Phase 5: Developer Tools Suite (15 Functional Browser-Based Tools)

### Added
- **Browser-Local Developer Services (`src/services/developer/`), Workers (`src/workers/regex.worker.ts`, `src/workers/diff.worker.ts`), & Shared Code UI (`src/components/developer/DevCodePanel.tsx`):** Built 13 modular browser-local services, 2 dedicated Web Workers, and reusable accessible code editor/output/banner primitives.
- **15 Functional Browser-Local Developer Tools (`src/tools/developer/`):**
  25. **JSON Formatter & Validator** — Format (2/4 spaces, tab), minify, sort keys alphabetically, validate with line/column error diagnostics, structural stats, `.json` upload/download.
  26. **XML Formatter & Validator** — Safe `DOMParser` well-formedness validation, blocks `<!ENTITY>`, preserves declarations, namespaces, attributes, comments, and CDATA; format & minify.
  27. **HTML Formatter & Minifier** — Lazy-loaded Prettier formatting & safe text minification preserving `<pre>`/`<code>`/`<textarea>`/`<script>`/`<style>` without ever executing pasted HTML.
  28. **CSS Formatter & Minifier** — Lazy-loaded Prettier PostCSS formatting & syntax-validated minification preserving `@media` queries, strings, and `calc()` spacing.
  29. **JavaScript Formatter & Minifier** — Lazy-loaded Prettier Babel formatting & Terser AST minification with syntax error locations and zero code execution.
  30. **SQL Formatter** — Multi-dialect formatting (Standard SQL, PostgreSQL, MySQL, SQLite, T-SQL) with keyword casing (`upper`/`lower`/`preserve`) and indentation controls.
  31. **Regex Tester** — Isolated Web Worker evaluation with hard 1.5s ReDoS timeout & Cancel button, `g/i/m/s/u` flags, highlighted match preview, numbered & named capture groups, and built-in presets.
  32. **UUID Generator** — Cryptographically secure RFC 4122 v4 generation (`crypto.randomUUID` + `crypto.getRandomValues` fallback), bulk 1–1,000, uppercase/hyphen toggles, copy, TXT & CSV download.
  33. **Hash Generator** — Native Web Crypto `SubtleCrypto.digest` for SHA-256, SHA-384, and SHA-512 across UTF-8 text and local files (up to 150 MB), intentionally excluding insecure MD5/SHA-1.
  34. **URL Encoder & Decoder** — Component (`encodeURIComponent`) and Full URL (`encodeURI`) modes, `+` as space decode toggle, swap input/output, and exact position diagnostics for malformed `%XX` sequences.
  35. **JWT Decoder** — Base64URL UTF-8 header & payload decoding, human-readable `exp`/`iat`/`nbf` timestamps and expiration badges, prominent non-verification warning banner, zero `localStorage` persistence.
  36. **Unix Timestamp Converter** — Live current Unix epoch clock, auto seconds/ms detection with manual override, UTC/Local/ISO 8601/relative conversion, and date-to-Unix conversion.
  37. **YAML Formatter & Validator** — Safe YAML 1.2 validation (`js-yaml` v4 `DEFAULT_SCHEMA`, blocks `!!js/*`), 2/4-space formatting, and bidirectional YAML ↔ JSON conversion.
  38. **Markdown Editor & Preview** — Split-screen CommonMark + GFM editor with strict `DOMPurify` XSS sanitization, live word/line counts, Copy Markdown/HTML, and `.md` / standalone `.html` exports.
  39. **Text / Code Diff Checker** — Myers line diff with Side-by-Side and Unified Diff views, ignore whitespace/case toggles, Web Worker offloading for inputs > 40 KB, added/removed/unchanged line stats, and `.diff` patch export.
- **Registry, Popular Tools & Tests:** Connected all 15 developer tools via `React.lazy` (`39` available total = 36.8%: 12 PDF + 12 Image + 15 Developer; `67` coming-soon), hardened `getPopularTools()` and `useRecentTools()` so popular and recently viewed lists only ever reference live available tools, updated homepage quick links, and added `developerServices.test.ts` and `developerToolsUi.test.tsx`.

## [0.4.0] — Phase 4: Complete Image Tools Suite (12 Functional Browser-Based Tools)

### Added
- **Modular Image Processing Engine (`src/services/image/` & `src/hooks/useSingleImageSource.ts`):** Built 9 dedicated browser-local image services covering format & magic-byte detection (extended with AVIF and SVG headers), strict SVG XSS sanitization (`sanitizeSvgText`), canvas dimension/pixel safety caps (`8192px` / `40 MP`), `ImageBitmap` + `HTMLImageElement` loading with guaranteed `.dispose()`, `releaseCanvas()`, pixel-level filter math, K-Means++ color clustering, `exifr` EXIF parsing, chunked Base64 encoding/decoding, and lazy-loaded `@imgly/background-removal` ONNX WebAssembly segmentation.
- **12 Functional Browser-Local Image Tools (`src/tools/image/`):**
  13. **Image Compressor** — Single/batch compression (JPEG, PNG, WebP, AVIF where supported), quality slider, transparency preservation, honest original vs. compressed size delta, side-by-side visual comparison, individual & ZIP download.
  14. **Image Resizer** — Custom pixels, aspect-ratio lock toggle, quick presets, percentage scaling, batch resizing, strict dimension safety guards, format/quality controls, individual & ZIP download.
  15. **Image Cropper** — Interactive mouse & touch pointer-event crop frame with corner handles, 7 aspect ratio presets (Free, 1:1, 4:5, 9:16, 16:9, 4:3, 3:2), exact pixel coordinate inputs, preview & export.
  16. **Image Converter** — Batch conversion between PNG, JPEG, WebP, and AVIF (auto-detecting browser encoder support), transparency matte fill for JPEG, honest GIF/SVG notices, individual & ZIP download.
  17. **Image Rotator** — 90°/180°/270° rotation, horizontal & vertical flips, live transformed preview, batch processing & ZIP export.
  18. **Image Watermark** — Text and uploaded PNG/WebP/JPG/SVG logo watermarks, font size, color, logo width %, opacity, rotation, corner/center/tiled placement, margins, live canvas preview, and batch export.
  19. **Image Filters** — Non-destructive live canvas preview with 9 real pixel filters (brightness, contrast, saturation, warm/cool tone, grayscale, sepia, invert, blur, sharpen), 7 quick presets, Compare Original toggle, Reset Filters, and full-resolution export.
  20. **Color Extractor** — Deterministic K-Means++ dominant palette clustering (4–12 swatches), proportional color strip, one-click HEX/RGB/HSL copy, and CSS/JSON palette copy & download.
  21. **Background Removal** — Genuine browser-local neural segmentation using lazy-loaded `@imgly/background-removal` (ISNet Quantized & FP16 options), real model download & inference progress, before/after transparent PNG preview with selectable backdrops, cancellation, and honest error handling.
  22. **Image Metadata Viewer** — Measured file/image properties (dimensions, megapixels, aspect ratio, alpha transparency) + genuine EXIF/GPS inspection via `exifr` (never invents missing fields) + clean metadata-stripped image export.
  23. **Image to Base64** — Chunked Base64 encoder with Data URI, Raw Base64, HTML `<img>`, and CSS `background-image` tabs, safe on-screen preview truncation for large payloads, full clipboard copy, and `.txt` export.
  24. **Base64 to Image** — Strict Base64/Data URI validator, binary signature detection, SVG sanitization, live decoded image preview, metadata readout, and file download.
- **Registry & Automated Tests:** Connected all 12 image tools via `React.lazy` (`24` available total: 12 PDF + 12 Image; `82` coming-soon), updated existing test suites, and added `imageServices.test.ts` and `imageToolsUi.test.tsx`.

## [0.3.0] — Phase 3: Complete PDF Tools Suite (12 Functional PDF Tools)

### Added
- **PDF Core Infrastructure (`src/services/pdf/` & `src/components/pdf/`):** Installed and configured `pdf-lib` and `pdfjs-dist` with Vite-bundled local worker (`pdf.worker.min.mjs?url`), strict page range parsing (`pdfPageRange.ts`), shared `PdfPageCanvas`, incremental non-blocking `PdfThumbnailGrid`, `PdfOutputPreview`, and `useSinglePdfSource`.
- **12 Functional Browser-Local PDF Tools (`src/tools/pdf/`):**
  1. **PDF Merger** — Multi-PDF upload (≥2), per-file page counts, drag-and-drop & arrow reordering, merge, output preview, download.
  2. **PDF Splitter** — Page thumbnails, visual selection, custom multi-range splitting, split every page, multi-PDF export & ZIP archive download.
  3. **PDF Compressor** — Honest lossless structural optimization (Standard Rebuild & Strip Metadata profiles) with accurate original vs. output size metrics and transparent explanations.
  4. **PDF Rotator** — Preview pages and rotate individual, selected, or all pages by 90°, 180°, or 270° losslessly.
  5. **PDF Page Reorder** — Drag-and-drop & arrow controls, per-page rotation, page deletion, reverse/restore controls, and Undo history stack.
  6. **Extract PDF Pages** — Synchronized text range input (`1, 3, 5-8`) and visual thumbnail picker with strict validation.
  7. **Add Page Numbers** — Configurable position, font size, color, start number, margin, format presets, and skip-pages support.
  8. **PDF Watermark** — Customizable text, font size, color, opacity, rotation angle, tiled/corner/center placement, and page targeting.
  9. **PDF Signer** — Draw (mouse/touch), Type (handwriting style), or Upload PNG/JPEG visual signatures with interactive page placement, resizing, and explicit visual-signature legal disclosure.
  10. **PDF to Image** — Non-blocking PDF.js rendering to PNG or JPEG with quality & DPI scale controls, image previews, individual download, and ZIP archive export.
  11. **PDF Protection & Unlocking** — Genuine browser-local ISO 32000-1 Standard RC4-128 password protection with permissions, and password-verified lossless unlocking for RC4-40/RC4-128 PDFs with honest errors for wrong passwords and unsupported AES encryption.
  12. **PDF Viewer and Metadata** — Interactive viewer with page navigation, zoom in/out, fit-to-width, fit-to-page, thumbnails, in-document text search, encrypted-file password prompt, full metadata properties, and per-page dimensions table.
- **Registry & Automated Tests:** Connected all 12 PDF tools via `React.lazy` with status `available` (leaving 94 Phase 4–9 tools honestly `coming-soon`), and added `pdfServices.test.ts` and `pdfToolsUi.test.tsx`.

## [0.2.0] — Phase 2: Reusable Tool Engine & File Processing Infrastructure

### Added
- **Reusable File Upload UI (`FileUploader`):** Drag-and-drop dropzone, browse files, single/multiple modes, file type/size/count display, reordering, individual file removal, clear all, duplicate warnings, validation alerts, and mobile-friendly 44px touch targets.
- **Centralized File Validation Engine (`fileValidationService.ts`):** Validates MIME types, extensions, per-file and total size caps, file counts, empty files, duplicates, and real binary magic-byte signatures without crashing on malformed inputs.
- **8-State Processing Lifecycle (`useProcessingLifecycle.ts` & `ProcessingStatusBar.tsx`):** Supports `idle`, `files-selected`, `validating`, `ready`, `processing`, `completed`, `failed`, and `cancelled` states, genuine measurable progress bars (never fabricated), cancellation, and retry recovery.
- **Output Management (`OutputPanel.tsx` & `fileService.ts`):** Safe image/text/JSON previews, single-file download, clipboard copy, individual output removal, multi-file ZIP archive download via `JSZip`, filename sanitization, and `ObjectUrlManager` Blob URL cleanup.
- **Web Worker Infrastructure (`workerClient.ts`, `workerProtocol.ts`, `useWorkerTask.ts`):** Type-safe worker creation, progress messaging, error/crash recovery, timeout protection, cancellation via `AbortSignal`, and guaranteed unmount termination.
- **Unified `ToolWorkspace` & Registry Integration (`engineSpecs.ts`):** Connected the reusable engine contract to all 106 planned tools while keeping all unimplemented tools honestly marked as **Coming Soon**.
- **Full-Source ESLint & Expanded Tests:** Upgraded ESLint to lint all `.ts`, `.tsx`, and `.js` source files via `@babel/eslint-parser` + React Hooks rules, and added 4 new Phase 2 test suites covering file services, validation, Web Workers, and engine UI workflows.

## [0.1.0] — Phase 1: Foundation

### Added
- Original **Toolora** branding, geometric SVG logo mark, and favicon.
- Tailwind CSS v4 design system with Light, Dark, and System theme persistence (`toolora_theme`).
- Responsive layout shell with sticky Header, mobile navigation drawer, Footer, skip-to-content link, and Toast notifications.
- Complete modular registry of all **12 categories** and **106 planned tools** with honest **Coming Soon** status labels and rollout phases.
- Keyboard-accessible hero SearchBox, global `Ctrl/Cmd + K` SearchModal, and `/search` results page.
- Dedicated routes for homepage (`/`), full directory (`/tools`), category overview (`/categories`), all 12 category pages (`/tools/<category>`), individual tool pages (`/tools/<slug>`), `/about`, `/privacy`, `/terms`, `/contact`, `/faq`, and 404 fallback.
- Local recently viewed tools infrastructure (`localStorage`) with one-click clear.
- Per-route dynamic SEO (`SeoHead`), OpenGraph/Twitter tags, Schema.org JSON-LD, `public/robots.txt`, `public/sitemap.xml`, and Cloudflare Pages SPA `public/_redirects`.
- Vitest + React Testing Library automated test suite and ESLint + TypeScript strict configuration.
- Complete project documentation (`README.md`, `PROJECT_ARCHITECTURE.md`, `DEVELOPMENT_ROADMAP.md`, `TOOL_REGISTRY.md`, `TESTING_GUIDE.md`, `DEPLOYMENT_GUIDE.md`, `PRIVACY_AND_SECURITY.md`).


## Phase 10 — Production Readiness (In Progress)

- Replaced ESM-unsafe `__dirname` usage in Vite configuration with a stable `fileURLToPath(import.meta.url)` project-root calculation.
- Added Cloudflare Pages baseline security response headers in `public/_headers`.
- Added main-branch GitHub Actions quality gates for clean npm installation, unit/component tests, TypeScript, ESLint, production build, bundle-size reporting, and full/production dependency audit artifacts.
- Updated deployment guidance to Node.js 22 and documented the manual HTTPS/browser release checklist.
- Remaining: dependency advisory remediation/compatibility validation, full route sitemap, real-browser QA, accessibility/performance review, and deployment verification.


## 2026-12-11 — Phase 16: Website & SEO Studio

- Added Website & SEO Studio (#112) with meta/social tags, robots.txt, sitemap, Schema.org JSON-LD, SVG favicon, HTML audit, and keyword/readability analysis.
- Added local-only implementation notes, service tests, registry documentation, and sitemap entry.
- Explicitly documents that no live crawling, ranking prediction, or Google Search Console integration is provided.
