import { getWorkspaceContext } from "@/lib/data/workspace";
import { ReviewsView } from "@/components/reviews/reviews-view";

export default async function ReviewsPage() {
  const ctx = await getWorkspaceContext();

  return (
    <ReviewsView
      habits={ctx.habits}
      logs={ctx.logs}
      today={ctx.today}
      weekStartsOn={ctx.settings?.week_starts_on ?? 1}
    />
  );
}
