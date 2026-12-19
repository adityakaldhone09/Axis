import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { getTodayInTimezone } from "@/lib/date/timezone";
import { getDemoTasksData } from "@/lib/data/demo-tasks";
import { getCachedAuthUser } from "@/lib/data/workspace";
import type {
  Task,
  TaskCategory,
  TaskDeadlineChange,
  TaskReminder,
  TaskSubtask,
  TaskWithDetails,
} from "@/types/database";

export interface TasksContext {
  schemaReady: boolean;
  isDemo: boolean;
  timezone: string;
  today: string;
  weekStartsOn: 0 | 1;
  categories: TaskCategory[];
  tasks: TaskWithDetails[];
}

const _loadRawTasks = cache(async () => {
  const { configured, isDemoCookie, user } = await getCachedAuthUser();

  if (!configured || !user) {
    return {
      isDemo: isDemoCookie,
      schemaReady: true,
      categories: [] as TaskCategory[],
      tasks: [] as TaskWithDetails[],
    };
  }

  const supabase = await createClient();
  const [catRes, tasksRes, subRes, remRes, histRes] = await Promise.all([
    supabase
      .from("task_categories")
      .select("*")
      .eq("user_id", user.id)
      .order("name", { ascending: true }),
    supabase
      .from("tasks")
      .select("*")
      .eq("user_id", user.id)
      .order("deadline_at", { ascending: true, nullsFirst: false }),
    supabase
      .from("task_subtasks")
      .select("*")
      .eq("user_id", user.id)
      .order("sort_order", { ascending: true }),
    supabase.from("task_reminders").select("*").eq("user_id", user.id),
    supabase
      .from("task_deadline_history")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false }),
  ]);

  if (tasksRes.error?.code === "PGRST205") {
    return {
      isDemo: false,
      schemaReady: false,
      categories: [] as TaskCategory[],
      tasks: [] as TaskWithDetails[],
    };
  }

  const categories = (catRes.data as TaskCategory[] | null) ?? [];
  const catMap = new Map(categories.map((c) => [c.id, c]));

  const subMap = new Map<string, TaskSubtask[]>();
  for (const s of (subRes.data as TaskSubtask[] | null) ?? []) {
    const arr = subMap.get(s.task_id) ?? [];
    arr.push(s);
    subMap.set(s.task_id, arr);
  }

  const remMap = new Map<string, TaskReminder[]>();
  for (const r of (remRes.data as TaskReminder[] | null) ?? []) {
    const arr = remMap.get(r.task_id) ?? [];
    arr.push(r);
    remMap.set(r.task_id, arr);
  }

  const histMap = new Map<string, TaskDeadlineChange[]>();
  for (const h of (histRes.data as TaskDeadlineChange[] | null) ?? []) {
    const arr = histMap.get(h.task_id) ?? [];
    arr.push(h);
    histMap.set(h.task_id, arr);
  }

  const tasks: TaskWithDetails[] = ((tasksRes.data as Task[] | null) ?? []).map(
    (t) => ({
      ...t,
      category: t.category_id ? catMap.get(t.category_id) ?? null : null,
      subtasks: subMap.get(t.id) ?? [],
      reminders: remMap.get(t.id) ?? [],
      deadline_history: histMap.get(t.id) ?? [],
    })
  );

  return {
    isDemo: false,
    schemaReady: true,
    categories,
    tasks,
  };
});

export async function getTasksContext(options?: {
  timezone?: string;
  weekStartsOn?: 0 | 1;
}): Promise<TasksContext> {
  const timezone = options?.timezone ?? "UTC";
  const weekStartsOn = options?.weekStartsOn ?? 1;
  const raw = await _loadRawTasks();
  const today = getTodayInTimezone(timezone);

  if (raw.isDemo) {
    const demo = getDemoTasksData(today);
    return {
      schemaReady: true,
      isDemo: true,
      timezone,
      today,
      weekStartsOn,
      categories: demo.categories,
      tasks: demo.tasks,
    };
  }

  return {
    schemaReady: raw.schemaReady,
    isDemo: false,
    timezone,
    today,
    weekStartsOn,
    categories: raw.categories,
    tasks: raw.tasks,
  };
}
