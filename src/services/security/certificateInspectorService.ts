export interface X509CertificateSummary {
  version: number;
  serialNumberHex: string;
  signatureAlgorithm: string;
  issuer: string;
  subject: string;
  notBefore: string;
  notAfter: string;
  isExpired: boolean;
  isNotYetValid: boolean;
  publicKeyAlgorithm: string;
  sha256Fingerprint: string;
  derByteLength: number;
}

interface DerNode {
  tag: number;
  headerLen: number;
  contentStart: number;
  contentLen: number;
  end: number;
  children?: DerNode[];
}

const OID_NAMES: Record<string, string> = {
  '1.2.840.113549.1.1.1': 'rsaEncryption (RSA)',
  '1.2.840.113549.1.1.5': 'sha1WithRSAEncryption',
  '1.2.840.113549.1.1.11': 'sha256WithRSAEncryption',
  '1.2.840.113549.1.1.12': 'sha384WithRSAEncryption',
  '1.2.840.113549.1.1.13': 'sha512WithRSAEncryption',
  '1.2.840.10045.2.1': 'id-ecPublicKey (ECDSA)',
  '1.2.840.10045.4.3.2': 'ecdsa-with-SHA256',
  '1.2.840.10045.4.3.3': 'ecdsa-with-SHA384',
  '1.2.840.10045.4.3.4': 'ecdsa-with-SHA512',
  '1.3.101.112': 'Ed25519',
  '2.5.4.3': 'CN',
  '2.5.4.6': 'C',
  '2.5.4.7': 'L',
  '2.5.4.8': 'ST',
  '2.5.4.10': 'O',
  '2.5.4.11': 'OU',
};

function parseDerNode(bytes: Uint8Array, offset: number): DerNode {
  if (offset >= bytes.length) throw new Error('Unexpected end of ASN.1 DER data.');
  const tag = bytes[offset];
  let cursor = offset + 1;
  if (cursor >= bytes.length) throw new Error('Truncated ASN.1 length byte.');
  const lenByte = bytes[cursor];
  cursor += 1;

  let contentLen = 0;
  if ((lenByte & 0x80) === 0) {
    contentLen = lenByte;
  } else {
    const numOctets = lenByte & 0x7f;
    if (numOctets === 0 || numOctets > 4 || cursor + numOctets > bytes.length) {
      throw new Error('Unsupported or truncated ASN.1 length encoding.');
    }
    for (let i = 0; i < numOctets; i += 1) {
      contentLen = (contentLen << 8) | bytes[cursor + i];
    }
    cursor += numOctets;
  }

  const contentStart = cursor;
  const end = contentStart + contentLen;
  if (end > bytes.length) throw new Error('ASN.1 element extends past buffer end.');

  const isConstructed = (tag & 0x20) !== 0;
  let children: DerNode[] | undefined;
  if (isConstructed) {
    children = [];
    let childOffset = contentStart;
    while (childOffset < end) {
      const child = parseDerNode(bytes, childOffset);
      children.push(child);
      childOffset = child.end;
    }
  }

  return { tag, headerLen: contentStart - offset, contentStart, contentLen, end, children };
}

function decodeOid(bytes: Uint8Array, node: DerNode): string {
  const slice = bytes.slice(node.contentStart, node.end);
  if (slice.length === 0) return 'unknown';
  const first = slice[0];
  const parts: number[] = [Math.floor(first / 40), first % 40];
  let value = 0;
  for (let i = 1; i < slice.length; i += 1) {
    value = (value << 7) | (slice[i] & 0x7f);
    if ((slice[i] & 0x80) === 0) {
      parts.push(value);
      value = 0;
    }
  }
  return parts.join('.');
}

function decodeString(bytes: Uint8Array, node: DerNode): string {
  const slice = bytes.slice(node.contentStart, node.end);
  return new TextDecoder('utf-8', { fatal: false }).decode(slice);
}

function decodeName(bytes: Uint8Array, node: DerNode): string {
  const parts: string[] = [];
  for (const rdn of node.children ?? []) {
    for (const atv of rdn.children ?? []) {
      const oidNode = atv.children?.[0];
      const valNode = atv.children?.[1];
      if (!oidNode || !valNode) continue;
      const oid = decodeOid(bytes, oidNode);
      const label = OID_NAMES[oid] ?? oid;
      parts.push(`${label}=${decodeString(bytes, valNode)}`);
    }
  }
  return parts.join(', ') || '(empty)';
}

