import { Eye, RotateCcw, SlidersHorizontal } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { FileUploader, ToolWorkspace } from '../../components/engine';
import { useProcessingLifecycle } from '../../hooks/useProcessingLifecycle';
import {
  createBlobOutput,
  formatFileSize,
  generateOutputFilename,
} from '../../services/fileService';
import {
  DEFAULT_IMAGE_FILTERS,
  exportFilteredImage,
  renderFilteredSourceToCanvas,
  type ImageFilterConfig,
} from '../../services/image/imageFilters';
import { loadImageSource, type LoadedImageSource } from '../../services/image/imageLoader';
import {
  getSupportedExportFormats,
  SINGLE_IMAGE_VALIDATION,
  type SupportedExportMime,
} from '../../services/image/imageValidation';
import type { ToolDefinition } from '../../types/tool';

interface FilterPreset {
  id: string;
  label: string;
  config: Partial<ImageFilterConfig>;
}

const FILTER_PRESETS: FilterPreset[] = [
  { id: 'original', label: 'Original', config: {} },
  { id: 'vivid', label: 'Vivid', config: { contrast: 16, saturation: 28, brightness: 4 } },
  { id: 'warm', label: 'Warm Vintage', config: { warmth: 45, sepia: 25, contrast: 8 } },
  { id: 'cool', label: 'Cool Crisp', config: { warmth: -45, contrast: 14, sharpen: 25 } },
  { id: 'bw', label: 'High-Contrast B&W', config: { grayscale: 100, contrast: 28 } },
  { id: 'soft', label: 'Soft Blur', config: { blur: 3, brightness: 6 } },
  { id: 'crisp', label: 'Sharpen Detail', config: { sharpen: 55, contrast: 10 } },
];

interface SliderSpec {
  key: keyof ImageFilterConfig;
  label: string;
  min: number;
  max: number;
  step: number;
  unit: string;
}

const SLIDERS: SliderSpec[] = [
  { key: 'brightness', label: 'Brightness', min: -100, max: 100, step: 1, unit: '' },
  { key: 'contrast', label: 'Contrast', min: -100, max: 100, step: 1, unit: '' },
  { key: 'saturation', label: 'Saturation', min: -100, max: 100, step: 1, unit: '' },
  { key: 'warmth', label: 'Warm / Cool Tone', min: -100, max: 100, step: 1, unit: '' },
  { key: 'grayscale', label: 'Grayscale', min: 0, max: 100, step: 1, unit: '%' },
  { key: 'sepia', label: 'Sepia', min: 0, max: 100, step: 1, unit: '%' },
  { key: 'invert', label: 'Invert', min: 0, max: 100, step: 1, unit: '%' },
  { key: 'blur', label: 'Blur Radius', min: 0, max: 10, step: 1, unit: 'px' },
  { key: 'sharpen', label: 'Sharpen', min: 0, max: 100, step: 1, unit: '%' },
];

