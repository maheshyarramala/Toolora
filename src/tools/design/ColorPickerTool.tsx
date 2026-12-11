import { Download, Pipette } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { CopyTokenButton, DesignHistoryBar } from '../../components/design/DesignShared';
import { ToolWorkspace } from '../../components/engine/ToolWorkspace';
import { useHistoryState } from '../../hooks/useHistoryState';
import {
  buildPaletteSvg,
  clamp,
  formatHslString,
  formatHsvString,
  formatRgbString,
  generateTintShadeScale,
  hsvaToRgba,
  parseColorString,
  rgbaToHex,
  rgbaToHsva,
  type HsvaColor,
} from '../../services/design/colorService';
import { downloadBlob } from '../../services/fileService';
import type { ToolDefinition } from '../../types/tool';

const INITIAL_HSVA: HsvaColor = { h: 243, s: 75, v: 90, a: 1 };

declare global {
  interface Window {
    EyeDropper?: new () => { open: () => Promise<{ sRGBHex: string }> };
  }
}

export default function ColorPickerTool({ tool }: { tool: ToolDefinition }) {
  const { state: hsva, set: setHsva, undo, redo, reset, canUndo, canRedo } =
    useHistoryState<HsvaColor>(INITIAL_HSVA);
  const [hexInput, setHexInput] = useState(() => rgbaToHex(hsvaToRgba(INITIAL_HSVA)));
  const [recentHexes, setRecentHexes] = useState<string[]>(['#4F46E5', '#0EA5E9', '#10B981', '#F59E0B']);
  const [dragging, setDragging] = useState(false);
  const [eyeDropperError, setEyeDropperError] = useState<string | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const rgba = useMemo(() => hsvaToRgba(hsva), [hsva]);
  const hex6 = useMemo(() => rgbaToHex(rgba, false), [rgba]);
  const hex8 = useMemo(() => rgbaToHex(rgba, true), [rgba]);
  const rgbStr = useMemo(() => formatRgbString(rgba), [rgba]);
  const hslStr = useMemo(() => formatHslString(rgba), [rgba]);
  const hsvStr = useMemo(() => formatHsvString(rgba), [rgba]);
  const shades = useMemo(() => generateTintShadeScale(rgba), [rgba]);

  const supportsEyeDropper = typeof window !== 'undefined' && typeof window.EyeDropper === 'function';

  // Render interactive 2D Saturation / Value spectrum canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    const pureHue = rgbaToHex(hsvaToRgba({ h: hsva.h, s: 100, v: 100, a: 1 }));
    ctx.fillStyle = pureHue;
    ctx.fillRect(0, 0, w, h);

    const whiteGrad = ctx.createLinearGradient(0, 0, w, 0);
    whiteGrad.addColorStop(0, 'rgba(255,255,255,1)');
    whiteGrad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = whiteGrad;
    ctx.fillRect(0, 0, w, h);

    const blackGrad = ctx.createLinearGradient(0, 0, 0, h);
    blackGrad.addColorStop(0, 'rgba(0,0,0,0)');
    blackGrad.addColorStop(1, 'rgba(0,0,0,1)');
    ctx.fillStyle = blackGrad;
    ctx.fillRect(0, 0, w, h);
  }, [hsva.h]);

  const commitColor = (next: HsvaColor) => {
    setHsva(next);
    const nextHex = rgbaToHex(hsvaToRgba(next), false);
    setHexInput(nextHex);
    setRecentHexes((prev) => [nextHex, ...prev.filter((c) => c !== nextHex)].slice(0, 8));
  };

  const pickFromCanvasClientPoint = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const xRatio = clamp((clientX - rect.left) / rect.width, 0, 1);
    const yRatio = clamp((clientY - rect.top) / rect.height, 0, 1);
    const next: HsvaColor = {
      ...hsva,
      s: Math.round(xRatio * 100),
      v: Math.round((1 - yRatio) * 100),
    };
    setHsva(next);
    setHexInput(rgbaToHex(hsvaToRgba(next), false));
  };

  const handleHexChange = (val: string) => {
    setHexInput(val);
    const parsed = parseColorString(val);
    if (parsed) {
      setHsva(rgbaToHsva(parsed));
    }
  };

  const handleEyeDropper = async () => {
    if (!window.EyeDropper) return;
    setEyeDropperError(null);
    try {
      const dropper = new window.EyeDropper();
      const picked = await dropper.open();
      const parsed = parseColorString(picked.sRGBHex);
      if (parsed) {
        commitColor(rgbaToHsva(parsed));
      }
    } catch {
      setEyeDropperError('Eyedropper was cancelled or unavailable.');
    }
  };

  const handleExportSvg = () => {
    const svg = buildPaletteSvg(shades.map((s) => ({ name: `Shade ${s.step}`, hex: s.hex })));
    downloadBlob(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }), `color-scale-${hex6.slice(1)}.svg`);
  };

  const handleExportPng = () => {
    const exportCanvas = document.createElement('canvas');
    exportCanvas.width = 1100;
    exportCanvas.height = 360;
    const ctx = exportCanvas.getContext('2d');
    if (!ctx) return;

    const colW = exportCanvas.width / shades.length;
    shades.forEach((shade, idx) => {
      ctx.fillStyle = shade.hex;
      ctx.fillRect(Math.floor(idx * colW), 0, Math.ceil(colW), exportCanvas.height);
      ctx.fillStyle = shade.step >= 500 ? '#FFFFFF' : '#0F172A';
      ctx.font = 'bold 16px monospace';
      ctx.fillText(String(shade.step), idx * colW + 12, exportCanvas.height - 46);
      ctx.font = '13px monospace';
      ctx.fillText(shade.hex, idx * colW + 12, exportCanvas.height - 24);
    });

    exportCanvas.toBlob((blob) => {
      if (blob) downloadBlob(blob, `color-scale-${hex6.slice(1)}.png`);
      exportCanvas.width = 0;
      exportCanvas.height = 0;
    }, 'image/png');
  };

  const tokens = [
    { label: 'HEX', value: hex6 },
    { label: 'HEX8 (Alpha)', value: hex8 },
    { label: 'RGB / RGBA', value: rgbStr },
    { label: 'HSL / HSLA', value: hslStr },
    { label: 'HSV', value: hsvStr },
    { label: 'CSS Variable', value: `--brand-color: ${rgba.a < 1 ? rgbStr : hex6};` },
  ];

  return (
    <ToolWorkspace tool={tool} hideResetButton>
      <div className="space-y-5">
        <DesignHistoryBar
          canUndo={canUndo}
          canRedo={canRedo}
          onUndo={() => {
            undo();
          }}
          onRedo={() => {
            redo();
          }}
          onReset={() => {
            reset(INITIAL_HSVA);
            setHexInput(rgbaToHex(hsvaToRgba(INITIAL_HSVA)));
          }}
          extraActions={
            <>
              {supportsEyeDropper && (
                <button
                  type="button"
                  onClick={() => void handleEyeDropper()}
                  className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-3 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 dark:border-indigo-900/60 dark:bg-indigo-950/60 dark:text-indigo-200"
                >
                  <Pipette className="h-3.5 w-3.5" aria-hidden="true" />
                  Sample Screen
                </button>
              )}
              <button
                type="button"
                onClick={handleExportSvg}
                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                Scale SVG
              </button>
              <button
                type="button"
                onClick={handleExportPng}
                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg bg-indigo-600 px-3 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                Scale PNG
              </button>
            </>
          }
        />

        {eyeDropperError && (
          <p role="status" className="text-xs text-amber-700 dark:text-amber-300">
            {eyeDropperError}
          </p>
        )}

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Interactive 2D Spectrum + Sliders */}
          <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 lg:col-span-6 dark:border-slate-800 dark:bg-slate-900/70">
            <div className="relative select-none overflow-hidden rounded-lg border border-slate-200 dark:border-slate-700">
              <canvas
                ref={canvasRef}
                width={360}
                height={220}
                aria-label="Color saturation and brightness picker"
                tabIndex={0}
                onPointerDown={(e) => {
                  setDragging(true);
                  e.currentTarget.setPointerCapture?.(e.pointerId);
                  pickFromCanvasClientPoint(e.clientX, e.clientY);
                }}
                onPointerMove={(e) => {
                  if (dragging) pickFromCanvasClientPoint(e.clientX, e.clientY);
                }}
                onPointerUp={() => setDragging(false)}
                onKeyDown={(e) => {
                  const step = e.shiftKey ? 10 : 2;
                  if (e.key === 'ArrowRight') {
                    e.preventDefault();
                    commitColor({ ...hsva, s: clamp(hsva.s + step, 0, 100) });
                  } else if (e.key === 'ArrowLeft') {
                    e.preventDefault();
                    commitColor({ ...hsva, s: clamp(hsva.s - step, 0, 100) });
                  } else if (e.key === 'ArrowUp') {
                    e.preventDefault();
                    commitColor({ ...hsva, v: clamp(hsva.v + step, 0, 100) });
                  } else if (e.key === 'ArrowDown') {
                    e.preventDefault();
                    commitColor({ ...hsva, v: clamp(hsva.v - step, 0, 100) });
                  }
                }}
                className="block h-56 w-full cursor-crosshair touch-none"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-md ring-1 ring-slate-900/60"
                style={{ left: `${hsva.s}%`, top: `${100 - hsva.v}%` }}
              />
            </div>

            <div className="space-y-3">
              <div>
                <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-300">
                  <label htmlFor="picker-hue">Hue</label>
                  <span className="font-mono">{hsva.h}°</span>
                </div>
                <input
                  id="picker-hue"
                  type="range"
                  min={0}
                  max={359}
                  value={hsva.h}
                  onChange={(e) => commitColor({ ...hsva, h: Number(e.target.value) })}
                  className="mt-1 w-full accent-indigo-600"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-300">
                  <label htmlFor="picker-alpha">Alpha Opacity</label>
                  <span className="font-mono">{Math.round(hsva.a * 100)}%</span>
                </div>
                <input
                  id="picker-alpha"
                  type="range"
                  min={0}
                  max={100}
                  value={Math.round(hsva.a * 100)}
                  onChange={(e) => commitColor({ ...hsva, a: Number(e.target.value) / 100 })}
                  className="mt-1 w-full accent-indigo-600"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="picker-hex-input" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Enter Color (HEX / RGB / HSL)
                  </label>
                  <input
                    id="picker-hex-input"
                    type="text"
                    value={hexInput}
                    onChange={(e) => handleHexChange(e.target.value)}
                    placeholder="#4F46E5"
                    className="mt-1 min-h-[38px] w-full rounded-lg border border-slate-200 bg-white px-3 font-mono text-xs uppercase dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label htmlFor="picker-native" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Quick Swatch Preview
                  </label>
                  <div className="mt-1 flex items-center gap-2">
                    <input
                      id="picker-native"
                      type="color"
                      value={hex6}
                      onChange={(e) => {
                        const parsed = parseColorString(e.target.value);
                        if (parsed) commitColor({ ...rgbaToHsva(parsed), a: hsva.a });
                      }}
                      className="h-[38px] w-14 cursor-pointer rounded-lg border border-slate-200 bg-transparent p-0.5 dark:border-slate-700"
                    />
                    <div
                      className="h-[38px] flex-1 rounded-lg border border-slate-200 dark:border-slate-700"
                      style={{
                        backgroundImage:
                          'linear-gradient(45deg, #cbd5e1 25%, transparent 25%), linear-gradient(-45deg, #cbd5e1 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #cbd5e1 75%), linear-gradient(-45deg, transparent 75%, #cbd5e1 75%)',
                        backgroundSize: '12px 12px',
                        backgroundPosition: '0 0, 0 6px, 6px -6px, -6px 0px',
                      }}
                    >
                      <div className="h-full w-full rounded-lg" style={{ backgroundColor: rgbStr }} />
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {recentHexes.length > 0 && (
              <div>
                <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Session Swatches
                </p>
                <div className="flex flex-wrap gap-2">
                  {recentHexes.map((sw) => (
                    <button
                      key={sw}
                      type="button"
                      onClick={() => {
                        const parsed = parseColorString(sw);
                        if (parsed) commitColor({ ...rgbaToHsva(parsed), a: hsva.a });
                      }}
                      aria-label={`Select color ${sw}`}
                      className="h-7 w-7 rounded-md border border-slate-300 shadow-xs transition hover:scale-105 dark:border-slate-600"
                      style={{ backgroundColor: sw }}
                    />
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Copyable Token Outputs */}
          <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-5 lg:col-span-6 dark:border-slate-800 dark:bg-slate-900/70">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">Color Format Values</h2>
            <div className="space-y-2.5">
              {tokens.map((t) => (
                <div
                  key={t.label}
                  className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2 dark:border-slate-800 dark:bg-slate-950/60"
                >
                  <div className="min-w-0">
                    <div className="text-[11px] font-semibold text-slate-500">{t.label}</div>
                    <div className="truncate font-mono text-xs font-semibold text-slate-900 dark:text-slate-100">
                      {t.value}
                    </div>
                  </div>
                  <CopyTokenButton value={t.value} />
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* 11-Step Tint & Shade Ramp */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900/70">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Tints &amp; Shades Scale (50–950)
            </h2>
            <span className="text-xs text-slate-500">Click any step to load it into the picker</span>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-11">
            {shades.map((s) => (
              <button
                key={s.step}
                type="button"
                onClick={() => commitColor(rgbaToHsva(s.rgba))}
                className="group overflow-hidden rounded-lg border border-slate-200 text-left transition hover:-translate-y-0.5 dark:border-slate-700"
              >
                <div className="h-14 w-full" style={{ backgroundColor: s.hex }} />
                <div className="bg-white px-2 py-1.5 dark:bg-slate-950">
                  <div className="text-[11px] font-bold text-slate-700 dark:text-slate-300">{s.step}</div>
                  <div className="font-mono text-[10px] text-slate-500">{s.hex}</div>
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>
    </ToolWorkspace>
  );
}
