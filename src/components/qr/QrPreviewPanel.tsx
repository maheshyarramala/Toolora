import React, { useEffect, useState } from 'react';
import { AlertTriangle, Check, Copy, Download, QrCode } from 'lucide-react';
import {
  DEFAULT_QR_OPTIONS,
  generateQrDataUrl,
  generateQrSvgString,
  getQrContrastRatio,
  type QrErrorCorrectionLevel,
  type QrRenderOptions,
} from '../../services/qr/qrBarcodeService';
import { downloadBlob, sanitizeFilename } from '../../services/fileService';

interface QrPreviewPanelProps {
  payload: string;
  validationError?: string;
  fileStem: string;
  options?: QrRenderOptions;
  onOptionsChange?: (next: QrRenderOptions) => void;
  showPayloadPreview?: boolean;
  caption?: string;
}

const ECC_OPTIONS: Array<{ level: QrErrorCorrectionLevel; label: string; hint: string }> = [
  { level: 'L', label: 'L (7%)', hint: 'Smallest pattern' },
  { level: 'M', label: 'M (15%)', hint: 'Balanced default' },
  { level: 'Q', label: 'Q (25%)', hint: 'Higher resilience' },
  { level: 'H', label: 'H (30%)', hint: 'Maximum recovery' },
];

