import { getWorkspaceContext } from "@/lib/data/workspace";
import { getTasksContext } from "@/lib/data/tasks";
import { HabitCalendar } from "@/components/calendar/habit-calendar";

export const instant = false;

export default async function CalendarPage() {
  const ctx = await getWorkspaceContext();
  const tasksCtx = await getTasksContext({
    timezone: ctx.timezone,
    weekStartsOn: ctx.settings?.week_starts_on ?? 1,
  });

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
