"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { habitLogSchema, type HabitLogInput } from "@/lib/validations/habit";
import { DEMO_USER, getDemoWorkspaceData } from "@/lib/data/demo";
import { getTodayInTimezone } from "@/lib/date/timezone";
import type { HabitLog } from "@/types/database";

function revalidateTrackingPages() {
  revalidatePath("/dashboard");
  revalidatePath("/today");
  revalidatePath("/calendar");
  revalidatePath("/analytics");
  revalidatePath("/reviews");
}

export async function upsertHabitLogAction(input: HabitLogInput) {
  const parsed = habitLogSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid log entry" };
  }

  const data = parsed.data;
  const cookieStore = await cookies();
  const isDemo = cookieStore.get("axis_demo")?.value === "1";

  if (!isSupabaseConfigured() && !isDemo) {
    return { error: "Supabase is not configured." };
  }

  let hasRealUser = false;
  if (isSupabaseConfigured()) {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (user) {
      hasRealUser = true;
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
  }

  if (!hasRealUser && isDemo) {
    const demo = getDemoWorkspaceData(getTodayInTimezone("UTC"));
    const habit = demo.habits.find((h) => h.id === data.habit_id);
    if (!habit) return { error: "Habit not found." };

    const targetSnapshot = data.target_value_snapshot ?? habit.target_value;
    let actualValue = data.actual_value ?? null;
    if (habit.measurement_type === "boolean") {
      actualValue =
        data.status === "completed" ? 1 : data.status === "partial" ? 0.5 : 0;
    } else if (data.status === "completed" && actualValue === null) {
      actualValue = targetSnapshot;
    }

    const nowIso = new Date().toISOString();
    const demoLog: HabitLog = {
      id: `demo-${data.habit_id}-${data.tracking_date}`,
      habit_id: data.habit_id,
      user_id: DEMO_USER.id,
      tracking_date: data.tracking_date,
      status: data.status,
      actual_value: actualValue,
      target_value_snapshot: targetSnapshot,
      note: data.note || null,
      skip_reason: data.status === "skipped" ? data.skip_reason || null : null,
      created_at: nowIso,
      updated_at: nowIso,
    };

    let overrides: Record<string, HabitLog | null> = {};
    try {
      const raw = cookieStore.get("axis_demo_logs")?.value;
      if (raw) overrides = JSON.parse(raw);
    } catch {
      overrides = {};
    }
    overrides[`${data.habit_id}::${data.tracking_date}`] = demoLog;
    cookieStore.set("axis_demo_logs", JSON.stringify(overrides), {
      path: "/",
      httpOnly: true,
      sameSite: "lax",
      maxAge: 60 * 60 * 24 * 7,
    });

    revalidateTrackingPages();
    return { data: demoLog };
  }

  return { error: "Unauthorized" };
}

export async function deleteHabitLogAction(
  habitId: string,
  trackingDate: string
) {
  const cookieStore = await cookies();
  const isDemo = cookieStore.get("axis_demo")?.value === "1";

  if (isSupabaseConfigured()) {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (user) {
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
  }

  if (isDemo) {
    let overrides: Record<string, HabitLog | null> = {};
    try {
      const raw = cookieStore.get("axis_demo_logs")?.value;
      if (raw) overrides = JSON.parse(raw);
    } catch {
      overrides = {};
    }
    overrides[`${habitId}::${trackingDate}`] = null;
    cookieStore.set("axis_demo_logs", JSON.stringify(overrides), {
      path: "/",
      httpOnly: true,
      sameSite: "lax",
      maxAge: 60 * 60 * 24 * 7,
    });
    revalidateTrackingPages();
    return { success: true };
  }

  return { error: "Unauthorized" };
}
