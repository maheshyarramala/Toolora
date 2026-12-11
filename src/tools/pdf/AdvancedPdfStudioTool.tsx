import type { PDFDocumentProxy } from 'pdfjs-dist';
import {
  AlertTriangle,
  Download,
  FileImage,
  FileText,
  LoaderCircle,
  Search,
  X,
} from 'lucide-react';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { FileUploader } from '../../components/engine';
import { PdfPageCanvas } from '../../components/pdf/PdfPageCanvas';
import { PdfThumbnailGrid, type PdfThumbnailItem } from '../../components/pdf/PdfThumbnailGrid';
import { useProcessingLifecycle } from '../../hooks/useProcessingLifecycle';
import { useSinglePdfSource } from '../../hooks/useSinglePdfSource';
import {
  downloadBlob,
  generateOutputFilename,
  readFileAsArrayBuffer,
} from '../../services/fileService';
import { validateFiles } from '../../services/fileValidationService';
import { SINGLE_PDF_VALIDATION } from '../../services/pdf/pdfValidationPreset';
import {
  destroyPdfJsDocument,
  loadPdfJsDocument,
  searchPdfDocumentText,
  type PdfTextSearchMatch,
} from '../../services/pdf/pdfJsService';
import {
  exportPdfStudioDocument,
  extractPdfText,
  inspectPdfStudioFormFields,
  recognizePdfText,
  type PdfStudioFormField,
  type PdfStudioMetadata,
} from '../../services/pdf/pdfStudioService';
import type { ToolDefinition } from '../../types/tool';

type AnnotationMode = 'select' | 'highlight' | 'underline' | 'strike' | 'draw' | 'text' | 'image';

const LANGUAGES = [
  { code: 'eng', name: 'English' },
  { code: 'spa', name: 'Spanish' },
  { code: 'fra', name: 'French' },
  { code: 'deu', name: 'German' },
  { code: 'ita', name: 'Italian' },
  { code: 'por', name: 'Portuguese' },
];

const ANNOTATION_MODES: Array<{ value: AnnotationMode; label: string }> = [
  { value: 'select', label: 'Select' },
  { value: 'highlight', label: 'Highlight' },
  { value: 'underline', label: 'Underline' },
  { value: 'strike', label: 'Strike-through' },
  { value: 'draw', label: 'Draw' },
  { value: 'text', label: 'Add text' },
  { value: 'image', label: 'Add image' },
];

const EMPTY_METADATA: PdfStudioMetadata = {
  title: '',
  author: '',
  subject: '',
  keywords: '',
  creator: '',
  producer: '',
};

function messageFromError(error: unknown): string {
  return error instanceof Error ? error.message : 'The PDF operation failed.';
}

function canvasToPngBytes(canvas: HTMLCanvasElement): Promise<Uint8Array> {
  const blobPromise = new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((result) => {
      if (result) resolve(result);
      else reject(new Error('Could not encode the annotation layer.'));
    }, 'image/png');
  });
  return blobPromise.then(async (blob) => new Uint8Array(await blob.arrayBuffer()));
}

function cloneCanvas(source: HTMLCanvasElement): HTMLCanvasElement {
  const clone = document.createElement('canvas');
  clone.width = source.width;
  clone.height = source.height;
  const context = clone.getContext('2d');
  if (!context) throw new Error('Could not preserve the annotation layer.');
  context.drawImage(source, 0, 0);
  return clone;
}

