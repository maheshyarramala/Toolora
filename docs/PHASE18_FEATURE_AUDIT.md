# Toolora — Phase 18 Feature Depth & Capability Audit

**Audit Date:** 2026-12-12  
**Codebase Verified:** Toolora (Phases 1–17 implemented)  
**Platform Stack:** React 19.0.1 · TypeScript 6.0.3 (strict) · Vite 8.3.0 · Tailwind CSS 4.3.3 · Vitest 5.1.2  
**Baseline Verified:** 113 registered tools across 12 categories (`status: 'available'`), 41 test files / 327 tests passing (`npm run test`), zero backend uploads, browser-local architecture.

---

## 1. Executive Summary & Classification Criteria

This independent Stage A audit evaluates all **113 registered Toolora tools** against professional online platform standards across depth, interactivity, real-time preview, batch processing, customization, validation/analysis, and export quality.

### Classification Levels
- **`ADVANCED`**: Deep, studio-grade workflow with live preview, multi-step customization, export flexibility, edge-case guards, and genuine client-side processing.
- **`INTERMEDIATE`**: Solid, genuinely working browser-local utility with core options and exports, but missing higher-depth professional features (e.g., batch retry queue, schema/query tooling, multi-chart SVG/PNG exports, prepayment/inflation modeling, or layer/page studio controls).
- **`BASIC`**: Functional single-purpose utility that covers fundamental use cases accurately, but lacks power-user controls, batch processing, advanced analysis, or secondary professional workflows.
- **`INCOMPLETE`**: Missing promised capabilities, stubbed flows, or security/UX gaps requiring immediate remediation.

### Summary Distribution (Pre-Phase 18)
| Classification | Count | Notes |
|---|---:|---|
| `ADVANCED` | 21 | Strong Phase 3–17 utilities with rich live workspaces (e.g., Redaction Studio, QR Suite, CSV Viewer, Diff Checker, Business Card Maker) |
| `INTERMEDIATE` | 68 | Solid functional tools ready for targeted Phase 18 professional upgrades |
| `BASIC` | 23 | Focused utilities where targeted depth (readability, Unicode inspection, batch processing, token export, certificate inspection) adds high value |
| `INCOMPLETE` | 1 | `#112 Website & SEO Studio` uses `dangerouslySetInnerHTML` for SVG favicon preview (security hygiene fix) and lacks robots/sitemap validators, heading-hierarchy audit, link analysis, and PDF/CSV/JSON audit export |
| **Total** | **113** | All 113 routes, components, and services verified in source |

---

## 2. Complete 113-Tool Audit Matrix

### Category 1: PDF Tools (14 Tools)
| # | Slug | Name | Class | Current Functionality | Missing Advanced Capabilities | Phase 18 Priority & Notes |
|---:|---|---|---|---|---|---|
| 1 | `pdf-merger` | PDF Merger | `ADVANCED` | Multi-file drag/reorder merge via `pdf-lib`, thumbnails | Batch per-file error recovery | Stable; maintain |
| 2 | `pdf-splitter` | PDF Splitter | `ADVANCED` | Range syntax, thumbnail selection, individual/ZIP export | — | Stable; maintain |
| 3 | `pdf-compressor` | PDF Compressor | `INTERMEDIATE` | Lossless structural rebuild & metadata stripping | Preset raster-downsampled compression with explicit confirmation & DPI control | Upgrade via Advanced PDF Studio optimization presets |
| 4 | `pdf-rotator` | PDF Rotator | `INTERMEDIATE` | Per-page & batch 90/180/270° lossless rotation | Integrated page ops inside Studio | Covered in Studio |
| 5 | `pdf-page-reorder` | PDF Page Reorder | `ADVANCED` | Drag-and-drop reorder, rotate, delete, undo stack | Blank page insert & duplicate page | Add to Studio |
| 6 | `extract-pdf-pages` | Extract PDF Pages | `INTERMEDIATE` | Visual & range extraction | — | Stable |
| 7 | `add-pdf-page-numbers` | Add Page Numbers | `INTERMEDIATE` | Custom format, position, skip pages | Unified header/footer + watermark inside Studio | Add to Studio |
| 8 | `pdf-watermark` | PDF Watermark | `INTERMEDIATE` | Text watermark, tiling, opacity, angle, page range | Live combined studio preview | Add to Studio |
| 9 | `pdf-signer` | PDF Signer | `ADVANCED` | Draw/type/upload signature with visual placement | — | Stable |
| 10 | `pdf-to-image` | PDF to Image | `ADVANCED` | PDF.js rendering, PNG/JPEG, DPI scale, ZIP export | — | Stable |
| 11 | `pdf-protect-unlock` | PDF Protection & Unlocking | `ADVANCED` | Local RC4-128 protect & authorized unlock with honest AES disclosure | — | Stable |
| 12 | `pdf-viewer-metadata` | PDF Viewer and Metadata | `ADVANCED` | Zoom, fit modes, thumbnails, text search, dimensions | — | Stable |
| 107 | `advanced-pdf-studio` | Advanced PDF Studio | `INTERMEDIATE` | Viewer, text search, canvas markup (highlight/underline/strike/draw/text/image), metadata edit, AcroForm fill, crop box, side-by-side compare, Tesseract OCR | Page operations (insert blank, duplicate, delete, rotate, reorder, extract range), header/footer/watermark editor, sticky-note annotations, pixel-level visual diff compare overlay, AcroForm validation + flatten toggle, optimization presets with before/after size readout, page-range OCR + editable OCR text + confidence + searchable PDF export | **HIGH PRIORITY — Core Phase 18 Upgrade** |
| 113 | `pdf-redaction-studio` | PDF Redaction Studio | `ADVANCED` | Destructive page rasterization redaction, regex/search redaction, verification | — | Stable |

