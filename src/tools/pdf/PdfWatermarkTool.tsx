import { useMemo, useState } from 'react';
import { FileUploader, ToolWorkspace } from '../../components/engine';
import { PdfOutputPreview } from '../../components/pdf/PdfOutputPreview';
import { useProcessingLifecycle } from '../../hooks/useProcessingLifecycle';
import { useSinglePdfSource } from '../../hooks/useSinglePdfSource';
import { createBlobOutput, generateOutputFilename } from '../../services/fileService';
import {
  addTextWatermark,
  type WatermarkPosition,
} from '../../services/pdf/pdfManipulationService';
import { parsePageSelection } from '../../services/pdf/pdfPageRange';
import { SINGLE_PDF_VALIDATION } from '../../services/pdf/pdfValidationPreset';
import type { ToolDefinition } from '../../types/tool';

const WATERMARK_POSITIONS: Array<{ id: WatermarkPosition; label: string }> = [
  { id: 'center', label: 'Center' },
  { id: 'tiled', label: 'Tiled Grid' },
  { id: 'top-left', label: 'Top Left' },
  { id: 'top-right', label: 'Top Right' },
  { id: 'bottom-left', label: 'Bottom Left' },
  { id: 'bottom-right', label: 'Bottom Right' },
];

export default function PdfWatermarkTool({ tool }: { tool: ToolDefinition }) {
  const [text, setText] = useState('CONFIDENTIAL');
  const [fontSize, setFontSize] = useState(42);
  const [colorHex, setColorHex] = useState('#dc2626');
  const [opacityPercent, setOpacityPercent] = useState(25);
  const [rotation, setRotation] = useState(35);
  const [position, setPosition] = useState<WatermarkPosition>('center');
  const [pageScope, setPageScope] = useState<'all' | 'custom'>('all');
  const [customRange, setCustomRange] = useState('1');
  const [previewBytes, setPreviewBytes] = useState<Uint8Array | null>(null);

  const lifecycle = useProcessingLifecycle({
    validation: SINGLE_PDF_VALIDATION,
    multiple: false,
  });

  const activeFile = lifecycle.files[0];
  const pdfSource = useSinglePdfSource(activeFile);

  const pageTargetValidation = useMemo(() => {
    if (pageScope === 'all' || pdfSource.pageCount < 1) {
      return { valid: true, pages: undefined as number[] | undefined, error: null as string | null };
    }
    const parsed = parsePageSelection(customRange, pdfSource.pageCount);
    return {
      valid: parsed.valid,
      pages: parsed.valid ? parsed.pages : undefined,
      error: parsed.error ?? null,
    };
  }, [customRange, pageScope, pdfSource.pageCount]);

  const handleApply = () => {
    if (!pdfSource.bytes || !activeFile || !text.trim() || !pageTargetValidation.valid) return;
    const sourceBytes = pdfSource.bytes;
    const baseName = activeFile.name;

    void lifecycle.startProcessing(async ({ reportProgress, signal }) => {
      const output = await addTextWatermark(
        sourceBytes,
        {
          text,
          fontSize,
          colorHex,
          opacity: opacityPercent / 100,
          rotation,
          position,
          targetPages: pageTargetValidation.pages,
        },
        reportProgress,
        signal,
      );
      setPreviewBytes(output.bytes);
      return [
        createBlobOutput(new Uint8Array(output.bytes), {
          label: 'Watermarked PDF',
          fileName: generateOutputFilename(baseName, 'watermarked', '.pdf'),
          mimeType: 'application/pdf',
          kind: 'file',
          metadata: {
            Pages: output.pageCount,
            'Watermarked pages': output.watermarkedCount,
          },
        }),
      ];
    });
  };

  const handleReset = () => {
    lifecycle.resetWorkspace();
    setPreviewBytes(null);
    setText('CONFIDENTIAL');
    setFontSize(42);
    setColorHex('#dc2626');
    setOpacityPercent(25);
    setRotation(35);
    setPosition('center');
    setPageScope('all');
    setCustomRange('1');
  };

  const inputPanel = (
    <div className="space-y-5">
      <FileUploader
        files={lifecycle.files}
        onFilesSelected={(incoming) => {
          setPreviewBytes(null);
          void lifecycle.addFiles(incoming);
        }}
        onRemoveFile={(id) => {
          lifecycle.removeFile(id);
          setPreviewBytes(null);
        }}
        onClearAll={handleReset}
        validationRules={SINGLE_PDF_VALIDATION}
        validationErrors={lifecycle.validationErrors}
        validationWarnings={lifecycle.validationWarnings}
        multiple={false}
        isValidating={lifecycle.status === 'validating'}
        title="Select a PDF file to watermark"
      />

      {pdfSource.error && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200"
        >
          {pdfSource.error}
        </div>
      )}

      {previewBytes && lifecycle.outputs.length > 0 ? (
        <PdfOutputPreview
          bytes={previewBytes}
          pageCount={pdfSource.pageCount}
          title="Watermarked PDF Preview"
        />
      ) : (
        pdfSource.bytes &&
        pdfSource.pageCount > 0 && (
          <PdfOutputPreview
            bytes={pdfSource.bytes}
            pageCount={pdfSource.pageCount}
            title="Source Document Preview"
          />
        )
      )}
    </div>
  );

  const configPanel = (
    <div className="space-y-4">
      <div>
        <h2 className="font-display text-base font-bold text-slate-950 dark:text-white">
          Watermark Settings
        </h2>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Stamp transparent vector text across all or selected pages.
        </p>
      </div>

      <div>
        <label
          htmlFor="watermark-text"
          className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
        >
          Watermark text
        </label>
        <input
          id="watermark-text"
          type="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="CONFIDENTIAL"
          className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
        />
      </div>

      <div>
        <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
          Placement
        </span>
        <div className="mt-1.5 grid grid-cols-3 gap-1.5">
          {WATERMARK_POSITIONS.map((pos) => (
            <button
              key={pos.id}
              type="button"
              onClick={() => setPosition(pos.id)}
              className={`rounded-lg border px-2 py-2 text-[11px] font-semibold transition-colors ${
                position === pos.id
                  ? 'border-indigo-600 bg-indigo-50 text-indigo-900 dark:border-indigo-400 dark:bg-indigo-950/50 dark:text-indigo-200'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300'
              }`}
            >
              {pos.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label
            htmlFor="watermark-size"
            className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
          >
            Font size ({fontSize} pt)
          </label>
          <input
            id="watermark-size"
            type="range"
            min={14}
            max={96}
            value={fontSize}
            onChange={(e) => setFontSize(Number.parseInt(e.target.value, 10))}
            className="mt-2.5 w-full accent-indigo-600"
          />
        </div>

        <div>
          <label
            htmlFor="watermark-opacity"
            className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
          >
            Opacity ({opacityPercent}%)
          </label>
          <input
            id="watermark-opacity"
            type="range"
            min={5}
            max={100}
            value={opacityPercent}
            onChange={(e) => setOpacityPercent(Number.parseInt(e.target.value, 10))}
            className="mt-2.5 w-full accent-indigo-600"
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label
            htmlFor="watermark-rotation"
            className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
          >
            Rotation ({rotation}°)
          </label>
          <input
            id="watermark-rotation"
            type="range"
            min={-90}
            max={90}
            value={rotation}
            onChange={(e) => setRotation(Number.parseInt(e.target.value, 10))}
            className="mt-2.5 w-full accent-indigo-600"
          />
        </div>

        <div>
          <label
            htmlFor="watermark-color"
            className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
          >
            Color
          </label>
          <div className="mt-1.5 flex items-center gap-2">
            <input
              id="watermark-color"
              type="color"
              value={colorHex}
              onChange={(e) => setColorHex(e.target.value)}
              className="h-9 w-11 cursor-pointer rounded border border-slate-300 bg-white p-0.5 dark:border-slate-700 dark:bg-slate-950"
            />
            <span className="font-mono text-xs text-slate-600 dark:text-slate-400">
              {colorHex.toUpperCase()}
            </span>
          </div>
        </div>
      </div>

      <div className="border-t border-slate-200 pt-3 dark:border-slate-800">
        <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
          Target pages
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
            Selected pages
          </button>
        </div>

        {pageScope === 'custom' && (
          <div className="mt-2">
            <input
              type="text"
              aria-label="Watermark page range"
              value={customRange}
              onChange={(e) => setCustomRange(e.target.value)}
              placeholder="e.g. 1, 3-5"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
            {pageTargetValidation.error && (
              <p role="alert" className="mt-1 text-xs text-rose-700 dark:text-rose-400">
                {pageTargetValidation.error}
              </p>
            )}
          </div>
        )}
      </div>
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
      primaryActionLabel="Apply Watermark"
      primaryActionDisabled={!pdfSource.bytes || !text.trim() || !pageTargetValidation.valid}
      supportsCancel
      supportsZipDownload={false}
      onPrimaryAction={handleApply}
      onCancel={lifecycle.cancelProcessing}
      onRetry={handleApply}
      onReset={handleReset}
      onRemoveOutput={lifecycle.removeOutput}
    />
  );
}
