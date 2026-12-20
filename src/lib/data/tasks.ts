import { collectPages } from "./pagination";
import { columns } from "./columns";
import { measure } from "@/lib/observability/metrics";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { getTodayInTimezone } from "@/lib/date/timezone";
import { getCachedAuthUser } from "@/lib/data/workspace";
import { DEFAULT_TASK_CATEGORIES } from "@/lib/tasks/constants";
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
  timezone: string;
  today: string;
  weekStartsOn: 0 | 1;
  categories: TaskCategory[];
  tasks: TaskWithDetails[];
}

const _loadRawTasks = cache(async (includeDetails = true) => {
  const { configured, user } = await getCachedAuthUser();

  if (!configured || !user) {
    return {
      schemaReady: true,
      categories: [] as TaskCategory[],
      tasks: [] as TaskWithDetails[],
    };
  }

  const supabase = await createClient();
  const read = async <T>(table: keyof typeof columns, order: string, ascending = true) => {
    const projection: string = columns[table];
    return collectPages<T>((from, to) => supabase.from(table as string).select(projection).eq("user_id", user.id).order(order, { ascending }).order("id").range(from, to).returns<T[]>());
  };
  let taskRows: Task[];
  let categoryRows: TaskCategory[];
  try {
    [taskRows, categoryRows] = await measure("db.tasks", () => Promise.all([
      read<Task>("tasks", "deadline_at"), read<TaskCategory>("task_categories", "name"),
    ]));
  } catch (error) {
    if (error instanceof Error && (error.cause as { code?: string })?.code === "PGRST205") {
      return { schemaReady: false, categories: [] as TaskCategory[], tasks: [] as TaskWithDetails[] };
    }
    throw error;
  }
  const [subRows, remRows, histRows] = taskRows.length ? await measure("db.task_details", () => Promise.all([
    read<TaskSubtask>("task_subtasks", "sort_order"),
    includeDetails ? read<TaskReminder>("task_reminders", "id") : Promise.resolve([]),
    includeDetails ? read<TaskDeadlineChange>("task_deadline_history", "created_at", false) : Promise.resolve([]),
  ])) : [[], [], []];

  let categories = categoryRows;

  // Dynamically seed default task categories in PostgreSQL on first visit
  if (includeDetails && categories.length === 0) {
    const { data: seeded, error: seedError } = await supabase
      .from("task_categories")
      .upsert(
        DEFAULT_TASK_CATEGORIES.map((c) => ({
          user_id: user.id,
          name: c.name,
          color: c.color,
        })),
        { onConflict: "user_id,name" }
      )
      .select(columns.task_categories);
    if (seedError) throw new Error("Unable to initialize task categories", { cause: seedError });
    if (seeded) {
      categories = (seeded as TaskCategory[]).sort((a, b) =>
        a.name.localeCompare(b.name)
      );
    }
  }

  const catMap = new Map(categories.map((c) => [c.id, c]));

  const subMap = new Map<string, TaskSubtask[]>();
  for (const s of subRows) {
    const arr = subMap.get(s.task_id) ?? [];
    arr.push(s);
    subMap.set(s.task_id, arr);
  }

  const remMap = new Map<string, TaskReminder[]>();
  for (const r of remRows) {
    const arr = remMap.get(r.task_id) ?? [];
    arr.push(r);
    remMap.set(r.task_id, arr);
  }

  const histMap = new Map<string, TaskDeadlineChange[]>();
  for (const h of histRows) {
    const arr = histMap.get(h.task_id) ?? [];
    arr.push(h);
    histMap.set(h.task_id, arr);
  }

  const tasks: TaskWithDetails[] = taskRows.map(
    (t) => ({
      ...t,
      category: t.category_id ? catMap.get(t.category_id) ?? null : null,
      subtasks: subMap.get(t.id) ?? [],
      reminders: remMap.get(t.id) ?? [],
      deadline_history: histMap.get(t.id) ?? [],
    })
  );

  return {
    schemaReady: true,
    categories,
    tasks,
  };
});

export async function getTasksContext(options?: {
  includeDetails?: boolean;
  timezone?: string;
  weekStartsOn?: 0 | 1;
}): Promise<TasksContext> {
  const timezone = options?.timezone ?? "UTC";
  const weekStartsOn = options?.weekStartsOn ?? 1;
  const raw = await measure("tasks.total", () => _loadRawTasks(options?.includeDetails ?? true));
  const today = getTodayInTimezone(timezone);

  return {
    schemaReady: raw.schemaReady,
    timezone,
    today,
    weekStartsOn,
    categories: raw.categories,
    tasks: raw.tasks,
  };
}
