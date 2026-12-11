import { useMemo, useState } from 'react';
import {
  BusinessDisclaimerBanner,
  CurrencySelect,
} from '../../components/business/BusinessDocShared';
import { ToolWorkspace } from '../../components/engine/ToolWorkspace';
import { formatMoneyFromMinor, type CurrencyCode } from '../../services/business/moneyMath';
import { calcLoanEmi } from '../../services/calculators/financialCalculators';
import type { ToolDefinition } from '../../types/tool';

export default function LoanEmiCalculatorTool({ tool }: { tool: ToolDefinition }) {
  const [currency, setCurrency] = useState<CurrencyCode>('INR');
  const [principal, setPrincipal] = useState('500000');
  const [rate, setRate] = useState('8.5');
  const [tenureValue, setTenureValue] = useState('5');
  const [tenureUnit, setTenureUnit] = useState<'years' | 'months'>('years');
  const [showFullSchedule, setShowFullSchedule] = useState(false);

  const tenureMonths = useMemo(() => {
    const raw = Number(tenureValue) || 0;
    return tenureUnit === 'years' ? Math.round(raw * 12) : Math.round(raw);
  }, [tenureValue, tenureUnit]);

  const result = useMemo(
    () =>
      calcLoanEmi({
        principal: Number(principal) || 0,
        annualRatePercent: Number(rate) || 0,
        tenureMonths,
      }),
    [principal, rate, tenureMonths],
  );

  const principalRatio =
    result.valid && result.totalPaymentMinor > 0
      ? (result.principalMinor / result.totalPaymentMinor) * 100
      : 100;
  const interestRatio = 100 - principalRatio;

  const visibleRows = showFullSchedule ? result.schedule : result.schedule.slice(0, 24);

  return (
    <ToolWorkspace
      tool={tool}
      onReset={() => {
        setCurrency('INR');
        setPrincipal('500000');
        setRate('8.5');
        setTenureValue('5');
        setTenureUnit('years');
        setShowFullSchedule(false);
      }}
    >
      <div className="space-y-5">
        <BusinessDisclaimerBanner text="Informational loan repayment estimate using standard reducing-balance amortization. Actual lender schedules may include processing fees, insurance, or differing day-count conventions." />

        <div className="grid grid-cols-1 gap-4 rounded-xl border border-slate-200 bg-white p-5 sm:grid-cols-2 lg:grid-cols-4 dark:border-slate-800 dark:bg-slate-900/70">
          <div>
            <label htmlFor="emi-principal" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Loan Principal
            </label>
            <input
              id="emi-principal"
              type="number"
              min="0"
              step="100"
              value={principal}
              onChange={(e) => setPrincipal(e.target.value)}
              className="mt-1 min-h-[38px] w-full rounded-lg border border-slate-200 bg-white px-3 font-mono text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>
          <div>
            <label htmlFor="emi-rate" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Annual Interest Rate (%)
            </label>
            <input
              id="emi-rate"
              type="number"
              min="0"
              max="100"
              step="0.05"
              value={rate}
              onChange={(e) => setRate(e.target.value)}
              className="mt-1 min-h-[38px] w-full rounded-lg border border-slate-200 bg-white px-3 font-mono text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>
          <div>
            <label htmlFor="emi-tenure" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Loan Duration
            </label>
            <div className="mt-1 flex gap-1.5">
              <input
                id="emi-tenure"
                type="number"
                min="1"
                step="1"
                value={tenureValue}
                onChange={(e) => setTenureValue(e.target.value)}
                className="min-h-[38px] w-full rounded-lg border border-slate-200 bg-white px-2.5 font-mono text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
              <select
                aria-label="Loan tenure unit"
                value={tenureUnit}
                onChange={(e) => setTenureUnit(e.target.value as 'years' | 'months')}
                className="min-h-[38px] rounded-lg border border-slate-200 bg-white px-2 text-xs font-semibold dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              >
                <option value="years">Years</option>
                <option value="months">Months</option>
              </select>
            </div>
          </div>
          <CurrencySelect id="emi-currency" value={currency} onChange={setCurrency} />
        </div>

        {!result.valid ? (
          <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300">
            {result.error}
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="rounded-xl border border-indigo-200 bg-indigo-50/70 p-4 dark:border-indigo-900/60 dark:bg-indigo-950/30">
                <p className="text-xs font-semibold text-indigo-700 dark:text-indigo-300">Monthly EMI</p>
                <p data-testid="emi-monthly-amount" className="mt-1 font-mono text-2xl font-extrabold text-indigo-950 dark:text-white">
                  {formatMoneyFromMinor(result.monthlyEmiMinor, currency)}
                </p>
                <p className="text-[11px] text-indigo-700/80 dark:text-indigo-300">
                  {result.months} monthly payments
                </p>
              </div>
              <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4 dark:border-amber-900/60 dark:bg-amber-950/30">
                <p className="text-xs font-semibold text-amber-800 dark:text-amber-300">Total Interest</p>
                <p data-testid="emi-total-interest" className="mt-1 font-mono text-2xl font-bold text-amber-950 dark:text-amber-100">
                  {formatMoneyFromMinor(result.totalInterestMinor, currency)}
                </p>
                <p className="text-[11px] text-amber-800/80 dark:text-amber-300">
                  {interestRatio.toFixed(1)}% of total payable
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900/70">
                <p className="text-xs font-semibold text-slate-500">Total Payment</p>
                <p data-testid="emi-total-payment" className="mt-1 font-mono text-2xl font-bold text-slate-900 dark:text-white">
                  {formatMoneyFromMinor(result.totalPaymentMinor, currency)}
                </p>
                <p className="text-[11px] text-slate-500">
                  Principal: {principalRatio.toFixed(1)}%
                </p>
              </div>
            </div>

            {/* Accessible inline SVG Principal vs Interest visual split */}
            <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900/70">
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">
                Principal vs. Interest Breakdown
              </p>
              <svg
                viewBox="0 0 600 28"
                className="h-7 w-full overflow-hidden rounded-lg"
                role="img"
                aria-label={`Principal ${principalRatio.toFixed(1)}%, Interest ${interestRatio.toFixed(1)}%`}
              >
                <rect x="0" y="0" width={principalRatio * 6} height="28" fill="#4f46e5" />
                <rect x={principalRatio * 6} y="0" width={interestRatio * 6} height="28" fill="#f59e0b" />
              </svg>
              <div className="mt-2 flex flex-wrap gap-4 text-xs text-slate-600 dark:text-slate-300">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-indigo-600" />
                  Principal ({principalRatio.toFixed(1)}%)
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-amber-500" />
                  Interest ({interestRatio.toFixed(1)}%)
                </span>
              </div>
            </div>

            {/* Amortization Schedule */}
            <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900/70">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">
                  Amortization Schedule ({result.schedule.length} months)
                </h2>
                {result.schedule.length > 24 && (
                  <button
                    type="button"
                    onClick={() => setShowFullSchedule((prev) => !prev)}
                    className="text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
                  >
                    {showFullSchedule ? 'Show first 24 months' : `Show all ${result.schedule.length} months`}
                  </button>
                )}
              </div>
              <div className="max-h-80 overflow-auto">
                <table className="w-full border-collapse text-left font-mono text-xs">
                  <thead className="sticky top-0 bg-slate-50 text-[10px] uppercase text-slate-600 dark:bg-slate-900 dark:text-slate-400">
                    <tr className="border-b border-slate-200 dark:border-slate-800">
                      <th className="py-2 pr-2">Month</th>
                      <th className="py-2 px-2 text-right">EMI</th>
                      <th className="py-2 px-2 text-right">Principal</th>
                      <th className="py-2 px-2 text-right">Interest</th>
                      <th className="py-2 pl-2 text-right">Balance</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                    {visibleRows.map((row) => (
                      <tr key={row.month}>
                        <td className="py-1.5 pr-2 text-slate-500">{row.month}</td>
                        <td className="py-1.5 px-2 text-right">{formatMoneyFromMinor(row.emiMinor, currency)}</td>
                        <td className="py-1.5 px-2 text-right text-indigo-700 dark:text-indigo-300">
                          {formatMoneyFromMinor(row.principalMinor, currency)}
                        </td>
                        <td className="py-1.5 px-2 text-right text-amber-700 dark:text-amber-300">
                          {formatMoneyFromMinor(row.interestMinor, currency)}
                        </td>
                        <td className="py-1.5 pl-2 text-right font-semibold">
                          {formatMoneyFromMinor(row.closingBalanceMinor, currency)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}
      </div>
    </ToolWorkspace>
  );
}
