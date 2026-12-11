# Toolora Open-Source Library and License Audit

**Audit date:** 2026-12-11
**Source audit:** [TOOLORA_FEATURE_GAP_AUDIT.md](./TOOLORA_FEATURE_GAP_AUDIT.md)
**Scope:** Research only. No dependencies were added or upgraded and no application functionality was changed.
**License sources:** GitHub repositories, repository license files and npm package metadata verified through GitHub/npm APIs. “Maintenance” is a point-in-time assessment using the latest repository push and release/package activity visible on 2026-12-11.

## 1. Executive recommendation

Toolora should favor its existing browser-local stack before introducing new packages:

- Keep `pdf-lib` and `pdfjs-dist` for PDF editing, search, extraction and image/PDF workflows.
- Keep `JSZip`, `xlsx`, `papaparse`, `gifenc`, `qrcode`, `jsqr`, `jsbarcode`, `exifr`, `marked`, `DOMPurify`, `js-yaml` and `sql-formatter`.
- Use **Tesseract.js** for OCR.
- Use **Fabric.js** or **Konva** for a unified photo/design editor; Fabric is preferred where SVG import/export and object serialization are central, but version `>=7.4.0` is required for a currently known 2026 SVG-gradient XSS advisory.
- Use **SVGO** for SVG optimization and browser-native Canvas/`createImageBitmap` for raster conversion.
- Use **Mammoth.js** for DOCX→HTML and **docx** for DOCX generation. Do not promise faithful DOCX editing or DOCX↔PDF parity.
- Use **PptxGenJS** for PPTX generation only. Browser-only editing/conversion of existing PPTX remains high risk and should be classified D until a mature permissively licensed stack is identified.
- Use **Apache ECharts** for charts, but pin `>=6.1.0` because older 6.x releases have a known 2026 Lines-tooltip XSS issue.
- Use **sql.js** for SQLite, but verify its source/license text and add WASM integrity and memory caps before adoption.
- Use **CodeMirror 6** for a modular code editor rather than Monaco unless VS Code parity is a top priority.
- Use **React Flow** for editable diagrams and **Mermaid** for text-to-diagram generation, both MIT. Mermaid must be pinned at a patched release and diagram input must remain untrusted-safe.
- Use **ZXing** only to complement or expand QR/barcode decoding; keep the existing QR/barcode packages where they already provide the UI and format coverage.
- Use `@huggingface/transformers` only for carefully selected permissive models. The npm package is Apache-2.0, but model licenses and weights are independently licensed and must be allowlisted.
- Keep existing Web APIs and workers for media unless full codec conversion is approved. A permissive broad FFmpeg browser stack is not currently a safe recommendation.

## 2. Existing dependencies to retain or review

