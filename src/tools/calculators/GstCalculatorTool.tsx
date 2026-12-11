import { useMemo, useState } from 'react';
import {
  BusinessDisclaimerBanner,
  CurrencySelect,
} from '../../components/business/BusinessDocShared';
import { ToolWorkspace } from '../../components/engine/ToolWorkspace';
import { formatMoneyFromMinor, type CurrencyCode } from '../../services/business/moneyMath';
import {
  calcIndianGst,
  type GstCalculationMode,
  type GstSupplyType,
} from '../../services/calculators/financialCalculators';
import type { ToolDefinition } from '../../types/tool';

const GST_SLABS = [0, 5, 12, 18, 28];

export default function GstCalculatorTool({ tool }: { tool: ToolDefinition }) {
  const [currency, setCurrency] = useState<CurrencyCode>('INR');
  const [amount, setAmount] = useState('10000');
  const [rate, setRate] = useState('18');
  const [mode, setMode] = useState<GstCalculationMode>('exclusive');
  const [supplyType, setSupplyType] = useState<GstSupplyType>('intra-state');

  const result = useMemo(
    () =>
      calcIndianGst({
        amount: Number(amount) || 0,
        ratePercent: Number(rate) || 0,
        mode,
        supplyType,
      }),
    [amount, rate, mode, supplyType],
  );

  return (
    <ToolWorkspace
      tool={tool}
      onReset={() => {
        setCurrency('INR');
        setAmount('10000');
        setRate('18');
        setMode('exclusive');
        setSupplyType('intra-state');
      }}
    >
      <div className="space-y-5">
        <BusinessDisclaimerBanner text="Informational GST estimate calculated locally in your browser. Verify HSN/SAC rate applicability and rounding rules with a qualified tax advisor before filing." />

        <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900/70">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label htmlFor="gst-amount" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                {mode === 'exclusive' ? 'Base Amount (Excl. GST)' : 'Total Amount (Incl. GST)'}
              </label>
              <input
                id="gst-amount"
                type="number"
                min="0"
                step="0.01"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="mt-1 min-h-[38px] w-full rounded-lg border border-slate-200 bg-white px-3 font-mono text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            <div>
              <label htmlFor="gst-rate" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                GST Rate (%)
              </label>
              <input
                id="gst-rate"
                type="number"
                min="0"
                max="100"
                step="0.01"
                value={rate}
                onChange={(e) => setRate(e.target.value)}
                className="mt-1 min-h-[38px] w-full rounded-lg border border-slate-200 bg-white px-3 font-mono text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            <div>
              <label htmlFor="gst-mode" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Calculation Mode
              </label>
              <select
                id="gst-mode"
                value={mode}
                onChange={(e) => setMode(e.target.value as GstCalculationMode)}
                className="mt-1 min-h-[38px] w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              >
                <option value="exclusive">Add GST (Exclusive)</option>
                <option value="inclusive">Remove GST (Inclusive)</option>
              </select>
            </div>

            <CurrencySelect id="gst-currency" value={currency} onChange={setCurrency} />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-slate-500">Indian GST Slabs:</span>
              {GST_SLABS.map((slab) => (
                <button
                  key={slab}
                  type="button"
                  onClick={() => setRate(String(slab))}
                  className={`min-h-[32px] rounded-lg border px-2.5 font-mono text-xs font-semibold transition ${
                    Number(rate) === slab
                      ? 'border-indigo-500 bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-200'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                  }`}
                >
                  {slab}%
                </button>
              ))}
            </div>

            <div className="inline-flex rounded-lg border border-slate-200 p-0.5 dark:border-slate-700">
              <button
                type="button"
                onClick={() => setSupplyType('intra-state')}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                  supplyType === 'intra-state'
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                Intra-state (CGST + SGST)
              </button>
              <button
                type="button"
                onClick={() => setSupplyType('inter-state')}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                  supplyType === 'inter-state'
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                Inter-state (IGST)
              </button>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900/70">
            <p className="text-xs font-semibold text-slate-500">Taxable Base Amount</p>
            <p data-testid="gst-base-amount" className="mt-1 font-mono text-xl font-bold text-slate-900 dark:text-white">
              {formatMoneyFromMinor(result.baseAmountMinor, currency)}
            </p>
          </div>

          <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4 dark:border-amber-900/60 dark:bg-amber-950/30">
            <p className="text-xs font-semibold text-amber-800 dark:text-amber-300">
              Total GST ({result.ratePercent}%)
            </p>
            <p data-testid="gst-tax-amount" className="mt-1 font-mono text-xl font-extrabold text-amber-950 dark:text-amber-100">
              {formatMoneyFromMinor(result.gstAmountMinor, currency)}
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900/70">
            {supplyType === 'intra-state' ? (
              <>
                <p className="text-xs font-semibold text-slate-500">
                  CGST ({result.ratePercent / 2}%) + SGST ({result.ratePercent / 2}%)
                </p>
                <p data-testid="gst-split-amount" className="mt-1 font-mono text-sm font-bold text-slate-900 dark:text-white">
                  {formatMoneyFromMinor(result.cgstMinor, currency)} +{' '}
                  {formatMoneyFromMinor(result.sgstMinor, currency)}
                </p>
              </>
            ) : (
              <>
                <p className="text-xs font-semibold text-slate-500">IGST ({result.ratePercent}%)</p>
                <p data-testid="gst-split-amount" className="mt-1 font-mono text-xl font-bold text-slate-900 dark:text-white">
                  {formatMoneyFromMinor(result.igstMinor, currency)}
                </p>
              </>
            )}
          </div>

          <div className="rounded-xl border border-indigo-200 bg-indigo-50/70 p-4 dark:border-indigo-900/60 dark:bg-indigo-950/30">
            <p className="text-xs font-semibold text-indigo-700 dark:text-indigo-300">
              Final Total (Incl. GST)
            </p>
            <p data-testid="gst-total-amount" className="mt-1 font-mono text-xl font-extrabold text-indigo-950 dark:text-white">
              {formatMoneyFromMinor(result.totalAmountMinor, currency)}
            </p>
          </div>
        </div>

        <p className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-2.5 font-mono text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-950/50 dark:text-slate-300">
          Formula: {result.formula}
        </p>
      </div>
    </ToolWorkspace>
  );
}
