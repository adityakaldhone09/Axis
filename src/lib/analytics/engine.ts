import { format } from "date-fns";
import type { Habit, HabitLog, LogStatus } from "@/types/database";
import {
  getWeekdayFromDateString,
  listDateRange,
  parseDateString,
} from "@/lib/date/timezone";

export interface OccurrenceRecord {
  habitId: string;
  date: string;
  status: LogStatus | "pending";
  actualValue: number | null;
  targetValue: number;
  progressPercent: number; // capped at 100 for standard completion
  rawProgressPercent: number; // uncapped for overachievement tracking
  overachieved: boolean;
}

export interface OverallPerformance {
  totalScheduled: number;
  completed: number;
  partial: number;
  skipped: number;
  missed: number;
  pending: number;
  completionRate: number; // completed / totalScheduled * 100 (excludes future)
  adherenceRate: number; // (completed + partial * 0.5) / totalScheduled * 100
}

export interface HabitPerformance {
  habit: Habit;
  totalScheduled: number;
  completed: number;
  partial: number;
  skipped: number;
  missed: number;
  completionRate: number;
  currentStreak: number;
  longestStreak: number;
  totalSuccessfulDays: number;
  averageActualValue: number | null;
  averageTargetValue: number;
  averageProgressPercent: number;
  totalActualValue: number;
}

export interface TimeSeriesPoint {
  date: string;
  label: string;
  scheduled: number;
  completed: number;
  partial: number;
  skipped: number;
  missed: number;
  completionRate: number;
}

export interface CategoryPerformance {
  category: string;
  scheduled: number;
  completed: number;
  completionRate: number;
  habitCount: number;
}

export interface PerformanceInsights {
  bestHabit: HabitPerformance | null;
  weakestHabit: HabitPerformance | null;
  mostConsistentMonth: { month: string; label: string; completionRate: number } | null;
  leastConsistentMonth: { month: string; label: string; completionRate: number } | null;
  periodDelta: number | null; // percentage point change vs previous period
  longestConsistencyRun: { days: number; habitName: string } | null;
}

/**
 * Determines whether a habit is scheduled on a given YYYY-MM-DD date.
 */
export function isHabitScheduledOnDate(
  habit: Habit,
  dateStr: string,
  hasExistingLog: boolean = false
): boolean {
  if (dateStr < habit.start_date) return false;
  if (habit.end_date && dateStr > habit.end_date) return false;

  // Paused habits do not generate new missed occurrences,
  // but if a historical log exists on that date, keep it in analytics.
  if (habit.status === "paused" && !hasExistingLog) {
    return false;
  }

  // Archived habits retain historical analytics up to their archived/updated date or existing logs,
  // and do not schedule new future/unlogged days after being archived.
  if (habit.status === "archived" && !hasExistingLog) {
    const archivedDate = habit.updated_at.slice(0, 10);
    if (dateStr > archivedDate) return false;
  }

  const weekday = getWeekdayFromDateString(dateStr);
  return habit.scheduled_days.includes(weekday);
}

export function buildLogIndex(logs: HabitLog[]): Map<string, HabitLog> {
  const map = new Map<string, HabitLog>();
  for (const log of logs) {
    map.set(`${log.habit_id}::${log.tracking_date}`, log);
  }
  return map;
}

export function calculateMeasurableProgress(
  habit: Habit,
  log?: HabitLog
): {
  progressPercent: number;
  rawProgressPercent: number;
  overachieved: boolean;
} {
  if (!log) {
    return { progressPercent: 0, rawProgressPercent: 0, overachieved: false };
  }
  if (habit.measurement_type === "boolean") {
    const val = log.status === "completed" ? 100 : log.status === "partial" ? 50 : 0;
    return { progressPercent: val, rawProgressPercent: val, overachieved: false };
  }
  const target = log.target_value_snapshot ?? habit.target_value ?? 1;
  const actual =
    log.actual_value ?? (log.status === "completed" ? target : 0);
  const raw = target > 0 ? (actual / target) * 100 : 0;
  return {
    progressPercent: Math.min(100, Math.max(0, raw)),
    rawProgressPercent: Math.max(0, raw),
    overachieved: raw > 100,
  };
}

