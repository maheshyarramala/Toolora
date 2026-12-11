import { describe, expect, it, vi } from 'vitest';
import { hashFile, verifyExpectedChecksum } from '../services/developer/hashService';
import { transformEncodedText } from '../services/security/encodingService';
import {
  buildHexDump,
  detectExtendedSignature,
  inspectFileSignature,
} from '../services/security/fileSignatureService';
import {
  evaluatePasswordStrength,
  generateCryptoUuidV4,
  generateSecurePasswords,
  generateSecureRandomValues,
  randomUnbiasedInt,
} from '../services/security/secureRandomService';

// Official NIST FIPS 180-4 SHA-2 test vectors
const NIST_SHA256_EMPTY = 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855';
const NIST_SHA256_ABC = 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad';
const NIST_SHA384_ABC =
  'cb00753f45a35e8bb5a03d699ac65007272c32ab0eded1631a8b605a43ff5bed8086072ba1e7cc2358baeca134c825a7';
const NIST_SHA512_ABC =
  'ddaf35a193617abacc417349ae20413112e6fa4e89a97ea20a9eeee64b55d39a2192992a274fc1a836ba3c23a3feebbd454d4423643ce80e2a9ac94fa54ca49f';

describe('Phase 9 Security Services', () => {
  describe('Password Generator (#94) & CSPRNG', () => {
    it('generates passwords with requested length, batch count, character classes, and Web Crypto usage', () => {
      const getRandomSpy = vi.spyOn(globalThis.crypto, 'getRandomValues');
      const result = generateSecurePasswords({
        length: 24,
        uppercase: true,
        lowercase: true,
        numbers: true,
        symbols: true,
        excludeAmbiguous: true,
        count: 5,
      });

      expect(getRandomSpy).toHaveBeenCalled();
      expect(result.passwords).toHaveLength(5);
      for (const pwd of result.passwords) {
        expect(pwd).toHaveLength(24);
        expect(/[A-Z]/.test(pwd)).toBe(true);
        expect(/[a-z]/.test(pwd)).toBe(true);
        expect(/[0-9]/.test(pwd)).toBe(true);
        expect(/[^A-Za-z0-9]/.test(pwd)).toBe(true);
        // Ambiguous characters must be excluded
        expect(/[0Oo1lI|]/.test(pwd)).toBe(false);
      }
      expect(result.strength.entropyBits).toBeGreaterThan(100);
      expect(result.strength.label).toBe('Very Strong');
      getRandomSpy.mockRestore();
    });

    it('supports custom character sets and rejects invalid lengths or empty charsets', () => {
      const custom = generateSecurePasswords({
        length: 12,
        uppercase: false,
        lowercase: false,
        numbers: false,
        symbols: false,
        excludeAmbiguous: false,
        customCharset: 'ABCDEF01',
        count: 3,
      });
      expect(custom.passwords.every((p) => /^[ABCDEF01]{12}$/.test(p))).toBe(true);
      expect(custom.strength.poolSize).toBe(8);
      expect(custom.strength.entropyBits).toBeCloseTo(36, 4);
      expect(evaluatePasswordStrength(8, 10).label).toBe('Weak');

      expect(() =>
        generateSecurePasswords({
          length: 16,
          uppercase: false,
          lowercase: false,
          numbers: false,
          symbols: false,
          excludeAmbiguous: false,
          count: 1,
        }),
      ).toThrow(/at least one character set/i);

      expect(() =>
        generateSecurePasswords({
          length: 2,
          uppercase: true,
          lowercase: true,
          numbers: false,
          symbols: false,
          excludeAmbiguous: false,
          count: 1,
        }),
      ).toThrow(/between 4 and 128/i);
    });

    it('calculates a conservative entropy estimate for required character classes and remaining pool picks', () => {
      const allClasses = evaluatePasswordStrength(24, 80, [24, 24, 8, 24]);
      const expectedAllClasses = Math.log2(24) + Math.log2(24) + Math.log2(8) +
        Math.log2(24) + 20 * Math.log2(80);
      expect(allClasses.entropyBits).toBeCloseTo(expectedAllClasses, 10);
      expect(allClasses.explanation).toMatch(/Conservative estimate/i);
      expect(allClasses.explanation).toMatch(/does not count extra uncertainty/i);

      const lettersOnly = evaluatePasswordStrength(16, 50, [26, 24]);
      expect(lettersOnly.entropyBits).toBeCloseTo(Math.log2(26) + Math.log2(24) + 14 * Math.log2(50), 10);

      const customSet = evaluatePasswordStrength(12, 8, [8]);
      expect(customSet.entropyBits).toBeCloseTo(12 * Math.log2(8), 10);

      const shortPassword = evaluatePasswordStrength(4, 80, [24, 24, 8, 24]);
      // A four-character password has one required character from each class and no remaining pool picks.
      expect(shortPassword.entropyBits).toBeCloseTo(
        Math.log2(24) + Math.log2(24) + Math.log2(8) + Math.log2(24),
        10,
      );
    });

    it('uses the actual filtered class sizes when reporting generated password strength', () => {
      const generated = generateSecurePasswords({
        length: 24,
        uppercase: true,
        lowercase: true,
        numbers: true,
        symbols: true,
        excludeAmbiguous: true,
        count: 1,
      });
      const upper = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.replace(/[0OI]/g, '');
      const lower = 'abcdefghijklmnopqrstuvwxyz'.replace(/[ol]/g, '');
      const numbers = '0123456789'.replace(/[01]/g, '');
      const symbols = '!@#$%^&*()-_=+[]{}|;:,.<>?'.replace(/[|]/g, '');
      const pool = new Set(upper + lower + numbers + symbols).size;
      const expected = Math.log2(upper.length) + Math.log2(lower.length) +
        Math.log2(numbers.length) + Math.log2(symbols.length) +
        20 * Math.log2(pool);
      expect(generated.strength.poolSize).toBe(pool);
      expect(generated.strength.entropyBits).toBeCloseTo(expected, 10);
    });

    it('fails explicitly if Web Crypto API is unavailable (never falls back to Math.random)', () => {
      const brokenCrypto = {} as Crypto;
      expect(() => randomUnbiasedInt(1, 10, brokenCrypto)).toThrow(/Web Crypto API/i);
    });
  });

  describe('File Type & Signature Inspector (#95)', () => {
    it('identifies valid PDF and PNG magic bytes as matching their extensions', async () => {
      const pdfBytes = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37, 0x0a]);
      const pdfFile = new File([pdfBytes], 'report.pdf', { type: 'application/pdf' });
      const pdfRes = await inspectFileSignature(pdfFile);
      expect(pdfRes.status).toBe('match');
      expect(pdfRes.detected?.format).toBe('PDF Document');
      expect(pdfRes.securityFlags).toHaveLength(0);
      expect(pdfRes.hexDump.length).toBeGreaterThan(0);

      const pngBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00]);
      const pngFile = new File([pngBytes], 'diagram.png', { type: 'image/png' });
      const pngRes = await inspectFileSignature(pngFile);
      expect(pngRes.status).toBe('match');
      expect(pngRes.detected?.format).toBe('PNG Image');
    });

    it('flags extension mismatches, disguised Windows PE executables, and double extensions', async () => {
      // PNG bytes disguised as .jpg
      const pngBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
      const spoofedImg = new File([pngBytes], 'photo.jpg', { type: 'image/jpeg' });
      const spoofRes = await inspectFileSignature(spoofedImg);
      expect(spoofRes.status).toBe('mismatch');
      expect(spoofRes.detected?.format).toBe('PNG Image');
      expect(spoofRes.securityFlags.some((f) => /Extension mismatch/i.test(f))).toBe(true);

      // Windows PE executable disguised as invoice.pdf
      const mzBytes = new Uint8Array([0x4d, 0x5a, 0x90, 0x00, 0x03, 0x00, 0x00, 0x00]);
      const disguisedExe = new File([mzBytes], 'invoice.pdf', { type: 'application/pdf' });
      const exeRes = await inspectFileSignature(disguisedExe);
      expect(exeRes.status).toBe('mismatch');
      expect(exeRes.detected?.isExecutable).toBe(true);
      expect(exeRes.securityFlags.some((f) => /executable signature/i.test(f))).toBe(true);

      // Double extension warning
      const doubleExt = new File([mzBytes], 'statement.pdf.exe', { type: 'application/octet-stream' });
      const doubleRes = await inspectFileSignature(doubleExt);
      expect(doubleRes.securityFlags.some((f) => /Double extension/i.test(f))).toBe(true);
    });

    it('handles empty files, unknown binary headers, and builds clean 16-byte hex dump rows', async () => {
      const empty = new File([], 'empty.bin');
      expect((await inspectFileSignature(empty)).status).toBe('empty');

      const unknownBytes = new Uint8Array([0x00, 0x01, 0x02, 0xff, 0xfe, 0x00, 0x99]);
      expect(detectExtendedSignature(unknownBytes)).toBeNull();
      const dump = buildHexDump(new Uint8Array([0x41, 0x42, 0x00, 0x7e]), 16);
      expect(dump).toHaveLength(1);
      expect(dump[0].offset).toBe('0000');
      expect(dump[0].hex.startsWith('41 42 00 7E')).toBe(true);
      expect(dump[0].ascii.startsWith('AB.~')).toBe(true);
    });
  });

  describe('File Checksum Calculator (#96) — NIST SHA-2 vectors & verification', () => {
    it('computes exact NIST SHA-256, SHA-384, and SHA-512 digests for known files', async () => {
      const emptyFile = new File([], 'empty.txt', { type: 'text/plain' });
      const emptyOut = await hashFile(emptyFile, ['SHA-256']);
      expect(emptyOut.results[0].hex).toBe(NIST_SHA256_EMPTY);

      const abcFile = new File([new TextEncoder().encode('abc')], 'abc.txt', { type: 'text/plain' });
      const abcOut = await hashFile(abcFile, ['SHA-256', 'SHA-384', 'SHA-512']);
      expect(abcOut.results.find((r) => r.algorithm === 'SHA-256')?.hex).toBe(NIST_SHA256_ABC);
      expect(abcOut.results.find((r) => r.algorithm === 'SHA-384')?.hex).toBe(NIST_SHA384_ABC);
      expect(abcOut.results.find((r) => r.algorithm === 'SHA-512')?.hex).toBe(NIST_SHA512_ABC);

      // Exact match (case-insensitive & whitespace-tolerant)
      const matchUpper = verifyExpectedChecksum(abcOut.results, `  ${NIST_SHA256_ABC.toUpperCase()}  `);
      expect(matchUpper.status).toBe('match');
      expect(matchUpper.matchedAlgorithm).toBe('SHA-256');

      const match512 = verifyExpectedChecksum(abcOut.results, NIST_SHA512_ABC);
      expect(match512.status).toBe('match');
      expect(match512.matchedAlgorithm).toBe('SHA-512');

      // Mismatch
      const wrong256 = '0'.repeat(64);
      const mismatch = verifyExpectedChecksum(abcOut.results, wrong256);
      expect(mismatch.status).toBe('mismatch');
      expect(mismatch.inferredAlgorithm).toBe('SHA-256');

      // Invalid length & non-hex
      expect(verifyExpectedChecksum(abcOut.results, 'deadbeef').status).toBe('invalid');
      expect(verifyExpectedChecksum(abcOut.results, 'z'.repeat(64)).status).toBe('invalid');
      expect(verifyExpectedChecksum(abcOut.results, '   ').status).toBe('empty');
    });
  });

  describe('Secure Random Generator (#97)', () => {
    it('generates unbiased bounded integers, hex, bytes, Base64, Base64URL, and RFC 4122 UUID v4', () => {
      const ints = generateSecureRandomValues({ mode: 'integer', min: 10, max: 20, count: 25 });
      expect(ints).toHaveLength(25);
      for (const s of ints) {
        const n = Number(s);
        expect(Number.isInteger(n)).toBe(true);
        expect(n).toBeGreaterThanOrEqual(10);
        expect(n).toBeLessThanOrEqual(20);
      }

      // Single-value bound min === max
      expect(randomUnbiasedInt(42, 42)).toBe(42);

      // Hex uppercase 16 bytes -> 32 hex chars
      const hexVals = generateSecureRandomValues({
        mode: 'hex',
        byteLength: 16,
        uppercaseHex: true,
        count: 3,
      });
      expect(hexVals.every((h) => /^[0-9A-F]{32}$/.test(h))).toBe(true);

      // Base64URL has no +, /, or =
      const b64url = generateSecureRandomValues({ mode: 'base64url', byteLength: 24, count: 3 });
      expect(b64url.every((v) => /^[A-Za-z0-9_-]+$/.test(v))).toBe(true);

      // Bytes array
      const bytesList = generateSecureRandomValues({
        mode: 'bytes',
        byteLength: 4,
        byteFormat: 'hex',
        count: 2,
      });
      expect(bytesList.every((v) => /^\[0x[0-9A-F]{2}(, 0x[0-9A-F]{2}){3}\]$/.test(v))).toBe(true);

      // UUID v4
      const uuids = generateSecureRandomValues({ mode: 'uuid', count: 5 });
      const uuidV4Regex = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
      expect(uuids.every((u) => uuidV4Regex.test(u))).toBe(true);
      expect(uuidV4Regex.test(generateCryptoUuidV4())).toBe(true);
    });

    it('rejects invalid integer bounds and byte lengths', () => {
      expect(() =>
        generateSecureRandomValues({ mode: 'integer', min: 50, max: 10, count: 1 }),
      ).toThrow(/cannot be greater/i);
      expect(() =>
        generateSecureRandomValues({ mode: 'hex', byteLength: 0, count: 1 }),
      ).toThrow(/between 1 and 1024/i);
    });
  });

  describe('Text Encoding / Decoding Tool (#98)', () => {
    const sampleUtf8 = 'Hello Toolora! Price: €42 & <tag attr="1"> 🚀';

    it('round-trips UTF-8 + emoji cleanly across Base64, Base64URL, URL, HTML Entities, Unicode, and Hex', () => {
      // Base64 standard
      const b64 = transformEncodedText(sampleUtf8, 'base64', 'encode');
      expect(transformEncodedText(b64.output, 'base64', 'decode').output).toBe(sampleUtf8);

      // Base64URL
      const b64Url = transformEncodedText(sampleUtf8, 'base64', 'encode', { base64UrlSafe: true });
      expect(b64Url.output).not.toMatch(/[+/=]/);
      expect(transformEncodedText(b64Url.output, 'base64', 'decode').output).toBe(sampleUtf8);

      // URL component
      const urlEnc = transformEncodedText(sampleUtf8, 'url', 'encode');
      expect(transformEncodedText(urlEnc.output, 'url', 'decode').output).toBe(sampleUtf8);

      // HTML entities (pure JS, no innerHTML)
      const htmlEnc = transformEncodedText(sampleUtf8, 'html', 'encode', {
        htmlEncodeNonAscii: true,
      });
      expect(htmlEnc.output).toContain('&lt;tag');
      expect(htmlEnc.output).toContain('&amp;');
      expect(transformEncodedText(htmlEnc.output, 'html', 'decode').output).toBe(sampleUtf8);

      // Unicode escapes (BMP + supplementary emoji code point)
      const uniEnc = transformEncodedText(sampleUtf8, 'unicode', 'encode');
      expect(uniEnc.output).toContain('\\u20ac');
      expect(uniEnc.output).toContain('\\u{1F680}');
      expect(transformEncodedText(uniEnc.output, 'unicode', 'decode').output).toBe(sampleUtf8);

      // Hexadecimal UTF-8
      const hexEnc = transformEncodedText(sampleUtf8, 'hex', 'encode', {
        hexSpaceSeparated: true,
        hexUppercase: true,
      });
      expect(transformEncodedText(hexEnc.output, 'hex', 'decode').output).toBe(sampleUtf8);
    });

    it('throws clear errors on malformed Base64, URL, Unicode escape, and Hex inputs', () => {
      expect(() => transformEncodedText('not@base64!', 'base64', 'decode')).toThrow(/Invalid Base64/i);
      expect(() => transformEncodedText('abcde', 'base64', 'decode')).toThrow(/Invalid Base64 length/i);
      expect(() => transformEncodedText('%E0%A4%A', 'url', 'decode')).toThrow(/Malformed URL/i);
      expect(() => transformEncodedText('bad \\u12 escape', 'unicode', 'decode')).toThrow(
        /Malformed Unicode/i,
      );
      expect(() => transformEncodedText('48656', 'hex', 'decode')).toThrow(/even number/i);
      expect(() => transformEncodedText('ZZZZ', 'hex', 'decode')).toThrow(/Invalid hexadecimal/i);
    });
  });
});
