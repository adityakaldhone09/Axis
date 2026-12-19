"use client";

import * as React from "react";
import { subDays, subMonths, addDays, addMonths, format } from "date-fns";
import { ChevronLeft, ChevronRight, ArrowUpRight, ArrowDownRight } from "lucide-react";
import type { Habit, HabitLog, TaskWithDetails } from "@/types/database";
import { computeTaskAnalytics } from "@/lib/tasks/deadlines";
import {
  computeHabitWisePerformance,
  computeOverallPerformance,
  evaluateOccurrences,
} from "@/lib/analytics/engine";
import {
  formatDateKey,
  getPeriodBounds,
  parseDateString,
} from "@/lib/date/timezone";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { formatPercent } from "@/lib/utils";

export function ReviewsView({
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
  const [tab, setTab] = React.useState("weekly");
  const [weekRef, setWeekRef] = React.useState(today);
  const [monthRef, setMonthRef] = React.useState(today);

  const weekBounds = getPeriodBounds("weekly", weekRef, weekStartsOn);
  const monthBounds = getPeriodBounds("monthly", monthRef, weekStartsOn);

  const weeklyTasks = React.useMemo(
    () =>
      computeTaskAnalytics(tasks, weekBounds.start, weekBounds.end, timezone),
    [tasks, weekBounds.start, weekBounds.end, timezone]
  );

  const monthlyTasks = React.useMemo(
    () =>
      computeTaskAnalytics(tasks, monthBounds.start, monthBounds.end, timezone),
    [tasks, monthBounds.start, monthBounds.end, timezone]
  );

  const weeklySummary = React.useMemo(() => {
    const occs = evaluateOccurrences(
      habits,
      logs,
      weekBounds.start,
      weekBounds.end,
      today
    );
    const overall = computeOverallPerformance(occs);
    const perfs = computeHabitWisePerformance(
      habits,
      logs,
      weekBounds.start,
      weekBounds.end,
      today
    ).filter((p) => p.totalScheduled > 0);
    const sorted = [...perfs].sort((a, b) => b.completionRate - a.completionRate);
    const strongest = sorted[0] ?? null;
    const weakest = sorted.length > 1 ? sorted[sorted.length - 1] : sorted[0] ?? null;
    const missedTargets = perfs.filter((p) => p.missed > 0);

    const suggestions: string[] = [];
    if (weakest && weakest.completionRate < 70) {
      suggestions.push(
        `Focus on "${weakest.habit.name}" (${formatPercent(
          weakest.completionRate
        )}): consider reducing friction or shifting its reminder time.`
      );
    }
    if (overall.missed > 0) {
      suggestions.push(
        `You had ${overall.missed} missed occurrence${
          overall.missed === 1 ? "" : "s"
        } this week. Use intentional skips when rest is planned so analytics stay accurate.`
      );
    }
    if (suggestions.length === 0 && overall.totalScheduled > 0) {
      suggestions.push(
        "Strong execution this week. Maintain your current schedule or incrementally raise a numerical target."
      );
    }

    return { overall, strongest, weakest, missedTargets, suggestions };
  }, [habits, logs, weekBounds.start, weekBounds.end, today]);

  const monthlySummary = React.useMemo(() => {
    const occs = evaluateOccurrences(
      habits,
      logs,
      monthBounds.start,
      monthBounds.end,
      today
    );
    const prevOccs = evaluateOccurrences(
      habits,
      logs,
      monthBounds.prevStart,
      monthBounds.prevEnd,
      today
    );
    const overall = computeOverallPerformance(occs);
    const prevOverall = computeOverallPerformance(prevOccs);
    const delta =
      prevOccs.length > 0
        ? Number((overall.completionRate - prevOverall.completionRate).toFixed(1))
        : null;

    const currentPerfs = computeHabitWisePerformance(
      habits,
      logs,
      monthBounds.start,
      monthBounds.end,
      today
    ).filter((p) => p.totalScheduled > 0);

    const prevPerfs = computeHabitWisePerformance(
      habits,
      logs,
      monthBounds.prevStart,
      monthBounds.prevEnd,
      today
    );
    const prevMap = new Map(prevPerfs.map((p) => [p.habit.id, p]));

    let mostImproved: { name: string; improvement: number } | null = null;
    for (const curr of currentPerfs) {
      const prev = prevMap.get(curr.habit.id);
      if (prev && prev.totalScheduled > 0) {
        const diff = curr.completionRate - prev.completionRate;
        if (!mostImproved || diff > mostImproved.improvement) {
          mostImproved = {
            name: curr.habit.name,
            improvement: Number(diff.toFixed(1)),
          };
        }
      }
    }

    const attention = currentPerfs
      .filter((p) => p.completionRate < 70)
      .sort((a, b) => a.completionRate - b.completionRate);

    return { overall, delta, mostImproved, attention, currentPerfs };
  }, [habits, logs, monthBounds, today]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Reviews</h1>
        <p className="text-sm text-muted-foreground">
          Automated weekly and monthly performance summaries computed from your
          logs.
        </p>
      </div>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="weekly">Weekly Review</TabsTrigger>
          <TabsTrigger value="monthly">Monthly Review</TabsTrigger>
        </TabsList>

        <TabsContent value="weekly" className="space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium">
              {format(parseDateString(weekBounds.start), "MMM d")} –{" "}
              {format(parseDateString(weekBounds.end), "MMM d, yyyy")}
            </p>
            <div className="flex items-center gap-1">
              <Button
                variant="outline"
                size="icon"
                onClick={() =>
                  setWeekRef(formatDateKey(subDays(parseDateString(weekRef), 7)))
                }
                aria-label="Previous week"
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <Button
                variant="outline"
                size="icon"
                onClick={() => {
                  const next = formatDateKey(addDays(parseDateString(weekRef), 7));
                  if (next <= today) setWeekRef(next);
                }}
                aria-label="Next week"
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Card>
              <CardHeader className="pb-2">
                <CardDescription>Completed Habits</CardDescription>
                <CardTitle className="text-2xl tabular-nums">
                  {weeklySummary.overall.completed} /{" "}
                  {weeklySummary.overall.totalScheduled}
                </CardTitle>
              </CardHeader>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardDescription>Completion Rate</CardDescription>
                <CardTitle className="text-2xl tabular-nums">
                  {formatPercent(weeklySummary.overall.completionRate)}
                </CardTitle>
              </CardHeader>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardDescription>Strongest Habit</CardDescription>
                <CardTitle className="text-base truncate">
                  {weeklySummary.strongest
                    ? `${weeklySummary.strongest.habit.name} (${formatPercent(
                        weeklySummary.strongest.completionRate
                      )})`
                    : "—"}
                </CardTitle>
              </CardHeader>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardDescription>Weakest Habit</CardDescription>
                <CardTitle className="text-base truncate">
                  {weeklySummary.weakest
                    ? `${weeklySummary.weakest.habit.name} (${formatPercent(
                        weeklySummary.weakest.completionRate
                      )})`
                    : "—"}
                </CardTitle>
              </CardHeader>
            </Card>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Card>
              <CardHeader>
                <CardTitle>Missed Targets</CardTitle>
                <CardDescription>Habits with unlogged past scheduled days</CardDescription>
              </CardHeader>
              <CardContent>
                {weeklySummary.missedTargets.length === 0 ? (
                  <p className="text-xs text-muted-foreground">
                    No missed targets in this week.
                  </p>
                ) : (
                  <ul className="space-y-2 text-sm">
                    {weeklySummary.missedTargets.map((m) => (
                      <li
                        key={m.habit.id}
                        className="flex items-center justify-between border-b border-border pb-2 last:border-0"
                      >
                        <span>{m.habit.name}</span>
                        <Badge variant="destructive">{m.missed} missed</Badge>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Suggested Improvements</CardTitle>
                <CardDescription>Actionable adjustments for next week</CardDescription>
              </CardHeader>
              <CardContent>
                {weeklySummary.suggestions.length === 0 ? (
                  <p className="text-xs text-muted-foreground">
                    Log habits during this week to generate suggestions.
                  </p>
                ) : (
                  <ul className="space-y-2 text-sm text-muted-foreground list-disc pl-4">
                    {weeklySummary.suggestions.map((s, idx) => (
                      <li key={idx}>{s}</li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Tasks &amp; Deadlines (Weekly)</CardTitle>
              <CardDescription>
                Tracked separately from recurring habits
              </CardDescription>
            </CardHeader>
            <CardContent className="grid grid-cols-3 gap-4 text-center tabular-nums">
              <div>
                <p className="text-xl font-semibold text-[#4A75F5]">
                  {weeklyTasks.totalCompleted}
                </p>
                <p className="text-xs text-muted-foreground">Completed</p>
              </div>
              <div>
                <p className="text-xl font-semibold">{weeklyTasks.pendingCount}</p>
                <p className="text-xs text-muted-foreground">Pending</p>
              </div>
              <div>
                <p className="text-xl font-semibold text-rose-600 dark:text-rose-400">
                  {weeklyTasks.overdueCount}
                </p>
                <p className="text-xs text-muted-foreground">Overdue</p>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="monthly" className="space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium">
              {format(parseDateString(monthBounds.start), "MMMM yyyy")}
            </p>
            <div className="flex items-center gap-1">
              <Button
                variant="outline"
                size="icon"
                onClick={() =>
                  setMonthRef(
                    formatDateKey(subMonths(parseDateString(monthRef), 1))
                  )
                }
                aria-label="Previous month"
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <Button
                variant="outline"
                size="icon"
                onClick={() => {
                  const next = formatDateKey(
                    addMonths(parseDateString(monthRef), 1)
                  );
                  if (next.slice(0, 7) <= today.slice(0, 7)) setMonthRef(next);
                }}
                aria-label="Next month"
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Card>
              <CardHeader className="pb-2">
                <CardDescription>Monthly Completion</CardDescription>
                <CardTitle className="text-2xl tabular-nums">
                  {formatPercent(monthlySummary.overall.completionRate)}
                </CardTitle>
              </CardHeader>
              <CardContent>
                {monthlySummary.delta !== null ? (
                  <p className="text-xs flex items-center gap-1 text-muted-foreground tabular-nums">
                    {monthlySummary.delta >= 0 ? (
                      <ArrowUpRight className="h-3.5 w-3.5 text-[#4A75F5]" />
                    ) : (
                      <ArrowDownRight className="h-3.5 w-3.5 text-rose-500" />
                    )}
                    {monthlySummary.delta >= 0 ? "+" : ""}
                    {monthlySummary.delta}% vs previous month
                  </p>
                ) : (
                  <p className="text-xs text-muted-foreground">
                    No previous month baseline
                  </p>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardDescription>Most Improved Habit</CardDescription>
                <CardTitle className="text-base truncate">
                  {monthlySummary.mostImproved
                    ? monthlySummary.mostImproved.name
                    : "—"}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-xs text-muted-foreground tabular-nums">
                  {monthlySummary.mostImproved
                    ? `${monthlySummary.mostImproved.improvement >= 0 ? "+" : ""}${
                        monthlySummary.mostImproved.improvement
                      }% vs last month`
                    : "Needs 2 months of data"}
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardDescription>Habits Requiring Attention</CardDescription>
                <CardTitle className="text-2xl tabular-nums">
                  {monthlySummary.attention.length}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-xs text-muted-foreground">
                  Below 70% completion threshold
                </p>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Target Progress</CardTitle>
              <CardDescription>
                Per-habit completion and numerical target progress for this month
              </CardDescription>
            </CardHeader>
            <CardContent>
              {monthlySummary.currentPerfs.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  No scheduled habits in this month.
                </p>
              ) : (
                <div className="space-y-3">
                  {monthlySummary.currentPerfs.map((p) => (
                    <div
                      key={p.habit.id}
                      className="flex items-center justify-between border-b border-border pb-2.5 last:border-0 text-sm"
                    >
                      <div>
                        <p className="font-medium">{p.habit.name}</p>
                        <p className="text-xs text-muted-foreground tabular-nums">
                          {p.completed} / {p.totalScheduled} occurrences
                        </p>
                      </div>
                      <Badge
                        variant={
                          p.completionRate >= 80
                            ? "success"
                            : p.completionRate >= 50
                            ? "warning"
                            : "destructive"
                        }
                      >
                        {formatPercent(p.completionRate)}
                      </Badge>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Tasks &amp; Deadlines (Monthly)</CardTitle>
              <CardDescription>
                {monthlyTasks.onTimeCompleted} on time · {monthlyTasks.lateCompleted} late (separate from habit consistency)
              </CardDescription>
            </CardHeader>
            <CardContent className="grid grid-cols-3 gap-4 text-center tabular-nums">
              <div>
                <p className="text-xl font-semibold text-[#4A75F5]">
                  {monthlyTasks.totalCompleted}
                </p>
                <p className="text-xs text-muted-foreground">Completed</p>
              </div>
              <div>
                <p className="text-xl font-semibold">{monthlyTasks.pendingCount}</p>
                <p className="text-xs text-muted-foreground">Pending</p>
              </div>
              <div>
                <p className="text-xl font-semibold text-rose-600 dark:text-rose-400">
                  {monthlyTasks.overdueCount}
                </p>
                <p className="text-xs text-muted-foreground">Overdue</p>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
