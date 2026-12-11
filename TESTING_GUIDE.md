# Toolora Testing Guide

## Test Commands

| Command | Purpose |
| :--- | :--- |
| `npm run test` | Run all Vitest unit and React Testing Library component tests once |
| `npm run test:watch` | Run Vitest in interactive watch mode |
| `npm run typecheck` | Run TypeScript compiler in strict mode (`tsc --noEmit`) |
| `npm run eslint` | Run ESLint across all `.ts`, `.tsx`, and `.js` source files via `@babel/eslint-parser` |
| `npm run lint` | Run both TypeScript strict check (`tsc --noEmit`) and full source ESLint together |
| `npm run build` | Verify the production Vite bundle compiles cleanly |

## Current Automated Coverage (Phases 1–9 — 26 Test Files, 261 Tests)

- **`src/tests/registry.test.ts`**: Validates all 12 categories, 109 unique tools, per-category counts, status counts (**109 available = 100%, 0 coming-soon**), duplicate SHA resolution (`#33 Hash Generator` preserved, `#95 File Type & Signature Inspector` distinct, legacy `sha-hash-generator` absent from registry), search relevance, strictly available popular tools, and related tools.
- **Media Studio tests:** `src/tests/mediaServices.test.ts` covers local request limits and existing media regressions; `src/tests/mediaStudioToolsUi.test.tsx` verifies mode/operation selection and capability disclosures. Browser/device codec output and cancellation cleanup are additionally covered by the real-browser checklist in `DEPLOYMENT_GUIDE.md`.
- **`src/tests/storage.test.ts`**: Validates theme preference persistence and recently viewed tools `localStorage` behavior.
- **`src/tests/app.test.tsx`**: Validates homepage rendering, live search dropdown navigation into active Phase 3 PDF tools, direct Phase 4–9 tool routing (including `/tools/password-generator`, `/tools/audio-converter`, `/tools/file-signature-inspector`), canonical redirect from legacy `/tools/sha-hash-generator` → `/tools/hash-generator`, direct category routing, dark mode toggling, and 404 fallback.
- **`src/tests/fileService.test.ts`**: Validates file size formatting, filename sanitization (path traversal, reserved chars, control chars, length limits), binary magic-byte detection, `ObjectUrlManager` cleanup, sanitized downloads, and JSZip archive generation.
- **`src/tests/fileValidation.test.ts`**: Validates valid file acceptance, spoofed extension/MIME rejection via magic bytes, empty files, unsupported extensions, size caps, max file count, and duplicate skipping.
- **`src/tests/workerClient.test.ts`**: Validates Web Worker communication (`registerWorkerHandler` + `WorkerTaskRunner`), genuine progress callbacks, worker exceptions, native crash error events, cancellation via `AbortSignal`, and worker termination.
- **`src/tests/toolEngine.test.tsx`**: Validates end-to-end `ToolWorkspace`, `FileUploader`, `ProcessingStatusBar`, `OutputPanel`, and `useProcessingLifecycle` interactions, plus executable status assertions confirming all Phase 3–9 tools (including Media & Security) are live.
- **`src/tests/pdfServices.test.ts`** & **`src/tests/pdfToolsUi.test.tsx`**: Validate all 12 Phase 3 PDF services and interactive UI workflows.
- **`src/tests/imageServices.test.ts`** & **`src/tests/imageToolsUi.test.tsx`**: Validate all 12 Phase 4 image services and interactive UI workflows.
- **`src/tests/developerServices.test.ts`** & **`src/tests/developerToolsUi.test.tsx`**: Validate all 15 Phase 5 developer services and interactive UI workflows.
- **`src/tests/dataServices.test.ts`** & **`src/tests/dataToolsUi.test.tsx`**: Validate all 8 Phase 6 data & spreadsheet services (including patched `xlsx@0.20.3`) and interactive UI workflows.
- **`src/tests/businessServices.test.ts`**: Validates integer minor-unit decimal math, commercial document totals (flat/CGST+SGST/IGST & discounts), in-memory Quotation→Invoice transfer (zero `localStorage`), opt-in-only Invoice template save/load/clear, Payslip/Expense/P&L calculations, and real multi-page `pdf-lib` vector PDF generation across all 8 Business tools.
- **`src/tests/calculatorServices.test.ts`**: Validates all 10 Phase 7 calculators (#56–#65).
- **`src/tests/textServices.test.ts`**: Validates all 10 Phase 7 text engines (#66–#75) including Unicode graphemes, ReDoS guard, and 50,000+ character large-text performance.
- **`src/tests/phase7ToolsUi.test.tsx`**: Smoke-renders all 28 Phase 7 tool components and verifies interactive flows.
- **`src/tests/designServices.test.ts`**: Validates HEX/RGB/HSL/HSV/CMYK color math, exact WCAG 2.1 relative luminance & contrast ratios (including 21:1 black/white and AA/AAA thresholds), nearest-accessible-color solver, all 6 palette harmony rules, multi-stop CSS gradient generation, layered outer/inset `box-shadow`, and 4-corner/elliptical `border-radius` CSS output.
- **`src/tests/qrBarcodeServices.test.ts`**: Validates ZXing-escaped Wi-Fi QR strings, vCard 3.0 payload formatting, Email/Phone/SMS URI builders, unsafe QR scheme classification (`javascript:`, `data:`, `vbscript:`), genuine `QRCode.create` → RGBA → `jsQR` decode round-trip verification, and GS1 Mod-10 check-digit math & invalid-input rejection for `CODE128`, `EAN13`, `EAN8`, `UPC`, `CODE39`, and `ITF14`.
- **`src/tests/productivityServices.test.ts`**: Validates SI/NIST/IEC unit conversions across all 8 categories (including exact temperature scales and decimal vs binary data storage), manual-rate currency calculation, stopwatch/countdown formatting, DST-immune Date Calculator math (month-end clamping & holiday-excluded business days), 6-row Calendar matrix & ISO week numbers, IANA World Clock `Intl.DateTimeFormat` offsets, and Daily Planner JSON import sanitization blocking prototype pollution (`__proto__`, `constructor`, `prototype`).
- **`src/tests/phase8ToolsUi.test.tsx`**: Smoke-renders all 21 Phase 8 tool components and verifies key interactive workflows including QR Code Scanner camera lifecycle under mocked JSDOM `getUserMedia`. *Note: live hardware camera scanning requires manual browser verification over HTTPS or `localhost`.*
- **`src/tests/mediaServices.test.ts`**: Validates pure binary 16-bit PCM & 32-bit IEEE float RIFF/WAVE encoding and header round-tripping, audio channel slicing, mono/stereo channel mixing & resampling, waveform peak normalization, trim range boundary validation, video even-dimension scaling, honest compression size deltas (including larger-output detection), genuine binary `GIF89a` encoding via `gifenc` with logical screen dimensions and duration/frame safety caps, plus mocked JSDOM `AudioContext.close()` and `URL.revokeObjectURL()` cleanup on decode failure.
- **`src/tests/securityServices.test.ts`**: Validates Web Crypto `crypto.getRandomValues` password generation (length, character classes, ambiguous exclusion, custom charset, explicit failure without Web Crypto), magic-byte file signature inspection (matching PDF/PNG, spoofed `.jpg` with PNG bytes, disguised Windows PE/MZ executable, double-extension warnings, hex dump), official NIST FIPS 180-4 SHA-256/384/512 file checksum vectors & match/mismatch/invalid verification, unbiased Secure Random Generator modes (`integer`, `hex`, `bytes`, `base64`, `base64url`, RFC 4122 `uuid`), and UTF-8 + emoji Text Encoding/Decoding round-trips & malformed input rejection.
- **`src/tests/phase9ToolsUi.test.tsx`**: Smoke-renders all 10 Phase 9 Media & Security tool components and verifies interactive flows: Password Generator regenerate/clear with zero `localStorage` writes, File Type & Signature Inspector flagging spoofed extensions, File Checksum Calculator computing real SHA-256 and distinguishing Match vs Mismatch, Secure Random Generator invalid bound rejection, and Text Encoding/Decoding Base64 swap + Encoding-vs-Encryption notice.

### Important Distinction: JSDOM Automated Media Tests vs. Real-Browser Media Verification
JSDOM does **not** implement native browser audio/video codec decoders (`AudioContext.decodeAudioData`, `HTMLVideoElement` H.264/VP9 playback), `HTMLCanvasElement.captureStream()`, or `MediaRecorder` encoders. Therefore:
- **Verified by automated tests:** RIFF/WAVE binary PCM encoding, channel slicing/resampling, waveform peak extraction, binary `GIF89a` quantization/LZW encoding (`gifenc`), trim validation, video dimension & compression delta math, and error/cleanup handling via mocked browser APIs.
- **Requires manual real-browser verification (Chrome, Firefox, Safari, Edge):** Real audio decoding of MP3/M4A/OGG/FLAC files, real-time `MediaRecorder` WebM/OGG/M4A audio and VP8/VP9/H.264 video re-encoding, audio track preservation during video trim/compress, and real-video frame extraction into `gif.worker.ts`.

## Upcoming Testing Standards (Phase 13)
Final release validation includes end-to-end real-browser QA (Playwright + manual cross-browser checks including real audio/video codecs and live camera scanning), security hardening audit, final SEO checks, and Cloudflare Pages deployment verification.
