import DOMPurify from 'dompurify';
import { Monitor, Smartphone, Tablet } from 'lucide-react';
import { useMemo, useState } from 'react';
import { CodeExportBlock, DesignHistoryBar } from '../../components/design/DesignShared';
import { ToolWorkspace } from '../../components/engine/ToolWorkspace';
import { useHistoryState } from '../../hooks/useHistoryState';
import { evaluateWcagContrast, parseColorString } from '../../services/design/colorService';
import type { ToolDefinition } from '../../types/tool';

interface ButtonDesignConfig {
  label: string;
  bgColor: string;
  hoverBgColor: string;
  textColor: string;
  borderColor: string;
  borderWidth: number;
  borderRadius: number;
  paddingX: number;
  paddingY: number;
  fontSize: number;
  fontWeight: number;
  shadow: boolean;
  focusRingColor: string;
}

const INITIAL_BUTTON: ButtonDesignConfig = {
  label: 'Get Started Free',
  bgColor: '#4F46E5',
  hoverBgColor: '#4338CA',
  textColor: '#FFFFFF',
  borderColor: '#4338CA',
  borderWidth: 0,
  borderRadius: 10,
  paddingX: 24,
  paddingY: 12,
  fontSize: 15,
  fontWeight: 600,
  shadow: true,
  focusRingColor: '#6366F1',
};

const SAMPLE_SVG_ICON = `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#4F46E5" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg>`;

const BUTTON_PRESETS: { name: string; cfg: ButtonDesignConfig }[] = [
  { name: 'Primary Indigo', cfg: INITIAL_BUTTON },
  {
    name: 'Outline Slate',
    cfg: {
      ...INITIAL_BUTTON,
      label: 'Learn More',
      bgColor: '#FFFFFF',
      hoverBgColor: '#F8FAFC',
      textColor: '#0F172A',
      borderColor: '#CBD5E1',
      borderWidth: 1,
      shadow: false,
      focusRingColor: '#0F172A',
    },
  },
  {
    name: 'Emerald Pill',
    cfg: {
      ...INITIAL_BUTTON,
      label: 'Download Now',
      bgColor: '#059669',
      hoverBgColor: '#047857',
      textColor: '#FFFFFF',
      borderWidth: 0,
      borderRadius: 999,
      focusRingColor: '#10B981',
    },
  },
  {
    name: 'Dark Solid',
    cfg: {
      ...INITIAL_BUTTON,
      label: 'Continue',
      bgColor: '#0F172A',
      hoverBgColor: '#1E293B',
      textColor: '#FFFFFF',
      borderWidth: 0,
      borderRadius: 8,
      focusRingColor: '#38BDF8',
    },
  },
];

