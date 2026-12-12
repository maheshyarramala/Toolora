import { fromMinorUnits, percentOfMinor, roundDecimal, toMinorUnits } from '../business/moneyMath';

// ---------------------------------------------------------------------------
// #56 Percentage Calculator
// ---------------------------------------------------------------------------
export interface PercentageResult {
  value: number;
  formula: string;
  valid: boolean;
  error?: string;
}

export function calcPercentOf(percent: number, base: number): PercentageResult {
  if (!Number.isFinite(percent) || !Number.isFinite(base)) {
    return { value: 0, formula: '', valid: false, error: 'Enter valid numbers.' };
  }
  const value = roundDecimal((percent / 100) * base, 6);
  return {
    value,
    formula: `(${percent} ÷ 100) × ${base} = ${value}`,
    valid: true,
  };
}

export function calcWhatPercentOf(part: number, whole: number): PercentageResult {
  if (!Number.isFinite(part) || !Number.isFinite(whole)) {
    return { value: 0, formula: '', valid: false, error: 'Enter valid numbers.' };
  }
  if (whole === 0) {
    return { value: 0, formula: '', valid: false, error: 'Whole value cannot be zero.' };
  }
  const value = roundDecimal((part / whole) * 100, 6);
  return {
    value,
    formula: `(${part} ÷ ${whole}) × 100 = ${value}%`,
    valid: true,
  };
}

export function calcPercentChange(fromValue: number, toValue: number): PercentageResult {
  if (!Number.isFinite(fromValue) || !Number.isFinite(toValue)) {
    return { value: 0, formula: '', valid: false, error: 'Enter valid numbers.' };
  }
  if (fromValue === 0) {
    return {
      value: 0,
      formula: '',
      valid: false,
      error: 'Starting value cannot be zero when computing percentage change.',
    };
  }
  const value = roundDecimal(((toValue - fromValue) / Math.abs(fromValue)) * 100, 6);
  return {
    value,
    formula: `((${toValue} - ${fromValue}) ÷ |${fromValue}|) × 100 = ${value}%`,
    valid: true,
  };
}

export function calcPercentDifference(a: number, b: number): PercentageResult {
  if (!Number.isFinite(a) || !Number.isFinite(b)) {
    return { value: 0, formula: '', valid: false, error: 'Enter valid numbers.' };
  }
  const avg = (Math.abs(a) + Math.abs(b)) / 2;
  if (avg === 0) {
    return { value: 0, formula: '0%', valid: true };
  }
  const value = roundDecimal((Math.abs(a - b) / avg) * 100, 6);
  return {
    value,
    formula: `(|${a} - ${b}| ÷ ((|${a}| + |${b}|) ÷ 2)) × 100 = ${value}%`,
    valid: true,
  };
}

// ---------------------------------------------------------------------------
// #57 Discount Calculator (single, stacked discounts, optional post-discount tax)
// ---------------------------------------------------------------------------
export interface DiscountCalculationResult {
  originalMinor: number;
  totalDiscountMinor: number;
  effectiveDiscountPercent: number;
  discountedMinor: number;
  taxMinor: number;
  finalMinor: number;
  steps: string[];
}

export function calcDiscount(params: {
  originalPrice: number;
  discountsPercent: number[];
  taxPercent?: number;
}): DiscountCalculationResult {
  const originalMinor = Math.max(0, toMinorUnits(params.originalPrice));
  const steps: string[] = [];
  let runningMinor = originalMinor;

  params.discountsPercent.forEach((rawPct, idx) => {
    const pct = Math.min(100, Math.max(0, Number.isFinite(rawPct) ? rawPct : 0));
    const cut = percentOfMinor(runningMinor, pct);
    runningMinor = Math.max(0, runningMinor - cut);
    steps.push(
      `Discount #${idx + 1} (${pct}%): -${fromMinorUnits(cut).toFixed(2)} -> ${fromMinorUnits(runningMinor).toFixed(2)}`,
    );
  });

  const totalDiscountMinor = Math.max(0, originalMinor - runningMinor);
  const effectiveDiscountPercent =
    originalMinor > 0 ? roundDecimal((totalDiscountMinor / originalMinor) * 100, 2) : 0;

  const safeTax = Math.max(0, Number.isFinite(params.taxPercent ?? 0) ? (params.taxPercent ?? 0) : 0);
  const taxMinor = safeTax > 0 ? percentOfMinor(runningMinor, safeTax) : 0;
  if (safeTax > 0) {
    steps.push(`Tax (${safeTax}%): +${fromMinorUnits(taxMinor).toFixed(2)}`);
  }

  const finalMinor = runningMinor + taxMinor;

  return {
    originalMinor,
    totalDiscountMinor,
    effectiveDiscountPercent,
    discountedMinor: runningMinor,
    taxMinor,
    finalMinor,
    steps,
  };
}

