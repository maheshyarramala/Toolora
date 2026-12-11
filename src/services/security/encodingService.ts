export type EncodingScheme = 'base64' | 'url' | 'html' | 'unicode' | 'hex';
export type EncodingDirection = 'encode' | 'decode';

export interface EncodingOptions {
  base64UrlSafe?: boolean;
  urlFullUri?: boolean;
  htmlEncodeNonAscii?: boolean;
  hexSpaceSeparated?: boolean;
  hexUppercase?: boolean;
}

export interface EncodingTransformResult {
  output: string;
  inputCharCount: number;
  inputUtf8Bytes: number;
  outputCharCount: number;
  outputUtf8Bytes: number;
}

const NAMED_HTML_ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  '#39': "'",
  nbsp: '\u00a0',
  copy: '©',
  reg: '®',
  trade: '™',
  mdash: '—',
  ndash: '–',
  hellip: '…',
  euro: '€',
  pound: '£',
  yen: '¥',
};

function utf8ToBase64(input: string, urlSafe = false): string {
  const bytes = new TextEncoder().encode(input);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  const encoded = btoa(binary);
  if (!urlSafe) return encoded;
  return encoded.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64ToUtf8(input: string): string {
  const cleaned = input.replace(/\s+/g, '');
  if (cleaned.length === 0) return '';

  // Support both standard and URL-safe Base64 alphabet
  if (!/^[A-Za-z0-9+/_-]*={0,2}$/.test(cleaned)) {
    throw new Error('Invalid Base64 input: contains characters outside the Base64 alphabet.');
  }
  const normalized = cleaned.replace(/-/g, '+').replace(/_/g, '/');
  if (normalized.length % 4 === 1) {
    throw new Error('Invalid Base64 length: Base64 strings cannot have length ≡ 1 (mod 4).');
  }
  const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, '=');

  let binary: string;
  try {
    binary = atob(padded);
  } catch {
    throw new Error('Invalid Base64 padding or encoding.');
  }
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    throw new Error('Decoded Base64 bytes are not valid UTF-8 text.');
  }
}

function encodeHtmlEntities(input: string, encodeNonAscii = false): string {
  let out = '';
  for (const ch of input) {
    switch (ch) {
      case '&':
        out += '&amp;';
        break;
      case '<':
        out += '&lt;';
        break;
      case '>':
        out += '&gt;';
        break;
      case '"':
        out += '&quot;';
        break;
      case "'":
        out += '&#39;';
        break;
      default: {
        const cp = ch.codePointAt(0) ?? 0;
        if (encodeNonAscii && cp > 0x7e) {
          out += `&#x${cp.toString(16).toUpperCase()};`;
        } else {
          out += ch;
        }
      }
    }
  }
  return out;
}

/**
 * Pure JavaScript HTML entity decoder—never mounts untrusted input into innerHTML/DOM.
 */
function decodeHtmlEntities(input: string): string {
  return input.replace(/&(#x[0-9a-fA-F]+|#[0-9]+|[a-zA-Z]+);/g, (full, body: string) => {
    if (body.startsWith('#x') || body.startsWith('#X')) {
      const cp = Number.parseInt(body.slice(2), 16);
      if (Number.isInteger(cp) && cp >= 0 && cp <= 0x10ffff) {
        return String.fromCodePoint(cp);
      }
      throw new Error(`Invalid hexadecimal HTML entity "${full}" (code point out of Unicode range).`);
    }
    if (body.startsWith('#')) {
      const cp = Number.parseInt(body.slice(1), 10);
      if (Number.isInteger(cp) && cp >= 0 && cp <= 0x10ffff) {
        return String.fromCodePoint(cp);
      }
      throw new Error(`Invalid numeric HTML entity "${full}" (code point out of Unicode range).`);
    }
    const known = NAMED_HTML_ENTITIES[body] ?? NAMED_HTML_ENTITIES[body.toLowerCase()];
    return known !== undefined ? known : full;
  });
}

function encodeUnicodeEscapes(input: string): string {
  let out = '';
  for (const ch of input) {
    const cp = ch.codePointAt(0) ?? 0;
    if (cp >= 0x20 && cp <= 0x7e && ch !== '\\') {
      out += ch;
    } else if (cp <= 0xffff) {
      out += `\\u${cp.toString(16).padStart(4, '0')}`;
    } else {
      out += `\\u{${cp.toString(16).toUpperCase()}}`;
    }
  }
  return out;
}

