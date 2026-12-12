import { Check, Layers, Save, Shield, Trash2, Upload } from 'lucide-react';
import type {
  GradientOverlayPreset,
  LogoBackdropStyle,
  LogoCornerPreset,
  MemeDocumentState,
  MemeFooterBarConfig,
  MemeLogoConfig,
} from '../../../services/image/memeMakerTypes';

interface MemeBrandPanelProps {
  doc: MemeDocumentState;
  hasSavedBrandKit: boolean;
  brandKitFeedback: string | null;
  onUploadLogo: (file: File) => void;
  onUpdateLogo: (patch: Partial<MemeLogoConfig>, commitHistory?: boolean) => void;
  onClearLogo: () => void;
  onUpdateDocument: (patch: Partial<MemeDocumentState>, commitHistory?: boolean) => void;
  onUpdateFooter: (patch: Partial<MemeFooterBarConfig>, commitHistory?: boolean) => void;
  onSaveBrandKit: () => void;
  onApplyBrandKit: () => void;
}

const CORNER_OPTIONS: Array<{ id: LogoCornerPreset; label: string }> = [
  { id: 'top-left', label: 'Top Left' },
  { id: 'top-right', label: 'Top Right' },
  { id: 'bottom-left', label: 'Bottom Left' },
  { id: 'bottom-right', label: 'Bottom Right' },
  { id: 'center', label: 'Center' },
];

const BACKDROP_OPTIONS: Array<{ id: LogoBackdropStyle; label: string }> = [
  { id: 'none', label: 'None' },
  { id: 'circle-light', label: 'Light Circle' },
  { id: 'circle-dark', label: 'Dark Circle' },
  { id: 'pill-light', label: 'Light Pill' },
  { id: 'pill-dark', label: 'Dark Pill' },
];

const GRADIENT_OPTIONS: Array<{ id: GradientOverlayPreset; label: string }> = [
  { id: 'none', label: 'None' },
  { id: 'bottom-dark', label: 'Bottom Fade' },
  { id: 'top-dark', label: 'Top Fade' },
  { id: 'top-bottom', label: 'Top + Bottom' },
  { id: 'full-tint', label: 'Full Tint' },
  { id: 'brand-bottom', label: 'Brand Bottom' },
];

const SOCIAL_PLATFORMS: Array<{ id: 'instagram' | 'facebook' | 'youtube' | 'x'; label: string }> = [
  { id: 'instagram', label: 'Instagram' },
  { id: 'facebook', label: 'Facebook' },
  { id: 'youtube', label: 'YouTube' },
  { id: 'x', label: 'X' },
];

