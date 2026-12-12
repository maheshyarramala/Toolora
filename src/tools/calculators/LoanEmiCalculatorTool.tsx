import { Download, Scale, Sparkles } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  BusinessDisclaimerBanner,
  CurrencySelect,
} from '../../components/business/BusinessDocShared';
import { ToolWorkspace } from '../../components/engine/ToolWorkspace';
import {
  formatMoneyFromMinor,
  fromMinorUnits,
  type CurrencyCode,
} from '../../services/business/moneyMath';
import {
  aggregateAmortizationByYear,
  calcLoanEmi,
  simulateLoanPrepayment,
} from '../../services/calculators/financialCalculators';
import { serializeCsv } from '../../services/data/csvCoreService';
import { downloadBlob } from '../../services/fileService';
import type { ToolDefinition } from '../../types/tool';

const LOAN_PRESETS = [
  { label: 'Home Loan', principal: '5000000', rate: '8.5', tenureValue: '20', tenureUnit: 'years' as const },
  { label: 'Car Loan', principal: '1000000', rate: '9.2', tenureValue: '5', tenureUnit: 'years' as const },
  { label: 'Personal Loan', principal: '300000', rate: '12.5', tenureValue: '3', tenureUnit: 'years' as const },
];

export default function LoanEmiCalculatorTool({ tool }: { tool: ToolDefinition }) {
  const [currency, setCurrency] = useState<CurrencyCode>('INR');
  const [principal, setPrincipal] = useState('500000');
  const [rate, setRate] = useState('8.5');
  const [tenureValue, setTenureValue] = useState('5');
  const [tenureUnit, setTenureUnit] = useState<'years' | 'months'>('years');
  const [showFullSchedule, setShowFullSchedule] = useState(false);
  const [scheduleView, setScheduleView] = useState<'monthly' | 'yearly'>('monthly');

  // Prepayment simulator
  const [extraMonthly, setExtraMonthly] = useState('0');
  const [lumpSumAmount, setLumpSumAmount] = useState('0');
  const [lumpSumMonth, setLumpSumMonth] = useState('12');

  // Scenario B comparison
  const [compareEnabled, setCompareEnabled] = useState(false);
  const [altRate, setAltRate] = useState('7.75');
  const [altYears, setAltYears] = useState('5');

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

  const prepayment = useMemo(
    () =>
      simulateLoanPrepayment({
        principal: Number(principal) || 0,
        annualRatePercent: Number(rate) || 0,
        tenureMonths,
        extraMonthlyPayment: Number(extraMonthly) || 0,
        lumpSumAmount: Number(lumpSumAmount) || 0,
        lumpSumMonth: Number(lumpSumMonth) || 1,
      }),
    [principal, rate, tenureMonths, extraMonthly, lumpSumAmount, lumpSumMonth],
  );

  const hasPrepayment = (Number(extraMonthly) || 0) > 0 || (Number(lumpSumAmount) || 0) > 0;
  const activeSchedule = hasPrepayment ? prepayment.schedule : result.schedule;
  const yearlySchedule = useMemo(() => aggregateAmortizationByYear(activeSchedule), [activeSchedule]);

  const compareResult = useMemo(
    () =>
      compareEnabled
        ? calcLoanEmi({
            principal: Number(principal) || 0,
            annualRatePercent: Number(altRate) || 0,
            tenureMonths: Math.max(1, Math.round((Number(altYears) || 1) * 12)),
          })
        : null,
    [compareEnabled, principal, altRate, altYears],
  );

  const principalRatio =
    result.valid && result.totalPaymentMinor > 0
      ? (result.principalMinor / result.totalPaymentMinor) * 100
      : 100;
  const interestRatio = 100 - principalRatio;

  const visibleRows = showFullSchedule ? activeSchedule : activeSchedule.slice(0, 24);

  const exportScheduleCsv = () => {
    if (!result.valid) return;
    if (scheduleView === 'yearly') {
      const csv = serializeCsv(
        ['Year', 'Total Payment', 'Principal Paid', 'Interest Paid', 'Closing Balance'],
        yearlySchedule.map((row) => [
          String(row.year),
          fromMinorUnits(row.totalPaymentMinor).toFixed(2),
          fromMinorUnits(row.principalMinor).toFixed(2),
          fromMinorUnits(row.interestMinor).toFixed(2),
          fromMinorUnits(row.closingBalanceMinor).toFixed(2),
        ]),
      );
      downloadBlob(new Blob([csv], { type: 'text/csv;charset=utf-8' }), 'loan-amortization-yearly.csv');
      return;
    }
    const csv = serializeCsv(
      ['Month', 'EMI', 'Principal', 'Interest', 'Closing Balance'],
      activeSchedule.map((row) => [
        String(row.month),
        fromMinorUnits(row.emiMinor).toFixed(2),
        fromMinorUnits(row.principalMinor).toFixed(2),
        fromMinorUnits(row.interestMinor).toFixed(2),
        fromMinorUnits(row.closingBalanceMinor).toFixed(2),
      ]),
    );
    downloadBlob(new Blob([csv], { type: 'text/csv;charset=utf-8' }), 'loan-amortization-monthly.csv');
  };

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
        setScheduleView('monthly');
        setExtraMonthly('0');
        setLumpSumAmount('0');
        setLumpSumMonth('12');
        setCompareEnabled(false);
        setAltRate('7.75');
        setAltYears('5');
      }}
    >
      <div className="space-y-5">
        <BusinessDisclaimerBanner text="Informational loan repayment estimate using standard reducing-balance amortization. Actual lender schedules may include processing fees, insurance, or differing day-count conventions." />

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-slate-500">Quick Presets:</span>
            {LOAN_PRESETS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => {
                  setPrincipal(preset.principal);
                  setRate(preset.rate);
                  setTenureValue(preset.tenureValue);
                  setTenureUnit(preset.tenureUnit);
                }}
                className="min-h-[32px] rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              >
                {preset.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setCompareEnabled((prev) => !prev)}
            className={`inline-flex min-h-[32px] items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition ${
              compareEnabled
                ? 'border-indigo-500 bg-indigo-50 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-200'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
            }`}
          >
            <Scale className="h-3.5 w-3.5" />
            {compareEnabled ? 'Hide Scenario B' : 'Compare Scenario B'}
          </button>
        </div>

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

        {/* Prepayment Simulator */}
        <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900/70">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-700 dark:text-slate-300">
              Prepayment Simulator (Optional)
            </h2>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label htmlFor="emi-extra-monthly" className="block text-xs font-semibold text-slate-600 dark:text-slate-400">
                Extra Monthly Payment
              </label>
              <input
                id="emi-extra-monthly"
                type="number"
                min="0"
                step="100"
                value={extraMonthly}
                onChange={(e) => setExtraMonthly(e.target.value)}
                className="mt-1 min-h-[36px] w-full rounded-lg border border-slate-200 bg-white px-3 font-mono text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
            <div>
              <label htmlFor="emi-lump-sum" className="block text-xs font-semibold text-slate-600 dark:text-slate-400">
                One-Time Lump-Sum Prepayment
              </label>
              <input
                id="emi-lump-sum"
                type="number"
                min="0"
                step="500"
                value={lumpSumAmount}
                onChange={(e) => setLumpSumAmount(e.target.value)}
                className="mt-1 min-h-[36px] w-full rounded-lg border border-slate-200 bg-white px-3 font-mono text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
            <div>
              <label htmlFor="emi-lump-month" className="block text-xs font-semibold text-slate-600 dark:text-slate-400">
                Apply Lump-Sum at Month #
              </label>
              <input
                id="emi-lump-month"
                type="number"
                min="1"
                max={Math.max(1, tenureMonths)}
                step="1"
                value={lumpSumMonth}
                onChange={(e) => setLumpSumMonth(e.target.value)}
                className="mt-1 min-h-[36px] w-full rounded-lg border border-slate-200 bg-white px-3 font-mono text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
          </div>

          {hasPrepayment && result.valid && (
            <div className="grid grid-cols-1 gap-3 rounded-lg border border-emerald-200 bg-emerald-50/70 p-3 sm:grid-cols-3 dark:border-emerald-900/60 dark:bg-emerald-950/30">
              <div>
                <p className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">Interest Saved</p>
                <p data-testid="emi-prepay-saved" className="font-mono text-lg font-extrabold text-emerald-950 dark:text-emerald-100">
                  {formatMoneyFromMinor(prepayment.interestSavedMinor, currency)}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">Months Reduced</p>
                <p className="font-mono text-lg font-extrabold text-emerald-950 dark:text-emerald-100">
                  {prepayment.monthsSaved} months
                </p>
              </div>
              <div>
                <p className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">New Payoff Duration</p>
                <p className="font-mono text-lg font-extrabold text-emerald-950 dark:text-emerald-100">
                  {prepayment.newMonths} months ({(prepayment.newMonths / 12).toFixed(1)} yrs)
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Scenario B Comparison */}
        {compareEnabled && result.valid && (
          <div className="space-y-3 rounded-xl border border-indigo-200 bg-indigo-50/40 p-4 dark:border-indigo-900/60 dark:bg-indigo-950/20">
            <h2 className="text-xs font-semibold uppercase tracking-wide text-indigo-700 dark:text-indigo-300">
              Scenario B Comparison (Same Principal)
            </h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label htmlFor="emi-alt-rate" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Scenario B Rate (%)
                </label>
                <input
                  id="emi-alt-rate"
                  type="number"
                  min="0"
                  max="100"
                  step="0.05"
                  value={altRate}
                  onChange={(e) => setAltRate(e.target.value)}
                  className="mt-1 min-h-[36px] w-full rounded-lg border border-slate-200 bg-white px-3 font-mono text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>
              <div>
                <label htmlFor="emi-alt-years" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Scenario B Years
                </label>
                <input
                  id="emi-alt-years"
                  type="number"
                  min="1"
                  max="50"
                  step="1"
                  value={altYears}
                  onChange={(e) => setAltYears(e.target.value)}
                  className="mt-1 min-h-[36px] w-full rounded-lg border border-slate-200 bg-white px-3 font-mono text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>
              {compareResult?.valid && (
                <>
                  <div className="rounded-lg border border-slate-200 bg-white p-2.5 dark:border-slate-800 dark:bg-slate-900">
                    <p className="text-[11px] text-slate-500">Scenario B Monthly EMI</p>
                    <p className="font-mono text-sm font-bold text-slate-900 dark:text-white">
                      {formatMoneyFromMinor(compareResult.monthlyEmiMinor, currency)}
                    </p>
                    <p className="font-mono text-[11px] text-indigo-600 dark:text-indigo-300">
                      Δ {compareResult.monthlyEmiMinor >= result.monthlyEmiMinor ? '+' : '-'}
                      {formatMoneyFromMinor(Math.abs(compareResult.monthlyEmiMinor - result.monthlyEmiMinor), currency)}/mo
                    </p>
                  </div>
                  <div className="rounded-lg border border-slate-200 bg-white p-2.5 dark:border-slate-800 dark:bg-slate-900">
                    <p className="text-[11px] text-slate-500">Scenario B Total Interest</p>
                    <p className="font-mono text-sm font-bold text-slate-900 dark:text-white">
                      {formatMoneyFromMinor(compareResult.totalInterestMinor, currency)}
                    </p>
                    <p className="font-mono text-[11px] text-emerald-700 dark:text-emerald-300">
                      Δ {compareResult.totalInterestMinor >= result.totalInterestMinor ? '+' : '-'}
                      {formatMoneyFromMinor(Math.abs(compareResult.totalInterestMinor - result.totalInterestMinor), currency)}
                    </p>
                  </div>
                </>
              )}
            </div>
          </div>
        )}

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
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">
                  Amortization Schedule ({scheduleView === 'yearly' ? `${yearlySchedule.length} years` : `${activeSchedule.length} months`})
                  {hasPrepayment ? ' · With Prepayment' : ''}
                </h2>
                <div className="flex flex-wrap items-center gap-2">
                  <div className="inline-flex rounded-lg border border-slate-200 p-0.5 dark:border-slate-700">
                    {(['monthly', 'yearly'] as const).map((view) => (
                      <button
                        key={view}
                        type="button"
                        onClick={() => setScheduleView(view)}
                        className={`rounded-md px-2.5 py-1 text-xs font-semibold capitalize ${
                          scheduleView === view
                            ? 'bg-indigo-600 text-white'
                            : 'text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {view}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={exportScheduleCsv}
                    className="inline-flex min-h-[30px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Export CSV
                  </button>
                  {scheduleView === 'monthly' && activeSchedule.length > 24 && (
                    <button
                      type="button"
                      onClick={() => setShowFullSchedule((prev) => !prev)}
                      className="text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
                    >
                      {showFullSchedule ? 'Show first 24 months' : `Show all ${activeSchedule.length} months`}
                    </button>
                  )}
                </div>
              </div>
              <div className="max-h-80 overflow-auto">
                {scheduleView === 'yearly' ? (
                  <table className="w-full border-collapse text-left font-mono text-xs">
                    <thead className="sticky top-0 bg-slate-50 text-[10px] uppercase text-slate-600 dark:bg-slate-900 dark:text-slate-400">
                      <tr className="border-b border-slate-200 dark:border-slate-800">
                        <th className="py-2 pr-2">Year</th>
                        <th className="py-2 px-2 text-right">Total Paid</th>
                        <th className="py-2 px-2 text-right">Principal</th>
                        <th className="py-2 px-2 text-right">Interest</th>
                        <th className="py-2 pl-2 text-right">Closing Balance</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                      {yearlySchedule.map((row) => (
                        <tr key={row.year}>
                          <td className="py-1.5 pr-2 text-slate-500">Year {row.year}</td>
                          <td className="py-1.5 px-2 text-right">{formatMoneyFromMinor(row.totalPaymentMinor, currency)}</td>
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
                ) : (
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
                )}
              </div>
            </div>
          </>
        )}
      </div>
    </ToolWorkspace>
  );
}
