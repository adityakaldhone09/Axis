"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { habitLogSchema, type HabitLogInput } from "@/lib/validations/habit";

function revalidateTrackingPages() {
  revalidatePath("/dashboard");
  revalidatePath("/today");
  revalidatePath("/calendar");
  revalidatePath("/analytics");
  revalidatePath("/reviews");
}

export async function upsertHabitLogAction(input: HabitLogInput) {
  if (!isSupabaseConfigured()) {
    return { error: "Supabase is not configured." };
  }

  const parsed = habitLogSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid log entry" };
  }

  const data = parsed.data;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: "Unauthorized" };
  }

  const { data: habit, error: habitErr } = await supabase
    .from("habits")
    .select("id, target_value, measurement_type")
    .eq("id", data.habit_id)
    .eq("user_id", user.id)
    .single();

  if (habitErr || !habit) {
    return { error: "Habit not found." };
  }

  const targetSnapshot = data.target_value_snapshot ?? habit.target_value;
  let actualValue = data.actual_value ?? null;

  if (habit.measurement_type === "boolean") {
    actualValue =
      data.status === "completed" ? 1 : data.status === "partial" ? 0.5 : 0;
  } else if (data.status === "completed" && actualValue === null) {
    actualValue = targetSnapshot;
  }

  const { data: saved, error } = await supabase
    .from("habit_logs")
    .upsert(
      {
        habit_id: data.habit_id,
        user_id: user.id,
        tracking_date: data.tracking_date,
        status: data.status,
        actual_value: actualValue,
        target_value_snapshot: targetSnapshot,
        note: data.note || null,
        skip_reason:
          data.status === "skipped" ? data.skip_reason || null : null,
      },
      { onConflict: "habit_id,tracking_date" }
    )
    .select("*")
    .single();

  if (error) {
    return { error: error.message };
  }

  revalidateTrackingPages();
  return { data: saved };
}

export async function deleteHabitLogAction(
  habitId: string,
  trackingDate: string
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
    .from("habit_logs")
    .delete()
    .eq("habit_id", habitId)
    .eq("tracking_date", trackingDate)
    .eq("user_id", user.id);

  if (error) {
    return { error: error.message };
  }

  revalidateTrackingPages();
  return { success: true };
}