### Category 2: Image Tools (13 Tools)
| # | Slug | Name | Class | Current Functionality | Missing Advanced Capabilities | Phase 18 Priority & Notes |
|---:|---|---|---|---|---|---|
| 13 | `image-compressor` | Image Compressor | `INTERMEDIATE` | Multi-image compression, format/quality, ZIP | Per-file retry/cancel batch queue engine | Upgrade with Batch Queue Engine |
| 14 | `image-resizer` | Image Resizer | `INTERMEDIATE` | Exact px/percent/preset resize, batch ZIP | Per-file retry/cancel batch queue engine | Integrate Batch Queue in Studio & Resizer |
| 15 | `image-cropper` | Image Cropper | `ADVANCED` | Interactive touch/mouse handles, aspect ratios | — | Stable |
| 16 | `image-converter` | Image Converter | `INTERMEDIATE` | Multi-format PNG/JPEG/WebP/AVIF batch ZIP | Per-file retry/cancel batch queue | Covered via Batch Engine |
| 17 | `image-rotator` | Image Rotator | `INTERMEDIATE` | 90/180/270° rotate & flip, batch ZIP | — | Stable |
| 18 | `image-watermark` | Image Watermark | `ADVANCED` | Text & logo watermarks, tiled grid, batch | — | Stable |
| 19 | `image-filters` | Image Filters | `INTERMEDIATE` | 9 sliders, presets, compare original | Exposure/temperature/tint/highlights/shadows/vignette/levels | Expanded in Photo Editor Studio |
| 20 | `color-extractor` | Color Extractor | `ADVANCED` | K-Means++ clustering, HEX/RGB/HSL/CSS/JSON | — | Stable |
| 21 | `background-removal` | Background Removal | `ADVANCED` | Local ONNX WASM segmentation, checkerboard preview | Integration into Photo Editor layers | Stable |
| 22 | `image-metadata-viewer` | Image Metadata Viewer | `ADVANCED` | EXIF/GPS inspection, metadata-stripped export | — | Stable |
| 23 | `image-to-base64` | Image to Base64 | `INTERMEDIATE` | Data URI, raw Base64, HTML/CSS snippets | — | Stable |
| 24 | `base64-to-image` | Base64 to Image | `INTERMEDIATE` | Signature validation, SVG sanitization, preview | — | Stable |
| 108 | `photo-editor-studio` | Photo Editor Studio | `INTERMEDIATE` | Fabric.js canvas, basic layer list (select/move/visibility), text/shapes/draw, 6 filters, crop, save/open JSON project, worker export | Layer lock, inline rename, duplicate, group/ungroup, blend modes, alignment/distribution, snapping/grid/rulers, zoom/pan, keyboard shortcuts, labeled Undo/Redo history panel, expanded adjustments (exposure, temperature, tint, highlights, shadows, gamma, vignette), circular/rounded clip mask, integrated Batch Resize/Convert/Optimize tab using BatchQueuePanel | **HIGH PRIORITY — Core Phase 18 Upgrade** |

