import type { Metadata } from "next";
import { getWorkspaceContext } from "@/lib/data/workspace";
import { getTasksContext } from "@/lib/data/tasks";
import { TasksManager } from "@/components/tasks/tasks-manager";

export const metadata: Metadata = {
  title: "Tasks & Deadlines",
  description: "Plan, prioritize, schedule, and track one-time tasks with deadlines.",
};

export const instant = false;

export default async function TasksPage() {
  const [ws, tasksCtx] = await Promise.all([
    getWorkspaceContext(),
    getTasksContext(),
  ]);

  return (
    <TasksManager
      tasks={tasksCtx.tasks}
      categories={tasksCtx.categories}
      today={ws.today}
      timezone={ws.timezone}
      weekStartsOn={ws.settings?.week_starts_on ?? 1}
      schemaReady={tasksCtx.schemaReady}
      isDemo={tasksCtx.isDemo}
    />
  );
}
