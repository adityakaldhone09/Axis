import { getWorkspaceContext } from "@/lib/data/workspace";
import { AnalyticsDashboard } from "@/components/analytics/analytics-dashboard";

export default async function AnalyticsPage() {
  const ctx = await getWorkspaceContext();

  return (
    <AnalyticsDashboard
      habits={ctx.habits}
      logs={ctx.logs}
      today={ctx.today}
      defaultPeriod={ctx.settings?.default_analytics_period ?? "monthly"}
      weekStartsOn={ctx.settings?.week_starts_on ?? 1}
    />
  );
}