| Package | Repository | Exact license | Package size | Reuse decision | Review |
|---|---|---|---:|---|---|
| `pdf-lib` | https://github.com/Hopding/pdf-lib | MIT | 19.46 MB unpacked | Retain | Strong PDF mutation/export base |
| `pdfjs-dist` | https://github.com/mozilla/pdf.js | Apache-2.0 | 37.62 MB unpacked | Retain | Apache-2.0; worker/WASM assets; use existing local worker |
| `JSZip` | https://github.com/Stuk/jszip | MIT OR GPL-3.0-or-later | 0.69 MB unpacked | Retain | Dual licensed; npm use can remain MIT; archive path/ZIP-bomb protections needed |
| Official `xlsx` 0.20.3 | https://github.com/SheetJS/sheetjs | Apache-2.0 | 7.50 MB unpacked for 0.18.5; official 0.20.3 package differs | Retain and revalidate | Project already deliberately uses the official 0.20.3 tarball; maintain exact hash and advisory guardrail |
| `papaparse` | https://github.com/mholt/PapaParse | MIT | 0.27 MB unpacked | Retain | Excellent CSV parser |
| `exifr` | https://github.com/MikeKovarik/exifr | MIT | 1.29 MB unpacked | Retain | For EXIF inspection |
| `gifenc` | https://github.com/mattdesl/gifenc | MIT | 0.17 MB unpacked | Retain | Existing GIF encoder |
| `qrcode` | https://github.com/soldair/node-qrcode | MIT | 0.14 MB unpacked | Retain | QR image/SVG output |
| `jsQR` | https://github.com/cozmo/jsQR | Apache-2.0 | 0.28 MB unpacked | Retain | Existing image/camera decoder |
| `jsbarcode` | https://github.com/lindell/JsBarcode | MIT | 0.62 MB unpacked | Retain | Existing barcode rendering |
| `marked` | https://github.com/markedjs/marked | MIT | 0.67 MB unpacked | Retain | Pair with existing DOMPurify |
| `DOMPurify` | https://github.com/cure53/DOMPurify | MPL-2.0 OR Apache-2.0 | 1.64 MB unpacked | Retain | Other license than audit defaults, but dual/permissive |
| `js-yaml` | https://github.com/nodeca/js-yaml | MIT | 1.67 MB unpacked | Retain | Safe Schema/restricted tags |
| `sql-formatter` | https://github.com/sql-formatter-org/sql-formatter | MIT | 3.13 MB unpacked | Retain | Add minifier/lexer safeguards |
| `diff` | https://github.com/kpdecker/jsdiff | BSD-3-Clause | 0.62 MB unpacked | Retain | Existing worker-based diff |
| `prettier` | https://github.com/prettier/prettier | MIT | 11.49 MB unpacked | Retain | Large lazy-loading plugin graph |
| `terser` | https://github.com/terser/terser | BSD-2-Clause | 2.35 MB unpacked | Retain | Existing lazy formatter/minifier |
| `@imgly/background-removal` | https://github.com/imgly/background-removal-js | AGPL-3.0 | 1.11 MB package | Hold/conditional | Also has Zod 3 advisory chain; model runtime and weights require separate verification |

### Existing-license warning

`@imgly/background-removal` is not MIT/Apache/BSD. The repository’s `LICENSE.md` is AGPL-3.0. That can require source-distribution obligations for a network-accessible modified product. Keep it only with legal approval or replace it with a permissively licensed package plus explicitly licensed model weights.

## 3. PDF processing and OCR

### Recommended: existing PDF stack plus Tesseract.js

**Tesseract.js**

- Repository: https://github.com/naptha/tesseract.js
- License: Apache-2.0
- Maintenance: active; pushed 2026-05-17 and not archived
- npm: `tesseract.js`; package metadata 7.0.0, 1.41 MB unpacked
- React/TypeScript: framework-neutral; React integration is straightforward; JavaScript package with usable typings
- Browser: modern Chromium, Firefox and Safari
- Worker/WASM: dedicated worker and WebAssembly/JS engine; language models downloaded on demand
- Model: selected OCR traineddata; use pinned, centrally hosted language assets and verify each asset license
- Known advisory: only old third-party-proxy advisory for `<1.0.19`; current 7.x is not affected
- Dependency risk: medium: model CDN, cross-origin asset headers and worker/WASM caching
- Commercial use: permitted under Apache-2.0, subject to model-weight license
- Integration: medium
- Recommendation: OCR scanned PDF pages after PDF.js rasterization; never send image/text to a server

**pdf-lib**

- Repository: https://github.com/Hopding/pdf-lib
- License: MIT
- Maintenance: active historical maintenance; npm latest 1.17.1
- React/TypeScript: browser and framework-neutral; TypeScript definitions included
- npm/package size: 19.46 MB unpacked
- Worker: can run in worker; no mandatory model/WASM
- Known issues: encrypted PDF support is limited; visual signatures are not PKI signatures
- Commercial use: permitted
- Integration: low/medium

**pdfjs-dist**

- Repository: https://github.com/mozilla/pdf.js
- License: Apache-2.0
- Maintenance: very active
- npm/package size: 37.62 MB unpacked
- React/TypeScript: framework-neutral, declarations available
- Worker/WASM: bundled worker required; `isEvalSupported: false`
- Known issues: text extraction quality depends on PDF encoding and scanned images
- Commercial use: permitted

### Alternatives evaluated

