import { Eye, EyeOff, Plus, Trash2 } from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import { CodeExportBlock, DesignHistoryBar } from '../../components/design/DesignShared';
import { ToolWorkspace } from '../../components/engine/ToolWorkspace';
import { useHistoryState } from '../../hooks/useHistoryState';
import { buildBoxShadowCss, type ShadowLayer } from '../../services/design/colorService';
import type { ToolDefinition } from '../../types/tool';

const INITIAL_LAYERS: ShadowLayer[] = [
  {
    id: 'sh-1',
    enabled: true,
    inset: false,
    offsetX: 0,
    offsetY: 10,
    blur: 25,
    spread: -5,
    color: '#0F172A',
    opacity: 0.14,
  },
  {
    id: 'sh-2',
    enabled: true,
    inset: false,
    offsetX: 0,
    offsetY: 4,
    blur: 10,
    spread: -2,
    color: '#0F172A',
    opacity: 0.08,
  },
];

const SHADOW_PRESETS: { name: string; layers: ShadowLayer[] }[] = [
  { name: 'Soft Elevation', layers: INITIAL_LAYERS },
  {
    name: 'Subtle Card',
    layers: [
      { id: 'sp-1', enabled: true, inset: false, offsetX: 0, offsetY: 2, blur: 8, spread: 0, color: '#0F172A', opacity: 0.1 },
    ],
  },
  {
    name: 'Deep Modal',
    layers: [
      { id: 'sp-2a', enabled: true, inset: false, offsetX: 0, offsetY: 24, blur: 48, spread: -12, color: '#0F172A', opacity: 0.28 },
      { id: 'sp-2b', enabled: true, inset: false, offsetX: 0, offsetY: 8, blur: 16, spread: -4, color: '#0F172A', opacity: 0.12 },
    ],
  },
  {
    name: 'Inset Well',
    layers: [
      { id: 'sp-3', enabled: true, inset: true, offsetX: 0, offsetY: 3, blur: 10, spread: 0, color: '#0F172A', opacity: 0.18 },
    ],
  },
];

