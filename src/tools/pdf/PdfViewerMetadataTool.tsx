import type { PDFDocumentProxy } from 'pdfjs-dist';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Info,
  LayoutGrid,
  Maximize2,
  Minimize2,
  Search,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { FileUploader, ToolWorkspace } from '../../components/engine';
import { PdfPageCanvas, type PdfFitMode } from '../../components/pdf/PdfPageCanvas';
import { PdfThumbnailGrid, type PdfThumbnailItem } from '../../components/pdf/PdfThumbnailGrid';
import { useProcessingLifecycle } from '../../hooks/useProcessingLifecycle';
import { useSinglePdfSource } from '../../hooks/useSinglePdfSource';
import { downloadBlob } from '../../services/fileService';
import {
  destroyPdfJsDocument,
  loadPdfJsDocument,
  searchPdfDocumentText,
  type PdfLoadError,
  type PdfTextSearchMatch,
} from '../../services/pdf/pdfJsService';
import { SINGLE_PDF_VALIDATION } from '../../services/pdf/pdfValidationPreset';
import type { ToolDefinition } from '../../types/tool';

function formatPtToInches(pt: number): string {
  return (pt / 72).toFixed(2);
}

function formatPtToMm(pt: number): string {
  return Math.round((pt / 72) * 25.4).toString();
}