// ---------------------------------------------------------------------------
// #58 GST Calculator (Indian GST: 0/5/12/18/28% + custom, inclusive/exclusive)
// ---------------------------------------------------------------------------
export type GstCalculationMode = 'exclusive' | 'inclusive';
export type GstSupplyType = 'intra-state' | 'inter-state';

export interface GstCalculationResult {
  baseAmountMinor: number;
  gstAmountMinor: number;
  cgstMinor: number;
  sgstMinor: number;
  igstMinor: number;
  totalAmountMinor: number;
  ratePercent: number;
  formula: string;
}

export function calcIndianGst(params: {
  amount: number;
  ratePercent: number;
  mode: GstCalculationMode;
  supplyType: GstSupplyType;
}): GstCalculationResult {
  const inputMinor = Math.max(0, toMinorUnits(params.amount));
  const rate = Math.max(0, Number.isFinite(params.ratePercent) ? params.ratePercent : 0);

  let baseAmountMinor: number;
  let gstAmountMinor: number;
  let totalAmountMinor: number;
  let formula: string;

  if (params.mode === 'exclusive') {
    baseAmountMinor = inputMinor;
    gstAmountMinor = percentOfMinor(baseAmountMinor, rate);
    totalAmountMinor = baseAmountMinor + gstAmountMinor;
    formula = `GST = Base × (${rate} ÷ 100); Total = Base + GST`;
  } else {
    totalAmountMinor = inputMinor;
    baseAmountMinor = rate === 0 ? inputMinor : Math.round((inputMinor * 100) / (100 + rate));
    gstAmountMinor = totalAmountMinor - baseAmountMinor;
    formula = `Base = Total ÷ (1 + ${rate}/100); GST = Total − Base`;
  }

  let cgstMinor = 0;
  let sgstMinor = 0;
  let igstMinor = 0;

  if (params.supplyType === 'intra-state') {
    cgstMinor = Math.floor(gstAmountMinor / 2);
    sgstMinor = gstAmountMinor - cgstMinor;
  } else {
    igstMinor = gstAmountMinor;
  }

  return {
    baseAmountMinor,
    gstAmountMinor,
    cgstMinor,
    sgstMinor,
    igstMinor,
    totalAmountMinor,
    ratePercent: rate,
    formula,
  };
}

// ---------------------------------------------------------------------------
// #59 Profit Margin Calculator (forward & reverse target margin)
// ---------------------------------------------------------------------------
export interface ProfitMarginResult {
  costMinor: number;
  revenueMinor: number;
  profitMinor: number;
  marginPercent: number;
  markupPercent: number;
  valid: boolean;
  error?: string;
}

export function calcProfitMarginFromPrices(cost: number, sellingPrice: number): ProfitMarginResult {
  const costMinor = Math.max(0, toMinorUnits(cost));
  const revenueMinor = Math.max(0, toMinorUnits(sellingPrice));
  const profitMinor = revenueMinor - costMinor;
  const marginPercent = revenueMinor > 0 ? roundDecimal((profitMinor / revenueMinor) * 100, 2) : 0;
  const markupPercent = costMinor > 0 ? roundDecimal((profitMinor / costMinor) * 100, 2) : 0;
  return {
    costMinor,
    revenueMinor,
    profitMinor,
    marginPercent,
    markupPercent,
    valid: true,
  };
}

export function calcSellingPriceForTargetMargin(
  cost: number,
  targetMarginPercent: number,
): ProfitMarginResult {
  const costMinor = Math.max(0, toMinorUnits(cost));
  if (!Number.isFinite(targetMarginPercent) || targetMarginPercent >= 100 || targetMarginPercent < 0) {
    return {
      costMinor,
      revenueMinor: 0,
      profitMinor: 0,
      marginPercent: 0,
      markupPercent: 0,
      valid: false,
      error: 'Target margin must be between 0% and 99.99%.',
    };
  }
  const revenueMinor = Math.round(costMinor / (1 - targetMarginPercent / 100));
  const profitMinor = revenueMinor - costMinor;
  const markupPercent = costMinor > 0 ? roundDecimal((profitMinor / costMinor) * 100, 2) : 0;
  return {
    costMinor,
    revenueMinor,
    profitMinor,
    marginPercent: roundDecimal(targetMarginPercent, 2),
    markupPercent,
    valid: true,
  };
}

