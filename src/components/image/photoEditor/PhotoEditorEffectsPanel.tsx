import React from 'react';
import { RotateCcw } from 'lucide-react';
import {
  PHOTO_EFFECT_PRESETS,
  type ImageFilterConfig,
} from '../../../services/image/imageFilters';
import type {
  PhotoBorderConfig,
  PhotoBorderStyle,
  PhotoDropShadowConfig,
} from '../../../services/image/photoEditorService';

interface PhotoEditorEffectsPanelProps {
  canApplyPixelEffects: boolean;
  hasSelectedLayer: boolean;
  values: ImageFilterConfig;
  onChangeFilter: <K extends keyof ImageFilterConfig>(key: K, value: ImageFilterConfig[K]) => void;
  onApplyPreset: (presetId: string) => void;
  onResetEffects: () => void;
  dropShadow: PhotoDropShadowConfig;
  onChangeDropShadow: (patch: Partial<PhotoDropShadowConfig>) => void;
  border: PhotoBorderConfig;
  onChangeBorder: (patch: Partial<PhotoBorderConfig>) => void;
}

export const PhotoEditorEffectsPanel: React.FC<PhotoEditorEffectsPanelProps> = ({
  canApplyPixelEffects,
  hasSelectedLayer,
  values,
  onChangeFilter,
  onApplyPreset,
  onResetEffects,
  dropShadow,
  onChangeDropShadow,
  border,
  onChangeBorder,
}) => {
  if (!hasSelectedLayer) {
    return (
      <div className="rounded-lg border border-dashed border-slate-200 p-4 text-xs text-slate-600 dark:border-slate-800 dark:text-slate-400">
        Select a layer to apply creative filters, presets, drop shadows, or borders.
      </div>
    );
  }

  return (
    <div className="flex max-h-[30rem] flex-col gap-3 overflow-y-auto pr-0.5">
      {/* Presets */}
      {canApplyPixelEffects && (
        <section className="rounded-lg border border-slate-200 bg-white p-2.5 dark:border-slate-800 dark:bg-slate-950">
          <div className="mb-2 flex items-center justify-between">
            <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Look Presets
            </h3>
            <button
              type="button"
              onClick={onResetEffects}
              className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2 py-0.5 text-[11px] text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              <RotateCcw className="h-3 w-3" aria-hidden="true" />
              Reset effects
            </button>
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {PHOTO_EFFECT_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => onApplyPreset(preset.id)}
                className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1.5 text-left text-xs font-medium text-slate-700 hover:border-blue-400 hover:bg-blue-50/50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-blue-600 dark:hover:bg-blue-950/40"
              >
                {preset.label}
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Pixel Effects */}
      {canApplyPixelEffects && (
        <section className="rounded-lg border border-slate-200 bg-white p-2.5 dark:border-slate-800 dark:bg-slate-950">
          <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Blur, Stylize &amp; Film
          </h3>
          <div className="flex flex-col gap-2">
            {(
              [
                { key: 'blur', label: 'Gaussian Blur', min: 0, max: 24, unit: 'px' },
                { key: 'motionBlur', label: 'Motion Blur', min: 0, max: 30, unit: 'px' },
                { key: 'motionBlurAngle', label: 'Motion Angle', min: 0, max: 360, unit: '°' },
                { key: 'vignette', label: 'Vignette', min: 0, max: 100, unit: '%' },
                { key: 'filmGrain', label: 'Film Grain', min: 0, max: 100, unit: '%' },
                { key: 'pixelate', label: 'Pixelate', min: 0, max: 40, unit: 'px' },
                { key: 'posterize', label: 'Posterize Levels', min: 0, max: 16, unit: '' },
                { key: 'sepia', label: 'Sepia', min: 0, max: 100, unit: '%' },
                { key: 'backgroundBlur', label: 'Background Focus Blur', min: 0, max: 20, unit: 'px' },
                { key: 'backgroundBlurFocus', label: 'Focus Radius', min: 15, max: 85, unit: '%' },
              ] as const
            ).map((item) => (
              <div key={item.key} className="flex flex-col gap-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-700 dark:text-slate-300">{item.label}</span>
                  <span className="font-mono text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                    {values[item.key]}{item.unit}
                  </span>
                </div>
                <input
                  type="range"
                  aria-label={item.label}
                  min={item.min}
                  max={item.max}
                  value={values[item.key]}
                  onChange={(event) => onChangeFilter(item.key, Number(event.target.value))}
                  className="h-1.5 w-full cursor-pointer accent-blue-600"
                />
              </div>
            ))}

            {/* Duotone */}
            <div className="mt-1 rounded-md border border-slate-200 bg-slate-50/70 p-2 dark:border-slate-800 dark:bg-slate-900/50">
              <label className="flex items-center justify-between text-xs font-medium text-slate-800 dark:text-slate-200">
                <span>Duotone</span>
                <input
                  type="checkbox"
                  checked={values.duotoneEnabled}
                  onChange={(event) => onChangeFilter('duotoneEnabled', event.target.checked)}
                  className="h-3.5 w-3.5 accent-blue-600"
                />
              </label>
              {values.duotoneEnabled && (
                <div className="mt-2 flex items-center gap-3">
                  <label className="flex items-center gap-1.5 text-[11px] text-slate-600 dark:text-slate-400">
                    Shadows
                    <input
                      type="color"
                      aria-label="Duotone shadow color"
                      value={values.duotoneDark}
                      onChange={(event) => onChangeFilter('duotoneDark', event.target.value)}
                      className="h-6 w-8 cursor-pointer rounded border border-slate-300 bg-transparent dark:border-slate-700"
                    />
                  </label>
                  <label className="flex items-center gap-1.5 text-[11px] text-slate-600 dark:text-slate-400">
                    Highlights
                    <input
                      type="color"
                      aria-label="Duotone highlight color"
                      value={values.duotoneLight}
                      onChange={(event) => onChangeFilter('duotoneLight', event.target.value)}
                      className="h-6 w-8 cursor-pointer rounded border border-slate-300 bg-transparent dark:border-slate-700"
                    />
                  </label>
                </div>
              )}
            </div>

            {/* Color Pop */}
            <div className="rounded-md border border-slate-200 bg-slate-50/70 p-2 dark:border-slate-800 dark:bg-slate-900/50">
              <label className="flex items-center justify-between text-xs font-medium text-slate-800 dark:text-slate-200">
                <span>Color Pop (Selective Color)</span>
                <input
                  type="checkbox"
                  checked={values.colorPopEnabled}
                  onChange={(event) => onChangeFilter('colorPopEnabled', event.target.checked)}
                  className="h-3.5 w-3.5 accent-blue-600"
                />
              </label>
              {values.colorPopEnabled && (
                <div className="mt-2 space-y-2">
                  <div className="flex flex-col gap-0.5">
                    <div className="flex justify-between text-[11px] text-slate-600 dark:text-slate-400">
                      <span>Target Hue</span>
                      <span className="font-mono tabular-nums">{values.colorPopHue}°</span>
                    </div>
                    <input
                      type="range"
                      aria-label="Color Pop target hue"
                      min={0}
                      max={360}
                      value={values.colorPopHue}
                      onChange={(event) => onChangeFilter('colorPopHue', Number(event.target.value))}
                      className="h-1.5 w-full accent-blue-600"
                    />
                  </div>
                  <div className="flex flex-col gap-0.5">
                    <div className="flex justify-between text-[11px] text-slate-600 dark:text-slate-400">
                      <span>Tolerance</span>
                      <span className="font-mono tabular-nums">{values.colorPopTolerance}°</span>
                    </div>
                    <input
                      type="range"
                      aria-label="Color Pop tolerance"
                      min={5}
                      max={90}
                      value={values.colorPopTolerance}
                      onChange={(event) => onChangeFilter('colorPopTolerance', Number(event.target.value))}
                      className="h-1.5 w-full accent-blue-600"
                    />
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>
      )}

      {/* Object Drop Shadow */}
      <section className="rounded-lg border border-slate-200 bg-white p-2.5 dark:border-slate-800 dark:bg-slate-950">
        <label className="flex items-center justify-between text-xs font-semibold text-slate-800 dark:text-slate-200">
          <span>Drop Shadow</span>
          <input
            type="checkbox"
            aria-label="Enable drop shadow"
            checked={dropShadow.enabled}
            onChange={(event) => onChangeDropShadow({ enabled: event.target.checked })}
            className="h-3.5 w-3.5 accent-blue-600"
          />
        </label>
        {dropShadow.enabled && (
          <div className="mt-2.5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs text-slate-600 dark:text-slate-400">Shadow Color</span>
              <input
                type="color"
                aria-label="Shadow color"
                value={dropShadow.color}
                onChange={(event) => onChangeDropShadow({ color: event.target.value })}
                className="h-6 w-8 cursor-pointer rounded border border-slate-300 bg-transparent dark:border-slate-700"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <label className="flex flex-col gap-0.5 text-[11px] text-slate-600 dark:text-slate-400">
                <span>Blur ({dropShadow.blur}px)</span>
                <input
                  type="range"
                  aria-label="Shadow blur"
                  min={0}
                  max={80}
                  value={dropShadow.blur}
                  onChange={(event) => onChangeDropShadow({ blur: Number(event.target.value) })}
                  className="accent-blue-600"
                />
              </label>
              <label className="flex flex-col gap-0.5 text-[11px] text-slate-600 dark:text-slate-400">
                <span>Opacity ({Math.round(dropShadow.opacity * 100)}%)</span>
                <input
                  type="range"
                  aria-label="Shadow opacity"
                  min={5}
                  max={100}
                  value={Math.round(dropShadow.opacity * 100)}
                  onChange={(event) => onChangeDropShadow({ opacity: Number(event.target.value) / 100 })}
                  className="accent-blue-600"
                />
              </label>
              <label className="flex flex-col gap-0.5 text-[11px] text-slate-600 dark:text-slate-400">
                <span>Offset X ({dropShadow.offsetX}px)</span>
                <input
                  type="range"
                  aria-label="Shadow offset X"
                  min={-60}
                  max={60}
                  value={dropShadow.offsetX}
                  onChange={(event) => onChangeDropShadow({ offsetX: Number(event.target.value) })}
                  className="accent-blue-600"
                />
              </label>
              <label className="flex flex-col gap-0.5 text-[11px] text-slate-600 dark:text-slate-400">
                <span>Offset Y ({dropShadow.offsetY}px)</span>
                <input
                  type="range"
                  aria-label="Shadow offset Y"
                  min={-60}
                  max={60}
                  value={dropShadow.offsetY}
                  onChange={(event) => onChangeDropShadow({ offsetY: Number(event.target.value) })}
                  className="accent-blue-600"
                />
              </label>
            </div>
          </div>
        )}
      </section>

      {/* Border & Frame Effects */}
      {canApplyPixelEffects && (
        <section className="rounded-lg border border-slate-200 bg-white p-2.5 dark:border-slate-800 dark:bg-slate-950">
          <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Border &amp; Frame
          </h3>
          <div className="space-y-2">
            <select
              aria-label="Border frame style"
              value={border.style}
              onChange={(event) => onChangeBorder({
                style: event.target.value as PhotoBorderStyle,
                width: event.target.value === 'none' ? 0 : Math.max(border.width, 16),
              })}
              className="w-full rounded-md border border-slate-200 bg-white px-2 py-1 text-xs text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              <option value="none">No Border</option>
              <option value="solid">Solid Frame</option>
              <option value="double">Double Gallery Frame</option>
              <option value="polaroid">Polaroid Matte</option>
              <option value="rounded">Rounded Corners</option>
            </select>

            {border.style !== 'none' && (
              <>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs text-slate-600 dark:text-slate-400">Frame Color</span>
                  <input
                    type="color"
                    aria-label="Frame color"
                    value={border.color}
                    onChange={(event) => onChangeBorder({ color: event.target.value })}
                    className="h-6 w-8 cursor-pointer rounded border border-slate-300 bg-transparent dark:border-slate-700"
                  />
                </div>
                <label className="flex flex-col gap-0.5 text-[11px] text-slate-600 dark:text-slate-400">
                  <div className="flex justify-between">
                    <span>Thickness</span>
                    <span className="font-mono tabular-nums">{border.width}px</span>
                  </div>
                  <input
                    type="range"
                    aria-label="Border width"
                    min={0}
                    max={120}
                    value={border.width}
                    onChange={(event) => onChangeBorder({ width: Number(event.target.value) })}
                    className="accent-blue-600"
                  />
                </label>
                {border.style === 'rounded' && (
                  <label className="flex flex-col gap-0.5 text-[11px] text-slate-600 dark:text-slate-400">
                    <div className="flex justify-between">
                      <span>Corner Radius</span>
                      <span className="font-mono tabular-nums">{border.radius}px</span>
                    </div>
                    <input
                      type="range"
                      aria-label="Corner radius"
                      min={0}
                      max={200}
                      value={border.radius}
                      onChange={(event) => onChangeBorder({ radius: Number(event.target.value) })}
                      className="accent-blue-600"
                    />
                  </label>
                )}
              </>
            )}
          </div>
        </section>
      )}
    </div>
  );
};