### Category 3: Developer Tools (16 Tools)
| # | Slug | Name | Class | Current Functionality | Missing Advanced Capabilities | Phase 18 Priority & Notes |
|---:|---|---|---|---|---|---|
| 25 | `json-formatter` | JSON Formatter & Validator | `INTERMEDIATE` | Format, minify, sort keys, line/column errors | JSON Schema validation, JSONPath tester, JSON-to-TypeScript interface generator, JSON diff | **HIGH PRIORITY — Phase 18 Upgrade** |
| 26 | `xml-formatter` | XML Formatter & Validator | `INTERMEDIATE` | Format, minify, DOMParser validation | XML↔JSON conversion, XPath querying (also in Data Studio) | Upgrade via Data Studio & shared service |
| 27 | `html-formatter` | HTML Formatter & Minifier | `BASIC` | Prettier format, safe plain-text minify | Sandboxed HTML/CSS/JS live preview playground (`<iframe sandbox="allow-scripts">` with postMessage console, zero `allow-same-origin`) | **HIGH PRIORITY — Phase 18 Upgrade** |
| 28 | `css-formatter` | CSS Formatter & Minifier | `INTERMEDIATE` | Format, minify, byte delta | — | Stable |
| 29 | `javascript-formatter` | JavaScript Formatter & Minifier | `INTERMEDIATE` | Prettier format, Terser minify | — | Stable |
| 30 | `sql-formatter` | SQL Formatter | `BASIC` | Multi-dialect SQL formatting & uppercase keywords | Structural SQL syntax diagnostics (unbalanced quotes/parens, statement count, clause checks) | **MEDIUM PRIORITY — Phase 18 Upgrade** |
| 31 | `regex-tester` | Regex Tester | `INTERMEDIATE` | Isolated Web Worker ReDoS-safe matching, highlights, capture groups | Token-by-token human-readable Regex explanation breakdown | **HIGH PRIORITY — Phase 18 Upgrade** |
| 32 | `uuid-generator` | UUID Generator | `INTERMEDIATE` | Crypto UUID v4/v7 bulk generation | — | Stable |
| 33 | `hash-generator` | Hash Generator | `INTERMEDIATE` | Web Crypto SHA-1/256/384/512 + HMAC | Hash verification comparison box | Stable / quick check |
| 34 | `url-encoder-decoder` | URL Encoder & Decoder | `BASIC` | Encode/decode, query param parser | — | Stable |
| 35 | `jwt-decoder` | JWT Decoder | `INTERMEDIATE` | Header/payload decode, expiry readout, security warning | — | Stable |
| 36 | `timestamp-converter` | Unix Timestamp Converter | `INTERMEDIATE` | Epoch s/ms ↔ ISO/UTC/local | — | Stable |
| 37 | `yaml-formatter` | YAML Formatter & Validator | `INTERMEDIATE` | Format, validate, YAML↔JSON | — | Stable |
| 38 | `markdown-editor-previewer` | Markdown Editor & Preview | `ADVANCED` | GFM live sanitized preview, HTML/MD export | — | Stable |
| 39 | `text-code-diff` | Text / Code Diff Checker | `ADVANCED` | Line/word/char diff, unified patch export | — | Stable |
| 112 | `website-seo-studio` | Website & SEO Studio | `INCOMPLETE` | Meta tags, robots.txt gen, sitemap gen, schema builder/basic validator, SVG favicon (uses `dangerouslySetInnerHTML`), 10-item HTML audit, keyword density | Replace `dangerouslySetInnerHTML` with safe `data:image/svg+xml` `<img>`; add severity-ranked SEO + heading hierarchy + internal/external link + Twitter Card + accessibility audit; add robots.txt & XML sitemap validators; add JSON-LD rich-snippet preview; export SEO audit reports to PDF/CSV/JSON | **CRITICAL PRIORITY — Security fix + Phase 18 Upgrade** |

### Category 4: Data & Spreadsheet Tools (9 Tools)
| # | Slug | Name | Class | Current Functionality | Missing Advanced Capabilities | Phase 18 Priority & Notes |
|---:|---|---|---|---|---|---|
| 40 | `csv-viewer-editor` | CSV Viewer & Editor | `ADVANCED` | Search, sort, inline edit, pagination, export | — | Stable |
| 41 | `csv-to-json` | CSV to JSON Converter | `INTERMEDIATE` | Typed inference, array/object export | — | Stable |
| 42 | `json-to-csv` | JSON to CSV Converter | `INTERMEDIATE` | Flattening nested objects, formula-safe CSV | — | Stable |
| 43 | `excel-viewer` | Excel Viewer | `INTERMEDIATE` | Multi-sheet preview | Cell diff, stats, formatting inspection | Expanded in Advanced Data Studio |
| 44 | `excel-to-csv` | Excel to CSV Converter | `INTERMEDIATE` | Sheet selection & CSV export | — | Stable |
| 45 | `csv-merger` | CSV Merger | `INTERMEDIATE` | Multi-file union/intersection header merge | — | Stable |
| 46 | `csv-column-extractor` | CSV Column Extractor | `INTERMEDIATE` | Pick/rename/reorder columns | — | Stable |
| 47 | `data-validator` | Data Validator | `INTERMEDIATE` | Email/URL/number/date rules | — | Stable |
| 111 | `advanced-data-studio` | Advanced Data Studio | `INTERMEDIATE` | CSV profiler, single-col filter/sort, basic horizontal bar div chart, exact duplicate removal, JSON/XML tree editors, Excel formula list + row-count diff, SQLite read-only query runner | Multi-column sorting, condition-based filtering (`equals`/`contains`/`startsWith`/`>`/`<`/`isEmpty`), column select/reorder/split/merge, find & replace, key-column duplicate matching, missing-value report, type normalization, safe computed column formulas (no `eval`), real SVG multi-type charts (Bar/Line/Area/Pie/Donut/Scatter/Histogram) with custom titles + SVG & PNG export, Excel cell-level diff + stats + number-format inspection, JSON Schema validator + JSONPath + JSON diff + JSON↔XML + XML XPath, SQLite schema explorer (`PRAGMA table_info`) + query history + execution timing + `EXPLAIN QUERY PLAN` + CSV/JSON result export | **HIGH PRIORITY — Core Phase 18 Upgrade** |

