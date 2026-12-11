import { Download, Music, Package, RefreshCw } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { DevErrorBanner, DevSuccessBanner } from '../../components/developer/DevCodePanel';
import { FileUploader } from '../../components/engine/FileUploader';
import { ToolWorkspace } from '../../components/engine/ToolWorkspace';
import { MediaCapabilityBanner, MediaProgressBar } from '../../components/media/MediaShared';
import { useToast } from '../../hooks/useToast';
import {
  createZipFromOutputs,
  downloadBlob,
  formatFileSize,
  ObjectUrlManager,
} from '../../services/fileService';
import { validateFiles } from '../../services/fileValidationService';
import {
  convertAudioFile,
  type AudioConversionResult,
} from '../../services/media/audioEngineService';
import {
  detectMediaCapabilities,
  formatMediaTime,
  MEDIA_LIMITS,
} from '../../services/media/codecSupportService';
import type { FileValidationRule, ValidatedFileItem } from '../../types/engine';
import type { ToolWorkspaceProps } from '../../types/tool';

const AUDIO_VALIDATION: FileValidationRule = {
  allowedExtensions: ['.mp3', '.wav', '.ogg', '.m4a', '.webm', '.flac', '.aac'],
  allowedMimeTypes: ['audio/*', 'video/webm'],
  maxFileSizeBytes: MEDIA_LIMITS.MAX_AUDIO_FILE_BYTES,
  maxTotalSizeBytes: 200 * 1024 * 1024,
  maxFiles: 10,
  verifySignature: false, // Allow browser decodeAudioData to determine real codec support across FLAC/AAC/M4A/OGG/MP3/WAV
};

interface ConvertedAudioItem extends AudioConversionResult {
  id: string;
  sourceName: string;
  sourceSize: number;
  previewUrl: string;
}

