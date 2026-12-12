import { releaseCanvas } from './imageCanvas';

export type MaskBrushMode = 'erase' | 'restore';
export type MaskGradientType =
  | 'linear-horizontal'
  | 'linear-vertical'
  | 'radial-center'
  | 'radial-vignette';

export interface LayerMaskConfig {
  enabled: boolean;
  inverted: boolean;
  width: number;
  height: number;
  /** Grayscale PNG data URL: white (255) = fully visible, black (0) = hidden */
  maskDataUrl: string;
}

export interface MaskBrushOptions {
  mode: MaskBrushMode;
  size: number; // px in mask space
  hardness: number; // 0..1
  opacity: number; // 0.05..1
}

export const DEFAULT_MASK_BRUSH: MaskBrushOptions = {
  mode: 'erase',
  size: 48,
  hardness: 0.7,
  opacity: 1,
};

export function createBlankMaskCanvas(width: number, height: number, fillWhite = true): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = fillWhite ? '#ffffff' : '#000000';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  return canvas;
}

export function createLayerMaskConfig(width: number, height: number, fillWhite = true): LayerMaskConfig {
  const w = Math.max(1, Math.min(2048, Math.round(width)));
  const h = Math.max(1, Math.min(2048, Math.round(height)));
  const canvas = createBlankMaskCanvas(w, h, fillWhite);
  try {
    return {
      enabled: true,
      inverted: false,
      width: w,
      height: h,
      maskDataUrl: canvas.toDataURL('image/png'),
    };
  } finally {
    releaseCanvas(canvas);
  }
}

function stampMaskDabOnBuffer(
  maskPixels: Uint8ClampedArray,
  width: number,
  height: number,
  cx: number,
  cy: number,
  radius: number,
  hardness: number,
  opacity: number,
  targetVal: number,
): void {
  const minX = Math.max(0, Math.floor(cx - radius));
  const maxX = Math.min(width - 1, Math.ceil(cx + radius));
  const minY = Math.max(0, Math.floor(cy - radius));
  const maxY = Math.min(height - 1, Math.ceil(cy + radius));

  const innerRadius = radius * hardness;
  const featherSpan = Math.max(0.001, radius - innerRadius);

  for (let y = minY; y <= maxY; y += 1) {
    const dy = y - cy;
    for (let x = minX; x <= maxX; x += 1) {
      const dx = x - cx;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist > radius) continue;
      const falloff = dist <= innerRadius ? 1 : Math.max(0, 1 - (dist - innerRadius) / featherSpan);
      const alpha = falloff * opacity;
      const idx = (y * width + x) * 4;
      const current = maskPixels[idx];
      const next = Math.round(current * (1 - alpha) + targetVal * alpha);
      maskPixels[idx] = next;
      maskPixels[idx + 1] = next;
      maskPixels[idx + 2] = next;
      maskPixels[idx + 3] = 255;
    }
  }
}

/**
 * Pure pixel-buffer interpolated brush stroke (mutates maskPixels in place for fast live painting & unit testing).
 * `maskPixels` is an RGBA Uint8ClampedArray where R=G=B holds the visibility weight (0..255).
 */
export function paintMaskStrokeOnBuffer(
  maskPixels: Uint8ClampedArray,
  width: number,
  height: number,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  options: MaskBrushOptions,
): Uint8ClampedArray {
  const radius = Math.max(1, options.size / 2);
  const hardness = Math.max(0, Math.min(1, options.hardness));
  const opacity = Math.max(0.05, Math.min(1, options.opacity));
  const targetVal = options.mode === 'erase' ? 0 : 255;

  const dx = x1 - x0;
  const dy = y1 - y0;
  const dist = Math.sqrt(dx * dx + dy * dy);
  const step = Math.max(1, radius * 0.35);
  const steps = Math.max(1, Math.ceil(dist / step));

  for (let s = 0; s <= steps; s += 1) {
    const t = steps === 0 ? 0 : s / steps;
    stampMaskDabOnBuffer(
      maskPixels,
      width,
      height,
      x0 + dx * t,
      y0 + dy * t,
      radius,
      hardness,
      opacity,
      targetVal,
    );
  }
  return maskPixels;
}

/**
 * Pure pixel-buffer mask inversion (flips hidden and revealed regions).
 */
export function invertMaskBuffer(maskPixels: Uint8ClampedArray): Uint8ClampedArray {
  const out = new Uint8ClampedArray(maskPixels.length);
  for (let i = 0; i < maskPixels.length; i += 4) {
    const v = 255 - maskPixels[i];
    out[i] = v;
    out[i + 1] = v;
    out[i + 2] = v;
    out[i + 3] = 255;
  }
  return out;
}

/**
 * Pure pixel-buffer gradient mask generator.
 */
