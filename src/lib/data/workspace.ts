import { readUserCache } from "@/lib/cache/user-cache";
import { cache } from "react";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { getTodayInTimezone } from "@/lib/date/timezone";
import { collectPages } from "./pagination";
import { columns } from "./columns";
import { measure } from "@/lib/observability/metrics";
import type { HabitLog, HabitReminder, HabitWithReminder, Profile, UserSettings, WeeklyReview } from "@/types/database";

export interface WorkspaceContext {
  configured: boolean;
  user: { id: string; email?: string | null } | null;
  profile: Profile | null;
  settings: UserSettings | null;
  timezone: string;
  today: string;
  habits: HabitWithReminder[];
  logs: HabitLog[];
  reviews: WeeklyReview[];
}
export const getCachedAuthUser = cache(async () => {
  await connection();
  if (!isSupabaseConfigured()) return { configured: false, user: null };
  const supabase = await createClient();
  const { data: { user }, error } = await measure("auth.lookup", () => supabase.auth.getUser());
  if (error && error.name !== "AuthSessionMissingError" && error.status !== 401) throw new Error("Unable to verify session", { cause: error });
  return { configured: true, user: user ? { id: user.id, email: user.email } : null };
});
export const getWorkspaceIdentity = cache(async () => {
  const { configured, user } = await getCachedAuthUser();
  if (!user) return { configured, user, profile: null, settings: null, timezone: "UTC", today: getTodayInTimezone("UTC") };
  const supabase = await createClient();
  const [profileRes, settingsRes] = await measure("db.identity", () => Promise.all([
    supabase.from("profiles").select(columns.profiles).eq("id", user.id).maybeSingle(),
    supabase.from("user_settings").select(columns.user_settings).eq("user_id", user.id).maybeSingle(),
  ]));
  if (profileRes.error || settingsRes.error) throw new Error("Unable to load account preferences", { cause: profileRes.error ?? settingsRes.error });
  const profile = profileRes.data as Profile | null;
  const settings = settingsRes.data as UserSettings | null;
  const timezone = settings?.timezone ?? profile?.timezone ?? "UTC";
  return { configured, user, profile, settings, timezone, today: getTodayInTimezone(timezone) };
});
export const getShellUser = cache(async () => {
  const ctx = await getWorkspaceIdentity();
  return { configured: ctx.configured, userEmail: ctx.user?.email ?? null, displayName: ctx.profile?.display_name ?? null };
});
const loadWorkspace = cache(async (fromDate?: string, toDate?: string, includeLogs = true, includeReviews = false): Promise<WorkspaceContext> => {
  const identity = await getWorkspaceIdentity();
  if (!identity.user) return { ...identity, habits: [], logs: [], reviews: [] };
  const supabase = await createClient();
  const userId = identity.user.id;
  const [habits, reminders, logs, reviews] = await measure("db.workspace", () => Promise.all([
    collectPages<HabitWithReminder>((from, to) => supabase.from("habits").select(columns.habits).eq("user_id", userId).order("created_at", { ascending: false }).order("id").range(from, to)),
    collectPages<HabitReminder>((from, to) => supabase.from("habit_reminders").select(columns.habit_reminders).eq("user_id", userId).order("id").range(from, to)),
    includeLogs ? collectPages<HabitLog>((from, to) => {
      let query = supabase.from("habit_logs").select(columns.habit_logs).eq("user_id", userId).order("tracking_date", { ascending: false }).order("id");
      if (fromDate) query = query.gte("tracking_date", fromDate);
      if (toDate) query = query.lte("tracking_date", toDate);
      return query.range(from, to);
    }) : Promise.resolve([]),
    includeReviews ? collectPages<WeeklyReview>((from, to) => supabase.from("weekly_reviews").select(columns.weekly_reviews).eq("user_id", userId).order("period_start", { ascending: false }).order("id").range(from, to)) : Promise.resolve([]),
  ]));
  const reminderMap = new Map(reminders.map(r => [r.habit_id, r]));
  return { ...identity, habits: habits.map(h => ({ ...h, reminder: reminderMap.get(h.id) ?? null })), logs, reviews };
});
export async function getWorkspaceContext(options?: { fromDate?: string; toDate?: string; includeLogs?: boolean; includeReviews?: boolean; sharedCache?: boolean }): Promise<WorkspaceContext> {
  const load = () => loadWorkspace(options?.fromDate, options?.toDate, options?.includeLogs ?? true, options?.includeReviews ?? false);
  return measure("workspace.total", async () => {
    if (!options?.sharedCache) return load();
    const identity = await getWorkspaceIdentity();
    const records = await readUserCache("workspace", [options, identity.today], async () => {
      const data = await load();
      return { habits: data.habits, logs: data.logs, reviews: data.reviews };
    });
    // Auth identity and preferences are always current, never shared-cache state.
    return { ...identity, ...records };
  });
}