- **Tesseract core/legacy**: Apache-2.0-compatible ecosystem, but lower-level integration has heavier build and worker complexity. Tesseract.js is preferred.
- **PDF.js AnnotationLayer/Form support**: already inside PDF.js, Apache-2.0. Useful for form field inspection but not enough by itself for a polished form filler.
- **jsPDF**: MIT but predominantly PDF generation rather than editing existing documents. Existing `pdf-lib` is preferable.
- **PSPDFKit**: proprietary licensing; excluded.

## 4. Image editing and image processing

### Recommended: Fabric.js

- Repository: https://github.com/fabricjs/fabric.js
- License: MIT
- Maintenance: very active; pushed 2026-12-08
- npm: `fabric`, 7.4.0, 22.22 MB unpacked
- React/TypeScript: framework-neutral; package is TypeScript and has React integration patterns
- Browser: modern canvas-enabled browsers
- Worker/WASM: optional; large canvas operations should remain worker where possible
- Model: none
- Known issue: GHSA-w22m-hvvm-xmwx/CVE-2026-44311 was fixed in 7.4.0; do not use older versions
- Dependency risk: low/moderate; SVG/XSS safety depends on strict sanitization and never inserting exported SVG through `innerHTML`
- Commercial use: permitted
- Integration: high for a full editor, medium for object layers/text/shapes

### Alternative: Konva

- Repository: https://github.com/konvajs/konva
- License: MIT
- Maintenance: very active; pushed 2026-12-09
- npm: `konva`, 10.14.0, 1.96 MB unpacked
- React: official React bindings and examples
- TypeScript: first-class
- Browser/worker/model: Canvas, optional workers, no model
- Known issues: no known npm advisory identified during research
- Dependency risk: low
- Commercial use: permitted
- Integration: medium
- Recommendation: use Konva if a React scene graph and event system are more important than Fabric’s SVG import/export.

### Supporting libraries

**Cropper.js**

- Repository: https://github.com/fengyuanchen/cropperjs
- License: MIT
- Maintenance: active
- npm: `cropperjs`, 2.3.1, 0.56 MB unpacked
- React/TypeScript: framework-neutral; wrapper libraries exist
- Browser: modern browsers and Canvas
- Model/worker: none
- Known issues: no npm advisory identified in public advisory API
- Commercial use/integration: permitted; low difficulty

**SVGO**

- Repository: https://github.com/svg/svgo
- License: MIT
- Maintenance: active
- npm: `svgo`, 4.1.0, 1.49 MB unpacked
- React/TypeScript: package support; Node and browser builds
- Worker: Web Worker recommended for large files
- Model: none
- Known issues: only apply to validated/sanitized SVG; do not treat optimization as XSS sanitization
- Commercial use/integration: permitted; medium difficulty

**EXIF removal**

- Existing `exifr` MIT should remain read-only metadata inspection.
- Add a dedicated `piexifjs` candidate: https://github.com/hMatoba/piexifjs, MIT, 0.085 MB unpacked. It is best for JPEG; it is not a safe universal metadata-removal library for PNG/WebP/GIF. Prefer pixel re-encoding for PNG/WebP and format-specific parser removal for JPEG.
- Browser compatibility: modern; no worker/model.
- Commercial use: permitted.
- Integration: medium.

**Screenshot capture**

- `html2canvas` https://github.com/niklasvh/html2canvas, MIT, 3.38 MB unpacked.
- Active historical maintenance; last push 2024-07-18.
- Browser/worker: DOM-to-canvas; no Web Worker/native model.
- Known risk: incomplete CSS support and tainted-canvas behavior for cross-origin images.
- Commercial use: permitted.
- Integration: medium.
- Alternative for pasted/uploaded screenshots is browser-native Clipboard/Canvas, requiring no package.

## 5. Audio and video processing

### Existing approach remains recommended

Continue with Web Audio, Canvas, `MediaRecorder`, existing GIF worker and existing codec capability detection. This avoids unclear codecs and broad WASM licensing.

### Frame/GIF extraction

**gifuct-js**