export function MemeBrandPanel({
  doc,
  hasSavedBrandKit,
  brandKitFeedback,
  onUploadLogo,
  onUpdateLogo,
  onClearLogo,
  onUpdateDocument,
  onUpdateFooter,
  onSaveBrandKit,
  onApplyBrandKit,
}: MemeBrandPanelProps) {
  const togglePlatform = (platformId: 'instagram' | 'facebook' | 'youtube' | 'x') => {
    const exists = doc.footerBar.platforms.includes(platformId);
    const next = exists
      ? doc.footerBar.platforms.filter((p) => p !== platformId)
      : [...doc.footerBar.platforms, platformId];
    onUpdateFooter({ platforms: next }, true);
  };

  return (
    <div className="space-y-5">
      {/* 1. Page / Channel Logo */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <Shield className="h-3.5 w-3.5 text-slate-500 dark:text-slate-400" />
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Page Logo / Watermark
            </h3>
          </div>
          {doc.logo.imageDataUrl && (
            <button
              type="button"
              onClick={onClearLogo}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-red-600 hover:underline dark:text-red-400"
            >
              <Trash2 className="h-3 w-3" />
              <span>Remove</span>
            </button>
          )}
        </div>

        <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-2.5 dark:border-slate-700/80 dark:bg-slate-900">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-slate-100 dark:border-slate-700 dark:bg-slate-800">
            {doc.logo.imageDataUrl ? (
              <img
                src={doc.logo.imageDataUrl}
                alt="Uploaded page logo"
                className="h-full w-full object-contain p-1"
              />
            ) : (
              <span className="text-[10px] font-semibold text-slate-400">LOGO</span>
            )}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-medium text-slate-800 dark:text-slate-100">
              {doc.logo.fileName ?? 'Upload PNG, WebP, or SVG logo'}
            </p>
            <label className="mt-1 inline-flex cursor-pointer items-center gap-1.5 rounded-md bg-slate-900 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-slate-800 dark:bg-blue-600 dark:hover:bg-blue-500">
              <Upload className="h-3 w-3" />
              <span>{doc.logo.imageDataUrl ? 'Replace Logo' : 'Upload Logo'}</span>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp,image/svg+xml"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    onUploadLogo(file);
                    e.target.value = '';
                  }
                }}
              />
            </label>
          </div>
        </div>

        {doc.logo.imageDataUrl && (
          <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-700/80 dark:bg-slate-900">
            <div className="space-y-1">
              <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
                Corner Placement (or drag logo on canvas)
              </span>
              <div className="grid grid-cols-3 gap-1">
                {CORNER_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onUpdateLogo({ position: opt.id }, true)}
                    className={`rounded-md border px-2 py-1 text-[11px] font-medium ${
                      doc.logo.position === opt.id
                        ? 'border-blue-600 bg-blue-50 text-blue-700 dark:border-blue-500 dark:bg-blue-950/40 dark:text-blue-300'
                        : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <label className="space-y-0.5 text-[11px]">
                <span className="flex justify-between text-slate-600 dark:text-slate-300">
                  <span>Size</span>
                  <span className="font-mono tabular-nums">{doc.logo.sizePercent}%</span>
                </span>
                <input
                  type="range"
                  min={5}
                  max={35}
                  value={doc.logo.sizePercent}
                  onChange={(e) => onUpdateLogo({ sizePercent: Number(e.target.value) }, false)}
                  onMouseUp={() => onUpdateLogo({}, true)}
                  className="w-full accent-blue-600"
                />
              </label>

              <label className="space-y-0.5 text-[11px]">
                <span className="flex justify-between text-slate-600 dark:text-slate-300">
                  <span>Opacity</span>
                  <span className="font-mono tabular-nums">{Math.round(doc.logo.opacity * 100)}%</span>
                </span>
                <input
                  type="range"
                  min={15}
                  max={100}
                  value={Math.round(doc.logo.opacity * 100)}
                  onChange={(e) => onUpdateLogo({ opacity: Number(e.target.value) / 100 }, false)}
                  onMouseUp={() => onUpdateLogo({}, true)}
                  className="w-full accent-blue-600"
                />
              </label>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <label className="space-y-1 text-[11px] text-slate-600 dark:text-slate-300">
                <span>Backdrop Badge</span>
                <select
                  value={doc.logo.backdrop}
                  onChange={(e) =>
                    onUpdateLogo({ backdrop: e.target.value as LogoBackdropStyle }, true)
                  }
                  className="w-full rounded-md border border-slate-300 bg-white px-2 py-1 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                >
                  {BACKDROP_OPTIONS.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-0.5 text-[11px]">
                <span className="flex justify-between text-slate-600 dark:text-slate-300">
                  <span>Edge Margin</span>
                  <span className="font-mono tabular-nums">{doc.logo.marginPx}px</span>
                </span>
                <input
                  type="range"
                  min={8}
                  max={96}
                  value={doc.logo.marginPx}
                  onChange={(e) => onUpdateLogo({ marginPx: Number(e.target.value) }, false)}
                  onMouseUp={() => onUpdateLogo({}, true)}
                  className="mt-1.5 w-full accent-blue-600"
                />
              </label>
            </div>
          </div>
        )}
      </section>

      {/* 2. Readability Gradient Overlay */}
      <section className="space-y-2.5 border-t border-slate-200 pt-4 dark:border-slate-800">
        <div className="flex items-center gap-1.5">
          <Layers className="h-3.5 w-3.5 text-slate-500 dark:text-slate-400" />
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Readability Gradient Overlay
          </h3>
        </div>

        <div className="grid grid-cols-3 gap-1">
          {GRADIENT_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => onUpdateDocument({ gradientPreset: opt.id }, true)}
              className={`rounded-md border px-2 py-1.5 text-[11px] font-medium ${
                doc.gradientPreset === opt.id
                  ? 'border-blue-600 bg-blue-50 text-blue-700 dark:border-blue-500 dark:bg-blue-950/40 dark:text-blue-300'
                  : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {doc.gradientPreset !== 'none' && (
          <div className="flex items-center gap-3 pt-1">
            <label className="flex items-center gap-1.5 text-[11px] text-slate-600 dark:text-slate-300">
              <span>Tint</span>
              <input
                type="color"
                value={doc.gradientColor}
                onChange={(e) => onUpdateDocument({ gradientColor: e.target.value }, true)}
                className="h-7 w-9 cursor-pointer rounded border border-slate-300 bg-transparent dark:border-slate-600"
              />
            </label>
            <label className="flex-1 space-y-0.5 text-[11px]">
              <span className="flex justify-between text-slate-600 dark:text-slate-300">
                <span>Strength</span>
                <span className="font-mono tabular-nums">{Math.round(doc.gradientOpacity * 100)}%</span>
              </span>
              <input
                type="range"
                min={10}
                max={100}
                value={Math.round(doc.gradientOpacity * 100)}
                onChange={(e) =>
                  onUpdateDocument({ gradientOpacity: Number(e.target.value) / 100 }, false)
                }
                onMouseUp={() => onUpdateDocument({}, true)}
                className="w-full accent-blue-600"
              />
            </label>
          </div>
        )}
      </section>

      {/* 3. Social Footer Bar */}
      <section className="space-y-2.5 border-t border-slate-200 pt-4 dark:border-slate-800">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Social Footer Bar
          </h3>
          <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-300">
            <input
              type="checkbox"
              checked={doc.footerBar.enabled}
              onChange={(e) => onUpdateFooter({ enabled: e.target.checked }, true)}
              className="h-4 w-4 rounded accent-blue-600"
            />
            <span>Show Bar</span>
          </label>
        </div>

        {doc.footerBar.enabled && (
          <div className="space-y-2.5 rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-700/80 dark:bg-slate-900">
            <div className="grid grid-cols-2 gap-2">
              <label className="space-y-1 text-[11px] text-slate-600 dark:text-slate-300">
                <span>Page / Channel Name</span>
                <input
                  type="text"
                  value={doc.footerBar.pageName}
                  onChange={(e) => onUpdateFooter({ pageName: e.target.value }, true)}
                  className="w-full rounded-md border border-slate-300 bg-slate-50 px-2 py-1 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                />
              </label>

              <label className="space-y-1 text-[11px] text-slate-600 dark:text-slate-300">
                <span>Social Handle</span>
                <input
                  type="text"
                  value={doc.footerBar.handle}
                  onChange={(e) => onUpdateFooter({ handle: e.target.value }, true)}
                  className="w-full rounded-md border border-slate-300 bg-slate-50 px-2 py-1 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                />
              </label>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {SOCIAL_PLATFORMS.map((p) => {
                const active = doc.footerBar.platforms.includes(p.id);
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => togglePlatform(p.id)}
                    className={`rounded-md border px-2 py-1 text-[11px] font-medium ${
                      active
                        ? 'border-blue-600 bg-blue-50 text-blue-700 dark:border-blue-500 dark:bg-blue-950/40 dark:text-blue-300'
                        : 'border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-400'
                    }`}
                  >
                    {p.label}
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-3 gap-2">
              <label className="flex flex-col gap-1 text-[11px] text-slate-600 dark:text-slate-300">
                <span>Bar Fill</span>
                <input
                  type="color"
                  value={doc.footerBar.backgroundColor}
                  onChange={(e) => onUpdateFooter({ backgroundColor: e.target.value }, true)}
                  className="h-7 w-full cursor-pointer rounded border border-slate-300 bg-transparent dark:border-slate-600"
                />
              </label>
              <label className="flex flex-col gap-1 text-[11px] text-slate-600 dark:text-slate-300">
                <span>Text</span>
                <input
                  type="color"
                  value={doc.footerBar.textColor}
                  onChange={(e) => onUpdateFooter({ textColor: e.target.value }, true)}
                  className="h-7 w-full cursor-pointer rounded border border-slate-300 bg-transparent dark:border-slate-600"
                />
              </label>
              <label className="flex flex-col gap-1 text-[11px] text-slate-600 dark:text-slate-300">
                <span>Accent Line</span>
                <input
                  type="color"
                  value={doc.footerBar.accentColor}
                  onChange={(e) => onUpdateFooter({ accentColor: e.target.value }, true)}
                  className="h-7 w-full cursor-pointer rounded border border-slate-300 bg-transparent dark:border-slate-600"
                />
              </label>
            </div>
          </div>
        )}
      </section>

      {/* 4. Local Reusable Brand Kit */}
      <section className="space-y-2 border-t border-slate-200 pt-4 dark:border-slate-800">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          Page Brand Kit (Saved Locally)
        </h3>
        <p className="text-[11px] text-slate-500 dark:text-slate-400">
          Save your logo, page name, handle, and brand colors once and apply them to any news or meme template in 1 click.
        </p>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={onSaveBrandKit}
            className="inline-flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-slate-900 px-3 py-2 text-xs font-medium text-white hover:bg-slate-800 dark:bg-blue-600 dark:hover:bg-blue-500"
          >
            <Save className="h-3.5 w-3.5" />
            <span>Save Brand Kit</span>
          </button>
          <button
            type="button"
            disabled={!hasSavedBrandKit}
            onClick={onApplyBrandKit}
            className="inline-flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
          >
            <Check className="h-3.5 w-3.5" />
            <span>Apply Kit</span>
          </button>
        </div>
        {brandKitFeedback && (
          <p className="text-xs font-medium text-emerald-600 dark:text-emerald-400">{brandKitFeedback}</p>
        )}
      </section>
    </div>
  );
}