export default function CssShadowGeneratorTool({ tool }: { tool: ToolDefinition }) {
  const { state: layers, set: setLayers, undo, redo, reset, canUndo, canRedo } =
    useHistoryState<ShadowLayer[]>(INITIAL_LAYERS);
  const [selectedId, setSelectedId] = useState<string>(INITIAL_LAYERS[0].id);
  const [surfaceBg, setSurfaceBg] = useState('#F1F5F9');
  const [cardBg, setCardBg] = useState('#FFFFFF');
  const nextIdRef = useRef(20);

  const activeLayer = layers.find((l) => l.id === selectedId) ?? layers[0];
  const shadowValue = useMemo(() => buildBoxShadowCss(layers), [layers]);
  const cssCode = `box-shadow: ${shadowValue};`;

  const updateLayer = (id: string, patch: Partial<ShadowLayer>) => {
    setLayers((prev) => prev.map((l) => (l.id === id ? { ...l, ...patch } : l)));
  };

  const addLayer = () => {
    if (layers.length >= 6) return;
    nextIdRef.current += 1;
    const newId = `sh-${nextIdRef.current}`;
    setLayers((prev) => [
      ...prev,
      {
        id: newId,
        enabled: true,
        inset: false,
        offsetX: 0,
        offsetY: 12,
        blur: 24,
        spread: 0,
        color: '#4F46E5',
        opacity: 0.2,
      },
    ]);
    setSelectedId(newId);
  };

  const removeLayer = (id: string) => {
    if (layers.length <= 1) return;
    const filtered = layers.filter((l) => l.id !== id);
    setLayers(filtered);
    if (selectedId === id) setSelectedId(filtered[0].id);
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
            reset(INITIAL_LAYERS);
            setSelectedId(INITIAL_LAYERS[0].id);
            setSurfaceBg('#F1F5F9');
            setCardBg('#FFFFFF');
          }}
          extraActions={
            <div className="flex flex-wrap items-center gap-1.5">
              {SHADOW_PRESETS.map((p) => (
                <button
                  key={p.name}
                  type="button"
                  onClick={() => {
                    setLayers(p.layers);
                    setSelectedId(p.layers[0].id);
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
          {/* Interactive Preview Stage */}
          <div className="space-y-3 lg:col-span-6">
            <div
              className="flex h-80 items-center justify-center rounded-2xl border border-slate-200 p-8 transition-colors dark:border-slate-800"
              style={{ backgroundColor: surfaceBg }}
            >
              <div
                aria-label="Box shadow preview card"
                className="flex h-40 w-56 items-center justify-center rounded-2xl text-xs font-semibold text-slate-600 transition-shadow"
                style={{ backgroundColor: cardBg, boxShadow: shadowValue }}
              >
                Elevation Preview
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-4 rounded-xl border border-slate-200 bg-white p-3.5 text-xs dark:border-slate-800 dark:bg-slate-900/70">
              <label className="flex items-center gap-2 font-semibold text-slate-700 dark:text-slate-300">
                Canvas Surface
                <input
                  type="color"
                  value={surfaceBg}
                  onChange={(e) => setSurfaceBg(e.target.value)}
                  className="h-7 w-9 cursor-pointer rounded border border-slate-200 bg-transparent"
                />
              </label>
              <label className="flex items-center gap-2 font-semibold text-slate-700 dark:text-slate-300">
                Card Color
                <input
                  type="color"
                  value={cardBg}
                  onChange={(e) => setCardBg(e.target.value)}
                  className="h-7 w-9 cursor-pointer rounded border border-slate-200 bg-transparent"
                />
              </label>
              <button
                type="button"
                onClick={() => {
                  setSurfaceBg('#0F172A');
                  setCardBg('#1E293B');
                }}
                className="rounded-md border border-slate-200 px-2.5 py-1 font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
              >
                Dark Stage
              </button>
              <button
                type="button"
                onClick={() => {
                  setSurfaceBg('#F1F5F9');
                  setCardBg('#FFFFFF');
                }}
                className="rounded-md border border-slate-200 px-2.5 py-1 font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
              >
                Light Stage
              </button>
            </div>
          </div>

          {/* Layer List & Active Sliders */}
          <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 lg:col-span-6 dark:border-slate-800 dark:bg-slate-900/70">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Shadow Layers ({layers.length}/6)
              </h2>
              <button
                type="button"
                disabled={layers.length >= 6}
                onClick={addLayer}
                className="inline-flex min-h-[32px] items-center gap-1 rounded-lg bg-indigo-50 px-2.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 disabled:opacity-40 dark:bg-indigo-950/60 dark:text-indigo-200"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                Add Layer
              </button>
            </div>

            <div className="flex flex-wrap gap-2">
              {layers.map((layer, idx) => (
                <div
                  key={layer.id}
                  className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-xs font-semibold ${
                    layer.id === activeLayer?.id
                      ? 'border-indigo-500 bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-200'
                      : 'border-slate-200 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                  }`}
                >
                  <button type="button" onClick={() => setSelectedId(layer.id)} className="px-1">
                    Layer {idx + 1}
                  </button>
                  <button
                    type="button"
                    aria-label={layer.enabled ? `Hide layer ${idx + 1}` : `Show layer ${idx + 1}`}
                    onClick={() => updateLayer(layer.id, { enabled: !layer.enabled })}
                    className="p-0.5 opacity-75 hover:opacity-100"
                  >
                    {layer.enabled ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                  </button>
                  {layers.length > 1 && (
                    <button
                      type="button"
                      aria-label={`Remove layer ${idx + 1}`}
                      onClick={() => removeLayer(layer.id)}
                      className="p-0.5 text-rose-500 hover:text-rose-700"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>

            {activeLayer && (
              <div className="space-y-3 border-t border-slate-200 pt-3 dark:border-slate-800">
                {[
                  { id: 'sh-x', label: 'Horizontal Offset (X)', key: 'offsetX' as const, min: -80, max: 80, unit: 'px' },
                  { id: 'sh-y', label: 'Vertical Offset (Y)', key: 'offsetY' as const, min: -80, max: 80, unit: 'px' },
                  { id: 'sh-blur', label: 'Blur Radius', key: 'blur' as const, min: 0, max: 120, unit: 'px' },
                  { id: 'sh-spread', label: 'Spread Radius', key: 'spread' as const, min: -40, max: 60, unit: 'px' },
                ].map((ctrl) => (
                  <div key={ctrl.id}>
                    <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-300">
                      <label htmlFor={ctrl.id}>{ctrl.label}</label>
                      <span className="font-mono">
                        {activeLayer[ctrl.key]}
                        {ctrl.unit}
                      </span>
                    </div>
                    <input
                      id={ctrl.id}
                      type="range"
                      min={ctrl.min}
                      max={ctrl.max}
                      value={activeLayer[ctrl.key]}
                      onChange={(e) => updateLayer(activeLayer.id, { [ctrl.key]: Number(e.target.value) })}
                      className="mt-1 w-full accent-indigo-600"
                    />
                  </div>
                ))}

                <div>
                  <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-300">
                    <label htmlFor="sh-opacity">Shadow Opacity</label>
                    <span className="font-mono">{Math.round(activeLayer.opacity * 100)}%</span>
                  </div>
                  <input
                    id="sh-opacity"
                    type="range"
                    min={0}
                    max={100}
                    value={Math.round(activeLayer.opacity * 100)}
                    onChange={(e) => updateLayer(activeLayer.id, { opacity: Number(e.target.value) / 100 })}
                    className="mt-1 w-full accent-indigo-600"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Shadow Color
                    <input
                      type="color"
                      value={activeLayer.color}
                      onChange={(e) => updateLayer(activeLayer.id, { color: e.target.value.toUpperCase() })}
                      className="h-8 w-10 cursor-pointer rounded border border-slate-200 bg-transparent"
                    />
                  </label>

                  <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
                    <input
                      type="checkbox"
                      checked={activeLayer.inset}
                      onChange={(e) => updateLayer(activeLayer.id, { inset: e.target.checked })}
                      className="h-4 w-4 rounded border-slate-300 text-indigo-600"
                    />
                    Inset Shadow
                  </label>
                </div>
              </div>
            )}
          </div>
        </div>

        <CodeExportBlock title="CSS Box Shadow" code={cssCode} downloadFileName="box-shadow.css" />
      </div>
    </ToolWorkspace>
  );
}
