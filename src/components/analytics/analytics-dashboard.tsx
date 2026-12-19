"use client";

import * as React from "react";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts";
import { ArrowDownRight, ArrowUpRight, Flame, Trophy, AlertCircle } from "lucide-react";
import type { AnalyticsPeriod, Habit, HabitLog } from "@/types/database";
import {
  computeCategoryPerformance,
  computeDailyTimeSeries,
  computeHabitWisePerformance,
  computeMonthlyTimeSeries,
  computeOverallPerformance,
  computePerformanceInsights,
  evaluateOccurrences,
} from "@/lib/analytics/engine";
import { getPeriodBounds } from "@/lib/date/timezone";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { formatPercent } from "@/lib/utils";

type FilterPeriod = AnalyticsPeriod | "custom";

export function AnalyticsDashboard({
  habits,
  logs,
  today,
  defaultPeriod = "monthly",
  weekStartsOn = 1,
}: {
  habits: Habit[];
  logs: HabitLog[];
  today: string;
  defaultPeriod?: AnalyticsPeriod;
  weekStartsOn?: 0 | 1;
}) {
  const [period, setPeriod] = React.useState<FilterPeriod>(defaultPeriod);
  const initialBounds = getPeriodBounds(defaultPeriod, today, weekStartsOn);
  const [customStart, setCustomStart] = React.useState(initialBounds.start);
  const [customEnd, setCustomEnd] = React.useState(today);

  const bounds = React.useMemo(() => {
    if (period === "custom") {
      return {
        start: customStart,
        end: customEnd >= customStart ? customEnd : customStart,
        prevStart: customStart,
        prevEnd: customStart,
      };
    }
    return getPeriodBounds(period, today, weekStartsOn);
  }, [period, customStart, customEnd, today, weekStartsOn]);

  const occurrences = React.useMemo(
    () => evaluateOccurrences(habits, logs, bounds.start, bounds.end, today),
    [habits, logs, bounds.start, bounds.end, today]
  );

  const overall = React.useMemo(
    () => computeOverallPerformance(occurrences),
    [occurrences]
  );

  const habitPerfs = React.useMemo(
    () =>
      computeHabitWisePerformance(habits, logs, bounds.start, bounds.end, today),
    [habits, logs, bounds.start, bounds.end, today]
  );

  const dailySeries = React.useMemo(
    () => computeDailyTimeSeries(habits, logs, bounds.start, bounds.end, today),
    [habits, logs, bounds.start, bounds.end, today]
  );

  const yearMonthlySeries = React.useMemo(() => {
    const year = today.slice(0, 4);
    return computeMonthlyTimeSeries(
      habits,
      logs,
      `${year}-01-01`,
      today,
      today
    );
  }, [habits, logs, today]);

  const categoryPerf = React.useMemo(
    () => computeCategoryPerformance(habitPerfs),
    [habitPerfs]
  );

  const insights = React.useMemo(
    () =>
      computePerformanceInsights(
        habits,
        logs,
        bounds.start,
        bounds.end,
        bounds.prevStart,
        bounds.prevEnd,
        today
      ),
    [habits, logs, bounds, today]
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Analytics</h1>
          <p className="text-sm text-muted-foreground">
            Measurable consistency computed from scheduled occurrences and actual
            logs ({bounds.start} to {bounds.end > today ? today : bounds.end}).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Tabs
            value={period}
            onValueChange={(v) => setPeriod(v as FilterPeriod)}
            className="space-y-0 max-w-full overflow-x-auto"
          >
            <TabsList className="w-max">
              <TabsTrigger value="daily">Daily</TabsTrigger>
              <TabsTrigger value="weekly">Weekly</TabsTrigger>
              <TabsTrigger value="monthly">Monthly</TabsTrigger>
              <TabsTrigger value="yearly">Yearly</TabsTrigger>
              <TabsTrigger value="custom">Custom</TabsTrigger>
            </TabsList>
          </Tabs>

          {period === "custom" && (
            <div className="flex items-center gap-2">
              <Input
                type="date"
                value={customStart}
                max={today}
                onChange={(e) => setCustomStart(e.target.value)}
                className="h-8 w-36 text-xs"
                aria-label="Custom start date"
              />
              <span className="text-xs text-muted-foreground">to</span>
              <Input
                type="date"
                value={customEnd}
                max={today}
                onChange={(e) => setCustomEnd(e.target.value)}
                className="h-8 w-36 text-xs"
                aria-label="Custom end date"
              />
            </div>
          )}
        </div>
      </div>

      {/* Overall Performance KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Completion Rate</CardDescription>
            <CardTitle className="text-2xl tabular-nums">
              {formatPercent(overall.completionRate)}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {insights.periodDelta !== null ? (
              <p className="text-xs flex items-center gap-1 text-muted-foreground tabular-nums">
                {insights.periodDelta >= 0 ? (
                  <ArrowUpRight className="h-3.5 w-3.5 text-[#4A75F5]" />
                ) : (
                  <ArrowDownRight className="h-3.5 w-3.5 text-rose-500" />
                )}
                <span>
                  {insights.periodDelta >= 0 ? "+" : ""}
                  {insights.periodDelta}% vs previous
                </span>
              </p>
            ) : (
              <p className="text-xs text-muted-foreground">Selected period</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Scheduled</CardDescription>
            <CardTitle className="text-2xl tabular-nums">
              {overall.totalScheduled}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground">Total occurrences</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Completed</CardDescription>
            <CardTitle className="text-2xl tabular-nums text-[#4A75F5]">
              {overall.completed}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground">Full target met</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Partial / Skipped</CardDescription>
            <CardTitle className="text-2xl tabular-nums">
              {overall.partial} / {overall.skipped}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground">Distinct from missed</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Missed</CardDescription>
            <CardTitle className="text-2xl tabular-nums text-rose-600 dark:text-rose-400">
              {overall.missed}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground">Unlogged past due</p>
          </CardContent>
        </Card>
      </div>

      {/* Performance Insights Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4 flex items-start gap-3">
            <Trophy className="h-4 w-4 text-[#4A75F5] mt-0.5 shrink-0" />
            <div className="min-w-0">
              <p className="text-xs text-muted-foreground">Best Habit</p>
              <p className="text-sm font-semibold truncate">
                {insights.bestHabit ? insights.bestHabit.habit.name : "—"}
              </p>
              <p className="text-xs text-muted-foreground tabular-nums">
                {insights.bestHabit
                  ? formatPercent(insights.bestHabit.completionRate)
                  : "No data"}
              </p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4 flex items-start gap-3">
            <AlertCircle className="h-4 w-4 text-amber-500 mt-0.5 shrink-0" />
            <div className="min-w-0">
              <p className="text-xs text-muted-foreground">Needs Attention</p>
              <p className="text-sm font-semibold truncate">
                {insights.weakestHabit ? insights.weakestHabit.habit.name : "—"}
              </p>
              <p className="text-xs text-muted-foreground tabular-nums">
                {insights.weakestHabit
                  ? formatPercent(insights.weakestHabit.completionRate)
                  : "No data"}
              </p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4 flex items-start gap-3">
            <Flame className="h-4 w-4 text-[#4A75F5] mt-0.5 shrink-0" />
            <div className="min-w-0">
              <p className="text-xs text-muted-foreground">Longest Streak</p>
              <p className="text-sm font-semibold truncate">
                {insights.longestConsistencyRun
                  ? `${insights.longestConsistencyRun.days} days`
                  : "0 days"}
              </p>
              <p className="text-xs text-muted-foreground truncate">
                {insights.longestConsistencyRun?.habitName ?? "No streaks yet"}
              </p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Most / Least Consistent Month</p>
            <p className="text-sm font-semibold mt-0.5 truncate">
              {insights.mostConsistentMonth
                ? `${insights.mostConsistentMonth.label} (${formatPercent(
                    insights.mostConsistentMonth.completionRate
                  )})`
                : "—"}
            </p>
            <p className="text-xs text-muted-foreground truncate">
              {insights.leastConsistentMonth
                ? `Low: ${insights.leastConsistentMonth.label} (${formatPercent(
                    insights.leastConsistentMonth.completionRate
                  )})`
                : "No monthly data"}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Consistency Trend</CardTitle>
            <CardDescription>Daily completion rate (%) over period</CardDescription>
          </CardHeader>
          <CardContent className="h-72">
            {dailySeries.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-muted-foreground">
                No scheduled occurrences in this period.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={dailySeries}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                    minTickGap={24}
                  />
                  <YAxis
                    domain={[0, 100]}
                    tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                    unit="%"
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "var(--card)",
                      borderColor: "var(--border)",
                      borderRadius: "6px",
                      fontSize: "12px",
                    }}
                  />
                  <Line
                    type="monotone"
                    dataKey="completionRate"
                    name="Completion %"
                    stroke="#4A75F5"
                    strokeWidth={2}
                    dot={dailySeries.length <= 31}
                  />
                </LineChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Monthly Comparison ({today.slice(0, 4)})</CardTitle>
            <CardDescription>Month-to-month completion rate (%)</CardDescription>
          </CardHeader>
          <CardContent className="h-72">
            {yearMonthlySeries.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-muted-foreground">
                No monthly data recorded yet.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={yearMonthlySeries}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                  />
                  <YAxis
                    domain={[0, 100]}
                    tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                    unit="%"
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "var(--card)",
                      borderColor: "var(--border)",
                      borderRadius: "6px",
                      fontSize: "12px",
                    }}
                  />
                  <Bar
                    dataKey="completionRate"
                    name="Completion %"
                    fill="#4A75F5"
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Execution Breakdown</CardTitle>
            <CardDescription>Completed vs Partial vs Skipped vs Missed</CardDescription>
          </CardHeader>
          <CardContent className="h-72">
            {dailySeries.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-muted-foreground">
                No execution logs in this period.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={dailySeries.slice(-31)}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                    minTickGap={20}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "var(--card)",
                      borderColor: "var(--border)",
                      borderRadius: "6px",
                      fontSize: "12px",
                    }}
                  />
                  <Bar dataKey="completed" stackId="a" fill="#4A75F5" name="Completed" />
                  <Bar dataKey="partial" stackId="a" fill="#d97706" name="Partial" />
                  <Bar dataKey="skipped" stackId="a" fill="#64748b" name="Skipped" />
                  <Bar dataKey="missed" stackId="a" fill="#e11d48" name="Missed" />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Category Performance</CardTitle>
            <CardDescription>Completion rate by habit category</CardDescription>
          </CardHeader>
          <CardContent className="h-72">
            {categoryPerf.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-muted-foreground">
                Create habits to view category breakdowns.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={categoryPerf} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                  <XAxis
                    type="number"
                    domain={[0, 100]}
                    tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                    unit="%"
                  />
                  <YAxis
                    type="category"
                    dataKey="category"
                    width={110}
                    tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "var(--card)",
                      borderColor: "var(--border)",
                      borderRadius: "6px",
                      fontSize: "12px",
                    }}
                  />
                  <Bar
                    dataKey="completionRate"
                    name="Completion %"
                    fill="#4f46e5"
                    radius={[0, 4, 4, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Habit-wise Performance Table */}
      <Card>
        <CardHeader>
          <CardTitle>Habit-wise Performance</CardTitle>
          <CardDescription>
            Detailed consistency, streaks, and target-vs-actual metrics per habit.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {habitPerfs.length === 0 ? (
            <p className="text-xs text-muted-foreground py-6 text-center">
              No habits found.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border text-left text-xs text-muted-foreground">
                    <th className="pb-2.5 font-medium">Habit</th>
                    <th className="pb-2.5 font-medium">Completion</th>
                    <th className="pb-2.5 font-medium">Current Streak</th>
                    <th className="pb-2.5 font-medium">Longest Streak</th>
                    <th className="pb-2.5 font-medium">Successful Days</th>
                    <th className="pb-2.5 font-medium">Avg vs Target</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border tabular-nums">
                  {habitPerfs.map((hp) => (
                    <tr key={hp.habit.id}>
                      <td className="py-3 pr-4">
                        <div className="font-medium">{hp.habit.name}</div>
                        <div className="text-xs text-muted-foreground">
                          {hp.habit.category}
                        </div>
                      </td>
                      <td className="py-3 pr-4">
                        <Badge
                          variant={
                            hp.completionRate >= 80
                              ? "success"
                              : hp.completionRate >= 50
                              ? "warning"
                              : "muted"
                          }
                        >
                          {formatPercent(hp.completionRate)}
                        </Badge>
                      </td>
                      <td className="py-3 pr-4">{hp.currentStreak}d</td>
                      <td className="py-3 pr-4">{hp.longestStreak}d</td>
                      <td className="py-3 pr-4">
                        {hp.totalSuccessfulDays} / {hp.totalScheduled}
                      </td>
                      <td className="py-3 text-xs text-muted-foreground">
                        {hp.habit.measurement_type === "boolean"
                          ? "Boolean"
                          : `${
                              hp.averageActualValue !== null
                                ? hp.averageActualValue.toFixed(1)
                                : "0"
                            } / ${hp.averageTargetValue} ${hp.habit.unit}`}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