// ---------------------------------------------------------------------------
// #60 Profit & Loss Calculator
// ---------------------------------------------------------------------------
export interface ProfitLossCalcResult {
  totalCostMinor: number;
  totalRevenueMinor: number;
  netMinor: number;
  isProfit: boolean;
  isBreakEven: boolean;
  percentOnCost: number;
  percentOnRevenue: number;
}

export function calcProfitAndLoss(params: {
  costPrice: number;
  sellingPrice: number;
  quantity?: number;
}): ProfitLossCalcResult {
  const qty = Math.max(0, Number.isFinite(params.quantity ?? 1) ? (params.quantity ?? 1) : 1);
  const unitCostMinor = Math.max(0, toMinorUnits(params.costPrice));
  const unitSellMinor = Math.max(0, toMinorUnits(params.sellingPrice));

  const totalCostMinor = Math.round(unitCostMinor * qty);
  const totalRevenueMinor = Math.round(unitSellMinor * qty);
  const netMinor = totalRevenueMinor - totalCostMinor;

  const percentOnCost =
    totalCostMinor > 0 ? roundDecimal((Math.abs(netMinor) / totalCostMinor) * 100, 2) : 0;
  const percentOnRevenue =
    totalRevenueMinor > 0 ? roundDecimal((Math.abs(netMinor) / totalRevenueMinor) * 100, 2) : 0;

  return {
    totalCostMinor,
    totalRevenueMinor,
    netMinor,
    isProfit: netMinor > 0,
    isBreakEven: netMinor === 0,
    percentOnCost,
    percentOnRevenue,
  };
}

// ---------------------------------------------------------------------------
// #61 Loan EMI Calculator (exact amortization + 0% interest support)
// ---------------------------------------------------------------------------
export interface AmortizationRow {
  month: number;
  emiMinor: number;
  principalMinor: number;
  interestMinor: number;
  closingBalanceMinor: number;
}

export interface LoanEmiResult {
  principalMinor: number;
  monthlyEmiMinor: number;
  totalPaymentMinor: number;
  totalInterestMinor: number;
  months: number;
  schedule: AmortizationRow[];
  valid: boolean;
  error?: string;
}

export function calcLoanEmi(params: {
  principal: number;
  annualRatePercent: number;
  tenureMonths: number;
}): LoanEmiResult {
  const principalMinor = Math.max(0, toMinorUnits(params.principal));
  const months = Math.round(params.tenureMonths);
  const annualRate = Number.isFinite(params.annualRatePercent) ? params.annualRatePercent : 0;

  if (principalMinor <= 0) {
    return {
      principalMinor: 0,
      monthlyEmiMinor: 0,
      totalPaymentMinor: 0,
      totalInterestMinor: 0,
      months: 0,
      schedule: [],
      valid: false,
      error: 'Loan amount must be greater than zero.',
    };
  }
  if (!Number.isFinite(months) || months < 1 || months > 600) {
    return {
      principalMinor,
      monthlyEmiMinor: 0,
      totalPaymentMinor: 0,
      totalInterestMinor: 0,
      months: 0,
      schedule: [],
      valid: false,
      error: 'Loan duration must be between 1 and 600 months (50 years).',
    };
  }
  if (annualRate < 0 || annualRate > 100) {
    return {
      principalMinor,
      monthlyEmiMinor: 0,
      totalPaymentMinor: 0,
      totalInterestMinor: 0,
      months,
      schedule: [],
      valid: false,
      error: 'Annual interest rate must be between 0% and 100%.',
    };
  }

  const monthlyRate = annualRate / 12 / 100;
  let monthlyEmiMinor: number;

  if (monthlyRate === 0) {
    monthlyEmiMinor = Math.round(principalMinor / months);
  } else {
    const factor = Math.pow(1 + monthlyRate, months);
    monthlyEmiMinor = Math.round((principalMinor * monthlyRate * factor) / (factor - 1));
  }

  const schedule: AmortizationRow[] = [];
  let balanceMinor = principalMinor;
  let totalPaymentMinor = 0;
  let totalInterestMinor = 0;

  for (let m = 1; m <= months; m += 1) {
    const interestMinor = monthlyRate === 0 ? 0 : Math.round(balanceMinor * monthlyRate);
    let principalPart = monthlyEmiMinor - interestMinor;
    let paymentMinor = monthlyEmiMinor;

    // Final month adjustment ensures exact 0.00 closing balance
    if (m === months || principalPart >= balanceMinor) {
      principalPart = balanceMinor;
      paymentMinor = principalPart + interestMinor;
    }

    balanceMinor = Math.max(0, balanceMinor - principalPart);
    totalPaymentMinor += paymentMinor;
    totalInterestMinor += interestMinor;

    schedule.push({
      month: m,
      emiMinor: paymentMinor,
      principalMinor: principalPart,
      interestMinor,
      closingBalanceMinor: balanceMinor,
    });
  }

  return {
    principalMinor,
    monthlyEmiMinor,
    totalPaymentMinor,
    totalInterestMinor,
    months,
    schedule,
    valid: true,
  };
}

