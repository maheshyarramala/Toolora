export type JwtExpirationStatus = 'active' | 'expired' | 'not-yet-active' | 'no-exp';

export interface JwtClaimDates {
  exp?: { unix: number; utc: string; local: string; iso: string };
  iat?: { unix: number; utc: string; local: string; iso: string };
  nbf?: { unix: number; utc: string; local: string; iso: string };
}

export interface DecodedJwtResult {
  ok: boolean;
  /** Always false — browser inspection never verifies cryptographic signatures. */
  signatureVerified: false;
  header?: Record<string, unknown>;
  payload?: Record<string, unknown>;
  formattedHeader?: string;
  formattedPayload?: string;
  rawSignature?: string;
  algorithm?: string;
  tokenType?: string;
  expirationStatus?: JwtExpirationStatus;
  expirationSummary?: string;
  claims?: JwtClaimDates;
  error?: string;
}

/**
 * Harmless, unsigned sample JWT for interactive testing (contains no real secret or PII).
 */
export const SAMPLE_JWT =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJ1c2VyXzEyMzQ1IiwibmFtZSI6IkRldiBUZXN0ZXIiLCJyb2xlIjoiZW5naW5lZXIiLCJpc3MiOiJ0b29sb3JhLWRlbW8iLCJpYXQiOjE3NzAwMDAwMDAsImV4cCI6MTkyMDAwMDAwMH0.example_unverified_signature_segment';

function decodeBase64UrlToUtf8(segment: string, label: string): string {
  if (!segment) {
    throw new Error(`JWT ${label} segment is empty.`);
  }
  if (!/^[A-Za-z0-9_-]+$/.test(segment)) {
    throw new Error(
      `JWT ${label} contains invalid Base64URL characters. Only A–Z, a–z, 0–9, "-", and "_" are permitted.`,
    );
  }

  const base64 = segment.replace(/-/g, '+').replace(/_/g, '/');
  const padLength = (4 - (base64.length % 4)) % 4;
  if (padLength === 3) {
    throw new Error(`JWT ${label} has an invalid Base64URL length.`);
  }
  const padded = base64 + '='.repeat(padLength);

  let binary: string;
  try {
    binary = atob(padded);
  } catch (err) {
    throw new Error(`Unable to Base64URL-decode JWT ${label}.`, { cause: err });
  }

  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }

  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch (err) {
    throw new Error(`Decoded JWT ${label} is not valid UTF-8 text.`, { cause: err });
  }
}

function parseJsonObject(text: string, label: string): Record<string, unknown> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch (err) {
    throw new Error(`JWT ${label} is not valid JSON.`, { cause: err });
  }
  if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error(`JWT ${label} must be a JSON object.`);
  }
  return parsed as Record<string, unknown>;
}

function formatUnixClaim(raw: unknown): { unix: number; utc: string; local: string; iso: string } | undefined {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return undefined;
  const ms = raw * 1000;
  const date = new Date(ms);
  if (Number.isNaN(date.getTime())) return undefined;
  return {
    unix: raw,
    utc: date.toUTCString(),
    local: date.toLocaleString(),
    iso: date.toISOString(),
  };
}

/**
 * Decodes a JSON Web Token locally in browser memory for structural inspection only.
 * NEVER verifies cryptographic signatures and NEVER persists tokens.
 */
export function decodeJwt(rawToken: string, nowMs: number = Date.now()): DecodedJwtResult {
  const cleaned = rawToken.trim().replace(/^Bearer\s+/i, '').trim();
  if (!cleaned) {
    return {
      ok: false,
      signatureVerified: false,
      error: 'Paste a JWT token (header.payload.signature) to decode.',
    };
  }

  const parts = cleaned.split('.');
  if (parts.length !== 3) {
    return {
      ok: false,
      signatureVerified: false,
      error: `Invalid JWT structure: expected 3 dot-separated segments (header.payload.signature), found ${parts.length}.`,
    };
  }

  const [rawHeader, rawPayload, rawSignature] = parts;

  try {
    const headerText = decodeBase64UrlToUtf8(rawHeader, 'header');
    const payloadText = decodeBase64UrlToUtf8(rawPayload, 'payload');

    const header = parseJsonObject(headerText, 'header');
    const payload = parseJsonObject(payloadText, 'payload');

    const claims: JwtClaimDates = {
      exp: formatUnixClaim(payload.exp),
      iat: formatUnixClaim(payload.iat),
      nbf: formatUnixClaim(payload.nbf),
    };

    const nowSec = Math.floor(nowMs / 1000);
    let expirationStatus: JwtExpirationStatus = 'no-exp';
    let expirationSummary = 'No expiration (exp) claim present in payload.';

    if (claims.nbf && nowSec < claims.nbf.unix) {
      expirationStatus = 'not-yet-active';
      expirationSummary = `Token is not active until ${claims.nbf.iso}.`;
    } else if (claims.exp) {
      if (nowSec >= claims.exp.unix) {
        expirationStatus = 'expired';
        expirationSummary = `Expired on ${claims.exp.iso} (UTC).`;
      } else {
        expirationStatus = 'active';
        expirationSummary = `Unexpired — expires on ${claims.exp.iso} (UTC).`;
      }
    }

    return {
      ok: true,
      signatureVerified: false,
      header,
      payload,
      formattedHeader: JSON.stringify(header, null, 2),
      formattedPayload: JSON.stringify(payload, null, 2),
      rawSignature,
      algorithm: typeof header.alg === 'string' ? header.alg : undefined,
      tokenType: typeof header.typ === 'string' ? header.typ : undefined,
      expirationStatus,
      expirationSummary,
      claims,
    };
  } catch (err) {
    return {
      ok: false,
      signatureVerified: false,
      error: err instanceof Error ? err.message : 'Unable to decode JWT.',
    };
  }
}
