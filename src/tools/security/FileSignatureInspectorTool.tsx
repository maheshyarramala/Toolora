import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  FileSearch,
  Info,
  RefreshCw,
  ShieldAlert,
} from 'lucide-react';
import { useRef, useState } from 'react';
import { DevErrorBanner } from '../../components/developer/DevCodePanel';
import { ToolWorkspace } from '../../components/engine/ToolWorkspace';
import { useToast } from '../../hooks/useToast';
import { formatFileSize } from '../../services/fileService';
import {
  inspectFileSignature,
  type FileSignatureInspection,
} from '../../services/security/fileSignatureService';
import type { ToolWorkspaceProps } from '../../types/tool';

export default function FileSignatureInspectorTool({ tool }: ToolWorkspaceProps) {
  const [inspection, setInspection] = useState<FileSignatureInspection | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const { showToast } = useToast();

  const handleInspectFile = async (file: File) => {
    setError(null);
    setBusy(true);
    try {
      const result = await inspectFileSignature(file);
      setInspection(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to inspect file header bytes.');
    } finally {
      setBusy(false);
    }
  };

  const handleCopySummary = async () => {
    if (!inspection) return;
    const report = [
      `File: ${inspection.fileName}`,
      `Size: ${formatFileSize(inspection.fileSizeBytes)} (${inspection.fileSizeBytes} bytes)`,
      `Declared Extension: ${inspection.declaredExtension || '(none)'}`,
      `Browser MIME Type: ${inspection.browserMimeType}`,
      `Detected Format: ${inspection.detected?.format ?? 'Unrecognized binary header'}`,
      `Detected Magic: ${inspection.detected?.magicSummary ?? 'N/A'}`,
      `Status: ${inspection.status.toUpperCase()} — ${inspection.statusSummary}`,
      ...(inspection.securityFlags.length > 0
        ? ['Security Flags:', ...inspection.securityFlags.map((f) => `- ${f}`)]
        : []),
    ].join('\n');

    try {
      await navigator.clipboard.writeText(report);
      showToast({
        title: 'Inspection summary copied',
        description: 'File signature summary copied to clipboard.',
        variant: 'success',
      });
    } catch {
      showToast({
        title: 'Clipboard unavailable',
        description: 'Copy details manually from the results panel.',
        variant: 'error',
      });
    }
  };

  const handleReset = () => {
    setInspection(null);
    setError(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  return (
    <ToolWorkspace
      tool={tool}
      workspaceOverride={
        <div className="space-y-5">
          {/* Upload Dropzone */}
          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              const dropped = e.dataTransfer.files?.[0];
              if (dropped) void handleInspectFile(dropped);
            }}
            className="rounded-xl border border-dashed border-slate-300 bg-white p-6 text-center transition-colors hover:border-indigo-400 dark:border-slate-700 dark:bg-slate-900/70"
          >
            <input
              ref={fileInputRef}
              type="file"
              aria-label="Select any local file to inspect magic bytes"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void handleInspectFile(file);
              }}
              className="hidden"
            />
            <FileSearch className="mx-auto h-9 w-9 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
            <p className="mt-2.5 text-sm font-semibold text-slate-900 dark:text-white">
              {inspection
                ? `Inspecting: ${inspection.fileName}`
                : 'Drop or select any file to inspect its binary magic-byte signature'}
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Reads only the first 256 bytes strictly in browser memory. Files are never uploaded, extracted, or executed.
            </p>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-indigo-700 px-5 text-xs font-semibold text-white hover:bg-indigo-800 disabled:opacity-50 dark:bg-indigo-600 dark:hover:bg-indigo-500"
              >
                <FileSearch className="h-4 w-4" aria-hidden="true" />
                {busy ? 'Reading Header...' : 'Choose File to Inspect'}
              </button>
              {inspection && (
                <button
                  type="button"
                  onClick={handleReset}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  Clear
                </button>
              )}
            </div>
          </div>

          {error && <DevErrorBanner title="Inspection Error" message={error} />}

          {inspection && (
            <div className="space-y-4">
              {/* Primary Match / Mismatch Banner */}
              <div
                role="status"
                className={`flex items-start gap-3 rounded-xl border p-4 ${
                  inspection.status === 'match'
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-200'
                    : inspection.status === 'mismatch'
                      ? 'border-rose-200 bg-rose-50 text-rose-900 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200'
                      : 'border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200'
                }`}
              >
                {inspection.status === 'match' ? (
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
                ) : inspection.status === 'mismatch' ? (
                  <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
                ) : (
                  <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
                )}
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold">
                    {inspection.status === 'match'
                      ? 'Extension Matches Detected Signature'
                      : inspection.status === 'mismatch'
                        ? 'Extension / Signature Mismatch Detected'
                        : inspection.status === 'empty'
                          ? 'Empty File (0 Bytes)'
                          : 'Unrecognized Binary Header'}
                  </p>
                  <p className="mt-1 text-xs leading-relaxed">{inspection.statusSummary}</p>
                </div>
                <button
                  type="button"
                  onClick={() => void handleCopySummary()}
                  className="inline-flex min-h-[34px] shrink-0 items-center gap-1.5 rounded-lg border border-current/25 bg-white/70 px-3 text-xs font-semibold text-current hover:bg-white dark:bg-slate-900/60"
                >
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  Copy Report
                </button>
              </div>

              {/* Security Flags */}
              {inspection.securityFlags.length > 0 && (
                <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-4 dark:border-rose-900/60 dark:bg-rose-950/30">
                  <p className="text-xs font-bold uppercase tracking-wider text-rose-800 dark:text-rose-300">
                    Header & Naming Warnings
                  </p>
                  <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-rose-800 dark:text-rose-200">
                    {inspection.securityFlags.map((flag) => (
                      <li key={flag}>{flag}</li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Metadata Grid */}
              <dl className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-3 dark:border-slate-800 dark:bg-slate-900/70">
                <div>
                  <dt className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Detected Format
                  </dt>
                  <dd className="mt-1 text-sm font-semibold text-slate-950 dark:text-white">
                    {inspection.detected?.format ?? 'Unknown / Custom Binary'}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Magic Signature
                  </dt>
                  <dd className="mt-1 font-mono text-xs font-semibold text-indigo-700 dark:text-indigo-400">
                    {inspection.detected?.magicSummary ?? 'No matching rule'}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Reliable MIME Type(s)
                  </dt>
                  <dd className="mt-1 break-all font-mono text-xs text-slate-800 dark:text-slate-200">
                    {inspection.detected?.mimeTypes.join(', ') ?? 'Not reliably identified'}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Declared Extension
                  </dt>
                  <dd className="mt-1 font-mono text-xs font-semibold text-slate-900 dark:text-slate-100">
                    {inspection.declaredExtension || '(none)'}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Browser-Reported MIME
                  </dt>
                  <dd className="mt-1 break-all font-mono text-xs text-slate-700 dark:text-slate-300">
                    {inspection.browserMimeType}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    File Size
                  </dt>
                  <dd className="mt-1 font-mono text-xs font-semibold text-slate-900 tabular-nums dark:text-slate-100">
                    {formatFileSize(inspection.fileSizeBytes)} ({inspection.fileSizeBytes.toLocaleString()} bytes)
                  </dd>
                </div>
              </dl>

              {/* Hex Header Preview */}
              {inspection.hexDump.length > 0 && (
                <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900/70">
                  <div className="flex items-center justify-between border-b border-slate-200 px-4 py-2.5 dark:border-slate-800">
                    <span className="text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                      Hexadecimal Header Preview (First {Math.min(128, inspection.inspectedByteCount)} Bytes)
                    </span>
                    <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                      Offset · Hex Bytes · Safe ASCII
                    </span>
                  </div>
                  <div className="overflow-x-auto p-4">
                    <pre className="font-mono text-xs leading-relaxed text-slate-800 dark:text-slate-200">
                      {inspection.hexDump
                        .map((row) => `${row.offset}  ${row.hex}  |${row.ascii}|`)
                        .join('\n')}
                    </pre>
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50/70 p-4 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200">
            <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              <strong>Important security limitation:</strong> Matching magic bytes, file extensions, and MIME types confirm container header consistency only—they do <strong>not</strong> scan for malware, embedded macros, scripts, or exploits, and never prove a file is safe to open.
            </span>
          </div>
        </div>
      }
    />
  );
}