// ---------------------------------------------------------------------------
// #62 Compound Interest Calculator
// ---------------------------------------------------------------------------
export type CompoundFrequency = 'annually' | 'semi-annually' | 'quarterly' | 'monthly' | 'daily';

export const COMPOUND_FREQUENCY_MAP: Record<CompoundFrequency, { label: string; periodsPerYear: number }> = {
  annually: { label: 'Annually (1×/yr)', periodsPerYear: 1 },
  'semi-annually': { label: 'Semi-Annually (2×/yr)', periodsPerYear: 2 },
  quarterly: { label: 'Quarterly (4×/yr)', periodsPerYear: 4 },
  monthly: { label: 'Monthly (12×/yr)', periodsPerYear: 12 },
  daily: { label: 'Daily (365×/yr)', periodsPerYear: 365 },
};

export interface CompoundYearlyPoint {
  year: number;
  contributedMinor: number;
  interestMinor: number;
  balanceMinor: number;
}

export interface CompoundInterestResult {
  initialPrincipalMinor: number;
  totalContributedMinor: number;
  totalInterestMinor: number;
  finalBalanceMinor: number;
  yearlyBreakdown: CompoundYearlyPoint[];
  valid: boolean;
  error?: string;
}

export function calcCompoundInterest(params: {
  principal: number;
  annualRatePercent: number;
  years: number;
  frequency: CompoundFrequency;
  monthlyContribution?: number;
}): CompoundInterestResult {
  const initialMinor = Math.max(0, toMinorUnits(params.principal));
  const rate = Math.max(0, Number.isFinite(params.annualRatePercent) ? params.annualRatePercent : 0) / 100;
  const years = Math.max(0, Number.isFinite(params.years) ? params.years : 0);
  const monthlyAddMinor = Math.max(0, toMinorUnits(params.monthlyContribution ?? 0));
  const n = COMPOUND_FREQUENCY_MAP[params.frequency].periodsPerYear;

  if (years <= 0 || years > 100) {
    return {
      initialPrincipalMinor: initialMinor,
      totalContributedMinor: initialMinor,
      totalInterestMinor: 0,
      finalBalanceMinor: initialMinor,
      yearlyBreakdown: [],
      valid: false,
      error: 'Duration must be between 1 and 100 years.',
    };
  }

  const wholeYears = Math.ceil(years);
  const yearlyBreakdown: CompoundYearlyPoint[] = [];

  // Exact continuous-step simulation by month (supports arbitrary compounding frequency accurately)
  const totalMonths = Math.round(years * 12);
  const monthlyEffectiveRate = rate === 0 ? 0 : Math.pow(1 + rate / n, n / 12) - 1;

  let balance = initialMinor;
  let contributed = initialMinor;

  for (let m = 1; m <= totalMonths; m += 1) {
    balance = balance * (1 + monthlyEffectiveRate) + monthlyAddMinor;
    contributed += monthlyAddMinor;

    if (m % 12 === 0 || m === totalMonths) {
      const yearNum = Math.min(wholeYears, Math.ceil(m / 12));
      const balMinor = Math.round(balance);
      const contribMinor = Math.round(contributed);
      yearlyBreakdown.push({
        year: yearNum,
        contributedMinor: contribMinor,
        interestMinor: Math.max(0, balMinor - contribMinor),
        balanceMinor: balMinor,
      });
    }
  }

  const finalBalanceMinor = Math.round(balance);
  const totalContributedMinor = Math.round(contributed);
  const totalInterestMinor = Math.max(0, finalBalanceMinor - totalContributedMinor);

  return {
    initialPrincipalMinor: initialMinor,
    totalContributedMinor,
    totalInterestMinor,
    finalBalanceMinor,
    yearlyBreakdown,
    valid: true,
  };
}