function decodeAsn1Time(bytes: Uint8Array, node: DerNode): Date {
  const raw = decodeString(bytes, node).trim();
  if (node.tag === 0x17) {
    // UTCTime: YYMMDDHHMMSSZ
    const m = /^(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})?Z$/.exec(raw);
    if (!m) return new Date(NaN);
    const yy = Number(m[1]);
    const year = yy >= 50 ? 1900 + yy : 2000 + yy;
    return new Date(Date.UTC(year, Number(m[2]) - 1, Number(m[3]), Number(m[4]), Number(m[5]), Number(m[6] ?? '0')));
  }
  // GeneralizedTime: YYYYMMDDHHMMSSZ
  const m = /^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})?Z$/.exec(raw);
  if (!m) return new Date(NaN);
  return new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]), Number(m[4]), Number(m[5]), Number(m[6] ?? '0')));
}

function toHexColon(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0').toUpperCase())
    .join(':');
}

export function extractDerFromPem(pemText: string): Uint8Array {
  const match = /-----BEGIN CERTIFICATE-----([\s\S]+?)-----END CERTIFICATE-----/.exec(pemText);
  if (!match) {
    throw new Error('No PEM certificate block (-----BEGIN CERTIFICATE-----) found.');
  }
  const base64 = match[1].replace(/\s+/g, '');
  const binary = atob(base64);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

export async function inspectX509Certificate(input: string | Uint8Array): Promise<X509CertificateSummary> {
  const der = typeof input === 'string' ? extractDerFromPem(input) : input;
  const root = parseDerNode(der, 0);
  if (root.tag !== 0x30 || !root.children || root.children.length < 3) {
    throw new Error('Invalid X.509 certificate ASN.1 structure.');
  }

  const tbs = root.children[0];
  if (tbs.tag !== 0x30 || !tbs.children) {
    throw new Error('Missing TBSCertificate sequence.');
  }

  let idx = 0;
  let version = 1;
  if (tbs.children[0]?.tag === 0xa0) {
    const verInt = tbs.children[0].children?.[0];
    if (verInt) {
      version = (der[verInt.contentStart] ?? 0) + 1;
    }
    idx = 1;
  }

  const serialNode = tbs.children[idx];
  const sigAlgNode = tbs.children[idx + 1];
  const issuerNode = tbs.children[idx + 2];
  const validityNode = tbs.children[idx + 3];
  const subjectNode = tbs.children[idx + 4];
  const spkiNode = tbs.children[idx + 5];

  if (!serialNode || !sigAlgNode || !issuerNode || !validityNode || !subjectNode || !spkiNode) {
    throw new Error('X.509 certificate is missing required TBSCertificate fields.');
  }

  const serialBytes = der.slice(serialNode.contentStart, serialNode.end);
  const sigOidNode = sigAlgNode.children?.[0];
  const sigOid = sigOidNode ? decodeOid(der, sigOidNode) : 'unknown';
  const signatureAlgorithm = OID_NAMES[sigOid] ?? sigOid;

  const spkiOidNode = spkiNode.children?.[0]?.children?.[0];
  const spkiOid = spkiOidNode ? decodeOid(der, spkiOidNode) : 'unknown';
  const publicKeyAlgorithm = OID_NAMES[spkiOid] ?? spkiOid;

  const notBeforeDate = validityNode.children?.[0] ? decodeAsn1Time(der, validityNode.children[0]) : new Date(NaN);
  const notAfterDate = validityNode.children?.[1] ? decodeAsn1Time(der, validityNode.children[1]) : new Date(NaN);
  const now = Date.now();

  let sha256Fingerprint = 'Unavailable (Web Crypto required)';
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const digest = await crypto.subtle.digest('SHA-256', der.slice().buffer);
    sha256Fingerprint = toHexColon(new Uint8Array(digest));
  }

  return {
    version,
    serialNumberHex: toHexColon(serialBytes),
    signatureAlgorithm,
    issuer: decodeName(der, issuerNode),
    subject: decodeName(der, subjectNode),
    notBefore: Number.isNaN(notBeforeDate.getTime()) ? 'Invalid date' : notBeforeDate.toISOString(),
    notAfter: Number.isNaN(notAfterDate.getTime()) ? 'Invalid date' : notAfterDate.toISOString(),
    isExpired: !Number.isNaN(notAfterDate.getTime()) && now > notAfterDate.getTime(),
    isNotYetValid: !Number.isNaN(notBeforeDate.getTime()) && now < notBeforeDate.getTime(),
    publicKeyAlgorithm,
    sha256Fingerprint,
    derByteLength: der.byteLength,
  };
}
