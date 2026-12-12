import { describe, expect, it } from 'vitest';
import { validateRedactionRectangles, type PdfRedactionRectangle } from './pdfRedactionService';

describe('validateRedactionRectangles', () => {
  const valid: PdfRedactionRectangle = { pageNumber: 1, x: 0.1, y: 0.2, width: 0.3, height: 0.1 };
  it('requires at least one marked area', () => expect(validateRedactionRectangles([], 2)).toContain('at least one'));
  it('rejects invalid page numbers', () => expect(validateRedactionRectangles([{ ...valid, pageNumber: 3 }], 2)).toContain('does not exist'));
  it('rejects non-finite coordinates', () => expect(validateRedactionRectangles([{ ...valid, x: Number.NaN }], 1)).toContain('invalid position'));
  it('rejects rectangles extending beyond the page', () => expect(validateRedactionRectangles([{ ...valid, x: 0.9, width: 0.2 }], 1)).toContain('inside its page'));
  it('rejects zero-area rectangles', () => expect(validateRedactionRectangles([{ ...valid, height: 0 }], 1)).toContain('visible area'));
  it('accepts valid rectangles on multiple pages', () => expect(validateRedactionRectangles([valid, { ...valid, pageNumber: 2 }], 2)).toBeNull());
  it('rejects documents without readable pages', () => expect(validateRedactionRectangles([valid], 0)).toContain('no readable pages'));
});
