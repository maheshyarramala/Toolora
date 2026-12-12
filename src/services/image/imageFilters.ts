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
  blur: number; // 0..20 px radius (Gaussian-approximated multi-pass box blur)
  sharpen: number; // 0..100
  // Advanced tonal & color adjustments
  exposure?: number; // -100..100 (-1.5..+1.5 EV)
  vibrance?: number; // -100..100 (selective saturation for muted colors)
  tint?: number; // -100 (green) .. +100 (magenta)
  highlights?: number; // -100..100
  shadows?: number; // -100..100
  whites?: number; // -100..100
  blacks?: number; // -100..100
  gamma?: number; // -100..100 (0 = gamma 1.0)
  hue?: number; // -180..180 degrees
  clarity?: number; // -100..100 (midtone local contrast)
  noiseReduction?: number; // 0..100 (edge-preserving smoothing)
  blackAndWhite?: number; // 0..100 (high-contrast monochrome mix)
  colorBalanceR?: number; // -100..100 (Cyan <-> Red)
  colorBalanceG?: number; // -100..100 (Magenta <-> Green)
  colorBalanceB?: number; // -100..100 (Yellow <-> Blue)
  // Creative effects
  vignette?: number; // 0..100
  motionBlur?: number; // 0..24 px directional radius
  motionBlurAngle?: number; // 0..360 deg
  filmGrain?: number; // 0..100
  pixelate?: number; // 0..40 px block size (0 or 1 = off)
  posterize?: number; // 0 (off) or 2..16 levels per channel
  duotoneEnabled?: boolean;
  duotoneDark?: string; // hex e.g. #1e1b4b
  duotoneLight?: string; // hex e.g. #f59e0b
  colorPopEnabled?: boolean;
  colorPopHue?: number; // 0..360 target hue
  colorPopTolerance?: number; // 5..90 deg
  backgroundBlur?: number; // 0..16 px radial focus blur
  backgroundBlurFocus?: number; // 15..85 % clear center radius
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
  exposure: 0,
  vibrance: 0,
  tint: 0,
  highlights: 0,
  shadows: 0,
  whites: 0,
  blacks: 0,
  gamma: 0,
  hue: 0,
  clarity: 0,
  noiseReduction: 0,
  blackAndWhite: 0,
  colorBalanceR: 0,
  colorBalanceG: 0,
  colorBalanceB: 0,
  vignette: 0,
  motionBlur: 0,
  motionBlurAngle: 0,
  filmGrain: 0,
  pixelate: 0,
  posterize: 0,
  duotoneEnabled: false,
  duotoneDark: '#1e1b4b',
  duotoneLight: '#f59e0b',
  colorPopEnabled: false,
  colorPopHue: 0,
  colorPopTolerance: 35,
  backgroundBlur: 0,
  backgroundBlurFocus: 45,
};

export interface PhotoEffectPreset {
  id: string;
  label: string;
  category: 'color' | 'bw' | 'film' | 'creative';
  values: Partial<ImageFilterConfig>;
}

export const PHOTO_EFFECT_PRESETS: readonly PhotoEffectPreset[] = [
  { id: 'none', label: 'Original', category: 'color', values: {} },
  {
    id: 'warm-golden',
    label: 'Warm Golden',
    category: 'color',
    values: { warmth: 38, tint: 8, vibrance: 20, highlights: -10, shadows: 12, vignette: 16 },
  },
  {
    id: 'cool-nordic',
    label: 'Cool Nordic',
    category: 'color',
    values: { warmth: -36, tint: -6, contrast: 12, clarity: 15, saturation: -10 },
  },
  {
    id: 'vintage-70s',
    label: 'Vintage Film',
    category: 'film',
    values: { sepia: 32, warmth: 24, contrast: -10, blacks: 18, filmGrain: 26, vignette: 28 },
  },
  {
    id: 'matte-cinema',
    label: 'Matte Cinema',
    category: 'film',
    values: { contrast: 14, blacks: 22, highlights: -18, colorBalanceB: 12, warmth: 10, vignette: 24 },
  },
  {
    id: 'classic-bw',
    label: 'Classic B&W',
    category: 'bw',
    values: { blackAndWhite: 100, contrast: 16, clarity: 12 },
  },
  {
    id: 'noir-bw',
    label: 'Noir Contrast',
    category: 'bw',
    values: { blackAndWhite: 100, contrast: 42, blacks: -18, whites: 18, vignette: 35, filmGrain: 18 },
  },
  {
    id: 'sepia-archive',
    label: 'Sepia Archive',
    category: 'film',
    values: { sepia: 85, contrast: 8, vignette: 22 },
  },
  {
    id: 'vivid-punch',
    label: 'Vivid Punch',
    category: 'color',
    values: { vibrance: 42, contrast: 18, clarity: 22, sharpen: 18 },
  },
  {
    id: 'duotone-sunset',
    label: 'Duotone Sunset',
    category: 'creative',
    values: { duotoneEnabled: true, duotoneDark: '#1e1b4b', duotoneLight: '#f97316', contrast: 15 },
  },
  {
    id: 'duotone-emerald',
    label: 'Duotone Studio',
    category: 'creative',
    values: { duotoneEnabled: true, duotoneDark: '#0f172a', duotoneLight: '#10b981', contrast: 12 },
  },
  {
    id: 'color-pop-red',
    label: 'Color Pop Red',
    category: 'creative',
    values: { colorPopEnabled: true, colorPopHue: 0, colorPopTolerance: 32, contrast: 12 },
  },
] as const;

