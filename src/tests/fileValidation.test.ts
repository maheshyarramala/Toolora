import { describe, expect, it } from 'vitest';
import { validateFiles } from '../services/fileValidationService';
import type { FileValidationRule } from '../types/engine';

function makePdfFile(name: string, extraBytes = 100): File {
  const header = [0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37]; // %PDF-1.7
  const payload = new Uint8Array(header.length + extraBytes);
  payload.set(header, 0);
  return new File([payload], name, { type: 'application/pdf', lastModified: 1000 });
}

function makePngFile(name: string): File {
  const header = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00];
  return new File([new Uint8Array(header)], name, { type: 'image/png', lastModified: 1000 });
}

describe('File Validation Engine', () => {
  const pdfRules: FileValidationRule = {
    allowedExtensions: ['.pdf'],
    allowedMimeTypes: ['application/pdf'],
    maxFileSizeBytes: 1024,
    maxTotalSizeBytes: 2048,
    maxFiles: 2,
    verifySignature: true,
  };

  it('accepts valid files matching extension, MIME, size, and binary signature', async () => {
    const file = makePdfFile('statement.pdf', 120);
    const result = await validateFiles([file], [], pdfRules);

    expect(result.valid).toBe(true);
    expect(result.accepted).toHaveLength(1);
    expect(result.accepted[0].detectedFormat).toBe('PDF');
    expect(result.errors).toHaveLength(0);
  });

  it('rejects spoofed files whose contents do not match the declared PDF extension/MIME', async () => {
    const fakePdf = new File(['this is plain text pretending to be a pdf'], 'spoofed.pdf', {
      type: 'application/pdf',
    });

    const result = await validateFiles([fakePdf], [], pdfRules);
    expect(result.valid).toBe(false);
    expect(result.accepted).toHaveLength(0);
    expect(result.errors.some((e) => e.code === 'SIGNATURE_MISMATCH')).toBe(true);
  });

  it('rejects mismatched binary formats (PNG renamed as PDF)', async () => {
    const pngBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    const disguised = new File([pngBytes], 'photo.pdf', { type: 'application/pdf' });

    const result = await validateFiles([disguised], [], pdfRules);
    expect(result.valid).toBe(false);
    expect(result.errors.some((e) => e.code === 'SIGNATURE_MISMATCH')).toBe(true);
  });

  it('rejects empty files and unsupported extensions gracefully without crashing', async () => {
    const empty = new File([], 'empty.pdf', { type: 'application/pdf' });
    const wrongExt = makePngFile('image.png');

    const result = await validateFiles([empty, wrongExt], [], pdfRules);
    expect(result.valid).toBe(false);
    expect(result.accepted).toHaveLength(0);
    expect(result.errors.map((e) => e.code)).toContain('EMPTY_FILE');
    expect(result.errors.map((e) => e.code)).toContain('UNSUPPORTED_EXTENSION');
  });

  it('enforces per-file size limits, max file counts, and duplicate skipping', async () => {
    const valid1 = makePdfFile('a.pdf', 300);
    const duplicate = makePdfFile('a.pdf', 300);
    const oversized = makePdfFile('huge.pdf', 2000);
    const valid2 = makePdfFile('b.pdf', 300);
    const overflow = makePdfFile('c.pdf', 300);

    const result = await validateFiles(
      [valid1, duplicate, oversized, valid2, overflow],
      [],
      pdfRules,
    );

    expect(result.accepted.map((f) => f.name)).toEqual(['a.pdf', 'b.pdf']);
    expect(result.warnings).toHaveLength(1);
    expect(result.warnings[0]).toMatch(/duplicate/i);
    expect(result.errors.map((e) => e.code)).toContain('FILE_TOO_LARGE');
    expect(result.errors.map((e) => e.code)).toContain('TOO_MANY_FILES');
  });
});
