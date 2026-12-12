import React, { useEffect, useRef, useState } from 'react';
import { AlertTriangle, Check, Copy, Download, ImagePlus, QrCode, Sparkles, X } from 'lucide-react';
import {
  DEFAULT_QR_OPTIONS,
  generateQrDataUrl,
  generateQrSvgString,
  getQrContrastRatio,
  type QrDotStyle,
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

const DOT_STYLE_OPTIONS: Array<{ id: QrDotStyle; label: string }> = [
  { id: 'square', label: 'Classic' },
  { id: 'rounded', label: 'Rounded' },
  { id: 'dots', label: 'Dots' },
  { id: 'classy', label: 'Classy' },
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
  const logoInputRef = useRef<HTMLInputElement>(null);

  const contrastRatio = getQrContrastRatio(options.darkColor, options.lightColor);
  const lowContrast = contrastRatio < 3;
  const activeDotStyle: QrDotStyle = options.dotStyle ?? 'square';
  const hasLogo = Boolean(options.logoDataUrl);
  const hasFrame = (options.frameStyle ?? 'none') === 'bottom-banner';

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

  const handleLogoFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!/^image\/(png|jpeg|jpg|webp|svg\+xml)$/i.test(file.type)) {
      setRenderError('Please choose a PNG, JPG, WebP, or SVG image for the center logo.');
      return;
    }
    if (file.size > 3 * 1024 * 1024) {
      setRenderError('Logo image must be 3 MB or smaller.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setRenderError(null);
        setOptions({
          ...options,
          logoDataUrl: reader.result,
          errorCorrectionLevel: 'H',
        });
      }
    };
    reader.readAsDataURL(file);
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
                className="block w-56 sm:w-64 h-auto max-h-72 object-contain"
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
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            QR Design Studio
          </h3>
          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-indigo-600 dark:text-indigo-400">
            <Sparkles className="w-3 h-3" />
            PNG &amp; SVG Styled
          </span>
        </div>

        {/* Module Dot Style */}
        <div className="space-y-1.5">
          <span className="text-xs font-medium text-slate-600 dark:text-slate-300 block">
            Module Pattern Style
          </span>
          <div className="grid grid-cols-4 gap-1.5">
            {DOT_STYLE_OPTIONS.map((style) => {
              const active = activeDotStyle === style.id;
              return (
                <button
                  key={style.id}
                  type="button"
                  onClick={() => setOptions({ ...options, dotStyle: style.id })}
                  className={`rounded-lg px-2 py-1.5 text-xs font-semibold border transition-colors ${
                    active
                      ? 'bg-blue-600 text-white border-blue-600'
                      : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
                  }`}
                >
                  {style.label}
                </button>
              );
            })}
          </div>
        </div>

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

        {/* Gradient Foreground Toggle */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2">
          <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer">
            <input
              type="checkbox"
              checked={Boolean(options.useGradient)}
              onChange={(e) =>
                setOptions({
                  ...options,
                  useGradient: e.target.checked,
                  gradientColor: options.gradientColor ?? '#2563EB',
                })
              }
              className="rounded border-slate-300 accent-blue-600"
            />
            Two-Tone Gradient Foreground
          </label>
          {options.useGradient && (
            <label className="inline-flex items-center gap-2">
              <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                {options.gradientColor ?? '#2563EB'}
              </span>
              <input
                type="color"
                aria-label="QR gradient end color"
                value={options.gradientColor ?? '#2563EB'}
                onChange={(e) => setOptions({ ...options, gradientColor: e.target.value })}
                className="w-6 h-6 rounded cursor-pointer border-0 bg-transparent"
              />
            </label>
          )}
        </div>

        {/* Center Logo Upload */}
        <div className="rounded-lg border border-slate-200 dark:border-slate-700 p-3 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-200 block">
                Center Logo Badge
              </span>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                {hasLogo
                  ? 'Auto-locked to ECC H (30%) for reliable camera scanning.'
                  : 'Add a brand mark or icon in the center of your QR code.'}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <input
                ref={logoInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/svg+xml"
                onChange={handleLogoFileChange}
                className="hidden"
                aria-label="Upload QR center logo"
              />
              <button
                type="button"
                onClick={() => logoInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 px-2.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 transition-colors"
              >
                <ImagePlus className="w-3.5 h-3.5" />
                {hasLogo ? 'Replace' : 'Add Logo'}
              </button>
              {hasLogo && (
                <button
                  type="button"
                  onClick={() => setOptions({ ...options, logoDataUrl: undefined })}
                  aria-label="Remove center logo"
                  className="inline-flex items-center justify-center rounded-lg border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/30 p-1.5 text-rose-600 dark:text-rose-400 hover:bg-rose-100"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {hasLogo && (
            <label className="block space-y-1">
              <span className="flex justify-between text-[11px] font-medium text-slate-600 dark:text-slate-300">
                <span>Logo Size</span>
                <span className="font-mono">{options.logoSizePercent ?? 20}%</span>
              </span>
              <input
                type="range"
                min={14}
                max={26}
                step={1}
                value={options.logoSizePercent ?? 20}
                onChange={(e) =>
                  setOptions({ ...options, logoSizePercent: Number(e.target.value) })
                }
                className="w-full accent-blue-600"
              />
            </label>
          )}
        </div>

        {/* Bottom "Scan Me" Frame */}
        <div className="rounded-lg border border-slate-200 dark:border-slate-700 p-3 space-y-2">
          <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer">
            <input
              type="checkbox"
              checked={hasFrame}
              onChange={(e) =>
                setOptions({
                  ...options,
                  frameStyle: e.target.checked ? 'bottom-banner' : 'none',
                  frameText: options.frameText || 'SCAN ME',
                })
              }
              className="rounded border-slate-300 accent-blue-600"
            />
            Add Bottom &ldquo;Scan Me&rdquo; Frame Banner
          </label>
          {hasFrame && (
            <input
              type="text"
              maxLength={28}
              aria-label="QR frame banner text"
              value={options.frameText ?? 'SCAN ME'}
              onChange={(e) => setOptions({ ...options, frameText: e.target.value })}
              placeholder="SCAN ME"
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5 text-xs font-semibold uppercase tracking-wide text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          )}
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
              Error Correction Level
            </span>
            {hasLogo && (
              <span className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                H active (logo)
              </span>
            )}
          </div>
          <div className="grid grid-cols-4 gap-1.5">
            {ECC_OPTIONS.map((item) => {
              const effectiveLevel = hasLogo ? 'H' : options.errorCorrectionLevel;
              const active = effectiveLevel === item.level;
              return (
                <button
                  key={item.level}
                  type="button"
                  title={item.hint}
                  disabled={hasLogo && item.level !== 'H'}
                  onClick={() => setOptions({ ...options, errorCorrectionLevel: item.level })}
                  className={`rounded-lg px-2 py-1.5 text-xs font-semibold border transition-colors disabled:opacity-45 disabled:cursor-not-allowed ${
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