- Repository: https://github.com/matt-way/gifuct-js
- License: MIT
- Maintenance: npm 2.1.2, repository currently maintained intermittently
- npm/package size: 3.78 MB unpacked
- React/TypeScript: framework-neutral; TypeScript declarations should be verified
- Browser: Canvas and Web Worker
- Model: none
- Known issues: no npm advisory identified; decompression memory limits are necessary
- Commercial use: permitted
- Integration: medium

### Video/media metadata and containers

**Mediabunny**

- Repository: https://github.com/Vanilagy/mediabunny
- License: MPL-2.0
- Maintenance: active
- npm: `mediabunny`, 1.66.7, 12.02 MB unpacked
- React/TypeScript: TypeScript-first; framework-neutral
- Browser: modern browsers
- Worker/WASM: supports worker-oriented processing; no model
- Known issues: no candidate-specific public npm advisory identified during research
- Commercial use: permitted under MPL-2.0, but source modifications must follow MPL-2.0 source availability rules
- Dependency risk: medium
- Integration: medium/high
- Status: **evaluate separately**, not preferred over existing APIs until a legal review accepts MPL-2.0

### Not recommended: FFmpeg.wasm

- Repository: https://github.com/ffmpegwasm/ffmpeg.wasm
- Package license: `@ffmpeg/ffmpeg` MIT, 71.99 KB unpacked
- Core license caveat: the wrapper is MIT, but core builds bundle FFmpeg and codec libraries; resulting artifacts may be LGPL-2.1/GPL-2.0 or codec-dependent
- Maintenance: active; pushed 2026-09-29
- Browser: worker and WebAssembly, large multi-megabyte core assets
- Model: none
- Commercial use: **not approved without exact core build license audit**
- Dependency risk: high due codec and copyleft stack
- Integration: high
- Status: **excluded from default dependency plan**

## 6. DOCX, XLSX, PPTX and document conversion

### Existing XLSX

The existing official SheetJS/SheetJS Community Edition package is Apache-2.0 and already provides XLSX parsing/conversion. Revalidate the exact 0.20.3 artifact license and hash in Step 3. The public GitHub repository has not pushed since 2024-04-18, but the official tarball distribution may provide the maintained release used by the project. Commercial-use restrictions: Apache-2.0 permits use.

### DOCX→HTML

**Mammoth.js**

- Repository: https://github.com/mwilliamson/mammoth.js
- License: BSD-2-Clause
- Maintenance: very active; pushed 2026-12-05
- npm: `mammoth`, 1.13.1, 1.67 MB unpacked
- React/TypeScript: framework-neutral; declarations available
- Browser: browser bundles available
- Worker: optional; move large document parsing to a worker
- Model: none
- Known issues: no package advisory identified
- Commercial use: permitted
- Integration: medium
- Restriction: DOCX layout fidelity is limited and not an editing round-trip.

### DOCX generation

**docx**

- Repository: https://github.com/dolanmiu/docx
- License: MIT
- Maintenance: active; pushed 2026-12-05
- npm: `docx`, 9.16.2, 20.64 MB unpacked
- React/TypeScript: TypeScript-first and browser compatible
- Worker: optional
- Model: none
- Known issues: no package advisory identified
- Commercial use: permitted
- Integration: medium

### PPTX generation

**PptxGenJS**

- Repository: https://github.com/gitbrent/PptxGenJS
- License: MIT
- Maintenance: active; pushed 2025-11-28
- npm: `pptxgenjs`, 4.0.1, 2.61 MB unpacked
- React/TypeScript: TypeScript, browser and Node support
- Worker: optional
- Model: none
- Known issues: no package advisory identified
- Commercial use: permitted
- Integration: medium
- Scope: create PPTX presentations. It does not provide a reliable PPTX editor or PPTX→PDF renderer.

### Document conversion classification

- DOCX→HTML: recommended.
- DOCX generation: recommended.
- DOCX→PDF: use existing `pdf-lib` after Mammoth HTML rendering; fidelity limitations must be disclosed.
- PPTX generation: recommended for templates.
- PPTX editing/import/conversion: **D — not practical browser-only with a clearly licensed mature library**. LibreOffice is browser-hostile and server/process-heavy; proprietary SDKs are excluded.

