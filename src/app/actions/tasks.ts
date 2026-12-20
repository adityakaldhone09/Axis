"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import {
  taskCategorySchema,
  taskFormSchema,
  type TaskFormValues,
} from "@/lib/validations/task";
import { buildDeadlineIso, computeSubtaskProgress } from "@/lib/tasks/deadlines";
import type { TaskStatus, TaskSubtask } from "@/types/database";

function revalidateTaskPages() {
  revalidatePath("/tasks");
  revalidatePath("/dashboard");
  revalidatePath("/calendar");
  revalidatePath("/analytics");
  revalidatePath("/reviews");
}

function computeReminderIso(
  deadlineIso: string | null,
  offset: "none" | "15m" | "1h" | "1d"
): string | null {
  if (!deadlineIso || offset === "none") return null;
  const ms = new Date(deadlineIso).getTime();
  if (Number.isNaN(ms)) return null;
  const subtractMs =
    offset === "15m"
      ? 15 * 60 * 1000
      : offset === "1h"
      ? 60 * 60 * 1000
      : 24 * 60 * 60 * 1000;
  return new Date(ms - subtractMs).toISOString();
}

export async function createTaskAction(values: TaskFormValues) {
  if (!isSupabaseConfigured()) {
    return { error: "Supabase is not configured. Sign in to save tasks." };
  }
  const parsed = taskFormSchema.safeParse(values);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid task data" };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Sign in to create tasks." };

  const d = parsed.data;
  const deadlineIso = d.deadline_date
    ? buildDeadlineIso(d.deadline_date, d.deadline_time)
    : null;
  const startIso = d.start_date ? new Date(`${d.start_date}T00:00:00Z`).toISOString() : null;
  const completedAt = d.status === "completed" ? new Date().toISOString() : null;
  const hasSubtasks = d.progress_mode === "subtask" && d.subtasks.length > 0;

  const { data: created, error } = await supabase
    .from("tasks")
    .insert({
      user_id: user.id,
      title: d.title,
      description: d.description || null,
      category_id: d.category_id || null,
      priority: d.priority,
      status: d.status,
      start_at: startIso,
      deadline_at: deadlineIso,
      original_deadline_at: deadlineIso,
      completed_at: completedAt,
      estimated_duration: d.estimated_duration ?? null,
      progress_percentage:
        d.status === "completed" ? 100 : hasSubtasks ? 0 : d.progress_percentage,
      progress_mode: hasSubtasks ? "subtask" : d.progress_mode,
      tags: d.tags ?? [],
      project_group: d.project_group || null,
    })
    .select("*")
    .single();

  if (error || !created) {
    return { error: error?.message ?? "Failed to create task." };
  }

  if (d.subtasks.length > 0) {
    const { error: relatedError1 } = await supabase.from("task_subtasks").insert(
      d.subtasks.map((title, idx) => ({
        task_id: created.id,
        user_id: user.id,
        title,
        is_completed: false,
        sort_order: idx,
      }))
    );
    if (relatedError1) {
      revalidateTaskPages();
      return { error: "The main change was saved, but related data could not be updated. Refresh and review it before retrying." };
    }
  }

  const reminderAt = computeReminderIso(deadlineIso, d.reminder_offset ?? "none");
  if (reminderAt) {
    const { error: relatedError2 } = await supabase.from("task_reminders").upsert(
      {
        task_id: created.id,
        user_id: user.id,
        reminder_at: reminderAt,
        is_enabled: true,
        notification_status: "pending",
      },
      { onConflict: "task_id,reminder_at" }
    );
    if (relatedError2) {
      revalidateTaskPages();
      return { error: "The main change was saved, but related data could not be updated. Refresh and review it before retrying." };
    }
  }

  revalidateTaskPages();
  return { data: created };
}

