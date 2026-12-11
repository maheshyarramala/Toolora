import QRCode from 'qrcode';
import jsQR from 'jsqr';
import { validateSingleFile } from '../fileValidationService';
import { evaluateWcagContrast, parseColorString } from '../design/colorService';
import type { FileValidationRule } from '../../types/engine';

export type QrErrorCorrectionLevel = 'L' | 'M' | 'Q' | 'H';

export interface QrRenderOptions {
  width: number;
  margin: number;
  errorCorrectionLevel: QrErrorCorrectionLevel;
  darkColor: string;
  lightColor: string;
}

export const DEFAULT_QR_OPTIONS: QrRenderOptions = {
  width: 320,
  margin: 2,
  errorCorrectionLevel: 'M',
  darkColor: '#0F172A',
  lightColor: '#FFFFFF',
};

export const QR_IMAGE_VALIDATION_RULES: FileValidationRule = {
  allowedExtensions: ['.png', '.jpg', '.jpeg', '.webp', '.gif'],
  allowedMimeTypes: ['image/png', 'image/jpeg', 'image/webp', 'image/gif'],
  maxFileSizeBytes: 15 * 1024 * 1024,
  allowEmptyFiles: false,
  verifySignature: true,
};

function sanitizeHexForQr(color: string, fallback: string): string {
  const parsed = parseColorString(color);
  if (!parsed) return fallback;
  const r = Math.round(parsed.r).toString(16).padStart(2, '0');
  const g = Math.round(parsed.g).toString(16).padStart(2, '0');
  const b = Math.round(parsed.b).toString(16).padStart(2, '0');
  return `#${r}${g}${b}`.toUpperCase();
}

export function getQrContrastRatio(darkColor: string, lightColor: string): number {
  const fg = parseColorString(darkColor) ?? { r: 15, g: 23, b: 42, a: 1 };
  const bg = parseColorString(lightColor) ?? { r: 255, g: 255, b: 255, a: 1 };
  return evaluateWcagContrast(fg, bg).ratio;
}

// ---------------------------------------------------------------------------
// QR Payload Builders
// ---------------------------------------------------------------------------

export function buildEmailQrPayload(params: {
  to: string;
  subject?: string;
  body?: string;
}): { valid: boolean; payload: string; error?: string } {
  const to = params.to.trim();
  if (!to || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) {
    return { valid: false, payload: '', error: 'Please enter a valid recipient email address.' };
  }
  const query = new URLSearchParams();
  if (params.subject?.trim()) query.set('subject', params.subject.trim());
  if (params.body?.trim()) query.set('body', params.body.trim());
  const qs = query.toString();
  return { valid: true, payload: qs ? `mailto:${to}?${qs}` : `mailto:${to}` };
}

export function buildPhoneQrPayload(phone: string): {
  valid: boolean;
  payload: string;
  error?: string;
} {
  const cleaned = phone.trim().replace(/[\s()-]+/g, '');
  if (!cleaned || !/^\+?\d{3,20}$/.test(cleaned)) {
    return {
      valid: false,
      payload: '',
      error: 'Please enter a valid phone number (digits with optional leading +).',
    };
  }
  return { valid: true, payload: `tel:${cleaned}` };
}

export function buildSmsQrPayload(params: {
  phone: string;
  message?: string;
}): { valid: boolean; payload: string; error?: string } {
  const cleaned = params.phone.trim().replace(/[\s()-]+/g, '');
  if (!cleaned || !/^\+?\d{3,20}$/.test(cleaned)) {
    return {
      valid: false,
      payload: '',
      error: 'Please enter a valid phone number for SMS.',
    };
  }
  const msg = (params.message ?? '').trim();
  return { valid: true, payload: `SMSTO:${cleaned}:${msg}` };
}

/**
 * Escapes special ZXing Wi-Fi QR characters: \ ; , : "
 */