/**
 * Evaluates all scheduled occurrences for a set of habits within [startDate, endDate],
 * respecting `today` so future dates are never marked missed.
 */
export function evaluateOccurrences(
  habits: Habit[],
  logs: HabitLog[],
  startDate: string,
  endDate: string,
  today: string
): OccurrenceRecord[] {
  const effectiveEnd = endDate > today ? today : endDate;
  if (effectiveEnd < startDate) return [];

  const dates = listDateRange(startDate, effectiveEnd);
  const logIndex = buildLogIndex(logs);
  const records: OccurrenceRecord[] = [];

  for (const habit of habits) {
    for (const date of dates) {
      const log = logIndex.get(`${habit.id}::${date}`);
      const scheduled = isHabitScheduledOnDate(habit, date, Boolean(log));
      if (!scheduled) continue;

      const targetValue = log?.target_value_snapshot ?? habit.target_value;
      const { progressPercent, rawProgressPercent, overachieved } =
        calculateMeasurableProgress(habit, log);

      let status: LogStatus | "pending";
      if (log) {
        status = log.status;
      } else if (date === today) {
        status = "pending";
      } else {
        status = "missed";
      }

      records.push({
        habitId: habit.id,
        date,
        status,
        actualValue: log?.actual_value ?? null,
        targetValue,
        progressPercent,
        rawProgressPercent,
        overachieved,
      });
    }
  }

  return records;
}

export function computeOverallPerformance(
  occurrences: OccurrenceRecord[]
): OverallPerformance {
  let completed = 0;
  let partial = 0;
  let skipped = 0;
  let missed = 0;
  let pending = 0;

  for (const occ of occurrences) {
    if (occ.status === "completed") completed++;
    else if (occ.status === "partial") partial++;
    else if (occ.status === "skipped") skipped++;
    else if (occ.status === "missed") missed++;
    else if (occ.status === "pending") pending++;
  }

  // Pending (today, not yet logged) is excluded from missed, and denominator
  // for completed/total scheduled counts all scheduled occurrences up to today
  // excluding intentional skips from denominator? Wait: prompt says:
  // "Completed scheduled occurrences / Total scheduled occurrences × 100."
  const totalScheduled = occurrences.length;
  const completionRate =
    totalScheduled > 0 ? (completed / totalScheduled) * 100 : 0;
  const adherenceRate =
    totalScheduled > 0 ? ((completed + partial * 0.5) / totalScheduled) * 100 : 0;

  return {
    totalScheduled,
    completed,
    partial,
    skipped,
    missed,
    pending,
    completionRate,
    adherenceRate,
  };
}

/**
 * Computes current streak and longest streak for a single habit up to `today`,
 * respecting scheduled_days, start_date, end_date, and rest days.
 */
export function computeHabitStreaks(
  habit: Habit,
  logs: HabitLog[],
  today: string
): { currentStreak: number; longestStreak: number } {
  const effectiveEnd =
    habit.end_date && habit.end_date < today ? habit.end_date : today;
  if (effectiveEnd < habit.start_date) {
    return { currentStreak: 0, longestStreak: 0 };
  }

  const logIndex = buildLogIndex(logs);
  const dates = listDateRange(habit.start_date, effectiveEnd);

  let longestStreak = 0;
  let running = 0;

  for (const date of dates) {
    const log = logIndex.get(`${habit.id}::${date}`);
    if (!isHabitScheduledOnDate(habit, date, Boolean(log))) {
      // Rest day or paused: does not break streak
      continue;
    }

    if (log?.status === "completed") {
      running++;
      if (running > longestStreak) longestStreak = running;
    } else if (log?.status === "skipped") {
      // Intentional skip preserves streak without incrementing
      continue;
    } else if (date === today && !log) {
      // Today not yet logged doesn't break yesterday's active streak
      continue;
    } else {
      running = 0;
    }
  }

  // Compute current streak walking backwards from effectiveEnd
  let currentStreak = 0;
  for (let i = dates.length - 1; i >= 0; i--) {
    const date = dates[i];
    const log = logIndex.get(`${habit.id}::${date}`);
    if (!isHabitScheduledOnDate(habit, date, Boolean(log))) {
      continue;
    }

    if (log?.status === "completed") {
      currentStreak++;
    } else if (log?.status === "skipped") {
      continue;
    } else if (date === today && !log) {
      // Today is still open
      continue;
    } else {
      break;
    }
  }

  return { currentStreak, longestStreak };
}

