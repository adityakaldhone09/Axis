import type { Metadata } from "next";
import { getWorkspaceContext } from "@/lib/data/workspace";
import { getTasksContext } from "@/lib/data/tasks";
import { ReviewsView } from "@/components/reviews/reviews-view";

export const metadata: Metadata = {
  title: "Reviews",
  description: "Weekly and monthly summaries for habits and tasks.",
};

export const instant = false;

export default async function ReviewsPage() {
  const [ctx, tasksCtx] = await Promise.all([
    getWorkspaceContext(),
    getTasksContext({ includeDetails: false }),
  ]);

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