export function escapeWifiQrField(value: string): string {
  return value.replace(/([\\;,:"])/g, '\\$1');
}

export type WifiSecurityType = 'WPA' | 'WEP' | 'nopass';

export interface WifiQrInput {
  ssid: string;
  security: WifiSecurityType;
  password: string;
  hidden: boolean;
}

export function buildWifiQrPayload(input: WifiQrInput): {
  valid: boolean;
  payload: string;
  error?: string;
} {
  const ssid = input.ssid.trim();
  if (!ssid) {
    return { valid: false, payload: '', error: 'Network name (SSID) is required.' };
  }
  if (ssid.length > 64) {
    return { valid: false, payload: '', error: 'SSID must be 64 characters or fewer.' };
  }
  if (input.security !== 'nopass' && input.password.length === 0) {
    return {
      valid: false,
      payload: '',
      error: `A password is required for ${input.security === 'WPA' ? 'WPA/WPA2/WPA3' : 'WEP'} networks.`,
    };
  }

  const escapedSsid = escapeWifiQrField(ssid);
  const escapedPass = input.security === 'nopass' ? '' : escapeWifiQrField(input.password);
  const parts = [`T:${input.security}`, `S:${escapedSsid}`];
  if (input.security !== 'nopass') {
    parts.push(`P:${escapedPass}`);
  }
  if (input.hidden) {
    parts.push('H:true');
  }
  return {
    valid: true,
    payload: `WIFI:${parts.join(';')};;`,
  };
}

function escapeVCardValue(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\r\n|\r|\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,');
}

export interface VCardInput {
  firstName: string;
  lastName: string;
  organization: string;
  title: string;
  phone: string;
  email: string;
  website: string;
  address: string;
  note: string;
}

export function buildVCardQrPayload(input: VCardInput): {
  valid: boolean;
  payload: string;
  error?: string;
} {
  const first = input.firstName.trim();
  const last = input.lastName.trim();
  const org = input.organization.trim();

  if (!first && !last && !org) {
    return {
      valid: false,
      payload: '',
      error: 'Enter at least a first name, last name, or organization to build a vCard.',
    };
  }

  const fullName = [first, last].filter(Boolean).join(' ') || org;
  const lines: string[] = [
    'BEGIN:VCARD',
    'VERSION:3.0',
    `N:${escapeVCardValue(last)};${escapeVCardValue(first)};;;`,
    `FN:${escapeVCardValue(fullName)}`,
  ];

  if (org) lines.push(`ORG:${escapeVCardValue(org)}`);
  if (input.title.trim()) lines.push(`TITLE:${escapeVCardValue(input.title.trim())}`);
  if (input.phone.trim()) lines.push(`TEL;TYPE=CELL:${escapeVCardValue(input.phone.trim())}`);
  if (input.email.trim()) lines.push(`EMAIL:${escapeVCardValue(input.email.trim())}`);
  if (input.website.trim()) lines.push(`URL:${escapeVCardValue(input.website.trim())}`);
  if (input.address.trim()) {
    lines.push(`ADR;TYPE=WORK:;;${escapeVCardValue(input.address.trim())};;;;`);
  }
  if (input.note.trim()) lines.push(`NOTE:${escapeVCardValue(input.note.trim())}`);
  lines.push('END:VCARD');

  return { valid: true, payload: lines.join('\n') };
}

// ---------------------------------------------------------------------------
// QR Rendering & Decoding
// ---------------------------------------------------------------------------

export async function generateQrDataUrl(
  payload: string,
  options: QrRenderOptions = DEFAULT_QR_OPTIONS,
): Promise<string> {
  if (!payload) {
    throw new Error('Cannot generate a QR code for an empty payload.');
  }
  const width = Math.min(1024, Math.max(128, Math.round(options.width)));
  const margin = Math.min(10, Math.max(0, Math.round(options.margin)));
  return QRCode.toDataURL(payload, {
    width,
    margin,
    errorCorrectionLevel: options.errorCorrectionLevel,
    color: {
      dark: sanitizeHexForQr(options.darkColor, '#0F172A'),
      light: sanitizeHexForQr(options.lightColor, '#FFFFFF'),
    },
  });
}

export async function generateQrSvgString(
  payload: string,
  options: QrRenderOptions = DEFAULT_QR_OPTIONS,
): Promise<string> {
  if (!payload) {
    throw new Error('Cannot generate a QR SVG for an empty payload.');
  }
  const width = Math.min(1024, Math.max(128, Math.round(options.width)));
  const margin = Math.min(10, Math.max(0, Math.round(options.margin)));
  return QRCode.toString(payload, {
    type: 'svg',
    width,
    margin,
    errorCorrectionLevel: options.errorCorrectionLevel,
    color: {
      dark: sanitizeHexForQr(options.darkColor, '#0F172A'),
      light: sanitizeHexForQr(options.lightColor, '#FFFFFF'),
    },
  });
}

export function decodeQrFromImageData(
  data: Uint8ClampedArray,
  width: number,
  height: number,
): string | null {
  if (width <= 0 || height <= 0 || data.length < width * height * 4) {
    return null;
  }
  const result = jsQR(data, width, height, { inversionAttempts: 'attemptBoth' });
  return result?.data ?? null;
}

export async function decodeQrFromImageFile(file: File): Promise<{
  ok: boolean;
  value?: string;
  error?: string;
}> {
  const validation = await validateSingleFile(file, QR_IMAGE_VALIDATION_RULES);
  if (!validation.valid) {
    return {
      ok: false,
      error: validation.errors[0]?.message ?? 'Invalid image file selected.',
    };
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not decode the selected image file.'));
      el.src = objectUrl;
    });

    const maxDim = 2048;
    const scale = Math.min(1, maxDim / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
    const width = Math.max(1, Math.round((img.naturalWidth || img.width) * scale));
    const height = Math.max(1, Math.round((img.naturalHeight || img.height) * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) {
      return { ok: false, error: 'Canvas 2D context is not available in this browser.' };
    }
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);

    const imageData = ctx.getImageData(0, 0, width, height);
    const decoded = decodeQrFromImageData(imageData.data, width, height);

    // Release canvas backing buffer promptly
    canvas.width = 0;
    canvas.height = 0;

    if (!decoded) {
      return {
        ok: false,
        error:
          'No QR code could be detected in this image. Ensure the QR code is sharp, well-lit, and has a clear quiet zone border.',
      };
    }
    return { ok: true, value: decoded };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Unable to scan QR code from this image.',
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export type DecodedPayloadKind =
  | 'url'
  | 'unsafe-scheme'
  | 'wifi'
  | 'vcard'
  | 'email'
  | 'phone'
  | 'text';

export interface DecodedPayloadClassification {
  kind: DecodedPayloadKind;
  label: string;
  safeHref?: string;
  warning?: string;
}

export function classifyDecodedPayload(rawValue: string): DecodedPayloadClassification {
  const trimmed = rawValue.trim();
  const lower = trimmed.toLowerCase();

  if (
    lower.startsWith('javascript:') ||
    lower.startsWith('data:') ||
    lower.startsWith('vbscript:')
  ) {
    return {
      kind: 'unsafe-scheme',
      label: 'Unsafe URI Scheme Blocked',
      warning:
        'This QR code contains an executable or non-web URI scheme. It is displayed strictly as plain text and is never opened automatically.',
    };
  }

  if (lower.startsWith('http://') || lower.startsWith('https://')) {
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
        return {
          kind: 'url',
          label: 'Web Link (URL)',
          safeHref: parsed.toString(),
          warning:
            'Inspect the destination domain carefully before opening any scanned link.',
        };
      }
    } catch {
      // Fall through to plain text
    }
  }

  if (trimmed.startsWith('WIFI:')) {
    return { kind: 'wifi', label: 'Wi-Fi Configuration' };
  }
  if (trimmed.toUpperCase().startsWith('BEGIN:VCARD')) {
    return { kind: 'vcard', label: 'vCard Contact' };
  }
  if (lower.startsWith('mailto:')) {
    return { kind: 'email', label: 'Email Link' };
  }
  if (lower.startsWith('tel:') || lower.startsWith('smsto:')) {
    return { kind: 'phone', label: 'Phone / SMS' };
  }

  return { kind: 'text', label: 'Plain Text' };
}

// ---------------------------------------------------------------------------
// Barcode Validation & GS1 Check-Digit Math (#88)
// ---------------------------------------------------------------------------

export type BarcodeFormat = 'CODE128' | 'EAN13' | 'EAN8' | 'UPC' | 'CODE39' | 'ITF14';

export interface BarcodeFormatInfo {
  format: BarcodeFormat;
  label: string;
  example: string;
  ruleSummary: string;
}

export const BARCODE_FORMATS: BarcodeFormatInfo[] = [
  {
    format: 'CODE128',
    label: 'Code 128',
    example: 'TOOLORA-2026',
    ruleSummary: 'Printable ASCII characters (1–80 chars). Ideal for shipping, inventory, and SKUs.',
  },
  {
    format: 'EAN13',
    label: 'EAN-13',
    example: '4006381333931',
    ruleSummary: '12 digits (check digit auto-computed) or 13 digits with valid GS1 check digit.',
  },
  {
    format: 'EAN8',
    label: 'EAN-8',
    example: '96385074',
    ruleSummary: '7 digits (check digit auto-computed) or 8 digits with valid GS1 check digit.',
  },
  {
    format: 'UPC',
    label: 'UPC-A',
    example: '036000291452',
    ruleSummary: '11 digits (check digit auto-computed) or 12 digits with valid GS1 check digit.',
  },
  {
    format: 'CODE39',
    label: 'Code 39',
    example: 'ITEM-042A',
    ruleSummary: 'Uppercase A–Z, 0–9, space, and - . $ / + % (1–43 chars).',
  },
  {
    format: 'ITF14',
    label: 'ITF-14',
    example: '10012345678902',
    ruleSummary: '13 digits (check digit auto-computed) or 14 digits with valid GS1 check digit.',
  },
];

/**
 * Computes the standard GS1 Mod-10 check digit (used by EAN-13, EAN-8, UPC-A, and ITF-14).
 * Weights alternate 3, 1, 3, 1... moving from the rightmost data digit to the leftmost.
 */
export function computeGs1CheckDigit(dataDigits: string): number {
  let sum = 0;
  for (let i = 0; i < dataDigits.length; i += 1) {
    const digit = Number(dataDigits[dataDigits.length - 1 - i]);
    const weight = i % 2 === 0 ? 3 : 1;
    sum += digit * weight;
  }
  return (10 - (sum % 10)) % 10;
}

export interface BarcodeValidationResult {
  valid: boolean;
  normalizedValue: string;
  checkDigit?: number;
  autoCompletedCheckDigit?: boolean;
  error?: string;
}

function validateGs1FixedLength(
  rawValue: string,
  dataLength: number,
  formatLabel: string,
): BarcodeValidationResult {
  const digits = rawValue.trim();
  if (!/^\d+$/.test(digits)) {
    return {
      valid: false,
      normalizedValue: '',
      error: `${formatLabel} accepts numeric digits (0–9) only.`,
    };
  }
  if (digits.length === dataLength) {
    const checkDigit = computeGs1CheckDigit(digits);
    return {
      valid: true,
      normalizedValue: `${digits}${checkDigit}`,
      checkDigit,
      autoCompletedCheckDigit: true,
    };
  }
  if (digits.length === dataLength + 1) {
    const expected = computeGs1CheckDigit(digits.slice(0, dataLength));
    const provided = Number(digits[dataLength]);
    if (provided !== expected) {
      return {
        valid: false,
        normalizedValue: '',
        error: `Invalid ${formatLabel} check digit: got ${provided}, expected ${expected} (try ${digits.slice(0, dataLength)}${expected}).`,
      };
    }
    return {
      valid: true,
      normalizedValue: digits,
      checkDigit: expected,
      autoCompletedCheckDigit: false,
    };
  }
  return {
    valid: false,
    normalizedValue: '',
    error: `${formatLabel} requires ${dataLength} digits (auto check digit) or ${dataLength + 1} digits. You entered ${digits.length}.`,
  };
}

export function validateBarcodeInput(
  format: BarcodeFormat,
  rawValue: string,
): BarcodeValidationResult {
  const trimmed = rawValue.trim();
  if (!trimmed) {
    return { valid: false, normalizedValue: '', error: 'Enter a barcode value to encode.' };
  }

  switch (format) {
    case 'EAN13':
      return validateGs1FixedLength(trimmed, 12, 'EAN-13');
    case 'EAN8':
      return validateGs1FixedLength(trimmed, 7, 'EAN-8');
    case 'UPC':
      return validateGs1FixedLength(trimmed, 11, 'UPC-A');
    case 'ITF14':
      return validateGs1FixedLength(trimmed, 13, 'ITF-14');
    case 'CODE39': {
      const upper = trimmed.toUpperCase();
      if (upper.length > 43) {
        return {
          valid: false,
          normalizedValue: '',
          error: 'Code 39 values must be 43 characters or fewer.',
        };
      }
      if (!/^[0-9A-Z \-.$/+%]+$/.test(upper)) {
        return {
          valid: false,
          normalizedValue: '',
          error: 'Code 39 supports only A–Z, 0–9, space, and - . $ / + %.',
        };
      }
      return { valid: true, normalizedValue: upper };
    }
    case 'CODE128': {
      if (trimmed.length > 80) {
        return {
          valid: false,
          normalizedValue: '',
          error: 'Code 128 values must be 80 characters or fewer for reliable scanning.',
        };
      }
      if (!/^[\x20-\x7E]+$/.test(trimmed)) {
        return {
          valid: false,
          normalizedValue: '',
          error: 'Code 128 accepts standard printable ASCII characters only.',
        };
      }
      return { valid: true, normalizedValue: trimmed };
    }
  }
}
