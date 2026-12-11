import { useMemo, useState } from 'react';
import { CopyTokenButton } from '../../components/design/DesignShared';
import { ToolWorkspace } from '../../components/engine/ToolWorkspace';
import {
  formatHslString,
  formatHsvString,
  formatRgbString,
  hslaToRgba,
  parseColorString,
  rgbaToCmyk,
  rgbaToHex,
  rgbaToHsla,
  rgbaToHsva,
  type RgbaColor,
} from '../../services/design/colorService';
import type { ToolDefinition } from '../../types/tool';

const INITIAL_RGBA: RgbaColor = { r: 79, g: 70, b: 229, a: 1 };

export default function ColorConverterTool({ tool }: { tool: ToolDefinition }) {
  const [rgba, setRgba] = useState<RgbaColor>(INITIAL_RGBA);
  const [rawInput, setRawInput] = useState('#4F46E5');
  const [parseError, setParseError] = useState<string | null>(null);

  const hsla = useMemo(() => rgbaToHsla(rgba), [rgba]);
  const hsva = useMemo(() => rgbaToHsva(rgba), [rgba]);
  const cmyk = useMemo(() => rgbaToCmyk(rgba), [rgba]);
  const hex6 = useMemo(() => rgbaToHex(rgba, false), [rgba]);
  const hex8 = useMemo(() => rgbaToHex(rgba, true), [rgba]);
  const rgbStr = useMemo(() => formatRgbString(rgba), [rgba]);
  const hslStr = useMemo(() => formatHslString(rgba), [rgba]);
  const hsvStr = useMemo(() => formatHsvString(rgba), [rgba]);
  const cmykStr = `cmyk(${cmyk.c}%, ${cmyk.m}%, ${cmyk.y}%, ${cmyk.k}%)`;

  const handleSmartInput = (value: string) => {
    setRawInput(value);
    if (!value.trim()) {
      setParseError(null);
      return;
    }
    const parsed = parseColorString(value);
    if (!parsed) {
      setParseError('Unrecognized color syntax. Try #4F46E5, #36F, rgb(79, 70, 229), or hsl(243, 75%, 59%).');
      return;
    }
    setParseError(null);
    setRgba(parsed);
  };

  const updateFromRgba = (next: RgbaColor) => {
    setRgba(next);
    setRawInput(rgbaToHex(next, next.a < 1));
    setParseError(null);
  };

  const outputs = [
    { label: 'HEX (6-digit)', value: hex6 },
    { label: 'HEX8 (with Alpha)', value: hex8 },
    { label: 'RGB / RGBA', value: rgbStr },
    { label: 'HSL / HSLA', value: hslStr },
    { label: 'HSV / HSB', value: hsvStr },
    { label: 'CMYK (Approx. Print)', value: cmykStr },
  ];

  return (
    <ToolWorkspace
      tool={tool}
      onReset={() => {
        setRgba(INITIAL_RGBA);
        setRawInput('#4F46E5');
        setParseError(null);
      }}
    >
      <div className="space-y-5">
        <div className="grid grid-cols-1 gap-4 rounded-xl border border-slate-200 bg-white p-5 md:grid-cols-12 dark:border-slate-800 dark:bg-slate-900/70">
          <div className="md:col-span-8">
            <label htmlFor="conv-color-input" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Paste Any Color Code (HEX, #RGB, RGB/RGBA, HSL/HSLA, HSV)
            </label>
            <input
              id="conv-color-input"
              type="text"
              value={rawInput}
              onChange={(e) => handleSmartInput(e.target.value)}
              placeholder="#4F46E5 or rgb(79, 70, 229) or hsl(243, 75%, 59%)"
              className="mt-1.5 min-h-[42px] w-full rounded-lg border border-slate-200 bg-white px-3.5 font-mono text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
            {parseError && (
              <p role="alert" className="mt-1.5 text-xs font-medium text-rose-600 dark:text-rose-400">
                {parseError}
              </p>
            )}
          </div>
          <div className="flex items-end gap-2 md:col-span-4">
            <input
              aria-label="Visual color swatch selector"
              type="color"
              value={hex6}
              onChange={(e) => {
                const parsed = parseColorString(e.target.value);
                if (parsed) updateFromRgba({ ...parsed, a: rgba.a });
              }}
              className="h-[42px] w-14 cursor-pointer rounded-lg border border-slate-200 bg-transparent p-0.5 dark:border-slate-700"
            />
            <div
              className="flex h-[42px] flex-1 items-center justify-center rounded-lg border border-slate-200 font-mono text-xs font-bold shadow-inner dark:border-slate-700"
              style={{
                backgroundColor: rgbStr,
                color: hsla.l > 55 ? '#0F172A' : '#FFFFFF',
              }}
            >
              {hex6}
            </div>
          </div>
        </div>

        {/* Synchronized RGB & HSL Channel Sliders */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900/70">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">RGB &amp; Alpha Channels</h2>
            {(
              [
                { id: 'ch-r', label: 'Red (R)', key: 'r', max: 255 },
                { id: 'ch-g', label: 'Green (G)', key: 'g', max: 255 },
                { id: 'ch-b', label: 'Blue (B)', key: 'b', max: 255 },
              ] as const
            ).map((ch) => (
              <div key={ch.id}>
                <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-300">
                  <label htmlFor={ch.id}>{ch.label}</label>
                  <span className="font-mono">{rgba[ch.key]}</span>
                </div>
                <input
                  id={ch.id}
                  type="range"
                  min={0}
                  max={ch.max}
                  value={rgba[ch.key]}
                  onChange={(e) => updateFromRgba({ ...rgba, [ch.key]: Number(e.target.value) })}
                  className="mt-1 w-full accent-indigo-600"
                />
              </div>
            ))}
            <div>
              <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-300">
                <label htmlFor="ch-a">Alpha (A)</label>
                <span className="font-mono">{Math.round(rgba.a * 100)}%</span>
              </div>
              <input
                id="ch-a"
                type="range"
                min={0}
                max={100}
                value={Math.round(rgba.a * 100)}
                onChange={(e) => updateFromRgba({ ...rgba, a: Number(e.target.value) / 100 })}
                className="mt-1 w-full accent-indigo-600"
              />
            </div>
          </div>

          <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900/70">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">HSL Channels</h2>
            <div>
              <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-300">
                <label htmlFor="ch-h">Hue (H)</label>
                <span className="font-mono">{hsla.h}°</span>
              </div>
              <input
                id="ch-h"
                type="range"
                min={0}
                max={359}
                value={hsla.h}
                onChange={(e) => updateFromRgba(hslaToRgba({ ...hsla, h: Number(e.target.value) }))}
                className="mt-1 w-full accent-indigo-600"
              />
            </div>
            <div>
              <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-300">
                <label htmlFor="ch-s">Saturation (S)</label>
                <span className="font-mono">{hsla.s}%</span>
              </div>
              <input
                id="ch-s"
                type="range"
                min={0}
                max={100}
                value={hsla.s}
                onChange={(e) => updateFromRgba(hslaToRgba({ ...hsla, s: Number(e.target.value) }))}
                className="mt-1 w-full accent-indigo-600"
              />
            </div>
            <div>
              <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-300">
                <label htmlFor="ch-l">Lightness (L)</label>
                <span className="font-mono">{hsla.l}%</span>
              </div>
              <input
                id="ch-l"
                type="range"
                min={0}
                max={100}
                value={hsla.l}
                onChange={(e) => updateFromRgba(hslaToRgba({ ...hsla, l: Number(e.target.value) }))}
                className="mt-1 w-full accent-indigo-600"
              />
            </div>
            <div className="rounded-lg bg-slate-50 px-3 py-2 font-mono text-xs text-slate-600 dark:bg-slate-950 dark:text-slate-400">
              HSV: {hsva.h}°, {hsva.s}%, {hsva.v}% · CMYK: {cmyk.c}/{cmyk.m}/{cmyk.y}/{cmyk.k}
            </div>
          </div>
        </div>

        {/* Synchronized Output Formats */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {outputs.map((item) => (
            <div
              key={item.label}
              className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900/70"
            >
              <div className="min-w-0">
                <div className="text-[11px] font-semibold text-slate-500">{item.label}</div>
                <div className="truncate font-mono text-xs font-bold text-slate-900 dark:text-slate-100">
                  {item.value}
                </div>
              </div>
              <CopyTokenButton value={item.value} />
            </div>
          ))}
        </div>
      </div>
    </ToolWorkspace>
  );
}
