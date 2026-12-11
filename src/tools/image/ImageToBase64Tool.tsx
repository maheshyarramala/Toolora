import { Check, Code2, Copy, Download, Info } from 'lucide-react';
import { useEffect, useState } from 'react';
import { FileUploader, ToolWorkspace } from '../../components/engine';
import { useProcessingLifecycle } from '../../hooks/useProcessingLifecycle';
import { useSingleImageSource } from '../../hooks/useSingleImageSource';
import { useToast } from '../../hooks/useToast';
import {
  downloadBlob,
  formatFileSize,
  generateOutputFilename,
} from '../../services/fileService';
import {
  encodeImageFileToBase64,
  type ImageBase64EncodedResult,
} from '../../services/image/imageBase64';
import { SINGLE_IMAGE_VALIDATION } from '../../services/image/imageValidation';
import type { ToolDefinition } from '../../types/tool';

type OutputTab = 'data-uri' | 'raw' | 'html' | 'css';

interface EncodedState {
  fileId: string;
  encoded: ImageBase64EncodedResult | null;
  error: string | null;
}

const MAX_INLINE_PREVIEW_CHARS = 180_000;

export default function ImageToBase64Tool({ tool }: { tool: ToolDefinition }) {
  const [activeTab, setActiveTab] = useState<OutputTab>('data-uri');
  const [encodedState, setEncodedState] = useState<EncodedState | null>(null);
  const [copied, setCopied] = useState<boolean>(false);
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

    const encode = async () => {
      try {
        const result = await encodeImageFileToBase64(activeFile.file);
        if (!cancelled) {
          setEncodedState({ fileId: currentId, encoded: result, error: null });
        }
      } catch (err) {
        if (!cancelled) {
          setEncodedState({
            fileId: currentId,
            encoded: null,
            error:
              err instanceof Error ? err.message : 'Unable to encode this image to Base64.',
          });
        }
      }
    };

    void encode();
    return () => {
      cancelled = true;
    };
  }, [activeFile]);

  const encoded =
    activeFile && encodedState && encodedState.fileId === activeFile.id
      ? encodedState.encoded
      : null;

  const encodeError =
    activeFile && encodedState && encodedState.fileId === activeFile.id
      ? encodedState.error
      : null;

  const isEncoding =
    Boolean(activeFile) && (!encodedState || encodedState.fileId !== activeFile.id);

  const activeOutputText = encoded
    ? activeTab === 'data-uri'
      ? encoded.dataUri
      : activeTab === 'raw'
        ? encoded.rawBase64
        : activeTab === 'html'
          ? encoded.htmlImgTag
          : encoded.cssBackground
    : '';

  const isTruncatedForPreview = activeOutputText.length > MAX_INLINE_PREVIEW_CHARS;
  const previewText = isTruncatedForPreview
    ? `${activeOutputText.slice(0, MAX_INLINE_PREVIEW_CHARS)}\n\n... [Preview truncated at ${MAX_INLINE_PREVIEW_CHARS.toLocaleString()} characters for browser responsiveness. Copy or Download exports the complete ${activeOutputText.length.toLocaleString()}-character output.]`
    : activeOutputText;

  const handleCopy = async () => {
    if (!activeOutputText) return;
    try {
      await navigator.clipboard.writeText(activeOutputText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
      showToast({
        title: 'Base64 copied',
        description: `Copied complete ${activeOutputText.length.toLocaleString()}-character string.`,
        variant: 'success',
      });
    } catch {
      showToast({
        title: 'Unable to copy automatically',
        description: 'Use Download .txt for very large Base64 payloads.',
        variant: 'error',
      });
    }
  };

  const handleDownloadTxt = () => {
    if (!activeOutputText || !activeFile) return;
    const blob = new Blob([activeOutputText], { type: 'text/plain;charset=utf-8' });
    downloadBlob(blob, generateOutputFilename(activeFile.name, `base64-${activeTab}`, '.txt'));
    showToast({
      title: 'Downloaded Base64 text file',
      description: `Saved full ${activeTab} output locally.`,
      variant: 'success',
    });
  };

  const handleReset = () => {
    lifecycle.resetWorkspace();
    setEncodedState(null);
  };

  const inputPanel = (
    <div className="space-y-5">
      <FileUploader
        files={lifecycle.files}
        onFilesSelected={(incoming) => {
          setEncodedState(null);
          void lifecycle.addFiles(incoming);
        }}
        onRemoveFile={() => handleReset()}
        onClearAll={handleReset}
        validationRules={SINGLE_IMAGE_VALIDATION}
        validationErrors={lifecycle.validationErrors}
        validationWarnings={lifecycle.validationWarnings}
        multiple={false}
        isValidating={lifecycle.status === 'validating'}
        title="Upload an image to encode as Base64"
        description="Supports PNG, JPEG, WebP, AVIF, GIF, BMP, and sanitized SVG."
      />

      {encodeError && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200"
        >
          {encodeError}
        </div>
      )}

      {isEncoding && (
        <div className="rounded-xl border border-slate-200 bg-white p-5 text-sm text-slate-600 dark:border-slate-800 dark:bg-slate-900/70 dark:text-slate-300">
          Encoding image bytes locally...
        </div>
      )}

      {encoded && activeFile && (
        <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900/70">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="flex items-center gap-2 font-display text-sm font-bold text-slate-950 dark:text-white">
              <Code2 className="h-4 w-4 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
              Encoded Output
            </h2>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void handleCopy()}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-indigo-700 px-3.5 text-xs font-semibold text-white transition-colors hover:bg-indigo-800 dark:bg-indigo-600 dark:hover:bg-indigo-500"
              >
                {copied ? (
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                {copied ? 'Copied!' : 'Copy Output'}
              </button>
              <button
                type="button"
                onClick={handleDownloadTxt}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                Download .txt
              </button>
            </div>
          </div>

          {/* Output format segmented tabs */}
          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
            {(
              [
                { id: 'data-uri', label: 'Data URI' },
                { id: 'raw', label: 'Raw Base64' },
                { id: 'html', label: 'HTML <img>' },
                { id: 'css', label: 'CSS Background' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`min-h-[38px] rounded-lg border px-2.5 text-xs font-semibold transition-colors ${
                  activeTab === tab.id
                    ? 'border-indigo-600 bg-indigo-50 text-indigo-800 dark:border-indigo-400 dark:bg-indigo-950/60 dark:text-indigo-200'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <textarea
            aria-label="Encoded Base64 output"
            readOnly
            value={previewText}
            rows={10}
            className="w-full rounded-lg border border-slate-300 bg-slate-50 p-3 font-mono text-xs leading-relaxed text-slate-800 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
          />

          <p className="flex items-start gap-2 text-xs text-slate-500 dark:text-slate-400">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
            <span>
              Base64 encoding increases payload size by ~33% compared to raw binary bytes ({formatFileSize(encoded.byteLength)} binary → {encoded.base64Length.toLocaleString()} Base64 characters).
            </span>
          </p>
        </div>
      )}
    </div>
  );

  const configPanel = (
    <div className="space-y-4">
      <h2 className="font-display text-sm font-bold text-slate-950 dark:text-white">
        Image Summary &amp; Preview
      </h2>

      {source.previewUrl && activeFile ? (
        <>
          <div className="flex h-44 items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-[repeating-conic-gradient(#e2e8f0_0%_25%,#ffffff_0%_50%)] bg-[length:16px_16px] p-2 dark:border-slate-700 dark:bg-[repeating-conic-gradient(#1e293b_0%_25%,#0f172a_0%_50%)]">
            <img
              src={source.previewUrl}
              alt={`Preview of ${activeFile.name}`}
              className="max-h-full max-w-full object-contain"
            />
          </div>

          {encoded && (
            <dl className="space-y-2 border-t border-slate-200 pt-3 text-xs tabular-nums dark:border-slate-800">
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500 dark:text-slate-400">MIME Type</dt>
                <dd className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                  {encoded.mimeType}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500 dark:text-slate-400">Dimensions</dt>
                <dd className="font-semibold text-slate-900 dark:text-slate-100">
                  {source.width} × {source.height} px
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500 dark:text-slate-400">Original Bytes</dt>
                <dd className="font-semibold text-slate-900 dark:text-slate-100">
                  {formatFileSize(encoded.byteLength)}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500 dark:text-slate-400">Base64 Length</dt>
                <dd className="font-semibold text-slate-900 dark:text-slate-100">
                  {encoded.base64Length.toLocaleString()} chars
                </dd>
              </div>
            </dl>
          )}
        </>
      ) : (
        <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
          Upload any supported image to preview it and generate ready-to-paste Data URI, HTML, and CSS strings instantly.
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
      onReset={activeFile ? handleReset : undefined}
      supportsZipDownload={false}
    />
  );
}