export async function updateTaskAction(taskId: string, values: TaskFormValues) {
  if (!isSupabaseConfigured()) {
    return { error: "Supabase is not configured." };
  }
  const parsed = taskFormSchema.safeParse(values);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid task data" };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" };

  const { data: existing, error: fetchErr } = await supabase
    .from("tasks")
    .select("id, deadline_at, status, completed_at")
    .eq("id", taskId)
    .eq("user_id", user.id)
    .single();

  if (fetchErr || !existing) return { error: "Task not found." };

  const d = parsed.data;
  const newDeadlineIso = d.deadline_date
    ? buildDeadlineIso(d.deadline_date, d.deadline_time)
    : null;
  const startIso = d.start_date ? new Date(`${d.start_date}T00:00:00Z`).toISOString() : null;
  const completedAt =
    d.status === "completed"
      ? existing.completed_at ?? new Date().toISOString()
      : null;

  const { data: updated, error } = await supabase
    .from("tasks")
    .update({
      title: d.title,
      description: d.description || null,
      category_id: d.category_id || null,
      priority: d.priority,
      status: d.status,
      start_at: startIso,
      deadline_at: newDeadlineIso,
      completed_at: completedAt,
      estimated_duration: d.estimated_duration ?? null,
      progress_percentage: d.status === "completed" ? 100 : d.progress_percentage,
      progress_mode: d.progress_mode,
      tags: d.tags ?? [],
      project_group: d.project_group || null,
    })
    .eq("id", taskId)
    .eq("user_id", user.id)
    .select("*")
    .single();

  if (error || !updated) {
    return { error: error?.message ?? "Failed to update task." };
  }

  // Record deadline change without destroying original deadline history
  if (existing.deadline_at !== newDeadlineIso) {
    const { error: relatedError3 } = await supabase.from("task_deadline_history").insert({
      task_id: taskId,
      user_id: user.id,
      previous_deadline_at: existing.deadline_at,
      new_deadline_at: newDeadlineIso,
      reason: d.deadline_change_reason || null,
    });
    if (relatedError3) {
      revalidateTaskPages();
      return { error: "The main change was saved, but related data could not be updated. Refresh and review it before retrying." };
    }
  }

  const reminderAt = computeReminderIso(newDeadlineIso, d.reminder_offset ?? "none");
  if (reminderAt) {
    const { error: relatedError4 } = await supabase.from("task_reminders").upsert(
      {
        task_id: taskId,
        user_id: user.id,
        reminder_at: reminderAt,
        is_enabled: true,
        notification_status: "pending",
      },
      { onConflict: "task_id,reminder_at" }
    );
    if (relatedError4) {
      revalidateTaskPages();
      return { error: "The main change was saved, but related data could not be updated. Refresh and review it before retrying." };
    }
  }

  revalidateTaskPages();
  return { data: updated };
}

export async function updateTaskStatusAction(
  taskId: string,
  status: TaskStatus
) {
  if (!isSupabaseConfigured()) return { error: "Supabase is not configured." };
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" };

  const payload: Record<string, unknown> = { status };
  if (status === "completed") {
    payload.completed_at = new Date().toISOString();
    payload.progress_percentage = 100;
  } else {
    payload.completed_at = null;
  }

  const { error } = await supabase
    .from("tasks")
    .update(payload)
    .eq("id", taskId)
    .eq("user_id", user.id);

  if (error) return { error: error.message };
  revalidateTaskPages();
  return { success: true };
}

export async function postponeTaskDeadlineAction(
  taskId: string,
  newDate: string,
  newTime?: string | null,
  reason?: string | null
) {
  if (!isSupabaseConfigured()) return { error: "Supabase is not configured." };
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" };

  const { data: existing } = await supabase
    .from("tasks")
    .select("deadline_at")
    .eq("id", taskId)
    .eq("user_id", user.id)
    .single();
  if (!existing) return { error: "Task not found." };

  const newDeadlineIso = buildDeadlineIso(newDate, newTime);
  const { error } = await supabase
    .from("tasks")
    .update({ deadline_at: newDeadlineIso })
    .eq("id", taskId)
    .eq("user_id", user.id);

  if (error) return { error: error.message };

  const { error: relatedError5 } = await supabase.from("task_deadline_history").insert({
    task_id: taskId,
    user_id: user.id,
    previous_deadline_at: existing.deadline_at,
    new_deadline_at: newDeadlineIso,
    reason: reason || "Postponed deadline",
  });
  if (relatedError5) {
    revalidateTaskPages();
    return { error: "The main change was saved, but related data could not be updated. Refresh and review it before retrying." };
  }

  revalidateTaskPages();
  return { success: true };
}

export async function updateTaskProgressAction(
  taskId: string,
  progressPercentage: number
) {
  if (!isSupabaseConfigured()) return { error: "Supabase is not configured." };
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" };

  if (!Number.isFinite(progressPercentage)) return { error: "Enter a valid progress percentage." };
  const clamped = Math.max(0, Math.min(100, Math.round(progressPercentage)));
  const { error } = await supabase
    .from("tasks")
    .update({
      progress_percentage: clamped,
      status: clamped === 100 ? "completed" : clamped > 0 ? "in_progress" : "not_started",
      completed_at: clamped === 100 ? new Date().toISOString() : null,
    })
    .eq("id", taskId)
    .eq("user_id", user.id)
    .eq("progress_mode", "percentage");

  if (error) return { error: error.message };
  revalidateTaskPages();
  return { success: true };
}

