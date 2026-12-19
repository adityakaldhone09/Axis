import {
  addDays,
  addMonths,
  endOfMonth,
  endOfWeek,
  format,
} from "date-fns";
import type {
  Task,
  TaskDerivedStatus,
  TaskSubtask,
  TaskWithDetails,
} from "@/types/database";
import {
  formatDateKey,
  getTodayInTimezone,
  parseDateString,
} from "@/lib/date/timezone";

export type DeadlinePreset =
  | "today"
  | "tomorrow"
  | "end_of_week"
  | "end_of_month"
  | "end_of_next_month";

/**
 * Dynamically computes the YYYY-MM-DD deadline date for a preset in the user's timezone.
 * Uses calendar-aware date-fns helpers so month-end and leap years (Feb 28/29) are exact.
 */
export function resolveDeadlinePresetDate(
  preset: DeadlinePreset,
  timezone: string = "UTC",
  weekStartsOn: 0 | 1 = 1,
  now: Date = new Date()
): string {
  const todayStr = getTodayInTimezone(timezone, now);
  const todayDate = parseDateString(todayStr);

  switch (preset) {
    case "today":
      return todayStr;
    case "tomorrow":
      return formatDateKey(addDays(todayDate, 1));
    case "end_of_week":
      return formatDateKey(endOfWeek(todayDate, { weekStartsOn }));
    case "end_of_month":
      return formatDateKey(endOfMonth(todayDate));
    case "end_of_next_month":
      return formatDateKey(endOfMonth(addMonths(todayDate, 1)));
  }
}

/**
 * Combines a YYYY-MM-DD date string and optional HH:MM time string into an ISO timestamp string.
 * Defaults to 23:59 when only a date is supplied.
 */
export function buildDeadlineIso(
  dateStr: string,
  timeStr?: string | null
): string {
  const cleanTime = timeStr && /^\d{2}:\d{2}$/.test(timeStr) ? timeStr : "23:59";
  return new Date(`${dateStr}T${cleanTime}:00Z`).toISOString();
}

export function extractDateKeyFromIso(
  iso: string | null | undefined,
  timezone: string = "UTC"
): string | null {
  if (!iso) return null;
  // Treat stored UTC end-of-day/timestamp consistently as YYYY-MM-DD in timezone
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return getTodayInTimezone(timezone, d);
}

/**
 * Formats a deadline ISO timestamp for compact display.
 */
export function formatTaskDeadline(
  iso: string | null,
  timezone: string = "UTC"
): string {
  if (!iso) return "No deadline";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "Invalid date";
  const datePart = extractDateKeyFromIso(iso, timezone);
  if (!datePart) return "Invalid date";
  const local = parseDateString(datePart);
  const timeMatch = iso.match(/T(\d{2}:\d{2})/);
  const timePart = timeMatch && timeMatch[1] !== "23:59" ? ` · ${timeMatch[1]}` : "";
  return `${format(local, "MMM d, yyyy")}${timePart}`;
}

/**
 * Overdue is always derived dynamically from deadline_at and status.
 * Completed, cancelled, and archived tasks never become overdue.
 */
export function isTaskOverdue(
  task: Pick<Task, "status" | "deadline_at" | "archived_at">,
  now: Date = new Date()
): boolean {
  if (task.archived_at) return false;
  if (task.status === "completed" || task.status === "cancelled") return false;
  if (!task.deadline_at) return false;
  const deadline = new Date(task.deadline_at);
  if (Number.isNaN(deadline.getTime())) return false;
  return deadline.getTime() < now.getTime();
}

export function getTaskDisplayStatus(
  task: Pick<Task, "status" | "deadline_at" | "archived_at">,
  now: Date = new Date()
): TaskDerivedStatus {
  if (isTaskOverdue(task, now)) return "overdue";
  return task.status;
}

export function computeSubtaskProgress(subtasks: TaskSubtask[]): number {
  if (subtasks.length === 0) return 0;
  const done = subtasks.filter((s) => s.is_completed).length;
  return Math.round((done / subtasks.length) * 100);
}

