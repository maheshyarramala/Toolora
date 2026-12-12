import React from 'react';
import { Eye, RotateCcw } from 'lucide-react';
import { DEFAULT_IMAGE_FILTERS, type ImageFilterConfig } from '../../../services/image/imageFilters';

interface NumericSliderSpec {
  key: keyof ImageFilterConfig;
  label: string;
  min: number;
  max: number;
  step?: number;
  unit?: string;
}

const ADJUSTMENT_GROUPS: ReadonlyArray<{
  title: string;
  controls: readonly NumericSliderSpec[];
}> = [
  {
    title: 'Light & Tone',
    controls: [
      { key: 'exposure', label: 'Exposure', min: -100, max: 100 },
      { key: 'brightness', label: 'Brightness', min: -100, max: 100 },
      { key: 'contrast', label: 'Contrast', min: -100, max: 100 },
      { key: 'highlights', label: 'Highlights', min: -100, max: 100 },
      { key: 'shadows', label: 'Shadows', min: -100, max: 100 },
      { key: 'whites', label: 'Whites', min: -100, max: 100 },
      { key: 'blacks', label: 'Blacks', min: -100, max: 100 },
      { key: 'gamma', label: 'Gamma', min: -100, max: 100 },
    ],
  },
  {
    title: 'Color & Balance',
    controls: [
      { key: 'saturation', label: 'Saturation', min: -100, max: 100 },
      { key: 'vibrance', label: 'Vibrance', min: -100, max: 100 },
      { key: 'warmth', label: 'Temperature', min: -100, max: 100 },
      { key: 'tint', label: 'Tint', min: -100, max: 100 },
      { key: 'hue', label: 'Hue', min: -180, max: 180, unit: '°' },
      { key: 'colorBalanceR', label: 'Red Balance', min: -100, max: 100 },
      { key: 'colorBalanceG', label: 'Green Balance', min: -100, max: 100 },
      { key: 'colorBalanceB', label: 'Blue Balance', min: -100, max: 100 },
      { key: 'grayscale', label: 'Grayscale', min: 0, max: 100, unit: '%' },
      { key: 'blackAndWhite', label: 'Black & White', min: 0, max: 100, unit: '%' },
    ],
  },
  {
    title: 'Detail & Noise',
    controls: [
      { key: 'sharpen', label: 'Sharpness', min: 0, max: 100 },
      { key: 'clarity', label: 'Clarity', min: -100, max: 100 },
      { key: 'noiseReduction', label: 'Noise Reduction', min: 0, max: 100 },
    ],
  },
];

interface PhotoEditorAdjustmentsPanelProps {
  canAdjust: boolean;
  targetLabel: string;
  isAdjustmentLayer: boolean;
  values: ImageFilterConfig;
  onChangeControl: (key: keyof ImageFilterConfig, value: number) => void;
  onResetAll: () => void;
  showBeforeAfter: boolean;
  onToggleBeforeAfter: () => void;
}

export const PhotoEditorAdjustmentsPanel: React.FC<PhotoEditorAdjustmentsPanelProps> = ({
  canAdjust,
  targetLabel,
  isAdjustmentLayer,
  values,
  onChangeControl,
  onResetAll,
  showBeforeAfter,
  onToggleBeforeAfter,
}) => {
  if (!canAdjust) {
    return (
      <div className="rounded-lg border border-dashed border-slate-200 p-4 text-xs text-slate-600 dark:border-slate-800 dark:text-slate-400">
        Select an image layer or an adjustment layer to edit non-destructive light, color, and detail adjustments.
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50/80 px-2.5 py-2 dark:border-slate-800 dark:bg-slate-900/60">
        <div className="min-w-0">
          <div className="truncate text-xs font-semibold text-slate-800 dark:text-slate-100">
            {targetLabel}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400">
            {isAdjustmentLayer
              ? 'Adjustment layer — affects image layers below'
              : 'Non-destructive layer adjustments'}
          </div>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            aria-pressed={showBeforeAfter}
            onClick={onToggleBeforeAfter}
            title="Compare before and after"
            className={`inline-flex items-center gap-1 rounded border px-2 py-1 text-[11px] font-medium whitespace-nowrap shrink-0 ${
              showBeforeAfter
                ? 'border-amber-500 bg-amber-50 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
            }`}
          >
            <Eye className="h-3 w-3" aria-hidden="true" />
            Compare
          </button>
          <button
            type="button"
            onClick={onResetAll}
            className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <RotateCcw className="h-3 w-3" aria-hidden="true" />
            Reset all
          </button>
        </div>
      </div>

      <div className="flex max-h-[28rem] flex-col gap-3 overflow-y-auto pr-0.5">
        {ADJUSTMENT_GROUPS.map((group) => (
          <section
            key={group.title}
            className="rounded-lg border border-slate-200 bg-white p-2.5 dark:border-slate-800 dark:bg-slate-950"
          >
            <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {group.title}
            </h3>
            <div className="flex flex-col gap-2">
              {group.controls.map((control) => {
                const rawVal = values[control.key];
                const numVal = typeof rawVal === 'number' ? rawVal : 0;
                const defaultVal = DEFAULT_IMAGE_FILTERS[control.key];
                const isModified = numVal !== defaultVal;

                return (
                  <div key={control.key} className="flex flex-col gap-1">
                    <div className="flex items-center justify-between gap-2">
                      <label
                        htmlFor={`adj-num-${control.key}`}
                        className="text-xs font-medium text-slate-700 dark:text-slate-300"
                      >
                        {control.label}
                      </label>
                      <div className="flex items-center gap-1">
                        <input
                          id={`adj-num-${control.key}`}
                          type="number"
                          aria-label={`${control.label} value`}
                          min={control.min}
                          max={control.max}
                          step={control.step ?? 1}
                          value={numVal}
                          onChange={(event) => {
                            const parsed = Number(event.target.value);
                            if (Number.isFinite(parsed)) {
                              const clamped = Math.max(control.min, Math.min(control.max, parsed));
                              onChangeControl(control.key, clamped);
                            }
                          }}
                          className="w-14 rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-right font-mono text-[11px] tabular-nums text-slate-800 focus:border-blue-500 focus:bg-white focus:text-slate-900 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:focus:border-blue-400 dark:focus:bg-slate-950 dark:focus:text-slate-100"
                        />
                        {isModified && (
                          <button
                            type="button"
                            aria-label={`Reset ${control.label}`}
                            title={`Reset ${control.label}`}
                            onClick={() => onChangeControl(control.key, typeof defaultVal === 'number' ? defaultVal : 0)}
                            className="rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                          >
                            <RotateCcw className="h-3 w-3" aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    </div>
                    <input
                      type="range"
                      aria-label={control.label}
                      min={control.min}
                      max={control.max}
                      step={control.step ?? 1}
                      value={numVal}
                      onChange={(event) => onChangeControl(control.key, Number(event.target.value))}
                      className="h-1.5 w-full cursor-pointer accent-blue-600"
                    />
                  </div>
                );
              })}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
};
