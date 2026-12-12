import { Download, RefreshCw, Scissors } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { DevErrorBanner, DevSuccessBanner } from '../../components/developer/DevCodePanel';
import { FileUploader } from '../../components/engine/FileUploader';
import { ToolWorkspace } from '../../components/engine/ToolWorkspace';
import {
  AudioWaveformView,
  MediaCapabilityBanner,
  MediaMetadataPanel,
  MediaProgressBar,
  MediaTimelineControls,
} from '../../components/media/MediaShared';
import { useToast } from '../../hooks/useToast';
import { downloadBlob, formatFileSize, ObjectUrlManager } from '../../services/fileService';
import { validateFiles } from '../../services/fileValidationService';
import {
  computeWaveformPeaks,
  decodeAudioFile,
  trimDecodedAudio,
  type AudioConversionResult,
  type DecodedAudioData,
} from '../../services/media/audioEngineService';
import {
  detectMediaCapabilities,
  formatMediaTime,
  MEDIA_LIMITS,
  validateTrimRange,
} from '../../services/media/codecSupportService';
import type { FileValidationRule, ValidatedFileItem } from '../../types/engine';
import type { ToolWorkspaceProps } from '../../types/tool';

const SINGLE_AUDIO_RULE: FileValidationRule = {
  allowedExtensions: ['.mp3', '.wav', '.ogg', '.m4a', '.webm', '.flac', '.aac'],
  allowedMimeTypes: ['audio/*', 'video/webm'],
  maxFileSizeBytes: MEDIA_LIMITS.MAX_AUDIO_FILE_BYTES,
  maxFiles: 1,
  verifySignature: false,
};