export function buildGradientMaskBuffer(
  width: number,
  height: number,
  type: MaskGradientType,
): Uint8ClampedArray {
  const out = new Uint8ClampedArray(width * height * 4);
  const cx = width / 2;
  const cy = height / 2;
  const maxDist = Math.max(1, Math.sqrt(cx * cx + cy * cy));

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      let t: number;
      if (type === 'linear-horizontal') {
        t = width > 1 ? 1 - x / (width - 1) : 1;
      } else if (type === 'linear-vertical') {
        t = height > 1 ? 1 - y / (height - 1) : 1;
      } else if (type === 'radial-center') {
        const d = Math.sqrt((x - cx) ** 2 + (y - cy) ** 2) / (Math.min(cx, cy) || 1);
        t = Math.max(0, Math.min(1, 1 - d));
      } else {
        const d = Math.sqrt((x - cx) ** 2 + (y - cy) ** 2) / maxDist;
        t = Math.max(0, Math.min(1, 1 - Math.pow(d, 1.8)));
      }
      const v = Math.round(t * 255);
      const idx = (y * width + x) * 4;
      out[idx] = v;
      out[idx + 1] = v;
      out[idx + 2] = v;
      out[idx + 3] = 255;
    }
  }
  return out;
}

/**
 * Non-destructively applies a grayscale alpha mask buffer onto a source RGBA image buffer.
 * Does NOT mutate sourcePixels. Supports red rubylith preview overlay.
 */
export function compositeImageBufferWithMask(
  sourcePixels: Uint8ClampedArray,
  maskPixels: Uint8ClampedArray,
  width: number,
  height: number,
  previewOverlay = false,
): Uint8ClampedArray {
  const expectedLen = Math.min(width * height * 4, sourcePixels.length, maskPixels.length);
  const out = new Uint8ClampedArray(sourcePixels.length);

  for (let i = 0; i < expectedLen; i += 4) {
    const visibility = maskPixels[i] / 255;
    const srcR = sourcePixels[i];
    const srcG = sourcePixels[i + 1];
    const srcB = sourcePixels[i + 2];
    const srcA = sourcePixels[i + 3];

    if (previewOverlay) {
      const hidden = 1 - visibility;
      out[i] = Math.min(255, Math.round(srcR * (1 - hidden * 0.45) + 239 * hidden * 0.45));
      out[i + 1] = Math.round(srcG * (1 - hidden * 0.55));
      out[i + 2] = Math.round(srcB * (1 - hidden * 0.55));
      out[i + 3] = srcA;
    } else {
      out[i] = srcR;
      out[i + 1] = srcG;
      out[i + 2] = srcB;
      out[i + 3] = Math.round(srcA * visibility);
    }
  }
  return out;
}

export async function loadMaskDataUrlToCanvas(
  maskDataUrl: string,
  targetW: number,
  targetH: number,
): Promise<HTMLCanvasElement> {
  const canvas = createBlankMaskCanvas(targetW, targetH, true);
  const ctx = canvas.getContext('2d');
  if (!ctx || !maskDataUrl.startsWith('data:image/png;base64,')) return canvas;

  await new Promise<void>((resolve) => {
    const img = new Image();
    img.onload = () => {
      ctx.clearRect(0, 0, targetW, targetH);
      ctx.drawImage(img, 0, 0, targetW, targetH);
      resolve();
    };
    img.onerror = () => resolve();
    img.src = maskDataUrl;
  });
  return canvas;
}

export function generateGradientMaskDataUrl(
  width: number,
  height: number,
  type: MaskGradientType,
): string {
  const w = Math.max(1, Math.min(2048, Math.round(width)));
  const h = Math.max(1, Math.min(2048, Math.round(height)));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  try {
    const ctx = canvas.getContext('2d');
    if (!ctx) return '';
    const imgData = ctx.createImageData(w, h);
    imgData.data.set(buildGradientMaskBuffer(w, h, type));
    ctx.putImageData(imgData, 0, 0);
    return canvas.toDataURL('image/png');
  } finally {
    releaseCanvas(canvas);
  }
}

export async function invertMaskDataUrl(
  maskDataUrl: string,
  width: number,
  height: number,
): Promise<string> {
  const canvas = await loadMaskDataUrlToCanvas(maskDataUrl, width, height);
  try {
    const ctx = canvas.getContext('2d');
    if (!ctx) return maskDataUrl;
    const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    imgData.data.set(invertMaskBuffer(imgData.data));
    ctx.putImageData(imgData, 0, 0);
    return canvas.toDataURL('image/png');
  } finally {
    releaseCanvas(canvas);
  }
}

export function paintMaskStrokeOnCanvas(
  maskCanvas: HTMLCanvasElement,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  options: MaskBrushOptions,
): void {
  const ctx = maskCanvas.getContext('2d');
  if (!ctx) return;
  const radius = Math.max(1, options.size / 2);
  const hardness = Math.max(0, Math.min(1, options.hardness));
  const opacity = Math.max(0.05, Math.min(1, options.opacity));
  const rgb = options.mode === 'erase' ? '0,0,0' : '255,255,255';

  const dx = x1 - x0;
  const dy = y1 - y0;
  const dist = Math.sqrt(dx * dx + dy * dy);
  const step = Math.max(1, radius * 0.35);
  const steps = Math.max(1, Math.ceil(dist / step));

  ctx.save();
  for (let s = 0; s <= steps; s += 1) {
    const t = steps === 0 ? 0 : s / steps;
    const x = x0 + dx * t;
    const y = y0 + dy * t;
    const grad = ctx.createRadialGradient(x, y, radius * hardness * 0.95, x, y, radius);
    grad.addColorStop(0, `rgba(${rgb},${opacity})`);
    grad.addColorStop(1, `rgba(${rgb},0)`);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
