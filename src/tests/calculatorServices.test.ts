import { describe, expect, it } from 'vitest';
import {
  calcAgeDetails,
  calcDateDifference,
  isLeapYear,
  parseStrictIsoDate,
} from '../services/calculators/dateCalculators';
import {
  calcCompoundInterest,
  calcDiscount,
  calcIndianGst,
  calcLoanEmi,
  calcPercentChange,
  calcPercentDifference,
  calcPercentOf,
  calcProfitAndLoss,
  calcProfitMarginFromPrices,
  calcSellingPriceForTargetMargin,
  calcSimpleInterest,
  calcWhatPercentOf,
} from '../services/calculators/financialCalculators';

describe('Phase 7 Financial & Business Calculators (#56–#63)', () => {
  it('#56 Percentage Calculator computes all 4 modes and guards zero-division', () => {
    expect(calcPercentOf(15, 200)).toMatchObject({ valid: true, value: 30 });
    expect(calcWhatPercentOf(45, 180)).toMatchObject({ valid: true, value: 25 });
    expect(calcWhatPercentOf(10, 0).valid).toBe(false);
    expect(calcPercentChange(80, 100)).toMatchObject({ valid: true, value: 25 });
    expect(calcPercentChange(100, 75)).toMatchObject({ valid: true, value: -25 });
    expect(calcPercentChange(0, 50).valid).toBe(false);
    expect(calcPercentDifference(100, 150)).toMatchObject({ valid: true, value: 40 });
  });

  it('#57 Discount Calculator computes single, stacked discounts (20% + 10% = 28% effective), and post-discount tax', () => {
    const res = calcDiscount({
      originalPrice: 1000,
      discountsPercent: [20, 10],
      taxPercent: 10,
    });
    expect(res.originalMinor).toBe(100000);
    expect(res.discountedMinor).toBe(72000);
    expect(res.totalDiscountMinor).toBe(28000);
    expect(res.effectiveDiscountPercent).toBe(28);
    expect(res.taxMinor).toBe(7200);
    expect(res.finalMinor).toBe(79200);
  });

  it('#58 Indian GST Calculator computes exclusive, inclusive, CGST+SGST, and IGST accurately', () => {
    // Exclusive 18% intra-state on INR 1000
    const excl = calcIndianGst({
      amount: 1000,
      ratePercent: 18,
      mode: 'exclusive',
      supplyType: 'intra-state',
    });
    expect(excl.baseAmountMinor).toBe(100000);
    expect(excl.gstAmountMinor).toBe(18000);
    expect(excl.cgstMinor).toBe(9000);
    expect(excl.sgstMinor).toBe(9000);
    expect(excl.igstMinor).toBe(0);
    expect(excl.totalAmountMinor).toBe(118000);

    // Inclusive 18% inter-state on INR 1180 -> base 1000, IGST 180
    const incl = calcIndianGst({
      amount: 1180,
      ratePercent: 18,
      mode: 'inclusive',
      supplyType: 'inter-state',
    });
    expect(incl.baseAmountMinor).toBe(100000);
    expect(incl.gstAmountMinor).toBe(18000);
    expect(incl.igstMinor).toBe(18000);
    expect(incl.baseAmountMinor + incl.gstAmountMinor).toBe(incl.totalAmountMinor);

    // 0% exempt slab
    const zero = calcIndianGst({
      amount: 500,
      ratePercent: 0,
      mode: 'inclusive',
      supplyType: 'intra-state',
    });
    expect(zero.baseAmountMinor).toBe(50000);
    expect(zero.gstAmountMinor).toBe(0);
  });

  it('#59 Profit Margin Calculator computes margin vs markup and reverse target margin safely', () => {
    const forward = calcProfitMarginFromPrices(60, 100);
    expect(forward.valid).toBe(true);
    expect(forward.profitMinor).toBe(4000);
    expect(forward.marginPercent).toBe(40);
    expect(forward.markupPercent).toBe(66.67);

    const reverse = calcSellingPriceForTargetMargin(60, 40);
    expect(reverse.valid).toBe(true);
    expect(reverse.revenueMinor).toBe(10000);
    expect(reverse.profitMinor).toBe(4000);

    expect(calcSellingPriceForTargetMargin(60, 100).valid).toBe(false);
    expect(calcSellingPriceForTargetMargin(60, -5).valid).toBe(false);
  });

  it('#60 Profit & Loss Calculator handles profit, loss, break-even, and multi-unit quantities', () => {
    const profit = calcProfitAndLoss({ costPrice: 20, sellingPrice: 25, quantity: 10 });
    expect(profit.isProfit).toBe(true);
    expect(profit.netMinor).toBe(5000);
    expect(profit.percentOnCost).toBe(25);
    expect(profit.percentOnRevenue).toBe(20);

    const loss = calcProfitAndLoss({ costPrice: 50, sellingPrice: 40, quantity: 2 });
    expect(loss.isProfit).toBe(false);
    expect(loss.isBreakEven).toBe(false);
    expect(loss.netMinor).toBe(-2000);

    const even = calcProfitAndLoss({ costPrice: 100, sellingPrice: 100, quantity: 1 });
    expect(even.isBreakEven).toBe(true);
    expect(even.netMinor).toBe(0);
  });

  it('#61 Loan EMI Calculator handles standard amortization (0.00 closing balance) and 0% interest safely', () => {
    // 100,000 at 12% annual for 12 months => EMI ~ 8,884.88
    const std = calcLoanEmi({ principal: 100000, annualRatePercent: 12, tenureMonths: 12 });
    expect(std.valid).toBe(true);
    expect(std.monthlyEmiMinor).toBe(888488);
    expect(std.schedule).toHaveLength(12);
    expect(std.schedule[11].closingBalanceMinor).toBe(0);
    expect(std.totalPaymentMinor).toBe(std.principalMinor + std.totalInterestMinor);

    // 0% interest loan -> no NaN, zero total interest, exact closing balance 0
    const zeroRate = calcLoanEmi({ principal: 12000, annualRatePercent: 0, tenureMonths: 12 });
    expect(zeroRate.valid).toBe(true);
    expect(zeroRate.monthlyEmiMinor).toBe(100000);
    expect(zeroRate.totalInterestMinor).toBe(0);
    expect(zeroRate.totalPaymentMinor).toBe(1200000);
    expect(zeroRate.schedule[11].closingBalanceMinor).toBe(0);

    // Invalid inputs rejected cleanly
    expect(calcLoanEmi({ principal: 0, annualRatePercent: 8, tenureMonths: 12 }).valid).toBe(false);
    expect(calcLoanEmi({ principal: 10000, annualRatePercent: 8, tenureMonths: 0 }).valid).toBe(false);
  });

  it('#62 Compound Interest Calculator distinguishes compounding frequency and recurring contributions', () => {
    // 10,000 at 10% annually for 2 years = 12,100.00
    const annual = calcCompoundInterest({
      principal: 10000,
      annualRatePercent: 10,
      years: 2,
      frequency: 'annually',
      monthlyContribution: 0,
    });
    expect(annual.valid).toBe(true);
    expect(annual.finalBalanceMinor).toBe(1210000);
    expect(annual.totalInterestMinor).toBe(210000);
    expect(annual.yearlyBreakdown).toHaveLength(2);

    // Monthly compounding earns more than annual compounding
    const monthly = calcCompoundInterest({
      principal: 10000,
      annualRatePercent: 10,
      years: 2,
      frequency: 'monthly',
      monthlyContribution: 0,
    });
    expect(monthly.finalBalanceMinor).toBeGreaterThan(annual.finalBalanceMinor);

    // Recurring monthly contributions increase total contributed & balance
    const withContrib = calcCompoundInterest({
      principal: 10000,
      annualRatePercent: 8,
      years: 3,
      frequency: 'monthly',
      monthlyContribution: 500,
    });
    expect(withContrib.totalContributedMinor).toBe(2800000); // 10,000 + 36 * 500
    expect(withContrib.finalBalanceMinor).toBeGreaterThan(withContrib.totalContributedMinor);
  });

  it('#63 Simple Interest Calculator supports both years and months accurately', () => {
    const yrs = calcSimpleInterest({
      principal: 50000,
      annualRatePercent: 8,
      durationValue: 3,
      durationUnit: 'years',
    });
    expect(yrs.interestMinor).toBe(1200000);
    expect(yrs.totalAmountMinor).toBe(6200000);

    const mos = calcSimpleInterest({
      principal: 50000,
      annualRatePercent: 12,
      durationValue: 6,
      durationUnit: 'months',
    });
    expect(mos.yearsEquivalent).toBe(0.5);
    expect(mos.interestMinor).toBe(300000);
    expect(mos.totalAmountMinor).toBe(5300000);
  });
});