export default function AudioTrimmerTool({ tool }: ToolWorkspaceProps) {
  const capabilities = useMemo(() => detectMediaCapabilities(), []);
  const formats = capabilities.audioExportFormats;

  const [files, setFiles] = useState<ValidatedFileItem[]>([]);
  const [validationErrors, setValidationErrors] = useState<string[]>([]);
  const [decoding, setDecoding] = useState(false);
  const [decoded, setDecoded] = useState<DecodedAudioData | null>(null);
  const [peaks, setPeaks] = useState<number[]>([]);
  const [sourceUrl, setSourceUrl] = useState<string | null>(null);

  const [startSec, setStartSec] = useState(0);
  const [endSec, setEndSec] = useState(0);
  const [selectedFormatId, setSelectedFormatId] = useState<string>(formats[0]?.id ?? 'wav-pcm16');
  const [gainPercent, setGainPercent] = useState(100);
  const [fadeInSec, setFadeInSec] = useState(0);
  const [fadeOutSec, setFadeOutSec] = useState(0);

  const [isPreviewing, setIsPreviewing] = useState(false);
  const [playheadSec, setPlayheadSec] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState({ percent: 0, message: '' });
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<(AudioConversionResult & { previewUrl: string }) | null>(
    null,
  );

  const audioElRef = useRef<HTMLAudioElement | null>(null);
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
    () => formats.find((f) => f.id === selectedFormatId) ?? formats[0],
    [formats, selectedFormatId],
  );

  const rangeValidation = useMemo(
    () =>
      decoded
        ? validateTrimRange(startSec, endSec, decoded.duration, { minSegmentSec: 0.1 })
        : { valid: false, segmentDuration: 0 },
    [decoded, startSec, endSec],
  );

  const stopPreview = () => {
    const el = audioElRef.current;
    if (el) {
      el.pause();
    }
    setIsPreviewing(false);
  };

  const resetAll = () => {
    stopPreview();
    abortRef.current?.abort();
    urlManagerRef.current?.revokeAll();
    setFiles([]);
    setValidationErrors([]);
    setDecoded(null);
    setPeaks([]);
    setSourceUrl(null);
    setStartSec(0);
    setEndSec(0);
    setPlayheadSec(null);
    setError(null);
    setResult(null);
  };

  const handleFilesSelected = async (incoming: File[] | FileList) => {
    resetAll();
    const checked = await validateFiles(Array.from(incoming), [], SINGLE_AUDIO_RULE);
    if (checked.errors.length > 0) {
      setValidationErrors(checked.errors.map((e) => e.message));
      return;
    }
    const item = checked.accepted[0];
    if (!item) return;

    setFiles([item]);
    setDecoding(true);
    setError(null);

    try {
      const audioData = await decodeAudioFile(item.file);
      const nextUrl = urlManagerRef.current!.create(item.file);
      setDecoded(audioData);
      setPeaks(computeWaveformPeaks(audioData.channelData, 140));
      setSourceUrl(nextUrl);
      setStartSec(0);
      setEndSec(Number(audioData.duration.toFixed(2)));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to decode selected audio file.');
    } finally {
      setDecoding(false);
    }
  };

  const handleTogglePreview = () => {
    const el = audioElRef.current;
    if (!el || !rangeValidation.valid) return;
    if (isPreviewing) {
      stopPreview();
      return;
    }
    el.currentTime = startSec;
    setPlayheadSec(startSec);
    setIsPreviewing(true);
    void el.play().catch(() => {
      setIsPreviewing(false);
    });
  };

  const handleTimeUpdate = () => {
    const el = audioElRef.current;
    if (!el) return;
    setPlayheadSec(el.currentTime);
    if (isPreviewing && el.currentTime >= endSec) {
      el.pause();
      setIsPreviewing(false);
    }
  };

  const handleExport = async () => {
    if (!decoded || !files[0] || !rangeValidation.valid || !selectedFormat) return;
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
    setProgress({ percent: 10, message: 'Trimming audio segment...' });

    try {
      const trimmed = await trimDecodedAudio(decoded, files[0].name, {
        startSec,
        endSec,
        format: selectedFormat,
        gainPercent,
        fadeInSec,
        fadeOutSec,
        signal: controller.signal,
        onProgress: (percent, message) => setProgress({ percent, message }),
      });
      const previewUrl = urlManagerRef.current!.create(trimmed.blob);
      setResult({ ...trimmed, previewUrl });
      showToast({
        title: 'Audio trimmed locally',
        description: `Exported ${formatMediaTime(trimmed.durationSeconds)} segment as ${trimmed.fileName}.`,
        variant: 'success',
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to trim audio.');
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
            title="Local Audio Trimming Engine"
            items={[
              {
                label: 'Web Audio Waveform & Slicing',
                supported: capabilities.hasAudioContext,
                detail: capabilities.hasAudioContext ? 'Sample-accurate PCM' : 'Unavailable',
              },
              {
                label: 'Lossless WAV Export',
                supported: true,
                detail: 'Preserves full decoded PCM quality',
              },
            ]}
          />

          <FileUploader
            files={files}
            onFilesSelected={handleFilesSelected}
            onRemoveFile={resetAll}
            onClearAll={resetAll}
            validationRules={SINGLE_AUDIO_RULE}
            validationErrors={validationErrors.map((msg) => ({
              code: 'UNSUPPORTED_MIME',
              message: msg,
            }))}
            multiple={false}
            title="Drop an audio file to trim (up to 100 MB)"
            description="Supports browser-decodable MP3, WAV, OGG, M4A/AAC, FLAC, and WebM audio."
          />

          {decoding && <MediaProgressBar percent={45} message="Decoding audio waveform locally..." />}
          {error && <DevErrorBanner title="Audio Trimmer Error" message={error} />}

          {decoded && files[0] && (
            <>
              <MediaMetadataPanel
                items={[
                  { label: 'Duration', value: formatMediaTime(decoded.duration) },
                  { label: 'Sample Rate', value: `${decoded.sampleRate.toLocaleString()} Hz` },
                  {
                    label: 'Channels',
                    value: decoded.numberOfChannels === 1 ? 'Mono (1)' : `Stereo (${decoded.numberOfChannels})`,
                  },
                  { label: 'Source Size', value: formatFileSize(files[0].size) },
                ]}
              />

              <AudioWaveformView
                peaks={peaks}
                duration={decoded.duration}
                startSec={startSec}
                endSec={endSec}
                playheadSec={playheadSec}
              />

              {sourceUrl && (
                <audio
                  ref={audioElRef}
                  controls
                  src={sourceUrl}
                  onTimeUpdate={handleTimeUpdate}
                  onEnded={() => setIsPreviewing(false)}
                  onPause={() => setIsPreviewing(false)}
                  className="w-full"
                />
              )}

              <MediaTimelineControls
                duration={decoded.duration}
                startSec={startSec}
                endSec={endSec}
                onStartChange={setStartSec}
                onEndChange={setEndSec}
                validation={rangeValidation}
                isPreviewing={isPreviewing}
                onTogglePreview={handleTogglePreview}
                extraControls={
                  <div className="space-y-4 border-t border-slate-100 pt-4 dark:border-slate-800">
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                      <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                        Volume Gain ({gainPercent}%)
                        <input
                          aria-label="Trim volume gain"
                          type="range"
                          min={0}
                          max={200}
                          step={5}
                          value={gainPercent}
                          onChange={(e) => setGainPercent(Number(e.target.value))}
                          disabled={busy}
                          className="mt-1.5 w-full accent-indigo-600"
                        />
                      </label>
                      <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                        Fade-In (sec)
                        <input
                          aria-label="Trim fade-in seconds"
                          type="number"
                          min={0}
                          max={15}
                          step={0.25}
                          value={fadeInSec}
                          onChange={(e) => setFadeInSec(Math.max(0, Number(e.target.value) || 0))}
                          disabled={busy}
                          className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                        />
                      </label>
                      <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                        Fade-Out (sec)
                        <input
                          aria-label="Trim fade-out seconds"
                          type="number"
                          min={0}
                          max={15}
                          step={0.25}
                          value={fadeOutSec}
                          onChange={(e) => setFadeOutSec(Math.max(0, Number(e.target.value) || 0))}
                          disabled={busy}
                          className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                        />
                      </label>
                    </div>

                    <div className="flex flex-wrap items-end justify-between gap-4">
                      <div className="min-w-[220px] flex-1">
                        <label
                          htmlFor="trim-audio-format"
                          className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                        >
                          Output Format
                        </label>
                        <select
                          id="trim-audio-format"
                          value={selectedFormat?.id ?? 'wav-pcm16'}
                          onChange={(e) => setSelectedFormatId(e.target.value)}
                          disabled={busy}
                          className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                        >
                          {formats.map((fmt) => (
                            <option key={fmt.id} value={fmt.id}>
                              {fmt.label}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          disabled={!rangeValidation.valid || busy}
                          onClick={() => void handleExport()}
                          className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-indigo-700 px-5 text-xs font-semibold text-white hover:bg-indigo-800 disabled:opacity-50 dark:bg-indigo-600 dark:hover:bg-indigo-500"
                        >
                          <Scissors className="h-4 w-4" aria-hidden="true" />
                          {busy ? 'Exporting Clip...' : 'Export Trimmed Audio'}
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
                title="Trimmed audio exported"
                detail={`${result.fileName} · ${formatMediaTime(result.durationSeconds)} · ${formatFileSize(result.sizeBytes)}`}
              />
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
                    Download Trimmed Audio
                  </button>
                </div>
                <audio controls src={result.previewUrl} className="mt-3 w-full" />
              </div>
            </div>
          )}
        </div>
      }
    />
  );
}
