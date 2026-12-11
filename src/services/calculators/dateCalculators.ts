export interface CalendarDate {
  year: number;
  month: number; // 1..12
  day: number; // 1..31
}

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export function daysInMonth(year: number, month: number): number {
  const table = [0, 31, isLeapYear(year) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  return table[month] ?? 0;
}

/**
 * Parses a YYYY-MM-DD calendar date strictly without timezone conversion,
 * rejecting impossible calendar dates like 2023-02-29 or 2025-04-31.
 */
export function parseStrictIsoDate(iso: string): CalendarDate | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12) return null;
  const maxDay = daysInMonth(year, month);
  if (day < 1 || day > maxDay) return null;
  return { year, month, day };
}

export function formatCalendarDate(d: CalendarDate): string {
  return `${String(d.year).padStart(4, '0')}-${String(d.month).padStart(2, '0')}-${String(d.day).padStart(2, '0')}`;
}

export function getLocalTodayCalendarDate(): CalendarDate {
  const now = new Date();
  return {
    year: now.getFullYear(),
    month: now.getMonth() + 1,
    day: now.getDate(),
  };
}

/**
 * Converts a calendar date to a civil day number (days since 1970-01-01) using
 * Howard Hinnant's exact civil-date algorithm — 100% immune to DST & timezone offsets.
 */
export function toCivilDayNumber(d: CalendarDate): number {
  const y = d.month <= 2 ? d.year - 1 : d.year;
  const era = Math.floor(y / 400);
  const yoe = y - era * 400;
  const doy = Math.floor((153 * (d.month + (d.month > 2 ? -3 : 9)) + 2) / 5) + d.day - 1;
  const doe = yoe * 365 + Math.floor(yoe / 4) - Math.floor(yoe / 100) + doy;
  return era * 146097 + doe - 719468;
}

/**
 * Returns 0 = Sunday, 1 = Monday, ..., 6 = Saturday.
 */
export function dayOfWeek(d: CalendarDate): number {
  const civil = toCivilDayNumber(d);
  // 1970-01-01 was Thursday (4)
  return (((civil + 4) % 7) + 7) % 7;
}

export function compareCalendarDates(a: CalendarDate, b: CalendarDate): number {
  return toCivilDayNumber(a) - toCivilDayNumber(b);
}

/**
 * Exact calendar Y / M / D difference where start <= end.
 */
export function diffYearsMonthsDays(
  start: CalendarDate,
  end: CalendarDate,
): { years: number; months: number; days: number } {
  let years = end.year - start.year;
  let months = end.month - start.month;
  let days = end.day - start.day;

  if (days < 0) {
    months -= 1;
    const prevMonthYear = end.month === 1 ? end.year - 1 : end.year;
    const prevMonth = end.month === 1 ? 12 : end.month - 1;
    days += daysInMonth(prevMonthYear, prevMonth);
  }

  if (months < 0) {
    years -= 1;
    months += 12;
  }

  return { years, months, days };
}

// ---------------------------------------------------------------------------
// #64 Age Calculator
// ---------------------------------------------------------------------------
export interface AgeCalculationResult {
  valid: boolean;
  error?: string;
  years: number;
  months: number;
  days: number;
  totalMonths: number;
  totalWeeks: number;
  totalDays: number;
  nextBirthdayIso: string;
  daysUntilNextBirthday: number;
  isBirthdayToday: boolean;
}

export function calcAgeDetails(
  dobIso: string,
  referenceIso?: string,
): AgeCalculationResult {
  const empty: AgeCalculationResult = {
    valid: false,
    years: 0,
    months: 0,
    days: 0,
    totalMonths: 0,
    totalWeeks: 0,
    totalDays: 0,
    nextBirthdayIso: '',
    daysUntilNextBirthday: 0,
    isBirthdayToday: false,
  };

  const dob = parseStrictIsoDate(dobIso);
  if (!dob) {
    return { ...empty, error: 'Please enter a valid calendar date of birth (YYYY-MM-DD).' };
  }

  const ref = referenceIso ? parseStrictIsoDate(referenceIso) : getLocalTodayCalendarDate();
  if (!ref) {
    return { ...empty, error: 'Please enter a valid target reference date (YYYY-MM-DD).' };
  }

  const totalDays = toCivilDayNumber(ref) - toCivilDayNumber(dob);
  if (totalDays < 0) {
    return {
      ...empty,
      error: 'Date of birth cannot be in the future relative to the target date.',
    };
  }

  const { years, months, days } = diffYearsMonthsDays(dob, ref);
  const totalMonths = years * 12 + months;
  const totalWeeks = Math.floor(totalDays / 7);

  // Next birthday (handles Feb 29 cleanly by observing Feb 28 in non-leap years)
  const buildBirthdayForYear = (year: number): CalendarDate => {
    const day = dob.month === 2 && dob.day === 29 && !isLeapYear(year) ? 28 : dob.day;
    return { year, month: dob.month, day };
  };

  let nextBday = buildBirthdayForYear(ref.year);
  const isBirthdayToday = compareCalendarDates(nextBday, ref) === 0;
  if (compareCalendarDates(nextBday, ref) < 0) {
    nextBday = buildBirthdayForYear(ref.year + 1);
  }
  const daysUntilNextBirthday = isBirthdayToday
    ? 0
    : toCivilDayNumber(nextBday) - toCivilDayNumber(ref);

  return {
    valid: true,
    years,
    months,
    days,
    totalMonths,
    totalWeeks,
    totalDays,
    nextBirthdayIso: formatCalendarDate(nextBday),
    daysUntilNextBirthday,
    isBirthdayToday,
  };
}