### Category 5: Business Tools (8 Tools)
| # | Slug | Name | Class | Current Functionality | Missing Advanced Capabilities | Phase 18 Priority & Notes |
|---:|---|---|---|---|---|---|
| 48 | `invoice-generator` | Invoice Generator | `INTERMEDIATE` | Line items, single document-level tax/GST, logo, opt-in single saved template, PDF/print | Per-line Indian GST tax rates (0/5/12/18/28%), rounding adjustment, Delivery Challan mode switcher, drawn/uploaded authorized signature placement in preview & PDF, named reusable template library | **HIGH PRIORITY — Phase 18 Upgrade** |
| 49 | `quotation-generator` | Quotation Generator | `INTERMEDIATE` | Shared CommercialDocumentEditor + Convert to Invoice | Inherits all CommercialDocumentEditor upgrades (per-line GST, rounding, signature) | Upgraded via shared editor |
| 50 | `receipt-generator` | Receipt Generator | `INTERMEDIATE` | Payment receipt, balance, PDF/print | — | Stable |
| 51 | `purchase-order-generator` | Purchase Order Generator | `INTERMEDIATE` | Delivery address, PO numbering, PDF/print | Delivery Challan mode option, per-line GST, signature | Upgraded via shared editor |
| 52 | `business-card-maker` | Business Card Maker | `ADVANCED` | 3 templates, colors, fonts, logo, PNG/PDF export | — | Stable |
| 53 | `payslip-generator` | Payslip Generator | `INTERMEDIATE` | Earnings/deductions, net pay, PDF | — | Stable |
| 54 | `expense-report-generator` | Expense Report Generator | `INTERMEDIATE` | Category totals, receipt thumbnails, CSV/PDF | — | Stable |
| 55 | `profit-loss-statement-generator` | Business Profit & Loss Statement Generator | `INTERMEDIATE` | 5-section P&L, margins, CSV/PDF | Cash Flow Statement mode (Operating/Investing/Financing activities + net cash change) & Financial Summary Dashboard visual breakdown | **HIGH PRIORITY — Phase 18 Upgrade** |

### Category 6: Calculators (10 Tools)
| # | Slug | Name | Class | Current Functionality | Missing Advanced Capabilities | Phase 18 Priority & Notes |
|---:|---|---|---|---|---|---|
| 56 | `percentage-calculator` | Percentage Calculator | `BASIC` | 4 percentage modes | — | Stable |
| 57 | `discount-calculator` | Discount Calculator | `BASIC` | Stacked discounts, tax add-on | — | Stable |
| 58 | `gst-calculator` | GST Calculator | `INTERMEDIATE` | Exclusive/inclusive GST, CGST/SGST/IGST split | Multi-item GST slab invoice breakdown & CSV export | **MEDIUM PRIORITY — Phase 18 Upgrade** |
| 59 | `profit-margin-calculator` | Profit Margin Calculator | `BASIC` | Margin, markup, profit | — | Stable |
| 60 | `profit-loss-calculator` | Profit & Loss Calculator | `BASIC` | Cost vs selling price P&L | — | Stable |
| 61 | `loan-emi-calculator` | Loan EMI Calculator | `INTERMEDIATE` | EMI, principal/interest bar, monthly schedule | Loan prepayment scenarios (recurring extra monthly & one-time lump-sum prepayment with interest/tenure savings), monthly vs yearly amortization toggle, side-by-side Scenario A vs B comparison, quick presets, CSV/PDF report export | **HIGH PRIORITY — Phase 18 Upgrade** |
| 62 | `compound-interest-calculator` | Compound Interest Calculator | `INTERMEDIATE` | Principal + monthly contribution, SVG bar chart, yearly table | Dedicated SIP & Lump-Sum investment presets, inflation-adjusted real value calculation & chart overlay, side-by-side rate scenario comparison, CSV report export | **HIGH PRIORITY — Phase 18 Upgrade** |
| 63 | `simple-interest-calculator` | Simple Interest Calculator | `BASIC` | Simple interest + total | — | Stable |
| 64 | `age-calculator` | Age Calculator | `BASIC` | Exact Y/M/D age, next birthday | — | Stable |
| 65 | `date-difference-calculator` | Date Difference Calculator | `BASIC` | Days/weeks/months/business days | — | Stable |