export default function AdvancedPdfStudioTool({ tool }: { tool: ToolDefinition }) {
  const lifecycle = useProcessingLifecycle({
    validation: SINGLE_PDF_VALIDATION,
    multiple: false,
  });
  const activeFile = lifecycle.files[0];
  const pdfSource = useSinglePdfSource(activeFile, { includeMetadata: true });

  const [activePage, setActivePage] = useState(1);
  const [pdfDocument, setPdfDocument] = useState<PDFDocumentProxy | null>(null);
  const [metadata, setMetadata] = useState<PdfStudioMetadata>(EMPTY_METADATA);
  const [formFields, setFormFields] = useState<PdfStudioFormField[]>([]);
  const [formValues, setFormValues] = useState<Record<string, string>>({});
  const [annotationMode, setAnnotationMode] = useState<AnnotationMode>('select');
  const [annotationColor, setAnnotationColor] = useState('#facc15');
  const [annotationText, setAnnotationText] = useState('');
  const [annotationImage, setAnnotationImage] = useState<ImageBitmap | null>(null);
  const [annotationSize, setAnnotationSize] = useState(22);
  const [pageDimensions, setPageDimensions] = useState<{ width: number; height: number } | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchMatches, setSearchMatches] = useState<PdfTextSearchMatch[]>([]);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [isSearching, setIsSearching] = useState(false);
  const [ocrLanguage, setOcrLanguage] = useState('eng');
  const [ocrProgress, setOcrProgress] = useState('');
  const [ocrText, setOcrText] = useState('');
  const [isOcrRunning, setIsOcrRunning] = useState(false);
  const [operationError, setOperationError] = useState<string | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [compareBytes, setCompareBytes] = useState<Uint8Array | null>(null);
  const [compareName, setCompareName] = useState('');
  const [comparePageCount, setComparePageCount] = useState(0);
  const [compareError, setCompareError] = useState<string | null>(null);
  const [cropEnabled, setCropEnabled] = useState(false);
  const [cropValues, setCropValues] = useState({ left: '0', top: '0', width: '100', height: '100' });

  const annotationCanvasRef = useRef<HTMLCanvasElement>(null);
  const annotationLayersRef = useRef(new Map<number, HTMLCanvasElement>());
  const annotatedPagesRef = useRef(new Set<number>());
  const renderedAnnotationPageRef = useRef(1);
  const drawingRef = useRef<{ x: number; y: number } | null>(null);
  const ocrAbortRef = useRef<AbortController | null>(null);
  const searchAbortRef = useRef<AbortController | null>(null);
  const compareInputRef = useRef<HTMLInputElement>(null);

  const totalPages = pdfDocument?.numPages ?? pdfSource.pageCount;
  const safePage = Math.max(1, Math.min(Math.max(1, totalPages), activePage));
  const thumbnailItems = useMemo<PdfThumbnailItem[]>(
    () => Array.from({ length: totalPages }, (_, index) => ({
      id: `studio-page-${index + 1}`,
      sourcePageNumber: index + 1,
    })),
    [totalPages],
  );

  useEffect(() => {
    if (!pdfSource.bytes) return;

    let cancelled = false;
    let openedDocument: PDFDocumentProxy | null = null;
    const bytes = pdfSource.bytes;
    const sourceMetadata = pdfSource.metadata;
    const open = async () => {
      try {
        openedDocument = await loadPdfJsDocument(bytes);
        if (sourceMetadata && !cancelled) {
          setMetadata({
            title: sourceMetadata.title ?? '',
            author: sourceMetadata.author ?? '',
            subject: sourceMetadata.subject ?? '',
            keywords: sourceMetadata.keywords ?? '',
            creator: sourceMetadata.creator ?? '',
            producer: sourceMetadata.producer ?? '',
          });
        }
        let fields: PdfStudioFormField[] = [];
        try {
          fields = await inspectPdfStudioFormFields(bytes);
        } catch (error) {
          if (!cancelled) {
            setOperationError(`PDF opened, but form field detection was unavailable: ${messageFromError(error)}`);
          }
        }
        if (cancelled) {
          await destroyPdfJsDocument(openedDocument);
          return;
        }
        setPdfDocument(openedDocument);
        setFormFields(fields);
        setFormValues(Object.fromEntries(fields.map((field) => [field.name, field.value])));
      } catch (error) {
        if (!cancelled) setOperationError(messageFromError(error));
      }
    };

    void open();
    return () => {
      cancelled = true;
      if (openedDocument) void destroyPdfJsDocument(openedDocument);
    };
  }, [pdfSource.bytes, pdfSource.metadata]);

  useEffect(() => () => {
      ocrAbortRef.current?.abort();
      searchAbortRef.current?.abort();
    }, []);

  useEffect(() => () => annotationImage?.close(), [annotationImage]);

  useEffect(() => {
    const canvas = annotationCanvasRef.current;
    if (!canvas || !pageDimensions) return;
    if (
      renderedAnnotationPageRef.current === safePage
      && annotatedPagesRef.current.has(safePage)
    ) {
      annotationLayersRef.current.set(safePage, cloneCanvas(canvas));
    }
    canvas.width = pageDimensions.width;
    canvas.height = pageDimensions.height;
    const context = canvas.getContext('2d');
    const savedLayer = annotationLayersRef.current.get(safePage);
    if (context && savedLayer) {
      context.drawImage(savedLayer, 0, 0, canvas.width, canvas.height);
    }
    renderedAnnotationPageRef.current = safePage;
  }, [pageDimensions, safePage]);

  const clearAnnotations = useCallback(() => {
    const canvas = annotationCanvasRef.current;
    const context = canvas?.getContext('2d');
    if (canvas && context) context.clearRect(0, 0, canvas.width, canvas.height);
    annotationLayersRef.current.delete(safePage);
    annotatedPagesRef.current.delete(safePage);
  }, [safePage]);

  const saveAnnotationLayer = useCallback((pageNumber = safePage) => {
    const canvas = annotationCanvasRef.current;
    if (!canvas || !annotatedPagesRef.current.has(pageNumber)) return;
    annotationLayersRef.current.set(pageNumber, cloneCanvas(canvas));
  }, [safePage]);

  const goToPage = useCallback((pageNumber: number) => {
    saveAnnotationLayer();
    setActivePage(pageNumber);
  }, [saveAnnotationLayer]);

  const getCanvasPoint = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    const canvas = event.currentTarget;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / Math.max(1, rect.width)) * canvas.width,
      y: ((event.clientY - rect.top) / Math.max(1, rect.height)) * canvas.height,
    };
  };

  const handleAnnotationPointerDown = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    if (annotationMode === 'select') return;
    const canvas = event.currentTarget;
    const context = canvas.getContext('2d');
    if (!context) return;
    const point = getCanvasPoint(event);
    canvas.setPointerCapture(event.pointerId);
    drawingRef.current = point;

    if (annotationMode === 'draw') {
      context.strokeStyle = annotationColor;
      context.lineWidth = Math.max(1, annotationSize * (canvas.width / Math.max(1, canvas.clientWidth)) / 5);
      context.lineCap = 'round';
      context.lineJoin = 'round';
      context.beginPath();
      context.moveTo(point.x, point.y);
    } else if (annotationMode === 'text' && annotationText.trim()) {
      context.fillStyle = annotationColor;
      context.font = `${Math.max(12, annotationSize * (canvas.width / Math.max(1, canvas.clientWidth)))}px sans-serif`;
      context.fillText(annotationText.trim(), point.x, point.y);
      drawingRef.current = null;
      annotatedPagesRef.current.add(safePage);
    } else if (annotationMode === 'image' && annotationImage) {
      const maxWidth = canvas.width * 0.35;
      const scale = Math.min(1, maxWidth / annotationImage.width);
      context.drawImage(
        annotationImage,
        point.x,
        point.y,
        annotationImage.width * scale,
        annotationImage.height * scale,
      );
      drawingRef.current = null;
      annotatedPagesRef.current.add(safePage);
    }
  };

  const handleAnnotationPointerMove = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    const start = drawingRef.current;
    const canvas = event.currentTarget;
    const context = canvas.getContext('2d');
    if (!start || !context || annotationMode !== 'draw') return;
    const point = getCanvasPoint(event);
    context.lineTo(point.x, point.y);
    context.stroke();
    annotatedPagesRef.current.add(safePage);
  };

  const handleAnnotationPointerUp = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    const start = drawingRef.current;
    const canvas = event.currentTarget;
    const context = canvas.getContext('2d');
    if (!start || !context) return;
    const point = getCanvasPoint(event);
    if (annotationMode === 'highlight') {
      context.globalAlpha = 0.35;
      context.fillStyle = annotationColor;
      context.fillRect(start.x, start.y, point.x - start.x, Math.max(14, point.y - start.y));
      context.globalAlpha = 1;
    } else if (annotationMode === 'underline' || annotationMode === 'strike') {
      context.strokeStyle = annotationColor;
      context.lineWidth = Math.max(2, annotationSize * (canvas.width / Math.max(1, canvas.clientWidth)) / 8);
      context.beginPath();
      context.moveTo(start.x, start.y);
      context.lineTo(point.x, start.y);
      context.stroke();
    }
    annotatedPagesRef.current.add(safePage);
    drawingRef.current = null;
  };

  const handleImageSelection = async (file?: File) => {
    if (!file) return;
    if (!file.type.startsWith('image/') || file.size > 10 * 1024 * 1024) {
      setOperationError('Choose an image file smaller than 10 MB.');
      return;
    }
    try {
      const next = await createImageBitmap(file);
      annotationImage?.close();
      setAnnotationImage(next);
      setAnnotationMode('image');
      setOperationError(null);
    } catch (error) {
      setOperationError(`Could not load this image: ${messageFromError(error)}`);
    }
  };

  const handleSearch = async () => {
    if (!pdfDocument || !searchQuery.trim()) {
      setSearchMatches([]);
      setSearchError(null);
      return;
    }
    searchAbortRef.current?.abort();
    const controller = new AbortController();
    searchAbortRef.current = controller;
    setIsSearching(true);
    setSearchError(null);
    try {
      const results = await searchPdfDocumentText(pdfDocument, searchQuery, controller.signal);
      if (!controller.signal.aborted) {
        setSearchMatches(results);
        if (results[0]) goToPage(results[0].pageNumber);
      }
    } catch (error) {
      if (!controller.signal.aborted) setSearchError(messageFromError(error));
    } finally {
      if (!controller.signal.aborted) setIsSearching(false);
    }
  };

  const handleExtractText = async () => {
    if (!pdfSource.bytes) return;
    setOperationError(null);
    setIsSearching(true);
    try {
      const text = await extractPdfText(pdfSource.bytes);
      if (!text.trim()) {
        setOcrText('');
        setOperationError('No selectable text was found. Use OCR for scanned pages.');
      } else {
        setOcrText(text);
      }
    } catch (error) {
      setOperationError(messageFromError(error));
    } finally {
      setIsSearching(false);
    }
  };

  const handleOcr = async () => {
    if (!pdfSource.bytes) return;
    const controller = new AbortController();
    ocrAbortRef.current = controller;
    setIsOcrRunning(true);
    setOcrProgress('Starting local OCR worker…');
    setOcrText('');
    setOperationError(null);
    try {
      const text = await recognizePdfText(
        pdfSource.bytes,
        ocrLanguage,
        controller.signal,
        (_page, _total, message) => setOcrProgress(message),
      );
      if (!controller.signal.aborted) setOcrText(text);
    } catch (error) {
      if (!controller.signal.aborted) setOperationError(messageFromError(error));
    } finally {
      if (ocrAbortRef.current === controller) ocrAbortRef.current = null;
      setIsOcrRunning(false);
      setOcrProgress('');
    }
  };

  const handleCompareSelection = async (file?: File) => {
    if (!file) return;
    setCompareError(null);
    const validation = await validateFiles([file], [], SINGLE_PDF_VALIDATION);
    if (!validation.accepted.length) {
      setCompareError(validation.errors[0]?.message ?? 'Choose a valid PDF smaller than 50 MB.');
      return;
    }
    try {
      const bytes = new Uint8Array(await readFileAsArrayBuffer(file));
      const document = await loadPdfJsDocument(bytes);
      setComparePageCount(document.numPages);
      setCompareBytes(bytes);
      setCompareName(file.name);
      setCompareError(null);
      await destroyPdfJsDocument(document);
    } catch (error) {
      setCompareError(messageFromError(error));
    }
  };

  const handleExport = async () => {
    if (!pdfSource.bytes || !activeFile) return;
    setIsExporting(true);
    setOperationError(null);
    try {
      saveAnnotationLayer();
      const annotationLayers = [];
      for (const pageNumber of annotatedPagesRef.current) {
        const canvas = annotationLayersRef.current.get(pageNumber);
        if (canvas) {
          annotationLayers.push({ pageNumber, png: await canvasToPngBytes(canvas) });
        }
      }
      const crop = cropEnabled
        ? {
            pageNumber: safePage,
            leftPercent: Number(cropValues.left),
            topPercent: Number(cropValues.top),
            widthPercent: Number(cropValues.width),
            heightPercent: Number(cropValues.height),
          }
        : undefined;
      if (crop && Object.values(cropValues).some((value) => !Number.isFinite(Number(value)))) {
        throw new Error('Crop values must be valid percentages.');
      }
      const output = await exportPdfStudioDocument(pdfSource.bytes, {
        metadata,
        formValues,
        annotationLayers,
        crop,
      });
      downloadBlob(
        new Blob([output.slice().buffer], { type: 'application/pdf' }),
        generateOutputFilename(activeFile.name, 'studio-edited', '.pdf'),
      );
    } catch (error) {
      setOperationError(messageFromError(error));
    } finally {
      setIsExporting(false);
    }
  };

  const handleReset = () => {
    ocrAbortRef.current?.abort();
    searchAbortRef.current?.abort();
    setPdfDocument(null);
    setCompareBytes(null);
    setCompareName('');
    setComparePageCount(0);
    setCompareError(null);
    setSearchQuery('');
    setSearchMatches([]);
    setOcrText('');
    setFormFields([]);
    setFormValues({});
    setActivePage(1);
    clearAnnotations();
    annotationLayersRef.current.clear();
    annotatedPagesRef.current.clear();
    renderedAnnotationPageRef.current = 1;
    setMetadata(EMPTY_METADATA);
    lifecycle.resetWorkspace();
  };

  const handleSourceChange = (files: FileList | File[]) => {
    setOperationError(null);
    setPdfDocument(null);
    setActivePage(1);
    setSearchMatches([]);
    setOcrText('');
    setFormFields([]);
    setFormValues({});
    setMetadata(EMPTY_METADATA);
    clearAnnotations();
    annotationLayersRef.current.clear();
    annotatedPagesRef.current.clear();
    renderedAnnotationPageRef.current = 1;
    void lifecycle.addFiles(files);
  };

  const renderFormField = (field: PdfStudioFormField) => {
    const value = formValues[field.name] ?? '';
    if (field.type === 'unsupported') {
      return <p className="text-xs text-slate-500">Unsupported field type</p>;
    }
    if (field.type === 'checkbox') {
      return (
        <input
          type="checkbox"
          checked={value === 'true'}
          onChange={(event) => setFormValues((previous) => ({
            ...previous,
            [field.name]: event.target.checked ? 'true' : 'false',
          }))}
          aria-label={field.name}
          className="h-4 w-4 accent-indigo-600"
        />
      );
    }
    if (field.type === 'dropdown' || field.type === 'radio' || field.type === 'option-list') {
      return (
        <select
          value={value}
          onChange={(event) => setFormValues((previous) => ({ ...previous, [field.name]: event.target.value }))}
          aria-label={field.name}
          className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
        >
          <option value="">Select…</option>
          {field.options.map((option) => <option key={option} value={option}>{option}</option>)}
        </select>
      );
    }
    return (
      <input
        value={value}
        onChange={(event) => setFormValues((previous) => ({ ...previous, [field.name]: event.target.value }))}
        aria-label={field.name}
        className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
      />
    );
  };

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-indigo-200 bg-indigo-50/70 p-4 dark:border-indigo-900/70 dark:bg-indigo-950/30">
        <div className="flex items-start gap-3">
          <FileText className="mt-0.5 h-5 w-5 shrink-0 text-indigo-700 dark:text-indigo-300" aria-hidden="true" />
          <div>
            <h2 className="font-semibold text-slate-950 dark:text-white">{tool.name}</h2>
            <p className="mt-1 text-sm text-slate-700 dark:text-slate-300">
              Files remain on this device. OCR downloads its worker, WebAssembly engine and selected language data on first use; your PDF is processed locally and is not uploaded.
            </p>
          </div>
        </div>
      </div>

      <FileUploader
        files={lifecycle.files}
        onFilesSelected={handleSourceChange}
        onRemoveFile={handleReset}
        onClearAll={handleReset}
        validationRules={SINGLE_PDF_VALIDATION}
        validationErrors={lifecycle.validationErrors}
        validationWarnings={lifecycle.validationWarnings}
        multiple={false}
        isValidating={lifecycle.status === 'validating'}
        title="Open a PDF in Advanced PDF Studio"
      />

      {pdfSource.error && <div role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-800 dark:bg-rose-950/40 dark:text-rose-200">{pdfSource.error}</div>}
      {operationError && (
        <div role="alert" className="flex items-start gap-2 rounded-lg bg-rose-50 p-3 text-sm text-rose-800 dark:bg-rose-950/40 dark:text-rose-200">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{operationError}</span>
        </div>
      )}

      {activeFile && pdfSource.bytes && (
        <div className="space-y-3">
          {activeFile.size > 25 * 1024 * 1024 && (
            <p role="status" className="rounded-lg bg-amber-50 p-3 text-xs text-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
              Large file: rendering, OCR and editing may use substantial memory. The upload limit is 50 MB.
            </p>
          )}
          {totalPages > 200 && (
            <p role="status" className="rounded-lg bg-amber-50 p-3 text-xs text-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
              This document has {totalPages} pages. OCR may take a long time and can be cancelled.
            </p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
            <span className="max-w-full truncate text-sm font-semibold text-slate-800 dark:text-slate-200">{activeFile.name} · {totalPages} pages</span>
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" onClick={() => compareInputRef.current?.click()} className="min-h-9 rounded-lg border border-slate-300 px-3 text-xs font-semibold dark:border-slate-700">Compare PDF</button>
              <input
                ref={compareInputRef}
                type="file"
                accept=".pdf,application/pdf"
                className="sr-only"
                aria-label="Choose comparison PDF"
                onChange={(event) => {
                  void handleCompareSelection(event.target.files?.[0]);
                  event.target.value = '';
                }}
              />
              {compareBytes && (
                <button type="button" onClick={() => { setCompareBytes(null); setCompareName(''); setComparePageCount(0); }} className="min-h-9 rounded-lg border border-slate-300 px-3 text-xs dark:border-slate-700">
                  Remove {compareName} <X className="ml-1 inline h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
              <button type="button" onClick={() => downloadBlob(activeFile.file, activeFile.name)} className="min-h-9 rounded-lg border border-slate-300 px-3 text-xs font-semibold dark:border-slate-700">Download original</button>
              <button type="button" disabled={isExporting} onClick={() => void handleExport()} className="inline-flex min-h-9 items-center gap-2 rounded-lg bg-indigo-700 px-3 text-xs font-semibold text-white disabled:opacity-50">
                {isExporting && <LoaderCircle className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
                Export edited PDF
              </button>
            </div>
          </div>

          {compareError && <p role="alert" className="text-xs text-rose-700 dark:text-rose-300">{compareError}</p>}

          <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
            <span className="mr-1 text-xs font-semibold text-slate-600 dark:text-slate-300">Markup:</span>
            {ANNOTATION_MODES.map((mode) => (
              <button
                key={mode.value}
                type="button"
                aria-pressed={annotationMode === mode.value}
                onClick={() => setAnnotationMode(mode.value)}
                className={`min-h-8 rounded-md px-2.5 text-xs font-medium ${annotationMode === mode.value ? 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-200' : 'border border-slate-200 text-slate-700 dark:border-slate-700 dark:text-slate-300'}`}
              >
                {mode.label}
              </button>
            ))}
            <label className="flex items-center gap-1 text-xs">
              <span className="sr-only">Annotation color</span>
              <input type="color" value={annotationColor} onChange={(event) => setAnnotationColor(event.target.value)} aria-label="Annotation color" className="h-8 w-9 cursor-pointer rounded border-0 bg-transparent" />
            </label>
            <label className="flex items-center gap-1 text-xs text-slate-600 dark:text-slate-300">
              Size
              <input type="number" min="8" max="72" value={annotationSize} onChange={(event) => setAnnotationSize(Math.max(8, Math.min(72, Number(event.target.value) || 8)))} className="w-14 rounded border border-slate-300 px-1.5 py-1 dark:border-slate-700 dark:bg-slate-950" />
            </label>
            {annotationMode === 'text' && <input value={annotationText} onChange={(event) => setAnnotationText(event.target.value)} aria-label="Annotation text" placeholder="Text to place" className="min-h-8 min-w-32 rounded border border-slate-300 px-2 text-xs dark:border-slate-700 dark:bg-slate-950" />}
            {annotationMode === 'image' && (
              <label className="inline-flex min-h-8 cursor-pointer items-center gap-1 rounded border border-slate-300 px-2 text-xs dark:border-slate-700">
                <FileImage className="h-3.5 w-3.5" aria-hidden="true" /> Choose image
                <input type="file" accept="image/*" className="sr-only" aria-label="Choose annotation image" onChange={(event) => { void handleImageSelection(event.target.files?.[0]); event.target.value = ''; }} />
              </label>
            )}
            <button type="button" onClick={clearAnnotations} className="ml-auto min-h-8 rounded border border-slate-300 px-2.5 text-xs dark:border-slate-700">Clear marks</button>
            <span className="w-full text-xs text-slate-500">Marks are flattened into a page image layer on export, not saved as editable PDF annotations.</span>
          </div>

          <div className={`grid min-w-0 gap-3 ${compareBytes ? 'xl:grid-cols-[190px_minmax(0,1fr)_minmax(0,1fr)_300px]' : 'lg:grid-cols-[190px_minmax(0,1fr)_320px]'}`}>
            <aside aria-label="PDF pages" className="max-h-[720px] overflow-y-auto rounded-xl border border-slate-200 bg-slate-50 p-2 dark:border-slate-800 dark:bg-slate-950/50">
              <h3 className="px-2 py-1 text-xs font-bold uppercase tracking-wide text-slate-500">Pages</h3>
              {thumbnailItems.length > 0 && (
                <PdfThumbnailGrid
                  pdfBytes={pdfSource.bytes}
                  items={thumbnailItems}
                  activePageNumber={safePage}
                  maxThumbnailsToRender={Math.min(200, Math.max(60, totalPages))}
                  onPageClick={goToPage}
                />
              )}
            </aside>

            <main aria-label="PDF preview" className="min-w-0 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <button type="button" disabled={safePage <= 1} onClick={() => goToPage(safePage - 1)} className="min-h-9 rounded-lg border border-slate-300 px-3 text-sm disabled:opacity-40 dark:border-slate-700">Previous</button>
                  <span className="text-xs tabular-nums text-slate-600 dark:text-slate-300">Page {safePage} of {totalPages}</span>
                  <button type="button" disabled={safePage >= totalPages} onClick={() => goToPage(safePage + 1)} className="min-h-9 rounded-lg border border-slate-300 px-3 text-sm disabled:opacity-40 dark:border-slate-700">Next</button>
                </div>
                <button type="button" onClick={() => void handleExtractText()} disabled={isSearching} className="min-h-9 rounded-lg border border-slate-300 px-3 text-xs font-semibold disabled:opacity-50 dark:border-slate-700">
                  Extract selectable text
                </button>
              </div>
              <div className={compareBytes ? 'grid min-w-0 gap-3 2xl:grid-cols-2' : ''}>
                <PdfPageCanvas
                  pdfDoc={pdfDocument}
                  pageNumber={safePage}
                  fitMode="width"
                  maxWidthPx={compareBytes ? 680 : 900}
                  maxHeightPx={760}
                  onPageDimensions={setPageDimensions}
                  overlay={
                    <canvas
                      ref={annotationCanvasRef}
                      aria-label="PDF annotation canvas"
                      className={`absolute inset-0 h-full w-full ${annotationMode === 'select' ? 'pointer-events-none' : 'touch-none cursor-crosshair'}`}
                      onPointerDown={handleAnnotationPointerDown}
                      onPointerMove={handleAnnotationPointerMove}
                      onPointerUp={handleAnnotationPointerUp}
                      onPointerCancel={handleAnnotationPointerUp}
                    />
                  }
                />
                {compareBytes && (
                  <section aria-label={`Comparison preview ${compareName}`} className="min-w-0">
                    <h3 className="mb-1 truncate text-xs font-semibold text-slate-600 dark:text-slate-300">{compareName} · page {safePage}</h3>
                    <PdfPageCanvas pdfBytes={compareBytes} pageNumber={Math.min(safePage, comparePageCount)} fitMode="width" maxWidthPx={680} maxHeightPx={760} />
                  </section>
                )}
              </div>
              {compareBytes && comparePageCount < totalPages && (
                <p className="text-xs text-amber-700">The comparison document has fewer pages ({comparePageCount}) than the original ({totalPages}); its last page is shown for unmatched pages.</p>
              )}
            </main>

            <aside aria-label="PDF properties and tools" className="max-h-[820px] space-y-4 overflow-y-auto rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
              <section className="space-y-2">
                <h3 className="text-sm font-bold">Search text</h3>
                <div className="flex gap-1.5">
                  <input value={searchQuery} onChange={(event) => setSearchQuery(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') void handleSearch(); }} aria-label="Search PDF text" placeholder="Search document" className="min-w-0 flex-1 rounded-lg border border-slate-300 px-2 py-2 text-xs dark:border-slate-700 dark:bg-slate-950" />
                  <button type="button" onClick={() => void handleSearch()} aria-label="Search PDF" className="rounded-lg bg-indigo-700 px-2.5 text-white"><Search className="h-4 w-4" aria-hidden="true" /></button>
                </div>
                {searchError && <p role="alert" className="text-xs text-rose-700">{searchError}</p>}
                {searchMatches.map((match) => (
                  <button key={match.pageNumber} type="button" onClick={() => goToPage(match.pageNumber)} className="block w-full rounded-md bg-slate-50 p-2 text-left text-xs dark:bg-slate-950">
                    <span className="font-semibold">Page {match.pageNumber} · {match.matchCount} match(es)</span>
                    <span className="mt-1 block text-slate-600 dark:text-slate-400">{match.snippet}</span>
                  </button>
                ))}
                {searchMatches.length === 0 && searchQuery && !isSearching && <p className="text-xs text-slate-500">No selectable text matches. Scanned pages require OCR.</p>}
              </section>

              <section className="space-y-2 border-t border-slate-200 pt-3 dark:border-slate-800">
                <h3 className="text-sm font-bold">OCR & extraction</h3>
                <div className="flex gap-2">
                  <select value={ocrLanguage} onChange={(event) => setOcrLanguage(event.target.value)} aria-label="OCR language" className="min-h-9 min-w-0 flex-1 rounded-lg border border-slate-300 px-2 text-xs dark:border-slate-700 dark:bg-slate-950">
                    {LANGUAGES.map((language) => <option key={language.code} value={language.code}>{language.name}</option>)}
                  </select>
                  {isOcrRunning
                    ? <button type="button" onClick={() => ocrAbortRef.current?.abort()} className="min-h-9 rounded-lg border border-rose-300 px-2 text-xs text-rose-700 dark:border-rose-900 dark:text-rose-300">Cancel OCR</button>
                    : <button type="button" onClick={() => void handleOcr()} className="min-h-9 rounded-lg bg-indigo-700 px-2.5 text-xs font-semibold text-white">Run OCR</button>}
                </div>
                {ocrProgress && <p role="status" className="text-xs text-slate-500">{ocrProgress}</p>}
                {ocrText && (
                  <>
                    <textarea readOnly value={ocrText} aria-label="Extracted or OCR text" rows={6} className="w-full rounded-lg border border-slate-300 p-2 text-xs dark:border-slate-700 dark:bg-slate-950" />
                    <button type="button" onClick={() => downloadBlob(new Blob([ocrText], { type: 'text/plain;charset=utf-8' }), generateOutputFilename(activeFile.name, 'extracted-text', '.txt'))} className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-slate-300 px-2.5 text-xs dark:border-slate-700">
                      <Download className="h-3.5 w-3.5" aria-hidden="true" /> Download text
                    </button>
                  </>
                )}
                <p className="text-[11px] leading-relaxed text-slate-500">OCR produces plain text and does not preserve the scanned page’s layout, fonts, tables or formatting. Language data is fetched on first use and cached by Tesseract.js.</p>
              </section>

              <section className="space-y-2 border-t border-slate-200 pt-3 dark:border-slate-800">
                <h3 className="text-sm font-bold">Document metadata</h3>
                {([
                  ['title', 'Title'],
                  ['author', 'Author'],
                  ['subject', 'Subject'],
                  ['keywords', 'Keywords (comma-separated)'],
                  ['creator', 'Creator'],
                  ['producer', 'Producer'],
                ] as Array<[keyof PdfStudioMetadata, string]>).map(([key, label]) => (
                  <label key={key} className="block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                    {label}
                    <input value={metadata[key]} onChange={(event) => setMetadata((previous) => ({ ...previous, [key]: event.target.value }))} className="mt-1 w-full rounded-lg border border-slate-300 px-2 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100" />
                  </label>
                ))}
              </section>

              <section className="space-y-2 border-t border-slate-200 pt-3 dark:border-slate-800">
                <h3 className="text-sm font-bold">PDF form fields</h3>
                {formFields.length === 0
                  ? <p className="text-xs text-slate-500">No AcroForm fields detected. XFA forms and some custom widgets are not supported.</p>
                  : formFields.map((field) => (
                    <label key={field.name} className="flex flex-col gap-1 text-[11px] font-medium text-slate-600 dark:text-slate-400">
                      {field.name}
                      {renderFormField(field)}
                    </label>
                  ))}
              </section>

              <section className="space-y-2 border-t border-slate-200 pt-3 dark:border-slate-800">
                <label className="flex items-center gap-2 text-sm font-bold">
                  <input type="checkbox" checked={cropEnabled} onChange={(event) => setCropEnabled(event.target.checked)} className="accent-indigo-600" />
                  Crop current page
                </label>
                {cropEnabled && (
                  <div className="grid grid-cols-2 gap-2">
                    {([
                      ['left', 'Left %'],
                      ['top', 'Top %'],
                      ['width', 'Width %'],
                      ['height', 'Height %'],
                    ] as const).map(([key, label]) => (
                      <label key={key} className="text-[11px] text-slate-600 dark:text-slate-400">
                        {label}
                        <input type="number" min="0" max="100" value={cropValues[key]} onChange={(event) => setCropValues((previous) => ({ ...previous, [key]: event.target.value }))} className="mt-1 w-full rounded-lg border border-slate-300 px-2 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950" />
                      </label>
                    ))}
                  </div>
                )}
                <p className="text-[11px] text-slate-500">PDF crop boxes hide content outside the selected bounds; they do not erase it.</p>
              </section>
            </aside>
          </div>
        </div>
      )}
    </div>
  );
}