/**
 * Returns the single authoritative progress value based on progress_mode.
 */
export function getEffectiveTaskProgress(
  task: Pick<Task, "progress_mode" | "progress_percentage" | "status">,
  subtasks: TaskSubtask[]
): number {
  if (task.status === "completed") return 100;
  if (task.progress_mode === "subtask" && subtasks.length > 0) {
    return computeSubtaskProgress(subtasks);
  }
  return Math.max(0, Math.min(100, Math.round(task.progress_percentage)));
}

export function isTaskDueToday(
  task: Pick<Task, "deadline_at" | "status" | "archived_at">,
  today: string,
  timezone: string = "UTC"
): boolean {
  if (task.archived_at || task.status === "cancelled") return false;
  return extractDateKeyFromIso(task.deadline_at, timezone) === today;
}

export function isTaskUpcoming(
  task: Pick<Task, "deadline_at" | "status" | "archived_at">,
  today: string,
  timezone: string = "UTC"
): boolean {
  if (task.archived_at || task.status === "completed" || task.status === "cancelled") {
    return false;
  }
  const due = extractDateKeyFromIso(task.deadline_at, timezone);
  return Boolean(due && due > today);
}

export interface TaskAnalyticsSummary {
  totalCreated: number;
  totalCompleted: number;
  completionRate: number;
  onTimeCompleted: number;
  lateCompleted: number;
  onTimeRate: number;
  lateRate: number;
  overdueCount: number;
  inProgressCount: number;
  pendingCount: number;
  avgCompletionHours: number | null;
  avgDelayHours: number | null;
  byCategory: Array<{ category: string; total: number; completed: number; rate: number }>;
  byPriority: Array<{ priority: string; total: number; completed: number; rate: number }>;
  monthlySeries: Array<{ month: string; label: string; created: number; completed: number }>;
}

/**
 * Computes dedicated task analytics strictly separate from recurring habit metrics.
 * Differentiates between tasks created in [startDate, endDate] vs completed in [startDate, endDate].
 */
