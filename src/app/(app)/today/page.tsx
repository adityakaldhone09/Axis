import type { Metadata } from "next";
import { getWorkspaceContext, getWorkspaceIdentity } from "@/lib/data/workspace";
import { DailyTracker } from "@/components/tracking/daily-tracker";

export const metadata: Metadata = {
  title: "Today",
  description: "Log today's scheduled habits and track daily progress.",
};

export const instant = false;

export default async function TodayPage() {
  const identity = await getWorkspaceIdentity();
  const ctx = await getWorkspaceContext({ fromDate: identity.today, toDate: identity.today });

  return (
    <DailyTracker
      habits={ctx.habits}
      logs={ctx.logs}
      trackingDate={ctx.today}
      title="Today"
    />
  );
}
