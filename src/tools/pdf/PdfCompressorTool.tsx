import { Info } from 'lucide-react';
import { useState } from 'react';
import { FileUploader, ToolWorkspace } from '../../components/engine';
import { PdfOutputPreview } from '../../components/pdf/PdfOutputPreview';
import { useProcessingLifecycle } from '../../hooks/useProcessingLifecycle';
import { useSinglePdfSource } from '../../hooks/useSinglePdfSource';
import {
  createBlobOutput,
  formatFileSize,
  generateOutputFilename,
} from '../../services/fileService';
import {
  compressPdf,
  type CompressionProfile,
  type PdfCompressionResult,
} from '../../services/pdf/pdfManipulationService';
import { SINGLE_PDF_VALIDATION } from '../../services/pdf/pdfValidationPreset';
import type { ToolDefinition } from '../../types/tool';

export default function PdfCompressorTool({ tool }: { tool: ToolDefinition }) {
  const [profile, setProfile] = useState<CompressionProfile>('standard');
  const [result, setResult] = useState<PdfCompressionResult | null>(null);

  const lifecycle = useProcessingLifecycle({
    validation: SINGLE_PDF_VALIDATION,
    multiple: false,
  });

  const activeFile = lifecycle.files[0];
  const pdfSource = useSinglePdfSource(activeFile);

  const handleCompress = () => {
    if (!pdfSource.bytes || !activeFile) return;
    const sourceBytes = pdfSource.bytes;
    const baseName = activeFile.name;

    void lifecycle.startProcessing(async ({ reportProgress, signal }) => {
      const compressed = await compressPdf(sourceBytes, profile, reportProgress, signal);
      setResult(compressed);

      const deltaText =
        compressed.savedBytes > 0
          ? `-${compressed.percentReduction}% (${formatFileSize(compressed.savedBytes)} saved)`
          : compressed.savedBytes < 0
            ? `+${Math.abs(compressed.percentReduction)}% (already optimal)`
            : '0% change';

      return [
        createBlobOutput(new Uint8Array(compressed.bytes), {
          label: 'Optimized PDF',
          fileName: generateOutputFilename(baseName, 'optimized', '.pdf'),
          mimeType: 'application/pdf',
          kind: 'file',
          metadata: {
            Original: formatFileSize(compressed.originalSize),
            Optimized: formatFileSize(compressed.outputSize),
            Delta: deltaText,
          },
        }),
      ];
    });
  };

  const handleReset = () => {
    lifecycle.resetWorkspace();
    setResult(null);
  };

  const inputPanel = (
    <div className="space-y-5">
      <FileUploader
        files={lifecycle.files}
        onFilesSelected={(incoming) => {
          setResult(null);
          void lifecycle.addFiles(incoming);
        }}
        onRemoveFile={(id) => {
          lifecycle.removeFile(id);
          setResult(null);
        }}
        onClearAll={handleReset}
        validationRules={SINGLE_PDF_VALIDATION}
        validationErrors={lifecycle.validationErrors}
        validationWarnings={lifecycle.validationWarnings}
        multiple={false}
        isValidating={lifecycle.status === 'validating'}
        title="Select a PDF file to optimize"
      />

      {pdfSource.error && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200"
        >
          {pdfSource.error}
        </div>
      )}

      {/* Honest Size Comparison Summary */}
      {result && (
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900/70">
          <h2 className="font-display text-sm font-bold text-slate-950 dark:text-white">
            Optimization Result
          </h2>

          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-950/50">
              <p className="text-xs text-slate-500 dark:text-slate-400">Original size</p>
              <p className="font-display mt-1 text-lg font-bold text-slate-950 tabular-nums dark:text-white">
                {formatFileSize(result.originalSize)}
              </p>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-950/50">
              <p className="text-xs text-slate-500 dark:text-slate-400">Output size</p>
              <p className="font-display mt-1 text-lg font-bold text-slate-950 tabular-nums dark:text-white">
                {formatFileSize(result.outputSize)}
              </p>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-950/50">
              <p className="text-xs text-slate-500 dark:text-slate-400">Actual change</p>
              <p
                className={`font-display mt-1 text-lg font-bold tabular-nums ${
                  result.reduced
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : 'text-amber-700 dark:text-amber-400'
                }`}
              >
                {result.savedBytes > 0
                  ? `-${result.percentReduction}%`
                  : result.savedBytes < 0
                    ? `+${Math.abs(result.percentReduction)}%`
                    : '0%'}
              </p>
            </div>
          </div>

          <div className="mt-4 flex items-start gap-2.5 rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 text-xs leading-relaxed text-slate-700 dark:border-slate-800 dark:bg-slate-950/50 dark:text-slate-300">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
            <p>{result.explanation}</p>
          </div>
        </div>
      )}

      {result && lifecycle.outputs.length > 0 && (
        <PdfOutputPreview
          bytes={result.bytes}
          pageCount={result.pageCount}
          title="Optimized PDF Preview"
        />
      )}
    </div>
  );

  const configPanel = (
    <div className="space-y-5">
      <div>
        <h2 className="font-display text-base font-bold text-slate-950 dark:text-white">
          Optimization Profile
        </h2>
        <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
          Toolora performs genuine lossless PDF structural optimization and never silently converts crisp vector pages into low-resolution images.
        </p>
      </div>

      <div className="space-y-2.5" role="radiogroup" aria-label="Compression profile">
        {[
          {
            id: 'standard' as const,
            label: 'Standard Structural Rebuild',
            desc: 'Removes orphaned objects, drops incremental edit history, repacks object streams, and keeps basic title/author metadata.',
          },
          {
            id: 'strip-metadata' as const,
            label: 'Rebuild + Strip Metadata',
            desc: 'Rebuilds object streams and removes optional PDF metadata fields (author, creator, keywords) for maximum lossless trimming.',
          },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setProfile(item.id)}
            className={`w-full rounded-lg border px-3.5 py-3 text-left transition-colors ${
              profile === item.id
                ? 'border-indigo-600 bg-indigo-50/70 text-indigo-950 dark:border-indigo-400 dark:bg-indigo-950/40 dark:text-indigo-100'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-950/40 dark:text-slate-300'
            }`}
          >
            <span className="block text-xs font-semibold">{item.label}</span>
            <span className="mt-1 block text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
              {item.desc}
            </span>
          </button>
        ))}
      </div>

      {activeFile && (
        <dl className="space-y-2 border-t border-slate-200 pt-4 text-xs tabular-nums dark:border-slate-800">
          <div className="flex justify-between">
            <dt className="text-slate-500 dark:text-slate-400">Original file size</dt>
            <dd className="font-semibold text-slate-900 dark:text-slate-100">
              {activeFile.formattedSize}
            </dd>
          </div>
          {pdfSource.pageCount > 0 && (
            <div className="flex justify-between">
              <dt className="text-slate-500 dark:text-slate-400">Pages</dt>
              <dd className="font-semibold text-slate-900 dark:text-slate-100">
                {pdfSource.pageCount}
              </dd>
            </div>
          )}
        </dl>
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
      primaryActionLabel="Optimize PDF"
      primaryActionDisabled={!pdfSource.bytes}
      supportsCancel
      supportsZipDownload={false}
      onPrimaryAction={handleCompress}
      onCancel={lifecycle.cancelProcessing}
      onRetry={handleCompress}
      onReset={handleReset}
      onRemoveOutput={lifecycle.removeOutput}
    />
  );
}
