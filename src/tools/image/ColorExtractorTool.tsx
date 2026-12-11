import { Check, Copy, Download, Palette } from 'lucide-react';
import { useEffect, useState } from 'react';
import { FileUploader, ToolWorkspace } from '../../components/engine';
import { useProcessingLifecycle } from '../../hooks/useProcessingLifecycle';
import { useSingleImageSource } from '../../hooks/useSingleImageSource';
import { useToast } from '../../hooks/useToast';
import { downloadBlob, generateOutputFilename } from '../../services/fileService';
import {
  extractColorsFromImageFile,
  formatPaletteExport,
  type ExtractedColorSwatch,
} from '../../services/image/imageColorExtractor';
import { SINGLE_IMAGE_VALIDATION } from '../../services/image/imageValidation';
import type { ToolDefinition } from '../../types/tool';

interface PaletteState {
  fileId: string;
  paletteSize: number;
  swatches: ExtractedColorSwatch[];
  error: string | null;
}

const PALETTE_COUNTS = [4, 6, 8, 10, 12];

export default function ColorExtractorTool({ tool }: { tool: ToolDefinition }) {
  const [paletteSize, setPaletteSize] = useState<number>(6);
  const [paletteState, setPaletteState] = useState<PaletteState | null>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const { showToast } = useToast();

  const lifecycle = useProcessingLifecycle({
    validation: SINGLE_IMAGE_VALIDATION,
    multiple: false,
  });

  const activeFile = lifecycle.files[0];
  const source = useSingleImageSource(activeFile);

  useEffect(() => {
    if (!activeFile) return;

    let cancelled = false;
    const currentId = activeFile.id;
    const targetSize = paletteSize;

    const extract = async () => {
      try {
        const result = await extractColorsFromImageFile(activeFile.file, targetSize);
        if (!cancelled) {
          setPaletteState({
            fileId: currentId,
            paletteSize: targetSize,
            swatches: result.swatches,
            error: null,
          });
        }
      } catch (err) {
        if (!cancelled) {
          setPaletteState({
            fileId: currentId,
            paletteSize: targetSize,
            swatches: [],
            error:
              err instanceof Error
                ? err.message
                : 'Unable to extract colors from this image.',
          });
        }
      }
    };

    void extract();
    return () => {
      cancelled = true;
    };
  }, [activeFile, paletteSize]);

  const activeSwatches =
    activeFile &&
    paletteState &&
    paletteState.fileId === activeFile.id &&
    paletteState.paletteSize === paletteSize
      ? paletteState.swatches
      : [];

  const extractError =
    activeFile && paletteState && paletteState.fileId === activeFile.id
      ? paletteState.error
      : null;

  const isExtracting =
    Boolean(activeFile) &&
    (!paletteState ||
      paletteState.fileId !== activeFile.id ||
      paletteState.paletteSize !== paletteSize);

  const handleCopy = async (value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedCode(value);
      window.setTimeout(() => setCopiedCode((curr) => (curr === value ? null : curr)), 1600);
      showToast({
        title: `${label} copied`,
        description: value.length > 64 ? `${value.slice(0, 64)}...` : value,
        variant: 'success',
      });
    } catch {
      showToast({
        title: 'Copy failed',
        description: 'Clipboard access was blocked by the browser.',
        variant: 'error',
      });
    }
  };

  const handleDownloadExport = (format: 'css' | 'json') => {
    if (activeSwatches.length === 0 || !activeFile) return;
    const content = formatPaletteExport(activeSwatches, format);
    const mime = format === 'json' ? 'application/json' : 'text/css';
    const ext = format === 'json' ? '.json' : '.css';
    const blob = new Blob([content], { type: `${mime};charset=utf-8` });
    downloadBlob(blob, generateOutputFilename(activeFile.name, 'palette', ext));
    showToast({
      title: `Downloaded ${format.toUpperCase()} palette`,
      description: `${activeSwatches.length} dominant colors exported.`,
      variant: 'success',
    });
  };

  const handleReset = () => {
    lifecycle.resetWorkspace();
    setPaletteState(null);
  };

  const inputPanel = (
    <div className="space-y-5">
      <FileUploader
        files={lifecycle.files}
        onFilesSelected={(incoming) => {
          setPaletteState(null);
          void lifecycle.addFiles(incoming);
        }}
        onRemoveFile={() => handleReset()}
        onClearAll={handleReset}
        validationRules={SINGLE_IMAGE_VALIDATION}
        validationErrors={lifecycle.validationErrors}
        validationWarnings={lifecycle.validationWarnings}
        multiple={false}
        isValidating={lifecycle.status === 'validating'}
        title="Upload an image to extract its color palette"
        description="Deterministic K-Means++ pixel clustering runs 100% locally in your browser."
      />

      {(source.error || extractError) && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200"
        >
          {source.error ?? extractError}
        </div>
      )}

      {source.previewUrl && activeFile && (
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900/70">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 tabular-nums dark:text-slate-400">
            <span className="font-semibold text-slate-900 dark:text-slate-100">
              Source Image: {activeFile.name}
            </span>
            <span>
              {source.width} × {source.height} px
            </span>
          </div>
          <div className="flex h-56 items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-[repeating-conic-gradient(#e2e8f0_0%_25%,#ffffff_0%_50%)] bg-[length:16px_16px] p-2 dark:border-slate-700 dark:bg-[repeating-conic-gradient(#1e293b_0%_25%,#0f172a_0%_50%)]">
            <img
              src={source.previewUrl}
              alt={`Palette source ${activeFile.name}`}
              className="max-h-full max-w-full object-contain"
            />
          </div>
        </div>
      )}

      {isExtracting && (
        <div className="rounded-xl border border-slate-200 bg-white p-5 text-sm text-slate-600 dark:border-slate-800 dark:bg-slate-900/70 dark:text-slate-300">
          Analyzing image pixels and clustering dominant colors...
        </div>
      )}

      {activeSwatches.length > 0 && (
        <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900/70">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="flex items-center gap-2 font-display text-sm font-bold text-slate-950 dark:text-white">
              <Palette className="h-4 w-4 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
              Dominant Color Palette ({activeSwatches.length} Swatches)
            </h2>
          </div>

          {/* Proportional color strip */}
          <div className="flex h-10 w-full overflow-hidden rounded-lg border border-slate-200 dark:border-slate-700">
            {activeSwatches.map((swatch) => (
              <div
                key={swatch.hex}
                title={`${swatch.hex} (${swatch.percentage}%)`}
                style={{
                  backgroundColor: swatch.hex,
                  width: `${Math.max(4, swatch.percentage)}%`,
                }}
              />
            ))}
          </div>

          {/* Swatch Cards */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {activeSwatches.map((swatch) => (
              <div
                key={swatch.hex}
                className="overflow-hidden rounded-lg border border-slate-200 bg-slate-50/70 dark:border-slate-800 dark:bg-slate-950/50"
              >
                <div
                  className="flex items-center justify-between px-3.5 py-4"
                  style={{ backgroundColor: swatch.hex, color: swatch.textColor }}
                >
                  <span className="font-mono text-sm font-bold">{swatch.hex}</span>
                  <span className="font-mono text-xs font-semibold tabular-nums opacity-90">
                    {swatch.percentage}%
                  </span>
                </div>

                <div className="space-y-1.5 p-3 text-xs">
                  {(
                    [
                      { label: 'HEX', value: swatch.hex },
                      { label: 'RGB', value: swatch.rgb },
                      { label: 'HSL', value: swatch.hsl },
                    ] as const
                  ).map((row) => (
                    <div key={row.label} className="flex items-center justify-between gap-2">
                      <span className="font-mono text-slate-700 dark:text-slate-300">
                        <span className="mr-1.5 text-[10px] font-semibold text-slate-400">
                          {row.label}
                        </span>
                        {row.value}
                      </span>
                      <button
                        type="button"
                        onClick={() => void handleCopy(row.value, row.label)}
                        aria-label={`Copy ${row.label} ${row.value}`}
                        className="inline-flex min-h-[28px] items-center gap-1 rounded border border-slate-200 bg-white px-2 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                      >
                        {copiedCode === row.value ? (
                          <Check className="h-3 w-3 text-emerald-600" aria-hidden="true" />
                        ) : (
                          <Copy className="h-3 w-3" aria-hidden="true" />
                        )}
                        Copy
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );

  const configPanel = (
    <div className="space-y-5">
      <div>
        <h2 className="font-display text-sm font-bold text-slate-950 dark:text-white">
          Palette Size
        </h2>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Choose how many dominant color clusters to extract from the image.
        </p>

        <div className="mt-3 grid grid-cols-5 gap-1.5">
          {PALETTE_COUNTS.map((count) => (
            <button
              key={count}
              type="button"
              onClick={() => setPaletteSize(count)}
              className={`min-h-[40px] rounded-lg border text-xs font-bold tabular-nums transition-colors ${
                paletteSize === count
                  ? 'border-indigo-600 bg-indigo-50 text-indigo-800 dark:border-indigo-400 dark:bg-indigo-950/60 dark:text-indigo-200'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
              }`}
            >
              {count}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-2.5 border-t border-slate-200 pt-4 dark:border-slate-800">
        <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
          Export Palette
        </p>

        <button
          type="button"
          disabled={activeSwatches.length === 0}
          onClick={() =>
            void handleCopy(formatPaletteExport(activeSwatches, 'css'), 'CSS variables')
          }
          className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-45 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
          Copy CSS Variables
        </button>

        <button
          type="button"
          disabled={activeSwatches.length === 0}
          onClick={() =>
            void handleCopy(formatPaletteExport(activeSwatches, 'json'), 'JSON palette')
          }
          className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-45 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
          Copy JSON Palette
        </button>

        <div className="grid grid-cols-2 gap-2 pt-1">
          <button
            type="button"
            disabled={activeSwatches.length === 0}
            onClick={() => handleDownloadExport('css')}
            className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg bg-indigo-700 px-3 text-xs font-semibold text-white transition-colors hover:bg-indigo-800 disabled:opacity-45 dark:bg-indigo-600 dark:hover:bg-indigo-500"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            .CSS
          </button>
          <button
            type="button"
            disabled={activeSwatches.length === 0}
            onClick={() => handleDownloadExport('json')}
            className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg bg-indigo-700 px-3 text-xs font-semibold text-white transition-colors hover:bg-indigo-800 disabled:opacity-45 dark:bg-indigo-600 dark:hover:bg-indigo-500"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            .JSON
          </button>
        </div>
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
      onReset={activeFile ? handleReset : undefined}
      supportsZipDownload={false}
    />
  );
}