// ---------------------------------------------------------------------------
// #65 Date Difference Calculator
// ---------------------------------------------------------------------------
export interface DateDifferenceResult {
  valid: boolean;
  error?: string;
  isReversed: boolean;
  years: number;
  months: number;
  days: number;
  totalDays: number;
  totalWeeks: number;
  remainderDaysAfterWeeks: number;
  weekendDays: number;
  excludedHolidaysCount: number;
  workingDays: number;
}

export function calcDateDifference(params: {
  startIso: string;
  endIso: string;
  includeEndDate?: boolean;
  holidayIsos?: string[];
}): DateDifferenceResult {
  const empty: DateDifferenceResult = {
    valid: false,
    isReversed: false,
    years: 0,
    months: 0,
    days: 0,
    totalDays: 0,
    totalWeeks: 0,
    remainderDaysAfterWeeks: 0,
    weekendDays: 0,
    excludedHolidaysCount: 0,
    workingDays: 0,
  };

  const d1 = parseStrictIsoDate(params.startIso);
  const d2 = parseStrictIsoDate(params.endIso);
  if (!d1 || !d2) {
    return { ...empty, error: 'Please select valid start and end calendar dates.' };
  }

  const rawDiff = toCivilDayNumber(d2) - toCivilDayNumber(d1);
  const isReversed = rawDiff < 0;
  const start = isReversed ? d2 : d1;
  const end = isReversed ? d1 : d2;

  const startCivil = toCivilDayNumber(start);
  const endCivil = toCivilDayNumber(end);
  const spanDays = endCivil - startCivil;
  const totalDays = spanDays + (params.includeEndDate ? 1 : 0);

  // Calendar Y/M/D breakdown (add 1 day to end when includeEndDate is selected)
  const effectiveEnd: CalendarDate = params.includeEndDate
    ? addOneCalendarDay(end)
    : end;
  const { years, months, days } = diffYearsMonthsDays(start, effectiveEnd);

  const holidayCivilSet = new Set<number>();
  for (const hIso of params.holidayIsos ?? []) {
    const parsed = parseStrictIsoDate(hIso);
    if (parsed) {
      holidayCivilSet.add(toCivilDayNumber(parsed));
    }
  }

  // Count weekdays & weekend days across [startCivil, endCivil) or [startCivil, endCivil]
  const loopEnd = params.includeEndDate ? endCivil : endCivil - 1;
  let weekendDays = 0;
  let workingDays = 0;
  let excludedHolidaysCount = 0;

  // Efficient loop (cap extreme multi-century ranges safely via mathematical weekday count)
  if (loopEnd - startCivil <= 150000) {
    for (let c = startCivil; c <= loopEnd; c += 1) {
      const dow = (((c + 4) % 7) + 7) % 7;
      if (dow === 0 || dow === 6) {
        weekendDays += 1;
      } else if (holidayCivilSet.has(c)) {
        excludedHolidaysCount += 1;
      } else {
        workingDays += 1;
      }
    }
  } else {
    const count = Math.max(0, loopEnd - startCivil + 1);
    const fullWeeks = Math.floor(count / 7);
    weekendDays = fullWeeks * 2;
    workingDays = fullWeeks * 5;
    for (let c = startCivil + fullWeeks * 7; c <= loopEnd; c += 1) {
      const dow = (((c + 4) % 7) + 7) % 7;
      if (dow === 0 || dow === 6) weekendDays += 1;
      else workingDays += 1;
    }
    for (const hc of holidayCivilSet) {
      if (hc >= startCivil && hc <= loopEnd) {
        const dow = (((hc + 4) % 7) + 7) % 7;
        if (dow !== 0 && dow !== 6) {
          excludedHolidaysCount += 1;
          workingDays = Math.max(0, workingDays - 1);
        }
      }
    }
  }

  return {
    valid: true,
    isReversed,
    years,
    months,
    days,
    totalDays,
    totalWeeks: Math.floor(totalDays / 7),
    remainderDaysAfterWeeks: totalDays % 7,
    weekendDays,
    excludedHolidaysCount,
    workingDays,
  };
}

function addOneCalendarDay(d: CalendarDate): CalendarDate {
  const maxDay = daysInMonth(d.year, d.month);
  if (d.day < maxDay) {
    return { year: d.year, month: d.month, day: d.day + 1 };
  }
  if (d.month < 12) {
    return { year: d.year, month: d.month + 1, day: 1 };
  }
  return { year: d.year + 1, month: 1, day: 1 };
}
