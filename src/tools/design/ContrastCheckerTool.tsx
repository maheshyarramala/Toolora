import { ArrowLeftRight, CheckCircle2, Sparkles, XCircle } from 'lucide-react';
import { useMemo, useState } from 'react';
import { CopyTokenButton } from '../../components/design/DesignShared';
import { ToolWorkspace } from '../../components/engine/ToolWorkspace';
import {
  evaluateWcagContrast,
  parseColorString,
  rgbaToHex,
  suggestAccessibleForeground,
} from '../../services/design/colorService';
import type { ToolDefinition } from '../../types/tool';

export default function ContrastCheckerTool({ tool }: { tool: ToolDefinition }) {
  const [fgInput, setFgInput] = useState('#1E1B4B');
  const [bgInput, setBgInput] = useState('#FFFFFF');

  const fgRgba = useMemo(
    () => parseColorString(fgInput) ?? { r: 30, g: 27, b: 75, a: 1 },
    [fgInput],
  );
  const bgRgba = useMemo(
    () => parseColorString(bgInput) ?? { r: 255, g: 255, b: 255, a: 1 },
    [bgInput],
  );

  const fgValid = parseColorString(fgInput) !== null;
  const bgValid = parseColorString(bgInput) !== null;
  const fgHex = rgbaToHex(fgRgba);
  const bgHex = rgbaToHex(bgRgba);

  const result = useMemo(() => evaluateWcagContrast(fgRgba, bgRgba), [fgRgba, bgRgba]);

  const handleSwap = () => {
    setFgInput(bgHex);
    setBgInput(fgHex);
  };

  const handleAutoFix = (targetRatio: number) => {
    const fixed = suggestAccessibleForeground(fgRgba, bgRgba, targetRatio);
    setFgInput(rgbaToHex(fixed));
  };

  const checks = [
    { label: 'WCAG AA Normal Text', threshold: '4.5:1', pass: result.aaNormal },
    { label: 'WCAG AA Large Text (18pt / 14pt bold)', threshold: '3.0:1', pass: result.aaLarge },
    { label: 'WCAG AAA Normal Text', threshold: '7.0:1', pass: result.aaaNormal },
    { label: 'WCAG AAA Large Text', threshold: '4.5:1', pass: result.aaaLarge },
    { label: 'UI Components & Graphical Objects', threshold: '3.0:1', pass: result.uiComponent },
  ];

  return (
    <ToolWorkspace
      tool={tool}
      onReset={() => {
        setFgInput('#1E1B4B');
        setBgInput('#FFFFFF');
      }}
    >
      <div className="space-y-5">
        <div className="grid grid-cols-1 gap-4 rounded-xl border border-slate-200 bg-white p-5 md:grid-cols-12 dark:border-slate-800 dark:bg-slate-900/70">
          <div className="md:col-span-5">
            <label htmlFor="wcag-fg" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Foreground (Text) Color
            </label>
            <div className="mt-1.5 flex items-center gap-2">
              <input
                aria-label="Pick foreground color"
                type="color"
                value={fgHex}
                onChange={(e) => setFgInput(e.target.value.toUpperCase())}
                className="h-[38px] w-12 cursor-pointer rounded-lg border border-slate-200 bg-transparent p-0.5 dark:border-slate-700"
              />
              <input
                id="wcag-fg"
                type="text"
                value={fgInput}
                onChange={(e) => setFgInput(e.target.value)}
                className="min-h-[38px] flex-1 rounded-lg border border-slate-200 bg-white px-3 font-mono text-xs uppercase dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
              <CopyTokenButton value={fgHex} />
            </div>
            {!fgValid && <p className="mt-1 text-xs text-rose-600">Enter a valid HEX, RGB, or HSL value.</p>}
          </div>

          <div className="flex items-end justify-center md:col-span-2">
            <button
              type="button"
              onClick={handleSwap}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <ArrowLeftRight className="h-3.5 w-3.5" aria-hidden="true" />
              Swap
            </button>
          </div>

          <div className="md:col-span-5">
            <label htmlFor="wcag-bg" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Background Surface Color
            </label>
            <div className="mt-1.5 flex items-center gap-2">
              <input
                aria-label="Pick background color"
                type="color"
                value={bgHex}
                onChange={(e) => setBgInput(e.target.value.toUpperCase())}
                className="h-[38px] w-12 cursor-pointer rounded-lg border border-slate-200 bg-transparent p-0.5 dark:border-slate-700"
              />
              <input
                id="wcag-bg"
                type="text"
                value={bgInput}
                onChange={(e) => setBgInput(e.target.value)}
                className="min-h-[38px] flex-1 rounded-lg border border-slate-200 bg-white px-3 font-mono text-xs uppercase dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
              <CopyTokenButton value={bgHex} />
            </div>
            {!bgValid && <p className="mt-1 text-xs text-rose-600">Enter a valid HEX, RGB, or HSL value.</p>}
          </div>
        </div>

        {/* Score Banner + Suggestions */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 lg:col-span-5 dark:border-slate-800 dark:bg-slate-900/70">
            <div>
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                WCAG 2.1 Contrast Ratio
              </span>
              <div className="mt-1 flex items-baseline gap-3">
                <span data-testid="wcag-ratio" className="font-mono text-4xl font-extrabold text-slate-950 dark:text-white">
                  {result.ratio.toFixed(2)}:1
                </span>
                <span
                  className={`rounded-md px-2.5 py-1 text-xs font-bold ${
                    result.aaaNormal
                      ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200'
                      : result.aaNormal
                        ? 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-200'
                        : 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-200'
                  }`}
                >
                  {result.ratingLabel}
                </span>
              </div>
            </div>

            {!result.aaaNormal && (
              <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-200 pt-4 dark:border-slate-800">
                {!result.aaNormal && (
                  <button
                    type="button"
                    onClick={() => handleAutoFix(4.5)}
                    className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg bg-indigo-600 px-3 text-xs font-semibold text-white hover:bg-indigo-700"
                  >
                    <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                    Suggest Nearest AA (4.5:1)
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleAutoFix(7.0)}
                  className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-3 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 dark:border-indigo-900/60 dark:bg-indigo-950/60 dark:text-indigo-200"
                >
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  Suggest Nearest AAA (7.0:1)
                </button>
              </div>
            )}
          </div>

          <div className="space-y-2 rounded-xl border border-slate-200 bg-white p-5 lg:col-span-7 dark:border-slate-800 dark:bg-slate-900/70">
            <h2 className="mb-2 text-sm font-bold text-slate-900 dark:text-white">
              Accessibility Compliance Checklist
            </h2>
            {checks.map((item) => (
              <div
                key={item.label}
                className="flex items-center justify-between rounded-lg border border-slate-200/80 px-3 py-2 text-xs dark:border-slate-800"
              >
                <span className="font-medium text-slate-700 dark:text-slate-300">
                  {item.label}{' '}
                  <span className="font-mono text-slate-400">({item.threshold})</span>
                </span>
                <span
                  className={`inline-flex items-center gap-1 font-bold ${
                    item.pass ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
                  }`}
                >
                  {item.pass ? (
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <XCircle className="h-4 w-4" aria-hidden="true" />
                  )}
                  {item.pass ? 'Pass' : 'Fail'}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Live Sample Specimen */}
        <div
          className="space-y-3 rounded-2xl border border-slate-200 p-6 shadow-xs dark:border-slate-700"
          style={{ backgroundColor: bgHex, color: fgHex }}
        >
          <p className="text-2xl font-extrabold tracking-tight">
            Large Heading Specimen (24px Bold)
          </p>
          <p className="max-w-2xl text-sm leading-relaxed">
            Body copy specimen (14px regular): Readable typography requires sufficient luminance
            separation between text and background surfaces across light, dark, and low-glare
            viewing conditions.
          </p>
          <div className="pt-1">
            <span
              className="inline-block rounded-lg px-3.5 py-2 text-xs font-bold"
              style={{ border: `2px solid ${fgHex}` }}
            >
              UI Border &amp; Control Specimen
            </span>
          </div>
        </div>
      </div>
    </ToolWorkspace>
  );
}
