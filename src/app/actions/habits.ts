"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { habitFormSchema, type HabitFormValues } from "@/lib/validations/habit";
import type { HabitStatus } from "@/types/database";

function revalidateAllHabitPages() {
  revalidatePath("/dashboard");
  revalidatePath("/today");
  revalidatePath("/habits");
  revalidatePath("/calendar");
  revalidatePath("/analytics");
  revalidatePath("/reviews");
}

export async function createHabitAction(values: HabitFormValues) {
  if (!isSupabaseConfigured()) {
    return { error: "Supabase is not configured." };
  }

  const parsed = habitFormSchema.safeParse(values);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid habit input" };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: "You must be signed in to create a habit." };
  }

  const data = parsed.data;
  const { data: created, error } = await supabase
    .from("habits")
    .insert({
      user_id: user.id,
      name: data.name,
      description: data.description || null,
      category: data.category,
      icon: data.icon,
      color: data.color,
      measurement_type: data.measurement_type,
      target_value: data.measurement_type === "boolean" ? 1 : data.target_value,
      unit: data.measurement_type === "boolean" ? "times" : data.unit,
      frequency: data.frequency,
      scheduled_days: data.scheduled_days,
      weekly_target_days: data.weekly_target_days ?? null,
      start_date: data.start_date,
      end_date: data.end_date || null,
      priority: data.priority,
      status: data.status ?? "active",
    })
    .select("*")
    .single();

  if (error || !created) {
    return { error: error?.message ?? "Failed to create habit." };
  }

  if (data.reminder_time) {
    const { error: relatedError1 } = await supabase.from("habit_reminders").upsert(
      {
        habit_id: created.id,
        user_id: user.id,
        reminder_time: `${data.reminder_time}:00`,
        enabled: data.reminder_enabled ?? true,
      },
      { onConflict: "habit_id" }
    );
    if (relatedError1) {
      revalidateAllHabitPages();
      return { error: "The main change was saved, but related data could not be updated. Refresh and review it before retrying." };
    }
  }

  revalidateAllHabitPages();
  return { data: created };
}

export async function updateHabitAction(
  habitId: string,
  values: HabitFormValues
) {
  if (!isSupabaseConfigured()) {
    return { error: "Supabase is not configured." };
  }

  const parsed = habitFormSchema.safeParse(values);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid habit input" };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: "Unauthorized" };
  }

  const data = parsed.data;
  const { data: updated, error } = await supabase
    .from("habits")
    .update({
      name: data.name,
      description: data.description || null,
      category: data.category,
      icon: data.icon,
      color: data.color,
      measurement_type: data.measurement_type,
      target_value: data.measurement_type === "boolean" ? 1 : data.target_value,
      unit: data.measurement_type === "boolean" ? "times" : data.unit,
      frequency: data.frequency,
      scheduled_days: data.scheduled_days,
      weekly_target_days: data.weekly_target_days ?? null,
      start_date: data.start_date,
      end_date: data.end_date || null,
      priority: data.priority,
      status: data.status,
    })
    .eq("id", habitId)
    .eq("user_id", user.id)
    .select("*")
    .single();

  if (error || !updated) {
    return { error: error?.message ?? "Failed to update habit." };
  }

  if (data.reminder_time) {
    const { error: relatedError2 } = await supabase.from("habit_reminders").upsert(
      {
        habit_id: habitId,
        user_id: user.id,
        reminder_time: `${data.reminder_time}:00`,
        enabled: data.reminder_enabled ?? true,
      },
      { onConflict: "habit_id" }
    );
    if (relatedError2) {
      revalidateAllHabitPages();
      return { error: "The main change was saved, but related data could not be updated. Refresh and review it before retrying." };
    }
  } else {
    const { error: relatedError3 } = await supabase
      .from("habit_reminders")
      .delete()
      .eq("habit_id", habitId)
      .eq("user_id", user.id);
    if (relatedError3) {
      revalidateAllHabitPages();
      return { error: "The main change was saved, but related data could not be updated. Refresh and review it before retrying." };
    }
  }

  revalidateAllHabitPages();
  return { data: updated };
}

export async function setHabitStatusAction(
  habitId: string,
  status: HabitStatus
) {
  if (!isSupabaseConfigured()) {
    return { error: "Supabase is not configured." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: "Unauthorized" };
  }

  const { error } = await supabase
    .from("habits")
    .update({ status })
    .eq("id", habitId)
    .eq("user_id", user.id);

  if (error) {
    return { error: error.message };
  }

  revalidateAllHabitPages();
  return { success: true };
}

export async function deleteHabitAction(habitId: string) {
  if (!isSupabaseConfigured()) {
    return { error: "Supabase is not configured." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: "Unauthorized" };
  }

  const { error } = await supabase
    .from("habits")
    .delete()
    .eq("id", habitId)
    .eq("user_id", user.id);

  if (error) {
    return { error: error.message };
  }

  revalidateAllHabitPages();
  return { success: true };
}
