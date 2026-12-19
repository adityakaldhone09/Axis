import { getWorkspaceContext } from "@/lib/data/workspace";
import { getTasksContext } from "@/lib/data/tasks";
import { DashboardOverview } from "@/components/dashboard/dashboard-overview";

export const instant = false;

export default async function DashboardPage() {
  const ctx = await getWorkspaceContext();
  const tasksCtx = await getTasksContext({
    timezone: ctx.timezone,
    weekStartsOn: ctx.settings?.week_starts_on ?? 1,
  });

  return (
    <DashboardOverview
      habits={ctx.habits}
      logs={ctx.logs}
      tasks={tasksCtx.tasks}
      today={ctx.today}
      timezone={ctx.timezone}
      displayName={ctx.profile?.display_name}
      weekStartsOn={ctx.settings?.week_starts_on ?? 1}
    />
  );
}
