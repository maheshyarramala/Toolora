import React, { useMemo, useState } from 'react';
import { ArrowLeftRight, Check, Copy } from 'lucide-react';
import { ToolWorkspace } from '../../components/engine/ToolWorkspace';
import {
  convertUnit,
  formatUnitNumber,
  UNIT_CATEGORIES,
  type UnitCategoryId,
} from '../../services/productivity/productivityService';
import type { ToolWorkspaceProps } from '../../types/tool';

export const UnitConverterTool: React.FC<ToolWorkspaceProps> = ({ tool }) => {
  const [categoryId, setCategoryId] = useState<UnitCategoryId>('length');
  const [inputValue, setInputValue] = useState('1');
  const [fromUnit, setFromUnit] = useState('m');
  const [toUnit, setToUnit] = useState('ft');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const category = useMemo(
    () => UNIT_CATEGORIES.find((c) => c.id === categoryId) ?? UNIT_CATEGORIES[0],
    [categoryId],
  );

  const handleCategoryChange = (nextId: UnitCategoryId) => {
    const nextCat = UNIT_CATEGORIES.find((c) => c.id === nextId);
    setCategoryId(nextId);
    if (nextCat) {
      setFromUnit(nextCat.defaultFrom);
      setToUnit(nextCat.defaultTo);
    }
  };

  const numericValue = useMemo(() => {
    const trimmed = inputValue.trim();
    if (!trimmed) return Number.NaN;
    return Number(trimmed);
  }, [inputValue]);

  const convertedPrimary = useMemo(() => {
    if (!Number.isFinite(numericValue)) return Number.NaN;
    return convertUnit(categoryId, numericValue, fromUnit, toUnit);
  }, [categoryId, numericValue, fromUnit, toUnit]);

  const allComparisons = useMemo(() => {
    return category.units.map((u) => ({
      unit: u,
      value: Number.isFinite(numericValue)
        ? convertUnit(categoryId, numericValue, fromUnit, u.id)
        : Number.NaN,
    }));
  }, [category, categoryId, numericValue, fromUnit]);

  const fromUnitMeta = category.units.find((u) => u.id === fromUnit);
  const toUnitMeta = category.units.find((u) => u.id === toUnit);

  const handleSwap = () => {
    setFromUnit(toUnit);
    setToUnit(fromUnit);
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId(null), 1500);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleReset = () => {
    setCategoryId('length');
    setInputValue('1');
    setFromUnit('m');
    setToUnit('ft');
  };

  return (
    <ToolWorkspace tool={tool} onReset={handleReset}>
      <div className="space-y-6">
        {/* Category Selector */}
        <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Unit category">
          {UNIT_CATEGORIES.map((cat) => {
            const active = cat.id === categoryId;
            return (
              <button
                key={cat.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => handleCategoryChange(cat.id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold border transition-colors ${
                  active
                    ? 'bg-blue-600 text-white border-blue-600'
                    : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                {cat.label}
              </button>
            );
          })}
        </div>

        {/* Primary Converter Card */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-[1fr_auto_1fr] gap-4 items-end">
            <div className="space-y-2">
              <label
                htmlFor="unit-input-value"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Value & Source Unit
              </label>
              <input
                id="unit-input-value"
                type="number"
                step="any"
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2.5 text-base font-mono font-semibold text-slate-900 dark:text-white"
              />
              <select
                aria-label="Source unit"
                value={fromUnit}
                onChange={(e) => setFromUnit(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
              >
                {category.units.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.label} ({u.symbol})
                  </option>
                ))}
              </select>
            </div>

            <div className="flex justify-center pb-1">
              <button
                type="button"
                onClick={handleSwap}
                aria-label="Swap source and target units"
                className="inline-flex items-center justify-center w-10 h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition-colors"
              >
                <ArrowLeftRight className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Converted Result
                </span>
                <button
                  type="button"
                  disabled={!Number.isFinite(convertedPrimary)}
                  onClick={() =>
                    void handleCopy(
                      'primary',
                      `${formatUnitNumber(convertedPrimary)} ${toUnitMeta?.symbol ?? ''}`.trim(),
                    )
                  }
                  className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline disabled:opacity-40"
                >
                  {copiedId === 'primary' ? (
                    <Check className="w-3.5 h-3.5" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  {copiedId === 'primary' ? 'Copied' : 'Copy'}
                </button>
              </div>
              <div
                aria-live="polite"
                className="w-full rounded-lg border border-blue-200 dark:border-blue-900/60 bg-blue-50/70 dark:bg-blue-950/30 px-3 py-2.5 text-base font-mono font-bold text-blue-900 dark:text-blue-100"
              >
                {formatUnitNumber(convertedPrimary)} {toUnitMeta?.symbol ?? ''}
              </div>
              <select
                aria-label="Target unit"
                value={toUnit}
                onChange={(e) => setToUnit(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
              >
                {category.units.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.label} ({u.symbol})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {Number.isFinite(convertedPrimary) && fromUnitMeta && toUnitMeta && (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {formatUnitNumber(numericValue)} {fromUnitMeta.label} ({fromUnitMeta.symbol}) ={' '}
              <strong className="text-slate-800 dark:text-slate-200">
                {formatUnitNumber(convertedPrimary)} {toUnitMeta.label} ({toUnitMeta.symbol})
              </strong>
            </p>
          )}
        </div>

        {/* All Units Comparison Grid */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            All {category.label} Equivalents
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {allComparisons.map(({ unit, value }) => (
              <button
                key={unit.id}
                type="button"
                onClick={() =>
                  void handleCopy(unit.id, `${formatUnitNumber(value)} ${unit.symbol}`)
                }
                className={`text-left rounded-lg border p-3 transition-colors ${
                  unit.id === toUnit
                    ? 'border-blue-300 dark:border-blue-800 bg-blue-50/50 dark:bg-blue-950/20'
                    : 'border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40 hover:bg-slate-100 dark:hover:bg-slate-800/70'
                }`}
              >
                <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                  <span>{unit.label}</span>
                  <span className="font-mono font-semibold">{unit.symbol}</span>
                </div>
                <div className="mt-1 flex items-center justify-between gap-2">
                  <span className="font-mono text-sm font-bold text-slate-900 dark:text-white truncate">
                    {formatUnitNumber(value)}
                  </span>
                  <span className="text-[11px] text-blue-600 dark:text-blue-400 shrink-0">
                    {copiedId === unit.id ? 'Copied' : 'Copy'}
                  </span>
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>
    </ToolWorkspace>
  );
};

export default UnitConverterTool;
