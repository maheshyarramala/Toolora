import type { PDFDocumentProxy } from 'pdfjs-dist';
import { FileText, Loader2 } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  destroyPdfJsDocument,
  loadPdfJsDocument,
  renderPdfPageToCanvas,
} from '../../services/pdf/pdfJsService';

export type PdfFitMode = 'custom' | 'width' | 'page';

export interface PdfPageCanvasProps {
  /** Either an already-open PDF.js proxy OR raw PDF bytes. */
  pdfDoc?: PDFDocumentProxy | null;
  pdfBytes?: Uint8Array | null;
  password?: string;
  pageNumber: number;
  scale?: number;
  fitMode?: PdfFitMode;
  rotationOffset?: number;
  maxWidthPx?: number;
  maxHeightPx?: number;
  className?: string;
  /** Optional overlay rendered directly over the rendered page bounds (e.g. signature placement). */
  overlay?: ReactNode;
  onPageDimensions?: (dims: { width: number; height: number }) => void;
}

export function PdfPageCanvas({
  pdfDoc,
  pdfBytes,
  password,
  pageNumber,
  scale = 1,
  fitMode = 'width',
  rotationOffset = 0,
  maxWidthPx = 760,
  maxHeightPx = 640,
  className = '',
  overlay,
  onPageDimensions,
}: PdfPageCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [rendering, setRendering] = useState(false);
  const [renderError, setRenderError] = useState<string | null>(null);
  const [dims, setDims] = useState<{ width: number; height: number } | null>(null);
  const onDimsRef = useRef(onPageDimensions);

  useEffect(() => {
    onDimsRef.current = onPageDimensions;
  });

  useEffect(() => {
    if (!pdfDoc && !pdfBytes) return;

    let cancelled = false;
    let ownedDoc: PDFDocumentProxy | null = null;

    const runRender = async () => {
      setRendering(true);
      setRenderError(null);

      try {
        let activeDoc = pdfDoc ?? null;
        if (!activeDoc && pdfBytes) {
          ownedDoc = await loadPdfJsDocument(pdfBytes, password);
          activeDoc = ownedDoc;
        }
        if (cancelled || !activeDoc) return;

        const safePageNum = Math.max(1, Math.min(activeDoc.numPages, pageNumber));
        const page = await activeDoc.getPage(safePageNum);
        const totalRotation = (page.rotate + rotationOffset + 360) % 360;
        const baseViewport = page.getViewport({ scale: 1, rotation: totalRotation });
        page.cleanup();

        if (cancelled) return;

        let effectiveScale = scale;
        const containerWidth = containerRef.current?.clientWidth || maxWidthPx;
        const availableWidth = Math.max(240, Math.min(containerWidth - 16, maxWidthPx));

        if (fitMode === 'width') {
          effectiveScale = availableWidth / Math.max(1, baseViewport.width);
        } else if (fitMode === 'page') {
          const widthScale = availableWidth / Math.max(1, baseViewport.width);
          const heightScale = Math.max(240, maxHeightPx) / Math.max(1, baseViewport.height);
          effectiveScale = Math.min(widthScale, heightScale);
        }

        effectiveScale = Math.max(0.25, Math.min(3, effectiveScale));

        const canvas = canvasRef.current;
        if (!canvas) return;

        const rendered = await renderPdfPageToCanvas(
          activeDoc,
          safePageNum,
          canvas,
          effectiveScale,
          rotationOffset,
        );

        if (!cancelled) {
          setDims(rendered);
          onDimsRef.current?.(rendered);
        }
      } catch (err) {
        if (!cancelled) {
          const msg = err instanceof Error ? err.message : 'Preview unavailable in this browser.';
          setRenderError(msg);
        }
      } finally {
        if (!cancelled) {
          setRendering(false);
        }
        if (ownedDoc) {
          void destroyPdfJsDocument(ownedDoc);
        }
      }
    };

    void runRender();

    return () => {
      cancelled = true;
      if (ownedDoc) {
        void destroyPdfJsDocument(ownedDoc);
      }
    };
  }, [pdfDoc, pdfBytes, password, pageNumber, scale, fitMode, rotationOffset, maxWidthPx, maxHeightPx]);

  return (
    <div
      ref={containerRef}
      className={`relative flex min-h-[220px] items-center justify-center overflow-auto rounded-lg border border-slate-200 bg-slate-100/80 p-3 dark:border-slate-800 dark:bg-slate-950/70 ${className}`}
    >
      {renderError ? (
        <div className="flex max-w-sm flex-col items-center py-8 text-center">
          <FileText className="h-8 w-8 text-slate-400" aria-hidden="true" />
          <p className="mt-2 text-sm font-medium text-slate-700 dark:text-slate-300">
            Page {pageNumber} preview unavailable
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{renderError}</p>
        </div>
      ) : (
        <div
          className="relative inline-block bg-white shadow-sm ring-1 ring-slate-200 dark:ring-slate-700"
          style={dims ? { width: dims.width, height: dims.height } : undefined}
        >
          <canvas
            ref={canvasRef}
            aria-label={`Preview of PDF page ${pageNumber}`}
            className="block max-w-full"
          />
          {overlay && <div className="absolute inset-0">{overlay}</div>}
        </div>
      )}

      {rendering && (
        <div
          aria-live="polite"
          className="absolute inset-0 flex items-center justify-center bg-slate-900/10 backdrop-blur-[1px] dark:bg-slate-950/30"
        >
          <span className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200">
            <Loader2 className="h-3.5 w-3.5 animate-spin text-indigo-600" aria-hidden="true" />
            Rendering page {pageNumber}...
          </span>
        </div>
      )}
    </div>
  );
}