export function hasActivePixelFilters(config: Partial<ImageFilterConfig> | null | undefined): boolean {
  if (!config) return false;
  return (
    (config.brightness ?? 0) !== 0 ||
    (config.contrast ?? 0) !== 0 ||
    (config.saturation ?? 0) !== 0 ||
    (config.grayscale ?? 0) !== 0 ||
    (config.sepia ?? 0) !== 0 ||
    (config.invert ?? 0) !== 0 ||
    (config.warmth ?? 0) !== 0 ||
    (config.blur ?? 0) > 0 ||
    (config.sharpen ?? 0) > 0 ||
    (config.exposure ?? 0) !== 0 ||
    (config.vibrance ?? 0) !== 0 ||
    (config.tint ?? 0) !== 0 ||
    (config.highlights ?? 0) !== 0 ||
    (config.shadows ?? 0) !== 0 ||
    (config.whites ?? 0) !== 0 ||
    (config.blacks ?? 0) !== 0 ||
    (config.gamma ?? 0) !== 0 ||
    (config.hue ?? 0) !== 0 ||
    (config.clarity ?? 0) !== 0 ||
    (config.noiseReduction ?? 0) > 0 ||
    (config.blackAndWhite ?? 0) > 0 ||
    (config.colorBalanceR ?? 0) !== 0 ||
    (config.colorBalanceG ?? 0) !== 0 ||
    (config.colorBalanceB ?? 0) !== 0 ||
    (config.vignette ?? 0) > 0 ||
    (config.motionBlur ?? 0) > 0 ||
    (config.filmGrain ?? 0) > 0 ||
    (config.pixelate ?? 0) > 1 ||
    ((config.posterize ?? 0) >= 2 && (config.posterize ?? 0) <= 16) ||
    Boolean(config.duotoneEnabled) ||
    Boolean(config.colorPopEnabled) ||
    (config.backgroundBlur ?? 0) > 0
  );
}

function clampByte(value: number): number {
  return value < 0 ? 0 : value > 255 ? 255 : Math.round(value);
}

