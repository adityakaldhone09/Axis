import type { Metadata } from "next";
import { getWorkspaceContext } from "@/lib/data/workspace";
import { getTasksContext } from "@/lib/data/tasks";
import { DashboardOverview } from "@/components/dashboard/dashboard-overview";

export const metadata: Metadata = {
  title: "Dashboard",
  description: "Overview of daily habits, active streaks, and upcoming task deadlines.",
};

export const instant = false;

export default async function DashboardPage() {
  const [ctx, tasksCtx] = await Promise.all([
    getWorkspaceContext({ sharedCache: true }),
    getTasksContext({ includeDetails: false }),
  ]);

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