export default function ImageFiltersTool({ tool }: { tool: ToolDefinition }) {
  const formats = useMemo(() => getSupportedExportFormats(), []);
  const [filters, setFilters] = useState<ImageFilterConfig>({ ...DEFAULT_IMAGE_FILTERS });
  const [showOriginal, setShowOriginal] = useState<boolean>(false);
  const [outputMime, setOutputMime] = useState<SupportedExportMime>('image/png');
  const [quality, setQuality] = useState<number>(92);
  const [previewDims, setPreviewDims] = useState<{ fileId: string; width: number; height: number } | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const loadedSourceRef = useRef<{ fileId: string; source: LoadedImageSource } | null>(null);

  const lifecycle = useProcessingLifecycle({
    validation: SINGLE_IMAGE_VALIDATION,
    multiple: false,
  });

  const activeFile = lifecycle.files[0];
  const selectedFormat = formats.find((f) => f.mime === outputMime) ?? formats[0];

  // Decode the uploaded image once per file selection and dispose on change/unmount
  useEffect(() => {
    if (!activeFile) {
      if (loadedSourceRef.current) {
        loadedSourceRef.current.source.dispose();
        loadedSourceRef.current = null;
      }
      return;
    }

    let cancelled = false;
    const currentId = activeFile.id;

    const load = async () => {
      try {
        const source = await loadImageSource(activeFile.file);
        if (cancelled) {
          source.dispose();
          return;
        }
        if (loadedSourceRef.current) {
          loadedSourceRef.current.source.dispose();
        }
        loadedSourceRef.current = { fileId: currentId, source };
        setLoadError(null);
        setPreviewDims({ fileId: currentId, width: source.width, height: source.height });

        if (canvasRef.current) {
          renderFilteredSourceToCanvas(source, canvasRef.current, DEFAULT_IMAGE_FILTERS, 900);
        }
      } catch (err) {
        if (!cancelled) {
          setLoadError(
            err instanceof Error ? err.message : 'Unable to decode this image for filtering.',
          );
        }
      }
    };

    void load();

    return () => {
      cancelled = true;
      if (loadedSourceRef.current?.fileId === currentId) {
        loadedSourceRef.current.source.dispose();
        loadedSourceRef.current = null;
      }
    };
  }, [activeFile]);

  // Re-render non-destructive live preview canvas whenever filter sliders or compare toggle change
  useEffect(() => {
    const holder = loadedSourceRef.current;
    const canvas = canvasRef.current;
    if (!activeFile || !holder || holder.fileId !== activeFile.id || !canvas) return;

    const activeConfig = showOriginal ? DEFAULT_IMAGE_FILTERS : filters;
    renderFilteredSourceToCanvas(holder.source, canvas, activeConfig, 900);
  }, [activeFile, filters, showOriginal, previewDims]);

  const hasChanges = useMemo(
    () =>
      (Object.keys(DEFAULT_IMAGE_FILTERS) as (keyof ImageFilterConfig)[]).some(
        (key) => filters[key] !== DEFAULT_IMAGE_FILTERS[key],
      ),
    [filters],
  );

  const handleUpdateFilter = (key: keyof ImageFilterConfig, value: number) => {
    setShowOriginal(false);
    setFilters((prev) => ({ ...prev, [key]: value }));
  };

  const handleApplyPreset = (preset: FilterPreset) => {
    setShowOriginal(false);
    setFilters({ ...DEFAULT_IMAGE_FILTERS, ...preset.config });
  };

  const handleResetFilters = () => {
    setShowOriginal(false);
    setFilters({ ...DEFAULT_IMAGE_FILTERS });
  };

  const handleExport = () => {
    if (!activeFile) return;

    void lifecycle.startProcessing(async ({ reportProgress }) => {
      reportProgress({
        message: 'Applying full-resolution pixel filters...',
        percent: 40,
      });

      const exported = await exportFilteredImage(
        activeFile.file,
        filters,
        outputMime,
        quality / 100,
      );

      reportProgress({ message: 'Filtered image exported.', percent: 100 });

      return [
        createBlobOutput(exported.blob, {
          label: `Filtered Image (${exported.width}×${exported.height})`,
          fileName: generateOutputFilename(activeFile.name, 'filtered', exported.extension),
          mimeType: exported.mimeType,
          kind: 'image',
          metadata: {
            Dimensions: `${exported.width} × ${exported.height} px`,
            Format: exported.extension.toUpperCase().slice(1),
            Size: formatFileSize(exported.sizeBytes),
          },
        }),
      ];
    });
  };

  const handleResetWorkspace = () => {
    lifecycle.resetWorkspace();
    handleResetFilters();
    setLoadError(null);
    setPreviewDims(null);
  };

  const currentDims =
    activeFile && previewDims?.fileId === activeFile.id ? previewDims : null;

  const inputPanel = (
    <div className="space-y-5">
      <FileUploader
        files={lifecycle.files}
        onFilesSelected={(incoming) => {
          handleResetFilters();
          setLoadError(null);
          void lifecycle.addFiles(incoming);
        }}
        onRemoveFile={() => handleResetWorkspace()}
        onClearAll={handleResetWorkspace}
        validationRules={SINGLE_IMAGE_VALIDATION}
        validationErrors={lifecycle.validationErrors}
        validationWarnings={lifecycle.validationWarnings}
        multiple={false}
        isValidating={lifecycle.status === 'validating'}
        title="Select an image to edit with filters"
        description="Non-destructive real-time pixel adjustments. Original file stays untouched."
      />

      {loadError && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200"
        >
          {loadError}
        </div>
      )}

      {activeFile && !loadError && (
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900/70">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs text-slate-600 tabular-nums dark:text-slate-400">
              <SlidersHorizontal className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
              <span className="font-semibold text-slate-900 dark:text-slate-100">
                {showOriginal ? 'Original Preview' : 'Live Filtered Preview'}
              </span>
              {currentDims && (
                <span>
                  · {currentDims.width} × {currentDims.height} px
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowOriginal((prev) => !prev)}
                className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-md border px-2.5 text-xs font-semibold transition-colors ${
                  showOriginal
                    ? 'border-indigo-600 bg-indigo-50 text-indigo-800 dark:border-indigo-400 dark:bg-indigo-950/60 dark:text-indigo-200'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
                }`}
              >
                <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                {showOriginal ? 'Showing Original' : 'Compare Original'}
              </button>

              {hasChanges && (
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="inline-flex min-h-[34px] items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  Reset Filters
                </button>
              )}
            </div>
          </div>

          <div className="flex min-h-[260px] items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-[repeating-conic-gradient(#e2e8f0_0%_25%,#ffffff_0%_50%)] bg-[length:16px_16px] p-3 dark:border-slate-700 dark:bg-[repeating-conic-gradient(#1e293b_0%_25%,#0f172a_0%_50%)]">
            <canvas
              ref={canvasRef}
              aria-label={`Filtered canvas preview for ${activeFile.name}`}
              className="max-h-[420px] max-w-full object-contain"
            />
          </div>
        </div>
      )}
    </div>
  );

  const configPanel = (
    <div className="space-y-5">
      <div>
        <div className="flex items-center justify-between">
          <h2 className="font-display text-sm font-bold text-slate-950 dark:text-white">
            Filter Presets
          </h2>
          {hasChanges && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="text-xs font-semibold text-indigo-700 hover:underline dark:text-indigo-400"
            >
              Reset all
            </button>
          )}
        </div>
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {FILTER_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => handleApplyPreset(preset)}
              className="min-h-[34px] rounded-md border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 transition-colors hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-indigo-600 dark:hover:bg-indigo-950/50"
            >
              {preset.label}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-3 border-t border-slate-200 pt-4 dark:border-slate-800">
        {SLIDERS.map((slider) => {
          const val = Number(filters[slider.key] ?? 0);
          return (
            <div key={slider.key}>
              <div className="flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-300">
                <label htmlFor={`filter-${slider.key}`}>{slider.label}</label>
                <span className="font-mono tabular-nums">
                  {val > 0 && slider.min < 0 ? `+${val}` : val}
                  {slider.unit}
                </span>
              </div>
              <input
                id={`filter-${slider.key}`}
                type="range"
                min={slider.min}
                max={slider.max}
                step={slider.step}
                value={val}
                onChange={(e) => handleUpdateFilter(slider.key, Number(e.target.value))}
                className="mt-1 w-full accent-indigo-600"
              />
            </div>
          );
        })}
      </div>

      <div className="border-t border-slate-200 pt-4 dark:border-slate-800">
        <label
          htmlFor="filters-format"
          className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
        >
          Export Format
        </label>
        <select
          id="filters-format"
          value={outputMime}
          onChange={(e) => setOutputMime(e.target.value as SupportedExportMime)}
          className="mt-1.5 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
        >
          {formats.map((fmt) => (
            <option key={fmt.mime} value={fmt.mime} disabled={!fmt.supportedByBrowser}>
              {fmt.label}
              {!fmt.supportedByBrowser ? ' (Unsupported)' : ''}
            </option>
          ))}
        </select>

        {selectedFormat.supportsQuality && (
          <div className="mt-3">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-300">
              <label htmlFor="filters-quality">Export Quality</label>
              <span className="font-mono tabular-nums">{quality}%</span>
            </div>
            <input
              id="filters-quality"
              type="range"
              min={50}
              max={100}
              value={quality}
              onChange={(e) => setQuality(Number(e.target.value))}
              className="mt-1.5 w-full accent-indigo-600"
            />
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
      primaryActionLabel="Export Filtered Image"
      primaryActionDisabled={!activeFile || Boolean(loadError)}
      supportsCancel={false}
      supportsZipDownload={false}
      onPrimaryAction={handleExport}
      onRetry={handleExport}
      onReset={handleResetWorkspace}
      onRemoveOutput={lifecycle.removeOutput}
    />
  );
}