export default function AudioConverterTool({ tool }: ToolWorkspaceProps) {
  const capabilities = useMemo(() => detectMediaCapabilities(), []);
  const formats = capabilities.audioExportFormats;

  const [files, setFiles] = useState<ValidatedFileItem[]>([]);
  const [validationErrors, setValidationErrors] = useState<string[]>([]);
  const [validationWarnings, setValidationWarnings] = useState<string[]>([]);

  const [selectedFormatId, setSelectedFormatId] = useState<string>(formats[0]?.id ?? 'wav-pcm16');
  const [sampleRate, setSampleRate] = useState<number>(0); // 0 = keep original
  const [channels, setChannels] = useState<'original' | 'mono' | 'stereo'>('original');
  const [bitrateKbps, setBitrateKbps] = useState<number>(128);

  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState({ percent: 0, message: '' });
  const [error, setError] = useState<string | null>(null);
  const [outputs, setOutputs] = useState<ConvertedAudioItem[]>([]);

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

  const clearOutputs = () => {
    urlManagerRef.current?.revokeAll();
    setOutputs([]);
  };

  const handleFilesSelected = async (incoming: File[] | FileList) => {
    setError(null);
    const result = await validateFiles(Array.from(incoming), files, AUDIO_VALIDATION);
    setValidationErrors(result.errors.map((e) => e.message));
    setValidationWarnings(result.warnings);
    if (result.accepted.length > 0) {
      setFiles((prev) => [...prev, ...result.accepted]);
      clearOutputs();
    }
  };

  const handleRemoveFile = (id: string) => {
    setFiles((prev) => prev.filter((item) => item.id !== id));
    clearOutputs();
  };

  const handleClearAll = () => {
    abortRef.current?.abort();
    setFiles([]);
    setValidationErrors([]);
    setValidationWarnings([]);
    setError(null);
    clearOutputs();
  };

  const handleConvert = async () => {
    if (files.length === 0 || !selectedFormat) return;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setBusy(true);
    setError(null);
    clearOutputs();
    setProgress({ percent: 2, message: 'Preparing audio conversion...' });

    const results: ConvertedAudioItem[] = [];
    const failedFiles: string[] = [];

    try {
      for (let i = 0; i < files.length; i += 1) {
        if (controller.signal.aborted) {
          throw new Error('Audio conversion was cancelled.');
        }
        const item = files[i];
        try {
          const converted = await convertAudioFile(item.file, {
            format: selectedFormat,
            sampleRate,
            channels,
            audioBitsPerSecond: bitrateKbps * 1000,
            signal: controller.signal,
            onProgress: (pct, msg) => {
              const overall = Math.round(((i + pct / 100) / files.length) * 100);
              setProgress({
                percent: overall,
                message: `[${i + 1}/${files.length}] ${item.name}: ${msg}`,
              });
            },
          });
          const previewUrl = urlManagerRef.current!.create(converted.blob);
          results.push({
            ...converted,
            id: `${item.id}-${Date.now()}`,
            sourceName: item.name,
            sourceSize: item.size,
            previewUrl,
          });
        } catch (fileErr) {
          if (controller.signal.aborted) {
            throw fileErr;
          }
          failedFiles.push(
            fileErr instanceof Error ? fileErr.message : `Failed to convert "${item.name}".`,
          );
        }
      }

      setOutputs(results);
      if (failedFiles.length > 0) {
        setError(failedFiles.join(' '));
      } else if (results.length > 0) {
        showToast({
          title: 'Audio converted locally',
          description: `Converted ${results.length} file${results.length === 1 ? '' : 's'} to ${selectedFormat.label}.`,
          variant: 'success',
        });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Audio conversion failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleDownloadZip = async () => {
    if (outputs.length === 0) return;
    const { blob, fileName } = await createZipFromOutputs(
      outputs.map((out) => ({
        id: out.id,
        label: out.fileName,
        fileName: out.fileName,
        mimeType: out.mimeType,
        kind: 'file',
        blob: out.blob,
        sizeBytes: out.sizeBytes,
      })),
      'toolora-converted-audio.zip',
    );
    downloadBlob(blob, fileName);
  };

  return (
    <ToolWorkspace
      tool={tool}
      workspaceOverride={
        <div className="space-y-5">
          <MediaCapabilityBanner
            title="Detected Browser Audio Capabilities"
            items={[
              {
                label: 'Web Audio Decode',
                supported: capabilities.hasAudioContext,
                detail: capabilities.hasAudioContext ? 'MP3/WAV/OGG/AAC/FLAC' : 'Unavailable',
              },
              {
                label: 'PCM WAV Export',
                supported: true,
                detail: 'Instant offline 16/32-bit',
              },
              {
                label: 'Browser Compressed Export',
                supported: formats.some((f) => f.engine === 'media-recorder'),
                detail:
                  formats
                    .filter((f) => f.engine === 'media-recorder')
                    .map((f) => f.label)
                    .join(', ') || 'WAV only in this browser',
              },
            ]}
            warning="Toolora performs real audio decoding and re-encoding locally—never fake file renaming. WAV exports run instantaneously offline. Compressed browser formats (WebM/OGG/M4A via MediaRecorder) encode at real-time playback speed. MP3 encoding is intentionally omitted because browsers do not provide a native MP3 encoder."
          />

          <FileUploader
            files={files}
            onFilesSelected={handleFilesSelected}
            onRemoveFile={handleRemoveFile}
            onClearAll={handleClearAll}
            validationRules={AUDIO_VALIDATION}
            validationErrors={validationErrors.map((msg) => ({
              code: 'UNSUPPORTED_MIME',
              message: msg,
            }))}
            validationWarnings={validationWarnings}
            multiple
            title="Drop audio files here (up to 10 files, 100 MB each)"
            description="Supports browser-decodable MP3, WAV, OGG, M4A/AAC, FLAC, and WebM audio. Processed 100% locally."
          />

          {/* Conversion Controls */}
          <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900/70">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label
                  htmlFor="audio-format"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Output Format
                </label>
                <select
                  id="audio-format"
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

              <div>
                <label
                  htmlFor="audio-sample-rate"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Sample Rate
                </label>
                <select
                  id="audio-sample-rate"
                  value={sampleRate}
                  onChange={(e) => setSampleRate(Number(e.target.value))}
                  disabled={busy}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                >
                  <option value={0}>Keep Original</option>
                  <option value={48000}>48,000 Hz (Video / Studio)</option>
                  <option value={44100}>44,100 Hz (CD Quality)</option>
                  <option value={22050}>22,050 Hz (Voice / Compact)</option>
                  <option value={16000}>16,000 Hz (Speech)</option>
                  <option value={8000}>8,000 Hz (Telephony)</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="audio-channels"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Channels
                </label>
                <select
                  id="audio-channels"
                  value={channels}
                  onChange={(e) => setChannels(e.target.value as 'original' | 'mono' | 'stereo')}
                  disabled={busy}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                >
                  <option value="original">Keep Original</option>
                  <option value="mono">Mono (1 ch)</option>
                  <option value="stereo">Stereo (2 ch)</option>
                </select>
              </div>

              {selectedFormat?.supportsBitrate ? (
                <div>
                  <label
                    htmlFor="audio-bitrate"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                  >
                    Target Bitrate
                  </label>
                  <select
                    id="audio-bitrate"
                    value={bitrateKbps}
                    onChange={(e) => setBitrateKbps(Number(e.target.value))}
                    disabled={busy}
                    className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  >
                    <option value={64}>64 kbps (Voice)</option>
                    <option value={128}>128 kbps (Standard)</option>
                    <option value={192}>192 kbps (High)</option>
                    <option value={256}>256 kbps (Very High)</option>
                  </select>
                </div>
              ) : (
                <div className="flex items-end">
                  <p className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600 dark:bg-slate-950 dark:text-slate-400">
                    Uncompressed PCM WAV preserves exact decoded audio without lossy bitrate compression.
                  </p>
                </div>
              )}
            </div>

            {selectedFormat && (
              <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
                {selectedFormat.description}
              </p>
            )}

            <div className="mt-4 flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={files.length === 0 || busy || !capabilities.hasAudioContext}
                onClick={() => void handleConvert()}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-indigo-700 px-5 text-xs font-semibold text-white transition-colors hover:bg-indigo-800 disabled:opacity-50 dark:bg-indigo-600 dark:hover:bg-indigo-500"
              >
                <Music className="h-4 w-4" aria-hidden="true" />
                {busy
                  ? 'Converting Audio...'
                  : `Convert ${files.length > 1 ? `${files.length} Files` : 'Audio'}`}
              </button>

              {outputs.length > 1 && (
                <button
                  type="button"
                  onClick={() => void handleDownloadZip()}
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                >
                  <Package className="h-4 w-4" aria-hidden="true" />
                  Download All as ZIP ({outputs.length})
                </button>
              )}

              {(files.length > 0 || outputs.length > 0) && !busy && (
                <button
                  type="button"
                  onClick={handleClearAll}
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg border border-slate-200 px-3.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  Reset
                </button>
              )}
            </div>
          </div>

          {busy && (
            <MediaProgressBar
              percent={progress.percent}
              message={progress.message}
              onCancel={() => abortRef.current?.abort()}
            />
          )}

          {error && <DevErrorBanner title="Audio Conversion Error" message={error} />}

          {outputs.length > 0 && (
            <div className="space-y-3">
              <DevSuccessBanner
                title="Converted audio ready"
                detail={`${outputs.length} converted file${outputs.length === 1 ? '' : 's'} verified and ready for download.`}
              />
              {outputs.map((out) => (
                <div
                  key={out.id}
                  className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900/70"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-slate-900 dark:text-white">
                        {out.fileName}
                      </p>
                      <p className="mt-0.5 font-mono text-xs text-slate-500 dark:text-slate-400">
                        Duration: {formatMediaTime(out.durationSeconds)} · {out.sampleRate.toLocaleString()} Hz ·{' '}
                        {out.numberOfChannels === 1 ? 'Mono' : 'Stereo'} · {formatFileSize(out.sourceSize)} →{' '}
                        {formatFileSize(out.sizeBytes)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => downloadBlob(out.blob, out.fileName)}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-indigo-700 px-3.5 text-xs font-semibold text-white hover:bg-indigo-800 dark:bg-indigo-600 dark:hover:bg-indigo-500"
                    >
                      <Download className="h-3.5 w-3.5" aria-hidden="true" />
                      Download
                    </button>
                  </div>
                  <audio controls src={out.previewUrl} className="mt-3 w-full" />
                </div>
              ))}
            </div>
          )}
        </div>
      }
    />
  );
}