function decodeUnicodeEscapes(input: string): string {
  // Detect malformed \u escapes before decoding
  const invalidCheck = input.match(/\\u(?![0-9a-fA-F]{4}|\{[0-9a-fA-F]{1,6}\})/g);
  if (invalidCheck) {
    throw new Error(
      'Malformed Unicode escape sequence detected. Use \\uXXXX (4 hex digits) or \\u{X...} (1–6 hex digits).',
    );
  }

  return input
    .replace(/\\u\{([0-9a-fA-F]{1,6})\}/g, (full, hex: string) => {
      const cp = Number.parseInt(hex, 16);
      if (cp > 0x10ffff) {
        throw new Error(`Unicode escape "${full}" exceeds maximum Unicode code point U+10FFFF.`);
      }
      return String.fromCodePoint(cp);
    })
    .replace(/\\u([0-9a-fA-F]{4})/g, (_full, hex: string) =>
      String.fromCharCode(Number.parseInt(hex, 16)),
    );
}

function encodeHexUtf8(input: string, spaceSeparated = true, uppercase = false): string {
  const bytes = new TextEncoder().encode(input);
  const parts: string[] = [];
  for (let i = 0; i < bytes.length; i += 1) {
    const h = bytes[i].toString(16).padStart(2, '0');
    parts.push(uppercase ? h.toUpperCase() : h);
  }
  return parts.join(spaceSeparated ? ' ' : '');
}

function decodeHexUtf8(input: string): string {
  const cleaned = input.replace(/0x/gi, '').replace(/[\s,:-]+/g, '');
  if (cleaned.length === 0) return '';
  if (!/^[0-9a-fA-F]+$/.test(cleaned)) {
    throw new Error('Invalid hexadecimal input: only 0–9 and A–F characters are allowed.');
  }
  if (cleaned.length % 2 !== 0) {
    throw new Error('Invalid hexadecimal input: hex byte strings must contain an even number of hex digits.');
  }
  const bytes = new Uint8Array(cleaned.length / 2);
  for (let i = 0; i < bytes.length; i += 1) {
    bytes[i] = Number.parseInt(cleaned.slice(i * 2, i * 2 + 2), 16);
  }
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    throw new Error('Decoded hexadecimal bytes are not valid UTF-8 text.');
  }
}

export function transformEncodedText(
  input: string,
  scheme: EncodingScheme,
  direction: EncodingDirection,
  options: EncodingOptions = {},
): EncodingTransformResult {
  let output: string;

  if (direction === 'encode') {
    switch (scheme) {
      case 'base64':
        output = utf8ToBase64(input, Boolean(options.base64UrlSafe));
        break;
      case 'url':
        output = options.urlFullUri ? encodeURI(input) : encodeURIComponent(input);
        break;
      case 'html':
        output = encodeHtmlEntities(input, Boolean(options.htmlEncodeNonAscii));
        break;
      case 'unicode':
        output = encodeUnicodeEscapes(input);
        break;
      case 'hex':
        output = encodeHexUtf8(
          input,
          options.hexSpaceSeparated ?? true,
          Boolean(options.hexUppercase),
        );
        break;
    }
  } else {
    switch (scheme) {
      case 'base64':
        output = base64ToUtf8(input);
        break;
      case 'url':
        try {
          output = options.urlFullUri ? decodeURI(input) : decodeURIComponent(input);
        } catch {
          throw new Error(
            'Malformed URL percent-encoding detected (invalid %XX escape or incomplete UTF-8 sequence).',
          );
        }
        break;
      case 'html':
        output = decodeHtmlEntities(input);
        break;
      case 'unicode':
        output = decodeUnicodeEscapes(input);
        break;
      case 'hex':
        output = decodeHexUtf8(input);
        break;
    }
  }

  const encoder = new TextEncoder();
  return {
    output,
    inputCharCount: Array.from(input).length,
    inputUtf8Bytes: encoder.encode(input).byteLength,
    outputCharCount: Array.from(output).length,
    outputUtf8Bytes: encoder.encode(output).byteLength,
  };
}
