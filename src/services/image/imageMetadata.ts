import exifr from 'exifr';
import { detectMimeFromSignature, formatFileSize, readFileAsArrayBuffer } from '../fileService';
import {
  createManagedCanvas,
  exportCanvasImage,
  fillCanvasBackgroundIfOpaque,
  releaseCanvas,
  type EncodedCanvasResult,
} from './imageCanvas';
import { loadImageSource } from './imageLoader';
import type { SupportedExportMime } from './imageValidation';

export interface ImageMetadataReport {
  fileName: string;
  format: string;
  mimeType: string;
  sizeBytes: number;
  formattedSize: string;
  width: number;
  height: number;
  aspectRatio: string;
  megapixels: string;
  hasTransparency: boolean;
  colorSpace: string | null;
  cameraMake: string | null;
  cameraModel: string | null;
  lensModel: string | null;
  captureDate: string | null;
  orientation: string | null;
  exposureTime: string | null;
  fNumber: string | null;
  iso: string | null;
  focalLength: string | null;
  software: string | null;
  gpsCoordinates: string | null;
  hasExifData: boolean;
}

function gcd(a: number, b: number): number {
  let x = Math.abs(Math.round(a));
  let y = Math.abs(Math.round(b));
  while (y !== 0) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x || 1;
}

export function formatAspectRatio(width: number, height: number): string {
  if (width <= 0 || height <= 0) return 'Unknown';
  const divisor = gcd(width, height);
  const rw = Math.round(width / divisor);
  const rh = Math.round(height / divisor);
  if (rw > 40 || rh > 40) {
    return `${(width / height).toFixed(2)}:1`;
  }
  return `${rw}:${rh}`;
}

function sanitizeMetaText(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value.toISOString();
  }
  const raw = String(value);
  let cleaned = '';
  for (let i = 0; i < raw.length; i += 1) {
    const code = raw.charCodeAt(i);
    if (code >= 32 && code !== 127) {
      cleaned += raw[i];
    }
  }
  const str = cleaned.trim();
  return str.length > 0 ? str.slice(0, 240) : null;
}

function formatExposureTime(seconds: unknown): string | null {
  if (typeof seconds !== 'number' || !Number.isFinite(seconds) || seconds <= 0) return null;
  if (seconds >= 1) return `${seconds.toFixed(1)}s`;
  return `1/${Math.round(1 / seconds)}s`;
}

function detectAlphaPresence(drawable: CanvasImageSource, width: number, height: number): boolean {
  try {
    const sampleScale = Math.min(1, 128 / Math.max(width, height));
    const sw = Math.max(1, Math.round(width * sampleScale));
    const sh = Math.max(1, Math.round(height * sampleScale));
    const { canvas, ctx } = createManagedCanvas(sw, sh);
    try {
      ctx.drawImage(drawable, 0, 0, sw, sh);
      const pixels = ctx.getImageData(0, 0, sw, sh).data;
      for (let i = 3; i < pixels.length; i += 4) {
        if (pixels[i] < 255) return true;
      }
      return false;
    } finally {
      releaseCanvas(canvas);
    }
  } catch {
    return false;
  }
}

/**
 * Tool 22: Extracts honest image properties and genuine EXIF metadata when present.
 * Never invents missing metadata fields.
 */