function parseHexRgb(hex: string | undefined, fallback: [number, number, number]): [number, number, number] {
  if (!hex) return fallback;
  const clean = hex.trim().replace(/^#/, '');
  if (/^[\da-f]{3}$/i.test(clean)) {
    return [
      parseInt(clean[0] + clean[0], 16),
      parseInt(clean[1] + clean[1], 16),
      parseInt(clean[2] + clean[2], 16),
    ];
  }
  if (/^[\da-f]{6}$/i.test(clean)) {
    return [
      parseInt(clean.slice(0, 2), 16),
      parseInt(clean.slice(2, 4), 16),
      parseInt(clean.slice(4, 6), 16),
    ];
  }
  return fallback;
}

function rgbToHueDegrees(r: number, g: number, b: number): { hue: number; sat: number } {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const delta = max - min;
  if (delta < 0.0001) return { hue: 0, sat: 0 };
  let h: number;
  if (max === rn) h = ((gn - bn) / delta) % 6;
  else if (max === gn) h = (bn - rn) / delta + 2;
  else h = (rn - gn) / delta + 4;
  h *= 60;
  if (h < 0) h += 360;
  const sat = max === 0 ? 0 : delta / max;
  return { hue: h, sat };
}

function hueDistanceDegrees(a: number, b: number): number {
  const diff = Math.abs(a - b) % 360;
  return diff > 180 ? 360 - diff : diff;
}

function separableBoxBlur(
  source: Uint8ClampedArray,
  width: number,
  height: number,
  radius: number,
): Uint8ClampedArray {
  const r = Math.min(20, Math.max(1, Math.round(radius)));
  const horiz = new Uint8ClampedArray(source.length);
  const vert = new Uint8ClampedArray(source.length);

  for (let y = 0; y < height; y += 1) {
    const rowOffset = y * width;
    for (let x = 0; x < width; x += 1) {
      let sr = 0;
      let sg = 0;
      let sb = 0;
      let sa = 0;
      const xMin = Math.max(0, x - r);
      const xMax = Math.min(width - 1, x + r);
      const count = xMax - xMin + 1;
      for (let kx = xMin; kx <= xMax; kx += 1) {
        const idx = (rowOffset + kx) * 4;
        sr += source[idx];
        sg += source[idx + 1];
        sb += source[idx + 2];
        sa += source[idx + 3];
      }
      const outIdx = (rowOffset + x) * 4;
      horiz[outIdx] = sr / count;
      horiz[outIdx + 1] = sg / count;
      horiz[outIdx + 2] = sb / count;
      horiz[outIdx + 3] = sa / count;
    }
  }

  for (let y = 0; y < height; y += 1) {
    const yMin = Math.max(0, y - r);
    const yMax = Math.min(height - 1, y + r);
    const count = yMax - yMin + 1;
    for (let x = 0; x < width; x += 1) {
      let sr = 0;
      let sg = 0;
      let sb = 0;
      let sa = 0;
      for (let ky = yMin; ky <= yMax; ky += 1) {
        const idx = (ky * width + x) * 4;
        sr += horiz[idx];
        sg += horiz[idx + 1];
        sb += horiz[idx + 2];
        sa += horiz[idx + 3];
      }
      const outIdx = (y * width + x) * 4;
      vert[outIdx] = sr / count;
      vert[outIdx + 1] = sg / count;
      vert[outIdx + 2] = sb / count;
      vert[outIdx + 3] = sa / count;
    }
  }
  return vert;
}

/**
 * Pure pixel-level RGBA image adjustment & creative effects pipeline.
 * Runs identically in main thread or OffscreenCanvas Web Worker.
 */
export function applyPixelFiltersToBuffer(
  sourcePixels: Uint8ClampedArray,
  width: number,
  height: number,
  config: ImageFilterConfig,
): Uint8ClampedArray {
  const out = new Uint8ClampedArray(sourcePixels.length);
  const exposureVal = config.exposure ?? 0;
  const exposureMult = exposureVal !== 0 ? Math.pow(2, (exposureVal / 100) * 1.5) : 1;
  const brightOffset = (config.brightness / 100) * 128;
  const contrastFactor = Math.pow((config.contrast + 100) / 100, 2);
  const satFactor = 1 + config.saturation / 100;
  const vibranceVal = (config.vibrance ?? 0) / 100;
  const grayMix = Math.max(0, Math.min(1, config.grayscale / 100));
  const bwMix = Math.max(0, Math.min(1, (config.blackAndWhite ?? 0) / 100));
  const sepiaMix = Math.max(0, Math.min(1, config.sepia / 100));
  const invertMix = Math.max(0, Math.min(1, config.invert / 100));
  const warmthShift = (config.warmth / 100) * 32;
  const tintShift = ((config.tint ?? 0) / 100) * 28;
  const highlightsShift = (config.highlights ?? 0) / 100;
  const shadowsShift = (config.shadows ?? 0) / 100;
  const whitesShift = ((config.whites ?? 0) / 100) * 60;
  const blacksShift = ((config.blacks ?? 0) / 100) * 60;
  const gammaVal = config.gamma ?? 0;
  const gammaExponent = gammaVal !== 0 ? Math.pow(2, -gammaVal / 100) : 1;
  const hueDeg = config.hue ?? 0;
  const hueRad = (hueDeg * Math.PI) / 180;
  const cosH = Math.cos(hueRad);
  const sinH = Math.sin(hueRad);
  const balR = ((config.colorBalanceR ?? 0) / 100) * 45;
  const balG = ((config.colorBalanceG ?? 0) / 100) * 45;
  const balB = ((config.colorBalanceB ?? 0) / 100) * 45;
  const vignetteStrength = Math.max(0, Math.min(1, (config.vignette ?? 0) / 100));
  const grainStrength = Math.max(0, Math.min(1, (config.filmGrain ?? 0) / 100)) * 42;
  const posterizeLevels =
    config.posterize && config.posterize >= 2 && config.posterize <= 16
      ? Math.round(config.posterize)
      : 0;
  const duotoneEnabled = Boolean(config.duotoneEnabled);
  const duotoneDark = parseHexRgb(config.duotoneDark, [30, 27, 75]);
  const duotoneLight = parseHexRgb(config.duotoneLight, [245, 158, 11]);
  const colorPopEnabled = Boolean(config.colorPopEnabled);
  const colorPopHue = ((config.colorPopHue ?? 0) % 360 + 360) % 360;
  const colorPopTol = Math.max(5, Math.min(90, config.colorPopTolerance ?? 35));

  const halfW = Math.max(1, width / 2);
  const halfH = Math.max(1, height / 2);

  for (let i = 0; i < sourcePixels.length; i += 4) {
    let r = sourcePixels[i];
    let g = sourcePixels[i + 1];
    let b = sourcePixels[i + 2];
    const a = sourcePixels[i + 3];

    // 1. Exposure (EV multiplier)
    if (exposureMult !== 1) {
      r *= exposureMult;
      g *= exposureMult;
      b *= exposureMult;
    }

    // 2. Brightness
    if (brightOffset !== 0) {
      r += brightOffset;
      g += brightOffset;
      b += brightOffset;
    }

    // 3. Contrast
    if (config.contrast !== 0) {
      r = (r - 128) * contrastFactor + 128;
      g = (g - 128) * contrastFactor + 128;
      b = (b - 128) * contrastFactor + 128;
    }

    // 4. Highlights, Shadows, Whites, Blacks tonal curve
    if (highlightsShift !== 0 || shadowsShift !== 0 || whitesShift !== 0 || blacksShift !== 0) {
      const lumNorm = Math.max(0, Math.min(1, (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255));
      const shadowWeight = Math.pow(1 - lumNorm, 2);
      const highlightWeight = Math.pow(lumNorm, 2);
      const blackWeight = Math.pow(1 - lumNorm, 4);
      const whiteWeight = Math.pow(lumNorm, 4);
      const delta =
        (shadowsShift * shadowWeight + highlightsShift * highlightWeight) * 85 +
        blacksShift * blackWeight +
        whitesShift * whiteWeight;
      r += delta;
      g += delta;
      b += delta;
    }

    // 5. Gamma correction
    if (gammaExponent !== 1) {
      r = Math.pow(Math.max(0, Math.min(255, r)) / 255, gammaExponent) * 255;
      g = Math.pow(Math.max(0, Math.min(255, g)) / 255, gammaExponent) * 255;
      b = Math.pow(Math.max(0, Math.min(255, b)) / 255, gammaExponent) * 255;
    }

    // 6. Color Temperature, Tint, & Color Balance
    if (warmthShift !== 0) {
      r += warmthShift;
      g += warmthShift * 0.15;
      b -= warmthShift;
    }
    if (tintShift !== 0) {
      r += tintShift * 0.45;
      g -= tintShift * 0.85;
      b += tintShift * 0.45;
    }
    if (balR !== 0 || balG !== 0 || balB !== 0) {
      r += balR;
      g += balG;
      b += balB;
    }

    // 7. Hue rotation (luminance-preserving matrix)
    if (hueDeg !== 0) {
      const m00 = 0.213 + cosH * 0.787 - sinH * 0.213;
      const m01 = 0.715 - cosH * 0.715 - sinH * 0.715;
      const m02 = 0.072 - cosH * 0.072 + sinH * 0.928;
      const m10 = 0.213 - cosH * 0.213 + sinH * 0.143;
      const m11 = 0.715 + cosH * 0.285 + sinH * 0.140;
      const m12 = 0.072 - cosH * 0.072 - sinH * 0.283;
      const m20 = 0.213 - cosH * 0.213 - sinH * 0.787;
      const m21 = 0.715 - cosH * 0.715 + sinH * 0.715;
      const m22 = 0.072 + cosH * 0.928 + sinH * 0.072;
      const nr = r * m00 + g * m01 + b * m02;
      const ng = r * m10 + g * m11 + b * m12;
      const nb = r * m20 + g * m21 + b * m22;
      r = nr;
      g = ng;
      b = nb;
    }

    // 8. Saturation & Vibrance (boosts less-saturated colors more gently)
    if (config.saturation !== 0) {
      const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      r = lum + (r - lum) * satFactor;
      g = lum + (g - lum) * satFactor;
      b = lum + (b - lum) * satFactor;
    }
    if (vibranceVal !== 0) {
      const maxC = Math.max(r, g, b);
      const avgC = (r + g + b) / 3;
      const satNorm = Math.min(1, Math.abs(maxC - avgC) / 128);
      const boost = vibranceVal * (1 - satNorm) * 1.15;
      const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      r = lum + (r - lum) * (1 + boost);
      g = lum + (g - lum) * (1 + boost);
      b = lum + (b - lum) * (1 + boost);
    }

    // 9. Color Pop (keep target hue saturated, desaturate all other hues)
    if (colorPopEnabled) {
      const { hue, sat } = rgbToHueDegrees(clampByte(r), clampByte(g), clampByte(b));
      const dist = hueDistanceDegrees(hue, colorPopHue);
      if (dist > colorPopTol || sat < 0.12) {
        const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
        const fade = dist <= colorPopTol + 15 && sat >= 0.12
          ? (dist - colorPopTol) / 15
          : 1;
        r = r * (1 - fade) + lum * fade;
        g = g * (1 - fade) + lum * fade;
        b = b * (1 - fade) + lum * fade;
      }
    }

    // 10. Grayscale & High-Contrast Black & White
    if (grayMix > 0) {
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      r = r * (1 - grayMix) + lum * grayMix;
      g = g * (1 - grayMix) + lum * grayMix;
      b = b * (1 - grayMix) + lum * grayMix;
    }
    if (bwMix > 0) {
      const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      // Subtle S-curve contrast for crisp B&W look
      const shaped = Math.max(0, Math.min(255, (lum - 128) * 1.18 + 128));
      r = r * (1 - bwMix) + shaped * bwMix;
      g = g * (1 - bwMix) + shaped * bwMix;
      b = b * (1 - bwMix) + shaped * bwMix;
    }

    // 11. Sepia
    if (sepiaMix > 0) {
      const sr = r * 0.393 + g * 0.769 + b * 0.189;
      const sg = r * 0.349 + g * 0.686 + b * 0.168;
      const sb = r * 0.272 + g * 0.534 + b * 0.131;
      r = r * (1 - sepiaMix) + sr * sepiaMix;
      g = g * (1 - sepiaMix) + sg * sepiaMix;
      b = b * (1 - sepiaMix) + sb * sepiaMix;
    }

    // 12. Duotone gradient map
    if (duotoneEnabled) {
      const t = Math.max(0, Math.min(1, (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255));
      r = duotoneDark[0] + (duotoneLight[0] - duotoneDark[0]) * t;
      g = duotoneDark[1] + (duotoneLight[1] - duotoneDark[1]) * t;
      b = duotoneDark[2] + (duotoneLight[2] - duotoneDark[2]) * t;
    }

    // 13. Posterize
    if (posterizeLevels >= 2) {
      const step = 255 / (posterizeLevels - 1);
      r = Math.round(clampByte(r) / step) * step;
      g = Math.round(clampByte(g) / step) * step;
      b = Math.round(clampByte(b) / step) * step;
    }

    // 14. Invert
    if (invertMix > 0) {
      r = r * (1 - invertMix) + (255 - clampByte(r)) * invertMix;
      g = g * (1 - invertMix) + (255 - clampByte(g)) * invertMix;
      b = b * (1 - invertMix) + (255 - clampByte(b)) * invertMix;
    }

    // 15. Deterministic Film Grain (fast spatial hash — reproducible across previews & exports)
    if (grainStrength > 0) {
      const pIdx = i >> 2;
      const hash = Math.sin(pIdx * 12.9898 + 78.233) * 43758.5453;
      const noise = (hash - Math.floor(hash) - 0.5) * 2 * grainStrength;
      r += noise;
      g += noise;
      b += noise;
    }

    // 16. Radial Vignette
    if (vignetteStrength > 0 && width > 1 && height > 1) {
      const px = (i >> 2) % width;
      const py = Math.floor((i >> 2) / width);
      const dx = (px - halfW) / halfW;
      const dy = (py - halfH) / halfH;
      const distSq = dx * dx + dy * dy;
      const falloff = Math.max(0.12, 1 - distSq * vignetteStrength * 0.68);
      r *= falloff;
      g *= falloff;
      b *= falloff;
    }

    out[i] = clampByte(r);
    out[i + 1] = clampByte(g);
    out[i + 2] = clampByte(b);
    out[i + 3] = a;
  }

  let current: Uint8ClampedArray = out;

  // 17. Pixelate (mosaic block averaging)
  const blockSize = Math.min(40, Math.max(0, Math.round(config.pixelate ?? 0)));
  if (blockSize > 1 && width > 2 && height > 2) {
    const pixelated = new Uint8ClampedArray(current.length);
    for (let by = 0; by < height; by += blockSize) {
      const yEnd = Math.min(height, by + blockSize);
      for (let bx = 0; bx < width; bx += blockSize) {
        const xEnd = Math.min(width, bx + blockSize);
        let sr = 0;
        let sg = 0;
        let sb = 0;
        let sa = 0;
        let count = 0;
        for (let y = by; y < yEnd; y += 1) {
          for (let x = bx; x < xEnd; x += 1) {
            const idx = (y * width + x) * 4;
            sr += current[idx];
            sg += current[idx + 1];
            sb += current[idx + 2];
            sa += current[idx + 3];
            count += 1;
          }
        }
        const ar = clampByte(sr / count);
        const ag = clampByte(sg / count);
        const ab = clampByte(sb / count);
        const aa = clampByte(sa / count);
        for (let y = by; y < yEnd; y += 1) {
          for (let x = bx; x < xEnd; x += 1) {
            const idx = (y * width + x) * 4;
            pixelated[idx] = ar;
            pixelated[idx + 1] = ag;
            pixelated[idx + 2] = ab;
            pixelated[idx + 3] = aa;
          }
        }
      }
    }
    current = pixelated;
  }

  // 18. Noise Reduction (edge-preserving 3x3 bilateral-style blend)
  const nrStrength = Math.max(0, Math.min(1, (config.noiseReduction ?? 0) / 100));
  if (nrStrength > 0 && width > 2 && height > 2) {
    const denoised = new Uint8ClampedArray(current);
    const edgeThreshold = 22 + nrStrength * 38;
    for (let y = 1; y < height - 1; y += 1) {
      for (let x = 1; x < width - 1; x += 1) {
        const cIdx = (y * width + x) * 4;
        const cr = current[cIdx];
        const cg = current[cIdx + 1];
        const cb = current[cIdx + 2];
        let wr = cr;
        let wg = cg;
        let wb = cb;
        let totalW = 1;
        for (let dy = -1; dy <= 1; dy += 1) {
          for (let dx = -1; dx <= 1; dx += 1) {
            if (dx === 0 && dy === 0) continue;
            const nIdx = ((y + dy) * width + (x + dx)) * 4;
            const diff =
              Math.abs(current[nIdx] - cr) +
              Math.abs(current[nIdx + 1] - cg) +
              Math.abs(current[nIdx + 2] - cb);
            if (diff < edgeThreshold) {
              const weight = nrStrength * (1 - diff / edgeThreshold);
              wr += current[nIdx] * weight;
              wg += current[nIdx + 1] * weight;
              wb += current[nIdx + 2] * weight;
              totalW += weight;
            }
          }
        }
        denoised[cIdx] = clampByte(wr / totalW);
        denoised[cIdx + 1] = clampByte(wg / totalW);
        denoised[cIdx + 2] = clampByte(wb / totalW);
      }
    }
    current = denoised;
  }

  // 19. Gaussian Blur (2-pass separable box blur for smooth Gaussian falloff)
  const radius = Math.min(20, Math.max(0, Math.round(config.blur)));
  if (radius > 0 && width > 2 && height > 2) {
    const pass1 = separableBoxBlur(current, width, height, radius);
    current = radius >= 2 ? separableBoxBlur(pass1, width, height, Math.max(1, Math.round(radius * 0.7))) : pass1;
  }

  // 20. Motion Blur (directional kernel along angle)
  const motionRadius = Math.min(24, Math.max(0, Math.round(config.motionBlur ?? 0)));
  if (motionRadius > 0 && width > 2 && height > 2) {
    const angleRad = ((config.motionBlurAngle ?? 0) * Math.PI) / 180;
    const dx = Math.cos(angleRad);
    const dy = Math.sin(angleRad);
    const blurred = new Uint8ClampedArray(current.length);
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        let sr = 0;
        let sg = 0;
        let sb = 0;
        let sa = 0;
        let count = 0;
        for (let step = -motionRadius; step <= motionRadius; step += 1) {
          const sx = Math.max(0, Math.min(width - 1, Math.round(x + dx * step)));
          const sy = Math.max(0, Math.min(height - 1, Math.round(y + dy * step)));
          const idx = (sy * width + sx) * 4;
          sr += current[idx];
          sg += current[idx + 1];
          sb += current[idx + 2];
          sa += current[idx + 3];
          count += 1;
        }
        const outIdx = (y * width + x) * 4;
        blurred[outIdx] = clampByte(sr / count);
        blurred[outIdx + 1] = clampByte(sg / count);
        blurred[outIdx + 2] = clampByte(sb / count);
        blurred[outIdx + 3] = clampByte(sa / count);
      }
    }
    current = blurred;
  }

  // 21. Radial Background Focus Blur (preserves sharp center subject, blurs periphery)
  const bgBlurRadius = Math.min(16, Math.max(0, Math.round(config.backgroundBlur ?? 0)));
  if (bgBlurRadius > 0 && width > 4 && height > 4) {
    const softCopy = separableBoxBlur(current, width, height, bgBlurRadius);
    const focusFrac = Math.max(0.15, Math.min(0.85, (config.backgroundBlurFocus ?? 45) / 100));
    const blended = new Uint8ClampedArray(current.length);
    for (let y = 0; y < height; y += 1) {
      const dy = (y - halfH) / halfH;
      for (let x = 0; x < width; x += 1) {
        const dx = (x - halfW) / halfW;
        const dist = Math.sqrt(dx * dx + dy * dy);
        const t = dist <= focusFrac ? 0 : Math.min(1, (dist - focusFrac) / Math.max(0.15, 1 - focusFrac));
        const idx = (y * width + x) * 4;
        blended[idx] = clampByte(current[idx] * (1 - t) + softCopy[idx] * t);
        blended[idx + 1] = clampByte(current[idx + 1] * (1 - t) + softCopy[idx + 1] * t);
        blended[idx + 2] = clampByte(current[idx + 2] * (1 - t) + softCopy[idx + 2] * t);
        blended[idx + 3] = current[idx + 3];
      }
    }
    current = blended;
  }

  // 22. Clarity (midtone local contrast boost via unsharp mask on wide radius)
  const clarityAmt = (config.clarity ?? 0) / 100;
  if (clarityAmt !== 0 && width > 4 && height > 4) {
    const lowFreq = separableBoxBlur(current, width, height, 3);
    const clarified = new Uint8ClampedArray(current);
    for (let i = 0; i < current.length; i += 4) {
      const lum = (0.2126 * current[i] + 0.7152 * current[i + 1] + 0.0722 * current[i + 2]) / 255;
      // Midtone bell weight peaks at 0.5 luminance
      const midWeight = 4 * lum * (1 - lum);
      const gain = clarityAmt * midWeight * 1.1;
      clarified[i] = clampByte(current[i] + (current[i] - lowFreq[i]) * gain);
      clarified[i + 1] = clampByte(current[i + 1] + (current[i + 1] - lowFreq[i + 1]) * gain);
      clarified[i + 2] = clampByte(current[i + 2] + (current[i + 2] - lowFreq[i + 2]) * gain);
    }
    current = clarified;
  }

  // 23. 3x3 Unsharp-Mask Sharpen Convolution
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