### Category 7: Text Tools (10 Tools)
| # | Slug | Name | Class | Current Functionality | Missing Advanced Capabilities | Phase 18 Priority & Notes |
|---:|---|---|---|---|---|---|
| 66 | `word-counter` | Word Counter | `BASIC` | Words, chars, sentences, paragraphs, read/speak time | Readability metrics (Flesch Reading Ease, Flesch-Kincaid Grade Level, top keyword frequency) | **MEDIUM PRIORITY — Phase 18 Upgrade** |
| 67 | `character-counter` | Character Counter | `BASIC` | Graphemes, UTF-8 bytes, custom limits | Unicode codepoint inspector (U+XXXX, UTF-8 hex bytes, category/name preview per grapheme) | **MEDIUM PRIORITY — Phase 18 Upgrade** |
| 68 | `case-converter` | Case Converter | `BASIC` | 9 casing modes | — | Stable |
| 69 | `remove-duplicate-lines` | Remove Duplicate Lines | `BASIC` | Order-preserving dedup | — | Stable |
| 70 | `text-sorter` | Text Sorter | `BASIC` | Alpha/numeric/natural/reverse sort | — | Stable |
| 71 | `find-replace` | Find & Replace Text | `INTERMEDIATE` | Highlighted matches, safe regex | Multi-file `.txt` batch processing via Batch Queue Engine | **MEDIUM PRIORITY — Phase 18 Upgrade** |
| 72 | `whitespace-cleaner` | Whitespace Cleaner | `BASIC` | Trim, collapse, EOL normalization | Multi-file `.txt` batch processing | Covered via Find & Replace batch |
| 73 | `line-counter` | Line Counter | `BASIC` | Line length & blank stats | — | Stable |
| 74 | `lorem-ipsum-generator` | Lorem Ipsum Generator | `BASIC` | Classic Latin & Neutral English | — | Stable |
| 75 | `text-reverser` | Text Reverser | `BASIC` | Grapheme-safe reversal modes | — | Stable |

### Category 8: Design Tools (8 Tools)
| # | Slug | Name | Class | Current Functionality | Missing Advanced Capabilities | Phase 18 Priority & Notes |
|---:|---|---|---|---|---|---|
| 76 | `color-picker` | Color Picker | `INTERMEDIATE` | Visual picker, tint/shade ramp, SVG/PNG | — | Stable |
| 77 | `color-palette-generator` | Color Palette Generator | `INTERMEDIATE` | Harmonies, lock swatches, CSS/JSON/SVG/PNG | Design Token export (W3C JSON Design Tokens, Tailwind v4 `@theme` CSS, Typography scale preview) | **MEDIUM PRIORITY — Phase 18 Upgrade** |
| 78 | `gradient-generator` | Gradient Generator | `INTERMEDIATE` | Linear/radial/conic multi-stop, PNG/SVG | — | Stable |
| 79 | `css-shadow-generator` | CSS Shadow Generator | `INTERMEDIATE` | Layered box shadows, light/dark surface | — | Stable |
| 80 | `border-radius-generator` | Border Radius Generator | `INTERMEDIATE` | Per-corner & 8-value elliptical mode | — | Stable |
| 81 | `css-button-generator` | CSS Button Generator | `INTERMEDIATE` | Hover/focus states, HTML/CSS export | Responsive viewport preview switcher (Mobile 375px / Tablet 768px / Desktop 1280px) & sanitized SVG icon inspector/preview | **MEDIUM PRIORITY — Phase 18 Upgrade** |
| 82 | `contrast-checker` | Contrast Checker | `ADVANCED` | WCAG AA/AAA, suggest accessible color | — | Stable |
| 83 | `color-converter` | HEX / RGB / HSL Converter | `BASIC` | Synchronized HEX/RGB/HSL/HSV conversion | — | Stable |

### Category 9: QR & Barcode Tools (5 Tools)
| # | Slug | Name | Class | Current Functionality | Missing Advanced Capabilities | Phase 18 Priority & Notes |
|---:|---|---|---|---|---|---|
| 84 | `qr-code-generator` | QR Code Generator | `ADVANCED` | Static PNG/SVG, error correction, colors | — | Stable |
| 85 | `qr-code-scanner` | QR Code Scanner | `ADVANCED` | Image & local webcam decode, safe URL preview | — | Stable |
| 86 | `wifi-qr-generator` | Wi-Fi QR Generator | `ADVANCED` | Printable Wi-Fi card, PNG/SVG | — | Stable |
| 87 | `vcard-qr-generator` | vCard QR Generator | `ADVANCED` | vCard 3.0 contact QR, PNG/SVG | — | Stable |
| 88 | `barcode-generator` | Barcode Generator | `ADVANCED` | 6 GS1/linear symbologies, check digits, SVG/PNG | — | Stable |

