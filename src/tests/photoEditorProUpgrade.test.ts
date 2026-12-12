import { describe, expect, it } from 'vitest';
import type { Canvas, FabricObject } from 'fabric';
import {
  DEFAULT_IMAGE_FILTERS,
  PHOTO_EFFECT_PRESETS,
  applyPixelFiltersToBuffer,
  hasActivePixelFilters,
} from '../services/image/imageFilters';
import {
  DEFAULT_MASK_BRUSH,
  buildGradientMaskBuffer,
  compositeImageBufferWithMask,
  invertMaskBuffer,
  paintMaskStrokeOnBuffer,
} from '../services/image/photoMaskService';
import {
  PHOTO_EDITOR_PROJECT_FORMAT,
  PHOTO_EDITOR_PROJECT_V2,
  PHOTO_EDITOR_PROJECT_VERSION,
  PHOTO_EXPORT_PRESETS,
  checkCanvasSvgExportEligibility,
  exportPhotoEditorSvg,
  parsePhotoEditorProject,
} from '../services/image/photoEditorService';
import {
  DEFAULT_BATCH_JOB_CONFIG,
  computeBatchCropRect,
  computeBatchTargetSize,
  formatBatchOutputName,
} from '../services/image/photoBatchService';

function makeGradientRgba(width: number, height: number): Uint8ClampedArray {
  const buf = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const idx = (y * width + x) * 4;
      const checker = ((Math.floor(x / 3) + Math.floor(y / 3)) % 2 === 0) ? 28 : -24;
      const baseR = Math.round((x / Math.max(1, width - 1)) * 180 + 40) + checker;
      const baseG = Math.round((y / Math.max(1, height - 1)) * 150 + 50) - Math.round(checker * 0.5);
      const baseB = Math.round(((width - 1 - x) / Math.max(1, width - 1)) * 170 + 40) + Math.round(checker * 0.7);
      buf[idx] = Math.max(0, Math.min(255, baseR));
      buf[idx + 1] = Math.max(0, Math.min(255, baseG));
      buf[idx + 2] = Math.max(0, Math.min(255, baseB));
      buf[idx + 3] = 255;
    }
  }
  return buf;
}

function meanChannelDiff(a: Uint8ClampedArray, b: Uint8ClampedArray): number {
  let sum = 0;
  for (let i = 0; i < a.length; i += 4) {
    sum += Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]);
  }
  return sum / (a.length / 4);
}

describe('Photo Editor Pro — Adjustments & Effects Engine', () => {
  it('returns identical pixels when default filters are active and detects active filters accurately', () => {
    const src = makeGradientRgba(16, 16);
    expect(hasActivePixelFilters(DEFAULT_IMAGE_FILTERS)).toBe(false);
    const out = applyPixelFiltersToBuffer(src, 16, 16, DEFAULT_IMAGE_FILTERS);
    expect(out).not.toBe(src);
    expect(meanChannelDiff(src, out)).toBe(0);
  });

  it('produces real pixel transformations for all 19 adjustments without mutating input', () => {
    const src = makeGradientRgba(24, 24);
    const snapshot = new Uint8ClampedArray(src);

    const cases: Array<Partial<typeof DEFAULT_IMAGE_FILTERS>> = [
      { brightness: 35 },
      { contrast: 40 },
      { exposure: 45 },
      { saturation: -60 },
      { vibrance: 55 },
      { warmth: 50 },
      { tint: -45 },
      { highlights: -50 },
      { shadows: 50 },
      { whites: 45 },
      { blacks: -45 },
      { gamma: 40 },
      { hue: 90 },
      { sharpen: 65 },
      { clarity: 60 },
      { noiseReduction: 70 },
      { grayscale: 100 },
      { blackAndWhite: 100 },
      { colorBalanceR: 40, colorBalanceG: -20, colorBalanceB: 30 },
    ];

    for (const override of cases) {
      const cfg = { ...DEFAULT_IMAGE_FILTERS, ...override };
      expect(hasActivePixelFilters(cfg)).toBe(true);
      const out = applyPixelFiltersToBuffer(src, 24, 24, cfg);
      expect(meanChannelDiff(src, out)).toBeGreaterThan(0.5);
    }

    // Input buffer remains completely untouched (non-destructive guarantee)
    expect(Array.from(src)).toEqual(Array.from(snapshot));
  });

  it('executes creative effects (blur, motion blur, vignette, grain, pixelate, posterize, duotone, sepia, color pop, background blur)', () => {
    const src = makeGradientRgba(24, 24);

    const effectCases: Array<Partial<typeof DEFAULT_IMAGE_FILTERS>> = [
      { blur: 4 },
      { motionBlur: 8, motionBlurAngle: 45 },
      { vignette: 75 },
      { filmGrain: 60 },
      { pixelate: 6 },
      { posterize: 4 },
      { duotoneEnabled: true, duotoneDark: '#1e1b4b', duotoneLight: '#f97316' },
      { sepia: 80 },
      { colorPopEnabled: true, colorPopHue: 0, colorPopTolerance: 25 },
      { backgroundBlur: 6, backgroundBlurFocus: 30 },
    ];

    for (const override of effectCases) {
      const cfg = { ...DEFAULT_IMAGE_FILTERS, ...override };
      expect(hasActivePixelFilters(cfg)).toBe(true);
      const out = applyPixelFiltersToBuffer(src, 24, 24, cfg);
      expect(meanChannelDiff(src, out)).toBeGreaterThan(0.5);
    }

    expect(PHOTO_EFFECT_PRESETS.length).toBeGreaterThanOrEqual(10);
  });
});

