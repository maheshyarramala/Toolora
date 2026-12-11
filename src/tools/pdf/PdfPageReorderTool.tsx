import { RotateCcw, Undo2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { FileUploader, ToolWorkspace } from '../../components/engine';
import { PdfOutputPreview } from '../../components/pdf/PdfOutputPreview';
import { PdfThumbnailGrid, type PdfThumbnailItem } from '../../components/pdf/PdfThumbnailGrid';
import { useProcessingLifecycle } from '../../hooks/useProcessingLifecycle';
import { useSinglePdfSource } from '../../hooks/useSinglePdfSource';
import { createBlobOutput, generateOutputFilename } from '../../services/fileService';
import { reorderPdf } from '../../services/pdf/pdfManipulationService';
import { SINGLE_PDF_VALIDATION } from '../../services/pdf/pdfValidationPreset';
import type { ToolDefinition } from '../../types/tool';

interface PageCardState {
  id: string;
  sourcePageNumber: number;
  rotationDelta: number;
}

function buildDefaultOrder(pageCount: number): PageCardState[] {
  return Array.from({ length: pageCount }, (_, i) => ({
    id: `reorder-page-${i + 1}`,
    sourcePageNumber: i + 1,
    rotationDelta: 0,
  }));
}

export default function PdfPageReorderTool({ tool }: { tool: ToolDefinition }) {
  const [editedFileId, setEditedFileId] = useState<string | null>(null);
  const [customOrder, setCustomOrder] = useState<PageCardState[]>([]);
  const [history, setHistory] = useState<PageCardState[][]>([]);
  const [previewBytes, setPreviewBytes] = useState<Uint8Array | null>(null);
  const [previewPages, setPreviewPages] = useState(0);

  const lifecycle = useProcessingLifecycle({
    validation: SINGLE_PDF_VALIDATION,
    multiple: false,
  });

  const activeFile = lifecycle.files[0];
  const pdfSource = useSinglePdfSource(activeFile);

  const currentOrder = useMemo<PageCardState[]>(() => {
    if (!activeFile || pdfSource.pageCount < 1) return [];
    if (editedFileId === activeFile.id) {
      return customOrder;
    }
    return buildDefaultOrder(pdfSource.pageCount);
  }, [activeFile, customOrder, editedFileId, pdfSource.pageCount]);

  const commitChange = (updater: (current: PageCardState[]) => PageCardState[]) => {
    if (!activeFile) return;
    const base = editedFileId === activeFile.id ? customOrder : buildDefaultOrder(pdfSource.pageCount);
    const next = updater(base);
    setHistory((prev) => [...prev.slice(-19), base]);
    setEditedFileId(activeFile.id);
    setCustomOrder(next);
  };

  const handleReorder = (fromIndex: number, toIndex: number) => {
    commitChange((prev) => {
      if (fromIndex < 0 || toIndex < 0 || fromIndex >= prev.length || toIndex >= prev.length) {
        return prev;
      }
      const next = [...prev];
      const [moved] = next.splice(fromIndex, 1);
      next.splice(toIndex, 0, moved);
      return next;
    });
  };

  const handleRotate = (itemId: string, delta: number) => {
    commitChange((prev) =>
      prev.map((item) =>
        item.id === itemId
          ? { ...item, rotationDelta: (((item.rotationDelta + delta) % 360) + 360) % 360 }
          : item,
      ),
    );
  };

  const handleDelete = (itemId: string) => {
    commitChange((prev) => {
      if (prev.length <= 1) return prev;
      return prev.filter((item) => item.id !== itemId);
    });
  };

  const handleUndo = () => {
    if (!activeFile || history.length === 0) return;
    const previous = history[history.length - 1];
    setHistory((prev) => prev.slice(0, -1));
    setEditedFileId(activeFile.id);
    setCustomOrder(previous);
  };

  const handleRestoreOriginal = () => {
    if (!activeFile || pdfSource.pageCount < 1) return;
    commitChange(() => buildDefaultOrder(pdfSource.pageCount));
  };

  const handleReverseOrder = () => {
    commitChange((prev) => [...prev].reverse());
  };

  const handleExport = () => {
    if (!pdfSource.bytes || !activeFile || currentOrder.length === 0) return;
    const sourceBytes = pdfSource.bytes;
    const baseName = activeFile.name;
    const specs = currentOrder.map((item) => ({
      sourcePageNumber: item.sourcePageNumber,
      rotationDelta: item.rotationDelta,
    }));

    void lifecycle.startProcessing(async ({ reportProgress, signal }) => {
      const output = await reorderPdf(sourceBytes, specs, reportProgress, signal);
      setPreviewBytes(output.bytes);
      setPreviewPages(output.pageCount);
      return [
        createBlobOutput(new Uint8Array(output.bytes), {
          label: 'Reordered PDF',
          fileName: generateOutputFilename(baseName, 'reordered', '.pdf'),
          mimeType: 'application/pdf',
          kind: 'file',
          metadata: {
            'Output pages': output.pageCount,
            'Original pages': pdfSource.pageCount,
          },
        }),
      ];
    });
  };

  const handleReset = () => {
    lifecycle.resetWorkspace();
    setEditedFileId(null);
    setCustomOrder([]);
    setHistory([]);
    setPreviewBytes(null);
    setPreviewPages(0);
  };

  const thumbnailItems: PdfThumbnailItem[] = currentOrder.map((item) => ({
    id: item.id,
    sourcePageNumber: item.sourcePageNumber,
    rotationDelta: item.rotationDelta,
  }));

  const deletedCount = Math.max(0, pdfSource.pageCount - currentOrder.length);

  const inputPanel = (
    <div className="space-y-5">
      <FileUploader
        files={lifecycle.files}
        onFilesSelected={(incoming) => {
          setEditedFileId(null);
          setCustomOrder([]);
          setHistory([]);
          setPreviewBytes(null);
          void lifecycle.addFiles(incoming);
        }}
        onRemoveFile={(id) => {
          lifecycle.removeFile(id);
          setEditedFileId(null);
          setCustomOrder([]);
          setHistory([]);
          setPreviewBytes(null);
        }}
        onClearAll={handleReset}
        validationRules={SINGLE_PDF_VALIDATION}
        validationErrors={lifecycle.validationErrors}
        validationWarnings={lifecycle.validationWarnings}
        multiple={false}
        isValidating={lifecycle.status === 'validating'}
        title="Select a PDF file to organize pages"
      />

      {pdfSource.error && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200"
        >
          {pdfSource.error}
        </div>
      )}

      {pdfSource.bytes && currentOrder.length > 0 && (
        <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900/70">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-sm font-bold text-slate-950 dark:text-white">
              Drag thumbnails or use controls to arrange pages
            </h2>
            <span className="text-xs text-slate-500 tabular-nums dark:text-slate-400">
              {currentOrder.length} of {pdfSource.pageCount} pages kept
            </span>
          </div>

          <PdfThumbnailGrid
            pdfBytes={pdfSource.bytes}
            items={thumbnailItems}
            reorderable
            rotatable
            deletable
            onReorderItems={handleReorder}
            onRotateItem={handleRotate}
            onDeleteItem={handleDelete}
          />
        </div>
      )}

      {previewBytes && lifecycle.outputs.length > 0 && (
        <PdfOutputPreview
          bytes={previewBytes}
          pageCount={previewPages}
          title="Reordered PDF Preview"
        />
      )}
    </div>
  );

  const configPanel = (
    <div className="space-y-5">
      <div>
        <h2 className="font-display text-base font-bold text-slate-950 dark:text-white">
          Page Organizer
        </h2>
        <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
          Reorder pages by drag-and-drop or arrow buttons, rotate individual pages, or remove unwanted pages.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-2">
        <button
          type="button"
          disabled={history.length === 0}
          onClick={handleUndo}
          className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          <Undo2 className="h-4 w-4" aria-hidden="true" />
          Undo Last Change ({history.length})
        </button>

        <button
          type="button"
          disabled={currentOrder.length < 2}
          onClick={handleReverseOrder}
          className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          Reverse Page Order
        </button>

        <button
          type="button"
          disabled={!pdfSource.bytes || history.length === 0}
          onClick={handleRestoreOriginal}
          className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
          Restore Original Order
        </button>
      </div>

      <dl className="space-y-2 border-t border-slate-200 pt-4 text-xs tabular-nums dark:border-slate-800">
        <div className="flex justify-between">
          <dt className="text-slate-500 dark:text-slate-400">Pages in output</dt>
          <dd className="font-semibold text-slate-900 dark:text-slate-100">
            {currentOrder.length}
          </dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-slate-500 dark:text-slate-400">Deleted pages</dt>
          <dd className="font-semibold text-slate-900 dark:text-slate-100">{deletedCount}</dd>
        </div>
      </dl>
    </div>
  );

  return (
    <ToolWorkspace
      tool={tool}
      inputPanel={inputPanel}
      configPanel={configPanel}
      status={lifecycle.status}
      progress={lifecycle.progress}
      error={lifecycle.error}
      outputs={lifecycle.outputs}
      primaryActionLabel="Export Reordered PDF"
      primaryActionDisabled={!pdfSource.bytes || currentOrder.length === 0}
      supportsCancel
      supportsZipDownload={false}
      onPrimaryAction={handleExport}
      onCancel={lifecycle.cancelProcessing}
      onRetry={handleExport}
      onReset={handleReset}
      onRemoveOutput={lifecycle.removeOutput}
    />
  );
}
