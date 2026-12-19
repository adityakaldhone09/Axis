"use client";

import * as React from "react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts";
import type { TaskWithDetails } from "@/types/database";
import { computeTaskAnalytics } from "@/lib/tasks/deadlines";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatPercent } from "@/lib/utils";

export function TaskAnalyticsSection({
  tasks,
  startDate,
  endDate,
  timezone = "UTC",
}: {
  tasks: TaskWithDetails[];
  startDate: string;
  endDate: string;
  timezone?: string;
}) {
  const summary = React.useMemo(
    () => computeTaskAnalytics(tasks, startDate, endDate, timezone),
    [tasks, startDate, endDate, timezone]
  );

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Created</CardDescription>
            <CardTitle className="text-2xl tabular-nums">
              {summary.totalCreated}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground">In selected period</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Completed</CardDescription>
            <CardTitle className="text-2xl tabular-nums text-[#4A75F5]">
              {summary.totalCompleted}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground">
              {formatPercent(summary.completionRate)} cohort rate
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>On-Time Rate</CardDescription>
            <CardTitle className="text-2xl tabular-nums">
              {formatPercent(summary.onTimeRate)}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground tabular-nums">
              {summary.onTimeCompleted} on time · {summary.lateCompleted} late
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Overdue Now</CardDescription>
            <CardTitle className="text-2xl tabular-nums text-rose-600 dark:text-rose-400">
              {summary.overdueCount}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground">
              {summary.inProgressCount} in progress
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Avg Completion</CardDescription>
            <CardTitle className="text-2xl tabular-nums">
              {summary.avgCompletionHours !== null
                ? `${summary.avgCompletionHours}h`
                : "—"}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground tabular-nums">
              {summary.avgDelayHours !== null
                ? `Avg delay: ${summary.avgDelayHours}h`
                : "No late tasks"}
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Created vs Completed ({endDate.slice(0, 4)})</CardTitle>
            <CardDescription>
              Uses historical completion timestamps, separate from creation date.
            </CardDescription>
          </CardHeader>
          <CardContent className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={summary.monthlySeries}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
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
                <Bar dataKey="created" name="Created" fill="#64748b" radius={[3, 3, 0, 0]} />
                <Bar dataKey="completed" name="Completed" fill="#4A75F5" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Priority Completion</CardTitle>
            <CardDescription>Completion rate by task priority level</CardDescription>
          </CardHeader>
          <CardContent className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={summary.byPriority}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis
                  dataKey="priority"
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
                <Bar dataKey="rate" name="Completion %" fill="#4f46e5" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Category Performance</CardTitle>
          <CardDescription>Task completion breakdown by category</CardDescription>
        </CardHeader>
        <CardContent>
          {summary.byCategory.length === 0 ? (
            <p className="text-xs text-muted-foreground py-4 text-center">
              No tasks recorded yet.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border text-left text-xs text-muted-foreground">
                    <th className="pb-2 font-medium">Category</th>
                    <th className="pb-2 font-medium">Total</th>
                    <th className="pb-2 font-medium">Completed</th>
                    <th className="pb-2 font-medium">Rate</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border tabular-nums">
                  {summary.byCategory.map((c) => (
                    <tr key={c.category}>
                      <td className="py-2.5 font-medium">{c.category}</td>
                      <td className="py-2.5">{c.total}</td>
                      <td className="py-2.5">{c.completed}</td>
                      <td className="py-2.5">{formatPercent(c.rate)}</td>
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
