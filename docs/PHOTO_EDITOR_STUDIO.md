# Toolora Photo Editor Studio (#108)

## Overview

Photo Editor Studio is a 100% browser-local, non-destructive image editor and batch image processor built into Toolora. All pixel adjustments, creative effects, raster masks, project saves, and exports execute locally in your browser without uploading user images to external servers.

## Architecture

- **Studio Orchestrator**: `src/tools/image/PhotoEditorStudioTool.tsx`
- **Modular Workspace Panels**: `src/components/image/photoEditor/`
  - `PhotoEditorTopBar.tsx` — File operations, canvas presets, Undo/Redo history counter, zoom controls, Grid/Snap, Before/After toggle, Studio/Batch mode switcher, Local Drafts drawer, and Export launch.
  - `PhotoEditorLeftRail.tsx` — Vertical tool rail (`V` Select, `H` Pan, `C` Crop, `B` Brush, `E` Mask Hide, `M` Mask Reveal, `T` Text, `R` Shape, Adjustment Layer).
  - `PhotoEditorLayersPanel.tsx` — Drag-and-drop layer reordering, live thumbnails, multi-select checkboxes, Group/Ungroup, inline rename, lock/visibility/opacity, 9 canvas blend modes (`Normal`, `Multiply`, `Screen`, `Overlay`, `Darken`, `Lighten`, `Soft Light`, `Hard Light`, `Difference`), and confirm-on-delete.
  - `PhotoEditorAdjustmentsPanel.tsx` — 19 non-destructive pixel controls (Exposure, Brightness, Contrast, Highlights, Shadows, Whites, Blacks, Gamma, Saturation, Vibrance, Temperature, Tint, Hue, Red/Green/Blue Balance, Grayscale, Black & White, Sharpness, Clarity, Noise Reduction) with synced sliders, numeric inputs, individual resets, and Before/After compare.
  - `PhotoEditorEffectsPanel.tsx` — 12 look presets, Gaussian Blur, Motion Blur + Angle, Vignette, Film Grain, Pixelate, Posterize, Duotone, Sepia, Color Pop, Background Focus Blur, Object Drop Shadow, and Border/Frame styles (`solid`, `double`, `polaroid`, `rounded`).
  - `PhotoEditorMaskPanel.tsx` — Non-destructive raster layer masks with Hide/Reveal brush painting directly on the canvas, brush size/hardness/opacity, Invert Mask, Rubylith mask overlay preview, Linear/Radial gradient mask generators, and confirm-before-apply/remove.
  - `PhotoEditorCropTransformPanel.tsx` — Free/fixed/custom aspect-ratio cropping with visual canvas overlay, exact degree rotation, straighten slider (`-45°..+45°`), Flip H/V, Perspective Tilt/Skew (`skewX`/`skewY`), canvas resize/extension (px or %), and transparent or solid background fill.
  - `PhotoEditorExportPanel.tsx` — Dedicated export dialog with social/web presets, dimension/scale controls, quality slider, transparent/matte toggle, live size estimate, verified-only AVIF detection, honest vector-only SVG export guard, and Toolora Project JSON export.
  - `PhotoEditorBatchPanel.tsx` — Multi-file drag-and-drop batch editor with thumbnail queue, per-file selection, aspect-ratio crop, resize modes, format conversion, quality compression, filter presets & adjustments, text watermark, token rename patterns, progress bar, cancel via `AbortController`, per-file error recovery, individual download, and ZIP archive export.
- **Core Services**:
  - `src/services/image/imageFilters.ts` — Pure RGBA pixel-processing engine shared across interactive preview, Web Worker export, and Batch Editor.
  - `src/services/image/photoMaskService.ts` — Pure non-destructive raster mask painting, inversion, gradient generation, and alpha compositing.
  - `src/services/image/photoEditorService.ts` — Versioned Toolora Project schema (v2 with full v1 backward compatibility), recursive group validation, strict remote-URL blocking, sanitized SVG/raster import, worker orchestration, and honest SVG/raster export.
  - `src/services/image/photoProjectStorage.ts` — Opt-in local IndexedDB draft storage (`toolora_photo_projects_v1`).
  - `src/services/image/photoBatchService.ts` — Browser-local batch processing pipeline with strict canvas and `ImageBitmap` disposal.
  - `src/workers/photoEditorFilter.worker.ts` — OffscreenCanvas Web Worker for off-main-thread high-resolution pixel filtering.

## Security & Privacy Boundaries

- **Zero External Uploads**: All decoding, masking, filtering, batching, and exporting run strictly inside the user's browser.
- **Input Validation & SVG Sanitization**: Uploaded files undergo extension, size, and magic-byte validation (`validateFiles`). Imported SVGs are sanitized via `sanitizeSvgText` before decoding to raster canvases so embedded scripts or event handlers can never execute.
- **Project File Sandboxing**: `parsePhotoEditorProject` enforces strict size (100 MB), object count (500), group nesting depth (8), allowlisted object types, and rejects all remote `http:`/`https:`/`blob:`/`file:`/`javascript:` asset URLs.
- **Memory Management**: Temporary canvases are zeroed via `releaseCanvas`, `ImageBitmap` objects are explicitly `.close()`d, and batch thumbnail Object URLs are revoked on removal and unmount.

## Honest Limitations

- **Color Space**: Browser 2D Canvas renders and exports in standard **sRGB** (no Wide Gamut Display-P3 or CMYK ICC profile embedding).
- **Camera Metadata**: Canvas raster export automatically strips EXIF, IPTC, and XMP camera metadata.
- **AVIF Encoding**: Enabled only when the user's browser genuinely encodes `image/avif` on canvas; otherwise clearly marked unsupported.
- **SVG Export**: Strictly limited to vector-only compositions (text, shapes, paths). Compositions containing raster photo layers are honestly prevented from exporting as fake editable SVGs.
- **Perspective Transform**: Implemented via 2D affine horizontal/vertical skew (`skewX`/`skewY`) rather than 4-point projective homography warping.
