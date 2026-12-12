import React, { useState } from 'react';
import {
  Check,
  Crop,
  FlipHorizontal,
  FlipVertical,
  Link2,
  Link2Off,
  RotateCcw,
  RotateCw,
} from 'lucide-react';
import {
  CROP_ASPECT_PRESETS,
  type CropAspectPresetId,
  type CropSelectionBox,
} from './types';

interface PhotoEditorCropTransformPanelProps {
  canvasWidth: number;
  canvasHeight: number;
  originalCanvasWidth: number;
  originalCanvasHeight: number;
  backgroundColor: string;
  onChangeBackgroundColor: (color: string) => void;
  cropActive: boolean;
  cropAspectId: CropAspectPresetId;
  customRatioW: number;
  customRatioH: number;
  cropBox: CropSelectionBox;
  onStartCrop: () => void;
  onCancelCrop: () => void;
  onChangeCropAspect: (aspectId: CropAspectPresetId, customW?: number, customH?: number) => void;
  onChangeCropBox: (patch: Partial<CropSelectionBox>) => void;
  onApplyCrop: () => void;
  hasSelectedLayer: boolean;
  layerAngle: number;
  layerSkewX: number;
  layerSkewY: number;
  onRotateLayer: (angle: number) => void;
  onFlipLayer: (axis: 'x' | 'y') => void;
  onChangePerspective: (patch: { skewX?: number; skewY?: number }) => void;
  onResizeCanvas: (width: number, height: number, scaleContent: boolean) => void;
}

