import type { Metadata } from "next";
import { getWorkspaceContext } from "@/lib/data/workspace";
import { getTasksContext } from "@/lib/data/tasks";
import { HabitCalendar } from "@/components/calendar/habit-calendar";

export const metadata: Metadata = {
  title: "Calendar",
  description: "Monthly habit history, yearly consistency heatmap, and task deadlines.",
};

export const instant = false;

export default async function CalendarPage() {
  const [ctx, tasksCtx] = await Promise.all([
    getWorkspaceContext(),
    getTasksContext({ includeDetails: false }),
  ]);

  return (
    <HabitCalendar
      habits={ctx.habits}
      logs={ctx.logs}
      tasks={tasksCtx.tasks}
      today={ctx.today}
      timezone={ctx.timezone}
      weekStartsOn={ctx.settings?.week_starts_on ?? 1}
    />
  );
}
