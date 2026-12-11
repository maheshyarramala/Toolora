# Toolora — Free Online Tools Platform

**Everything You Need. One Simple Toolkit.**

Toolora is a free, privacy-first, browser-based online tools platform designed to cover 111 everyday utilities across 12 categories: PDF, Image, Developer, Data & Spreadsheets, Business, Calculators, Text, Design, QR & Barcode, Media, Security, and Productivity.

---

## Current Status: 111 Tools Across 12 Categories — Phase 15 Advanced Data Studio Beta Added

- **Phase 1 (Completed):** Brand identity, design system, light/dark/system themes, responsive homepage, header & mobile drawer, footer, global search (`Ctrl/Cmd + K`), all 12 category pages, initial 106-tool registry, recently viewed tools (`localStorage`), SEO metadata, sitemap, robots.txt, and base tests.
- **Phase 2 (Completed):** Reusable Tool Engine (`FileUploader`, `ProcessingStatusBar`, `OutputPanel`, `ToolWorkspace`), centralized `fileValidationService` with binary magic-byte signature verification, `fileService` with sanitized filenames, Blob URL lifecycle manager (`ObjectUrlManager`), multi-file ZIP packaging (`JSZip`), 8-state `useProcessingLifecycle` hook, reusable Web Worker runner (`workerClient`, `workerProtocol`, `useWorkerTask`), and full source ESLint linting.
- **Phase 3 (Completed):** Complete 12-tool PDF Suite powered by `pdf-lib`, `pdfjs-dist` (with Vite-bundled local worker), and `JSZip`.
- **Phase 4 (Completed):** Complete 12-tool Image Suite powered by HTML5 Canvas, `createImageBitmap`, strict SVG sanitization, `exifr` (real EXIF parsing), lazy-loaded `@imgly/background-removal` (browser-local ONNX neural segmentation), and `JSZip`.
- **Phase 5 (Completed):** Complete 15-tool Developer Tools Suite (#25–#39) powered by native browser APIs, Web Crypto, isolated Web Workers, lazy-loaded `prettier` + `terser`, `sql-formatter`, `js-yaml`, `marked`, `dompurify`, and `diff`.
- **Phase 6 (Completed):** Complete 8-tool Data & Spreadsheet Suite (#40–#47) powered by `papaparse` (MIT), lazy-loaded SheetJS `xlsx@0.20.3` (Apache-2.0, patched against `GHSA-4r6h-8v6p-xvw6` and `GHSA-5pgg-2g8v-p4x9`), and `JSZip`.
- **Phase 7 (Completed):** Complete 28-tool Business (#48–#55), Calculators (#56–#65), and Text (#66–#75) Suites — local multi-page PDF/print/CSV/300-DPI PNG business document generators powered by lazy-loaded `pdf-lib` & Canvas, decimal-safe financial & DST-immune calendar date calculators with accessible SVG charts, and Unicode grapheme-safe text utilities with ReDoS protection.
- **Phase 8 (Completed):** Complete 21-tool Design (#76–#83), QR & Barcode (#84–#88), and Productivity (#99–#106) Suites — exact WCAG 2.1 contrast & color harmony CSS generators, browser-local QR generation (`qrcode`), local image/opt-in camera QR scanning (`jsqr`), GS1-validated linear barcodes (`jsbarcode`), SI/NIST/IEC unit conversion, manual-rate currency calculator, stopwatch/countdown timers, DST-proof date & calendar tools, IANA World Clock, and session-only-by-default Daily Planner.
- **Phase 9 (Completed):** Complete 10-tool Media (#89–#93) & Security (#94–#98) Suites — Web Audio PCM WAV/MediaRecorder Audio Converter & Trimmer, Canvas + MediaRecorder Video Trimmer & Compressor with honest real-time re-encoding & codec capability disclosures, dedicated Web Worker GIF89a Video to GIF (`gifenc`, MIT, zero deps), Web Crypto CSPRNG Password & Secure Random Generators, magic-byte File Type & Signature Inspector (resolving duplicate SHA entry cleanly with `/tools/sha-hash-generator` redirecting to canonical `/tools/hash-generator`), NIST-verified File Checksum Calculator, and UTF-8-safe Text Encoding/Decoding Tool.
- **Phase 10 (Completed):** Advanced PDF Studio (#107) provides local PDF search/text extraction, OCR, annotations, text/image placement, AcroForm fill, comparison, crop-box and metadata editing, thumbnails, and explicit export. OCR uses the Apache-2.0 Tesseract.js package and fetches/caches selected language assets; PDFs are never uploaded, and OCR does not preserve page formatting.
- **Phase 11 (Completed):** Photo Editor Studio (#108) provides a Fabric.js layered image workspace with text, shapes, drawing, image overlays, transforms, filters, crop, social presets, undo/redo, local project JSON, and PNG/JPEG/WebP export. Raster files stay local; filtered pixel operations use a bundled OffscreenCanvas worker where supported. SVG inputs are intentionally excluded and project files embed images.
- **Phase 12 (Completed):** Media Studio (#109) adds on-demand browser-local audio/video conversion, compression, trimming, merging, mute, rotation, speed, audio extraction, GIFs, frame export, thumbnails, and metadata. Mediabunny uses browser-native codecs, so support varies by device; processing re-encodes and may produce larger output. Embedded subtitle extraction is not supported; real-browser codec verification remains on the deployment checklist.
- **Phase 13 (Completed):** Document Studio (#110) provides browser-local Markdown writing and editing, formal letter/report/meeting/resume templates, safe HTML import and sanitized preview, text/Markdown/HTML export, typography/page-size controls, and browser print-to-PDF. DOCX editing is intentionally not claimed; documents are not uploaded or stored automatically.

**Phase 14 (Implementation Added; CI Validation Pending):** Chromium browser smoke tests for homepage, tool directory, PDF Merger, and Document Studio; axe-core critical accessibility gate; production bundle budgets; Cloudflare Pages security/cache headers; and optional automated Pages deployment when repository credentials are configured. See [Phase 14 QA notes](./docs/PHASE14_FINAL_QA.md). Deployment is not claimed until Cloudflare reports a successful deployment.

## Core Principles

1. **100% Free** — No paywalls, no subscriptions, no mandatory accounts.
2. **Privacy-First** — Browser-local processing by default so files stay on your device.
3. **Honest Capabilities** — Transparent codec, file-size, real-time re-encoding, and security boundary disclosures; zero fake progress bars or simulated outputs.
4. **Zero Paid AI Dependencies** — Built on reliable open web standards and browser APIs.

## Getting Started Locally

### Prerequisites
- Node.js 22 LTS and npm (Node.js 22 is used by CI and recommended for deployment)

### Install Dependencies
```bash
npm install
```

### Run Development Server
```bash
npm run dev
```
The app runs at `http://localhost:3000`.

### Run Automated Tests
```bash
npm run test
```

### Run TypeScript & ESLint Checks
```bash
npm run lint
```

### Build for Production
```bash
npm run build
```
The static bundle is generated in `dist/`.

## Documentation Index


- **Phase 15 (Advanced Data Studio — Beta):** Adds CSV profiling/statistics, duplicate detection, pivot-style summaries, grouped bar charts, filtering/cleaning, safe CSV and SQL export, JSON formatting and JSON-to-XLSX, XML validation, Excel formula inspection and first-sheet comparison. SQLite file signature inspection is read-only; a WASM SQL query engine and full JSON/XML tree editors remain planned.
- [`PROJECT_ARCHITECTURE.md`](./PROJECT_ARCHITECTURE.md) — Directory structure, routing, state, and how to add tools/categories.
- [`DEVELOPMENT_ROADMAP.md`](./DEVELOPMENT_ROADMAP.md) — Product phases and delivery status.
- [`docs/PHASE14_FINAL_QA.md`](./docs/PHASE14_FINAL_QA.md) — Browser QA, security headers, bundle budgets, and Cloudflare deployment configuration.
- [`TOOL_REGISTRY.md`](./TOOL_REGISTRY.md) — Complete list of all 111 tools and status tracking.
- [`docs/PHOTO_EDITOR_STUDIO.md`](./docs/PHOTO_EDITOR_STUDIO.md) — Photo editor library choice, licensing, privacy, and limitations.
- [`docs/MEDIA_STUDIO.md`](./docs/MEDIA_STUDIO.md) — Media Studio library licenses, codec limits, supported operations, and resource constraints.
- [`TESTING_GUIDE.md`](./TESTING_GUIDE.md) — Testing strategy and commands.
- [`DEPLOYMENT_GUIDE.md`](./DEPLOYMENT_GUIDE.md) — Cloudflare Pages setup and smoke-test checklist.
- [`PRIVACY_AND_SECURITY.md`](./PRIVACY_AND_SECURITY.md) — Browser-local architecture and security rules.
- [`CHANGELOG.md`](./CHANGELOG.md) — Release history.