describe('Photo Editor Pro — Non-Destructive Mask Engine', () => {
  it('paints hide/restore mask strokes, inverts masks, generates gradient masks, and composites non-destructively', () => {
    const width = 32;
    const height = 32;
    const mask = new Uint8ClampedArray(width * height * 4);
    mask.fill(255); // fully visible white mask

    // Paint erase (hide) stroke at center
    paintMaskStrokeOnBuffer(mask, width, height, 16, 16, 16, 16, {
      ...DEFAULT_MASK_BRUSH,
      size: 10,
      hardness: 1,
      opacity: 1,
      mode: 'erase',
    });

    const centerIdx = (16 * width + 16) * 4;
    const cornerIdx = 0;
    expect(mask[centerIdx]).toBe(0);
    expect(mask[cornerIdx]).toBe(255);

    // Composite onto an opaque image without mutating original image pixels
    const image = makeGradientRgba(width, height);
    const composited = compositeImageBufferWithMask(image, mask, width, height, false);
    expect(composited[centerIdx + 3]).toBe(0); // hidden pixel transparent
    expect(composited[cornerIdx + 3]).toBe(255); // unmasked pixel opaque
    expect(image[centerIdx + 3]).toBe(255); // original untouched!

    // Rubylith preview shows tinted overlay on hidden areas while keeping alpha visible
    const rubylith = compositeImageBufferWithMask(image, mask, width, height, true);
    expect(rubylith[centerIdx + 3]).toBe(255);
    expect(rubylith[centerIdx]).toBeGreaterThan(image[centerIdx] * 0.5);

    // Restore brush brings masked center back to visible
    paintMaskStrokeOnBuffer(mask, width, height, 16, 16, 16, 16, {
      ...DEFAULT_MASK_BRUSH,
      size: 12,
      hardness: 1,
      opacity: 1,
      mode: 'restore',
    });
    expect(mask[centerIdx]).toBe(255);

    // Invert mask flips 255 -> 0
    const inverted = invertMaskBuffer(mask);
    expect(inverted[centerIdx]).toBe(0);

    // Gradient mask varies monotonically left-to-right
    const linearGrad = buildGradientMaskBuffer(width, height, 'linear-horizontal');
    expect(linearGrad[0]).toBeGreaterThan(240);
    expect(linearGrad[(width - 1) * 4]).toBeLessThan(15);
  });
});

