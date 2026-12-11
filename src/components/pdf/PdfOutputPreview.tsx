import { ChevronLeft, ChevronRight, Eye } from 'lucide-react';
import { useState } from 'react';
import { PdfPageCanvas } from './PdfPageCanvas';

export interface PdfOutputPreviewProps {
  bytes: Uint8Array | null;
  pageCount: number;
  title?: string;
}

export function PdfOutputPreview({
  bytes,
  pageCount,
  title = 'Output PDF Preview',
}: PdfOutputPreviewProps) {
  const [pageNumber, setPageNumber] = useState(1);

  if (!bytes || pageCount < 1) {
    return null;
  }

  const safePage = Math.max(1, Math.min(pageCount, pageNumber));

  return (
    <section
      aria-label={title}
      className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900/70"
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Eye className="h-4 w-4 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
          <h3 className="font-display text-sm font-bold text-slate-950 dark:text-white">
            {title}
          </h3>
        </div>

        <div className="flex items-center gap-2 text-xs text-slate-600 tabular-nums dark:text-slate-400">
          <button
            type="button"
            disabled={safePage <= 1}
            onClick={() => setPageNumber((p) => Math.max(1, p - 1))}
            aria-label="Previous preview page"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </button>
          <span>
            Page {safePage} of {pageCount}
          </span>
          <button
            type="button"
            disabled={safePage >= pageCount}
            onClick={() => setPageNumber((p) => Math.min(pageCount, p + 1))}
            aria-label="Next preview page"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      <PdfPageCanvas
        pdfBytes={bytes}
        pageNumber={safePage}
        fitMode="page"
        maxWidthPx={680}
        maxHeightPx={460}
      />
    </section>
  );
}