export const PhotoEditorCropTransformPanel: React.FC<PhotoEditorCropTransformPanelProps> = ({
  canvasWidth,
  canvasHeight,
  originalCanvasWidth,
  originalCanvasHeight,
  backgroundColor,
  onChangeBackgroundColor,
  cropActive,
  cropAspectId,
  customRatioW,
  customRatioH,
  cropBox,
  onStartCrop,
  onCancelCrop,
  onChangeCropAspect,
  onChangeCropBox,
  onApplyCrop,
  hasSelectedLayer,
  layerAngle,
  layerSkewX,
  layerSkewY,
  onRotateLayer,
  onFlipLayer,
  onChangePerspective,
  onResizeCanvas,
}) => {
  const [resizeUnit, setResizeUnit] = useState<'px' | 'percent'>('px');
  const [resizeDraft, setResizeDraft] = useState<{
    baseW: number;
    baseH: number;
    width: number;
    height: number;
  } | null>(null);
  const [resizePercent, setResizePercent] = useState(100);
  const [lockAspect, setLockAspect] = useState(true);
  const [scaleLayers, setScaleLayers] = useState(true);

  const resizeWidth = resizeDraft && resizeDraft.baseW === canvasWidth && resizeDraft.baseH === canvasHeight
    ? resizeDraft.width
    : canvasWidth;
  const resizeHeight = resizeDraft && resizeDraft.baseW === canvasWidth && resizeDraft.baseH === canvasHeight
    ? resizeDraft.height
    : canvasHeight;

  const handleWidthChange = (nextW: number) => {
    const safeW = Math.max(1, Math.round(nextW));
    const safeH = lockAspect && canvasWidth > 0
      ? Math.max(1, Math.round((safeW / canvasWidth) * canvasHeight))
      : resizeHeight;
    setResizeDraft({ baseW: canvasWidth, baseH: canvasHeight, width: safeW, height: safeH });
  };

  const handleHeightChange = (nextH: number) => {
    const safeH = Math.max(1, Math.round(nextH));
    const safeW = lockAspect && canvasHeight > 0
      ? Math.max(1, Math.round((safeH / canvasHeight) * canvasWidth))
      : resizeWidth;
    setResizeDraft({ baseW: canvasWidth, baseH: canvasHeight, width: safeW, height: safeH });
  };

  const computedOutputW = resizeUnit === 'percent'
    ? Math.max(1, Math.round((canvasWidth * resizePercent) / 100))
    : resizeWidth;
  const computedOutputH = resizeUnit === 'percent'
    ? Math.max(1, Math.round((canvasHeight * resizePercent) / 100))
    : resizeHeight;

  return (
    <div className="flex max-h-[30rem] flex-col gap-3 overflow-y-auto pr-0.5">
      {/* Crop Section */}
      <section className="rounded-lg border border-slate-200 bg-white p-2.5 dark:border-slate-800 dark:bg-slate-950">
        <div className="mb-2 flex items-center justify-between">
          <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Crop Canvas
          </h3>
          {!cropActive ? (
            <button
              type="button"
              onClick={onStartCrop}
              className="inline-flex items-center gap-1 rounded-md bg-blue-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-blue-700"
            >
              <Crop className="h-3.5 w-3.5" aria-hidden="true" />
              Start crop
            </button>
          ) : (
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={onApplyCrop}
                className="inline-flex items-center gap-1 rounded-md bg-blue-600 px-2 py-1 text-xs font-medium text-white hover:bg-blue-700"
              >
                <Check className="h-3 w-3" aria-hidden="true" />
                Apply crop
              </button>
              <button
                type="button"
                onClick={onCancelCrop}
                className="rounded-md border border-slate-200 bg-white px-2 py-1 text-xs text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
              >
                Cancel
              </button>
            </div>
          )}
        </div>

        <div className="grid grid-cols-4 gap-1">
          {CROP_ASPECT_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => onChangeCropAspect(preset.id)}
              className={`rounded border px-1.5 py-1 text-[11px] font-medium ${
                cropAspectId === preset.id
                  ? 'border-blue-500 bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                  : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
              }`}
            >
              {preset.label}
            </button>
          ))}
        </div>

        {cropAspectId === 'custom' && (
          <div className="mt-2 grid grid-cols-2 gap-2">
            <label className="flex flex-col gap-0.5 text-[11px] text-slate-600 dark:text-slate-400">
              Ratio W
              <input
                type="number"
                aria-label="Custom crop ratio width"
                min={1}
                max={100}
                value={customRatioW}
                onChange={(event) => onChangeCropAspect('custom', Math.max(1, Number(event.target.value) || 1), customRatioH)}
                className="rounded border border-slate-200 bg-white px-2 py-1 font-mono text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
            </label>
            <label className="flex flex-col gap-0.5 text-[11px] text-slate-600 dark:text-slate-400">
              Ratio H
              <input
                type="number"
                aria-label="Custom crop ratio height"
                min={1}
                max={100}
                value={customRatioH}
                onChange={(event) => onChangeCropAspect('custom', customRatioW, Math.max(1, Number(event.target.value) || 1))}
                className="rounded border border-slate-200 bg-white px-2 py-1 font-mono text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
            </label>
          </div>
        )}

        {cropActive && (
          <div className="mt-2 grid grid-cols-2 gap-2">
            <label className="flex flex-col gap-0.5 text-[11px] text-slate-600 dark:text-slate-400">
              X (px)
              <input
                type="number"
                aria-label="Crop X"
                min={0}
                max={Math.max(0, canvasWidth - 1)}
                value={Math.round(cropBox.x)}
                onChange={(event) => onChangeCropBox({ x: Math.max(0, Number(event.target.value) || 0) })}
                className="rounded border border-slate-200 bg-white px-2 py-1 font-mono text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
            </label>
            <label className="flex flex-col gap-0.5 text-[11px] text-slate-600 dark:text-slate-400">
              Y (px)
              <input
                type="number"
                aria-label="Crop Y"
                min={0}
                max={Math.max(0, canvasHeight - 1)}
                value={Math.round(cropBox.y)}
                onChange={(event) => onChangeCropBox({ y: Math.max(0, Number(event.target.value) || 0) })}
                className="rounded border border-slate-200 bg-white px-2 py-1 font-mono text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
            </label>
            <label className="flex flex-col gap-0.5 text-[11px] text-slate-600 dark:text-slate-400">
              Width (px)
              <input
                type="number"
                aria-label="Crop width"
                min={16}
                max={canvasWidth}
                value={Math.round(cropBox.width)}
                onChange={(event) => onChangeCropBox({ width: Math.max(16, Number(event.target.value) || 16) })}
                className="rounded border border-slate-200 bg-white px-2 py-1 font-mono text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
            </label>
            <label className="flex flex-col gap-0.5 text-[11px] text-slate-600 dark:text-slate-400">
              Height (px)
              <input
                type="number"
                aria-label="Crop height"
                min={16}
                max={canvasHeight}
                value={Math.round(cropBox.height)}
                onChange={(event) => onChangeCropBox({ height: Math.max(16, Number(event.target.value) || 16) })}
                className="rounded border border-slate-200 bg-white px-2 py-1 font-mono text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
            </label>
          </div>
        )}
      </section>

      {/* Layer Rotate, Straighten, Flip & Perspective */}
      <section className="rounded-lg border border-slate-200 bg-white p-2.5 dark:border-slate-800 dark:bg-slate-950">
        <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          Rotate, Flip &amp; Perspective Tilt
        </h3>
        {!hasSelectedLayer ? (
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Select a layer to rotate, straighten, flip, or correct perspective tilt.
          </p>
        ) : (
          <div className="space-y-2.5">
            <div className="grid grid-cols-4 gap-1">
              <button
                type="button"
                aria-label="Rotate left 90 degrees"
                onClick={() => onRotateLayer((layerAngle - 90 + 360) % 360)}
                className="inline-flex items-center justify-center gap-1 rounded border border-slate-200 bg-slate-50 px-1.5 py-1 text-[11px] text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              >
                <RotateCcw className="h-3 w-3" aria-hidden="true" />
                -90°
              </button>
              <button
                type="button"
                aria-label="Rotate right 90 degrees"
                onClick={() => onRotateLayer((layerAngle + 90) % 360)}
                className="inline-flex items-center justify-center gap-1 rounded border border-slate-200 bg-slate-50 px-1.5 py-1 text-[11px] text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              >
                <RotateCw className="h-3 w-3" aria-hidden="true" />
                +90°
              </button>
              <button
                type="button"
                aria-label="Flip horizontal"
                onClick={() => onFlipLayer('x')}
                className="inline-flex items-center justify-center gap-1 rounded border border-slate-200 bg-slate-50 px-1.5 py-1 text-[11px] text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              >
                <FlipHorizontal className="h-3 w-3" aria-hidden="true" />
                Flip H
              </button>
              <button
                type="button"
                aria-label="Flip vertical"
                onClick={() => onFlipLayer('y')}
                className="inline-flex items-center justify-center gap-1 rounded border border-slate-200 bg-slate-50 px-1.5 py-1 text-[11px] text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              >
                <FlipVertical className="h-3 w-3" aria-hidden="true" />
                Flip V
              </button>
            </div>

            <div className="flex flex-col gap-1">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-700 dark:text-slate-300">Exact Angle / Straighten</span>
                <input
                  type="number"
                  aria-label="Rotation degrees"
                  min={-360}
                  max={360}
                  value={Math.round(layerAngle)}
                  onChange={(event) => onRotateLayer(Number(event.target.value) || 0)}
                  className="w-16 rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-right font-mono text-[11px] tabular-nums dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                />
              </div>
              <input
                type="range"
                aria-label="Straighten slider"
                min={-45}
                max={45}
                step={0.5}
                value={Math.max(-45, Math.min(45, layerAngle > 180 ? layerAngle - 360 : layerAngle))}
                onChange={(event) => onRotateLayer(Number(event.target.value))}
                className="h-1.5 w-full accent-blue-600"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <label className="flex flex-col gap-0.5 text-[11px] text-slate-600 dark:text-slate-400">
                <div className="flex justify-between">
                  <span>Tilt X (Skew)</span>
                  <span className="font-mono tabular-nums">{Math.round(layerSkewX)}°</span>
                </div>
                <input
                  type="range"
                  aria-label="Perspective skew X"
                  min={-45}
                  max={45}
                  value={layerSkewX}
                  onChange={(event) => onChangePerspective({ skewX: Number(event.target.value) })}
                  className="accent-blue-600"
                />
              </label>
              <label className="flex flex-col gap-0.5 text-[11px] text-slate-600 dark:text-slate-400">
                <div className="flex justify-between">
                  <span>Tilt Y (Skew)</span>
                  <span className="font-mono tabular-nums">{Math.round(layerSkewY)}°</span>
                </div>
                <input
                  type="range"
                  aria-label="Perspective skew Y"
                  min={-45}
                  max={45}
                  value={layerSkewY}
                  onChange={(event) => onChangePerspective({ skewY: Number(event.target.value) })}
                  className="accent-blue-600"
                />
              </label>
            </div>
          </div>
        )}
      </section>

      {/* Canvas Size, Extension & Background */}
      <section className="rounded-lg border border-slate-200 bg-white p-2.5 dark:border-slate-800 dark:bg-slate-950">
        <div className="mb-2 flex items-center justify-between">
          <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Canvas Resize &amp; Background
          </h3>
          <div className="inline-flex rounded border border-slate-200 bg-slate-100 p-0.5 text-[11px] dark:border-slate-700 dark:bg-slate-900">
            <button
              type="button"
              onClick={() => setResizeUnit('px')}
              className={`rounded px-1.5 py-0.5 ${resizeUnit === 'px' ? 'bg-white font-medium text-slate-900 dark:bg-slate-800 dark:text-slate-100' : 'text-slate-500'}`}
            >
              px
            </button>
            <button
              type="button"
              onClick={() => setResizeUnit('percent')}
              className={`rounded px-1.5 py-0.5 ${resizeUnit === 'percent' ? 'bg-white font-medium text-slate-900 dark:bg-slate-800 dark:text-slate-100' : 'text-slate-500'}`}
            >
              %
            </button>
          </div>
        </div>

        <div className="mb-2 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
          <span>Original: <strong className="font-mono tabular-nums text-slate-700 dark:text-slate-300">{originalCanvasWidth}×{originalCanvasHeight}</strong></span>
          <span>Output: <strong className="font-mono tabular-nums text-slate-700 dark:text-slate-300">{computedOutputW}×{computedOutputH}</strong></span>
        </div>

        {resizeUnit === 'px' ? (
          <div className="flex items-end gap-1.5">
            <label className="flex flex-1 flex-col gap-0.5 text-[11px] text-slate-600 dark:text-slate-400">
              Width
              <input
                type="number"
                aria-label="Canvas width"
                min={16}
                max={8192}
                value={resizeWidth}
                onChange={(event) => handleWidthChange(Number(event.target.value) || 1)}
                className="rounded border border-slate-200 bg-white px-2 py-1 font-mono text-xs tabular-nums dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
            </label>
            <button
              type="button"
              aria-label={lockAspect ? 'Unlock aspect ratio' : 'Lock aspect ratio'}
              aria-pressed={lockAspect}
              onClick={() => setLockAspect((prev) => !prev)}
              className="mb-0.5 rounded border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              {lockAspect ? <Link2 className="h-3.5 w-3.5" aria-hidden="true" /> : <Link2Off className="h-3.5 w-3.5" aria-hidden="true" />}
            </button>
            <label className="flex flex-1 flex-col gap-0.5 text-[11px] text-slate-600 dark:text-slate-400">
              Height
              <input
                type="number"
                aria-label="Canvas height"
                min={16}
                max={8192}
                value={resizeHeight}
                onChange={(event) => handleHeightChange(Number(event.target.value) || 1)}
                className="rounded border border-slate-200 bg-white px-2 py-1 font-mono text-xs tabular-nums dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
            </label>
          </div>
        ) : (
          <label className="flex flex-col gap-1 text-[11px] text-slate-600 dark:text-slate-400">
            <div className="flex justify-between">
              <span>Scale Percentage</span>
              <span className="font-mono tabular-nums">{resizePercent}%</span>
            </div>
            <input
              type="range"
              aria-label="Canvas scale percentage"
              min={10}
              max={300}
              value={resizePercent}
              onChange={(event) => setResizePercent(Number(event.target.value))}
              className="accent-blue-600"
            />
          </label>
        )}

        <label className="mt-2 flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
          <input
            type="checkbox"
            checked={scaleLayers}
            onChange={(event) => setScaleLayers(event.target.checked)}
            className="h-3.5 w-3.5 accent-blue-600"
          />
          Scale existing layers proportionally (uncheck to extend canvas)
        </label>

        <button
          type="button"
          onClick={() => onResizeCanvas(computedOutputW, computedOutputH, scaleLayers)}
          className="mt-2 w-full rounded-md bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-slate-200"
        >
          Apply canvas dimensions
        </button>

        {/* Background fill */}
        <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-slate-200 pt-2.5 dark:border-slate-800">
          <span className="text-xs text-slate-600 dark:text-slate-400">Canvas background</span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onChangeBackgroundColor('transparent')}
              className={`rounded border px-2 py-1 text-[11px] ${
                backgroundColor === 'transparent'
                  ? 'border-blue-500 bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                  : 'border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-300'
              }`}
            >
              Transparent
            </button>
            <input
              type="color"
              aria-label="Canvas background color"
              value={backgroundColor === 'transparent' ? '#ffffff' : backgroundColor}
              onChange={(event) => onChangeBackgroundColor(event.target.value)}
              className="h-6 w-7 cursor-pointer rounded border border-slate-300 bg-transparent dark:border-slate-700"
            />
          </div>
        </div>
      </section>
    </div>
  );
};