### Category 10: Media Tools (6 Tools)
| # | Slug | Name | Class | Current Functionality | Missing Advanced Capabilities | Phase 18 Priority & Notes |
|---:|---|---|---|---|---|---|
| 89 | `audio-converter` | Audio Converter | `INTERMEDIATE` | Web Audio decode, WAV/MediaRecorder, resample/channels | Batch Processing Engine queue (retry/cancel/per-file status), gain/volume & fade-in/fade-out DSP, multi-file audio merge | **HIGH PRIORITY — Phase 18 Upgrade** |
| 90 | `audio-trimmer` | Audio Trimmer | `INTERMEDIATE` | Decoded waveform preview, start/end trim | Gain/volume adjustment & fade-in/fade-out curves directly in trimmer | **MEDIUM PRIORITY — Phase 18 Upgrade** |
| 91 | `video-trimmer` | Video Trimmer | `INTERMEDIATE` | Canvas + MediaRecorder trim | — | Covered & expanded in Media Studio |
| 92 | `video-to-gif` | Video to GIF | `ADVANCED` | Web Worker GIF89a quantization, FPS/width/palette | — | Stable |
| 93 | `video-compressor` | Video Compressor | `INTERMEDIATE` | Resolution/bitrate presets, honest size reporting | — | Stable |
| 109 | `media-studio` | Media Studio | `INTERMEDIATE` | Mediabunny Web Worker video/audio convert, compress, trim, merge, rotate, speed, volume, fade, extract audio, GIF, frames, thumbnail, metadata | Live local audio/video preview player + waveform visualization for audio files, video resolution/FPS/bitrate controls, explicit batch multi-file audio conversion queue with ZIP export, honest codec capability banner | **HIGH PRIORITY — Phase 18 Upgrade** |

### Category 11: Security Tools (5 Tools)
| # | Slug | Name | Class | Current Functionality | Missing Advanced Capabilities | Phase 18 Priority & Notes |
|---:|---|---|---|---|---|---|
| 94 | `password-generator` | Password Generator | `ADVANCED` | CSPRNG passwords & passphrases, entropy | — | Stable |
| 95 | `file-signature-inspector` | File Type & Signature Inspector | `INTERMEDIATE` | Magic-byte detection, mismatch alerts, hex dump | PEM / X.509 Certificate ASN.1/DER structure decoder (Subject, Issuer, Validity NotBefore/NotAfter, Serial Number, SHA-256 fingerprint via Web Crypto) | **MEDIUM PRIORITY — Phase 18 Upgrade** |
| 96 | `file-checksum-calculator` | File Checksum Calculator | `ADVANCED` | Streaming SHA-1/256/384/512 verification | — | Stable |
| 97 | `secure-random-generator` | Secure Random Generator | `ADVANCED` | CSPRNG hex/base64/URL-safe tokens | — | Stable |
| 98 | `text-encoding-decoding` | Text Encoding / Decoding Tool | `INTERMEDIATE` | Base64, Base64URL, Hex, URL, HTML entities | Local file-to-Base64 & Base64-to-file download mode | **MEDIUM PRIORITY — Phase 18 Upgrade** |

### Category 12: Productivity Tools (9 Tools)
| # | Slug | Name | Class | Current Functionality | Missing Advanced Capabilities | Phase 18 Priority & Notes |
|---:|---|---|---|---|---|---|
| 99 | `unit-converter` | Unit Converter | `INTERMEDIATE` | Multi-category precision conversions | — | Stable |
| 100 | `currency-calculator` | Currency Calculator | `INTERMEDIATE` | Manual/custom exchange rate calculator (honest offline scope) | — | Stable |
| 101 | `stopwatch` | Stopwatch | `INTERMEDIATE` | Lap times, split export | — | Stable |
| 102 | `countdown-timer` | Countdown Timer | `INTERMEDIATE` | Multi-preset timer, audio alert | — | Stable |
| 103 | `date-calculator` | Date Calculator | `BASIC` | Add/subtract business & calendar days | — | Stable |
| 104 | `calendar-generator` | Calendar Generator | `INTERMEDIATE` | Printable monthly/yearly calendar | — | Stable |
| 105 | `world-clock` | World Clock | `INTERMEDIATE` | Multi-timezone live clocks | — | Stable |
| 106 | `daily-planner` | Daily Planner | `INTERMEDIATE` | Time-block planner, opt-in local storage | — | Stable |
| 110 | `document-studio` | Document Studio | `INTERMEDIATE` | Markdown editor, 5 templates, live print preview, MD/TXT/HTML export | Direct browser-local PDF export (`pdf-lib` fallback when pop-ups are blocked) & readability stats | **MEDIUM PRIORITY — Phase 18 Upgrade** |

---

## 3. Stage B — Shared Architecture & Infrastructure Plan

To keep Toolora maintainable, modular, zero-bloat (0 new npm dependencies required; zero new vulnerability advisories), and well within `scripts/check-build-budget.mjs` budgets:

