# Toolora Project Architecture

## Overview

Toolora is a static single-page React + TypeScript application built with Vite and styled with Tailwind CSS v4. It processes files and inputs locally inside the browser, avoiding unnecessary backend servers and recurring hosting costs.

## Directory Structure

```text
public/
  _redirects          # Cloudflare Pages SPA fallback routing
  favicon.svg         # Geometric Toolora brand icon
  robots.txt          # Search engine crawl directives
  sitemap.xml         # Core XML sitemap
src/
  categories/         # Metadata for all 12 tool categories
  components/
    brand/            # TooloraLogo geometric mark & wordmark
    business/         # Shared BusinessDocShared controls & CommercialDocumentEditor (Invoice/Quotation/PO)
    data/             # Shared paginated DataTablePreview & DataControlsBar (formula/BOM toggles)
    design/           # Shared DesignShared controls (DesignCodeOutput, SwatchCard, WcagBadgeRow, UndoRedoBar)
    developer/        # Shared DevCodeEditor, DevCodeOutput, DevErrorBanner, DevSuccessBanner
    engine/           # FileUploader, ProcessingStatusBar, OutputPanel, ToolWorkspace (supports inputPanel & inline children)
    media/            # Shared MediaCapabilityBanner, MediaMetadataPanel, MediaProgressBar, MediaTimelineControls, AudioWaveformView
    pdf/              # PdfPageCanvas, PdfThumbnailGrid, PdfOutputPreview
    qr/               # Shared QrPreviewPanel (live DataURL preview, WCAG contrast check, PNG/SVG export)
    search/           # SearchBox & global Ctrl+K SearchModal
    seo/              # SeoHead dynamic meta, canonical, and JSON-LD helper
    text/             # Shared TextActionToolbar (Load Example, Import .txt, Clear, Copy, Download .txt)
    ui/               # ToolCard, ToolCardSkeleton, ToolIcon, Breadcrumbs, ToastContainer
  hooks/              # useTheme, useRecentTools, useToast, useProcessingLifecycle, useWorkerTask, useSinglePdfSource, useSingleImageSource, useHistoryState
  layouts/            # Header, Footer, MainLayout
  pages/              # Home, AllTools, Categories, Category, ToolDetail, Search, Info, 404
  registry/           # Modular 109-tool registry (toolsPartA, toolsPartB, engineSpecs, toolRegistry)
  routes/             # AppRouter mapping all routes cleanly (including canonical /tools/sha-hash-generator -> /tools/hash-generator redirect)
  services/           # fileService, fileValidationService, pdf/ (4), image/ (9), developer/ (13), data/ (5), business/ (3), calculators/ (2), text/ (1), design/ (1), qr/ (1), media/ (5), security/ (3), productivity/ (1)
  tests/              # Vitest + React Testing Library test suite (26 files)
  tools/
    pdf/              # Lazy-loaded PDF suite including Advanced PDF Studio (13 functional utilities)
    image/            # Lazy-loaded image tools including Phase 11 Photo Editor Studio
    developer/        # Lazy-loaded Phase 5 Developer tools (15 functional utilities)
    data/             # Lazy-loaded Phase 6 Data & Spreadsheet tools (8 functional utilities)
    business/         # Lazy-loaded Phase 7 Business tools (8 functional utilities)
    calculators/      # Lazy-loaded Phase 7 Calculator tools (10 functional utilities)
    text/             # Lazy-loaded Phase 7 Text tools (10 functional utilities)
    design/           # Lazy-loaded Phase 8 Design tools (8 functional utilities)
    qr/               # Lazy-loaded Phase 8 QR & Barcode tools (5 functional utilities)
    media/            # Lazy-loaded Phase 9 Media tools and Phase 12 Media Studio
    security/         # Lazy-loaded Phase 9 Security tools (5 functional utilities)
    productivity/     # Lazy-loaded Phase 8 Productivity tools (8 functional utilities)
  types/              # tool.ts, engine.ts, and gifenc.d.ts TypeScript contracts
  utils/              # Safe localStorage persistence utilities
  workers/            # workerClient, workerProtocol, regex.worker.ts, diff.worker.ts, gif.worker.ts, mediaStudio.worker.ts
```

