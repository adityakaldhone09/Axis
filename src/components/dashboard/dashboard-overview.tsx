"use client";

import * as React from "react";
import Link from "next/link";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import { ArrowRight, Flame, Plus, CheckCircle2 } from "lucide-react";
import type { Habit, HabitLog, TaskWithDetails } from "@/types/database";
import {
  formatTaskDeadline,
  getTaskDisplayStatus,
  isTaskDueToday,
  isTaskOverdue,
  isTaskUpcoming,
} from "@/lib/tasks/deadlines";
import { TASK_PRIORITY_META, TASK_STATUS_META } from "@/lib/tasks/constants";
import { Badge } from "@/components/ui/badge";
import { NumberTicker } from "@/components/fancy/number-ticker";
import {
  computeDailyTimeSeries,
  computeHabitWisePerformance,
  computeOverallPerformance,
  evaluateOccurrences,
} from "@/lib/analytics/engine";
import { addDaysToDateString, getPeriodBounds } from "@/lib/date/timezone";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { HabitIcon } from "@/components/habits/habit-icon";
import { formatPercent } from "@/lib/utils";

export function DashboardOverview({
  habits,
  logs,
  tasks = [],
  today,
  timezone = "UTC",
  displayName,
  weekStartsOn = 1,
}: {
  habits: Habit[];
  logs: HabitLog[];
  tasks?: TaskWithDetails[];
  today: string;
  timezone?: string;
  displayName?: string | null;
  weekStartsOn?: 0 | 1;
}) {
  const activeHabits = habits.filter((h) => h.status === "active");

  const todayPerf = React.useMemo(() => {
    const occs = evaluateOccurrences(habits, logs, today, today, today);
    return computeOverallPerformance(occs);
  }, [habits, logs, today]);

  const weekBounds = getPeriodBounds("weekly", today, weekStartsOn);
  const weekPerf = React.useMemo(() => {
    const occs = evaluateOccurrences(
      habits,
      logs,
      weekBounds.start,
      weekBounds.end,
      today
    );
    return computeOverallPerformance(occs);
  }, [habits, logs, weekBounds.start, weekBounds.end, today]);

  const monthBounds = getPeriodBounds("monthly", today, weekStartsOn);
  const monthPerf = React.useMemo(() => {
    const occs = evaluateOccurrences(
      habits,
      logs,
      monthBounds.start,
      monthBounds.end,
      today
    );
    return computeOverallPerformance(occs);
  }, [habits, logs, monthBounds.start, monthBounds.end, today]);

  const habitPerfs = React.useMemo(() => {
    return computeHabitWisePerformance(
      activeHabits,
      logs,
      monthBounds.start,
      monthBounds.end,
      today
    ).sort((a, b) => b.currentStreak - a.currentStreak);
  }, [activeHabits, logs, monthBounds.start, monthBounds.end, today]);

  const last14Days = React.useMemo(() => {
    const start = addDaysToDateString(today, -13);
    return computeDailyTimeSeries(habits, logs, start, today, today);
  }, [habits, logs, today]);

  const taskSummary = React.useMemo(() => {
    const active = tasks.filter((t) => !t.archived_at);
    const overdue = active.filter((t) => isTaskOverdue(t));
    const dueToday = active.filter(
      (t) => !isTaskOverdue(t) && t.status !== "completed" && isTaskDueToday(t, today, timezone)
    );
    const upcoming = active
      .filter((t) => isTaskUpcoming(t, today, timezone))
      .slice(0, 4);
    const completed = active.filter((t) => t.status === "completed").length;
    return { total: active.length, overdue, dueToday, upcoming, completed };
  }, [tasks, today, timezone]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            {displayName ? `Welcome back, ${displayName}` : "Dashboard"}
          </h1>
          <p className="text-sm text-muted-foreground">
            Daily habit consistency and upcoming task deadlines at a glance.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/today">
            <Button variant="outline" size="sm">
              <CheckCircle2 className="h-4 w-4 mr-1.5" />
              Track today
            </Button>
          </Link>
          <Link href="/habits">
            <Button size="sm">
              <Plus className="h-4 w-4 mr-1.5" />
              Manage habits
            </Button>
          </Link>
        </div>
      </div>

      {/* Top KPI Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Today</CardDescription>
            <CardTitle className="text-2xl tabular-nums">
              {todayPerf.completed} / {todayPerf.totalScheduled}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <Progress value={todayPerf.completionRate} />
            <p className="text-xs text-muted-foreground tabular-nums">
              {formatPercent(todayPerf.completionRate)} scheduled completed
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>This Week</CardDescription>
            <CardTitle className="text-2xl tabular-nums">
              <NumberTicker value={Number(weekPerf.completionRate.toFixed(1))} decimals={weekPerf.completionRate % 1 === 0 ? 0 : 1} suffix="%" />
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground tabular-nums">
              {weekPerf.completed} of {weekPerf.totalScheduled} occurrences
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>This Month</CardDescription>
            <CardTitle className="text-2xl tabular-nums">
              <NumberTicker value={Number(monthPerf.completionRate.toFixed(1))} decimals={monthPerf.completionRate % 1 === 0 ? 0 : 1} suffix="%" />
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground tabular-nums">
              {monthPerf.completed} of {monthPerf.totalScheduled} occurrences
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Active Habits</CardDescription>
            <CardTitle className="text-2xl tabular-nums">
              <NumberTicker value={activeHabits.length} />
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground">
              {habits.length} total configured
            </p>
          </CardContent>
        </Card>
      </div>

      {/* 14-day Trend + Active Streaks */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Card className="lg:col-span-7">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>14-Day Consistency</CardTitle>
              <CardDescription>Daily completion percentage</CardDescription>
            </div>
            <Link
              href="/analytics"
              className="text-xs font-medium text-muted-foreground hover:text-foreground inline-flex items-center gap-1"
            >
              Full analytics
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </CardHeader>
          <CardContent className="h-64">
            {last14Days.every((d) => d.scheduled === 0) ? (
              <div className="h-full flex items-center justify-center text-xs text-muted-foreground">
                No scheduled habit logs yet. Create a habit and log today&apos;s
                progress.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={last14Days}>
                  <defs>
                    <linearGradient id="axisTeal" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#4A75F5" stopOpacity={0.25} />
                      <stop offset="95%" stopColor="#4A75F5" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                    minTickGap={16}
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
                  <Area
                    type="monotone"
                    dataKey="completionRate"
                    name="Completion %"
                    stroke="#4A75F5"
                    strokeWidth={2}
                    fill="url(#axisTeal)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Active Streaks</CardTitle>
              <CardDescription>Schedule-aware consecutive days</CardDescription>
            </div>
            <Link
              href="/today"
              className="text-xs font-medium text-muted-foreground hover:text-foreground inline-flex items-center gap-1"
            >
              Today
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </CardHeader>
          <CardContent>
            {habitPerfs.length === 0 ? (
              <div className="py-10 text-center space-y-2">
                <p className="text-xs text-muted-foreground">
                  No active habits yet.
                </p>
                <Link href="/habits">
                  <Button variant="outline" size="sm">
                    Create your first habit
                  </Button>
                </Link>
              </div>
            ) : (
              <div className="space-y-3">
                {habitPerfs.slice(0, 6).map((hp) => (
                  <div
                    key={hp.habit.id}
                    className="flex items-center justify-between gap-3 py-1.5 border-b border-border last:border-0"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className="h-7 w-7 rounded-md flex items-center justify-center shrink-0"
                        style={{ backgroundColor: `${hp.habit.color}15` }}
                      >
                        <HabitIcon
                          name={hp.habit.icon}
                          className="h-3.5 w-3.5"
                          color={hp.habit.color}
                        />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-medium truncate">
                          {hp.habit.name}
                        </p>
                        <p className="text-[11px] text-muted-foreground tabular-nums">
                          {formatPercent(hp.completionRate)} this month
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 text-xs font-semibold tabular-nums shrink-0">
                      <Flame className="h-3.5 w-3.5 text-[#4A75F5]" />
                      <span>{hp.currentStreak}d</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Tasks & Deadlines Summary (kept separate from habit consistency) */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle>Tasks &amp; Deadlines</CardTitle>
            <CardDescription>
              {taskSummary.completed} completed · {taskSummary.dueToday.length} due today ·{" "}
              {taskSummary.overdue.length} overdue (tracked separately from habits)
            </CardDescription>
          </div>
          <Link
            href="/tasks"
            className="text-xs font-medium text-muted-foreground hover:text-foreground inline-flex items-center gap-1"
          >
            View tasks
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </CardHeader>
        <CardContent>
          {taskSummary.overdue.length === 0 &&
          taskSummary.dueToday.length === 0 &&
          taskSummary.upcoming.length === 0 ? (
            <p className="text-xs text-muted-foreground py-4 text-center">
              No pending task deadlines. Add tasks in{" "}
              <Link href="/tasks" className="underline underline-offset-4">
                Tasks &amp; Deadlines
              </Link>
              .
            </p>
          ) : (
            <div className="divide-y divide-border">
              {[...taskSummary.overdue, ...taskSummary.dueToday, ...taskSummary.upcoming]
                .slice(0, 6)
                .map((task) => {
                  const ds = getTaskDisplayStatus(task);
                  const sm = TASK_STATUS_META[ds];
                  const pm = TASK_PRIORITY_META[task.priority];
                  return (
                    <div
                      key={task.id}
                      className="flex items-center justify-between gap-3 py-2.5 text-sm"
                    >
                      <div className="min-w-0">
                        <p className="font-medium truncate">{task.title}</p>
                        <p className="text-xs text-muted-foreground tabular-nums">
                          {formatTaskDeadline(task.deadline_at, timezone)}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <Badge variant={pm.badgeVariant}>{pm.label}</Badge>
                        <Badge variant={sm.badgeVariant}>{sm.label}</Badge>
                      </div>
                    </div>
                  );
                })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
