import { useMemo, useState } from 'react';
import { FileUploader, ToolWorkspace } from '../../components/engine';
import { PdfOutputPreview } from '../../components/pdf/PdfOutputPreview';
import { useProcessingLifecycle } from '../../hooks/useProcessingLifecycle';
import { useSinglePdfSource } from '../../hooks/useSinglePdfSource';
import { createBlobOutput, generateOutputFilename } from '../../services/fileService';
import {
  addPageNumbers,
  type PageNumberFormat,
  type PageNumberPosition,
} from '../../services/pdf/pdfManipulationService';
import { parsePageSelection } from '../../services/pdf/pdfPageRange';
import { SINGLE_PDF_VALIDATION } from '../../services/pdf/pdfValidationPreset';
import type { ToolDefinition } from '../../types/tool';

const POSITIONS: Array<{ id: PageNumberPosition; label: string }> = [
  { id: 'top-left', label: 'Top Left' },
  { id: 'top-center', label: 'Top Center' },
  { id: 'top-right', label: 'Top Right' },
  { id: 'bottom-left', label: 'Bottom Left' },
  { id: 'bottom-center', label: 'Bottom Center' },
  { id: 'bottom-right', label: 'Bottom Right' },
];

export default function AddPageNumbersTool({ tool }: { tool: ToolDefinition }) {
  const [position, setPosition] = useState<PageNumberPosition>('bottom-center');
  const [format, setFormat] = useState<PageNumberFormat>('page-number-of-total');
  const [fontSize, setFontSize] = useState(11);
  const [colorHex, setColorHex] = useState('#334155');
  const [startNumber, setStartNumber] = useState(1);
  const [marginPt, setMarginPt] = useState(28);
  const [skipPagesInput, setSkipPagesInput] = useState('');
  const [previewBytes, setPreviewBytes] = useState<Uint8Array | null>(null);

  const lifecycle = useProcessingLifecycle({
    validation: SINGLE_PDF_VALIDATION,
    multiple: false,
  });

  const activeFile = lifecycle.files[0];
  const pdfSource = useSinglePdfSource(activeFile);

  const skipValidation = useMemo(() => {
    const trimmed = skipPagesInput.trim();
    if (!trimmed || pdfSource.pageCount < 1) {
      return { valid: true, pages: [] as number[], error: null as string | null };
    }
    const parsed = parsePageSelection(trimmed, pdfSource.pageCount);
    return { valid: parsed.valid, pages: parsed.pages, error: parsed.error ?? null };
  }, [pdfSource.pageCount, skipPagesInput]);

  const handleApply = () => {
    if (!pdfSource.bytes || !activeFile || !skipValidation.valid) return;
    const sourceBytes = pdfSource.bytes;
    const baseName = activeFile.name;

    void lifecycle.startProcessing(async ({ reportProgress, signal }) => {
      const output = await addPageNumbers(
        sourceBytes,
        {
          position,
          format,
          fontSize,
          colorHex,
          startNumber: Math.max(0, startNumber),
          marginPt,
          skipPages: skipValidation.pages,
        },
        reportProgress,
        signal,
      );
      setPreviewBytes(output.bytes);
      return [
        createBlobOutput(new Uint8Array(output.bytes), {
          label: 'Numbered PDF',
          fileName: generateOutputFilename(baseName, 'numbered', '.pdf'),
          mimeType: 'application/pdf',
          kind: 'file',
          metadata: {
            'Total pages': output.pageCount,
            'Numbered pages': output.numberedCount,
          },
        }),
      ];
    });
  };

  const handleReset = () => {
    lifecycle.resetWorkspace();
    setPreviewBytes(null);
    setSkipPagesInput('');
    setPosition('bottom-center');
    setFormat('page-number-of-total');
    setFontSize(11);
    setStartNumber(1);
    setMarginPt(28);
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
        title="Select a PDF file to add page numbers"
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
          title="Numbered PDF Preview"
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
          Page Number Settings
        </h2>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Customize placement, format, typography, and skipped pages.
        </p>
      </div>

      <div>
        <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
          Position
        </span>
        <div className="mt-1.5 grid grid-cols-3 gap-1.5">
          {POSITIONS.map((pos) => (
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

      <div>
        <label
          htmlFor="page-number-format"
          className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
        >
          Number format
        </label>
        <select
          id="page-number-format"
          value={format}
          onChange={(e) => setFormat(e.target.value as PageNumberFormat)}
          className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
        >
          <option value="number">1, 2, 3</option>
          <option value="page-number">Page 1, Page 2</option>
          <option value="number-of-total">1 / 10</option>
          <option value="page-number-of-total">Page 1 of 10</option>
        </select>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label
            htmlFor="page-number-start"
            className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
          >
            Start number
          </label>
          <input
            id="page-number-start"
            type="number"
            min={0}
            max={9999}
            value={startNumber}
            onChange={(e) => setStartNumber(Number.parseInt(e.target.value, 10) || 1)}
            className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm tabular-nums text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          />
        </div>

        <div>
          <label
            htmlFor="page-number-size"
            className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
          >
            Font size ({fontSize} pt)
          </label>
          <input
            id="page-number-size"
            type="range"
            min={8}
            max={28}
            value={fontSize}
            onChange={(e) => setFontSize(Number.parseInt(e.target.value, 10))}
            className="mt-3 w-full accent-indigo-600"
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label
            htmlFor="page-number-color"
            className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
          >
            Text color
          </label>
          <div className="mt-1.5 flex items-center gap-2">
            <input
              id="page-number-color"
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

        <div>
          <label
            htmlFor="page-number-margin"
            className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
          >
            Margin ({marginPt} pt)
          </label>
          <input
            id="page-number-margin"
            type="range"
            min={12}
            max={84}
            value={marginPt}
            onChange={(e) => setMarginPt(Number.parseInt(e.target.value, 10))}
            className="mt-3 w-full accent-indigo-600"
          />
        </div>
      </div>

      <div>
        <label
          htmlFor="page-number-skip"
          className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
        >
          Skip pages (optional)
        </label>
        <input
          id="page-number-skip"
          type="text"
          value={skipPagesInput}
          onChange={(e) => setSkipPagesInput(e.target.value)}
          placeholder="e.g. 1 (to skip cover page)"
          className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
        />
        {skipValidation.error && (
          <p role="alert" className="mt-1 text-xs text-rose-700 dark:text-rose-400">
            {skipValidation.error}
          </p>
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
      primaryActionLabel="Add Page Numbers"
      primaryActionDisabled={!pdfSource.bytes || !skipValidation.valid}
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