export function computeTaskAnalytics(
  tasks: TaskWithDetails[],
  startDate: string,
  endDate: string,
  timezone: string = "UTC",
  now: Date = new Date()
): TaskAnalyticsSummary {
  const nonArchived = tasks.filter((t) => !t.archived_at);

  const createdInPeriod = nonArchived.filter((t) => {
    const key = extractDateKeyFromIso(t.created_at, timezone);
    return Boolean(key && key >= startDate && key <= endDate);
  });

  const completedInPeriod = nonArchived.filter((t) => {
    if (t.status !== "completed" || !t.completed_at) return false;
    const key = extractDateKeyFromIso(t.completed_at, timezone);
    return Boolean(key && key >= startDate && key <= endDate);
  });

  let onTimeCompleted = 0;
  let lateCompleted = 0;
  let totalCompletionMs = 0;
  let completionSamples = 0;
  let totalDelayMs = 0;
  let delaySamples = 0;

  for (const t of completedInPeriod) {
    const completedMs = new Date(t.completed_at!).getTime();
    const createdMs = new Date(t.created_at).getTime();
    if (Number.isFinite(completedMs) && Number.isFinite(createdMs) && completedMs >= createdMs) {
      totalCompletionMs += completedMs - createdMs;
      completionSamples++;
    }
    if (t.deadline_at) {
      const deadlineMs = new Date(t.deadline_at).getTime();
      if (completedMs <= deadlineMs) {
        onTimeCompleted++;
      } else {
        lateCompleted++;
        totalDelayMs += completedMs - deadlineMs;
        delaySamples++;
      }
    } else {
      onTimeCompleted++;
    }
  }

  const totalCreated = createdInPeriod.length;
  const totalCompleted = completedInPeriod.length;
  const completionRate =
    totalCreated > 0
      ? Math.min(100, (completedInPeriod.filter((t) => createdInPeriod.includes(t)).length / totalCreated) * 100)
      : 0;
  const onTimeRate = totalCompleted > 0 ? (onTimeCompleted / totalCompleted) * 100 : 0;
  const lateRate = totalCompleted > 0 ? (lateCompleted / totalCompleted) * 100 : 0;

  const overdueCount = nonArchived.filter((t) => isTaskOverdue(t, now)).length;
  const inProgressCount = nonArchived.filter((t) => t.status === "in_progress").length;
  const pendingCount = nonArchived.filter(
    (t) => t.status === "not_started" || t.status === "on_hold" || t.status === "in_progress"
  ).length;

  const avgCompletionHours =
    completionSamples > 0
      ? Number((totalCompletionMs / completionSamples / (1000 * 60 * 60)).toFixed(1))
      : null;
  const avgDelayHours =
    delaySamples > 0
      ? Number((totalDelayMs / delaySamples / (1000 * 60 * 60)).toFixed(1))
      : null;

  // Category breakdown (for createdInPeriod + completed)
  const catMap = new Map<string, { total: number; completed: number }>();
  for (const t of nonArchived) {
    const name = t.category?.name ?? "Uncategorized";
    const entry = catMap.get(name) ?? { total: 0, completed: 0 };
    entry.total++;
    if (t.status === "completed") entry.completed++;
    catMap.set(name, entry);
  }
  const byCategory = Array.from(catMap.entries())
    .map(([category, v]) => ({
      category,
      total: v.total,
      completed: v.completed,
      rate: v.total > 0 ? Number(((v.completed / v.total) * 100).toFixed(1)) : 0,
    }))
    .sort((a, b) => b.total - a.total);

  // Priority breakdown
  const prioMap = new Map<string, { total: number; completed: number }>();
  for (const p of ["urgent", "high", "medium", "low"]) {
    prioMap.set(p, { total: 0, completed: 0 });
  }
  for (const t of nonArchived) {
    const entry = prioMap.get(t.priority) ?? { total: 0, completed: 0 };
    entry.total++;
    if (t.status === "completed") entry.completed++;
    prioMap.set(t.priority, entry);
  }
  const byPriority = Array.from(prioMap.entries()).map(([priority, v]) => ({
    priority: priority.charAt(0).toUpperCase() + priority.slice(1),
    total: v.total,
    completed: v.completed,
    rate: v.total > 0 ? Number(((v.completed / v.total) * 100).toFixed(1)) : 0,
  }));

  // Monthly created vs completed series across current year
  const monthMap = new Map<string, { created: number; completed: number }>();
  const year = endDate.slice(0, 4);
  for (let m = 1; m <= 12; m++) {
    const key = `${year}-${String(m).padStart(2, "0")}`;
    monthMap.set(key, { created: 0, completed: 0 });
  }
  for (const t of nonArchived) {
    const cKey = extractDateKeyFromIso(t.created_at, timezone)?.slice(0, 7);
    if (cKey && monthMap.has(cKey)) monthMap.get(cKey)!.created++;
    if (t.status === "completed" && t.completed_at) {
      const doneKey = extractDateKeyFromIso(t.completed_at, timezone)?.slice(0, 7);
      if (doneKey && monthMap.has(doneKey)) monthMap.get(doneKey)!.completed++;
    }
  }
  const monthlySeries = Array.from(monthMap.entries()).map(([month, v]) => ({
    month,
    label: format(parseDateString(`${month}-01`), "MMM"),
    created: v.created,
    completed: v.completed,
  }));

  return {
    totalCreated,
    totalCompleted,
    completionRate: Number(completionRate.toFixed(1)),
    onTimeCompleted,
    lateCompleted,
    onTimeRate: Number(onTimeRate.toFixed(1)),
    lateRate: Number(lateRate.toFixed(1)),
    overdueCount,
    inProgressCount,
    pendingCount,
    avgCompletionHours,
    avgDelayHours,
    byCategory,
    byPriority,
    monthlySeries,
  };
}