*Lazy Loading & Worker Isolation:* `src/services/pdf/pdfJsService.ts` imports `pdfjs-dist/build/pdf.worker.min.mjs?url` so Vite bundles the PDF.js worker cleanly for both dev and static production builds. `src/services/image/imageBackgroundRemoval.ts` dynamically imports `@imgly/background-removal` on demand. Photo Editor Studio uses lazy-loaded Fabric.js; its filtered image pixels are processed by `photoEditorFilter.worker.ts` with OffscreenCanvas where available. `src/services/developer/codeFormatService.ts` dynamically imports `prettier/standalone` (+ `html`, `postcss`, `babel`, `estree` plugins) and `terser` on demand. `src/services/data/excelService.ts` dynamically imports patched SheetJS (`xlsx@0.20.3`) strictly when Excel Viewer or Excel to CSV is used. `src/services/business/businessPdfService.ts` dynamically imports `pdf-lib` on PDF export so business tool initial loads remain fast. Phase 8 QR/Barcode dependencies (`qrcode`, `jsqr`, `jsbarcode`) and Phase 9 GIF encoding (`gifenc` inside `gif.worker.ts`) are code-split inside their lazy-loaded route/worker chunks so they never inflate homepage or unrelated tool bundles. Regex evaluation (`regex.worker.ts`), large diffs (`diff.worker.ts`), and GIF89a quantization/LZW encoding (`gif.worker.ts`) execute in dedicated module Web Workers via `WorkerTaskRunner`.

Media Studio (#109) is registered as a lazy-loaded tool. Mediabunny and its MP3 encoder are imported only by `mediaStudio.worker.ts`, which is created only after the user starts a task; neither dependency is imported by the application entry point or homepage. Input and output buffers remain in worker/browser memory and are released when the task completes, is cancelled, or the route is unmounted. See [`docs/MEDIA_STUDIO.md`](./docs/MEDIA_STUDIO.md) for codec and memory constraints.

## How to Build a New Tool Using the Reusable Tool Engine

There are two clean integration paths depending on how customized a tool's UI needs to be:

### Option A — Engine-Driven File Tool (Fastest for standard upload → process → download tools)
1. Locate the tool entry in `src/registry/toolsPartA.ts` or `src/registry/toolsPartB.ts`.
2. Attach an `engine` spec (`ToolEngineSpec`) with `inputMode`, `outputMode`, `validation` (`FileValidationRule`), `supportsZipDownload`, `supportsCancel`, and a `processor` function returning `Promise<ToolOutputItem[]>`.
3. Update `status` from `'coming-soon'` to `'available'`. `ToolDetailPage` automatically connects it to `ToolWorkspace`, `FileUploader`, `useProcessingLifecycle`, `ProcessingStatusBar`, and `OutputPanel`.

### Option B — Custom Interactive Tool Component (For rich configuration panels or interactive previews)
1. Create a modular component under `src/tools/<category>/<ToolName>.tsx` accepting `{ tool: ToolDefinition }`.
2. Inside the component, call `useProcessingLifecycle({ validation, multiple, defaultConfig, processor })` (and `useWorkerTask` if CPU-intensive).
3. Render `<ToolWorkspace tool={tool} inputPanel={<FileUploader ... />} configPanel={...} ... />`.
4. Register the component in the tool registry via `React.lazy(() => import('../tools/...'))` and flip `status` to `'available'`.

### Adding a Heavy Background Worker
1. Create `src/workers/<task>.worker.ts` and call `registerWorkerHandler(self, async (payload, ctx) => { ... })`.
2. Report genuine progress via `ctx.reportProgress({ percent, message })` and check `ctx.isCancelled()` periodically.
3. Instantiate via `useWorkerTask(() => new Worker(new URL('../workers/<task>.worker.ts', import.meta.url), { type: 'module' }))` so cancellation and unmount termination are handled automatically.

## How to Add a New Category

1. Add the category ID to `ToolCategoryId` in `src/types/tool.ts`.
2. Add the category configuration in `src/categories/categories.ts` and default engine spec in `src/registry/engineSpecs.ts`.
3. Routing (`/tools/<slug>`), category navigation, search filters, and footer links automatically include the new category.
4. Add the new category URL to `public/sitemap.xml`.

## Theme & Persistence Architecture

- Tailwind CSS v4 uses `@custom-variant dark (&:where(.dark, .dark *));` in `src/index.css`.
- An inline pre-paint script in `index.html` applies `.dark` before React mounts to prevent theme flicker.
- `ThemeProvider` persists `light`, `dark`, or `system` under `toolora_theme` in `localStorage`.
- `useRecentTools` stores up to 8 recently visited tool IDs under `toolora_recent_tools`. Uploaded file contents, Wi-Fi passwords, vCard contacts, and user documents are **never** written to `localStorage`. Opt-in-only browser storage with one-click clear controls is explicitly scoped to `toolora_invoice_template_v1` (Invoice Generator sender defaults) and `toolora_daily_planner_v1` (Daily Planner, strictly off by default).
