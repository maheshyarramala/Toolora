import {
  detectMimeFromSignature,
  readFileAsArrayBuffer,
  readFileAsText,
} from '../fileService';
import { getExtensionForMime, sanitizeSvgText } from './imageValidation';

export interface ImageBase64EncodedResult {
  rawBase64: string;
  dataUri: string;
  mimeType: string;
  byteLength: number;
  base64Length: number;
  htmlImgTag: string;
  cssBackground: string;
}

export interface DecodedBase64ImageResult {
  blob: Blob;
  bytes: Uint8Array;
  mimeType: string;
  format: string;
  extension: string;
  sizeBytes: number;
}

function uint8ArrayToBase64(bytes: Uint8Array): string {
  // Chunk conversion to avoid call-stack overflow on large image buffers
  const chunkSize = 0x8000;
  const parts: string[] = [];
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    let chunkStr = '';
    for (let j = 0; j < slice.length; j += 1) {
      chunkStr += String.fromCharCode(slice[j]);
    }
    parts.push(chunkStr);
  }
  return window.btoa(parts.join(''));
}

function base64ToUint8Array(cleanBase64: string): Uint8Array {
  const binary = window.atob(cleanBase64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

/**
 * Tool 23: Encodes an image file into Base64, Data URI, HTML <img>, and CSS background snippets.
 * Strictly sanitizes SVG inputs before encoding.
 */
export async function encodeImageFileToBase64(file: File): Promise<ImageBase64EncodedResult> {
  const isSvg =
    file.type.toLowerCase() === 'image/svg+xml' || file.name.toLowerCase().endsWith('.svg');

  let bytes: Uint8Array;
  let mimeType: string;

  if (isSvg) {
    const rawSvg = await readFileAsText(file);
    const cleanSvg = sanitizeSvgText(rawSvg);
    bytes = new TextEncoder().encode(cleanSvg);
    mimeType = 'image/svg+xml';
  } else {
    const buffer = await readFileAsArrayBuffer(file);
    bytes = new Uint8Array(buffer);
    const sig = detectMimeFromSignature(bytes.subarray(0, 32));
    mimeType = sig?.mimeTypes[0] || file.type || 'image/png';
  }

  const rawBase64 = uint8ArrayToBase64(bytes);
  const dataUri = `data:${mimeType};base64,${rawBase64}`;

  return {
    rawBase64,
    dataUri,
    mimeType,
    byteLength: bytes.byteLength,
    base64Length: rawBase64.length,
    htmlImgTag: `<img src="${dataUri}" alt="${file.name.replace(/"/g, '&quot;')}" />`,
    cssBackground: `background-image: url("${dataUri}");`,
  };
}

const ALLOWED_DECODED_IMAGE_MIMES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
  'image/bmp',
  'image/avif',
  'image/svg+xml',
]);

/**
 * Tool 24: Validates and decodes a Base64 string or Data URI into a real image Blob.
 * Verifies binary image signatures and sanitizes SVG payloads strictly.
 */
export function decodeBase64ToImage(rawInput: string): DecodedBase64ImageResult {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    throw new Error('Paste a Base64 string or Data URI before decoding.');
  }

  let declaredMime: string | null = null;
  let base64Payload = trimmed;

  const dataUriMatch = /^data:([^;,]+);base64,([\s\S]+)$/i.exec(trimmed);
  if (dataUriMatch) {
    declaredMime = dataUriMatch[1].trim().toLowerCase();
    base64Payload = dataUriMatch[2];
    if (!ALLOWED_DECODED_IMAGE_MIMES.has(declaredMime)) {
      throw new Error(
        `Unsupported Data URI MIME type "${declaredMime}". Supported image types: PNG, JPEG, WebP, GIF, BMP, AVIF, and sanitized SVG.`,
      );
    }
  } else if (/^data:/i.test(trimmed)) {
    throw new Error(
      'Malformed Data URI. Expected format: data:image/png;base64,<encoded-bytes>.',
    );
  }

  // Strip whitespace/line breaks common in wrapped Base64 blocks
  const compact = base64Payload.replace(/\s+/g, '');
  if (!compact || !/^[A-Za-z0-9+/]+={0,2}$/.test(compact) || compact.length % 4 === 1) {
    throw new Error('Input contains invalid Base64 characters or malformed padding.');
  }

  // Pad cleanly if user omitted trailing '='
  const padded = compact.length % 4 === 0 ? compact : compact + '='.repeat(4 - (compact.length % 4));

  let bytes: Uint8Array;
  try {
    bytes = base64ToUint8Array(padded);
  } catch {
    throw new Error('Unable to decode Base64 payload. Check for truncated or corrupted characters.');
  }

  if (bytes.byteLength === 0) {
    throw new Error('Decoded payload is empty (0 bytes).');
  }

  const detected = detectMimeFromSignature(bytes.subarray(0, 32));
  const resolvedMime = detected?.mimeTypes[0] ?? declaredMime;

  if (!resolvedMime || !ALLOWED_DECODED_IMAGE_MIMES.has(resolvedMime)) {
    throw new Error(
      'Decoded bytes do not match a supported image format (PNG, JPEG, WebP, GIF, BMP, AVIF, or SVG).',
    );
  }

  if (resolvedMime === 'image/svg+xml') {
    const rawSvg = new TextDecoder().decode(bytes);
    const cleanSvg = sanitizeSvgText(rawSvg);
    bytes = new TextEncoder().encode(cleanSvg);
  }

  const blob = new Blob([new Uint8Array(bytes)], { type: resolvedMime });
  return {
    blob,
    bytes,
    mimeType: resolvedMime,
    format: detected?.format ?? resolvedMime.split('/')[1]?.toUpperCase() ?? 'IMAGE',
    extension: getExtensionForMime(resolvedMime),
    sizeBytes: blob.size,
  };
}