export function computeHabitWisePerformance(
  habits: Habit[],
  logs: HabitLog[],
  startDate: string,
  endDate: string,
  today: string
): HabitPerformance[] {
  return habits.map((habit) => {
    const habitLogs = logs.filter((l) => l.habit_id === habit.id);
    const occurrences = evaluateOccurrences(
      [habit],
      habitLogs,
      startDate,
      endDate,
      today
    );
    const summary = computeOverallPerformance(occurrences);
    const { currentStreak, longestStreak } = computeHabitStreaks(
      habit,
      habitLogs,
      today
    );

    const measurableLogs = occurrences.filter((o) => o.actualValue !== null);
    const totalActualValue = measurableLogs.reduce(
      (sum, o) => sum + (o.actualValue ?? 0),
      0
    );
    const averageActualValue =
      measurableLogs.length > 0
        ? totalActualValue / measurableLogs.length
        : null;

    const avgProgress =
      occurrences.length > 0
        ? occurrences.reduce((sum, o) => sum + o.progressPercent, 0) /
          occurrences.length
        : 0;

    return {
      habit,
      totalScheduled: summary.totalScheduled,
      completed: summary.completed,
      partial: summary.partial,
      skipped: summary.skipped,
      missed: summary.missed,
      completionRate: summary.completionRate,
      currentStreak,
      longestStreak,
      totalSuccessfulDays: summary.completed,
      averageActualValue,
      averageTargetValue: habit.target_value,
      averageProgressPercent: avgProgress,
      totalActualValue,
    };
  });
}

export function computeDailyTimeSeries(
  habits: Habit[],
  logs: HabitLog[],
  startDate: string,
  endDate: string,
  today: string
): TimeSeriesPoint[] {
  const effectiveEnd = endDate > today ? today : endDate;
  if (effectiveEnd < startDate) return [];

  const occurrences = evaluateOccurrences(
    habits,
    logs,
    startDate,
    effectiveEnd,
    today
  );
  const byDate = new Map<string, OccurrenceRecord[]>();

  for (const date of listDateRange(startDate, effectiveEnd)) {
    byDate.set(date, []);
  }
  for (const occ of occurrences) {
    const arr = byDate.get(occ.date);
    if (arr) arr.push(occ);
  }

  return Array.from(byDate.entries()).map(([date, occs]) => {
    const perf = computeOverallPerformance(occs);
    return {
      date,
      label: format(parseDateString(date), "MMM d"),
      scheduled: perf.totalScheduled,
      completed: perf.completed,
      partial: perf.partial,
      skipped: perf.skipped,
      missed: perf.missed,
      completionRate: Number(perf.completionRate.toFixed(1)),
    };
  });
}

export function computeMonthlyTimeSeries(
  habits: Habit[],
  logs: HabitLog[],
  startDate: string,
  endDate: string,
  today: string
): TimeSeriesPoint[] {
  const daily = computeDailyTimeSeries(habits, logs, startDate, endDate, today);
  const byMonth = new Map<string, TimeSeriesPoint[]>();

  for (const point of daily) {
    const monthKey = point.date.slice(0, 7); // YYYY-MM
    const arr = byMonth.get(monthKey) ?? [];
    arr.push(point);
    byMonth.set(monthKey, arr);
  }

  return Array.from(byMonth.entries()).map(([monthKey, points]) => {
    const scheduled = points.reduce((s, p) => s + p.scheduled, 0);
    const completed = points.reduce((s, p) => s + p.completed, 0);
    const partial = points.reduce((s, p) => s + p.partial, 0);
    const skipped = points.reduce((s, p) => s + p.skipped, 0);
    const missed = points.reduce((s, p) => s + p.missed, 0);
    const completionRate = scheduled > 0 ? (completed / scheduled) * 100 : 0;

    return {
      date: monthKey,
      label: format(parseDateString(`${monthKey}-01`), "MMM yyyy"),
      scheduled,
      completed,
      partial,
      skipped,
      missed,
      completionRate: Number(completionRate.toFixed(1)),
    };
  });
}