describe('Phase 7 Local Calendar Date Calculators (#64–#65)', () => {
  it('validates leap years and rejects impossible calendar dates strictly', () => {
    expect(isLeapYear(2024)).toBe(true);
    expect(isLeapYear(2000)).toBe(true);
    expect(isLeapYear(1900)).toBe(false);
    expect(isLeapYear(2023)).toBe(false);

    expect(parseStrictIsoDate('2024-02-29')).not.toBeNull();
    expect(parseStrictIsoDate('2023-02-29')).toBeNull();
    expect(parseStrictIsoDate('2025-04-31')).toBeNull();
  });

  it('#64 Age Calculator computes exact Y/M/D, leap-year Feb 29 birthdays, and rejects future DOB', () => {
    const res = calcAgeDetails('2000-02-29', '2025-03-01');
    expect(res.valid).toBe(true);
    expect(res.years).toBe(25);
    expect(res.months).toBe(0);
    expect(res.days).toBe(0);
    expect(res.totalDays).toBe(9132);
    // Next birthday in non-leap year 2026 observed on Feb 28
    expect(res.nextBirthdayIso).toBe('2026-02-28');

    const dayAfter = calcAgeDetails('2000-02-29', '2025-03-02');
    expect(dayAfter.valid).toBe(true);
    expect(dayAfter.years).toBe(25);
    expect(dayAfter.months).toBe(0);
    expect(dayAfter.days).toBe(1);

    const todayBday = calcAgeDetails('1995-06-15', '2026-06-15');
    expect(todayBday.valid).toBe(true);
    expect(todayBday.years).toBe(31);
    expect(todayBday.isBirthdayToday).toBe(true);
    expect(todayBday.daysUntilNextBirthday).toBe(0);

    // Rejects future DOB relative to reference date
    const future = calcAgeDetails('2030-01-01', '2026-01-01');
    expect(future.valid).toBe(false);
    expect(future.error).toMatch(/future/i);
  });

  it('#65 Date Difference Calculator handles inclusive end date, reversed dates, weekends, and custom holidays', () => {
    // 2026-03-02 (Mon) to 2026-03-08 (Sun) inclusive = 7 days: 5 weekdays + 2 weekend days
    const week = calcDateDifference({
      startIso: '2026-03-02',
      endIso: '2026-03-08',
      includeEndDate: true,
      holidayIsos: ['2026-03-04', '2026-03-07'], // Wed holiday (counted), Sat holiday (already weekend, not double-subtracted)
    });
    expect(week.valid).toBe(true);
    expect(week.isReversed).toBe(false);
    expect(week.totalDays).toBe(7);
    expect(week.totalWeeks).toBe(1);
    expect(week.remainderDaysAfterWeeks).toBe(0);
    expect(week.weekendDays).toBe(2);
    expect(week.excludedHolidaysCount).toBe(1);
    expect(week.workingDays).toBe(4);

    // Reversed dates still compute cleanly and flag isReversed = true
    const rev = calcDateDifference({
      startIso: '2026-03-10',
      endIso: '2026-03-01',
      includeEndDate: false,
    });
    expect(rev.valid).toBe(true);
    expect(rev.isReversed).toBe(true);
    expect(rev.totalDays).toBe(9);
  });
});
