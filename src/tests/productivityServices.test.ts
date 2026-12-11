import { describe, expect, it } from 'vitest';
import {
  addBusinessDays,
  addCalendarOffset,
  buildCalendarMonthSvg,
  buildMonthCalendarMatrix,
  calculateManualCurrency,
  convertUnit,
  createDefaultDailyPlan,
  formatCountdownMs,
  formatStopwatchMs,
  formatWorldClockCity,
  getIsoWeekNumber,
  parseImportedDailyPlan,
} from '../services/productivity/productivityService';

describe('Phase 8 Productivity Services', () => {
  it('converts units accurately across metric, imperial, temperature, and SI/IEC digital data', () => {
    expect(convertUnit('length', 1, 'mi', 'km')).toBeCloseTo(1.609344, 6);
    expect(convertUnit('length', 1, 'ft', 'in')).toBeCloseTo(12, 6);
    expect(convertUnit('weight', 1, 'kg', 'lb')).toBeCloseTo(2.20462262, 5);

    // Exact temperature conversions
    expect(convertUnit('temperature', 0, 'c', 'f')).toBeCloseTo(32, 6);
    expect(convertUnit('temperature', 100, 'c', 'f')).toBeCloseTo(212, 6);
    expect(convertUnit('temperature', -40, 'c', 'f')).toBeCloseTo(-40, 6);
    expect(convertUnit('temperature', 0, 'c', 'k')).toBeCloseTo(273.15, 6);

    // Area, Volume, Speed, Time, Data (SI vs IEC)
    expect(convertUnit('area', 1, 'ha', 'm2')).toBeCloseTo(10000, 6);
    expect(convertUnit('volume', 1, 'gal_us', 'l')).toBeCloseTo(3.785411784, 6);
    expect(convertUnit('speed', 36, 'kmh', 'ms')).toBeCloseTo(10, 6);
    expect(convertUnit('time', 2, 'hr', 'min')).toBeCloseTo(120, 6);
    expect(convertUnit('data', 1, 'kib', 'byte')).toBeCloseTo(1024, 6);
    expect(convertUnit('data', 1, 'kb', 'byte')).toBeCloseTo(1000, 6);
  });

  it('calculates manual currency conversions accurately with inverse rate and rejects invalid rates', () => {
    const res = calculateManualCurrency(250, 0.92);
    expect(res.valid).toBe(true);
    expect(res.converted).toBeCloseTo(230, 4);
    expect(res.inverseRate).toBeCloseTo(1 / 0.92, 6);
    expect(res.referenceRows).toHaveLength(8);

    expect(calculateManualCurrency(100, 0).valid).toBe(false);
    expect(calculateManualCurrency(-10, 1.2).valid).toBe(false);
  });

  it('formats stopwatch centiseconds and countdown timers accurately', () => {
    expect(formatStopwatchMs(0)).toBe('00:00:00.00');
    expect(formatStopwatchMs(3_661_250)).toBe('01:01:01.25');
    expect(formatCountdownMs(0)).toBe('00:00:00');
    expect(formatCountdownMs(90_000)).toBe('00:01:30');
    expect(formatCountdownMs(1_500)).toBe('00:00:02');
  });

  it('performs DST-proof calendar offset and business-day calculations across leap years & holidays', () => {
    // Jan 31 + 1 month clamps cleanly to Feb 29 in leap year 2024 and Feb 28 in 2025
    expect(
      addCalendarOffset('2024-01-31', { direction: 'add', years: 0, months: 1, weeks: 0, days: 0 })
        .isoDate,
    ).toBe('2024-02-29');
    expect(
      addCalendarOffset('2025-01-31', { direction: 'add', years: 0, months: 1, weeks: 0, days: 0 })
        .isoDate,
    ).toBe('2025-02-28');

    // Subtract 10 days across year boundary
    expect(
      addCalendarOffset('2026-01-05', { direction: 'subtract', years: 0, months: 0, weeks: 0, days: 10 })
        .isoDate,
    ).toBe('2025-12-26');

    // Business days: Friday 2026-03-06 + 3 business days = Wednesday 2026-03-11 (skips Sat/Sun)
    const biz = addBusinessDays('2026-03-06', 3, 'add');
    expect(biz.valid).toBe(true);
    expect(biz.isoDate).toBe('2026-03-11');
    expect(biz.skippedWeekends).toBe(2);

    // With Monday 2026-03-09 as holiday -> lands on Thursday 2026-03-12
    const bizHol = addBusinessDays('2026-03-06', 3, 'add', ['2026-03-09']);
    expect(bizHol.isoDate).toBe('2026-03-12');
    expect(bizHol.skippedHolidays).toBe(1);
  });

  it('generates exact 6-row calendar matrices, ISO week numbers, and clean SVG calendars', () => {
    const matrix = buildMonthCalendarMatrix(2026, 1, 'monday');
    expect(matrix).toHaveLength(6);
    expect(matrix.every((row) => row.cells.length === 7)).toBe(true);
    expect(getIsoWeekNumber({ year: 2026, month: 1, day: 1 })).toBe(1);

    const svg = buildCalendarMonthSvg(2026, 1, 'sunday', true);
    expect(svg).toContain('January 2026');
    expect(svg).toContain('W01');
  });

  it('formats World Clock cities cleanly via Intl.DateTimeFormat', () => {
    const fixed = new Date('2026-06-15T12:00:00Z');
    const utcInfo = formatWorldClockCity(fixed, 'UTC', true);
    expect(utcInfo.timeText).toBe('12:00:00');
    expect(utcInfo.hour24).toBe(12);
    expect(utcInfo.isBusinessHours).toBe(true);

    const tokyoInfo = formatWorldClockCity(fixed, 'Asia/Tokyo', true);
    expect(tokyoInfo.timeText).toBe('21:00:00');
    expect(tokyoInfo.hour24).toBe(21);
    expect(tokyoInfo.isBusinessHours).toBe(false);
  });

  it('validates Daily Planner JSON export/import and strips forbidden prototype keys', () => {
    const plan = createDefaultDailyPlan('2026-05-01');
    plan.priorities[0] = 'Ship Phase 8';
    plan.tasks.push({ id: 't1', text: 'Run test suite', done: true });
    plan.timeBlocks['09:00'] = 'Deep work';

    const imported = parseImportedDailyPlan(JSON.stringify(plan));
    expect(imported.ok).toBe(true);
    if (imported.ok) {
      expect(imported.plan.dateIso).toBe('2026-05-01');
      expect(imported.plan.priorities[0]).toBe('Ship Phase 8');
      expect(imported.plan.tasks).toHaveLength(1);
      expect(imported.plan.timeBlocks['09:00']).toBe('Deep work');
    }

    // Rejects invalid JSON and strips unexpected keys
    expect(parseImportedDailyPlan('{bad json').ok).toBe(false);
    expect(parseImportedDailyPlan('[]').ok).toBe(false);

    const polluted = parseImportedDailyPlan(
      '{"dateIso":"2026-05-01","timeBlocks":{"__proto__":"evil","09:00":"Safe","25:00":"InvalidHour"}}',
    );
    expect(polluted.ok).toBe(true);
    if (polluted.ok) {
      expect(polluted.plan.timeBlocks['09:00']).toBe('Safe');
      expect(polluted.plan.timeBlocks['25:00']).toBeUndefined();
      expect(Object.prototype.hasOwnProperty.call(polluted.plan.timeBlocks, '__proto__')).toBe(false);
    }
  });
});