## 7. CSV, JSON and SQLite analysis

### Existing CSV and JSON

Retain `papaparse` and the existing CSV services. Add no CSV dependency unless charts or SQL features require it.

### Charts

**Apache ECharts**

- Repository: https://github.com/apache/echarts
- License: Apache-2.0
- Maintenance: very active
- npm: `echarts`, 6.1.0, 60.30 MB unpacked
- React/TypeScript: framework-neutral, React wrappers can be used but wrapper packages need separate license checks
- Browser: Canvas/SVG
- Worker: optional for large datasets
- Model: none
- Known issue: GHSA-fgmj-fm8m-jvvx/CVE-2026-45249 affects `<6.1.0`; pin 6.1.0+
- Commercial use: permitted
- Integration: medium

**Chart.js**

- Repository: https://github.com/chartjs/Chart.js
- License: MIT
- Maintenance: active
- npm: `chart.js`, 4.6.3, 6.60 MB unpacked
- React/TypeScript: framework-neutral; React wrapper separate
- Worker: optional
- Model: none
- Commercial use: permitted
- Integration: low/medium
- Recommendation: ECharts only if advanced export, datasets and interactions justify its larger bundle; Chart.js is the lower-risk alternative.

### SQLite

**sql.js**

- Repository: https://github.com/sql-js/sql.js
- License: MIT for the wrapper; underlying SQLite is public-domain; repository npm metadata currently does not assert an SPDX ID
- Maintenance: active
- npm: `sql.js`, 1.17.0, 31.67 MB unpacked
- React/TypeScript: TypeScript definitions/package support; framework-neutral
- Browser: WebAssembly; worker strongly recommended
- Worker/WASM: mandatory WASM for database operations
- Model: none
- Known issues: no public npm advisory identified
- Commercial use: permitted; verify SQLite public-domain status and bundled codec assets
- Dependency risk: medium due database size and WASM loading
- Integration: medium/high
- Recommendation: worker-loaded SQLite with strict file size caps, read-only default and export controls.

**Alasql** is a lower-priority alternative: MIT, browser SQL support, but larger and less SQLite-compatible. Not recommended as the primary SQLite engine.

### JSON

Use the existing native parser and a browser JSON tree component. **jsoneditor** (Apache-2.0) is a viable MIT/Apache alternative but should be used only after license and bundle verification. **@jsonforms/react** is MIT, but it is a form-schema library rather than a JSON analysis engine.

## 8. Code editors and developer utilities

### Recommended: CodeMirror 6

- Repository: https://github.com/codemirror/dev
- License: npm package is MIT
- Maintenance: repository pushed 2026-04-15 but is not marked archived
- npm: `codemirror` 6.0.2, 21.26 KB unpacked; core `@codemirror/view` 1.29 MB; language modules each small
- React/TypeScript: framework-neutral and first-class TypeScript
- Browser: all major modern browsers
- Worker: optional for large lint/diff work
- Model: none
- Known issues: no package advisory identified
- Commercial use: permitted
- Integration: medium
- Recommendation: modular and smaller than Monaco for JSON/SQL/HTML/CSS/Markdown editor upgrades.

### Alternative: Monaco Editor

- Repository: https://github.com/microsoft/monaco-editor
- License: MIT
- Maintenance: very active
- npm: `monaco-editor`, 0.58.0, 80.07 MB unpacked
- React/TypeScript: framework-neutral and TypeScript-first
- Browser: modern browsers
- Worker: expected for language services
- Model: none
- Known issues: no npm advisory identified
- Commercial use: permitted
- Integration: medium/high
- Recommendation: choose only if VS Code-like IntelliSense and language services justify the bundle.

### Developer utility additions

