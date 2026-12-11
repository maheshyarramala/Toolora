import {
  PDFCheckBox,
  PDFDocument,
  PDFDropdown,
  PDFOptionList,
  PDFRadioGroup,
  PDFTextField,
} from 'pdf-lib';
import { loadPdfJsDocument, destroyPdfJsDocument } from './pdfJsService';

export interface PdfStudioMetadata {
  title: string;
  author: string;
  subject: string;
  keywords: string;
  creator: string;
  producer: string;
}

export interface PdfStudioFormField {
  name: string;
  type: 'text' | 'checkbox' | 'dropdown' | 'radio' | 'option-list' | 'unsupported';
  options: string[];
  value: string;
}

export interface PdfStudioCrop {
  pageNumber: number;
  leftPercent: number;
  topPercent: number;
  widthPercent: number;
  heightPercent: number;
}

export interface PdfStudioExportOptions {
  metadata?: Partial<PdfStudioMetadata>;
  formValues?: Record<string, string>;
  annotationLayers?: Array<{ pageNumber: number; png: Uint8Array }>;
  crop?: PdfStudioCrop;
}

function throwIfAborted(signal?: AbortSignal): void {
  if (signal?.aborted) {
    throw new DOMException('Operation was cancelled.', 'AbortError');
  }
}

async function loadEditablePdf(bytes: Uint8Array | ArrayBuffer): Promise<PDFDocument> {
  try {
    return await PDFDocument.load(bytes, { updateMetadata: false });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (/encrypt|password/i.test(message)) {
      throw new Error('This PDF is encrypted. Unlock it first with the PDF Protection & Unlocking tool.', {
        cause: error,
      });
    }
    throw new Error('Unable to parse this PDF. The file may be corrupted or unsupported.', {
      cause: error,
    });
  }
}

