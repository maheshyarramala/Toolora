import { RotateCcw, RotateCw } from 'lucide-react';
import { useMemo, useState } from 'react';
import { FileUploader, ToolWorkspace } from '../../components/engine';
import { PdfOutputPreview } from '../../components/pdf/PdfOutputPreview';
import { PdfThumbnailGrid, type PdfThumbnailItem } from '../../components/pdf/PdfThumbnailGrid';
import { useProcessingLifecycle } from '../../hooks/useProcessingLifecycle';
import { useSinglePdfSource } from '../../hooks/useSinglePdfSource';
import { createBlobOutput, generateOutputFilename } from '../../services/fileService';
import { rotatePdf } from '../../services/pdf/pdfManipulationService';
import { SINGLE_PDF_VALIDATION } from '../../services/pdf/pdfValidationPreset';
import type { ToolDefinition } from '../../types/tool';

export default function PdfRotatorTool({ tool }: { tool: ToolDefinition }) {
  const [rotations, setRotations] = useState<Record<number, number>>({});
  const [selectedPages, setSelectedPages] = useState<number[]>([]);
  const [previewBytes, setPreviewBytes] = useState<Uint8Array | null>(null);

  const lifecycle = useProcessingLifecycle({
    validation: SINGLE_PDF_VALIDATION,
    multiple: false,
  });

  const activeFile = lifecycle.files[0];
  const pdfSource = useSinglePdfSource(activeFile);

  const items = useMemo<PdfThumbnailItem[]>(() => {
    const selectedSet = new Set(selectedPages);
    return Array.from({ length: pdfSource.pageCount }, (_, i) => {
      const pageNum = i + 1;
      return {
        id: `page-${pageNum}`,
        sourcePageNumber: pageNum,
        rotationDelta: rotations[pageNum] ?? 0,
        selected: selectedSet.has(pageNum),
      };
    });
  }, [pdfSource.pageCount, rotations, selectedPages]);

  const modifiedPageCount = Object.values(rotations).filter((deg) => ((deg % 360) + 360) % 360 !== 0).length;

  const rotateTargets = (targets: number[], delta: number) => {
    setRotations((prev) => {
      const next = { ...prev };
      for (const pageNum of targets) {
        next[pageNum] = (((next[pageNum] ?? 0) + delta) % 360 + 360) % 360;
      }
      return next;
    });
  };

  const handleRotateSingle = (itemId: string, delta: number) => {
    const pageNum = Number.parseInt(itemId.replace('page-', ''), 10);
    if (!Number.isNaN(pageNum)) {
      rotateTargets([pageNum], delta);
    }
  };

  const handleToggleSelect = (itemId: string) => {
    const pageNum = Number.parseInt(itemId.replace('page-', ''), 10);
    if (Number.isNaN(pageNum)) return;
    setSelectedPages((prev) =>
      prev.includes(pageNum) ? prev.filter((p) => p !== pageNum) : [...prev, pageNum],
    );
  };

  const handleApplyBulkRotation = (delta: number) => {
    if (pdfSource.pageCount < 1) return;
    const targets =
      selectedPages.length > 0
        ? selectedPages
        : Array.from({ length: pdfSource.pageCount }, (_, i) => i + 1);
    rotateTargets(targets, delta);
  };

  const handleExport = () => {
    if (!pdfSource.bytes || !activeFile) return;
    const sourceBytes = pdfSource.bytes;
    const baseName = activeFile.name;
    const rotationSnapshot = { ...rotations };

    void lifecycle.startProcessing(async ({ reportProgress, signal }) => {
      const output = await rotatePdf(sourceBytes, rotationSnapshot, reportProgress, signal);
      setPreviewBytes(output.bytes);
      return [
        createBlobOutput(new Uint8Array(output.bytes), {
          label: 'Rotated PDF',
          fileName: generateOutputFilename(baseName, 'rotated', '.pdf'),
          mimeType: 'application/pdf',
          kind: 'file',
          metadata: {
            Pages: output.pageCount,
            'Rotated pages': output.rotatedCount,
          },
        }),
      ];
    });
  };

  const handleReset = () => {
    lifecycle.resetWorkspace();
    setRotations({});
    setSelectedPages([]);
    setPreviewBytes(null);
  };

  const inputPanel = (
    <div className="space-y-5">
      <FileUploader
        files={lifecycle.files}
        onFilesSelected={(incoming) => {
          setRotations({});
          setSelectedPages([]);
          setPreviewBytes(null);
          void lifecycle.addFiles(incoming);
        }}
        onRemoveFile={(id) => {
          lifecycle.removeFile(id);
          setRotations({});
          setSelectedPages([]);
          setPreviewBytes(null);
        }}
        onClearAll={handleReset}
        validationRules={SINGLE_PDF_VALIDATION}
        validationErrors={lifecycle.validationErrors}
        validationWarnings={lifecycle.validationWarnings}
        multiple={false}
        isValidating={lifecycle.status === 'validating'}
        title="Select a PDF file to rotate"
      />

      {pdfSource.error && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200"
        >
          {pdfSource.error}
        </div>
      )}

      {pdfSource.bytes && pdfSource.pageCount > 0 && (
        <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900/70">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-sm font-bold text-slate-950 dark:text-white">
              Click pages to select, or rotate individually ({pdfSource.pageCount} pages)
            </h2>
            <button
              type="button"
              onClick={() => setRotations({})}
              disabled={modifiedPageCount === 0}
              className="text-xs font-semibold text-slate-600 hover:underline disabled:opacity-40 dark:text-slate-400"
            >
              Reset all rotations
            </button>
          </div>

          <PdfThumbnailGrid
            pdfBytes={pdfSource.bytes}
            items={items}
            selectable
            rotatable
            onToggleSelect={handleToggleSelect}
            onRotateItem={handleRotateSingle}
          />
        </div>
      )}

      {previewBytes && lifecycle.outputs.length > 0 && (
        <PdfOutputPreview
          bytes={previewBytes}
          pageCount={pdfSource.pageCount}
          title="Rotated PDF Preview"
        />
      )}
    </div>
  );

  const scopeLabel =
    selectedPages.length > 0
      ? `${selectedPages.length} selected ${selectedPages.length === 1 ? 'page' : 'pages'}`
      : 'all pages';

  const configPanel = (
    <div className="space-y-5">
      <div>
        <h2 className="font-display text-base font-bold text-slate-950 dark:text-white">
          Rotation Controls
        </h2>
        <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
          Bulk buttons apply to <strong className="text-slate-800 dark:text-slate-200">{scopeLabel}</strong>. Original page content and dimensions are preserved losslessly.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-2">
        <button
          type="button"
          disabled={!pdfSource.bytes}
          onClick={() => handleApplyBulkRotation(90)}
          className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          <RotateCw className="h-4 w-4" aria-hidden="true" />
          Rotate 90° Clockwise
        </button>
        <button
          type="button"
          disabled={!pdfSource.bytes}
          onClick={() => handleApplyBulkRotation(180)}
          className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          <RotateCw className="h-4 w-4" aria-hidden="true" />
          Rotate 180°
        </button>
        <button
          type="button"
          disabled={!pdfSource.bytes}
          onClick={() => handleApplyBulkRotation(270)}
          className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
          Rotate 270° (90° CCW)
        </button>
      </div>

      <dl className="space-y-2 border-t border-slate-200 pt-4 text-xs tabular-nums dark:border-slate-800">
        <div className="flex justify-between">
          <dt className="text-slate-500 dark:text-slate-400">Pages queued for rotation</dt>
          <dd className="font-semibold text-slate-900 dark:text-slate-100">
            {modifiedPageCount}
          </dd>
        </div>
        {selectedPages.length > 0 && (
          <div className="flex justify-between">
            <dt className="text-slate-500 dark:text-slate-400">Selected pages</dt>
            <dd>
              <button
                type="button"
                onClick={() => setSelectedPages([])}
                className="font-semibold text-indigo-700 hover:underline dark:text-indigo-400"
              >
                Clear ({selectedPages.length})
              </button>
            </dd>
          </div>
        )}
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
      primaryActionLabel="Export Rotated PDF"
      primaryActionDisabled={!pdfSource.bytes || modifiedPageCount === 0}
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