1. **Reusable Batch Processing Engine** (`src/hooks/useBatchProcessor.ts`, `src/components/engine/BatchQueuePanel.tsx`):
   - Per-file queue items (`queued` | `processing` | `completed` | `failed` | `cancelled`).
   - File validation via existing `validateFiles` service.
   - Sequential or bounded-concurrency execution with shared `AbortController` cancel support.
   - Retry single failed file OR Retry all failed files without re-running completed files.
   - Automatic duplicate output filename deduplication (`photo.png`, `photo (2).png`).
   - Managed `ObjectUrlManager` lifecycle cleanup on remove, reset, or unmount.
   - Individual download + Download All as ZIP (`JSZip`).
2. **Pure TypeScript Services** (strictly typed, independently testable in Vitest, zero `eval`/`Function`):
   - `src/services/pdf/pdfStudioService.ts` — page operations (blank/duplicate/delete/rotate/reorder/extract), headers/footers/watermarks, sticky notes, AcroForm validation + flatten, optimization presets, pixel-diff comparison helper, page-range OCR with confidence & searchable PDF builder.
   - `src/services/image/photoEditorService.ts` + `src/workers/photoEditorFilter.worker.ts` — extended adjustment pipeline (exposure, temperature, tint, highlights, shadows, gamma, vignette), layer metadata & blend mode serialization, project schema backward compatibility.
   - `src/services/data/dataChartService.ts` — pure SVG chart generator (Bar, Line, Area, Pie, Donut, Scatter, Histogram) with custom titles, multi-series support, and SVG/PNG export helper.
   - `src/services/data/jsonXmlQueryService.ts` — pure TS JSON Schema Draft-07 subset validator, JSONPath evaluator, structured JSON diff engine, JSON-to-TypeScript interface generator, JSON↔XML converter, safe XML XPath query helper, safe arithmetic computed-column parser (shunting-yard / recursive descent — zero `eval`).
   - `src/services/developer/developerAdvancedService.ts` — token-by-token Regex explainer, structural SQL syntax validator, sandboxed HTML/CSS/JS srcDoc builder.
   - `src/services/security/certificateInspectorService.ts` — pure ASN.1/DER X.509 PEM certificate parser + Web Crypto SHA-256 fingerprint.
   - `src/services/media/audioEngineService.ts` — audio gain (dB / %), linear & cosine fade-in/fade-out, multi-buffer concatenation/merge.
   - `src/services/seo/seoStudioService.ts` — expanded severity-ranked HTML + heading + link + Twitter + a11y audit, robots.txt & XML sitemap validators, JSON-LD rich preview extractor, PDF/CSV/JSON report exporters.
   - `src/services/business/businessDocTypes.ts` + `src/services/business/businessPdfService.ts` — per-line GST slab tax calculation, rounding adjustment, Delivery Challan kind, Cash Flow Statement calculations & PDF export, signature image embedding, multi-template local manager.
   - `src/services/calculators/financialCalculators.ts` — loan prepayment simulation, yearly amortization aggregation, scenario comparison, SIP + inflation-adjusted real return modeling, multi-item GST breakdown.

---

## 4. Stage C — Prioritized Execution Order