export async function inspectPdfStudioFormFields(
  bytes: Uint8Array | ArrayBuffer,
): Promise<PdfStudioFormField[]> {
  const document = await loadEditablePdf(bytes);
  try {
    return document.getForm().getFields().map((field) => {
      if (field instanceof PDFTextField) {
        return {
          name: field.getName(),
          type: 'text',
          options: [],
          value: field.getText() ?? '',
        };
      }
      if (field instanceof PDFCheckBox) {
        return {
          name: field.getName(),
          type: 'checkbox',
          options: [],
          value: field.isChecked() ? 'true' : 'false',
        };
      }
      if (field instanceof PDFDropdown || field instanceof PDFOptionList) {
        const selected = field.getSelected();
        return {
          name: field.getName(),
          type: field instanceof PDFDropdown ? 'dropdown' : 'option-list',
          options: field.getOptions(),
          value: selected.join(', '),
        };
      }
      if (field instanceof PDFRadioGroup) {
        return {
          name: field.getName(),
          type: 'radio',
          options: field.getOptions(),
          value: field.getSelected() ?? '',
        };
      }
      return {
        name: field.getName(),
        type: 'unsupported',
        options: [],
        value: '',
      };
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`Could not inspect AcroForm fields: ${message}`, { cause: error });
  }
}

export async function exportPdfStudioDocument(
  bytes: Uint8Array | ArrayBuffer,
  options: PdfStudioExportOptions,
  signal?: AbortSignal,
): Promise<Uint8Array> {
  throwIfAborted(signal);
  const document = await loadEditablePdf(bytes);
  const pages = document.getPages();

  if (options.metadata) {
    const metadata = options.metadata;
    if (metadata.title !== undefined) document.setTitle(metadata.title);
    if (metadata.author !== undefined) document.setAuthor(metadata.author);
    if (metadata.subject !== undefined) document.setSubject(metadata.subject);
    if (metadata.keywords !== undefined) document.setKeywords(
      metadata.keywords.split(',').map((keyword) => keyword.trim()).filter(Boolean),
    );
    if (metadata.creator !== undefined) document.setCreator(metadata.creator);
    if (metadata.producer !== undefined) document.setProducer(metadata.producer);
  }

  if (options.formValues) {
    const form = document.getForm();
    for (const [name, value] of Object.entries(options.formValues)) {
      throwIfAborted(signal);
      const field = form.getField(name);
      if (field instanceof PDFTextField) {
        field.setText(value);
      } else if (field instanceof PDFCheckBox) {
        if (value === 'true') field.check();
        else field.uncheck();
      } else if (field instanceof PDFDropdown || field instanceof PDFOptionList) {
        if (value) field.select(value);
        else field.clear();
      } else if (field instanceof PDFRadioGroup) {
        if (value) field.select(value);
      }
    }
  }

  if (options.crop) {
    const { pageNumber, leftPercent, topPercent, widthPercent, heightPercent } = options.crop;
    const page = pages[pageNumber - 1];
    if (!page) throw new Error(`Page ${pageNumber} does not exist.`);
    if (![leftPercent, topPercent, widthPercent, heightPercent].every(Number.isFinite)) {
      throw new Error('Crop values must be finite percentages.');
    }
    const left = Math.max(0, Math.min(99, leftPercent));
    const top = Math.max(0, Math.min(99, topPercent));
    const widthRatio = Math.max(1, Math.min(100 - left, widthPercent));
    const heightRatio = Math.max(1, Math.min(100 - top, heightPercent));
    const { width, height } = page.getSize();
    const cropWidth = (width * widthRatio) / 100;
    const cropHeight = (height * heightRatio) / 100;
    page.setCropBox(
      (width * left) / 100,
      height - (height * top) / 100 - cropHeight,
      cropWidth,
      cropHeight,
    );
  }

  for (const layer of options.annotationLayers ?? []) {
    throwIfAborted(signal);
    if (!layer.png.length) continue;
    const page = pages[layer.pageNumber - 1];
    if (!page) throw new Error(`Page ${layer.pageNumber} does not exist.`);
    const image = await document.embedPng(layer.png);
    const { width, height } = page.getSize();
    page.drawImage(image, { x: 0, y: 0, width, height });
  }

  throwIfAborted(signal);
  const output = await document.save({ useObjectStreams: true });
  throwIfAborted(signal);
  return output;
}

export async function extractPdfText(
  bytes: Uint8Array | ArrayBuffer,
  signal?: AbortSignal,
  onProgress?: (page: number, total: number) => void,
): Promise<string> {
  const document = await loadPdfJsDocument(bytes);
  const extracted: string[] = [];
  try {
    for (let pageNumber = 1; pageNumber <= document.numPages; pageNumber += 1) {
      throwIfAborted(signal);
      const page = await document.getPage(pageNumber);
      try {
        const content = await page.getTextContent();
        extracted.push(
          content.items
            .map((item) => ('str' in item ? item.str : ''))
            .join(' ')
            .replace(/\s+/g, ' ')
            .trim(),
        );
      } finally {
        page.cleanup();
      }
      onProgress?.(pageNumber, document.numPages);
    }
    return extracted.join('\n\n');
  } finally {
    await destroyPdfJsDocument(document);
  }
}

export async function recognizePdfText(
  bytes: Uint8Array | ArrayBuffer,
  language: string,
  signal?: AbortSignal,
  onProgress?: (page: number, total: number, message: string) => void,
): Promise<string> {
  throwIfAborted(signal);
  const [{ createWorker }, pdfDocument] = await Promise.all([
    import('tesseract.js'),
    loadPdfJsDocument(bytes),
  ]);
  let worker: Awaited<ReturnType<typeof createWorker>> | null = null;
  let terminated = false;
  const terminateWorker = async () => {
    if (worker && !terminated) {
      terminated = true;
      await worker.terminate();
    }
  };
  const abortHandler = () => {
    void terminateWorker();
  };
  signal?.addEventListener('abort', abortHandler, { once: true });

  try {
    worker = await createWorker(language, undefined, {
      logger: (message) => {
        if (message.status === 'recognizing text') {
          onProgress?.(0, pdfDocument.numPages, `Preparing OCR: ${Math.round(message.progress * 100)}%`);
        }
      },
    });
    throwIfAborted(signal);

    const output: string[] = [];
    for (let pageNumber = 1; pageNumber <= pdfDocument.numPages; pageNumber += 1) {
      throwIfAborted(signal);
      const page = await pdfDocument.getPage(pageNumber);
      const canvas = document.createElement('canvas');
      try {
        const baseViewport = page.getViewport({ scale: 1 });
        const scale = Math.min(2, 2200 / Math.max(baseViewport.width, baseViewport.height));
        const viewport = page.getViewport({ scale: Math.max(1, scale) });
        canvas.width = Math.ceil(viewport.width);
        canvas.height = Math.ceil(viewport.height);
        const context = canvas.getContext('2d');
        if (!context) throw new Error('Could not create a canvas for OCR.');
        await page.render({ canvasContext: context, viewport, canvas }).promise;
        throwIfAborted(signal);
        const result = await worker.recognize(canvas);
        output.push(result.data.text.trim());
        onProgress?.(pageNumber, pdfDocument.numPages, `Recognized page ${pageNumber} of ${pdfDocument.numPages}.`);
      } finally {
        page.cleanup();
        canvas.width = 0;
        canvas.height = 0;
      }
    }
    return output.join('\n\n');
  } finally {
    signal?.removeEventListener('abort', abortHandler);
    await terminateWorker();
    await destroyPdfJsDocument(pdfDocument);
  }
}