export const QrPreviewPanel: React.FC<QrPreviewPanelProps> = ({
  payload,
  validationError,
  fileStem,
  options: controlledOptions,
  onOptionsChange,
  showPayloadPreview = true,
  caption,
}) => {
  const [internalOptions, setInternalOptions] = useState<QrRenderOptions>(DEFAULT_QR_OPTIONS);
  const options = controlledOptions ?? internalOptions;
  const setOptions = onOptionsChange ?? setInternalOptions;

  const [dataUrl, setDataUrl] = useState<string>('');
  const [renderError, setRenderError] = useState<string | null>(null);
  const [copiedPayload, setCopiedPayload] = useState(false);

  const contrastRatio = getQrContrastRatio(options.darkColor, options.lightColor);
  const lowContrast = contrastRatio < 3;

  useEffect(() => {
    let cancelled = false;
    if (!payload || validationError) {
      return;
    }

    generateQrDataUrl(payload, options)
      .then((url) => {
        if (!cancelled) {
          setDataUrl(url);
          setRenderError(null);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setDataUrl('');
          setRenderError(
            err instanceof Error ? err.message : 'Unable to render QR code for this payload.',
          );
        }
      });

    return () => {
      cancelled = true;
    };
  }, [payload, validationError, options]);

  const activeDataUrl = payload && !validationError ? dataUrl : '';
  const activeError = validationError || renderError;

  const handleDownloadPng = async () => {
    if (!payload || validationError) return;
    try {
      const highResUrl = await generateQrDataUrl(payload, {
        ...options,
        width: Math.max(options.width, 512),
      });
      const res = await fetch(highResUrl);
      const blob = await res.blob();
      downloadBlob(blob, `${sanitizeFilename(fileStem)}.png`);
    } catch {
      setRenderError('Could not generate PNG download.');
    }
  };

  const handleDownloadSvg = async () => {
    if (!payload || validationError) return;
    try {
      const svg = await generateQrSvgString(payload, options);
      const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
      downloadBlob(blob, `${sanitizeFilename(fileStem)}.svg`);
    } catch {
      setRenderError('Could not generate SVG download.');
    }
  };

  const handleCopyPayload = async () => {
    if (!payload) return;
    try {
      await navigator.clipboard.writeText(payload);
      setCopiedPayload(true);
      window.setTimeout(() => setCopiedPayload(false), 1600);
    } catch {
      // Clipboard unavailable in restricted context
    }
  };

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col items-center text-center">
        {activeError ? (
          <div className="py-10 px-4 max-w-sm space-y-2">
            <QrCode className="w-10 h-10 mx-auto text-slate-300 dark:text-slate-600" />
            <p className="text-sm font-medium text-amber-700 dark:text-amber-400">
              {activeError}
            </p>
          </div>
        ) : activeDataUrl ? (
          <>
            <div
              className="rounded-xl border border-slate-200 dark:border-slate-700 p-3 shadow-sm"
              style={{ backgroundColor: options.lightColor }}
            >
              <img
                src={activeDataUrl}
                alt="Generated QR code preview"
                width={Math.min(options.width, 280)}
                height={Math.min(options.width, 280)}
                className="block w-56 h-56 sm:w-64 sm:h-64 object-contain"
              />
            </div>
            {caption && (
              <p className="mt-3 text-xs font-medium text-slate-600 dark:text-slate-300">
                {caption}
              </p>
            )}
          </>
        ) : (
          <div className="py-10 px-4 space-y-2">
            <QrCode className="w-10 h-10 mx-auto text-slate-300 dark:text-slate-600" />
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Enter content to generate your QR code locally.
            </p>
          </div>
        )}

        {lowContrast && (
          <div
            role="status"
            className="mt-4 w-full flex items-start gap-2 rounded-lg border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 p-2.5 text-left text-xs text-amber-800 dark:text-amber-300"
          >
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>
              Low color contrast ({contrastRatio.toFixed(2)}:1). Use a darker foreground and lighter
              background (at least 3:1) so phone cameras can scan reliably.
            </span>
          </div>
        )}

        <div className="mt-4 flex flex-wrap justify-center gap-2 w-full">
          <button
            type="button"
            disabled={!activeDataUrl}
            onClick={handleDownloadPng}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-semibold px-3.5 py-2 transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            Download PNG
          </button>
          <button
            type="button"
            disabled={!activeDataUrl}
            onClick={handleDownloadSvg}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed text-slate-700 dark:text-slate-200 text-xs font-semibold px-3.5 py-2 transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            Download SVG
          </button>
        </div>
      </div>

      {/* Style & Technical Controls */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-4">
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          QR Code Settings
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="block space-y-1">
            <span className="flex justify-between text-xs font-medium text-slate-600 dark:text-slate-300">
              <span>Export Size</span>
              <span className="font-mono">{options.width}px</span>
            </span>
            <input
              type="range"
              min={160}
              max={1024}
              step={32}
              value={options.width}
              onChange={(e) => setOptions({ ...options, width: Number(e.target.value) })}
              className="w-full accent-blue-600"
            />
          </label>

          <label className="block space-y-1">
            <span className="flex justify-between text-xs font-medium text-slate-600 dark:text-slate-300">
              <span>Quiet Margin</span>
              <span className="font-mono">{options.margin} modules</span>
            </span>
            <input
              type="range"
              min={0}
              max={8}
              step={1}
              value={options.margin}
              onChange={(e) => setOptions({ ...options, margin: Number(e.target.value) })}
              className="w-full accent-blue-600"
            />
          </label>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <label className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2">
            <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
              Foreground
            </span>
            <span className="flex items-center gap-2">
              <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                {options.darkColor}
              </span>
              <input
                type="color"
                aria-label="QR foreground color"
                value={options.darkColor}
                onChange={(e) => setOptions({ ...options, darkColor: e.target.value })}
                className="w-6 h-6 rounded cursor-pointer border-0 bg-transparent"
              />
            </span>
          </label>

          <label className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2">
            <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
              Background
            </span>
            <span className="flex items-center gap-2">
              <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                {options.lightColor}
              </span>
              <input
                type="color"
                aria-label="QR background color"
                value={options.lightColor}
                onChange={(e) => setOptions({ ...options, lightColor: e.target.value })}
                className="w-6 h-6 rounded cursor-pointer border-0 bg-transparent"
              />
            </span>
          </label>
        </div>

        <div className="space-y-1.5">
          <span className="text-xs font-medium text-slate-600 dark:text-slate-300 block">
            Error Correction Level
          </span>
          <div className="grid grid-cols-4 gap-1.5">
            {ECC_OPTIONS.map((item) => {
              const active = options.errorCorrectionLevel === item.level;
              return (
                <button
                  key={item.level}
                  type="button"
                  title={item.hint}
                  onClick={() => setOptions({ ...options, errorCorrectionLevel: item.level })}
                  className={`rounded-lg px-2 py-1.5 text-xs font-semibold border transition-colors ${
                    active
                      ? 'bg-blue-600 text-white border-blue-600'
                      : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
        </div>

        {showPayloadPreview && payload && (
          <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Encoded Payload ({payload.length} chars)
              </span>
              <button
                type="button"
                onClick={handleCopyPayload}
                className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline"
              >
                {copiedPayload ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedPayload ? 'Copied' : 'Copy Payload'}
              </button>
            </div>
            <pre className="rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-2.5 text-[11px] font-mono text-slate-700 dark:text-slate-300 overflow-x-auto max-h-28 whitespace-pre-wrap break-all">
              {payload}
            </pre>
          </div>
        )}
      </div>
    </div>
  );
};
