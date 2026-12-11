import {
  createManagedCanvas,
  exportCanvasImage,
  fillCanvasBackgroundIfOpaque,
  releaseCanvas,
  type EncodedCanvasResult,
} from './imageCanvas';
import { loadImageSource, type LoadedImageSource } from './imageLoader';
import type { SupportedExportMime } from './imageValidation';

export interface ImageFilterConfig {
  brightness: number; // -100..100 (0 = neutral)
  contrast: number; // -100..100 (0 = neutral)
  saturation: number; // -100..100 (0 = neutral)
  grayscale: number; // 0..100
  sepia: number; // 0..100
  invert: number; // 0..100
  warmth: number; // -100 (cool) .. +100 (warm)
  blur: number; // 0..12 px radius
  sharpen: number; // 0..100
}

export const DEFAULT_IMAGE_FILTERS: ImageFilterConfig = {
  brightness: 0,
  contrast: 0,
  saturation: 0,
  grayscale: 0,
  sepia: 0,
  invert: 0,
  warmth: 0,
  blur: 0,
  sharpen: 0,
};

function clampByte(value: number): number {
  return value < 0 ? 0 : value > 255 ? 255 : Math.round(value);
}

/**
 * Pure pixel-level RGBA filter pipeline.
 * Applies brightness, contrast, saturation, warm/cool tone shift, grayscale, sepia,
 * invert, separable box blur, and 3x3 unsharp-mask sharpening deterministically.
 */
export function applyPixelFiltersToBuffer(
  sourcePixels: Uint8ClampedArray,
  width: number,
  height: number,
  config: ImageFilterConfig,
): Uint8ClampedArray {
  const out = new Uint8ClampedArray(sourcePixels.length);
  const brightOffset = (config.brightness / 100) * 128;
  const contrastFactor = Math.pow((config.contrast + 100) / 100, 2);
  const satFactor = 1 + config.saturation / 100;
  const grayMix = Math.max(0, Math.min(1, config.grayscale / 100));
  const sepiaMix = Math.max(0, Math.min(1, config.sepia / 100));
  const invertMix = Math.max(0, Math.min(1, config.invert / 100));
  const warmthShift = (config.warmth / 100) * 32;

  for (let i = 0; i < sourcePixels.length; i += 4) {
    let r = sourcePixels[i];
    let g = sourcePixels[i + 1];
    let b = sourcePixels[i + 2];
    const a = sourcePixels[i + 3];

    // 1. Brightness
    if (brightOffset !== 0) {
      r += brightOffset;
      g += brightOffset;
      b += brightOffset;
    }

    // 2. Contrast
    if (config.contrast !== 0) {
      r = (r - 128) * contrastFactor + 128;
      g = (g - 128) * contrastFactor + 128;
      b = (b - 128) * contrastFactor + 128;
    }

    // 3. Warm / Cool color temperature shift
    if (warmthShift !== 0) {
      r += warmthShift;
      g += warmthShift * 0.15;
      b -= warmthShift;
    }

    // 4. Saturation
    if (config.saturation !== 0) {
      const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      r = lum + (r - lum) * satFactor;
      g = lum + (g - lum) * satFactor;
      b = lum + (b - lum) * satFactor;
    }

    // 5. Grayscale
    if (grayMix > 0) {
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      r = r * (1 - grayMix) + lum * grayMix;
      g = g * (1 - grayMix) + lum * grayMix;
      b = b * (1 - grayMix) + lum * grayMix;
    }

    // 6. Sepia
    if (sepiaMix > 0) {
      const sr = r * 0.393 + g * 0.769 + b * 0.189;
      const sg = r * 0.349 + g * 0.686 + b * 0.168;
      const sb = r * 0.272 + g * 0.534 + b * 0.131;
      r = r * (1 - sepiaMix) + sr * sepiaMix;
      g = g * (1 - sepiaMix) + sg * sepiaMix;
      b = b * (1 - sepiaMix) + sb * sepiaMix;
    }

    // 7. Invert
    if (invertMix > 0) {
      r = r * (1 - invertMix) + (255 - clampByte(r)) * invertMix;
      g = g * (1 - invertMix) + (255 - clampByte(g)) * invertMix;
      b = b * (1 - invertMix) + (255 - clampByte(b)) * invertMix;
    }

    out[i] = clampByte(r);
    out[i + 1] = clampByte(g);
    out[i + 2] = clampByte(b);
    out[i + 3] = a;
  }

  let current = out;

  // 8. Separable Box Blur (fast O(w*h) for any radius)
  const radius = Math.min(12, Math.max(0, Math.round(config.blur)));
  if (radius > 0 && width > 2 && height > 2) {
    const horiz = new Uint8ClampedArray(current.length);
    const vert = new Uint8ClampedArray(current.length);

    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        let sr = 0;
        let sg = 0;
        let sb = 0;
        let sa = 0;
        let count = 0;
        const xMin = Math.max(0, x - radius);
        const xMax = Math.min(width - 1, x + radius);
        for (let kx = xMin; kx <= xMax; kx += 1) {
          const idx = (y * width + kx) * 4;
          sr += current[idx];
          sg += current[idx + 1];
          sb += current[idx + 2];
          sa += current[idx + 3];
          count += 1;
        }
        const outIdx = (y * width + x) * 4;
        horiz[outIdx] = sr / count;
        horiz[outIdx + 1] = sg / count;
        horiz[outIdx + 2] = sb / count;
        horiz[outIdx + 3] = sa / count;
      }
    }

    for (let y = 0; y < height; y += 1) {
      const yMin = Math.max(0, y - radius);
      const yMax = Math.min(height - 1, y + radius);
      for (let x = 0; x < width; x += 1) {
        let sr = 0;
        let sg = 0;
        let sb = 0;
        let sa = 0;
        let count = 0;
        for (let ky = yMin; ky <= yMax; ky += 1) {
          const idx = (ky * width + x) * 4;
          sr += horiz[idx];
          sg += horiz[idx + 1];
          sb += horiz[idx + 2];
          sa += horiz[idx + 3];
          count += 1;
        }
        const outIdx = (y * width + x) * 4;
        vert[outIdx] = sr / count;
        vert[outIdx + 1] = sg / count;
        vert[outIdx + 2] = sb / count;
        vert[outIdx + 3] = sa / count;
      }
    }
    current = vert;
  }

  // 9. 3x3 Sharpen Convolution
  const sharpStrength = Math.max(0, Math.min(1, config.sharpen / 100));
  if (sharpStrength > 0 && width > 2 && height > 2) {
    const sharpened = new Uint8ClampedArray(current);
    const amount = sharpStrength * 0.8;
    for (let y = 1; y < height - 1; y += 1) {
      for (let x = 1; x < width - 1; x += 1) {
        const centerIdx = (y * width + x) * 4;
        const upIdx = ((y - 1) * width + x) * 4;
        const downIdx = ((y + 1) * width + x) * 4;
        const leftIdx = (y * width + (x - 1)) * 4;
        const rightIdx = (y * width + (x + 1)) * 4;

        for (let c = 0; c < 3; c += 1) {
          const center = current[centerIdx + c];
          const neighbors =
            (current[upIdx + c] +
              current[downIdx + c] +
              current[leftIdx + c] +
              current[rightIdx + c]) *
            0.25;
          sharpened[centerIdx + c] = clampByte(center + (center - neighbors) * amount * 3);
        }
      }
    }
    current = sharpened;
  }

  return current;
}

