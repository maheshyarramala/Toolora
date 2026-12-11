import type { PDFDocumentProxy } from 'pdfjs-dist';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  FileText,
  GripVertical,
  RotateCcw,
  RotateCw,
  Trash2,
} from 'lucide-react';
import { useEffect, useState, type DragEvent } from 'react';
import {
  destroyPdfJsDocument,
  loadPdfJsDocument,
  renderPdfPageToDataUrl,
  yieldToMainThread,
} from '../../services/pdf/pdfJsService';

export interface PdfThumbnailItem {
  id: string;
  sourcePageNumber: number;
  rotationDelta?: number;
  selected?: boolean;
}

export interface PdfThumbnailGridProps {
  pdfDoc?: PDFDocumentProxy | null;
  pdfBytes?: Uint8Array | null;
  password?: string;
  items: PdfThumbnailItem[];
  selectable?: boolean;
  rotatable?: boolean;
  reorderable?: boolean;
  deletable?: boolean;
  activePageNumber?: number;
  maxThumbnailsToRender?: number;
  onToggleSelect?: (itemId: string) => void;
  onRotateItem?: (itemId: string, deltaDegrees: number) => void;
  onReorderItems?: (fromIndex: number, toIndex: number) => void;
  onDeleteItem?: (itemId: string) => void;
  onPageClick?: (sourcePageNumber: number) => void;
}

