# Toolora Feature Gap Audit

**Audit date:** 2026-12-11
**Scope:** Complete repository audit; no existing application functionality was modified.
**Reference:** [Jellykit](https://jellykit.site/) advertised categories and tools.

## 1. Executive summary

Toolora is a static React 19 + TypeScript + Vite 8 single-page application with 106 registry entries across 12 categories. All 106 entries are currently marked `available`; no registry entry is marked partial or coming soon.

The implementation is broad rather than shallow: the PDF, image, data, developer, media, QR, business, text, design, security, calculator, and productivity areas contain real local processing components and service modules. The project already overlaps substantially with Jellykit's central promise—browser-local, no-sign-up utilities—but Jellykit is much broader (551 advertised tools), includes more file-oriented workflows (ZIP, universal drop, batch processing, file analysis), richer studio-style editors (photo/PDF/CSV editors), and larger text/social/privacy/developer catalogs.

## 2. Current architecture

### 2.1 Application stack

- React 19.0.1 and React Router DOM 7.18.7
- TypeScript 6.0.3
- Vite 8.3.0 / Vite plugin React 6.1.1
- Tailwind CSS 4.3.3
- Vitest 5.1.2 and React Testing Library
- Cloudflare Pages static deployment
- No application backend or account system

Notable dependencies include `pdf-lib`, `pdfjs-dist`, `xlsx`, `papaparse`, `JSZip`, `@imgly/background-removal`, `pdfjs-dist`, `gifenc`, `qrcode`, `jsqr`, `jsbarcode`, `marked`, `DOMPurify`, `diff`, `sql-formatter`, `js-yaml`, `diff`, `exifr`, and Web Crypto APIs.

### 2.2 Source layout

- `src/registry/toolsPartA.ts` and `toolsPartB.ts`: the 106-tool registry definitions
- `src/registry/toolRegistry.ts`: search, category lookup, status and engine resolution
- `src/registry/engineSpecs.ts`: shared and tool-specific processing contracts
- `src/categories/categories.ts`: category metadata and routes
- `src/routes/AppRouter.tsx`: SPA routing and the legacy SHA redirect
- `src/pages/`: homepage, category/all-tool/search pages, information pages and 404
- `src/tools/<category>/`: lazy-loaded tool components
- `src/services/<category>/`: processing implementations
- `src/components/engine/`: reusable uploader, lifecycle, status and output engine
- `src/workers/`: dedicated regex, diff and GIF workers
- `src/tests/`: 29 test files
- `public/_headers`: Cloudflare security headers
- `public/_redirects`: SPA fallback
- `public/sitemap.xml`: static route coverage

### 2.3 Routing and navigation

- Canonical tools are routed at `/tools/:toolSlug`
- Category routes are `/tools/pdf`, `/tools/image`, and the equivalent for all 12 categories
- Legacy `/tools/sha-hash-generator` redirects to `/tools/hash-generator`
- The `public/_redirects` file provides Cloudflare SPA fallback
- Search is browser-local and keyboard accessible through `Ctrl/Cmd+K`
- Theme, recent tools and two opt-in persistence features use `localStorage`

### 2.4 Shared processing engine

The engine supports text, form, single-file and multiple-file inputs; text/file/preview outputs; validation rules; ZIP output; cancel controls and worker hints. It combines a shared ToolWorkspace/FileUploader/ProcessingStatusBar/OutputPanel surface with category services and custom components. Tool implementations are generally lazy-loaded, and CPU-heavy diff, regex and GIF operations use workers.

## 3. Existing tool inventory

The implementation inventory below was derived from the registry and not inferred solely from names.

| Category | Implemented tools |
|---|---|
| PDF (12) | PDF Merger, PDF Splitter, PDF Compressor, PDF Rotator, PDF Page Reorder, Extract PDF Pages, Add Page Numbers, PDF Watermark, PDF Signer, PDF to Image, PDF Protection & Unlocking, PDF Viewer and Metadata |
| Image (12) | Image Compressor, Image Resizer, Image Cropper, Image Converter, Image Rotator, Image Watermark, Image Filters, Color Extractor, Background Removal, Image Metadata Viewer, Image to Base64, Base64 to Image |
| Developer (15) | JSON Formatter & Validator, XML Formatter & Validator, HTML Formatter & Minifier, CSS Formatter & Minifier, JavaScript Formatter & Minifier, SQL Formatter, Regex Tester, UUID Generator, Hash Generator, URL Encoder & Decoder, JWT Decoder, Unix Timestamp Converter, YAML Formatter & Validator, Markdown Editor & Preview, Text / Code Diff Checker |
| Data & Spreadsheet (8) | CSV Viewer & Editor, CSV to JSON, JSON to CSV, Excel Viewer, Excel to CSV, CSV Merger, CSV Column Extractor, Data Validator |
| Business (8) | Invoice, Quotation, Receipt, Purchase Order, Business Card, Payslip, Expense Report, Profit & Loss Statement |
| Calculators (10) | Percentage, Discount, GST, Profit Margin, Profit & Loss, Loan EMI, Compound Interest, Simple Interest, Age, Date Difference |
| Text (10) | Word Counter, Character Counter, Case Converter, Remove Duplicate Lines, Text Sorter, Find & Replace, Whitespace Cleaner, Line Counter, Lorem Ipsum, Text Reverser |
| Design (8) | Color Picker, Color Palette Generator, Gradient Generator, CSS Shadow Generator, Border Radius Generator, CSS Button Generator, Contrast Checker, HEX/RGB/HSL Converter |
| QR & Barcode (5) | QR Code Generator, QR Code Scanner, Wi-Fi QR Generator, vCard QR Generator, Barcode Generator |
| Media (5) | Audio Converter, Audio Trimmer, Video Trimmer, Video to GIF, Video Compressor |
| Security (5) | Password Generator, File Type & Signature Inspector, File Checksum Calculator, Secure Random Generator, Text Encoding / Decoding |
| Productivity (8) | Unit Converter, Currency Calculator, Stopwatch, Countdown Timer, Date Calculator, Calendar Generator, World Clock, Daily Planner |

**Total: 106 implementations / registry entries / available status.**

## 4. Existing functional capabilities

### 4.1 PDF

Real implementations use `pdf-lib` for document creation and mutation and `pdfjs-dist` for page rendering. Available workflows include merge, split/range split/ZIP split, lossless structural compression, page rotation, page reorder/rotate/delete/undo, page extraction, page numbering, watermarks, visual signatures, image export, password protection/unlocking limits, and document metadata inspection.

### 4.2 Images

The image suite uses Canvas, `createImageBitmap`, `exifr`, image file validation, SVG sanitization, dynamic model loading and worker/ONNX support. Capabilities include compress, resize, crop, convert, rotate/flip, watermark, filters, dominant color extraction, background removal, EXIF viewing and Base64 conversion.

### 4.3 Developer and data

Developer tools provide parsers and formatters, regex worker execution, native crypto hashing, URL/JWT utilities, timestamps, Markdown rendering and diffing. Data tools parse, edit and convert CSV/JSON/Excel, merge CSVs and validate tabular data. Excel uses lazy-loaded, patched SheetJS and formula-injection-safe exports.

### 4.4 Business and calculators

The business tools generate printable/generated PDFs and CSV/PNG outputs. The calculators use dedicated decimal and date logic rather than basic inline arithmetic. Currency conversion is explicitly manual-rate and never presents a fake live feed.

### 4.5 Text, design, QR and productivity

Text tools support Unicode-aware counts and in-memory transformations. Design tools generate live CSS and accessible colors. QR tools generate PNG/SVG content and opt-in camera/image scanning. Productivity tools include IANA world clocks, DST-aware date calculations, timers and a session/opt-in local planner.

### 4.6 Media and security

Media tools use Web Audio, Canvas and `MediaRecorder`; video work is disclosed as real-time re-encoding and GIFs use a dedicated worker. Security tools use `crypto.getRandomValues`, Web Crypto hashes and local file header inspection. JWT signatures are explicitly not verified.

## 5. Jellykit feature comparison

Jellykit advertises 551 tools in 12 displayed categories: Images, PDF, Data, Developer, Text, Design, Files, Utilities, Business, Social, Media and Privacy. Toolora has 12 categories but renames Utilities into Calculators/Productivity and combines QR/Barcode and Security/Privacy into separate Toolora categories.

The classification below uses **A, B, C or D**.

| Jellykit capability/category | Classification | Toolora evidence |
|---|---|---|
| Image edit/transform/filter/compress/convert | A | 12 implemented image tools, plus background removal |
| Photo editor with crop/adjust/filters/annotate/layers | B | Individual crop, resize, filters and watermark tools exist; no unified editor, annotation, drawing or layer timeline |
| Screenshot studio/frame/annotation | C | No screenshot capture or social/screenshot framing studio |
| EXIF viewer/removal | B | EXIF viewer exists; no lossless dedicated metadata-removal flow |
| Batch resize/batch image processor | C | No batch image operation to ZIP |
| PDF merge/split/rotate/reorder/compress/sign/watermark | A | Full set, plus extract, add numbers, protect/unlock and metadata |
| PDF editor/annotation/forms/redaction/text/images | B | Signer and page/document tools exist, but no general PDF editor, form filling, annotation or redaction |
| PDF viewer/search | B | PDF viewer/metadata exists; no confirmed in-document text search UI |
| PDF delete/duplicate pages | B | Delete and reorder exist in the reorder tool; duplicate page operation is missing |
| PDF to Text | C | PDF-to-image exists, but no text extraction/export |
| Images to PDF | C | No browser-local images-to-PDF workflow |
| CSV/JSON studio/edit/profile/chart/clean/analyze | B | CSV viewer/editor, converters and basic validation/merge/extract exist; no charting/studio profiling |
| JSON studio/tree/format/validate/convert | B | JSON formatter/validator and JSON↔CSV exist; no JSON Studio tree explorer |
| Developer formatters, regex, diff, hashes, JWT, UUID, timestamps | A | Broad coverage |
| Base64 file/text encoder/decoder | B | Base64 text-image conversion exists; no general text/file Base64 data URL tool |
| HMAC and NanoID | B | Hashing exists but the public implementation inventory lacks HMAC and NanoID |
| YAML↔JSON and SQL minifier | B | YAML formatting/validation exists, SQL formatting exists; dedicated conversion/minify variants are missing |
| HTML entity encoder/decoder | B | General text encoding exists, but no dedicated HTML entities workflow |
| Text markdown/word/character/clean/sort/deduplicate | A | Broad text suite |
| Text analyzer/reading/speaking extraction | B | Word counter provides reading/speaking estimates; dedicated extraction/email/URL/hashtag tools are missing |
| LaTeX editor/PDF compile | C | No LaTeX editor or TeX runtime |
| Design palette/shadows/radius/contrast/gradient | A | Strong coverage |
| SVG, type scale, font pairing and font tools | C | No SVG tools or font/type-scale tools |
| QR, barcode and Wi-Fi/vCard | A | Strong implementation |
| File inspector/signature/checksum/ZIP | B | Signature and checksum exist; no hex inspector, ZIP browser/extractor or file type-only workflow |
| ZIP creator/extractor | C | ZIP output exists for PDFs/other tools, but no direct ZIP creator/extractor |
| Universal drop and file routing | C | No universal content detector/routing UI |
| Batch file processors | C | No general batch runner |
| Social character/count/caption/image makers | C | No social category or platform-specific image/caption tools |
| Business invoices/receipts/quotes/expenses/margin | A/B | Core invoice/receipt/quotation/expense/P&L tools exist; packing slips, bills and markup/break-even variants are absent |
| Media inspector/waveform/spectrogram/frame extraction/crop/fades | B | Audio/video trim, conversion, GIF and compression exist; no inspector, waveform, spectrogram or frame extraction |
| Privacy redaction/passphrase/token/EXIF removal/JWT inspection | B | Password, random and text/file security exist; no redactor, passphrase, secret key or dedicated JWT inspector |
| Works offline once loaded | A/B | The app and most tools work locally, but model loading and Google Fonts require external fetches on first use |

## 6. Missing feature list

The entries below are new features suitable for browser-only implementation. “Missing” means no dedicated workflow is confirmed in the repository; a broad partial overlap does not count as implementation.

| Feature name | Purpose | User benefit | Proposed implementation | Required libraries | Complexity | Fully offline after loading? | Model/external download? |
|---|---|---|---|---|---|---|---|
| Universal file drop and detector | Identify dropped files and route to the best tool | Faster entry point and fewer manual category searches | Add drag/drop UI, magic-byte/MIME detection and suggestion cards with no upload | Existing file signature helpers; JSZip; PDF.js/XLSX lazily | Medium | Yes | No |
| Unified photo editor | Edit photos with adjustments and annotations | Replace switching among isolated image tools | Canvas-based editor with crop, rotate, filters, text, shape, drawing and undo/redo history | Canvas APIs; fabric.js or Konva; existing image services | High | Yes | No |
| Screenshot studio | Frame screenshots with backgrounds and annotations | Create polished docs and social assets | Capture optional pasted PNG/clipboard image, Canvas compositing and export presets | Canvas APIs; Clipboard API | Medium | Yes | No |
| Batch image processor | Resize/compress/convert batches to ZIP | Process many images quickly | Queue workers, shared transforms, cancellation and ZIP packaging | JSZip; existing Canvas transforms | Medium | Yes | No |
| Dedicated EXIF remover | Strip metadata from JPEG/PNG/WebP | Prevent location/camera leakage | Rebuild allowed image pixels and explicitly zero metadata; disclose format limitations | Canvas APIs; exifr for inspection | Medium | Yes | No |
| PDF editor | Add text/images/annotations and edit document structure | Most common PDF editing without separate software | Create an interactive PDF page canvas with overlay objects and pdf-lib export | pdf-lib; PDF.js | High | Yes | No |
| PDF form filler | Fill AcroForm fields and flatten optionally | Complete applications and forms locally | Discover AcroForm fields with pdf-lib/PDF.js and render controls per field | pdf-lib; PDF.js | High | Yes | No |
| PDF redaction | Permanently remove selected text/areas | Share sensitive PDFs safely | Overlay plus raster/text drawing removal strategy; post-export verification | pdf-lib; PDF.js | High | Yes | No |
| PDF text extraction/search | Extract searchable text and find terms | Reuse PDF content and navigate documents | `pdfjs-dist` text content extraction, text layer and copy/download controls | pdfjs-dist | Medium | Yes | No |
| PDF duplicate/delete pages | Remove or duplicate page sequences | Quickly clean/revise PDFs | Extend existing reorder service with duplicate/delete actions | pdf-lib; PDF.js | Low | Yes | No |
| Images to PDF | Convert multiple images to one PDF | Build scans and portfolios quickly | Encode image pages, set page size/margins and export | pdf-lib; existing image loader | Medium | Yes | No |
| CSV Studio | Profile, clean, chart and analyze tabular data | Users get one complete CSV workflow | Expand CSV viewer with profiling, statistics, missing values, charts and cleaners | PapaParse; existing XLSX; Chart.js or ECharts | High | Yes | No |
| CSV cleaner and duplicate/missing analyzers | Clean columns and identify data quality issues | Faster data preparation | Add operations for trim, rename, split, exact duplicates and missing-value report | PapaParse; existing CSV services | Medium | Yes | No |
| JSON Studio/tree viewer | Explore nested JSON safely | Easier debugging and data review | Add collapsible tree, search, path copy and JSONPath-style navigation | Existing JSON parser; React UI | Medium | Yes | No |
| Base64 encoder/decoder for text and files | Encode/decode general data | Common developer and file workflow | Unified text/file input, chunked array conversion and data URL parsing | Native TextEncoder/FileReader; JSZip optional | Low | Yes | No |
| HMAC generator | Generate keyed message authentication codes | Verify API/webhook payloads safely | Add HMAC algorithms using Web Crypto key import | Native Web Crypto | Low | Yes | No |
| NanoID generator | Generate URL-safe random IDs | Modern alternative to UUID for application keys | Implement secure alphabet sampler using `crypto.getRandomValues()` | No library; existing secure random service | Low | Yes | No |
| YAML ↔ JSON converter | Convert both ways in one tool | Reduce workflow switching | Add format-direction controls with safe YAML schema | js-yaml | Low | Yes | No |
| SQL minifier | Minify SQL | Compact SQL for APIs and config | Safe lexer-aware whitespace stripping | sql-formatter or sql-parser extension | Medium | Yes | No |
| LaTeX editor/compiler | Write LaTeX and produce PDFs | Academic and technical document authoring | Integrate an existing browser TeX runtime or compile WASM assets in workers | SwiftLaTeX or TeX engine WASM | High | After loading | Yes, TeX runtime/assets |
| Text extraction suite | Extract URLs, emails and hashtags | Fast cleanup and marketing/content workflows | Regex/Unicode extraction with dedupe, copy and export | Native APIs; existing ReDoS protections | Low | Yes | No |
| Text analyzer | Report sentences, paragraphs, reading time and readability | Improve writing quality | Reuse word counter internals and add sentence/paragraph/readability metrics | None or text-stat library | Low | Yes | No |
| Markdown preview improvements | Open/edit .md and export sanitized HTML/PDF | Complete common Markdown workflow | Add file import, split/preview modes and HTML export | marked; DOMPurify; pdf-lib optional | Medium | Yes | No |
| SVG tools | Convert, optimize and inspect SVG files | Useful design/developer conversion | Add safe SVG parser/sanitizer, rasterizer and size optimizer | DOMParser; Canvas; SVGO | Medium | Yes | No |
| Font/type scale tools | Pair fonts and generate type scales | Improve design handoff | Use local/system fonts and CSS scale calculations | No required library | Low | Yes | No |
| ZIP creator/extractor | Create archives and browse/extract selected entries | Common file workflow | Add folder/file input, progress and path-safety checks | JSZip | Medium | Yes | No |
| File type detector | Identify files by signature/MIME/extension | Faster triage of renamed or unknown files | Expand signature inspector into type family, confidence and recommendations | Existing signature service | Low | Yes | No |
| Social image maker | Generate platform-sized images | Simplifies post/thumbnail production | Add canvas preset templates, text, safe-area overlays and exports | Canvas APIs; existing image services | High | Yes | No |
| Social character/caption/line-break tools | Optimize copy for platform limits | Avoid truncation and formatting issues | Add platform limit datasets and line-break/caption transform UI | No external service | Low | Yes | No |
| OG image and profile picture makers | Create link-preview and avatar images | Increase branding quality | Add template canvas, image upload, text and export | Canvas APIs | Medium | Yes | No |
| Packing slip/simple bill | Generate additional business documents | Broader small-business coverage | Extend business document schemas and PDF editor components | pdf-lib; existing business PDF service | Medium | Yes | No |
| Markup/break-even calculators | Calculate pricing and break-even points | Supports pricing decisions | Add formula services and charts | Existing calculator/Canvas utilities | Low | Yes | No |
| Media inspector | View duration, codecs, resolution and metadata | Diagnose media files | Parse audio metadata and Web audio/video elements; browser codec probes | Existing Web APIs; `mediainfo.js` optional | Medium | Yes | No |
| Waveform/spectrogram | Visualize audio content | Audio review and editing support | Decode AudioBuffer, render Canvas waveform and FFT spectrogram | Web Audio API; FFT library optional | Medium | Yes | No |
| Video frame extractor/thumbnail generator | Export frames or contact sheets | Useful for previews and QA | Seek video frames, render Canvas and export via JSZip | Canvas; JSZip | Medium | Yes | No |
| GIF frame extractor | Split GIF into frames | Content editing and debugging | Decode GIF and export frames | gifuct-js or gifuct options | Medium | Yes | No |
| Audio fade/volume | Change loudness and fades | Common audio cleanup | Decode PCM, apply gain/fade, export WAV | Existing Web Audio/audio engine | Medium | Yes | No |
| Text redactor | Mask emails, phones, cards and names | Protect sensitive text before sharing | Add configurable regex/NLP replacement modes and previews | Native regex; optional compromise/nlp library | Medium | Yes | No |
| Passphrase generator | Create memorable secrets | Improves user adoption of strong secrets | Generate words from a bundled wordlist using CSPRNG | Existing secure random; bundled wordlist | Low | Yes | No |
| Secret key/token generator | Generate hex/Base64/Base64URL keys | Supports developer setup and signing workflows | Wrap secure random generator with format/entropy controls | Native Web Crypto | Low | Yes | No |
| JWT inspector | Explain claims and expiry safely | Faster API/debugging review | Parse header/claims and verify optional supplied public keys/HMAC keys locally | Existing JWT decoder; Web Crypto; JOSE library optional | Medium | Yes | No |

### 6.1 Classification by category

**A — Already implemented:** PDF merge/split/rotate/reorder/compress, core image transforms, text/core developer/data tools, design palette/gradient/CSS tools, QR/barcode and core security/password/media productivity capabilities.

**B — Partially implemented:** photo/PDF studio workflows, EXIF removal, PDF text/viewing, CSV/JSON studios, general Base64, dedicated developer variants, text extraction, file/ZIP capabilities, social business variants and media/privacy inspectors.

**C — Missing and suitable:** listed in the missing feature table.

**D — Not practical or unsuitable for browser-only processing:** server-side live FX feeds, cloud AI recognition, large TeX runtime compilation in all mobile browsers, CA-backed PDF digital signatures, DRM content handling and video codec operations requiring unavailable browser encoders. Live currency and AI features can only be added with explicit external services and are excluded unless the request changes this privacy-first scope.

## 7. Duplicate or overlapping tools

### Confirmed overlaps

- **Word Counter / Character Counter:** both calculate text metrics but target different primary outputs.
- **Image to Base64 / Base64 to Image:** complementary encoding pair, not redundant.
- **Remove Duplicate Lines / Text Sorter / Whitespace Cleaner / Find & Replace:** overlap in text cleanup but serve distinct workflows.
- **PDF Splitter / Extract PDF Pages / Page Reorder:** share page-selection logic and could share page range utilities.
- **Case Converter / Text / Code Diff / Whitespace Cleaner:** overlapping text transformation but no critical duplication.
- **Hash Generator / File Checksum Calculator:** hashing text versus file bytes; justify separate UIs.
- **Text Encoding / URL Encoder / Base64 to/from Image:** transformation family; dedicated tools can be discoverable and convenient.
- **Currency Calculator / no live feed:** not overlapping a live FX tool.
- **GST / Profit Margin / Profit & Loss:** adjacent financial calculations with distinct inputs.
- **PDF Signer / PDF Protection & Unlocking:** both manipulate PDFs but different cryptographic/document concerns.
- **CSV Viewer / CSV to JSON / CSV Column Extractor / CSV Merger:** share parsing/export services, which is healthy reuse rather than duplicate implementation.

### Consolidation recommendation

Do not remove existing tools. Introduce shared engines and optional “studio” tools first. A future CSV Studio or Photo Editor should reuse existing services rather than replacing individual tools.

## 8. Technical limitations

- Browser memory is finite; 50–100 MB file validation caps do not cover decompression or canvas memory expansion.
- PDF.js text and image rendering depends on browser and worker support.
- PDF protection implementation is limited to library-supported encryption; encrypted PDFs and unknown passwords may not unlock.
- PDF signatures are explicitly visual electronic signatures, not CA/PKI digital signatures.
- PDF structural compression cannot guarantee dramatic shrinkage for already optimized PDFs.
- SheetJS caps rows/sheets and large workbooks can still consume substantial memory.
- Canvas output is capped to protect devices, not guaranteed to support every requested pixel size.
- Background removal is model-assisted and first use downloads/initializes model assets.
- Browser media codec support varies, native MP3 encoding is unavailable, and real-time re-encoding is not lossless stream copying.
- Web Share/Clipboard/QR camera APIs require secure contexts and OS/browser support.
- Currency rates are manual because no live API is used.
- JWT/HMAC verification is not a complete PKI/key-management suite.
- No service worker or explicit offline asset cache is configured in the audited files. “Offline once loaded” means the current tab can continue after a network outage, not guaranteed first-load or full-PWA support.
- Google Fonts are externally loaded, and first-use model/worker/assets need network fetches before they are offline-cached.

## 9. Performance issues

1. **Heavy initial registry and main bundle:** all tool definitions are statically imported as lazy components, but the central registry/main chunk is 484.70 kB and the main JS chunk is 684.65 kB in the generated build.
2. **Large optional assets:** PDF worker 1.27 MB and ONNX/ORT/WebAssembly assets are major first-use downloads. The ORT WASM is 23.91 MB.
3. **Large split chunks:** XLSX, PDF manipulation, SQL formatter, Markdown, PDF.js and barcode/QR chunks are sizable and could benefit from further granular lazy loading.
4. **PDF thumbnails and page canvases:** many pages can stress memory and CPU. Existing page caps should be exposed consistently and tested.
5. **Image batch and high-resolution operations:** high-resolution canvas operations are CPU/memory heavy and should run incrementally or in workers.
6. **Video re-encoding:** real-time encoding dominates CPU and output size is not guaranteed to be smaller.
7. **Test environment:** Vitest creates 28 jsdom environments; using a shared VM thread configuration could reduce test setup time.
8. **Dependency install:** package manifest and lockfile mismatch prevents clean `npm ci`; this must be resolved before reliable CI/deployment.

## 10. Security concerns

### Positive controls

- Magic-byte validation and filename sanitization
- Formula-injection protection in CSV exports
- DOMPurify for Markdown
- Plain React text nodes instead of unsafe HTML
- ReDoS worker isolation and timeout limits
- Camera stays opt-in and tracks are stopped
- QR payload links are not auto-opened
- Blob URL lifecycle cleanup
- Web Workers terminate on cancellation/unmount
- Native Web Crypto CSPRNG and digest APIs
- No mandatory uploads or backend

### Residual concerns

- **Dependency advisory:** npm install reports two high-severity findings for the IMG.LY background-removal/Zod chain. This is tracked by the repository guardrail but remains unresolved upstream.
- **Clean install mismatch:** `npm ci` fails because the lockfile lacks optional packages required by the current manifest resolution.
- **Missing CSP:** `_headers` is intentionally without a Content Security Policy; adding one must be based on verified production worker/font/model origins.
- **External fonts:** Google Fonts is a third-party network request, although file content is not uploaded.
- **Model download:** background removal fetches model assets, and privacy copy should distinguish asset downloads from user-image uploads.
- **Business document persistence:** invoice sender defaults and daily planner opt-in persistence are intentional, but privacy copy must remain precise.
- **JWT:** decoder does not verify signatures; security UX clearly discloses this.
- **PDF encryption:** password protection is not a replacement for document DRM or PKI.
- **Large or malicious archives:** Excel/ZIP/image/PDF decompression can consume resources despite caps.
- **Camera permission:** self-only Permissions-Policy is present, but a restrictive CSP could later need camera/worker exceptions.

## 11. Implementation test results

### Validation executed

| Gate | Result |
|---|---|
| `npm ci` | Failed before dependency installation due to lockfile/manifest mismatch |
| `npm install` | Temporary dependency restore completed; node_modules was installed and two high-severity npm advisories reported |
| `npm run test` | 270 passed, 1 failed (27/28 test files passed) |
| `npm run lint` | Passed with 1 existing ESLint warning in `scripts/check-audit-policy.ts:97` |
| `npm run build` | Passed; Vite emitted chunk-size warnings for large optional/heavy assets |

The failing test is `src/tests/app.test.tsx`: “displays live search suggestions and navigates to an active Phase 3 PDF tool.” It searches and selects a PDF Merger suggestion but does not find the `PDF Merger` heading within the test timeout. This is a navigation/render timing or routing assertion; it was not changed during the audit.

### Lockfile and worktree

- The original `package-lock.json` was restored after temporary `npm install`.
- No application source or lockfile change remains from this audit.

## 12. Recommended implementation order

1. **Fix baseline engineering gates**
   - Synchronize `package.json` and `package-lock.json` so `npm ci` works.
   - Repair the failing live-search navigation test and verify routing/lazy loading.
   - Add service worker/PWA caching only after a network and asset audit.

2. **Close high-value PDF gaps**
   - PDF text extraction/search
   - delete/duplicate pages
   - images-to-PDF
   - PDF form fill/redaction/editor in staged phases

3. **Close high-value file/data gaps**
   - ZIP creator/extractor
   - universal file drop
   - file type detector
   - CSV Studio/CSV cleaner/analyzer
   - JSON Studio/tree viewer

4. **Improve image workflows**
   - EXIF remover
   - batch image processor
   - screenshot studio
   - unified photo editor with history/annotation

5. **Add low-risk developer/text tools**
   - Base64 text/file utility
   - HMAC
   - NanoID
   - YAML↔JSON
   - SQL minifier
   - text extraction/analyzer
   - HTML entity encoder/decoder

6. **Add social and business coverage**
   - social character/caption tools
   - social image makers
   - packing slip/simple bill
   - markup/break-even calculators

7. **Expand media and privacy**
   - file/media inspector
   - video frame extraction
   - GIF frame extraction
   - waveform/spectrogram
   - text redactor/passphrase/secret key/JWT inspector

8. **Resolve security and performance debt**
   - replace/remediate the IMG.LY/Zod advisory
   - derive a real CSP
   - add size-aware worker/chunk strategies
   - measure real browser performance and bundle budgets
   - add automated browser codec/hardware smoke checks

## 13. Next steps

- Adopt the lockfile repair and test repair as immediate quality gates.
- Prioritize ZIP/universal drop/CSV and PDF text workflows because they add practical capability with existing libraries.
- Extend shared engines rather than adding disconnected standalone tools.
- Preserve the 106 existing routes and implementations.
- Do not add live FX, cloud AI or paid APIs.
- Keep all new processing browser-local unless a later requirement explicitly accepts external processing and disclosure.