describe('Photo Editor Pro — V2 Project Schema, Security & Honest SVG Export', () => {
  it('parses v2 projects with groups, adjustment layers, and masks while preserving v1 compatibility', () => {
    const v2Json = JSON.stringify({
      format: PHOTO_EDITOR_PROJECT_FORMAT,
      version: PHOTO_EDITOR_PROJECT_V2,
      width: 1280,
      height: 720,
      backgroundColor: '#ffffff',
      scene: {
        objects: [
          {
            type: 'Group',
            objects: [
              { type: 'Rect', fill: '#3b82f6' },
              { type: 'IText', text: 'Grouped Title' },
            ],
          },
          {
            type: 'Image',
            src: 'data:image/png;base64,aGVsbG8=',
          },
        ],
      },
      layerMeta: [
        { layerId: 'l1', customName: 'Header Group', locked: true },
        {
          layerId: 'l2',
          customName: 'Hero Photo',
          filters: { brightness: 12, vibrance: 25 },
          mask: {
            enabled: true,
            inverted: false,
            width: 100,
            height: 100,
            maskDataUrl: 'data:image/png;base64,aGVsbG8=',
          },
        },
      ],
    });

    const parsed = parsePhotoEditorProject(v2Json);
    expect(parsed.version).toBe(PHOTO_EDITOR_PROJECT_V2);
    expect(parsed.layerMeta).toHaveLength(2);
    expect(parsed.layerMeta?.[1]?.mask?.enabled).toBe(true);

    // Reject remote mask URLs
    const badMaskJson = v2Json.replace('data:image/png;base64,aGVsbG8=', 'https://evil.example/mask.png');
    expect(() => parsePhotoEditorProject(badMaskJson)).toThrow(/embedded local assets/i);

    // Still preserves v1 strict rejection of Group
    const v1WithGroup = JSON.stringify({
      format: PHOTO_EDITOR_PROJECT_FORMAT,
      version: PHOTO_EDITOR_PROJECT_VERSION,
      width: 800,
      height: 800,
      backgroundColor: 'transparent',
      scene: { objects: [{ type: 'Group', objects: [] }] },
    });
    expect(() => parsePhotoEditorProject(v1WithGroup)).toThrow(/unsupported layer type/i);
  });

  it('refuses SVG export when raster layers exist and allows sanitized SVG export for vector-only compositions', () => {
    const rasterCanvas = {
      width: 800,
      height: 600,
      getObjects: () => [{ type: 'Image' }, { type: 'Rect' }] as unknown as FabricObject[],
    } as unknown as Canvas;

    const rasterCheck = checkCanvasSvgExportEligibility(rasterCanvas);
    expect(rasterCheck.eligible).toBe(false);
    expect(rasterCheck.rasterLayerCount).toBe(1);
    expect(() => exportPhotoEditorSvg(rasterCanvas)).toThrow(/vector-only/i);

    const vectorCanvas = {
      width: 800,
      height: 600,
      getObjects: () => [{ type: 'Rect' }, { type: 'IText' }] as unknown as FabricObject[],
      toSVG: () => '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600"><script>alert(1)</script><rect width="100" height="100"/></svg>',
    } as unknown as Canvas;

    const vectorCheck = checkCanvasSvgExportEligibility(vectorCanvas);
    expect(vectorCheck.eligible).toBe(true);
    const svgResult = exportPhotoEditorSvg(vectorCanvas);
    expect(svgResult.mimeType).toBe('image/svg+xml');
    expect(svgResult.extension).toBe('.svg');
    expect(svgResult.sizeBytes).toBeGreaterThan(20);
  });

  it('exposes complete social and web export presets', () => {
    const presetIds = PHOTO_EXPORT_PRESETS.map((p) => p.id);
    expect(presetIds).toContain('instagram-post');
    expect(presetIds).toContain('instagram-story');
    expect(presetIds).toContain('youtube-thumbnail');
    expect(presetIds).toContain('facebook-post');
    expect(presetIds).toContain('website-image');
    expect(presetIds).toContain('product-image');
  });
});

describe('Photo Editor Pro — Batch Image Processing Utilities', () => {
  it('computes centered aspect-ratio crops accurately', () => {
    expect(computeBatchCropRect(1600, 900, '1:1')).toEqual({ x: 350, y: 0, width: 900, height: 900 });
    expect(computeBatchCropRect(1000, 1000, '16:9')).toEqual({ x: 0, y: 218, width: 1000, height: 563 });
    expect(computeBatchCropRect(1200, 800, 'none')).toEqual({ x: 0, y: 0, width: 1200, height: 800 });
  });

  it('computes target batch dimensions across resize modes with aspect lock', () => {
    expect(computeBatchTargetSize(2400, 1200, {
      ...DEFAULT_BATCH_JOB_CONFIG,
      resizeMode: 'max-dimension',
      maxDimension: 1200,
    })).toEqual({ width: 1200, height: 600 });

    expect(computeBatchTargetSize(1000, 800, {
      ...DEFAULT_BATCH_JOB_CONFIG,
      resizeMode: 'percentage',
      percentage: 50,
    })).toEqual({ width: 500, height: 400 });

    expect(computeBatchTargetSize(2000, 1000, {
      ...DEFAULT_BATCH_JOB_CONFIG,
      resizeMode: 'exact',
      exactWidth: 800,
      exactHeight: 800,
      lockAspectRatio: true,
    })).toEqual({ width: 800, height: 400 });
  });

  it('formats batch filenames safely using tokens and target extensions', () => {
    expect(formatBatchOutputName('Summer Photo 01.JPG', '{name}_{index}', 0, '.webp'))
      .toBe('Summer-Photo-01_01.webp');
    expect(formatBatchOutputName('product.png', 'catalog-{n}', 4, '.jpg'))
      .toBe('catalog-5.jpg');
  });
});