export default function PdfViewerMetadataTool({ tool }: { tool: ToolDefinition }) {
  const [activePage, setActivePage] = useState(1);
  const [scale, setScale] = useState(1);
  const [fitMode, setFitMode] = useState<PdfFitMode>('width');
  const [showThumbnails, setShowThumbnails] = useState(false);
  const [activeTab, setActiveTab] = useState<'viewer' | 'metadata'>('viewer');

  const [pdfDoc, setPdfDoc] = useState<PDFDocumentProxy | null>(null);
  const [needsPassword, setNeedsPassword] = useState(false);
  const [passwordInput, setPasswordInput] = useState('');
  const [submittedPassword, setSubmittedPassword] = useState<string | undefined>(undefined);
  const [viewerError, setViewerError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [searchMatches, setSearchMatches] = useState<PdfTextSearchMatch[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const searchAbortRef = useRef<AbortController | null>(null);

  const lifecycle = useProcessingLifecycle({
    validation: SINGLE_PDF_VALIDATION,
    multiple: false,
  });

  const activeFile = lifecycle.files[0];
  const pdfSource = useSinglePdfSource(activeFile, { includeMetadata: true });

  // Load PDF.js proxy for viewing & text search whenever bytes or submittedPassword changes
  useEffect(() => {
    const bytes = pdfSource.bytes;
    if (!bytes) {
      return;
    }

    let cancelled = false;
    let openedDoc: PDFDocumentProxy | null = null;

    const openDoc = async () => {
      try {
        openedDoc = await loadPdfJsDocument(bytes, submittedPassword);
        if (cancelled) {
          await destroyPdfJsDocument(openedDoc);
          return;
        }
        setPdfDoc(openedDoc);
        setNeedsPassword(false);
        setViewerError(null);
      } catch (err) {
        if (cancelled) return;
        const pdfErr = err as PdfLoadError;
        if (pdfErr.code === 'NEED_PASSWORD' || pdfErr.code === 'INCORRECT_PASSWORD') {
          setNeedsPassword(true);
          setViewerError(pdfErr.message);
        } else {
          setViewerError(pdfErr.message || 'Unable to render this PDF.');
        }
      }
    };

    void openDoc();

    return () => {
      cancelled = true;
      searchAbortRef.current?.abort();
      if (openedDoc) {
        void destroyPdfJsDocument(openedDoc);
      }
    };
  }, [pdfSource.bytes, submittedPassword]);

  const totalPages = pdfDoc?.numPages ?? pdfSource.pageCount;
  const safePage = Math.max(1, Math.min(Math.max(1, totalPages), activePage));

  const thumbnailItems = useMemo<PdfThumbnailItem[]>(() => {
    return Array.from({ length: totalPages }, (_, i) => ({
      id: `viewer-thumb-${i + 1}`,
      sourcePageNumber: i + 1,
    }));
  }, [totalPages]);

  const handleSearch = async (event: FormEvent) => {
    event.preventDefault();
    if (!pdfDoc) return;
    const clean = searchQuery.trim();
    if (!clean) {
      setSearchMatches([]);
      setHasSearched(false);
      return;
    }

    searchAbortRef.current?.abort();
    const controller = new AbortController();
    searchAbortRef.current = controller;

    setIsSearching(true);
    setHasSearched(true);
    try {
      const results = await searchPdfDocumentText(pdfDoc, clean, controller.signal);
      if (!controller.signal.aborted) {
        setSearchMatches(results);
        if (results.length > 0) {
          setActivePage(results[0].pageNumber);
        }
      }
    } finally {
      if (!controller.signal.aborted) {
        setIsSearching(false);
      }
    }
  };

  const handlePasswordSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!passwordInput) return;
    setSubmittedPassword(passwordInput);
  };

  const handleDownloadOriginal = () => {
    if (!activeFile) return;
    downloadBlob(activeFile.file, activeFile.name);
  };

  const handleReset = () => {
    searchAbortRef.current?.abort();
    if (pdfDoc) {
      void destroyPdfJsDocument(pdfDoc);
      setPdfDoc(null);
    }
    lifecycle.resetWorkspace();
    setActivePage(1);
    setScale(1);
    setFitMode('width');
    setShowThumbnails(false);
    setNeedsPassword(false);
    setPasswordInput('');
    setSubmittedPassword(undefined);
    setViewerError(null);
    setSearchQuery('');
    setSearchMatches([]);
    setHasSearched(false);
  };

  const metadata = pdfSource.metadata;

  const workspaceOverride = (
    <div className="space-y-6">
      <FileUploader
        files={lifecycle.files}
        onFilesSelected={(incoming) => {
          if (pdfDoc) {
            void destroyPdfJsDocument(pdfDoc);
            setPdfDoc(null);
          }
          setActivePage(1);
          setNeedsPassword(false);
          setPasswordInput('');
          setSubmittedPassword(undefined);
          setViewerError(null);
          setSearchQuery('');
          setSearchMatches([]);
          setHasSearched(false);
          void lifecycle.addFiles(incoming);
        }}
        onRemoveFile={() => handleReset()}
        onClearAll={handleReset}
        validationRules={SINGLE_PDF_VALIDATION}
        validationErrors={lifecycle.validationErrors}
        validationWarnings={lifecycle.validationWarnings}
        multiple={false}
        isValidating={lifecycle.status === 'validating'}
        title="Open a PDF to view and inspect metadata"
      />

      {pdfSource.error && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200"
        >
          {pdfSource.error}
        </div>
      )}

      {needsPassword && activeFile && (
        <form
          onSubmit={handlePasswordSubmit}
          className="rounded-xl border border-amber-200 bg-amber-50/70 p-5 dark:border-amber-900/60 dark:bg-amber-950/30"
        >
          <p className="text-sm font-semibold text-amber-950 dark:text-amber-200">
            Password required to render this PDF
          </p>
          {viewerError && (
            <p className="mt-1 text-xs text-amber-900 dark:text-amber-300">{viewerError}</p>
          )}
          <div className="mt-3 flex flex-wrap gap-2">
            <input
              type="password"
              value={passwordInput}
              onChange={(e) => setPasswordInput(e.target.value)}
              placeholder="Enter PDF password"
              className="min-w-[220px] flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
            <button
              type="submit"
              className="inline-flex min-h-[40px] items-center rounded-lg bg-indigo-700 px-4 text-xs font-semibold text-white hover:bg-indigo-800"
            >
              Open Document
            </button>
          </div>
        </form>
      )}

      {activeFile && (metadata || pdfDoc) && (
        <div className="space-y-4">
          {/* Top Viewer Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900/70">
            {/* Tabs: Viewer / Metadata */}
            <div className="flex items-center gap-1.5" role="tablist" aria-label="PDF view mode">
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'viewer'}
                onClick={() => setActiveTab('viewer')}
                className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition-colors ${
                  activeTab === 'viewer'
                    ? 'border-indigo-600 bg-indigo-50 text-indigo-900 dark:border-indigo-400 dark:bg-indigo-950/50 dark:text-indigo-200'
                    : 'border-slate-200 bg-white text-slate-700 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300'
                }`}
              >
                Viewer
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'metadata'}
                onClick={() => setActiveTab('metadata')}
                className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition-colors ${
                  activeTab === 'metadata'
                    ? 'border-indigo-600 bg-indigo-50 text-indigo-900 dark:border-indigo-400 dark:bg-indigo-950/50 dark:text-indigo-200'
                    : 'border-slate-200 bg-white text-slate-700 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300'
                }`}
              >
                <Info className="h-3.5 w-3.5" aria-hidden="true" />
                Metadata &amp; Dimensions
              </button>
            </div>

            {/* Page Navigation + Zoom Controls (in viewer mode) */}
            {activeTab === 'viewer' && totalPages > 0 && (
              <div className="flex flex-wrap items-center gap-2 text-xs tabular-nums">
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={safePage <= 1}
                    onClick={() => setActivePage((p) => Math.max(1, p - 1))}
                    aria-label="Previous page"
                    className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                  >
                    <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <span className="px-2 font-semibold text-slate-700 dark:text-slate-300">
                    {safePage} / {totalPages}
                  </span>
                  <button
                    type="button"
                    disabled={safePage >= totalPages}
                    onClick={() => setActivePage((p) => Math.min(totalPages, p + 1))}
                    aria-label="Next page"
                    className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                  >
                    <ChevronRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>

                <div className="flex items-center gap-1 border-l border-slate-200 pl-2 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => {
                      setFitMode('custom');
                      setScale((s) => Math.max(0.5, Math.round((s - 0.25) * 100) / 100));
                    }}
                    aria-label="Zoom out"
                    className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                  >
                    <ZoomOut className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <span className="w-11 text-center font-mono text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                    {fitMode === 'width' ? 'Fit W' : fitMode === 'page' ? 'Fit P' : `${Math.round(scale * 100)}%`}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setFitMode('custom');
                      setScale((s) => Math.min(2.5, Math.round((s + 0.25) * 100) / 100));
                    }}
                    aria-label="Zoom in"
                    className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                  >
                    <ZoomIn className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setFitMode('width')}
                    title="Fit to width"
                    className={`inline-flex h-9 items-center gap-1 rounded-lg border px-2.5 text-xs font-semibold ${
                      fitMode === 'width'
                        ? 'border-indigo-600 bg-indigo-50 text-indigo-900 dark:border-indigo-400 dark:bg-indigo-950/50 dark:text-indigo-200'
                        : 'border-slate-200 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200'
                    }`}
                  >
                    <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Width
                  </button>
                  <button
                    type="button"
                    onClick={() => setFitMode('page')}
                    title="Fit to page"
                    className={`inline-flex h-9 items-center gap-1 rounded-lg border px-2.5 text-xs font-semibold ${
                      fitMode === 'page'
                        ? 'border-indigo-600 bg-indigo-50 text-indigo-900 dark:border-indigo-400 dark:bg-indigo-950/50 dark:text-indigo-200'
                        : 'border-slate-200 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200'
                    }`}
                  >
                    <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Page
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowThumbnails((v) => !v)}
                    aria-pressed={showThumbnails}
                    className={`inline-flex h-9 items-center gap-1 rounded-lg border px-2.5 text-xs font-semibold ${
                      showThumbnails
                        ? 'border-indigo-600 bg-indigo-50 text-indigo-900 dark:border-indigo-400 dark:bg-indigo-950/50 dark:text-indigo-200'
                        : 'border-slate-200 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200'
                    }`}
                  >
                    <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
                    Thumbs
                  </button>
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={handleDownloadOriginal}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-indigo-700 px-3.5 text-xs font-semibold text-white hover:bg-indigo-800 whitespace-nowrap shrink-0 dark:bg-indigo-600 dark:hover:bg-indigo-500"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Download Original
            </button>
          </div>

          {/* Viewer Tab */}
          {activeTab === 'viewer' && (
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
              <div className="space-y-4 lg:col-span-8">
                {pdfDoc ? (
                  <PdfPageCanvas
                    pdfDoc={pdfDoc}
                    pageNumber={safePage}
                    scale={scale}
                    fitMode={fitMode}
                    maxWidthPx={760}
                    maxHeightPx={640}
                  />
                ) : (
                  <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900">
                    {viewerError ?? 'Loading PDF document...'}
                  </div>
                )}

                {showThumbnails && pdfDoc && (
                  <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900/70">
                    <h3 className="mb-3 font-display text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Page Thumbnails
                    </h3>
                    <PdfThumbnailGrid
                      pdfDoc={pdfDoc}
                      items={thumbnailItems}
                      activePageNumber={safePage}
                      onPageClick={(pageNum) => setActivePage(pageNum)}
                    />
                  </div>
                )}
              </div>

              {/* Search & Quick Info Sidebar */}
              <aside className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 lg:col-span-4 dark:border-slate-800 dark:bg-slate-900/70">
                <div>
                  <h2 className="font-display text-sm font-bold text-slate-950 dark:text-white">
                    Search Document Text
                  </h2>
                  <form onSubmit={(e) => void handleSearch(e)} className="mt-2.5 flex gap-2">
                    <input
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Find text in PDF..."
                      aria-label="Search text inside PDF"
                      className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                    />
                    <button
                      type="submit"
                      disabled={!pdfDoc || isSearching}
                      className="inline-flex min-h-[36px] items-center gap-1 rounded-lg bg-indigo-700 px-3 text-xs font-semibold text-white hover:bg-indigo-800 disabled:opacity-40"
                    >
                      <Search className="h-3.5 w-3.5" aria-hidden="true" />
                      Find
                    </button>
                  </form>

                  {isSearching && (
                    <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                      Searching pages...
                    </p>
                  )}

                  {!isSearching && hasSearched && (
                    <div className="mt-3 space-y-2">
                      <p className="text-xs font-semibold text-slate-700 tabular-nums dark:text-slate-300">
                        {searchMatches.length === 0
                          ? 'No matching text found.'
                          : `${searchMatches.reduce((s, m) => s + m.matchCount, 0)} match(es) across ${searchMatches.length} page(s)`}
                      </p>
                      <ul className="max-h-60 space-y-1.5 overflow-y-auto">
                        {searchMatches.map((match) => (
                          <li key={match.pageNumber}>
                            <button
                              type="button"
                              onClick={() => setActivePage(match.pageNumber)}
                              className={`w-full rounded-lg border p-2.5 text-left text-xs transition-colors ${
                                safePage === match.pageNumber
                                  ? 'border-indigo-500 bg-indigo-50/70 dark:bg-indigo-950/40'
                                  : 'border-slate-200 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/60'
                              }`}
                            >
                              <span className="font-semibold text-indigo-700 tabular-nums dark:text-indigo-400">
                                Page {match.pageNumber} ({match.matchCount})
                              </span>
                              <span className="mt-0.5 block line-clamp-2 text-[11px] text-slate-600 dark:text-slate-400">
                                {match.snippet}
                              </span>
                            </button>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>

                {metadata && (
                  <dl className="space-y-2 border-t border-slate-200 pt-4 text-xs dark:border-slate-800">
                    <div className="flex justify-between gap-2">
                      <dt className="text-slate-500 dark:text-slate-400">Title</dt>
                      <dd className="truncate font-semibold text-slate-900 dark:text-slate-100">
                        {metadata.title || '—'}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-slate-500 dark:text-slate-400">Author</dt>
                      <dd className="truncate font-semibold text-slate-900 dark:text-slate-100">
                        {metadata.author || '—'}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-slate-500 dark:text-slate-400">Pages</dt>
                      <dd className="font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                        {metadata.pageCount}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-slate-500 dark:text-slate-400">File size</dt>
                      <dd className="font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                        {activeFile.formattedSize}
                      </dd>
                    </div>
                  </dl>
                )}
              </aside>
            </div>
          )}

          {/* Metadata & Page Dimensions Tab */}
          {activeTab === 'metadata' && metadata && (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-6 dark:border-slate-800 dark:bg-slate-900/70">
                <h2 className="font-display text-base font-bold text-slate-950 dark:text-white">
                  Document Properties
                </h2>
                <dl className="mt-4 divide-y divide-slate-100 text-sm dark:divide-slate-800">
                  {[
                    ['Filename', activeFile.name],
                    ['File Size', activeFile.formattedSize],
                    ['Page Count', String(metadata.pageCount)],
                    ['Encrypted', metadata.isEncrypted ? 'Yes' : 'No'],
                    ['Title', metadata.title || 'Not specified'],
                    ['Author', metadata.author || 'Not specified'],
                    ['Subject', metadata.subject || 'Not specified'],
                    ['Keywords', metadata.keywords || 'Not specified'],
                    ['Creator', metadata.creator || 'Not specified'],
                    ['Producer', metadata.producer || 'Not specified'],
                    [
                      'Created',
                      metadata.creationDate
                        ? new Date(metadata.creationDate).toLocaleString()
                        : 'Not specified',
                    ],
                    [
                      'Modified',
                      metadata.modificationDate
                        ? new Date(metadata.modificationDate).toLocaleString()
                        : 'Not specified',
                    ],
                  ].map(([label, value]) => (
                    <div key={label} className="grid grid-cols-3 gap-3 py-2.5 text-xs">
                      <dt className="font-semibold text-slate-500 dark:text-slate-400">{label}</dt>
                      <dd className="col-span-2 break-words text-slate-900 dark:text-slate-100">
                        {value}
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-6 dark:border-slate-800 dark:bg-slate-900/70">
                <h2 className="font-display text-base font-bold text-slate-950 dark:text-white">
                  Page Dimensions ({metadata.pages.length})
                </h2>
                <div className="mt-4 max-h-96 overflow-auto">
                  <table className="w-full text-left text-xs tabular-nums">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800 dark:text-slate-400">
                        <th className="py-2 pr-3 font-semibold">Page</th>
                        <th className="py-2 pr-3 font-semibold">Points (pt)</th>
                        <th className="py-2 pr-3 font-semibold">Inches</th>
                        <th className="py-2 pr-3 font-semibold">Millimeters</th>
                        <th className="py-2 font-semibold">Rotation</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-slate-800 dark:divide-slate-800 dark:text-slate-200">
                      {metadata.pages.map((pg) => (
                        <tr key={pg.pageNumber}>
                          <td className="py-2 pr-3 font-semibold">#{pg.pageNumber}</td>
                          <td className="py-2 pr-3">
                            {pg.widthPt} × {pg.heightPt}
                          </td>
                          <td className="py-2 pr-3">
                            {formatPtToInches(pg.widthPt)} × {formatPtToInches(pg.heightPt)} in
                          </td>
                          <td className="py-2 pr-3">
                            {formatPtToMm(pg.widthPt)} × {formatPtToMm(pg.heightPt)} mm
                          </td>
                          <td className="py-2">{pg.rotation}°</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );

  return <ToolWorkspace tool={tool} workspaceOverride={workspaceOverride} />;
}
