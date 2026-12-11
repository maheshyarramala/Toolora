export interface PasswordGeneratorOptions {
  length: number;
  uppercase: boolean;
  lowercase: boolean;
  numbers: boolean;
  symbols: boolean;
  excludeAmbiguous: boolean;
  customCharset?: string;
  count: number;
}

export interface PasswordStrengthReport {
  entropyBits: number;
  poolSize: number;
  label: 'Weak' | 'Fair' | 'Strong' | 'Very Strong';
  explanation: string;
}

export interface GeneratedPasswordsOutput {
  passwords: string[];
  strength: PasswordStrengthReport;
}

export type SecureRandomMode = 'integer' | 'hex' | 'bytes' | 'base64' | 'base64url' | 'uuid';

export interface SecureRandomOptions {
  mode: SecureRandomMode;
  count: number;
  min?: number;
  max?: number;
  byteLength?: number;
  uppercaseHex?: boolean;
  byteFormat?: 'decimal' | 'hex';
}

const UPPERCASE = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const LOWERCASE = 'abcdefghijklmnopqrstuvwxyz';
const NUMBERS = '0123456789';
const SYMBOLS = '!@#$%^&*()-_=+[]{}|;:,.<>?';
const AMBIGUOUS = new Set(['0', 'O', 'o', '1', 'l', 'I', '|']);

export function isSecureRandomSupported(cryptoApi?: Crypto): boolean {
  const api = cryptoApi ?? globalThis.crypto;
  return Boolean(api && typeof api.getRandomValues === 'function');
}

function getCryptoOrThrow(cryptoApi?: Crypto): Crypto {
  const api = cryptoApi ?? globalThis.crypto;
  if (!isSecureRandomSupported(api)) {
    throw new Error(
      'Web Crypto API (crypto.getRandomValues) is unavailable in this environment. Cryptographically secure random values cannot be generated without it.',
    );
  }
  return api;
}

/**
 * Generates an unbiased integer in [min, max] inclusive using crypto.getRandomValues
 * and rejection sampling (zero modulo bias, never uses Math.random).
 */
export function randomUnbiasedInt(min: number, max: number, cryptoApi?: Crypto): number {
  const api = getCryptoOrThrow(cryptoApi);

  if (!Number.isInteger(min) || !Number.isInteger(max)) {
    throw new Error('Minimum and maximum bounds must be whole integers.');
  }
  if (min > max) {
    throw new Error(`Minimum (${min}) cannot be greater than maximum (${max}).`);
  }

  const range = max - min + 1;
  if (range === 1) return min;
  if (range > 0x1_0000_0000) {
    throw new Error('Integer span exceeds 2^32 (4,294,967,296). Narrow the min/max range.');
  }

  // Largest multiple of range <= 2^32
  const maxUint32PlusOne = 0x1_0000_0000;
  const limit = maxUint32PlusOne - (maxUint32PlusOne % range);
  const buf = new Uint32Array(1);

  while (true) {
    api.getRandomValues(buf);
    const val = buf[0];
    if (val < limit) {
      return min + (val % range);
    }
  }
}

export function randomBytes(length: number, cryptoApi?: Crypto): Uint8Array {
  const api = getCryptoOrThrow(cryptoApi);
  if (!Number.isInteger(length) || length < 1 || length > 1024) {
    throw new Error('Byte length must be an integer between 1 and 1024.');
  }
  const bytes = new Uint8Array(length);
  api.getRandomValues(bytes);
  return bytes;
}

function bytesToHex(bytes: Uint8Array, uppercase = false): string {
  let out = '';
  for (let i = 0; i < bytes.length; i += 1) {
    out += bytes[i].toString(16).padStart(2, '0');
  }
  return uppercase ? out.toUpperCase() : out;
}

function bytesToBase64(bytes: Uint8Array, urlSafe = false): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  const b64 = btoa(binary);
  if (!urlSafe) return b64;
  return b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

