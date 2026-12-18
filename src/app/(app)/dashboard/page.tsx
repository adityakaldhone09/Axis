import { getWorkspaceContext } from "@/lib/data/workspace";
import { DashboardOverview } from "@/components/dashboard/dashboard-overview";

export default async function DashboardPage() {
  const ctx = await getWorkspaceContext();

  return (
    <DashboardOverview
      habits={ctx.habits}
      logs={ctx.logs}
      today={ctx.today}
      displayName={ctx.profile?.display_name}
      weekStartsOn={ctx.settings?.week_starts_on ?? 1}
    />
  );
}