- **NanoID**: https://github.com/ai/nanoid, MIT, 14.75 KB unpacked, active, framework-neutral, no worker/model, low integration, use existing secure random instead if no dependency is needed.
- **jsrsasign**: https://github.com/kjur/jsrsasign, MIT, 0.89 MB unpacked. Useful for JWT/JWS/PKI workflows, but cryptographic implementation risk is high. Prefer Web Crypto for common HMAC/signature operations and do not add jsrsasign unless complex certificate parsing is required.
- SQL minifier: retain `sql-formatter` rather than add a second parser; lexical safeguards can implement no-cost minification.

## 9. Diagrams and flowcharts

### Recommended: React Flow

- Repository: https://github.com/xyflow/xyflow
- License: MIT
- Maintenance: very active
- npm: `@xyflow/react`, 13.1.0, 1.34 MB unpacked
- React/TypeScript: official React and TypeScript support
- Browser: modern browsers
- Worker: optional; export/rasterize can use existing Canvas
- Model: none
- Known issues: no package advisory identified
- Commercial use: permitted
- Integration: medium

### Alternative text-to-diagram: Mermaid

- Repository: https://github.com/mermaid-js/mermaid
- License: MIT
- Maintenance: very active
- npm: `mermaid`, 12.4.1, 130.87 MB unpacked
- React/TypeScript: framework-neutral package with TypeScript declarations
- Browser: SVG/DOM; output must be sanitized
- Worker: optional and strongly preferred for rendering large diagrams
- Model: none
- Known issues:
  - Use `>=11.16.1` to exclude a radar ticks DoS.
  - Public advisories also cover prototype-pollution configuration surfaces; never merge untrusted config directly.
- Commercial use: permitted
- Integration: medium/high due bundle size and DOM/SVG XSS surface

Use React Flow for editing and Mermaid only for text-based generation/export. Do not render untrusted Mermaid output through `innerHTML`; sanitize and sandbox SVG export.

## 10. Social media graphics and templates

Use existing Canvas APIs plus **Fabric.js** or **Konva**:

- Fabric.js is recommended for template objects, SVG import/export and text/shape layering.
- Konva is recommended for a React-first scene graph.
- No additional model, worker or WASM is required for template rendering.
- `html2canvas` is not recommended for screenshot/photo compositing due CSS limitations and tainted Canvas risks.
- PWA screenshot capture can use Clipboard/Screen Capture APIs; no third-party library is required.
- Package size and licensing are covered above.

No proprietary template assets or stock photos should be bundled. Icons/fonts/templates must have explicit licenses and redistribution rights.

## 11. QR codes and barcode processing

The existing stack remains the primary recommendation:

- `qrcode` MIT for generation
- `jsQR` Apache-2.0 for decoding
- `jsbarcode` MIT for barcode generation

### Additional decoder

**ZXing JS**

- Repository: https://github.com/zxing-js/library
- License: Apache-2.0
- Maintenance: active
- npm: `@zxing/library`, 0.23.0, 11.86 MB unpacked
- React/TypeScript: framework-neutral; TypeScript support
- Browser: modern browser + Web Worker/camera APIs
- Worker: worker strategies available
- Model: none
- Known issues: no public npm advisory identified
- Commercial use: permitted
- Integration: medium
- Recommendation: add for broader 1D/2D decoding only if existing formats are insufficient.

## 12. Browser-based AI and machine-learning

### Existing and recommended runtime

**@huggingface/transformers**

- Repository: https://github.com/huggingface/transformers.js
- License: Apache-2.0 for the package
- Maintenance: very active
- npm: `@huggingface/transformers`, 4.3.2, 9.99 MB unpacked
- React/TypeScript: framework-neutral; TypeScript support
- Browser: modern WebAssembly/WebGPU/Web Worker environments
- Worker/WASM: Workers, ONNX Runtime Web, WASM and WebGPU backends
- Model: required; weights downloaded on first use and cached
- Model licenses: independent; models may be Apache-2.0, MIT, OpenRAIL or noncommercial
- Known issues: no package advisory identified during public advisory review
- Dependency risk: high due ONNX binaries, model repositories and browser backend differences
- Commercial use: package permitted; model permit must be verified before release
- Integration: high

### Suitable model classes