export async function archiveTaskAction(taskId: string) {
  if (!isSupabaseConfigured()) return { error: "Supabase is not configured." };
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" };

  const { error } = await supabase
    .from("tasks")
    .update({ archived_at: new Date().toISOString() })
    .eq("id", taskId)
    .eq("user_id", user.id);

  if (error) return { error: error.message };
  revalidateTaskPages();
  return { success: true };
}

export async function deleteTaskAction(taskId: string) {
  if (!isSupabaseConfigured()) return { error: "Supabase is not configured." };
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" };

  const { error } = await supabase
    .from("tasks")
    .delete()
    .eq("id", taskId)
    .eq("user_id", user.id);

  if (error) return { error: error.message };
  revalidateTaskPages();
  return { success: true };
}

export async function toggleSubtaskAction(
  subtaskId: string,
  taskId: string,
  isCompleted: boolean
) {
  if (!isSupabaseConfigured()) return { error: "Supabase is not configured." };
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" };

  const { error } = await supabase
    .from("task_subtasks")
    .update({
      is_completed: isCompleted,
      completed_at: isCompleted ? new Date().toISOString() : null,
    })
    .eq("id", subtaskId)
    .eq("task_id", taskId)
    .eq("user_id", user.id);

  if (error) return { error: error.message };

  const { data: allSubs, error: subtaskReadError } = await supabase
    .from("task_subtasks")
    .select("*")
    .eq("task_id", taskId)
    .eq("user_id", user.id);

  if (subtaskReadError) { revalidateTaskPages(); return { error: "Subtask saved, but progress could not be refreshed." }; }
  if (allSubs) {
    const pct = computeSubtaskProgress(allSubs as TaskSubtask[]);
    const { error: relatedError6 } = await supabase
      .from("tasks")
      .update({ progress_percentage: pct })
      .eq("id", taskId)
      .eq("user_id", user.id)
      .eq("progress_mode", "subtask");
    if (relatedError6) {
      revalidateTaskPages();
      return { error: "The main change was saved, but related data could not be updated. Refresh and review it before retrying." };
    }
  }

  revalidateTaskPages();
  return { success: true };
}

export async function createSubtaskAction(taskId: string, title: string) {
  if (!isSupabaseConfigured()) return { error: "Supabase is not configured." };
  const trimmed = title.trim();
  if (!trimmed) return { error: "Subtask title is required." };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" };

  const { count, error: countError } = await supabase
    .from("task_subtasks")
    .select("id", { count: "exact", head: true })
    .eq("task_id", taskId)
    .eq("user_id", user.id);

  if (countError) return { error: "Unable to load subtasks." };
  const { error } = await supabase.from("task_subtasks").insert({
    task_id: taskId,
    user_id: user.id,
    title: trimmed.slice(0, 200),
    is_completed: false,
    sort_order: count ?? 0,
  });

  if (error) return { error: error.message };
  const { error: relatedError7 } = await supabase
    .from("tasks")
    .update({ progress_mode: "subtask" })
    .eq("id", taskId)
    .eq("user_id", user.id);
  if (relatedError7) {
    revalidateTaskPages();
    return { error: "The main change was saved, but related data could not be updated. Refresh and review it before retrying." };
  }

  revalidateTaskPages();
  return { success: true };
}

export async function deleteSubtaskAction(subtaskId: string, taskId: string) {
  if (!isSupabaseConfigured()) return { error: "Supabase is not configured." };
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" };

  const { error } = await supabase
    .from("task_subtasks")
    .delete()
    .eq("id", subtaskId)
    .eq("task_id", taskId)
    .eq("user_id", user.id);

  if (error) return { error: error.message };
  revalidateTaskPages();
  return { success: true };
}

export async function createTaskCategoryAction(name: string, color: string) {
  if (!isSupabaseConfigured()) return { error: "Supabase is not configured." };
  const parsed = taskCategorySchema.safeParse({ name, color });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid category" };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" };

  const { data, error } = await supabase
    .from("task_categories")
    .insert({
      user_id: user.id,
      name: parsed.data.name,
      color: parsed.data.color,
    })
    .select("*")
    .single();

  if (error) return { error: error.message };
  revalidateTaskPages();
  return { data };
}
