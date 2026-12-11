import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  createWorker: vi.fn(),
  destroyDocument: vi.fn(),
  getPage: vi.fn(),
  loadDocument: vi.fn(),
  pageCleanup: vi.fn(),
  pageRender: vi.fn(),
}));

vi.mock('tesseract.js', () => ({ createWorker: mocks.createWorker }));
vi.mock('../services/pdf/pdfJsService', () => ({
  destroyPdfJsDocument: mocks.destroyDocument,
  loadPdfJsDocument: mocks.loadDocument,
}));

import { recognizePdfText } from '../services/pdf/pdfStudioService';

function makeDocument() {
  const page = {
    cleanup: mocks.pageCleanup,
    getViewport: () => ({ width: 300, height: 400 }),
    render: mocks.pageRender,
  };
  mocks.pageRender.mockReturnValue({ promise: Promise.resolve() });
  mocks.getPage.mockResolvedValue(page);
  return {
    numPages: 2,
    getPage: mocks.getPage,
  };
}

describe('Advanced PDF Studio OCR worker lifecycle', () => {
  let contextSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    vi.clearAllMocks();
    mocks.loadDocument.mockResolvedValue(makeDocument());
    contextSpy = vi.spyOn(HTMLCanvasElement.prototype, 'getContext')
      .mockImplementation(() => ({}) as CanvasRenderingContext2D);
  });

  afterEach(() => {
    contextSpy.mockRestore();
  });

  it('recognizes all pages using the selected language and terminates the worker', async () => {
    const worker = {
      recognize: vi.fn(async () => ({ data: { text: 'Recognized page text' } })),
      terminate: vi.fn(async () => undefined),
    };
    mocks.createWorker.mockResolvedValue(worker);
    const progress: string[] = [];

    const text = await recognizePdfText(
      new Uint8Array([1]),
      'fra',
      undefined,
      (_page, _total, message) => progress.push(message),
    );

    expect(text).toBe('Recognized page text\n\nRecognized page text');
    expect(mocks.createWorker).toHaveBeenCalledWith('fra', undefined, expect.any(Object));
    expect(worker.recognize).toHaveBeenCalledTimes(2);
    expect(worker.terminate).toHaveBeenCalledTimes(1);
    expect(mocks.pageCleanup).toHaveBeenCalledTimes(2);
    expect(mocks.destroyDocument).toHaveBeenCalledTimes(1);
    expect(progress.some((message) => message.includes('Recognized page 2'))).toBe(true);
  });

  it('terminates OCR on cancellation and releases page/document resources', async () => {
    let rejectRecognition: (reason: DOMException) => void = () => undefined;
    const worker = {
      recognize: vi.fn(() => new Promise<never>((_resolve, reject) => {
        rejectRecognition = reject;
      })),
      terminate: vi.fn(async () => {
        rejectRecognition(new DOMException('Operation was cancelled.', 'AbortError'));
      }),
    };
    mocks.createWorker.mockResolvedValue(worker);
    const controller = new AbortController();
    const operation = recognizePdfText(new Uint8Array([1]), 'eng', controller.signal);

    await vi.waitFor(() => expect(worker.recognize).toHaveBeenCalledTimes(1));
    controller.abort();

    await expect(operation).rejects.toMatchObject({ name: 'AbortError' });
    expect(worker.terminate).toHaveBeenCalledTimes(1);
    expect(mocks.pageCleanup).toHaveBeenCalledTimes(1);
    expect(mocks.destroyDocument).toHaveBeenCalledTimes(1);
  });
});
