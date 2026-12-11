import { useMemo, useState } from 'react';
import { FileUploader, ToolWorkspace } from '../../components/engine';
import { useProcessingLifecycle } from '../../hooks/useProcessingLifecycle';
import { useSinglePdfSource } from '../../hooks/useSinglePdfSource';
import { createBlobOutput, generateOutputFilename } from '../../services/fileService';
import {
  destroyPdfJsDocument,
  loadPdfJsDocument,
  renderPdfPageToBlob,
  yieldToMainThread,
} from '../../services/pdf/pdfJsService';
import { parsePageSelection } from '../../services/pdf/pdfPageRange';
import { SINGLE_PDF_VALIDATION } from '../../services/pdf/pdfValidationPreset';
import type { ToolOutputItem } from '../../types/engine';
import type { ToolDefinition } from '../../types/tool';

type ExportImageFormat = 'image/png' | 'image/jpeg';

export default function PdfToImageTool({ tool }: { tool: ToolDefinition }) {
  const [pageScope, setPageScope] = useState<'all' | 'custom'>('all');
  const [rangeInput, setRangeInput] = useState('1');
  const [format, setFormat] = useState<ExportImageFormat>('image/png');
  const [jpegQuality, setJpegQuality] = useState(90);
  const [renderScale, setRenderScale] = useState(1.5);

  const lifecycle = useProcessingLifecycle({
    validation: SINGLE_PDF_VALIDATION,
    multiple: false,
  });

  const activeFile = lifecycle.files[0];
  const pdfSource = useSinglePdfSource(activeFile);

  const targetPagesInfo = useMemo(() => {
    if (!pdfSource.bytes || pdfSource.pageCount < 1) {
      return { valid: false, pages: [] as number[], error: null as string | null };
    }
    if (pageScope === 'all') {
      return {
        valid: true,
        pages: Array.from({ length: pdfSource.pageCount }, (_, i) => i + 1),
        error: null,
      };
    }
    const parsed = parsePageSelection(rangeInput, pdfSource.pageCount);
    return { valid: parsed.valid, pages: parsed.pages, error: parsed.error ?? null };
  }, [pageScope, pdfSource.bytes, pdfSource.pageCount, rangeInput]);

  const handleConvert = () => {
    if (!pdfSource.bytes || !activeFile || !targetPagesInfo.valid) return;
    const sourceBytes = pdfSource.bytes;
    const baseName = activeFile.name;
    const pagesToRender = targetPagesInfo.pages;
    const ext = format === 'image/jpeg' ? '.jpg' : '.png';

    void lifecycle.startProcessing(async ({ reportProgress, signal }) => {
      const pdfDoc = await loadPdfJsDocument(sourceBytes);
      const outputs: ToolOutputItem[] = [];

      try {
        for (let i = 0; i < pagesToRender.length; i += 1) {
          if (signal.aborted) {
            throw new DOMException('Cancelled by user.', 'AbortError');
          }
          const pageNumber = pagesToRender[i];
          reportProgress({
            percent: Math.round((i / pagesToRender.length) * 95),
            message: `Rendering page ${pageNumber} (${i + 1} of ${pagesToRender.length})...`,
          });

          const { blob, width, height } = await renderPdfPageToBlob(pdfDoc, pageNumber, {
            scale: renderScale,
            format,
            quality: jpegQuality / 100,
          });

          outputs.push(
            createBlobOutput(blob, {
              label: `Page ${pageNumber}`,
              fileName: generateOutputFilename(baseName, `page-${pageNumber}`, ext),
              mimeType: format,
              kind: 'image',
              metadata: {
                Page: pageNumber,
                Dimensions: `${width}×${height}px`,
              },
            }),
          );

          // Yield between pages so large multi-page exports keep the UI responsive
          await yieldToMainThread();
        }
      } finally {
        await destroyPdfJsDocument(pdfDoc);
      }

      reportProgress({
        percent: 100,
        message: `Rendered ${outputs.length} page ${outputs.length === 1 ? 'image' : 'images'}.`,
      });
      return outputs;
    });
  };

  const handleReset = () => {
    lifecycle.resetWorkspace();
    setPageScope('all');
    setRangeInput('1');
    setFormat('image/png');
    setJpegQuality(90);
    setRenderScale(1.5);
  };

  const inputPanel = (
    <div className="space-y-5">
      <FileUploader
        files={lifecycle.files}
        onFilesSelected={(incoming) => void lifecycle.addFiles(incoming)}
        onRemoveFile={lifecycle.removeFile}
        onClearAll={handleReset}
        validationRules={SINGLE_PDF_VALIDATION}
        validationErrors={lifecycle.validationErrors}
        validationWarnings={lifecycle.validationWarnings}
        multiple={false}
        isValidating={lifecycle.status === 'validating'}
        title="Select a PDF file to convert to images"
      />

      {pdfSource.error && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200"
        >
          {pdfSource.error}
        </div>
      )}

      {pdfSource.pageCount > 0 && (
        <div className="rounded-xl border border-slate-200 bg-white p-4 text-xs text-slate-600 tabular-nums dark:border-slate-800 dark:bg-slate-900/70 dark:text-slate-400">
          Loaded <strong className="text-slate-900 dark:text-slate-100">{activeFile?.name}</strong> ·{' '}
          {pdfSource.pageCount} {pdfSource.pageCount === 1 ? 'page' : 'pages'} ready to render.
          Pages render sequentially in your browser so you can cancel at any time.
        </div>
      )}
    </div>
  );

  const configPanel = (
    <div className="space-y-4">
      <div>
        <h2 className="font-display text-base font-bold text-slate-950 dark:text-white">
          Image Export Settings
        </h2>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Choose image format, resolution scale, and page selection.
        </p>
      </div>

      <div>
        <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
          Output format
        </span>
        <div className="mt-1.5 grid grid-cols-2 gap-1.5">
          {[
            { id: 'image/png' as const, label: 'PNG (Lossless)' },
            { id: 'image/jpeg' as const, label: 'JPEG (Smaller)' },
          ].map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setFormat(opt.id)}
              className={`rounded-lg border py-2 text-xs font-semibold transition-colors ${
                format === opt.id
                  ? 'border-indigo-600 bg-indigo-50 text-indigo-900 dark:border-indigo-400 dark:bg-indigo-950/50 dark:text-indigo-200'
                  : 'border-slate-200 bg-white text-slate-700 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {format === 'image/jpeg' && (
        <div>
          <label
            htmlFor="pdf-img-quality"
            className="flex justify-between text-xs font-semibold text-slate-700 tabular-nums dark:text-slate-300"
          >
            <span>JPEG quality</span>
            <span>{jpegQuality}%</span>
          </label>
          <input
            id="pdf-img-quality"
            type="range"
            min={50}
            max={100}
            value={jpegQuality}
            onChange={(e) => setJpegQuality(Number.parseInt(e.target.value, 10))}
            className="mt-2 w-full accent-indigo-600"
          />
        </div>
      )}

      <div>
        <label
          htmlFor="pdf-img-scale"
          className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
        >
          Render resolution
        </label>
        <select
          id="pdf-img-scale"
          value={renderScale}
          onChange={(e) => setRenderScale(Number.parseFloat(e.target.value))}
          className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
        >
          <option value={1}>Standard (1× · 72 DPI)</option>
          <option value={1.5}>Sharp (1.5× · 108 DPI)</option>
          <option value={2}>High Resolution (2× · 144 DPI)</option>
        </select>
      </div>

      <div className="border-t border-slate-200 pt-3 dark:border-slate-800">
        <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
          Pages to convert
        </span>
        <div className="mt-1.5 grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => setPageScope('all')}
            className={`rounded-lg border py-2 text-xs font-semibold transition-colors ${
              pageScope === 'all'
                ? 'border-indigo-600 bg-indigo-50 text-indigo-900 dark:border-indigo-400 dark:bg-indigo-950/50 dark:text-indigo-200'
                : 'border-slate-200 bg-white text-slate-700 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300'
            }`}
          >
            All pages
          </button>
          <button
            type="button"
            onClick={() => setPageScope('custom')}
            className={`rounded-lg border py-2 text-xs font-semibold transition-colors ${
              pageScope === 'custom'
                ? 'border-indigo-600 bg-indigo-50 text-indigo-900 dark:border-indigo-400 dark:bg-indigo-950/50 dark:text-indigo-200'
                : 'border-slate-200 bg-white text-slate-700 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300'
            }`}
          >
            Specific range
          </button>
        </div>

        {pageScope === 'custom' && (
          <div className="mt-2">
            <input
              type="text"
              aria-label="Pages to render as images"
              value={rangeInput}
              onChange={(e) => setRangeInput(e.target.value)}
              placeholder="e.g. 1, 3-5"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
            {targetPagesInfo.error && (
              <p role="alert" className="mt-1 text-xs text-rose-700 dark:text-rose-400">
                {targetPagesInfo.error}
              </p>
            )}
          </div>
        )}
      </div>

      {targetPagesInfo.valid && (
        <p className="text-xs text-slate-600 tabular-nums dark:text-slate-400">
          Will generate <strong className="text-slate-900 dark:text-slate-100">{targetPagesInfo.pages.length}</strong>{' '}
          {format === 'image/png' ? 'PNG' : 'JPEG'}{' '}
          {targetPagesInfo.pages.length === 1 ? 'image' : 'images'}.
        </p>
      )}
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
      primaryActionLabel="Convert to Images"
      primaryActionDisabled={!targetPagesInfo.valid}
      supportsCancel
      supportsZipDownload
      zipFileName={activeFile ? `${activeFile.name.replace(/\.pdf$/i, '')}-images.zip` : 'pdf-images.zip'}
      onPrimaryAction={handleConvert}
      onCancel={lifecycle.cancelProcessing}
      onRetry={handleConvert}
      onReset={handleReset}
      onRemoveOutput={lifecycle.removeOutput}
    />
  );
}
