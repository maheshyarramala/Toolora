import { Camera, FileSearch, Info, ShieldCheck } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { FileUploader, ToolWorkspace } from '../../components/engine';
import { useProcessingLifecycle } from '../../hooks/useProcessingLifecycle';
import { useSingleImageSource } from '../../hooks/useSingleImageSource';
import {
  createBlobOutput,
  formatFileSize,
  generateOutputFilename,
} from '../../services/fileService';
import {
  inspectImageMetadata,
  stripImageMetadata,
  type ImageMetadataReport,
} from '../../services/image/imageMetadata';
import {
  getSupportedExportFormats,
  SINGLE_IMAGE_VALIDATION,
  type SupportedExportMime,
} from '../../services/image/imageValidation';
import type { ToolDefinition } from '../../types/tool';

interface LoadedMetaState {
  fileId: string;
  report: ImageMetadataReport | null;
  error: string | null;
}

export default function ImageMetadataViewerTool({ tool }: { tool: ToolDefinition }) {
  const formats = useMemo(() => getSupportedExportFormats(), []);
  const [stripFormat, setStripFormat] = useState<SupportedExportMime>('image/jpeg');
  const [loadedMeta, setLoadedMeta] = useState<LoadedMetaState | null>(null);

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

    const runInspect = async () => {
      try {
        const report = await inspectImageMetadata(activeFile.file);
        if (!cancelled) {
          setLoadedMeta({ fileId: currentId, report, error: null });
        }
      } catch (err) {
        if (!cancelled) {
          setLoadedMeta({
            fileId: currentId,
            report: null,
            error:
              err instanceof Error
                ? err.message
                : 'Unable to inspect metadata for this image file.',
          });
        }
      }
    };

    void runInspect();
    return () => {
      cancelled = true;
    };
  }, [activeFile]);

  const report =
    activeFile && loadedMeta && loadedMeta.fileId === activeFile.id
      ? loadedMeta.report
      : null;

  const inspectError =
    activeFile && loadedMeta && loadedMeta.fileId === activeFile.id
      ? loadedMeta.error
      : null;

  const isInspecting =
    Boolean(activeFile) && (!loadedMeta || loadedMeta.fileId !== activeFile.id);

  const handleStripMetadata = () => {
    if (!activeFile) return;

    void lifecycle.startProcessing(async ({ reportProgress }) => {
      reportProgress({
        message: 'Re-encoding clean pixels without EXIF or GPS headers...',
        percent: 45,
      });

      const stripped = await stripImageMetadata(activeFile.file, stripFormat, 0.94);

      reportProgress({
        message: 'Metadata-stripped copy is ready.',
        percent: 100,
      });

      return [
        createBlobOutput(stripped.blob, {
          label: 'Clean Copy (EXIF & GPS Stripped)',
          fileName: generateOutputFilename(activeFile.name, 'clean-no-exif', stripped.extension),
          mimeType: stripped.mimeType,
          kind: 'image',
          metadata: {
            Dimensions: `${stripped.width} × ${stripped.height} px`,
            Format: stripped.extension.toUpperCase().slice(1),
            'EXIF / GPS': 'Removed',
            Size: formatFileSize(stripped.sizeBytes),
          },
        }),
      ];
    });
  };

  const handleReset = () => {
    lifecycle.resetWorkspace();
    setLoadedMeta(null);
  };

  const exifRows = useMemo(() => {
    if (!report) return [];
    const candidates: Array<{ label: string; value: string | null }> = [
      { label: 'Camera Make', value: report.cameraMake },
      { label: 'Camera Model', value: report.cameraModel },
      { label: 'Lens Model', value: report.lensModel },
      { label: 'Capture Date', value: report.captureDate },
      { label: 'Orientation', value: report.orientation },
      { label: 'Exposure Time', value: report.exposureTime },
      { label: 'Aperture', value: report.fNumber },
      { label: 'ISO Speed', value: report.iso },
      { label: 'Focal Length', value: report.focalLength },
      { label: 'Software', value: report.software },
      { label: 'GPS Coordinates', value: report.gpsCoordinates },
    ];
    return candidates.filter((row): row is { label: string; value: string } => row.value !== null);
  }, [report]);

  const inputPanel = (
    <div className="space-y-5">
      <FileUploader
        files={lifecycle.files}
        onFilesSelected={(incoming) => {
          setLoadedMeta(null);
          void lifecycle.addFiles(incoming);
        }}
        onRemoveFile={() => handleReset()}
        onClearAll={handleReset}
        validationRules={SINGLE_IMAGE_VALIDATION}
        validationErrors={lifecycle.validationErrors}
        validationWarnings={lifecycle.validationWarnings}
        multiple={false}
        isValidating={lifecycle.status === 'validating'}
        title="Upload an image to inspect its metadata"
        description="Reads file dimensions, format, transparency, and real EXIF/GPS tags locally."
      />

      {inspectError && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200"
        >
          {inspectError}
        </div>
      )}

      {isInspecting && (
        <div className="rounded-xl border border-slate-200 bg-white p-5 text-sm text-slate-600 dark:border-slate-800 dark:bg-slate-900/70 dark:text-slate-300">
          Inspecting image headers and EXIF metadata...
        </div>
      )}

      {report && (
        <div className="space-y-5">
          {/* Basic Properties */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900/70">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <h2 className="flex items-center gap-2 font-display text-sm font-bold text-slate-950 dark:text-white">
                  <FileSearch className="h-4 w-4 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
                  File &amp; Image Properties
                </h2>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  Measured directly from the local file bytes and decoded pixels.
                </p>
              </div>
              {source.previewUrl && (
                <img
                  src={source.previewUrl}
                  alt={`Thumbnail of ${report.fileName}`}
                  className="h-16 w-16 rounded-lg border border-slate-200 object-contain bg-slate-50 p-1 dark:border-slate-700 dark:bg-slate-950"
                />
              )}
            </div>

            <dl className="mt-4 grid grid-cols-1 gap-x-6 gap-y-3 border-t border-slate-200 pt-4 text-sm sm:grid-cols-2 dark:border-slate-800">
              {[
                { label: 'Filename', value: report.fileName },
                { label: 'Detected Format', value: report.format },
                { label: 'MIME Type', value: report.mimeType },
                { label: 'Dimensions', value: `${report.width} × ${report.height} px` },
                { label: 'Aspect Ratio', value: report.aspectRatio },
                { label: 'Megapixels', value: `${report.megapixels} MP` },
                { label: 'File Size', value: `${report.formattedSize} (${report.sizeBytes.toLocaleString()} bytes)` },
                { label: 'Transparency (Alpha)', value: report.hasTransparency ? 'Yes (contains transparent pixels)' : 'No (fully opaque)' },
                ...(report.colorSpace ? [{ label: 'Color Space', value: report.colorSpace }] : []),
              ].map((item) => (
                <div key={item.label} className="min-w-0">
                  <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    {item.label}
                  </dt>
                  <dd className="mt-0.5 truncate font-medium text-slate-900 tabular-nums dark:text-slate-100">
                    {item.value}
                  </dd>
                </div>
              ))}
            </dl>
          </div>

          {/* EXIF / Camera Metadata */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900/70">
            <h2 className="flex items-center gap-2 font-display text-sm font-bold text-slate-950 dark:text-white">
              <Camera className="h-4 w-4 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
              EXIF &amp; Camera Metadata
            </h2>

            {report.hasExifData && exifRows.length > 0 ? (
              <dl className="mt-4 grid grid-cols-1 gap-x-6 gap-y-3 border-t border-slate-200 pt-4 text-sm sm:grid-cols-2 dark:border-slate-800">
                {exifRows.map((row) => (
                  <div key={row.label} className="min-w-0">
                    <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      {row.label}
                    </dt>
                    <dd className="mt-0.5 break-words font-medium text-slate-900 tabular-nums dark:text-slate-100">
                      {row.value}
                    </dd>
                  </div>
                ))}
              </dl>
            ) : (
              <div className="mt-3 flex items-start gap-2.5 rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-xs leading-relaxed text-slate-600 dark:border-slate-800 dark:bg-slate-950/50 dark:text-slate-400">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" aria-hidden="true" />
                <p>
                  No EXIF camera or GPS metadata was found in this file. Screenshots, exported PNG/WebP graphics, and images shared via social media usually have EXIF headers stripped automatically.
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );

  const configPanel = (
    <div className="space-y-5">
      <div>
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
          <h2 className="font-display text-sm font-bold text-slate-950 dark:text-white">
            Strip Metadata Copy
          </h2>
        </div>
        <p className="mt-1.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
          Re-encode this image through a clean local canvas to produce a fresh file with EXIF camera details, software tags, and GPS coordinates removed.
        </p>
      </div>

      <div>
        <label
          htmlFor="meta-strip-format"
          className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
        >
          Clean Copy Format
        </label>
        <select
          id="meta-strip-format"
          value={stripFormat}
          onChange={(e) => setStripFormat(e.target.value as SupportedExportMime)}
          className="mt-1.5 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
        >
          {formats.map((fmt) => (
            <option key={fmt.mime} value={fmt.mime} disabled={!fmt.supportedByBrowser}>
              {fmt.label}
              {!fmt.supportedByBrowser ? ' (Unsupported)' : ''}
            </option>
          ))}
        </select>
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
      primaryActionLabel="Export Metadata-Stripped Copy"
      primaryActionDisabled={!activeFile || Boolean(inspectError) || isInspecting}
      supportsCancel={false}
      supportsZipDownload={false}
      onPrimaryAction={handleStripMetadata}
      onRetry={handleStripMetadata}
      onReset={handleReset}
      onRemoveOutput={lifecycle.removeOutput}
    />
  );
}