1. **Priority 1 (Foundation & Security)**: Build Reusable Batch Processing Engine (`useBatchProcessor` + `BatchQueuePanel`) and fix `WebsiteSeoStudioTool` (`dangerouslySetInnerHTML` removal + full SEO studio upgrade).
2. **Priority 2 (Core Flagship Studios)**: Upgrade **Advanced PDF Studio (#107)**, **Photo Editor Studio (#108)**, and **Media Studio (#109) + Audio Tools (#89–#90)**.
3. **Priority 3 (Data & Developer Power Suites)**: Upgrade **Advanced Data Studio (#111)**, **JSON Formatter (#25)**, **HTML Formatter (#27)**, **Regex Tester (#31)**, **SQL Formatter (#30)**, **File Signature Inspector (#95)**, and **Text Encoding (#98)**.
4. **Priority 4 (Business, Calculators, Text, Design & Document)**: Upgrade **Invoice/Quotation/PO (#48–#51)**, **P&L / Cash Flow (#55)**, **Loan EMI (#61)**, **Compound Interest / SIP (#62)**, **GST (#58)**, **Word/Character/Find-Replace (#66, #67, #71)**, **Color Palette / CSS Button (#77, #81)**, and **Document Studio (#110)**.
5. **Priority 5 (Verification & Docs)**: Add comprehensive automated unit/component/integration tests, verify `npm run test`, `npm run lint`, `npm run build`, `node scripts/check-build-budget.mjs`, and update all project documentation.

---

## 5. Phase 18 Implementation & Verification Summary (Verified)

### Implemented Upgrades
- **Reusable Batch Processing Engine (`src/hooks/useBatchProcessor.ts`, `src/components/engine/BatchQueuePanel.tsx`)**: Per-file status tracking (`queued`/`processing`/`completed`/`failed`/`cancelled`), bounded concurrency, `AbortController` cancel, per-item & retry-all-failed recovery, filename deduplication, `ObjectUrlManager` cleanup, and individual/ZIP export. Integrated into Photo Editor Studio (#108), Audio Converter (#89), and Find & Replace (#71).
- **Advanced PDF Studio (#107)**: Page operations (insert blank, duplicate, delete, rotate, reorder, extract range), header/footer/watermark engine, sticky-note annotations, pixel-diff comparison canvas, AcroForm validation + flatten option, optimization presets with before/after size readout, and page-range OCR with confidence summary & searchable PDF export.
- **Photo Editor Studio (#108)**: Layer lock, inline rename, duplicate, group/ungroup, blend modes, alignment/distribution, grid/snap, zoom/pan, keyboard shortcuts, labeled Undo/Redo history panel, expanded adjustments (exposure, temperature, tint, highlights, shadows, gamma, vignette), clip masks (circle/rounded), and integrated Batch Resize/Convert/Optimize queue tab.
- **Media Studio (#109) & Audio Tools (#89–#90)**: Live local audio/video source & output preview players, decoded audio waveform preview, video resolution/FPS/bitrate controls, Audio Converter batch queue + gain/fade DSP + multi-clip WAV merge, and Audio Trimmer gain/fade-in/fade-out controls.
- **Website & SEO Studio (#112)**: Removed `dangerouslySetInnerHTML` in favor of `DOMPurify`-sanitized `data:image/svg+xml` `<img>` previews; added severity-ranked HTML/heading/link/Twitter/accessibility audits, robots.txt & XML sitemap validators, JSON-LD rich-snippet preview, and PDF/CSV/JSON report exports.
- **Advanced Data Studio (#111)**: Multi-column filtering/sorting, split/merge/find-replace/key-dedup/type-normalization transforms, safe recursive-descent computed-column formula engine (zero `eval`), 7 pure-SVG chart types (Bar/Line/Area/Pie/Donut/Scatter/Histogram) with SVG/PNG export, JSON Schema / JSONPath / JSON Diff / TypeScript / JSON↔XML / XML XPath workbench, Excel cell-level diff & format stats, and SQLite schema explorer + `EXPLAIN QUERY PLAN` + query history + execution timing + CSV/JSON result export.
- **Developer & Security Suites (#25, #27, #30, #31, #95, #98)**: JSON Formatter workbench tabs (Schema, JSONPath, JSON→TypeScript, JSON Diff); HTML Formatter sandboxed HTML/CSS/JS live playground (`<iframe sandbox="allow-scripts">`, never `allow-same-origin`); SQL Formatter structural diagnostics; Regex Tester token-by-token explainer; File Signature Inspector PEM/ASN.1 DER X.509 certificate inspector with Web Crypto SHA-256 fingerprint; Text Encoding local file-to-Base64 & Base64-to-file download mode.
- **Business, Calculators, Text, Design & Document Suites (#48–#51, #55, #58, #61–#62, #66–#67, #71, #77, #81, #110)**: Per-line GST slabs, round-off, Delivery Challan mode, signature upload/draw embedding, and named opt-in local templates; Cash Flow Statement & PDF export in P&L Generator; Loan EMI prepayment simulator, yearly amortization toggle, Scenario A/B comparison & CSV export; Compound Interest SIP/FD presets, inflation-adjusted real purchasing power, scenario bands & CSV export; Multi-Item GST slab breakdown & CSV export; Word Counter Flesch readability & keyword density; Character Counter Unicode codepoint/UTF-8 hex inspector; Find & Replace multi-file `.txt` batch tab; Color Palette W3C Design Tokens, Tailwind v4 `@theme` & typography preview; CSS Button responsive viewport frame & sanitized SVG icon inspector; Document Studio direct browser-local `pdf-lib` PDF download & readability indicator.

### Observed Verification Metrics
- **Dependencies added**: `0` (`package.json` unchanged).
- **Automated Tests (`npm run test`)**: **43/43 test files passed, 348/348 tests passed** (including 21 new Phase 18 service & UI tests in `phase18AdvancedFeatures.test.ts` and `phase18AdvancedUi.test.tsx`).
- **TypeScript (`tsc --noEmit`)**: **0 errors**.
- **ESLint (`eslint .`)**: **0 errors**, 3 pre-existing warnings in untouched files (`scripts/check-audit-policy.ts`, `src/tools/data/DataTreeEditors.tsx`).
- **Production Build (`npm run build`)**: Succeeded cleanly.
- **Bundle Budget (`node scripts/check-build-budget.mjs`)**: Passed — **38.03 MiB** across **206 files** (largest JS chunk **1.98 MiB**, main entry **1.24 MiB**).

