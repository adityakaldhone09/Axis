import { getWorkspaceContext } from "@/lib/data/workspace";
import { getTasksContext } from "@/lib/data/tasks";
import { TasksManager } from "@/components/tasks/tasks-manager";

export const instant = false;

export default async function TasksPage() {
  const ws = await getWorkspaceContext();
  const tasksCtx = await getTasksContext({
    timezone: ws.timezone,
    weekStartsOn: ws.settings?.week_starts_on ?? 1,
  });

  return (
    <TasksManager
      tasks={tasksCtx.tasks}
      categories={tasksCtx.categories}
      today={tasksCtx.today}
      timezone={tasksCtx.timezone}
      weekStartsOn={tasksCtx.weekStartsOn}
      schemaReady={tasksCtx.schemaReady}
      isDemo={tasksCtx.isDemo}
    />
  );
}
