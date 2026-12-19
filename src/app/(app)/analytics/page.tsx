import { getWorkspaceContext } from "@/lib/data/workspace";
import { getTasksContext } from "@/lib/data/tasks";
import { AnalyticsViewTabs } from "@/components/analytics/analytics-view-tabs";

export const instant = false;

export default async function AnalyticsPage() {
  const ctx = await getWorkspaceContext();
  const tasksCtx = await getTasksContext({
    timezone: ctx.timezone,
    weekStartsOn: ctx.settings?.week_starts_on ?? 1,
  });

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
