import { getWorkspaceContext } from "@/lib/data/workspace";
import { HabitCalendar } from "@/components/calendar/habit-calendar";

export default async function CalendarPage() {
  const ctx = await getWorkspaceContext();

  return (
    <HabitCalendar
      habits={ctx.habits}
      logs={ctx.logs}
      today={ctx.today}
      weekStartsOn={ctx.settings?.week_starts_on ?? 1}
    />
  );
}
