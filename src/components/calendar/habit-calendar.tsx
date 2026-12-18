"use client";

import * as React from "react";
import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  getDay,
  startOfMonth,
  startOfWeek,
  startOfYear,
  endOfYear,
  subMonths,
} from "date-fns";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { Habit, HabitLog } from "@/types/database";
import {
  computeOverallPerformance,
  evaluateOccurrences,
} from "@/lib/analytics/engine";
import { formatDateKey, parseDateString } from "@/lib/date/timezone";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { DailyTracker } from "@/components/tracking/daily-tracker";
import { cn, formatPercent } from "@/lib/utils";

export function HabitCalendar({
  habits,
  logs,
  today,
  weekStartsOn = 1,
}: {
  habits: Habit[];
  logs: HabitLog[];
  today: string;
  weekStartsOn?: 0 | 1;
}) {
  const [currentMonth, setCurrentMonth] = React.useState(() =>
    startOfMonth(parseDateString(today))
  );
  const [selectedDate, setSelectedDate] = React.useState<string>(today);
  const selectedYear = currentMonth.getFullYear();

  const monthStart = startOfMonth(currentMonth);
  const monthEnd = endOfMonth(currentMonth);
  const gridStart = startOfWeek(monthStart, { weekStartsOn });
  const gridEnd = endOfWeek(monthEnd, { weekStartsOn });
  const calendarDays = eachDayOfInterval({ start: gridStart, end: gridEnd });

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
    const weeks: Array<Array<{ date: string; rate: number; scheduled: number } | null>> = [];
    let currentWeek: Array<{ date: string; rate: number; scheduled: number } | null> =
      Array(getDay(yStart)).fill(null);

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

  const weekdayHeaders =
    weekStartsOn === 1
      ? ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
      : ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

  const getHeatmapColor = (scheduled: number, rate: number, dateStr: string) => {
    if (dateStr > today || scheduled === 0) return "bg-muted/60";
    if (rate >= 100) return "bg-teal-600 dark:bg-teal-500";
    if (rate >= 66) return "bg-teal-500/75 dark:bg-teal-500/70";
    if (rate >= 33) return "bg-teal-500/40 dark:bg-teal-500/40";
    if (rate > 0) return "bg-amber-500/50";
    return "bg-rose-500/35";
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Calendar</h1>
          <p className="text-sm text-muted-foreground">
            Inspect daily execution history and edit past records. Rest days are
            never marked as missed.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="icon"
            onClick={() => setCurrentMonth((m) => subMonths(m, 1))}
            aria-label="Previous month"
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <div className="min-w-36 text-center text-sm font-medium">
            {format(currentMonth, "MMMM yyyy")}
          </div>
          <Button
            variant="outline"
            size="icon"
            onClick={() => setCurrentMonth((m) => addMonths(m, 1))}
            aria-label="Next month"
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setCurrentMonth(startOfMonth(parseDateString(today)));
              setSelectedDate(today);
            }}
          >
            Today
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Monthly Calendar Grid */}
        <Card className="lg:col-span-7">
          <CardHeader className="pb-3">
            <CardTitle>Monthly Overview</CardTitle>
            <CardDescription>
              Select any date up to today to view or update its habit logs.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-medium text-muted-foreground">
              {weekdayHeaders.map((w) => (
                <div key={w} className="py-1">
                  {w}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1">
              {calendarDays.map((day) => {
                const dateStr = formatDateKey(day);
                const inMonth = day.getMonth() === currentMonth.getMonth();
                const isFuture = dateStr > today;
                const isSelected = dateStr === selectedDate;
                const perf = yearOccurrencesByDate.get(dateStr);

                let dotColor = "bg-transparent";
                if (!isFuture && perf && perf.totalScheduled > 0) {
                  if (perf.completed === perf.totalScheduled) {
                    dotColor = "bg-teal-600 dark:bg-teal-400";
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
                    key={dateStr}
                    type="button"
                    disabled={isFuture}
                    onClick={() => setSelectedDate(dateStr)}
                    className={cn(
                      "h-12 rounded-md border flex flex-col items-center justify-center gap-1 text-xs transition-colors cursor-pointer",
                      inMonth
                        ? "bg-card text-foreground"
                        : "bg-muted/30 text-muted-foreground/50",
                      isSelected
                        ? "border-teal-600 ring-1 ring-teal-600"
                        : "border-border hover:bg-accent/60",
                      isFuture && "opacity-40 cursor-not-allowed hover:bg-card"
                    )}
                  >
                    <span className="tabular-nums">{day.getDate()}</span>
                    <span className={cn("h-1.5 w-1.5 rounded-full", dotColor)} />
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-4 pt-2 text-[11px] text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-teal-600" />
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
                  ? "Today's scheduled habits"
                  : "Historical record — edits immediately update analytics"}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <DailyTracker
                habits={habits}
                logs={logs}
                trackingDate={selectedDate}
                compact
              />
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Yearly Contribution Heatmap */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle>{selectedYear} Consistency Heatmap</CardTitle>
          <CardDescription>
            Daily completion intensity across the full year ({selectedYear}).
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
                        onClick={() => setSelectedDate(cell.date)}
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
