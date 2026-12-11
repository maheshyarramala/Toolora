export interface UuidGenerationOptions {
  count?: number;
  uppercase?: boolean;
  hyphens?: boolean;
}

export const MAX_UUID_BULK_COUNT = 1000;
export const UUID_V4_CANONICAL_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function getWebCrypto(): Crypto {
  if (typeof globalThis.crypto === 'undefined') {
    throw new Error(
      'Web Crypto API is unavailable in this browser context. Secure UUID generation requires crypto support.',
    );
  }
  return globalThis.crypto;
}

/**
 * Generates an RFC 4122 Version 4 UUID using crypto.getRandomValues.
 * Never uses Math.random().
 */
export function generateUuidV4FromRandomValues(cryptoApi: Crypto = getWebCrypto()): string {
  if (typeof cryptoApi.getRandomValues !== 'function') {
    throw new Error('crypto.getRandomValues is unavailable in this environment.');
  }
  const bytes = new Uint8Array(16);
  cryptoApi.getRandomValues(bytes);

  // Set RFC 4122 version (4) and variant (10xx) bits
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;

  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

/**
 * Generates a single cryptographically secure UUID v4 using crypto.randomUUID()
 * when available, falling back strictly to crypto.getRandomValues().
 */
export function generateUuidV4(cryptoApi: Crypto = getWebCrypto()): string {
  if (typeof cryptoApi.randomUUID === 'function') {
    return cryptoApi.randomUUID();
  }
  return generateUuidV4FromRandomValues(cryptoApi);
}

export function formatUuidString(
  uuid: string,
  options: { uppercase?: boolean; hyphens?: boolean } = {},
): string {
  let result = uuid;
  if (options.hyphens === false) {
    result = result.replace(/-/g, '');
  }
  return options.uppercase ? result.toUpperCase() : result.toLowerCase();
}

export function generateBulkUuids(
  options: UuidGenerationOptions = {},
  cryptoApi?: Crypto,
): string[] {
  const requested = Math.floor(options.count ?? 1);
  if (!Number.isFinite(requested) || requested < 1 || requested > MAX_UUID_BULK_COUNT) {
    throw new Error(`Count must be between 1 and ${MAX_UUID_BULK_COUNT}.`);
  }

  const cryptoInstance = cryptoApi ?? getWebCrypto();
  const uuids: string[] = [];
  for (let i = 0; i < requested; i += 1) {
    const raw = generateUuidV4(cryptoInstance);
    uuids.push(
      formatUuidString(raw, {
        uppercase: options.uppercase,
        hyphens: options.hyphens,
      }),
    );
  }
  return uuids;
}

export function formatUuidsAsTxt(uuids: string[]): string {
  return uuids.join('\n');
}

export function formatUuidsAsCsv(uuids: string[]): string {
  const rows = ['index,uuid', ...uuids.map((id, idx) => `${idx + 1},${id}`)];
  return rows.join('\n');
}