- OCR: prefer Tesseract.js first.
- Background removal: existing @imgly package can remain only under an AGPL-3.0/commercial-license decision; alternatives require explicit model and code licenses.
- Text summarization/translation/classification: Transformers.js only with a documented model allowlist.
- Image classification: Transformers.js with package and model license checks.
- Speech-to-text: Transformers.js with model license and 100 MB+ download review.

### Existing ONNX runtime

The project already depends indirectly on ONNX Runtime through `@imgly/background-removal`. Keep model/runtime assets separate and verify:

- runtime license
- model license
- model redistribution permission
- WASM/WebGPU binary size
- worker and cross-origin isolation requirements

### Avoid

- TensorFlow.js models or packages without a clear model license/weights file.
- Stable Diffusion or commercial image-generation weights.
- Cloud AI endpoints or paid APIs.
- Demo-only model cards that do not clearly permit redistribution in a static website.

## 13. ZIP and file inspector

- `JSZip` MIT/GPL dual npm license, 0.69 MB unpacked, should remain.
- ZIP extraction must enforce max entries, size, compression ratio and path traversal checks.
- Existing signature service should remain for file detection.
- Add no external file-identification library before verifying signature coverage and license.

## 14. Dependency integration order

### Phase 1 — zero or low dependency

1. Existing `pdf-lib`/PDF.js text extraction and page export.
2. Existing JSZip/direct ZIP creator/extractor.
3. Existing PapaParse/Csv services/Canvas charting.
4. Existing Web Audio/Canvas/MediaRecorder video and GIF extraction.
5. Existing Web Crypto/NanoID-by-native-random implementation.

### Phase 2 — low-risk open-source packages

6. Tesseract.js OCR.
7. CodeMirror 6.
8. Mammoth.js and `docx`.
9. PptxGenJS for generation-only PPTX.
10. Chart.js or Apache ECharts pinned to `>=6.1.0`.
11. `gifuct-js`.
12. Cropper.js, SVGO and piexifjs/JPEG or Canvas metadata removal.

### Phase 3 — medium-risk integrations

13. Fabric.js pinned `>=7.4.0` or Konva.
14. React Flow.
15. Mermaid pinned `>=11.16.1`.
16. sql.js inside a dedicated worker.
17. ZXing for broader barcode decoding.
18. `@huggingface/transformers` behind an approved-model allowlist.

### Phase 4 — conditional or deferred

19. Mediabunny only after MPL-2.0 review.
20. FFmpeg.wasm only after codec/core license audit and legal approval.
21. PPTX import/edit/conversion or full LibreOffice-style conversion; currently impractical browser-only.
22. Any commercial/AGPL library or model without explicit redistribution approval.

## 15. Security and dependency gates

Before Step 3:

1. Synchronize the npm lockfile and establish `npm ci`.
2. Enable lockfile-integrity checks and exact pins for security-sensitive packages.
3. Run `npm audit` and a separate SPDX/license inventory after approved dependencies are selected.
4. Record transitive dependencies and model licenses in `THIRD_PARTY_NOTICES`.
5. Reject packages with SPDX `NOASSERTION`, custom “other” licenses or unclear model terms.
6. Pin Fabric `>=7.4.0`, ECharts `>=6.1.0`, Mermaid `>=11.16.1`, and Tesseract `>=1.0.19` where the respective advisory history matters.
7. Review AGPL-3.0 and MPL-2.0 packages with legal/commercial-use approval rather than assuming permissive status.
8. Add Worker/WASM asset and model allowlists to CSP after real-browser testing.
9. Put decompression, file size, entry count, frame count and canvas dimension limits around every file/media package.
10. Never render Fabric/Mermaid/generated SVG or HTML through `innerHTML` without the project’s sanitization strategy.

## 16. Final approval checkpoint

This step provides the license and package research only. No dependency has been installed or application source modified.

Do not begin Step 3 until the recommended library set is approved and the license-sensitive items are resolved:

- `@imgly/background-removal` AGPL-3.0 and Zod 3 advisory
- FFmpeg core/build copyleft and codec licensing
- Mediabunny MPL-2.0
- Model licenses for Tesseract and Transformers.js
- PPTX conversion scope
