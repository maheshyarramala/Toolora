# Phase 17 — PDF Redaction Studio

## Purpose
Phase 17 extends the existing Advanced PDF Studio (#107) with a separate secure-redaction workflow. It does not duplicate the existing merger, splitter, compressor, rotator, page organizer, OCR, annotations, AcroForm filling, comparison, or metadata tools.

## Implemented workflow
- Open a local PDF using existing signature validation and the 50 MiB single-file limit.
- Navigate pages and draw multiple redaction rectangles using mouse or touch.
- Review, undo the most recent rectangle, clear the current page, or clear all rectangles.
- Choose 150, 200, or 300 DPI rendering quality.
- Export with explicit confirmation and cancellable processing progress.
- Preview and download the rebuilt PDF.

## Security model
Export does not draw black rectangles over original text objects. It renders every page to pixels, applies opaque black rectangles to those pixels, then builds a new PDF containing only page images. This removes original selectable text and non-rendered PDF objects from the exported document. Metadata is replaced with generic Toolora creator/producer values.

## Destructive trade-offs and limitations
- Every page is rasterized, including pages without redaction marks. Output is not searchable/selectable and may be larger than the original.
- Interactive form fields, links, comments/annotations, bookmarks, attachments, layers, accessibility tags, and digital signatures are not preserved.
- Maximum 100 pages per export; each rendered page is limited to 20 megapixels.
- Redaction is not legally certified. Boxes must fully cover intended content; inspect all pages at high zoom and verify the exported PDF before sharing.
- OCR or image analysis may infer content not fully covered. This is not a substitute for legal, regulatory, or forensic review.
- Encrypted PDFs must first be unlocked with the existing PDF Protection & Unlocking tool.
- Source PDFs are never uploaded. PDF.js renders pages in the browser.

## Verification
Unit tests cover rectangle bounds, page references, empty/zero-area rectangles, and valid multi-page selections. CI must pass typecheck, lint, tests, production build, bundle budget, and Chromium browser QA before Phase 17 is considered verified.
