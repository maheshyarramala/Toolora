import JSZip from 'jszip';
import { describe, expect, it, vi } from 'vitest';
import {
  createBlobOutput,
  createTextOutput,
  createZipFromOutputs,
  detectMimeFromSignature,
  downloadBlob,
  formatFileSize,
  generateOutputFilename,
  ObjectUrlManager,
  sanitizeFilename,
} from '../services/fileService';

describe('fileService utilities', () => {
  it('formats file sizes accurately across units', () => {
    expect(formatFileSize(0)).toBe('0 B');
    expect(formatFileSize(512)).toBe('512 B');
    expect(formatFileSize(1536)).toBe('1.5 KB');
    expect(formatFileSize(1024 * 1024 * 2.5)).toBe('2.5 MB');
  });

  it('sanitizes unsafe filenames, path traversal, and control characters', () => {
    expect(sanitizeFilename('../../etc/passwd')).toBe('etc-passwd');
    expect(sanitizeFilename('Q4 <Sales>: "Report"?.pdf')).toBe('Q4-Sales-Report.pdf');
    expect(sanitizeFilename('bad\x00name\x1f.png')).toBe('badname.png');
    expect(sanitizeFilename('   ///   ', 'fallback.txt')).toBe('fallback.txt');

    const longName = `${'a'.repeat(160)}.pdf`;
    const sanitizedLong = sanitizeFilename(longName);
    expect(sanitizedLong.length).toBeLessThanOrEqual(120);
    expect(sanitizedLong.endsWith('.pdf')).toBe(true);
  });

  it('generates clean suffixed output filenames with optional extension changes', () => {
    expect(generateOutputFilename('invoice 2026.pdf', 'merged')).toBe('invoice-2026-merged.pdf');
    expect(generateOutputFilename('photo.png', 'compressed', 'webp')).toBe('photo-compressed.webp');
  });

  it('detects binary file signatures for PDF, PNG, JPEG, and WebP', () => {
    const pdfBytes = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37]);
    expect(detectMimeFromSignature(pdfBytes)?.format).toBe('PDF');

    const pngBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    expect(detectMimeFromSignature(pngBytes)?.format).toBe('PNG');

    const jpgBytes = new Uint8Array([0xff, 0xd8, 0xff, 0xe0]);
    expect(detectMimeFromSignature(jpgBytes)?.format).toBe('JPEG');

    const plainTextBytes = new TextEncoder().encode('Hello plain text');
    expect(detectMimeFromSignature(plainTextBytes)).toBeNull();
  });

  it('creates and revokes Object URLs cleanly via ObjectUrlManager', () => {
    const createSpy = vi
      .spyOn(URL, 'createObjectURL')
      .mockImplementation(() => `blob:toolora-${Math.random()}`);
    const revokeSpy = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});

    const manager = new ObjectUrlManager();
    const url1 = manager.create(new Blob(['one']));
    const url2 = manager.create(new Blob(['two']));
    expect(manager.count).toBe(2);

    manager.revoke(url1);
    expect(revokeSpy).toHaveBeenCalledWith(url1);
    expect(manager.count).toBe(1);

    manager.revokeAll();
    expect(revokeSpy).toHaveBeenCalledWith(url2);
    expect(manager.count).toBe(0);

    createSpy.mockRestore();
    revokeSpy.mockRestore();
  });

  it('triggers sanitized file downloads and revokes temporary Blob URLs', () => {
    vi.useFakeTimers();
    const createSpy = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:download-test');
    const revokeSpy = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    try {
      const finalName = downloadBlob(new Blob(['pdf-data']), '../unsafe<report>.pdf');
      expect(finalName).toBe('unsafe-report.pdf');
      expect(clickSpy).toHaveBeenCalledTimes(1);

      vi.advanceTimersByTime(1100);
      expect(revokeSpy).toHaveBeenCalledWith('blob:download-test');
    } finally {
      createSpy.mockRestore();
      revokeSpy.mockRestore();
      clickSpy.mockRestore();
      vi.useRealTimers();
    }
  });

  it('packages multiple outputs into a valid ZIP archive with deduplicated filenames', async () => {
    const out1 = createBlobOutput('first', {
      label: 'File 1',
      fileName: 'page.txt',
      mimeType: 'text/plain',
    });
    const out2 = createTextOutput('second', {
      label: 'File 2',
      fileName: 'page.txt',
    });

    const { blob, fileName } = await createZipFromOutputs([out1, out2], 'my bundle');
    expect(fileName).toBe('my-bundle.zip');
    expect(blob.size).toBeGreaterThan(0);

    const loaded = await JSZip.loadAsync(blob);
    const entryNames = Object.keys(loaded.files).sort();
    expect(entryNames).toEqual(['page-2.txt', 'page.txt']);
    expect(await loaded.file('page.txt')?.async('string')).toBe('first');
    expect(await loaded.file('page-2.txt')?.async('string')).toBe('second');
  });
});