export function renderFilteredSourceToCanvas(
  source: LoadedImageSource,
  canvas: HTMLCanvasElement,
  config: ImageFilterConfig,
  maxPreviewDimension?: number,
): void {
  let targetW = source.width;
  let targetH = source.height;
  if (maxPreviewDimension && Math.max(targetW, targetH) > maxPreviewDimension) {
    const scale = maxPreviewDimension / Math.max(targetW, targetH);
    targetW = Math.max(1, Math.round(targetW * scale));
    targetH = Math.max(1, Math.round(targetH * scale));
  }

  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.clearRect(0, 0, targetW, targetH);
  ctx.drawImage(source.drawable, 0, 0, targetW, targetH);

  const imageData = ctx.getImageData(0, 0, targetW, targetH);
  const filtered = applyPixelFiltersToBuffer(imageData.data, targetW, targetH, config);
  imageData.data.set(filtered);
  ctx.putImageData(imageData, 0, 0);
}

export async function exportFilteredImage(
  file: Blob,
  config: ImageFilterConfig,
  outputMime: SupportedExportMime,
  quality = 0.92,
): Promise<EncodedCanvasResult> {
  const loaded = await loadImageSource(file);
  const { canvas, ctx } = createManagedCanvas(loaded.width, loaded.height);
  try {
    fillCanvasBackgroundIfOpaque(ctx, loaded.width, loaded.height, outputMime, '#ffffff');
    ctx.drawImage(loaded.drawable, 0, 0, loaded.width, loaded.height);

    const imageData = ctx.getImageData(0, 0, loaded.width, loaded.height);
    const filtered = applyPixelFiltersToBuffer(imageData.data, loaded.width, loaded.height, config);
    imageData.data.set(filtered);
    ctx.putImageData(imageData, 0, 0);

    return await exportCanvasImage(canvas, outputMime, quality);
  } finally {
    loaded.dispose();
    releaseCanvas(canvas);
  }
}
