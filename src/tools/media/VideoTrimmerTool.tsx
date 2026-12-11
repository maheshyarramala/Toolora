import { Download, Film, RefreshCw } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { DevErrorBanner, DevSuccessBanner } from '../../components/developer/DevCodePanel';
import { FileUploader } from '../../components/engine/FileUploader';
import { ToolWorkspace } from '../../components/engine/ToolWorkspace';
import {
  MediaCapabilityBanner,
  MediaMetadataPanel,
  MediaProgressBar,
  MediaTimelineControls,
} from '../../components/media/MediaShared';
import { useToast } from '../../hooks/useToast';
import { downloadBlob, formatFileSize, ObjectUrlManager } from '../../services/fileService';
import { validateFiles } from '../../services/fileValidationService';
import {
  detectMediaCapabilities,
  formatMediaTime,
  MEDIA_LIMITS,
  validateTrimRange,
} from '../../services/media/codecSupportService';
import {
  probeVideoMetadata,
  reencodeVideoSegment,
  type VideoMetadata,
  type VideoReencodeResult,
} from '../../services/media/videoEngineService';
import type { FileValidationRule, ValidatedFileItem } from '../../types/engine';
import type { ToolWorkspaceProps } from '../../types/tool';

const VIDEO_RULE: FileValidationRule = {
  allowedExtensions: ['.mp4', '.webm', '.mov', '.m4v', '.ogv'],
  allowedMimeTypes: ['video/*'],
  maxFileSizeBytes: MEDIA_LIMITS.MAX_VIDEO_FILE_BYTES,
  maxFiles: 1,
  verifySignature: false,
};