export function PdfThumbnailGrid({
  pdfDoc,
  pdfBytes,
  password,
  items,
  selectable = false,
  rotatable = false,
  reorderable = false,
  deletable = false,
  activePageNumber,
  maxThumbnailsToRender = 60,
  onToggleSelect,
  onRotateItem,
  onReorderItems,
  onDeleteItem,
  onPageClick,
}: PdfThumbnailGridProps) {
  const [thumbnails, setThumbnails] = useState<Record<number, string>>({});
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);

  useEffect(() => {
    if (!pdfDoc && !pdfBytes) {
      return;
    }

    let cancelled = false;
    let ownedDoc: PDFDocumentProxy | null = null;

    const renderThumbnails = async () => {
      setThumbnails({});
      try {
        let activeDoc = pdfDoc ?? null;
        if (!activeDoc && pdfBytes) {
          ownedDoc = await loadPdfJsDocument(pdfBytes, password);
          activeDoc = ownedDoc;
        }
        if (cancelled || !activeDoc) return;

        const limit = Math.min(activeDoc.numPages, maxThumbnailsToRender);
        for (let pageNum = 1; pageNum <= limit; pageNum += 1) {
          if (cancelled) break;
          try {
            const { dataUrl } = await renderPdfPageToDataUrl(activeDoc, pageNum, {
              scale: 0.36,
              format: 'image/jpeg',
              quality: 0.75,
            });
            if (!cancelled) {
              setThumbnails((prev) => ({ ...prev, [pageNum]: dataUrl }));
            }
          } catch {
            // Gracefully leave placeholder card for pages that cannot render in this environment
          }
          await yieldToMainThread();
        }
      } catch {
        // Fallback placeholders remain visible without crashing
      } finally {
        if (ownedDoc) {
          void destroyPdfJsDocument(ownedDoc);
        }
      }
    };

    void renderThumbnails();

    return () => {
      cancelled = true;
      if (ownedDoc) {
        void destroyPdfJsDocument(ownedDoc);
      }
    };
  }, [pdfDoc, pdfBytes, password, maxThumbnailsToRender]);

  const handleDragStart = (index: number) => {
    if (!reorderable) return;
    setDragIndex(index);
  };

  const handleDragOver = (event: DragEvent<HTMLDivElement>, index: number) => {
    if (!reorderable) return;
    event.preventDefault();
    setDragOverIndex(index);
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>, targetIndex: number) => {
    if (!reorderable) return;
    event.preventDefault();
    if (dragIndex !== null && dragIndex !== targetIndex) {
      onReorderItems?.(dragIndex, targetIndex);
    }
    setDragIndex(null);
    setDragOverIndex(null);
  };

  const handleDragEnd = () => {
    setDragIndex(null);
    setDragOverIndex(null);
  };

  if (items.length === 0) {
    return null;
  }

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
      {items.map((item, index) => {
        const thumbUrl = thumbnails[item.sourcePageNumber];
        const rotation = ((item.rotationDelta ?? 0) % 360 + 360) % 360;
        const isSelected = Boolean(item.selected);
        const isActive = activePageNumber === item.sourcePageNumber;
        const isDragOver = dragOverIndex === index && dragIndex !== index;

        return (
          <div
            key={item.id}
            draggable={reorderable}
            onDragStart={() => handleDragStart(index)}
            onDragOver={(e) => handleDragOver(e, index)}
            onDrop={(e) => handleDrop(e, index)}
            onDragEnd={handleDragEnd}
            className={`group flex flex-col rounded-xl border bg-white p-2.5 transition-colors dark:bg-slate-900/80 ${
              isDragOver
                ? 'border-indigo-500 ring-2 ring-indigo-500/30'
                : isSelected || isActive
                  ? 'border-indigo-600 ring-1 ring-indigo-600/30 dark:border-indigo-400'
                  : 'border-slate-200 hover:border-slate-300 dark:border-slate-800 dark:hover:border-slate-700'
            }`}
          >
            {/* Card Header */}
            <div className="mb-2 flex items-center justify-between gap-1 text-xs">
              <span className="inline-flex items-center gap-1 font-semibold text-slate-700 tabular-nums dark:text-slate-300">
                {reorderable && (
                  <GripVertical
                    className="h-3.5 w-3.5 cursor-grab text-slate-400"
                    aria-hidden="true"
                  />
                )}
                Page {item.sourcePageNumber}
                {reorderable && index + 1 !== item.sourcePageNumber && (
                  <span className="font-normal text-indigo-600 dark:text-indigo-400">
                    (#{index + 1})
                  </span>
                )}
              </span>

              {rotation !== 0 && (
                <span className="font-mono text-[11px] font-semibold text-indigo-700 tabular-nums dark:text-indigo-400">
                  +{rotation}°
                </span>
              )}
            </div>

            {/* Thumbnail Preview Button */}
            <button
              type="button"
              onClick={() => {
                if (selectable) onToggleSelect?.(item.id);
                else onPageClick?.(item.sourcePageNumber);
              }}
              aria-pressed={selectable ? isSelected : undefined}
              aria-label={
                selectable
                  ? `${isSelected ? 'Deselect' : 'Select'} page ${item.sourcePageNumber}`
                  : `View page ${item.sourcePageNumber}`
              }
              className="relative flex aspect-[3/4] w-full items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-slate-50 p-1.5 transition-colors focus-visible:outline-2 focus-visible:outline-indigo-600 dark:border-slate-800 dark:bg-slate-950"
            >
              {thumbUrl ? (
                <img
                  src={thumbUrl}
                  alt={`Thumbnail of page ${item.sourcePageNumber}`}
                  className="max-h-full max-w-full rounded object-contain transition-transform duration-150"
                  style={rotation !== 0 ? { transform: `rotate(${rotation}deg)` } : undefined}
                />
              ) : (
                <div className="flex flex-col items-center justify-center text-slate-400">
                  <FileText className="h-7 w-7" aria-hidden="true" />
                  <span className="mt-1 text-[11px] tabular-nums">Page {item.sourcePageNumber}</span>
                </div>
              )}

              {selectable && (
                <span
                  aria-hidden="true"
                  className={`absolute top-2 right-2 flex h-5 w-5 items-center justify-center rounded border text-xs transition-colors ${
                    isSelected
                      ? 'border-indigo-700 bg-indigo-700 text-white dark:border-indigo-500 dark:bg-indigo-500'
                      : 'border-slate-300 bg-white/90 text-transparent dark:border-slate-600 dark:bg-slate-900/90'
                  }`}
                >
                  <Check className="h-3.5 w-3.5" />
                </span>
              )}
            </button>

            {/* Optional Action Controls */}
            {(rotatable || reorderable || deletable) && (
              <div className="mt-2 flex items-center justify-between gap-1 border-t border-slate-100 pt-2 dark:border-slate-800">
                <div className="flex items-center gap-0.5">
                  {reorderable && (
                    <>
                      <button
                        type="button"
                        disabled={index === 0}
                        onClick={() => onReorderItems?.(index, index - 1)}
                        aria-label={`Move page ${item.sourcePageNumber} earlier`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 disabled:opacity-30 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
                      >
                        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        disabled={index === items.length - 1}
                        onClick={() => onReorderItems?.(index, index + 1)}
                        aria-label={`Move page ${item.sourcePageNumber} later`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 disabled:opacity-30 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
                      >
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </>
                  )}
                  {rotatable && (
                    <>
                      <button
                        type="button"
                        onClick={() => onRotateItem?.(item.id, -90)}
                        aria-label={`Rotate page ${item.sourcePageNumber} 90 degrees counter-clockwise`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
                      >
                        <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onRotateItem?.(item.id, 90)}
                        aria-label={`Rotate page ${item.sourcePageNumber} 90 degrees clockwise`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
                      >
                        <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </>
                  )}
                </div>

                {deletable && (
                  <button
                    type="button"
                    disabled={items.length <= 1}
                    onClick={() => onDeleteItem?.(item.id)}
                    aria-label={`Delete page ${item.sourcePageNumber}`}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-700 disabled:opacity-30 dark:hover:bg-rose-950/60 dark:hover:text-rose-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
