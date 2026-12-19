"use client";

import * as React from "react";
import {
  eachDayOfInterval,
  endOfYear,
  format,
  getDay,
  startOfMonth,
  startOfYear,
} from "date-fns";
import type { DayButtonProps } from "react-day-picker";
import type { Habit, HabitLog, TaskWithDetails } from "@/types/database";
import {
  computeOverallPerformance,
  evaluateOccurrences,
} from "@/lib/analytics/engine";
import {
  extractDateKeyFromIso,
  formatTaskDeadline,
  getTaskDisplayStatus,
} from "@/lib/tasks/deadlines";
import { TASK_PRIORITY_META, TASK_STATUS_META } from "@/lib/tasks/constants";
import { formatDateKey, parseDateString } from "@/lib/date/timezone";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Calendar } from "@/components/ui/calendar";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { DailyTracker } from "@/components/tracking/daily-tracker";
import { cn, formatPercent } from "@/lib/utils";

export function HabitCalendar({
  habits,
  logs,
  tasks = [],
  today,
  timezone = "UTC",
  weekStartsOn = 1,
}: {
  habits: Habit[];
  logs: HabitLog[];
  tasks?: TaskWithDetails[];
  today: string;
  timezone?: string;
  weekStartsOn?: 0 | 1;
}) {
  const [currentMonth, setCurrentMonth] = React.useState<Date>(() =>
    startOfMonth(parseDateString(today))
  );
  const [selectedDate, setSelectedDate] = React.useState<string>(today);
  const selectedYear = currentMonth.getFullYear();

  const tasksByDate = React.useMemo(() => {
    const map = new Map<string, TaskWithDetails[]>();
    for (const t of tasks) {
      if (t.archived_at) continue;
      const key = extractDateKeyFromIso(t.deadline_at, timezone);
      if (!key) continue;
      const arr = map.get(key) ?? [];
      arr.push(t);
      map.set(key, arr);
    }
    return map;
  }, [tasks, timezone]);

  const selectedDateTasks = tasksByDate.get(selectedDate) ?? [];

  const yearStartStr = formatDateKey(startOfYear(currentMonth));
  const yearEndStr = formatDateKey(endOfYear(currentMonth));

  const yearOccurrencesByDate = React.useMemo(() => {
    const occs = evaluateOccurrences(
      habits,
      logs,
      yearStartStr,
      yearEndStr,
      today
    );
    const map = new Map<string, ReturnType<typeof computeOverallPerformance>>();
    const grouped = new Map<string, typeof occs>();
    for (const o of occs) {
      const arr = grouped.get(o.date) ?? [];
      arr.push(o);
      grouped.set(o.date, arr);
    }
    for (const [date, arr] of grouped.entries()) {
      map.set(date, computeOverallPerformance(arr));
    }
    return map;
  }, [habits, logs, yearStartStr, yearEndStr, today]);

  const heatmapWeeks = React.useMemo(() => {
    const yStart = startOfYear(currentMonth);
    const yEnd = endOfYear(currentMonth);
    const days = eachDayOfInterval({ start: yStart, end: yEnd });
    const weeks: Array<
      Array<{ date: string; rate: number; scheduled: number } | null>
    > = [];
    let currentWeek: Array<{
      date: string;
      rate: number;
      scheduled: number;
    } | null> = Array(getDay(yStart)).fill(null);

    for (const d of days) {
      const key = formatDateKey(d);
      const perf = yearOccurrencesByDate.get(key);
      currentWeek.push({
        date: key,
        rate: perf?.completionRate ?? 0,
        scheduled: perf?.totalScheduled ?? 0,
      });
      if (currentWeek.length === 7) {
        weeks.push(currentWeek);
        currentWeek = [];
      }
    }
    if (currentWeek.length > 0) {
      while (currentWeek.length < 7) currentWeek.push(null);
      weeks.push(currentWeek);
    }
    return weeks;
  }, [currentMonth, yearOccurrencesByDate]);

  const getHeatmapColor = (
    scheduled: number,
    rate: number,
    dateStr: string
  ) => {
    if (dateStr > today || scheduled === 0) return "bg-muted/60";
    if (rate >= 100) return "bg-[#4A75F5]";
    if (rate >= 66) return "bg-[#4A75F5]/70";
    if (rate >= 33) return "bg-[#4A75F5]/35";
    if (rate > 0) return "bg-amber-500/50";
    return "bg-rose-500/35";
  };

  const renderDayButton = React.useCallback(
    ({ day, modifiers, className, children, ...props }: DayButtonProps) => {
      const dateStr = formatDateKey(day.date);
      const isFuture = dateStr > today;
      const perf = yearOccurrencesByDate.get(dateStr);
      const dayTasks = tasksByDate.get(dateStr) ?? [];

      let dotColor = "bg-transparent";
      if (!isFuture && perf && perf.totalScheduled > 0) {
        if (perf.completed === perf.totalScheduled) {
          dotColor = modifiers.selected ? "bg-white" : "bg-[#4A75F5]";
        } else if (perf.completed > 0 || perf.partial > 0) {
          dotColor = "bg-amber-500";
        } else if (perf.skipped === perf.totalScheduled) {
          dotColor = "bg-slate-400";
        } else if (perf.missed > 0) {
          dotColor = "bg-rose-500";
        }
      }

      return (
        <button
          {...props}
          className={cn(
            className,
            "flex-col gap-1 h-12 w-full rounded-lg border border-border/70",
            modifiers.selected && "border-[#4A75F5]",
            modifiers.outside && "border-border/30"
          )}
        >
          <span className="tabular-nums leading-none">{children}</span>
          <span className="flex items-center gap-0.5 h-1.5">
            <span className={cn("h-1.5 w-1.5 rounded-full", dotColor)} />
            {dayTasks.length > 0 && (
              <span
                className={cn(
                  "h-1.5 w-1.5 rounded-[1px]",
                  modifiers.selected ? "bg-white/90" : "bg-indigo-500"
                )}
              />
            )}
          </span>
        </button>
      );
    },
    [today, yearOccurrencesByDate, tasksByDate]
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Calendar</h1>
          <p className="text-sm text-muted-foreground">
            Inspect habit history and task deadlines. Rest days are never marked
            as missed.
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          className="self-start sm:self-auto"
          onClick={() => {
            setCurrentMonth(startOfMonth(parseDateString(today)));
            setSelectedDate(today);
          }}
        >
          Jump to today
        </Button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Monthly Calendar using react-day-picker */}
        <Card className="lg:col-span-7">
          <CardHeader className="pb-2">
            <CardTitle>Monthly Overview</CardTitle>
            <CardDescription>
              Select any date to view or update habit logs and task deadlines.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <Calendar
              mode="single"
              month={currentMonth}
              onMonthChange={setCurrentMonth}
              selected={parseDateString(selectedDate)}
              onSelect={(date) => {
                if (date) {
                  setSelectedDate(formatDateKey(date));
                }
              }}
              weekStartsOn={weekStartsOn}
              captionLayout="dropdown"
              startMonth={new Date(today.slice(0, 4) ? Number(today.slice(0, 4)) - 5 : 2020, 0)}
              endMonth={new Date(today.slice(0, 4) ? Number(today.slice(0, 4)) + 3 : 2030, 11)}
              classNames={{
                day: "min-w-0 p-0",
              }}
              components={{
                DayButton: renderDayButton,
              }}
            />

            <div className="flex flex-wrap items-center gap-4 pt-2 border-t border-border text-[11px] text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[#4A75F5]" />
                Completed
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-amber-500" />
                Partial
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-slate-400" />
                Skipped
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-rose-500" />
                Missed
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-[1px] bg-indigo-500" />
                Task deadline
              </span>
            </div>
          </CardContent>
        </Card>

        {/* Selected Date Inspector */}
        <div className="lg:col-span-5">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle>
                {format(parseDateString(selectedDate), "EEE, MMM d, yyyy")}
              </CardTitle>
              <CardDescription>
                {selectedDate === today
                  ? "Today's scheduled habits and deadlines"
                  : selectedDate > today
                  ? "Upcoming scheduled deadlines"
                  : "Historical record — edits update analytics"}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {selectedDateTasks.length > 0 && (
                <div className="space-y-2 pb-3 border-b border-border">
                  <p className="text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                    Task Deadlines ({selectedDateTasks.length})
                  </p>
                  <div className="space-y-2">
                    {selectedDateTasks.map((task) => {
                      const ds = getTaskDisplayStatus(task);
                      const sm = TASK_STATUS_META[ds];
                      const pm = TASK_PRIORITY_META[task.priority];
                      return (
                        <div
                          key={task.id}
                          className="rounded-md border border-border p-2.5 text-xs space-y-1"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-medium truncate">
                              {task.title}
                            </span>
                            <div className="flex gap-1 shrink-0">
                              <Badge variant={pm.badgeVariant}>{pm.label}</Badge>
                              <Badge variant={sm.badgeVariant}>{sm.label}</Badge>
                            </div>
                          </div>
                          <p className="text-[11px] text-muted-foreground tabular-nums">
                            {formatTaskDeadline(task.deadline_at, timezone)}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
              {selectedDate <= today ? (
                <DailyTracker
                  habits={habits}
                  logs={logs}
                  trackingDate={selectedDate}
                  compact
                />
              ) : (
                <p className="text-xs text-muted-foreground py-4 text-center">
                  Future date — habit tracking opens on this day.
                </p>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Yearly Contribution Heatmap */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle>{selectedYear} Consistency Heatmap</CardTitle>
          <CardDescription>
            Daily completion intensity across {selectedYear}.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto pb-2">
            <div className="inline-flex gap-1">
              {heatmapWeeks.map((week, wIdx) => (
                <div key={wIdx} className="flex flex-col gap-1">
                  {week.map((cell, dIdx) =>
                    cell ? (
                      <button
                        key={cell.date}
                        type="button"
                        disabled={cell.date > today}
                        onClick={() => {
                          setSelectedDate(cell.date);
                          setCurrentMonth(
                            startOfMonth(parseDateString(cell.date))
                          );
                        }}
                        title={`${cell.date}: ${
                          cell.scheduled > 0
                            ? `${formatPercent(cell.rate)} (${cell.scheduled} scheduled)`
                            : "Rest day"
                        }`}
                        className={cn(
                          "h-3 w-3 rounded-[2px] transition-opacity hover:opacity-80 cursor-pointer",
                          getHeatmapColor(cell.scheduled, cell.rate, cell.date),
                          cell.date === selectedDate && "ring-1 ring-foreground"
                        )}
                        aria-label={`${cell.date} ${formatPercent(cell.rate)}`}
                      />
                    ) : (
                      <div key={`empty-${wIdx}-${dIdx}`} className="h-3 w-3" />
                    )
                  )}
                </div>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