export default function CssButtonGeneratorTool({ tool }: { tool: ToolDefinition }) {
  const { state, set, undo, redo, reset, canUndo, canRedo } =
    useHistoryState<ButtonDesignConfig>(INITIAL_BUTTON);
  const [previewState, setPreviewState] = useState<'default' | 'hover' | 'focus'>('default');
  const [viewportMode, setViewportMode] = useState<'mobile' | 'tablet' | 'desktop'>('desktop');
  const [rawSvgIcon, setRawSvgIcon] = useState(SAMPLE_SVG_ICON);

  const sanitizedSvgInfo = useMemo(() => {
    const trimmed = rawSvgIcon.trim();
    if (!trimmed) {
      return { clean: '', dataUrl: '', elementCount: 0, bytes: 0, strippedUnsafe: false };
    }
    const clean = DOMPurify.sanitize(trimmed, {
      USE_PROFILES: { svg: true },
      FORBID_TAGS: ['script', 'foreignObject'],
    }).trim();
    const hasSvgRoot = /^<svg[\s>]/i.test(clean);
    const elementMatches = clean.match(/<[a-zA-Z][\w:-]*/g);
    const strippedUnsafe = /<script|on\w+\s*=|javascript:/i.test(trimmed);
    return {
      clean: hasSvgRoot ? clean : '',
      dataUrl: hasSvgRoot ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(clean)}` : '',
      elementCount: hasSvgRoot ? (elementMatches ? elementMatches.length : 0) : 0,
      bytes: new TextEncoder().encode(clean).length,
      strippedUnsafe,
    };
  }, [rawSvgIcon]);

  const contrast = useMemo(() => {
    const fg = parseColorString(state.textColor) ?? { r: 255, g: 255, b: 255, a: 1 };
    const bg = parseColorString(state.bgColor) ?? { r: 79, g: 70, b: 229, a: 1 };
    return evaluateWcagContrast(fg, bg);
  }, [state.textColor, state.bgColor]);

  const escapedLabel = state.label
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

  const htmlCode = `<button type="button" class="custom-btn">${escapedLabel || 'Button'}</button>`;

  const cssCode = useMemo(
    () => `.custom-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: ${state.paddingY}px ${state.paddingX}px;
  font-size: ${state.fontSize}px;
  font-weight: ${state.fontWeight};
  line-height: 1.25;
  color: ${state.textColor};
  background-color: ${state.bgColor};
  border: ${state.borderWidth}px solid ${state.borderColor};
  border-radius: ${state.borderRadius}px;${
    state.shadow ? '\n  box-shadow: 0 4px 14px rgba(15, 23, 42, 0.16);' : ''
  }
  cursor: pointer;
  transition: background-color 150ms ease, transform 150ms ease, box-shadow 150ms ease;
}

.custom-btn:hover {
  background-color: ${state.hoverBgColor};
  transform: translateY(-1px);
}

.custom-btn:active {
  transform: translateY(0);
}

.custom-btn:focus-visible {
  outline: 3px solid ${state.focusRingColor};
  outline-offset: 2px;
}`,
    [state],
  );

  const previewFrameWidth =
    viewportMode === 'mobile' ? 'max-w-[375px]' : viewportMode === 'tablet' ? 'max-w-[768px]' : 'max-w-full';

  return (
    <ToolWorkspace tool={tool} hideResetButton>
      <div className="space-y-5">
        <DesignHistoryBar
          canUndo={canUndo}
          canRedo={canRedo}
          onUndo={undo}
          onRedo={redo}
          onReset={() => reset(INITIAL_BUTTON)}
          extraActions={
            <div className="flex flex-wrap gap-1.5">
              {BUTTON_PRESETS.map((p) => (
                <button
                  key={p.name}
                  type="button"
                  onClick={() => set(p.cfg)}
                  className="min-h-[32px] rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                >
                  {p.name}
                </button>
              ))}
            </div>
          }
        />

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Interactive Preview */}
          <div className="space-y-3 lg:col-span-6">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 dark:border-slate-800 dark:bg-slate-900/70">
              <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                Responsive Viewport Frame
              </span>
              <div className="inline-flex rounded-lg border border-slate-200 p-0.5 text-xs dark:border-slate-700">
                {[
                  { id: 'mobile' as const, label: '375px', Icon: Smartphone },
                  { id: 'tablet' as const, label: '768px', Icon: Tablet },
                  { id: 'desktop' as const, label: '100%', Icon: Monitor },
                ].map(({ id, label, Icon }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setViewportMode(id)}
                    className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-semibold ${
                      viewportMode === id
                        ? 'bg-indigo-600 text-white'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    <Icon className="h-3 w-3" />
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950/60">
              <div
                className={`mx-auto flex h-60 w-full flex-col items-center justify-center gap-4 rounded-xl border border-dashed border-slate-300 bg-white/80 p-5 transition-all dark:border-slate-700 dark:bg-slate-900/60 ${previewFrameWidth}`}
              >
                <button
                  type="button"
                  aria-label="Live button preview"
                  style={{
                    padding: `${state.paddingY}px ${state.paddingX}px`,
                    fontSize: `${state.fontSize}px`,
                    fontWeight: state.fontWeight,
                    color: state.textColor,
                    backgroundColor:
                      previewState === 'hover' ? state.hoverBgColor : state.bgColor,
                    border: `${state.borderWidth}px solid ${state.borderColor}`,
                    borderRadius: `${state.borderRadius}px`,
                    boxShadow: state.shadow ? '0 4px 14px rgba(15, 23, 42, 0.16)' : 'none',
                    outline: previewState === 'focus' ? `3px solid ${state.focusRingColor}` : 'none',
                    outlineOffset: previewState === 'focus' ? '2px' : undefined,
                    transform: previewState === 'hover' ? 'translateY(-1px)' : undefined,
                    transition: 'all 150ms ease',
                  }}
                >
                  {state.label || 'Button'}
                </button>

                <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 text-xs dark:border-slate-700 dark:bg-slate-900">
                  {(['default', 'hover', 'focus'] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setPreviewState(st)}
                      className={`min-h-[30px] rounded-md px-3 font-semibold capitalize ${
                        previewState === st
                          ? 'bg-indigo-600 text-white'
                          : 'text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {st} State
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div
              className={`flex items-center justify-between rounded-xl border px-4 py-3 text-xs font-semibold ${
                contrast.aaNormal
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200'
                  : 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200'
              }`}
            >
              <span>Text / Background Contrast: {contrast.ratio}:1</span>
              <span>{contrast.aaNormal ? `WCAG ${contrast.ratingLabel} Pass` : 'Below WCAG AA (4.5:1)'}</span>
            </div>
          </div>

          {/* Style Controls */}
          <div className="space-y-3.5 rounded-xl border border-slate-200 bg-white p-5 lg:col-span-6 dark:border-slate-800 dark:bg-slate-900/70">
            <div>
              <label htmlFor="btn-label" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Button Text
              </label>
              <input
                id="btn-label"
                type="text"
                value={state.label}
                onChange={(e) => set({ ...state, label: e.target.value })}
                className="mt-1 min-h-[38px] w-full rounded-lg border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {[
                { id: 'btn-bg', label: 'Background', key: 'bgColor' as const },
                { id: 'btn-hbg', label: 'Hover Bg', key: 'hoverBgColor' as const },
                { id: 'btn-fg', label: 'Text Color', key: 'textColor' as const },
                { id: 'btn-bd', label: 'Border Color', key: 'borderColor' as const },
                { id: 'btn-ring', label: 'Focus Ring', key: 'focusRingColor' as const },
              ].map((c) => (
                <label
                  key={c.id}
                  htmlFor={c.id}
                  className="flex flex-col gap-1 text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  {c.label}
                  <input
                    id={c.id}
                    type="color"
                    value={state[c.key]}
                    onChange={(e) => set({ ...state, [c.key]: e.target.value.toUpperCase() })}
                    className="h-9 w-full cursor-pointer rounded-lg border border-slate-200 bg-transparent p-0.5 dark:border-slate-700"
                  />
                </label>
              ))}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {[
                { id: 'btn-px', label: 'Horizontal Padding', key: 'paddingX' as const, min: 8, max: 56 },
                { id: 'btn-py', label: 'Vertical Padding', key: 'paddingY' as const, min: 4, max: 28 },
                { id: 'btn-fs', label: 'Font Size', key: 'fontSize' as const, min: 12, max: 24 },
                { id: 'btn-rad', label: 'Border Radius', key: 'borderRadius' as const, min: 0, max: 40 },
                { id: 'btn-bw', label: 'Border Width', key: 'borderWidth' as const, min: 0, max: 4 },
              ].map((s) => (
                <div key={s.id}>
                  <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-300">
                    <label htmlFor={s.id}>{s.label}</label>
                    <span className="font-mono">{state[s.key]}px</span>
                  </div>
                  <input
                    id={s.id}
                    type="range"
                    min={s.min}
                    max={s.max}
                    value={state[s.key]}
                    onChange={(e) => set({ ...state, [s.key]: Number(e.target.value) })}
                    className="mt-1 w-full accent-indigo-600"
                  />
                </div>
              ))}
              <label className="flex cursor-pointer items-center gap-2 self-end pb-1 text-xs font-semibold text-slate-700 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={state.shadow}
                  onChange={(e) => set({ ...state, shadow: e.target.checked })}
                  className="h-4 w-4 rounded border-slate-300 text-indigo-600"
                />
                Include Elevation Shadow
              </label>
            </div>
          </div>
        </div>

        {/* Sanitized SVG Icon Inspector & Preview */}
        <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900/70">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">
                Sanitized SVG Icon Inspector
              </h2>
              <p className="text-[11px] text-slate-500">
                Paste SVG icon markup to strip active scripts/handlers via DOMPurify and preview safely as an image data URI.
              </p>
            </div>
            <div className="flex items-center gap-3 font-mono text-[11px] text-slate-600 dark:text-slate-300">
              <span>{sanitizedSvgInfo.elementCount} elements</span>
              <span>{sanitizedSvgInfo.bytes} B</span>
            </div>
          </div>
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
            <textarea
              aria-label="SVG icon markup input"
              rows={4}
              value={rawSvgIcon}
              onChange={(e) => setRawSvgIcon(e.target.value)}
              placeholder="<svg ...>...</svg>"
              className="rounded-lg border border-slate-200 bg-white p-2.5 font-mono text-xs lg:col-span-9 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
            <div className="flex flex-col items-center justify-center gap-2 rounded-lg border border-slate-200 bg-slate-50 p-4 lg:col-span-3 dark:border-slate-800 dark:bg-slate-950/50">
              {sanitizedSvgInfo.dataUrl ? (
                <img
                  src={sanitizedSvgInfo.dataUrl}
                  alt="Sanitized SVG icon preview"
                  className="h-12 w-12 object-contain"
                />
              ) : (
                <span className="text-xs text-slate-400">No valid SVG</span>
              )}
              {sanitizedSvgInfo.strippedUnsafe && (
                <span className="rounded bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800 dark:bg-amber-950/60 dark:text-amber-200">
                  Unsafe scripts/handlers stripped
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <CodeExportBlock title="Semantic HTML" code={htmlCode} downloadFileName="button.html" downloadMimeType="text/html;charset=utf-8" />
          <CodeExportBlock title="Accessible CSS (Hover & Focus-Visible)" code={cssCode} downloadFileName="button.css" />
        </div>
      </div>
    </ToolWorkspace>
  );
}