export default function VideoTrimmerTool({ tool }: ToolWorkspaceProps) {
  const capabilities = useMemo(() => detectMediaCapabilities(), []);
  const videoFormats = capabilities.videoExportFormats;
  const canEncodeVideo =
    capabilities.hasMediaRecorder && capabilities.hasCanvasCaptureStream && videoFormats.length > 0;

  const [files, setFiles] = useState<ValidatedFileItem[]>([]);
  const [validationErrors, setValidationErrors] = useState<string[]>([]);
  const [metadata, setMetadata] = useState<VideoMetadata | null>(null);
  const [sourceUrl, setSourceUrl] = useState<string | null>(null);

  const [startSec, setStartSec] = useState(0);
  const [endSec, setEndSec] = useState(0);
  const [selectedFormatId, setSelectedFormatId] = useState<string>(videoFormats[0]?.id ?? '');
  const [preserveAudio, setPreserveAudio] = useState(true);

  const [isPreviewing, setIsPreviewing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState({ percent: 0, message: '' });
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<(VideoReencodeResult & { previewUrl: string }) | null>(null);

  const videoElRef = useRef<HTMLVideoElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const urlManagerRef = useRef<ObjectUrlManager | null>(null);
  const { showToast } = useToast();

  if (urlManagerRef.current === null) {
    urlManagerRef.current = new ObjectUrlManager();
  }

  useEffect(() => {
    const manager = urlManagerRef.current;
    return () => {
      abortRef.current?.abort();
      manager?.revokeAll();
    };
  }, []);

  const selectedFormat = useMemo(
    () => videoFormats.find((f) => f.id === selectedFormatId) ?? videoFormats[0],
    [videoFormats, selectedFormatId],
  );

  const rangeValidation = useMemo(
    () =>
      metadata
        ? validateTrimRange(startSec, endSec, metadata.duration, {
            minSegmentSec: 0.2,
            maxSegmentSec: MEDIA_LIMITS.MAX_VIDEO_TRIM_SECONDS,
          })
        : { valid: false, segmentDuration: 0 },
    [metadata, startSec, endSec],
  );

  const stopPreview = () => {
    videoElRef.current?.pause();
    setIsPreviewing(false);
  };

  const resetAll = () => {
    stopPreview();
    abortRef.current?.abort();
    urlManagerRef.current?.revokeAll();
    setFiles([]);
    setValidationErrors([]);
    setMetadata(null);
    setSourceUrl(null);
    setStartSec(0);
    setEndSec(0);
    setError(null);
    setResult(null);
  };

  const handleFilesSelected = async (incoming: File[] | FileList) => {
    resetAll();
    const checked = await validateFiles(Array.from(incoming), [], VIDEO_RULE);
    if (checked.errors.length > 0) {
      setValidationErrors(checked.errors.map((e) => e.message));
      return;
    }
    const item = checked.accepted[0];
    if (!item) return;

    setFiles([item]);
    setError(null);
    try {
      const probed = await probeVideoMetadata(item.file);
      const url = urlManagerRef.current!.create(item.file);
      setMetadata(probed);
      setSourceUrl(url);
      setStartSec(0);
      setEndSec(Number(Math.min(probed.duration, MEDIA_LIMITS.MAX_VIDEO_TRIM_SECONDS).toFixed(2)));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to read video metadata.');
    }
  };

  const handleTogglePreview = () => {
    const el = videoElRef.current;
    if (!el || !rangeValidation.valid) return;
    if (isPreviewing) {
      stopPreview();
      return;
    }
    el.currentTime = startSec;
    setIsPreviewing(true);
    void el.play().catch(() => setIsPreviewing(false));
  };

  const handleTimeUpdate = () => {
    const el = videoElRef.current;
    if (!el) return;
    if (isPreviewing && el.currentTime >= endSec) {
      el.pause();
      setIsPreviewing(false);
    }
  };

  const handleExport = async () => {
    if (!files[0] || !metadata || !selectedFormat || !rangeValidation.valid) return;
    stopPreview();
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    if (result?.previewUrl) {
      urlManagerRef.current?.revoke(result.previewUrl);
      setResult(null);
    }

    setBusy(true);
    setError(null);
    setProgress({ percent: 5, message: 'Starting local video re-encoding...' });

    try {
      const trimmed = await reencodeVideoSegment(files[0].file, metadata, {
        startSec,
        endSec,
        videoBitsPerSecond: 4_000_000,
        audioBitsPerSecond: 128_000,
        preserveAudio,
        format: selectedFormat,
        suffix: 'trimmed',
        signal: controller.signal,
        onProgress: (percent, message) => setProgress({ percent, message }),
      });
      const previewUrl = urlManagerRef.current!.create(trimmed.blob);
      setResult({ ...trimmed, previewUrl });
      showToast({
        title: 'Video trimmed locally',
        description: `Exported ${formatMediaTime(trimmed.durationSeconds)} clip (${formatFileSize(trimmed.sizeBytes)}).`,
        variant: 'success',
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Video trimming failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <ToolWorkspace
      tool={tool}
      workspaceOverride={
        <div className="space-y-5">
          <MediaCapabilityBanner
            title="Detected Browser Video Re-Encoding Support"
            items={[
              {
                label: 'Canvas Stream Capture',
                supported: capabilities.hasCanvasCaptureStream,
              },
              {
                label: 'MediaRecorder Video Export',
                supported: canEncodeVideo,
                detail: canEncodeVideo
                  ? videoFormats.slice(0, 2).map((f) => f.label).join(', ')
                  : 'Unsupported in this browser',
              },
              {
                label: 'Audio Track Preservation',
                supported: capabilities.hasAudioContext,
                detail: capabilities.hasAudioContext ? 'Via Web Audio capture' : 'Video only',
              },
            ]}
            warning="Browser-local video trimming re-encodes the selected segment in real time using your browser’s Canvas + MediaRecorder pipeline (it is not lossless stream-copy trimming). Maximum clip length per export is 3 minutes to keep browser memory responsive."
          />

          <FileUploader
            files={files}
            onFilesSelected={handleFilesSelected}
            onRemoveFile={resetAll}
            onClearAll={resetAll}
            validationRules={VIDEO_RULE}
            validationErrors={validationErrors.map((msg) => ({
              code: 'UNSUPPORTED_MIME',
              message: msg,
            }))}
            multiple={false}
            title="Drop a browser-playable video file (MP4, WebM, MOV — up to 200 MB)"
            description="Videos stay 100% on your device and are never uploaded."
          />

          {error && <DevErrorBanner title="Video Trimmer Error" message={error} />}

          {metadata && sourceUrl && (
            <>
              <MediaMetadataPanel
                items={[
                  { label: 'Resolution', value: `${metadata.width} × ${metadata.height}` },
                  { label: 'Duration', value: formatMediaTime(metadata.duration) },
                  { label: 'File Size', value: formatFileSize(metadata.sizeBytes) },
                  { label: 'Type', value: metadata.mimeType },
                ]}
              />

              <div className="overflow-hidden rounded-xl border border-slate-200 bg-black dark:border-slate-800">
                <video
                  ref={videoElRef}
                  src={sourceUrl}
                  controls
                  playsInline
                  onTimeUpdate={handleTimeUpdate}
                  onPause={() => setIsPreviewing(false)}
                  onEnded={() => setIsPreviewing(false)}
                  className="mx-auto max-h-[380px] w-full"
                />
              </div>

              <MediaTimelineControls
                duration={metadata.duration}
                startSec={startSec}
                endSec={endSec}
                onStartChange={setStartSec}
                onEndChange={setEndSec}
                validation={rangeValidation}
                isPreviewing={isPreviewing}
                onTogglePreview={handleTogglePreview}
                maxSegmentHint={`Max ${MEDIA_LIMITS.MAX_VIDEO_TRIM_SECONDS}s per export`}
                extraControls={
                  <div className="flex flex-wrap items-end justify-between gap-4 border-t border-slate-100 pt-4 dark:border-slate-800">
                    <div className="flex flex-wrap items-end gap-4">
                      <div>
                        <label
                          htmlFor="trim-video-format"
                          className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                        >
                          Output Container / Codec
                        </label>
                        <select
                          id="trim-video-format"
                          value={selectedFormat?.id ?? ''}
                          onChange={(e) => setSelectedFormatId(e.target.value)}
                          disabled={busy || !canEncodeVideo}
                          className="mt-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                        >
                          {videoFormats.length > 0 ? (
                            videoFormats.map((fmt) => (
                              <option key={fmt.id} value={fmt.id}>
                                {fmt.label}
                              </option>
                            ))
                          ) : (
                            <option value="">No supported MediaRecorder video codec</option>
                          )}
                        </select>
                      </div>

                      <label className="inline-flex min-h-[38px] cursor-pointer items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300">
                        <input
                          type="checkbox"
                          checked={preserveAudio}
                          onChange={(e) => setPreserveAudio(e.target.checked)}
                          disabled={busy}
                          className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                        />
                        Preserve audio track (when supported)
                      </label>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={!canEncodeVideo || !rangeValidation.valid || busy}
                        onClick={() => void handleExport()}
                        className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-indigo-700 px-5 text-xs font-semibold text-white hover:bg-indigo-800 disabled:opacity-50 dark:bg-indigo-600 dark:hover:bg-indigo-500"
                      >
                        <Film className="h-4 w-4" aria-hidden="true" />
                        {busy ? 'Re-encoding Clip...' : 'Export Trimmed Video'}
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={resetAll}
                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-200 px-3.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
                      >
                        <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                        Reset
                      </button>
                    </div>
                  </div>
                }
              />
            </>
          )}

          {busy && (
            <MediaProgressBar
              percent={progress.percent}
              message={progress.message}
              onCancel={() => abortRef.current?.abort()}
            />
          )}

          {result && (
            <div className="space-y-3">
              <DevSuccessBanner
                title="Trimmed video ready"
                detail={`${result.fileName} · ${result.width}×${result.height} · ${formatMediaTime(result.durationSeconds)} · ${formatFileSize(result.sizeBytes)} · ${result.audioIncluded ? 'Audio preserved' : 'Video only'}`}
              />
              {result.note && (
                <p className="rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-300">
                  {result.note}
                </p>
              )}
              <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900/70">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span className="text-sm font-semibold text-slate-900 dark:text-white">
                    {result.fileName}
                  </span>
                  <button
                    type="button"
                    onClick={() => downloadBlob(result.blob, result.fileName)}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-indigo-700 px-4 text-xs font-semibold text-white hover:bg-indigo-800 dark:bg-indigo-600 dark:hover:bg-indigo-500"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    Download Trimmed Video
                  </button>
                </div>
                <video
                  src={result.previewUrl}
                  controls
                  playsInline
                  className="mt-3 max-h-[320px] w-full rounded-lg bg-black"
                />
              </div>
            </div>
          )}
        </div>
      }
    />
  );
}
