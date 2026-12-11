import { createManagedCanvas, releaseCanvas } from './imageCanvas';
import { loadImageSource } from './imageLoader';

export interface ExtractedColorSwatch {
  hex: string;
  rgb: string;
  hsl: string;
  r: number;
  g: number;
  b: number;
  percentage: number;
  textColor: '#ffffff' | '#0f172a';
}

export function rgbToHex(r: number, g: number, b: number): string {
  const toHex = (n: number) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase();
}

export function rgbToHsl(r: number, g: number, b: number): { h: number; s: number; l: number } {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case rn:
        h = (gn - bn) / d + (gn < bn ? 6 : 0);
        break;
      case gn:
        h = (bn - rn) / d + 2;
        break;
      default:
        h = (rn - gn) / d + 4;
    }
    h *= 60;
  }

  return {
    h: Math.round(h),
    s: Math.round(s * 100),
    l: Math.round(l * 100),
  };
}

function getContrastingTextColor(r: number, g: number, b: number): '#ffffff' | '#0f172a' {
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.6 ? '#0f172a' : '#ffffff';
}

function colorDistSq(a: [number, number, number], b: [number, number, number]): number {
  const dr = a[0] - b[0];
  const dg = a[1] - b[1];
  const db = a[2] - b[2];
  return dr * dr + dg * dg + db * db;
}

/**
 * Deterministic K-Means++ color clustering over RGBA pixel buffers.
 * Ignores nearly transparent pixels and returns dominant colors sorted by visual share.
 */
export function extractDominantColorsFromPixels(
  rgba: Uint8ClampedArray,
  paletteSize = 6,
): ExtractedColorSwatch[] {
  const k = Math.max(2, Math.min(12, Math.round(paletteSize)));
  const totalPixels = Math.floor(rgba.length / 4);
  if (totalPixels === 0) return [];

  // Sample up to ~6,000 opaque pixels evenly across the buffer
  const stride = Math.max(1, Math.floor(totalPixels / 6000));
  const samples: Array<[number, number, number]> = [];
  for (let p = 0; p < totalPixels; p += stride) {
    const idx = p * 4;
    if (rgba[idx + 3] < 128) continue;
    samples.push([rgba[idx], rgba[idx + 1], rgba[idx + 2]]);
  }

  if (samples.length === 0) return [];

  // Deduplicate exact colors for fast seeding check
  const uniqueMap = new Map<string, { color: [number, number, number]; count: number }>();
  for (const s of samples) {
    const key = `${s[0]},${s[1]},${s[2]}`;
    const existing = uniqueMap.get(key);
    if (existing) existing.count += 1;
    else uniqueMap.set(key, { color: s, count: 1 });
  }

  if (uniqueMap.size <= k) {
    return Array.from(uniqueMap.values())
      .sort((a, b) => b.count - a.count)
      .map(({ color: [r, g, b], count }) => {
        const hsl = rgbToHsl(r, g, b);
        return {
          hex: rgbToHex(r, g, b),
          rgb: `rgb(${r}, ${g}, ${b})`,
          hsl: `hsl(${hsl.h}, ${hsl.s}%, ${hsl.l}%)`,
          r,
          g,
          b,
          percentage: Math.round((count / samples.length) * 1000) / 10,
          textColor: getContrastingTextColor(r, g, b),
        };
      });
  }

  // Deterministic K-Means++ initialization (pick farthest distinct pixels from existing centroids)
  const centroids: Array<[number, number, number]> = [samples[0]];
  while (centroids.length < k) {
    let bestSample = samples[0];
    let bestDist = -1;
    for (let i = 0; i < samples.length; i += 1) {
      const sample = samples[i];
      let nearest = Infinity;
      for (const c of centroids) {
        const d = colorDistSq(sample, c);
        if (d < nearest) nearest = d;
      }
      if (nearest > bestDist) {
        bestDist = nearest;
        bestSample = sample;
      }
    }
    centroids.push([bestSample[0], bestSample[1], bestSample[2]]);
  }

  const assignments = new Int32Array(samples.length);
  const counts = new Int32Array(k);

  for (let iter = 0; iter < 12; iter += 1) {
    const sumR = new Float64Array(k);
    const sumG = new Float64Array(k);
    const sumB = new Float64Array(k);
    counts.fill(0);

    let changed = false;
    for (let i = 0; i < samples.length; i += 1) {
      const s = samples[i];
      let bestIdx = 0;
      let bestDist = Infinity;
      for (let c = 0; c < k; c += 1) {
        const d = colorDistSq(s, centroids[c]);
        if (d < bestDist) {
          bestDist = d;
          bestIdx = c;
        }
      }
      if (assignments[i] !== bestIdx) {
        assignments[i] = bestIdx;
        changed = true;
      }
      sumR[bestIdx] += s[0];
      sumG[bestIdx] += s[1];
      sumB[bestIdx] += s[2];
      counts[bestIdx] += 1;
    }

    for (let c = 0; c < k; c += 1) {
      if (counts[c] > 0) {
        centroids[c] = [
          Math.round(sumR[c] / counts[c]),
          Math.round(sumG[c] / counts[c]),
          Math.round(sumB[c] / counts[c]),
        ];
      }
    }

    if (!changed) break;
  }

  const swatches: ExtractedColorSwatch[] = [];
  for (let c = 0; c < k; c += 1) {
    if (counts[c] === 0) continue;
    const [r, g, b] = centroids[c];
    const hsl = rgbToHsl(r, g, b);
    swatches.push({
      hex: rgbToHex(r, g, b),
      rgb: `rgb(${r}, ${g}, ${b})`,
      hsl: `hsl(${hsl.h}, ${hsl.s}%, ${hsl.l}%)`,
      r,
      g,
      b,
      percentage: Math.round((counts[c] / samples.length) * 1000) / 10,
      textColor: getContrastingTextColor(r, g, b),
    });
  }

  return swatches.sort((a, b) => b.percentage - a.percentage);
}

/**
 * Tool 20: Loads an image onto a compact analysis canvas and extracts dominant colors.
 */
export async function extractColorsFromImageFile(
  file: Blob,
  paletteSize = 6,
): Promise<{ swatches: ExtractedColorSwatch[]; width: number; height: number }> {
  const loaded = await loadImageSource(file);
  const scale = Math.min(1, 200 / Math.max(loaded.width, loaded.height));
  const sampleW = Math.max(1, Math.round(loaded.width * scale));
  const sampleH = Math.max(1, Math.round(loaded.height * scale));
  const { canvas, ctx } = createManagedCanvas(sampleW, sampleH);

  try {
    ctx.drawImage(loaded.drawable, 0, 0, sampleW, sampleH);
    const data = ctx.getImageData(0, 0, sampleW, sampleH).data;
    const swatches = extractDominantColorsFromPixels(data, paletteSize);
    return { swatches, width: loaded.width, height: loaded.height };
  } finally {
    loaded.dispose();
    releaseCanvas(canvas);
  }
}

export function formatPaletteExport(
  swatches: ExtractedColorSwatch[],
  format: 'css' | 'json',
): string {
  if (format === 'json') {
    return JSON.stringify(
      swatches.map((s, idx) => ({
        name: `color-${idx + 1}`,
        hex: s.hex,
        rgb: s.rgb,
        hsl: s.hsl,
        sharePercent: s.percentage,
      })),
      null,
      2,
    );
  }

  const lines = swatches.map((s, idx) => `  --palette-color-${idx + 1}: ${s.hex}; /* ${s.rgb} (${s.percentage}%) */`);
  return `:root {\n${lines.join('\n')}\n}`;
}
