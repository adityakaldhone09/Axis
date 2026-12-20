import type { Metadata } from "next";
import { getWorkspaceContext } from "@/lib/data/workspace";
import { getTasksContext } from "@/lib/data/tasks";
import { AnalyticsViewTabs } from "@/components/analytics/analytics-view-tabs";

export const metadata: Metadata = {
  title: "Analytics",
  description: "Daily, weekly, monthly, yearly, and custom analytics for habits and tasks.",
};

export const instant = false;

export default async function AnalyticsPage() {
  const [ctx, tasksCtx] = await Promise.all([
    getWorkspaceContext(),
    getTasksContext({ includeDetails: false }),
  ]);

  return (
    <AnalyticsViewTabs
      habits={ctx.habits}
      logs={ctx.logs}
      tasks={tasksCtx.tasks}
      today={ctx.today}
      timezone={ctx.timezone}
      defaultPeriod={ctx.settings?.default_analytics_period ?? "monthly"}
      weekStartsOn={ctx.settings?.week_starts_on ?? 1}
    />
  );
}
