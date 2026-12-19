import { getWorkspaceContext } from "@/lib/data/workspace";
import { DailyTracker } from "@/components/tracking/daily-tracker";

export const instant = false;

export default async function TodayPage() {
  const ctx = await getWorkspaceContext();

  return (
    <DailyTracker
      habits={ctx.habits}
      logs={ctx.logs}
      trackingDate={ctx.today}
      title="Today"
    />
  );
}
