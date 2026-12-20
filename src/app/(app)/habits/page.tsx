import type { Metadata } from "next";
import { getWorkspaceContext } from "@/lib/data/workspace";
import { HabitsManager } from "@/components/habits/habits-manager";

export const metadata: Metadata = {
  title: "My Habits",
  description: "Create, schedule, pause, archive, and manage recurring habits.",
};

export const instant = false;

export default async function HabitsPage() {
  const ctx = await getWorkspaceContext({ includeLogs: false });

  return (
    <HabitsManager
      habits={ctx.habits}
      today={ctx.today}
      timezone={ctx.timezone}
    />
  );
}