export async function inspectImageMetadata(file: File): Promise<ImageMetadataReport> {
  const buffer = await readFileAsArrayBuffer(file);
  const bytes = new Uint8Array(buffer);
  const sig = detectMimeFromSignature(bytes.subarray(0, 32));
  const loaded = await loadImageSource(file);

  const width = loaded.width;
  const height = loaded.height;
  let hasTransparency: boolean;
  try {
    hasTransparency = detectAlphaPresence(loaded.drawable, width, height);
  } finally {
    loaded.dispose();
  }

  let rawExif: Record<string, unknown> | null = null;
  try {
    const parsed = await exifr.parse(buffer, {
      tiff: true,
      exif: true,
      gps: true,
    });
    if (parsed && typeof parsed === 'object') {
      rawExif = parsed as Record<string, unknown>;
    }
  } catch {
    rawExif = null;
  }

  const lat = typeof rawExif?.latitude === 'number' ? rawExif.latitude : null;
  const lon = typeof rawExif?.longitude === 'number' ? rawExif.longitude : null;
  const gpsCoordinates =
    lat !== null && lon !== null && Number.isFinite(lat) && Number.isFinite(lon)
      ? `${lat.toFixed(5)}, ${lon.toFixed(5)}`
      : null;

  const colorSpaceVal = rawExif?.ColorSpace;
  const colorSpace =
    colorSpaceVal === 1
      ? 'sRGB'
      : colorSpaceVal === 65535
        ? 'Uncalibrated'
        : sanitizeMetaText(colorSpaceVal);

  const cameraMake = sanitizeMetaText(rawExif?.Make);
  const cameraModel = sanitizeMetaText(rawExif?.Model);
  const lensModel = sanitizeMetaText(rawExif?.LensModel);
  const captureDate = sanitizeMetaText(rawExif?.DateTimeOriginal ?? rawExif?.CreateDate ?? rawExif?.ModifyDate);
  const orientation = sanitizeMetaText(rawExif?.Orientation);
  const exposureTime = formatExposureTime(rawExif?.ExposureTime);
  const fNumber =
    typeof rawExif?.FNumber === 'number' && Number.isFinite(rawExif.FNumber)
      ? `f/${rawExif.FNumber}`
      : null;
  const iso =
    typeof rawExif?.ISO === 'number' && Number.isFinite(rawExif.ISO) ? String(rawExif.ISO) : null;
  const focalLength =
    typeof rawExif?.FocalLength === 'number' && Number.isFinite(rawExif.FocalLength)
      ? `${rawExif.FocalLength} mm`
      : null;
  const software = sanitizeMetaText(rawExif?.Software);

  const hasExifData = Boolean(
    cameraMake ||
      cameraModel ||
      lensModel ||
      captureDate ||
      orientation ||
      exposureTime ||
      fNumber ||
      iso ||
      focalLength ||
      software ||
      gpsCoordinates,
  );

  return {
    fileName: file.name,
    format: sig?.format ?? (file.type ? file.type.split('/')[1]?.toUpperCase() ?? 'IMAGE' : 'IMAGE'),
    mimeType: file.type || sig?.mimeTypes[0] || 'application/octet-stream',
    sizeBytes: file.size,
    formattedSize: formatFileSize(file.size),
    width,
    height,
    aspectRatio: formatAspectRatio(width, height),
    megapixels: ((width * height) / 1_000_000).toFixed(2),
    hasTransparency,
    colorSpace,
    cameraMake,
    cameraModel,
    lensModel,
    captureDate,
    orientation,
    exposureTime,
    fNumber,
    iso,
    focalLength,
    software,
    gpsCoordinates,
    hasExifData,
  };
}

/**
 * Re-encodes image pixels through a clean Canvas so EXIF, GPS, camera, and software headers are stripped.
 */
export async function stripImageMetadata(
  file: Blob,
  outputMime: SupportedExportMime = 'image/jpeg',
  quality = 0.94,
): Promise<EncodedCanvasResult> {
  const loaded = await loadImageSource(file);
  const { canvas, ctx } = createManagedCanvas(loaded.width, loaded.height);
  try {
    fillCanvasBackgroundIfOpaque(ctx, loaded.width, loaded.height, outputMime, '#ffffff');
    ctx.drawImage(loaded.drawable, 0, 0, loaded.width, loaded.height);
    return await exportCanvasImage(canvas, outputMime, quality);
  } finally {
    loaded.dispose();
    releaseCanvas(canvas);
  }
}
