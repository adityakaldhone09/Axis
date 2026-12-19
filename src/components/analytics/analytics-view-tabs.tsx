"use client";

import * as React from "react";
import type { AnalyticsPeriod, Habit, HabitLog, TaskWithDetails } from "@/types/database";
import { getPeriodBounds } from "@/lib/date/timezone";
import { AnalyticsDashboard } from "@/components/analytics/analytics-dashboard";
import { TaskAnalyticsSection } from "@/components/analytics/task-analytics-section";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export function AnalyticsViewTabs({
  habits,
  logs,
  tasks,
  today,
  timezone,
  defaultPeriod = "monthly",
  weekStartsOn = 1,
}: {
  habits: Habit[];
  logs: HabitLog[];
  tasks: TaskWithDetails[];
  today: string;
  timezone: string;
  defaultPeriod?: AnalyticsPeriod;
  weekStartsOn?: 0 | 1;
}) {
  const [section, setSection] = React.useState("habits");
  const bounds = getPeriodBounds(defaultPeriod, today, weekStartsOn);

  return (
    <Tabs value={section} onValueChange={setSection} className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <TabsList>
          <TabsTrigger value="habits">Habits Analytics</TabsTrigger>
          <TabsTrigger value="tasks">Tasks &amp; Deadlines Analytics</TabsTrigger>
        </TabsList>
        <p className="text-xs text-muted-foreground">
          Habit consistency and task completion are measured separately.
        </p>
      </div>

      <TabsContent value="habits">
        <AnalyticsDashboard
          habits={habits}
          logs={logs}
          today={today}
          defaultPeriod={defaultPeriod}
          weekStartsOn={weekStartsOn}
        />
      </TabsContent>

      <TabsContent value="tasks">
        <div className="space-y-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">
              Tasks &amp; Deadlines Analytics
            </h1>
            <p className="text-sm text-muted-foreground">
              Performance metrics computed from stored task creation, deadline,
              and completion timestamps.
            </p>
          </div>
          <TaskAnalyticsSection
            tasks={tasks}
            startDate={bounds.start}
            endDate={bounds.end > today ? today : bounds.end}
            timezone={timezone}
          />
        </div>
      </TabsContent>
    </Tabs>
  );
}
