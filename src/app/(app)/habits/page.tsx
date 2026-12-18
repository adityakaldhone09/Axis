import { getWorkspaceContext } from "@/lib/data/workspace";
import { HabitsManager } from "@/components/habits/habits-manager";

export default async function HabitsPage() {
  const ctx = await getWorkspaceContext();

  return (
    <HabitsManager
      habits={ctx.habits}
      today={ctx.today}
      timezone={ctx.timezone}
    />
  );
}
