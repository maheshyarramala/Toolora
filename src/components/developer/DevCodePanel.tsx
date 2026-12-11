import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  Download,
  FileUp,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useId, useRef, useState } from 'react';
import { useToast } from '../../hooks/useToast';
import { downloadBlob, formatFileSize, readFileAsText } from '../../services/fileService';

const MAX_INLINE_PREVIEW_CHARS = 250_000;

export interface DevCodeEditorProps {
  label: string;
  value: string;
  onChange: (nextValue: string) => void;
  placeholder?: string;
  rows?: number;
  acceptFileTypes?: string;
  maxUploadBytes?: number;
  onLoadExample?: () => void;
  exampleLabel?: string;
  onFileError?: (message: string) => void;
  ariaLabel?: string;
}

export function DevCodeEditor({
  label,
  value,
  onChange,
  placeholder,
  rows = 14,
  acceptFileTypes,
  maxUploadBytes = 10 * 1024 * 1024,
  onLoadExample,
  exampleLabel = 'Load example',
  onFileError,
  ariaLabel,
}: DevCodeEditorProps) {
  const inputId = useId();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { showToast } = useToast();

  const lineCount = value ? value.split(/\r\n|\r|\n/).length : 0;
  const byteSize = new TextEncoder().encode(value).byteLength;

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    if (file.size === 0) {
      const msg = `"${file.name}" is empty (0 bytes).`;
      onFileError?.(msg);
      showToast({ title: 'Empty file', description: msg, variant: 'error' });
      return;
    }

    if (file.size > maxUploadBytes) {
      const msg = `"${file.name}" exceeds the ${formatFileSize(maxUploadBytes)} browser-safe editor limit.`;
      onFileError?.(msg);
      showToast({ title: 'File too large', description: msg, variant: 'error' });
      return;
    }

    try {
      const text = await readFileAsText(file);
      onChange(text);
      showToast({
        title: 'File loaded locally',
        description: `Loaded "${file.name}" (${formatFileSize(file.size)}) in browser memory.`,
        variant: 'success',
      });
    } catch {
      const msg = `Unable to read "${file.name}" as UTF-8 text.`;
      onFileError?.(msg);
      showToast({ title: 'Read error', description: msg, variant: 'error' });
    }
  };

  return (
    <div className="flex flex-col rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900/70">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-2.5 dark:border-slate-800">
        <label
          htmlFor={inputId}
          className="text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300"
        >
          {label}
        </label>
        <div className="flex flex-wrap items-center gap-1.5">
          {acceptFileTypes && (
            <>
              <input
                ref={fileInputRef}
                type="file"
                accept={acceptFileTypes}
                onChange={handleFileChange}
                className="hidden"
                aria-label={`Upload ${label} file`}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex min-h-[32px] items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <FileUp className="h-3.5 w-3.5" aria-hidden="true" />
                Load file
              </button>
            </>
          )}
          {onLoadExample && (
            <button
              type="button"
              onClick={onLoadExample}
              className="inline-flex min-h-[32px] items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              {exampleLabel}
            </button>
          )}
          {value.length > 0 && (
            <button
              type="button"
              onClick={() => onChange('')}
              className="inline-flex min-h-[32px] items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-600 transition-colors hover:bg-rose-50 hover:text-rose-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-rose-950/40 dark:hover:text-rose-300"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              Clear
            </button>
          )}
        </div>
      </div>

      <textarea
        id={inputId}
        aria-label={ariaLabel ?? label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        rows={rows}
        spellCheck={false}
        autoCapitalize="off"
        autoComplete="off"
        autoCorrect="off"
        className="w-full resize-y bg-transparent p-4 font-mono text-xs leading-relaxed text-slate-900 placeholder:text-slate-400 focus:outline-none sm:text-[13px] dark:text-slate-100 dark:placeholder:text-slate-500"
      />

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 px-4 py-2 text-[11px] text-slate-500 tabular-nums dark:border-slate-800/80 dark:text-slate-400">
        <span>
          {lineCount.toLocaleString()} {lineCount === 1 ? 'line' : 'lines'} ·{' '}
          {value.length.toLocaleString()} chars
        </span>
        <span>{formatFileSize(byteSize)}</span>
      </div>
    </div>
  );
}

export interface DevCodeOutputProps {
  label: string;
  value: string;
  placeholder?: string;
  downloadFileName?: string;
  downloadMimeType?: string;
  rows?: number;
  metadataText?: string;
  ariaLabel?: string;
}

