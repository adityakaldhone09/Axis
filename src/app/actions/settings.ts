"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import {
  userSettingsSchema,
  type UserSettingsInput,
} from "@/lib/validations/habit";

export async function updateSettingsAction(input: UserSettingsInput) {
  if (!isSupabaseConfigured()) {
    return { error: "Supabase is not configured." };
  }

  const parsed = userSettingsSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid settings" };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: "Unauthorized" };
  }

  const data = parsed.data;

  const [profileRes, settingsRes] = await Promise.all([
    supabase.from("profiles").upsert(
      {
        id: user.id,
        display_name: data.display_name || null,
        timezone: data.timezone,
      },
      { onConflict: "id" }
    ),
    supabase.from("user_settings").upsert(
      {
        user_id: user.id,
        theme: data.theme,
        timezone: data.timezone,
        week_starts_on: data.week_starts_on,
        date_format: data.date_format,
        default_analytics_period: data.default_analytics_period,
        reminders_enabled: data.reminders_enabled,
      },
      { onConflict: "user_id" }
    ),
  ]);

  if (profileRes.error) return { error: profileRes.error.message };
  if (settingsRes.error) return { error: settingsRes.error.message };

  revalidatePath("/", "layout");
  return { success: true };
}