// ---------------------------------------------------------------------------
// #63 Simple Interest Calculator
// ---------------------------------------------------------------------------
export interface SimpleInterestResult {
  principalMinor: number;
  interestMinor: number;
  totalAmountMinor: number;
  yearsEquivalent: number;
  formula: string;
}

export function calcSimpleInterest(params: {
  principal: number;
  annualRatePercent: number;
  durationValue: number;
  durationUnit: 'years' | 'months';
}): SimpleInterestResult {
  const principalMinor = Math.max(0, toMinorUnits(params.principal));
  const rate = Math.max(0, Number.isFinite(params.annualRatePercent) ? params.annualRatePercent : 0);
  const rawTime = Math.max(0, Number.isFinite(params.durationValue) ? params.durationValue : 0);
  const yearsEquivalent = params.durationUnit === 'months' ? rawTime / 12 : rawTime;

  const interestMinor = Math.round((principalMinor * rate * yearsEquivalent) / 100);
  const totalAmountMinor = principalMinor + interestMinor;

  return {
    principalMinor,
    interestMinor,
    totalAmountMinor,
    yearsEquivalent: roundDecimal(yearsEquivalent, 4),
    formula: `SI = (${fromMinorUnits(principalMinor).toFixed(2)} × ${rate}% × ${roundDecimal(yearsEquivalent, 4)} yrs) ÷ 100`,
  };
}

// ---------------------------------------------------------------------------
// Phase 18: Loan Prepayment Simulator & Yearly Schedule Aggregation
// ---------------------------------------------------------------------------
export interface LoanPrepaymentResult {
  baselineMonths: number;
  newMonths: number;
  monthsSaved: number;
  baselineInterestMinor: number;
  newInterestMinor: number;
  interestSavedMinor: number;
  newTotalPaymentMinor: number;
  schedule: AmortizationRow[];
}

export function simulateLoanPrepayment(params: {
  principal: number;
  annualRatePercent: number;
  tenureMonths: number;
  extraMonthlyPayment: number;
  lumpSumAmount: number;
  lumpSumMonth: number;
}): LoanPrepaymentResult {
  const baseline = calcLoanEmi({
    principal: params.principal,
    annualRatePercent: params.annualRatePercent,
    tenureMonths: params.tenureMonths,
  });
  if (!baseline.valid) {
    return {
      baselineMonths: 0,
      newMonths: 0,
      monthsSaved: 0,
      baselineInterestMinor: 0,
      newInterestMinor: 0,
      interestSavedMinor: 0,
      newTotalPaymentMinor: 0,
      schedule: [],
    };
  }

  const extraMonthlyMinor = Math.max(0, toMinorUnits(params.extraMonthlyPayment));
  const lumpSumMinor = Math.max(0, toMinorUnits(params.lumpSumAmount));
  const lumpSumMonth = Math.max(1, Math.round(params.lumpSumMonth || 1));
  const monthlyRate = Math.max(0, params.annualRatePercent) / 12 / 100;

  let balanceMinor = baseline.principalMinor;
  let newInterestMinor = 0;
  let newTotalPaymentMinor = 0;
  const schedule: AmortizationRow[] = [];

  for (let m = 1; m <= baseline.months && balanceMinor > 0; m += 1) {
    const interestMinor = monthlyRate === 0 ? 0 : Math.round(balanceMinor * monthlyRate);
    const lump = m === lumpSumMonth ? lumpSumMinor : 0;
    const plannedTotal = baseline.monthlyEmiMinor + extraMonthlyMinor + lump;
    let principalPart = Math.max(0, plannedTotal - interestMinor);
    let paymentMinor = plannedTotal;

    if (m === baseline.months || principalPart >= balanceMinor) {
      principalPart = balanceMinor;
      paymentMinor = principalPart + interestMinor;
    }

    balanceMinor = Math.max(0, balanceMinor - principalPart);
    newInterestMinor += interestMinor;
    newTotalPaymentMinor += paymentMinor;
    schedule.push({
      month: m,
      emiMinor: paymentMinor,
      principalMinor: principalPart,
      interestMinor,
      closingBalanceMinor: balanceMinor,
    });
  }

  return {
    baselineMonths: baseline.months,
    newMonths: schedule.length,
    monthsSaved: Math.max(0, baseline.months - schedule.length),
    baselineInterestMinor: baseline.totalInterestMinor,
    newInterestMinor,
    interestSavedMinor: Math.max(0, baseline.totalInterestMinor - newInterestMinor),
    newTotalPaymentMinor,
    schedule,
  };
}

