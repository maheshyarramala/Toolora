import { useMemo, useState } from 'react';
import { CurrencySelect } from '../../components/business/BusinessDocShared';
import { ToolWorkspace } from '../../components/engine/ToolWorkspace';
import { formatMoneyFromMinor, type CurrencyCode } from '../../services/business/moneyMath';
import {
  calcCompoundInterest,
  COMPOUND_FREQUENCY_MAP,
  type CompoundFrequency,
} from '../../services/calculators/financialCalculators';
import type { ToolDefinition } from '../../types/tool';

export default function CompoundInterestCalculatorTool({ tool }: { tool: ToolDefinition }) {
  const [currency, setCurrency] = useState<CurrencyCode>('USD');
  const [principal, setPrincipal] = useState('10000');
  const [rate, setRate] = useState('8');
  const [years, setYears] = useState('10');
  const [frequency, setFrequency] = useState<CompoundFrequency>('monthly');
  const [monthlyContribution, setMonthlyContribution] = useState('250');

  const result = useMemo(
    () =>
      calcCompoundInterest({
        principal: Number(principal) || 0,
        annualRatePercent: Number(rate) || 0,
        years: Number(years) || 0,
        frequency,
        monthlyContribution: Number(monthlyContribution) || 0,
      }),
    [principal, rate, years, frequency, monthlyContribution],
  );

  const maxBalance = Math.max(1, result.finalBalanceMinor);

  return (
    <ToolWorkspace
      tool={tool}
      onReset={() => {
        setCurrency('USD');
        setPrincipal('10000');
        setRate('8');
        setYears('10');
        setFrequency('monthly');
        setMonthlyContribution('250');
      }}
    >
      <div className="space-y-5">
        <div className="grid grid-cols-1 gap-4 rounded-xl border border-slate-200 bg-white p-5 sm:grid-cols-2 lg:grid-cols-3 dark:border-slate-800 dark:bg-slate-900/70">
          <div>
            <label htmlFor="ci-principal" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Initial Principal
            </label>
            <input
              id="ci-principal"
              type="number"
              min="0"
              step="100"
              value={principal}
              onChange={(e) => setPrincipal(e.target.value)}
              className="mt-1 min-h-[38px] w-full rounded-lg border border-slate-200 bg-white px-3 font-mono text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>
          <div>
            <label htmlFor="ci-contrib" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Monthly Contribution (optional)
            </label>
            <input
              id="ci-contrib"
              type="number"
              min="0"
              step="10"
              value={monthlyContribution}
              onChange={(e) => setMonthlyContribution(e.target.value)}
              className="mt-1 min-h-[38px] w-full rounded-lg border border-slate-200 bg-white px-3 font-mono text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>
          <div>
            <label htmlFor="ci-rate" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Annual Interest Rate (%)
            </label>
            <input
              id="ci-rate"
              type="number"
              min="0"
              max="100"
              step="0.1"
              value={rate}
              onChange={(e) => setRate(e.target.value)}
              className="mt-1 min-h-[38px] w-full rounded-lg border border-slate-200 bg-white px-3 font-mono text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>
          <div>
            <label htmlFor="ci-years" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Duration (Years)
            </label>
            <input
              id="ci-years"
              type="number"
              min="1"
              max="100"
              step="1"
              value={years}
              onChange={(e) => setYears(e.target.value)}
              className="mt-1 min-h-[38px] w-full rounded-lg border border-slate-200 bg-white px-3 font-mono text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>
          <div>
            <label htmlFor="ci-freq" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Compounding Frequency
            </label>
            <select
              id="ci-freq"
              value={frequency}
              onChange={(e) => setFrequency(e.target.value as CompoundFrequency)}
              className="mt-1 min-h-[38px] w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              {(Object.keys(COMPOUND_FREQUENCY_MAP) as CompoundFrequency[]).map((k) => (
                <option key={k} value={k}>
                  {COMPOUND_FREQUENCY_MAP[k].label}
                </option>
              ))}
            </select>
          </div>
          <CurrencySelect id="ci-currency" value={currency} onChange={setCurrency} />
        </div>

        {!result.valid ? (
          <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300">
            {result.error}
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900/70">
                <p className="text-xs font-semibold text-slate-500">Total Contributed</p>
                <p className="mt-1 font-mono text-xl font-bold text-slate-900 dark:text-white">
                  {formatMoneyFromMinor(result.totalContributedMinor, currency)}
                </p>
              </div>
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 dark:border-emerald-900/60 dark:bg-emerald-950/30">
                <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">Compound Interest Earned</p>
                <p data-testid="ci-total-interest" className="mt-1 font-mono text-xl font-extrabold text-emerald-900 dark:text-emerald-100">
                  {formatMoneyFromMinor(result.totalInterestMinor, currency)}
                </p>
              </div>
              <div className="rounded-xl border border-indigo-200 bg-indigo-50/70 p-4 dark:border-indigo-900/60 dark:bg-indigo-950/30">
                <p className="text-xs font-semibold text-indigo-700 dark:text-indigo-300">Final Balance</p>
                <p data-testid="ci-final-balance" className="mt-1 font-mono text-2xl font-extrabold text-indigo-950 dark:text-white">
                  {formatMoneyFromMinor(result.finalBalanceMinor, currency)}
                </p>
              </div>
            </div>

            {/* Inline SVG Growth Bar Chart */}
            {result.yearlyBreakdown.length > 0 && (
              <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900/70">
                <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">
                  Year-by-Year Growth Chart
                </p>
                <svg
                  viewBox="0 0 600 180"
                  className="h-44 w-full"
                  role="img"
                  aria-label="Compound interest growth chart over time"
                >
                  {result.yearlyBreakdown.map((pt, idx) => {
                    const count = result.yearlyBreakdown.length;
                    const slotW = 580 / count;
                    const barW = Math.max(4, slotW * 0.68);
                    const x = 10 + idx * slotW + (slotW - barW) / 2;
                    const totalH = (pt.balanceMinor / maxBalance) * 145;
                    const contribH = (pt.contributedMinor / maxBalance) * 145;
                    const intH = Math.max(0, totalH - contribH);
                    return (
                      <g key={pt.year}>
                        <rect
                          x={x}
                          y={160 - contribH}
                          width={barW}
                          height={contribH}
                          rx="2"
                          fill="#4f46e5"
                        />
                        <rect
                          x={x}
                          y={160 - contribH - intH}
                          width={barW}
                          height={intH}
                          rx="2"
                          fill="#10b981"
                        />
                        {(count <= 15 || idx === 0 || idx === count - 1 || idx % Math.ceil(count / 10) === 0) && (
                          <text
                            x={x + barW / 2}
                            y="175"
                            textAnchor="middle"
                            fontSize="9"
                            fill="#64748b"
                          >
                            Y{pt.year}
                          </text>
                        )}
                      </g>
                    );
                  })}
                </svg>
                <div className="mt-2 flex gap-4 text-xs text-slate-600 dark:text-slate-300">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-sm bg-indigo-600" />
                    Contributions
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-sm bg-emerald-500" />
                    Compound Interest
                  </span>
                </div>
              </div>
            )}

            <div className="max-h-64 overflow-auto rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900/70">
              <table className="w-full border-collapse text-left font-mono text-xs">
                <thead className="sticky top-0 bg-slate-50 text-[10px] uppercase text-slate-600 dark:bg-slate-900 dark:text-slate-400">
                  <tr className="border-b border-slate-200 dark:border-slate-800">
                    <th className="py-2 pr-2">Year</th>
                    <th className="py-2 px-2 text-right">Contributed</th>
                    <th className="py-2 px-2 text-right">Interest</th>
                    <th className="py-2 pl-2 text-right">Balance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                  {result.yearlyBreakdown.map((pt) => (
                    <tr key={pt.year}>
                      <td className="py-1.5 pr-2 text-slate-500">Year {pt.year}</td>
                      <td className="py-1.5 px-2 text-right">{formatMoneyFromMinor(pt.contributedMinor, currency)}</td>
                      <td className="py-1.5 px-2 text-right text-emerald-700 dark:text-emerald-300">
                        {formatMoneyFromMinor(pt.interestMinor, currency)}
                      </td>
                      <td className="py-1.5 pl-2 text-right font-semibold">
                        {formatMoneyFromMinor(pt.balanceMinor, currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </ToolWorkspace>
  );
}
