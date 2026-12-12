import React, { useState } from 'react';
import {
  Check,
  Eraser,
  Eye,
  FlipHorizontal2,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type {
  LayerMaskConfig,
  MaskBrushOptions,
  MaskGradientType,
} from '../../../services/image/photoMaskService';

interface PhotoEditorMaskPanelProps {
  canMask: boolean;
  targetLabel: string;
  mask: LayerMaskConfig | null;
  brushOptions: MaskBrushOptions;
  isMaskPainting: boolean;
  showMaskOverlay: boolean;
  onCreateMask: () => void;
  onToggleMaskEnabled: () => void;
  onInvertMask: () => void;
  onToggleMaskOverlay: () => void;
  onChangeBrushOptions: (patch: Partial<MaskBrushOptions>) => void;
  onActivateMaskBrush: (mode: 'erase' | 'restore') => void;
  onApplyGradientMask: (type: MaskGradientType) => void;
  onApplyMaskPermanently: () => void;
  onRemoveMask: () => void;
}

export const PhotoEditorMaskPanel: React.FC<PhotoEditorMaskPanelProps> = ({
  canMask,
  targetLabel,
  mask,
  brushOptions,
  isMaskPainting,
  showMaskOverlay,
  onCreateMask,
  onToggleMaskEnabled,
  onInvertMask,
  onToggleMaskOverlay,
  onChangeBrushOptions,
  onActivateMaskBrush,
  onApplyGradientMask,
  onApplyMaskPermanently,
  onRemoveMask,
}) => {
  const [confirmAction, setConfirmAction] = useState<'apply' | 'remove' | null>(null);

  if (!canMask) {
    return (
      <div className="rounded-lg border border-dashed border-slate-200 p-4 text-xs text-slate-600 dark:border-slate-800 dark:text-slate-400">
        Select an image layer to create and paint non-destructive raster layer masks. Original pixels are always preserved until you explicitly apply the mask.
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="rounded-lg border border-slate-200 bg-slate-50/80 p-2.5 dark:border-slate-800 dark:bg-slate-900/60">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="truncate text-xs font-semibold text-slate-800 dark:text-slate-100">
              {targetLabel}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              {mask
                ? mask.enabled
                  ? 'Non-destructive layer mask active'
                  : 'Layer mask paused (hidden)'
                : 'No mask attached yet'}
            </div>
          </div>
          {!mask && (
            <button
              type="button"
              onClick={onCreateMask}
              className="inline-flex items-center gap-1 rounded-md bg-blue-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-blue-700 whitespace-nowrap shrink-0"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Add mask
            </button>
          )}
        </div>
      </div>

      {mask && (
        <>
          {/* Mask Controls */}
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              aria-pressed={mask.enabled}
              onClick={onToggleMaskEnabled}
              className={`rounded-md border px-2.5 py-1.5 text-xs font-medium ${
                mask.enabled
                  ? 'border-blue-500 bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300'
                  : 'border-slate-200 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
              }`}
            >
              {mask.enabled ? 'Disable mask' : 'Enable mask'}
            </button>

            <button
              type="button"
              onClick={onInvertMask}
              className="inline-flex items-center justify-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              <FlipHorizontal2 className="h-3.5 w-3.5" aria-hidden="true" />
              Invert mask
            </button>

            <button
              type="button"
              aria-pressed={showMaskOverlay}
              onClick={onToggleMaskOverlay}
              className={`col-span-2 inline-flex items-center justify-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium ${
                showMaskOverlay
                  ? 'border-rose-500 bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
              }`}
            >
              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
              {showMaskOverlay ? 'Hide rubylith mask preview' : 'Preview mask overlay (Rubylith)'}
            </button>
          </div>

          {/* Brush Painting */}
          <section className="rounded-lg border border-slate-200 bg-white p-2.5 dark:border-slate-800 dark:bg-slate-950">
            <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Mask Brush (Paint on Canvas)
            </h3>
            <div className="mb-2.5 grid grid-cols-2 gap-1.5">
              <button
                type="button"
                aria-pressed={isMaskPainting && brushOptions.mode === 'erase'}
                onClick={() => onActivateMaskBrush('erase')}
                className={`inline-flex items-center justify-center gap-1.5 rounded-md border px-2 py-1.5 text-xs font-medium ${
                  isMaskPainting && brushOptions.mode === 'erase'
                    ? 'border-blue-600 bg-blue-600 text-white'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
                }`}
              >
                <Eraser className="h-3.5 w-3.5" aria-hidden="true" />
                Hide (Black)
              </button>
              <button
                type="button"
                aria-pressed={isMaskPainting && brushOptions.mode === 'restore'}
                onClick={() => onActivateMaskBrush('restore')}
                className={`inline-flex items-center justify-center gap-1.5 rounded-md border px-2 py-1.5 text-xs font-medium ${
                  isMaskPainting && brushOptions.mode === 'restore'
                    ? 'border-blue-600 bg-blue-600 text-white'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
                }`}
              >
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                Reveal (White)
              </button>
            </div>

            <div className="space-y-2">
              <label className="flex flex-col gap-0.5 text-[11px] text-slate-600 dark:text-slate-400">
                <div className="flex justify-between">
                  <span>Brush Size</span>
                  <span className="font-mono tabular-nums">{brushOptions.size}px</span>
                </div>
                <input
                  type="range"
                  aria-label="Mask brush size"
                  min={4}
                  max={240}
                  value={brushOptions.size}
                  onChange={(event) => onChangeBrushOptions({ size: Number(event.target.value) })}
                  className="accent-blue-600"
                />
              </label>

              <label className="flex flex-col gap-0.5 text-[11px] text-slate-600 dark:text-slate-400">
                <div className="flex justify-between">
                  <span>Hardness</span>
                  <span className="font-mono tabular-nums">{Math.round(brushOptions.hardness * 100)}%</span>
                </div>
                <input
                  type="range"
                  aria-label="Mask brush hardness"
                  min={0}
                  max={100}
                  value={Math.round(brushOptions.hardness * 100)}
                  onChange={(event) => onChangeBrushOptions({ hardness: Number(event.target.value) / 100 })}
                  className="accent-blue-600"
                />
              </label>

              <label className="flex flex-col gap-0.5 text-[11px] text-slate-600 dark:text-slate-400">
                <div className="flex justify-between">
                  <span>Brush Opacity</span>
                  <span className="font-mono tabular-nums">{Math.round(brushOptions.opacity * 100)}%</span>
                </div>
                <input
                  type="range"
                  aria-label="Mask brush opacity"
                  min={5}
                  max={100}
                  value={Math.round(brushOptions.opacity * 100)}
                  onChange={(event) => onChangeBrushOptions({ opacity: Number(event.target.value) / 100 })}
                  className="accent-blue-600"
                />
              </label>
            </div>
          </section>

          {/* Gradient Masks */}
          <section className="rounded-lg border border-slate-200 bg-white p-2.5 dark:border-slate-800 dark:bg-slate-950">
            <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Gradient Mask Presets
            </h3>
            <div className="grid grid-cols-2 gap-1.5">
              {(
                [
                  { id: 'linear-horizontal', label: 'Linear Horizontal' },
                  { id: 'linear-vertical', label: 'Linear Vertical' },
                  { id: 'radial-center', label: 'Radial Spotlight' },
                  { id: 'radial-vignette', label: 'Radial Edge Fade' },
                ] as const
              ).map((grad) => (
                <button
                  key={grad.id}
                  type="button"
                  onClick={() => onApplyGradientMask(grad.id)}
                  className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  {grad.label}
                </button>
              ))}
            </div>
          </section>

          {/* Destructive Mask Actions with Confirmation */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setConfirmAction(confirmAction === 'apply' ? null : 'apply')}
              className="flex-1 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              Apply mask
            </button>
            <button
              type="button"
              onClick={() => setConfirmAction(confirmAction === 'remove' ? null : 'remove')}
              className="inline-flex items-center justify-center gap-1 rounded-md border border-red-200 bg-white px-2.5 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50 dark:border-red-900/60 dark:bg-slate-900 dark:text-red-400"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              Remove mask
            </button>
          </div>

          {confirmAction && (
            <div className="rounded-md border border-amber-200 bg-amber-50 p-2.5 text-xs dark:border-amber-900/60 dark:bg-amber-950/40">
              <p className="mb-2 text-amber-900 dark:text-amber-200">
                {confirmAction === 'apply'
                  ? 'Baking this mask permanently clips hidden pixels into the layer source. Continue?'
                  : 'Remove the mask and restore full layer visibility?'}
              </p>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    const action = confirmAction;
                    setConfirmAction(null);
                    if (action === 'apply') onApplyMaskPermanently();
                    else onRemoveMask();
                  }}
                  className="inline-flex items-center gap-1 rounded bg-amber-600 px-2.5 py-1 font-medium text-white hover:bg-amber-700"
                >
                  <Check className="h-3 w-3" aria-hidden="true" />
                  Confirm
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmAction(null)}
                  className="rounded border border-slate-300 bg-white px-2.5 py-1 text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};
