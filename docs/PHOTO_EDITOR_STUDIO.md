# Photo Editor Studio

## Library selection

Research checked on 2026-12-11:

- **Fabric.js 7.4.0** ([GitHub](https://github.com/fabricjs/fabric.js), [npm](https://www.npmjs.com/package/fabric)) is used for the interactive scene because its object model covers selectable image layers, editable text, shapes, freehand paths, transforms, ordering, canvas JSON, and image filters in one browser library.
- License: MIT. TypeScript declarations are shipped in the npm package. Fabric is canvas-based and is integrated imperatively through a React effect; it is not a React-only component library.
- Bundlephobia reports approximately 299 KB minified / 92 KB gzip and no bundled production dependencies for the 7.4.0 browser entry. The editor itself is lazy-loaded, keeping this dependency out of unrelated routes.
- The package also declares optional Node adapters `canvas` (MIT) and `jsdom` (MIT); they are not used in the browser app. These optional packages can be installed by npm and may include native install steps.
- Fabric's published repository advisories include older SVG serialization/XSS issues. Version 7.4.0 is newer than the published affected ranges (`<=7.3.1` and `<=7.1.0`). The editor does not export SVG or render Fabric SVG output, rejects non-embedded image sources in imported project JSON, and does not accept SVG uploads.
- The existing Toolora image engine remains responsible for file validation, local image decoding, safe pixel limits, and native PNG/JPEG/WebP encoding.

## Processing and privacy

Image files are validated and decoded locally. CPU-heavy pixel adjustments on filtered image layers are sent to a dedicated OffscreenCanvas worker for export when available; the worker is bundled with the app and has no external data/model downloads. If OffscreenCanvas workers are unavailable, Fabric's browser-local filter backend is used. Browser-native image decoding, WebGL, canvas operations, and encoding vary by device.

Photo projects are explicit JSON downloads that embed image data so they can be reopened without external image URLs. Projects are not automatically written to localStorage. The editor caps canvas size using the existing 8,192-pixel / 40-megapixel validation, imported projects at 100 MB, and scene layers at 500.

## Functional boundaries

- Raster input is supported (PNG, JPEG, WebP, AVIF, GIF, BMP); SVG is intentionally excluded.
- Animated GIFs are edited as a still browser-decoded frame.
- Screenshot editing uses clipboard paste or local file import; the application does not capture the display or browser page.
- Crop changes the canvas bounds and shifts artwork; it is a visual crop, not destructive sanitization of hidden source pixels in the saved project.
- PNG and WebP support transparency. JPEG export is flattened against the selected canvas color or white when the canvas background is transparent.
- Filter display and output depend on browser support and available memory. Filtered layer pixel operations run off the main thread through OffscreenCanvas where supported.
