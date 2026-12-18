import {
  addDays,
  eachDayOfInterval,
  format,
  getDay,
  parseISO,
  startOfMonth,
  endOfMonth,
  startOfWeek,
  endOfWeek,
  startOfYear,
  endOfYear,
  subDays,
  subMonths,
  subYears,
} from "date-fns";

/**
 * Returns today's date string (YYYY-MM-DD) in the given IANA timezone.
 * Falls back to UTC if the timezone is invalid.
 */
export function getTodayInTimezone(timezone: string = "UTC", now: Date = new Date()): string {
  try {
    const formatter = new Intl.DateTimeFormat("en-CA", {
      timeZone: timezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    });
    return formatter.format(now);
  } catch {
    return format(now, "yyyy-MM-dd");
  }
}

/**
 * Parses a YYYY-MM-DD string as a local calendar date (midnight local time)
 * to avoid UTC offset shifting across day boundaries.
 */
export function parseDateString(dateStr: string): Date {
  return parseISO(`${dateStr}T00:00:00`);
}

export function formatDateKey(date: Date): string {
  return format(date, "yyyy-MM-dd");
}

export function getWeekdayFromDateString(dateStr: string): number {
  return getDay(parseDateString(dateStr));
}

export function listDateRange(startDate: string, endDate: string): string[] {
  if (endDate < startDate) return [];
  const days = eachDayOfInterval({
    start: parseDateString(startDate),
    end: parseDateString(endDate),
  });
  return days.map(formatDateKey);
}

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export function getPeriodBounds(
  period: "daily" | "weekly" | "monthly" | "yearly",
  referenceDate: string,
  weekStartsOn: 0 | 1 = 1
): { start: string; end: string; prevStart: string; prevEnd: string } {
  const ref = parseDateString(referenceDate);

  switch (period) {
    case "daily": {
      const prev = subDays(ref, 1);
      return {
        start: referenceDate,
        end: referenceDate,
        prevStart: formatDateKey(prev),
        prevEnd: formatDateKey(prev),
      };
    }
    case "weekly": {
      const start = startOfWeek(ref, { weekStartsOn });
      const end = endOfWeek(ref, { weekStartsOn });
      const prevStart = subDays(start, 7);
      const prevEnd = subDays(end, 7);
      return {
        start: formatDateKey(start),
        end: formatDateKey(end),
        prevStart: formatDateKey(prevStart),
        prevEnd: formatDateKey(prevEnd),
      };
    }
    case "monthly": {
      const start = startOfMonth(ref);
      const end = endOfMonth(ref);
      const prevRef = subMonths(start, 1);
      return {
        start: formatDateKey(start),
        end: formatDateKey(end),
        prevStart: formatDateKey(startOfMonth(prevRef)),
        prevEnd: formatDateKey(endOfMonth(prevRef)),
      };
    }
    case "yearly": {
      const start = startOfYear(ref);
      const end = endOfYear(ref);
      const prevRef = subYears(start, 1);
      return {
        start: formatDateKey(start),
        end: formatDateKey(end),
        prevStart: formatDateKey(startOfYear(prevRef)),
        prevEnd: formatDateKey(endOfYear(prevRef)),
      };
    }
  }
}

export function addDaysToDateString(dateStr: string, amount: number): string {
  return formatDateKey(addDays(parseDateString(dateStr), amount));
}