export function computeCategoryPerformance(
  habitPerformances: HabitPerformance[]
): CategoryPerformance[] {
  const map = new Map<
    string,
    { scheduled: number; completed: number; habitCount: number }
  >();

  for (const hp of habitPerformances) {
    const existing = map.get(hp.habit.category) ?? {
      scheduled: 0,
      completed: 0,
      habitCount: 0,
    };
    existing.scheduled += hp.totalScheduled;
    existing.completed += hp.completed;
    existing.habitCount += 1;
    map.set(hp.habit.category, existing);
  }

  return Array.from(map.entries())
    .map(([category, stats]) => ({
      category,
      scheduled: stats.scheduled,
      completed: stats.completed,
      completionRate:
        stats.scheduled > 0
          ? Number(((stats.completed / stats.scheduled) * 100).toFixed(1))
          : 0,
      habitCount: stats.habitCount,
    }))
    .sort((a, b) => b.completionRate - a.completionRate);
}

export function computePerformanceInsights(
  habits: Habit[],
  logs: HabitLog[],
  startDate: string,
  endDate: string,
  prevStartDate: string,
  prevEndDate: string,
  today: string
): PerformanceInsights {
  const habitPerfs = computeHabitWisePerformance(
    habits,
    logs,
    startDate,
    endDate,
    today
  ).filter((h) => h.totalScheduled > 0);

  const sortedByRate = [...habitPerfs].sort(
    (a, b) => b.completionRate - a.completionRate
  );
  const bestHabit = sortedByRate[0] ?? null;
  const weakestHabit =
    sortedByRate.length > 1
      ? sortedByRate[sortedByRate.length - 1]
      : sortedByRate[0] ?? null;

  const yearStart = `${today.slice(0, 4)}-01-01`;
  const monthly = computeMonthlyTimeSeries(
    habits,
    logs,
    yearStart,
    today,
    today
  ).filter((m) => m.scheduled > 0);
  const sortedMonths = [...monthly].sort(
    (a, b) => b.completionRate - a.completionRate
  );
  const mostConsistentMonth = sortedMonths[0]
    ? {
        month: sortedMonths[0].date,
        label: sortedMonths[0].label,
        completionRate: sortedMonths[0].completionRate,
      }
    : null;
  const leastConsistentMonth =
    sortedMonths.length > 0
      ? {
          month: sortedMonths[sortedMonths.length - 1].date,
          label: sortedMonths[sortedMonths.length - 1].label,
          completionRate: sortedMonths[sortedMonths.length - 1].completionRate,
        }
      : null;

  const currentOccs = evaluateOccurrences(
    habits,
    logs,
    startDate,
    endDate,
    today
  );
  const prevOccs = evaluateOccurrences(
    habits,
    logs,
    prevStartDate,
    prevEndDate,
    today
  );

  const currentRate = computeOverallPerformance(currentOccs).completionRate;
  const prevRate = computeOverallPerformance(prevOccs).completionRate;
  const periodDelta =
    prevOccs.length > 0 ? Number((currentRate - prevRate).toFixed(1)) : null;

  const topStreakHabit = [...habitPerfs].sort(
    (a, b) => b.longestStreak - a.longestStreak
  )[0];
  const longestConsistencyRun =
    topStreakHabit && topStreakHabit.longestStreak > 0
      ? {
          days: topStreakHabit.longestStreak,
          habitName: topStreakHabit.habit.name,
        }
      : null;

  return {
    bestHabit,
    weakestHabit,
    mostConsistentMonth,
    leastConsistentMonth,
    periodDelta,
    longestConsistencyRun,
  };
}