export interface YearlyAmortizationRow {
  year: number;
  totalPaymentMinor: number;
  principalMinor: number;
  interestMinor: number;
  closingBalanceMinor: number;
}

export function aggregateAmortizationByYear(schedule: AmortizationRow[]): YearlyAmortizationRow[] {
  const byYear = new Map<number, YearlyAmortizationRow>();
  for (const row of schedule) {
    const year = Math.ceil(row.month / 12);
    const prev = byYear.get(year) ?? {
      year,
      totalPaymentMinor: 0,
      principalMinor: 0,
      interestMinor: 0,
      closingBalanceMinor: row.closingBalanceMinor,
    };
    prev.totalPaymentMinor += row.emiMinor;
    prev.principalMinor += row.principalMinor;
    prev.interestMinor += row.interestMinor;
    prev.closingBalanceMinor = row.closingBalanceMinor;
    byYear.set(year, prev);
  }
  return Array.from(byYear.values());
}

export function calcInflationAdjustedMinor(
  nominalMinor: number,
  annualInflationPercent: number,
  years: number,
): number {
  const inf = Math.max(0, Number.isFinite(annualInflationPercent) ? annualInflationPercent : 0) / 100;
  const yrs = Math.max(0, Number.isFinite(years) ? years : 0);
  if (inf === 0 || yrs === 0) return nominalMinor;
  return Math.round(nominalMinor / Math.pow(1 + inf, yrs));
}

export interface MultiItemGstInput {
  id: string;
  label: string;
  amount: number;
  ratePercent: number;
}

export interface MultiItemGstSummary {
  items: (MultiItemGstInput & GstCalculationResult)[];
  totalBaseMinor: number;
  totalGstMinor: number;
  totalCgstMinor: number;
  totalSgstMinor: number;
  totalIgstMinor: number;
  grandTotalMinor: number;
  slabSummary: { ratePercent: number; baseMinor: number; gstMinor: number; totalMinor: number }[];
}

export function calcMultiItemGstBreakdown(
  items: MultiItemGstInput[],
  mode: GstCalculationMode,
  supplyType: GstSupplyType,
): MultiItemGstSummary {
  const computedItems = items.map((item) => ({
    ...item,
    ...calcIndianGst({
      amount: item.amount,
      ratePercent: item.ratePercent,
      mode,
      supplyType,
    }),
  }));

  const slabMap = new Map<number, { baseMinor: number; gstMinor: number; totalMinor: number }>();
  let totalBaseMinor = 0;
  let totalGstMinor = 0;
  let totalCgstMinor = 0;
  let totalSgstMinor = 0;
  let totalIgstMinor = 0;
  let grandTotalMinor = 0;

  for (const row of computedItems) {
    totalBaseMinor += row.baseAmountMinor;
    totalGstMinor += row.gstAmountMinor;
    totalCgstMinor += row.cgstMinor;
    totalSgstMinor += row.sgstMinor;
    totalIgstMinor += row.igstMinor;
    grandTotalMinor += row.totalAmountMinor;

    const prev = slabMap.get(row.ratePercent) ?? { baseMinor: 0, gstMinor: 0, totalMinor: 0 };
    slabMap.set(row.ratePercent, {
      baseMinor: prev.baseMinor + row.baseAmountMinor,
      gstMinor: prev.gstMinor + row.gstAmountMinor,
      totalMinor: prev.totalMinor + row.totalAmountMinor,
    });
  }

  return {
    items: computedItems,
    totalBaseMinor,
    totalGstMinor,
    totalCgstMinor,
    totalSgstMinor,
    totalIgstMinor,
    grandTotalMinor,
    slabSummary: Array.from(slabMap.entries())
      .sort((a, b) => a[0] - b[0])
      .map(([ratePercent, vals]) => ({ ratePercent, ...vals })),
  };
}

