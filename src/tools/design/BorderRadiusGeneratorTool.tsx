import { Link2, Unlink2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { CodeExportBlock, DesignHistoryBar } from '../../components/design/DesignShared';
import { ToolWorkspace } from '../../components/engine/ToolWorkspace';
import { useHistoryState } from '../../hooks/useHistoryState';
import {
  buildBorderRadiusCss,
  type BorderRadiusConfig,
} from '../../services/design/colorService';
import type { ToolDefinition } from '../../types/tool';

const INITIAL_RADIUS: BorderRadiusConfig = {
  unit: 'px',
  elliptical: false,
  tl: 24,
  tr: 24,
  br: 24,
  bl: 24,
  tlV: 24,
  trV: 24,
  brV: 24,
  blV: 24,
};

const RADIUS_PRESETS: { name: string; cfg: BorderRadiusConfig }[] = [
  { name: 'Card', cfg: { ...INITIAL_RADIUS, tl: 16, tr: 16, br: 16, bl: 16 } },
  { name: 'Pill', cfg: { ...INITIAL_RADIUS, tl: 999, tr: 999, br: 999, bl: 999 } },
  { name: 'Circle', cfg: { ...INITIAL_RADIUS, unit: '%', tl: 50, tr: 50, br: 50, bl: 50 } },
  { name: 'Leaf', cfg: { ...INITIAL_RADIUS, unit: 'px', tl: 4, tr: 64, br: 4, bl: 64 } },
  {
    name: 'Organic Blob',
    cfg: {
      unit: '%',
      elliptical: true,
      tl: 62,
      tr: 38,
      br: 54,
      bl: 46,
      tlV: 44,
      trV: 58,
      brV: 42,
      blV: 56,
    },
  },
];

export default function BorderRadiusGeneratorTool({ tool }: { tool: ToolDefinition }) {
  const { state, set, undo, redo, reset, canUndo, canRedo } =
    useHistoryState<BorderRadiusConfig>(INITIAL_RADIUS);
  const [linked, setLinked] = useState(true);
  const [boxW, setBoxW] = useState(220);
  const [boxH, setBoxH] = useState(160);

  const radiusCss = useMemo(() => buildBorderRadiusCss(state), [state]);
  const fullCss = `border-radius: ${radiusCss};`;
  const maxVal = state.unit === '%' ? 100 : 160;

  const updateCorner = (
    corner: 'tl' | 'tr' | 'br' | 'bl' | 'tlV' | 'trV' | 'brV' | 'blV',
    value: number,
  ) => {
    if (linked && !state.elliptical) {
      set({ ...state, tl: value, tr: value, br: value, bl: value });
    } else {
      set({ ...state, [corner]: value });
    }
  };

  return (
    <ToolWorkspace tool={tool} hideResetButton>
      <div className="space-y-5">
        <DesignHistoryBar
          canUndo={canUndo}
          canRedo={canRedo}
          onUndo={undo}
          onRedo={redo}
          onReset={() => {
            reset(INITIAL_RADIUS);
            setLinked(true);
          }}
          extraActions={
            <div className="flex flex-wrap gap-1.5">
              {RADIUS_PRESETS.map((p) => (
                <button
                  key={p.name}
                  type="button"
                  onClick={() => {
                    set(p.cfg);
                    setLinked(
                      !p.cfg.elliptical &&
                        p.cfg.tl === p.cfg.tr &&
                        p.cfg.tr === p.cfg.br &&
                        p.cfg.br === p.cfg.bl,
                    );
                  }}
                  className="min-h-[32px] rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                >
                  {p.name}
                </button>
              ))}
            </div>
          }
        />

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Preview Box */}
          <div className="space-y-3 lg:col-span-6">
            <div className="flex h-80 items-center justify-center rounded-2xl border border-slate-200 bg-slate-50 p-6 dark:border-slate-800 dark:bg-slate-950/60">
              <div
                aria-label="Border radius preview shape"
                className="flex items-center justify-center bg-gradient-to-br from-indigo-600 to-cyan-500 text-xs font-bold text-white shadow-lg transition-all"
                style={{ width: `${boxW}px`, height: `${boxH}px`, borderRadius: radiusCss }}
              >
                {radiusCss}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-white p-3.5 text-xs dark:border-slate-800 dark:bg-slate-900/70">
              <div>
                <div className="flex justify-between font-semibold text-slate-700 dark:text-slate-300">
                  <label htmlFor="br-w">Preview Width</label>
                  <span className="font-mono">{boxW}px</span>
                </div>
                <input
                  id="br-w"
                  type="range"
                  min={100}
                  max={280}
                  value={boxW}
                  onChange={(e) => setBoxW(Number(e.target.value))}
                  className="mt-1 w-full accent-indigo-600"
                />
              </div>
              <div>
                <div className="flex justify-between font-semibold text-slate-700 dark:text-slate-300">
                  <label htmlFor="br-h">Preview Height</label>
                  <span className="font-mono">{boxH}px</span>
                </div>
                <input
                  id="br-h"
                  type="range"
                  min={100}
                  max={240}
                  value={boxH}
                  onChange={(e) => setBoxH(Number(e.target.value))}
                  className="mt-1 w-full accent-indigo-600"
                />
              </div>
            </div>
          </div>

          {/* Corner Controls */}
          <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 lg:col-span-6 dark:border-slate-800 dark:bg-slate-900/70">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex rounded-lg border border-slate-200 p-0.5 dark:border-slate-700">
                {(['px', '%'] as const).map((unit) => (
                  <button
                    key={unit}
                    type="button"
                    onClick={() => set({ ...state, unit })}
                    className={`min-h-[30px] rounded-md px-3 text-xs font-semibold ${
                      state.unit === unit
                        ? 'bg-indigo-600 text-white'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {unit}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2">
                {!state.elliptical && (
                  <button
                    type="button"
                    onClick={() => setLinked((prev) => !prev)}
                    className={`inline-flex min-h-[32px] items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold ${
                      linked
                        ? 'border-indigo-500 bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-200'
                        : 'border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {linked ? <Link2 className="h-3.5 w-3.5" /> : <Unlink2 className="h-3.5 w-3.5" />}
                    {linked ? 'Linked Corners' : 'Independent'}
                  </button>
                )}

                <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={state.elliptical}
                    onChange={(e) => {
                      const nextElliptical = e.target.checked;
                      if (nextElliptical) setLinked(false);
                      set({ ...state, elliptical: nextElliptical });
                    }}
                    className="h-4 w-4 rounded border-slate-300 text-indigo-600"
                  />
                  8-Value Organic
                </label>
              </div>
            </div>

            <div className="space-y-3">
              {(
                [
                  { id: 'br-tl', key: 'tl', label: 'Top Left' },
                  { id: 'br-tr', key: 'tr', label: 'Top Right' },
                  { id: 'br-br', key: 'br', label: 'Bottom Right' },
                  { id: 'br-bl', key: 'bl', label: 'Bottom Left' },
                ] as const
              ).map((c) => (
                <div key={c.id}>
                  <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-300">
                    <label htmlFor={c.id}>
                      {c.label} {state.elliptical ? '(Horizontal)' : ''}
                    </label>
                    <span className="font-mono">
                      {state[c.key]}
                      {state.unit}
                    </span>
                  </div>
                  <input
                    id={c.id}
                    type="range"
                    min={0}
                    max={maxVal}
                    value={Math.min(maxVal, state[c.key])}
                    onChange={(e) => updateCorner(c.key, Number(e.target.value))}
                    className="mt-1 w-full accent-indigo-600"
                  />
                </div>
              ))}

              {state.elliptical && (
                <div className="space-y-3 border-t border-slate-200 pt-3 dark:border-slate-800">
                  {(
                    [
                      { id: 'br-tlv', key: 'tlV', label: 'Top Left (Vertical)' },
                      { id: 'br-trv', key: 'trV', label: 'Top Right (Vertical)' },
                      { id: 'br-brv', key: 'brV', label: 'Bottom Right (Vertical)' },
                      { id: 'br-blv', key: 'blV', label: 'Bottom Left (Vertical)' },
                    ] as const
                  ).map((c) => (
                    <div key={c.id}>
                      <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-300">
                        <label htmlFor={c.id}>{c.label}</label>
                        <span className="font-mono">
                          {state[c.key]}
                          {state.unit}
                        </span>
                      </div>
                      <input
                        id={c.id}
                        type="range"
                        min={0}
                        max={maxVal}
                        value={Math.min(maxVal, state[c.key])}
                        onChange={(e) => updateCorner(c.key, Number(e.target.value))}
                        className="mt-1 w-full accent-indigo-600"
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        <CodeExportBlock title="CSS Border Radius" code={fullCss} downloadFileName="border-radius.css" />
      </div>
    </ToolWorkspace>
  );
}