export function DevCodeOutput({
  label,
  value,
  placeholder = 'Formatted or processed output will appear here.',
  downloadFileName = 'output.txt',
  downloadMimeType = 'text/plain;charset=utf-8',
  rows = 14,
  metadataText,
  ariaLabel,
}: DevCodeOutputProps) {
  const outputId = useId();
  const [copied, setCopied] = useState(false);
  const { showToast } = useToast();

  const isTruncated = value.length > MAX_INLINE_PREVIEW_CHARS;
  const displayValue = isTruncated
    ? `${value.slice(0, MAX_INLINE_PREVIEW_CHARS)}\n\n/* Preview truncated at ${MAX_INLINE_PREVIEW_CHARS.toLocaleString()} characters for responsiveness. Copy or Download exports the full output. */`
    : value;

  const lineCount = value ? value.split(/\r\n|\r|\n/).length : 0;
  const byteSize = new TextEncoder().encode(value).byteLength;

  const handleCopy = async () => {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      showToast({
        title: 'Copied to clipboard',
        description: `${label} copied (${formatFileSize(byteSize)}).`,
        variant: 'success',
      });
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      showToast({
        title: 'Clipboard unavailable',
        description: 'Select the output text and copy manually with Ctrl/Cmd + C.',
        variant: 'error',
      });
    }
  };

  const handleDownload = () => {
    if (!value) return;
    const blob = new Blob([value], { type: downloadMimeType });
    const savedName = downloadBlob(blob, downloadFileName);
    showToast({
      title: 'Download started',
      description: `Saved ${savedName} (${formatFileSize(blob.size)}).`,
      variant: 'success',
    });
  };

  return (
    <div className="flex flex-col rounded-xl border border-slate-200 bg-slate-50/70 dark:border-slate-800 dark:bg-slate-950/60">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-2.5 dark:border-slate-800">
        <label
          htmlFor={outputId}
          className="text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300"
        >
          {label}
        </label>
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            disabled={!value}
            onClick={handleCopy}
            className="inline-flex min-h-[32px] items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            {copied ? (
              <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
            ) : (
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            {copied ? 'Copied' : 'Copy'}
          </button>
          <button
            type="button"
            disabled={!value}
            onClick={handleDownload}
            className="inline-flex min-h-[32px] items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Download
          </button>
        </div>
      </div>

      <textarea
        id={outputId}
        aria-label={ariaLabel ?? label}
        readOnly
        value={displayValue}
        placeholder={placeholder}
        rows={rows}
        spellCheck={false}
        className="w-full resize-y bg-transparent p-4 font-mono text-xs leading-relaxed text-slate-900 placeholder:text-slate-400 focus:outline-none sm:text-[13px] dark:text-slate-100 dark:placeholder:text-slate-500"
      />

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/80 px-4 py-2 text-[11px] text-slate-500 tabular-nums dark:border-slate-800/80 dark:text-slate-400">
        <span>
          {metadataText ??
            `${lineCount.toLocaleString()} ${lineCount === 1 ? 'line' : 'lines'} · ${value.length.toLocaleString()} chars`}
        </span>
        <span>{formatFileSize(byteSize)}</span>
      </div>
    </div>
  );
}

export function DevErrorBanner({
  title = 'Syntax or validation error',
  message,
  line,
  column,
}: {
  title?: string;
  message: string;
  line?: number;
  column?: number;
}) {
  return (
    <div
      role="alert"
      className="flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900 dark:border-rose-900/70 dark:bg-rose-950/40 dark:text-rose-200"
    >
      <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600 dark:text-rose-400" aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <p className="font-semibold">
          {title}
          {typeof line === 'number' && (
            <span className="ml-2 font-mono text-xs font-medium text-rose-700 dark:text-rose-300">
              Line {line}
              {typeof column === 'number' ? `, Column ${column}` : ''}
            </span>
          )}
        </p>
        <p className="mt-1 break-words text-xs leading-relaxed text-rose-800 dark:text-rose-300">
          {message}
        </p>
      </div>
    </div>
  );
}

export function DevSuccessBanner({ title, detail }: { title: string; detail?: string }) {
  return (
    <div
      role="status"
      className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900 dark:border-emerald-900/70 dark:bg-emerald-950/40 dark:text-emerald-200"
    >
      <CheckCircle2
        className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400"
        aria-hidden="true"
      />
      <div className="min-w-0 flex-1">
        <p className="font-semibold">{title}</p>
        {detail && (
          <p className="mt-0.5 text-xs leading-relaxed text-emerald-800 dark:text-emerald-300">
            {detail}
          </p>
        )}
      </div>
    </div>
  );
}
