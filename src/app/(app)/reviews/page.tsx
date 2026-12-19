import { getWorkspaceContext } from "@/lib/data/workspace";
import { getTasksContext } from "@/lib/data/tasks";
import { ReviewsView } from "@/components/reviews/reviews-view";

export const instant = false;

export default async function ReviewsPage() {
  const ctx = await getWorkspaceContext();
  const tasksCtx = await getTasksContext({
    timezone: ctx.timezone,
    weekStartsOn: ctx.settings?.week_starts_on ?? 1,
  });

  return (
    <ReviewsView
      habits={ctx.habits}
      logs={ctx.logs}
      tasks={tasksCtx.tasks}
      today={ctx.today}
      timezone={ctx.timezone}
      weekStartsOn={ctx.settings?.week_starts_on ?? 1}
    />
  );
}