export function generateCryptoUuidV4(cryptoApi?: Crypto): string {
  const api = getCryptoOrThrow(cryptoApi);
  if (typeof api.randomUUID === 'function') {
    return api.randomUUID();
  }
  const bytes = randomBytes(16, api);
  bytes[6] = (bytes[6] & 0x0f) | 0x40; // Version 4
  bytes[8] = (bytes[8] & 0x3f) | 0x80; // Variant 10
  const hex = bytesToHex(bytes);
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function filterAmbiguous(chars: string, exclude: boolean): string {
  if (!exclude) return chars;
  return Array.from(chars)
    .filter((ch) => !AMBIGUOUS.has(ch))
    .join('');
}

function uniqueChars(chars: string): string {
  return Array.from(new Set(Array.from(chars))).join('');
}

export function evaluatePasswordStrength(
  length: number,
  poolSize: number,
  requiredSetSizes: number[] = [],
): PasswordStrengthReport {
  const guaranteedSizes = requiredSetSizes.slice(0, Math.min(length, requiredSetSizes.length));
  const remainingPositions = Math.max(0, length - guaranteedSizes.length);
  const validRequiredSizes = guaranteedSizes.filter((size) => Number.isFinite(size) && size > 0);
  const requiredEntropy = validRequiredSizes.reduce((sum, size) => sum + Math.log2(size), 0);
  const remainingEntropy = poolSize > 1 ? remainingPositions * Math.log2(poolSize) : 0;

  // This is a conservative lower bound for the generator's output min-entropy.
  // It counts each independently selected required-class character and each
  // remaining full-pool character, but deliberately does not count the
  // additional uncertainty introduced by the unbiased Fisher-Yates shuffle.
  const entropyBits = requiredEntropy + remainingEntropy;

  let label: PasswordStrengthReport['label'];
  if (entropyBits < 45) {
    label = 'Weak';
  } else if (entropyBits < 65) {
    label = 'Fair';
  } else if (entropyBits < 95) {
    label = 'Strong';
  } else {
    label = 'Very Strong';
  }

  const hasRequiredSets = guaranteedSizes.length > 0;
  const assumptions = hasRequiredSets
    ? `Conservative estimate: ${guaranteedSizes.map((size) => `log2(${size})`).join(' + ')}${remainingPositions > 0 ? ` + ${remainingPositions} × log2(${poolSize})` : ''} bits. It accounts for required character classes and remaining full-pool selections; it does not count extra uncertainty from the final unbiased shuffle.`
    : `Assumes independent uniform selection from ${poolSize} unique characters across ${length} positions (${entropyBits.toFixed(1)} bits = ${length} × log2(${poolSize})).`;

  return {
    entropyBits,
    poolSize,
    label,
    explanation: `${assumptions} True strength also depends on never reusing passwords across accounts.`,
  };
}

export function generateSecurePasswords(
  options: PasswordGeneratorOptions,
  cryptoApi?: Crypto,
): GeneratedPasswordsOutput {
  const api = getCryptoOrThrow(cryptoApi);

  const length = Math.round(options.length);
  const count = Math.round(options.count);
  if (!Number.isInteger(length) || length < 4 || length > 128) {
    throw new Error('Password length must be between 4 and 128 characters.');
  }
  if (!Number.isInteger(count) || count < 1 || count > 50) {
    throw new Error('Batch count must be between 1 and 50 passwords.');
  }

  const requiredSets: string[] = [];
  const trimmedCustom = (options.customCharset ?? '').trim();

  if (trimmedCustom.length > 0) {
    const cleaned = uniqueChars(filterAmbiguous(trimmedCustom, options.excludeAmbiguous));
    if (cleaned.length < 2) {
      throw new Error(
        'Custom character set must contain at least 2 distinct characters after exclusions.',
      );
    }
    requiredSets.push(cleaned);
  } else {
    if (options.uppercase) requiredSets.push(filterAmbiguous(UPPERCASE, options.excludeAmbiguous));
    if (options.lowercase) requiredSets.push(filterAmbiguous(LOWERCASE, options.excludeAmbiguous));
    if (options.numbers) requiredSets.push(filterAmbiguous(NUMBERS, options.excludeAmbiguous));
    if (options.symbols) requiredSets.push(filterAmbiguous(SYMBOLS, options.excludeAmbiguous));
  }

  const activeSets = requiredSets.filter((s) => s.length > 0);
  if (activeSets.length === 0) {
    throw new Error('Select at least one character set (or provide a custom character set).');
  }

  const fullPool = uniqueChars(activeSets.join(''));
  if (fullPool.length < 2) {
    throw new Error('Active character pool must contain at least 2 distinct characters.');
  }

  const passwords: string[] = [];
  for (let n = 0; n < count; n += 1) {
    const chars: string[] = [];
    // Guarantee at least one character from each enabled class (when length permits)
    const guaranteedCount = Math.min(activeSets.length, length);
    for (let i = 0; i < guaranteedCount; i += 1) {
      const set = activeSets[i];
      chars.push(set[randomUnbiasedInt(0, set.length - 1, api)]);
    }
    for (let i = guaranteedCount; i < length; i += 1) {
      chars.push(fullPool[randomUnbiasedInt(0, fullPool.length - 1, api)]);
    }
    // Unbiased Fisher-Yates shuffle via Web Crypto rejection sampling
    for (let i = chars.length - 1; i > 0; i -= 1) {
      const j = randomUnbiasedInt(0, i, api);
      const tmp = chars[i];
      chars[i] = chars[j];
      chars[j] = tmp;
    }
    passwords.push(chars.join(''));
  }

  return {
    passwords,
    strength: evaluatePasswordStrength(
      length,
      fullPool.length,
      activeSets.slice(0, Math.min(activeSets.length, length)).map((set) => set.length),
    ),
  };
}

export function generateSecureRandomValues(
  options: SecureRandomOptions,
  cryptoApi?: Crypto,
): string[] {
  const api = getCryptoOrThrow(cryptoApi);
  const count = Math.round(options.count);
  if (!Number.isInteger(count) || count < 1 || count > 100) {
    throw new Error('Output count must be between 1 and 100.');
  }

  const values: string[] = [];
  const byteLength = options.byteLength ?? 32;

  for (let i = 0; i < count; i += 1) {
    switch (options.mode) {
      case 'integer': {
        const min = options.min ?? 1;
        const max = options.max ?? 100;
        values.push(String(randomUnbiasedInt(min, max, api)));
        break;
      }
      case 'hex': {
        const bytes = randomBytes(byteLength, api);
        values.push(bytesToHex(bytes, Boolean(options.uppercaseHex)));
        break;
      }
      case 'bytes': {
        const bytes = randomBytes(byteLength, api);
        const formatted = Array.from(bytes)
          .map((b) =>
            options.byteFormat === 'hex'
              ? `0x${b.toString(16).padStart(2, '0').toUpperCase()}`
              : String(b),
          )
          .join(', ');
        values.push(`[${formatted}]`);
        break;
      }
      case 'base64': {
        const bytes = randomBytes(byteLength, api);
        values.push(bytesToBase64(bytes, false));
        break;
      }
      case 'base64url': {
        const bytes = randomBytes(byteLength, api);
        values.push(bytesToBase64(bytes, true));
        break;
      }
      case 'uuid': {
        values.push(generateCryptoUuidV4(api));
        break;
      }
    }
  }

  return values;
}
