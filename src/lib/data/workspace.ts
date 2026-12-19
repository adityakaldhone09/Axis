import { cache } from "react";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { getTodayInTimezone } from "@/lib/date/timezone";
import { DEMO_USER, getDemoWorkspaceData } from "@/lib/data/demo";
import type {
  HabitLog,
  HabitReminder,
  HabitWithReminder,
  Profile,
  UserSettings,
  WeeklyReview,
} from "@/types/database";

export interface WorkspaceContext {
  configured: boolean;
  isDemo: boolean;
  user: { id: string; email?: string | null } | null;
  profile: Profile | null;
  settings: UserSettings | null;
  timezone: string;
  today: string;
  habits: HabitWithReminder[];
  logs: HabitLog[];
  reviews: WeeklyReview[];
}

/**
 * Request-scoped cached auth lookup so supabase.auth.getUser() is called
 * at most once per server render instead of once per layout/page/loader.
 */
export const getCachedAuthUser = cache(async () => {
  await connection();
  const cookieStore = await cookies();
  const isDemoCookie = cookieStore.get("axis_demo")?.value === "1";
  const configured = isSupabaseConfigured();

  if (!configured) {
    return {
      configured: false,
      isDemoCookie,
      user: null as { id: string; email?: string | null } | null,
      cookieStore,
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  return {
    configured: true,
    isDemoCookie,
    user: user ? { id: user.id, email: user.email } : null,
    cookieStore,
  };
});

/**
 * Lightweight user/profile loader for AppShell so layouts do not fetch
 * all habits, reminders, and historical logs on every navigation.
 */
export const getShellUser = cache(async () => {
  const { configured, isDemoCookie, user } = await getCachedAuthUser();

  if (!user && isDemoCookie) {
    return {
      configured,
      isDemo: true,
      userEmail: DEMO_USER.email,
      displayName: "Alex Rivera (Demo)",
    };
  }

  if (!configured || !user) {
    return {
      configured,
      isDemo: false,
      userEmail: null,
      displayName: null,
    };
  }

  const supabase = await createClient();
  const { data: profile } = await supabase
    .from("profiles")
    .select("display_name")
    .eq("id", user.id)
    .maybeSingle();

  return {
    configured: true,
    isDemo: false,
    userEmail: user.email ?? null,
    displayName: (profile?.display_name as string | null) ?? null,
  };
});

const _loadFullWorkspace = cache(async (): Promise<WorkspaceContext> => {
  const { configured, isDemoCookie, user, cookieStore } =
    await getCachedAuthUser();

  const buildDemoContext = (): WorkspaceContext => {
    const today = getTodayInTimezone("UTC");
    const demo = getDemoWorkspaceData(today);

    let mergedLogs = demo.logs;
    const rawOverrides = cookieStore.get("axis_demo_logs")?.value;
    if (rawOverrides) {
      try {
        const overrides = JSON.parse(rawOverrides) as Record<
          string,
          HabitLog | null
        >;
        const map = new Map<string, HabitLog>();
        for (const log of demo.logs) {
          map.set(`${log.habit_id}::${log.tracking_date}`, log);
        }
        for (const [key, val] of Object.entries(overrides)) {
          if (val === null) map.delete(key);
          else map.set(key, val);
        }
        mergedLogs = Array.from(map.values());
      } catch {
        // ignore malformed cookie
      }
    }

    return {
      configured,
      isDemo: true,
      user: DEMO_USER,
      profile: demo.profile,
      settings: demo.settings,
      timezone: "UTC",
      today,
      habits: demo.habits,
      logs: mergedLogs,
      reviews: [],
    };
  };

  if (!configured || !user) {
    if (isDemoCookie) return buildDemoContext();
    return {
      configured,
      isDemo: false,
      user: null,
      profile: null,
      settings: null,
      timezone: "UTC",
      today: getTodayInTimezone("UTC"),
      habits: [],
      logs: [],
      reviews: [],
    };
  }

  const supabase = await createClient();

  // Fetch all workspace tables in a single parallel round-trip
  const [profileRes, settingsRes, habitsRes, remindersRes, logsRes] =
    await Promise.all([
      supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
      supabase
        .from("user_settings")
        .select("*")
        .eq("user_id", user.id)
        .maybeSingle(),
      supabase
        .from("habits")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false }),
      supabase.from("habit_reminders").select("*").eq("user_id", user.id),
      supabase
        .from("habit_logs")
        .select("*")
        .eq("user_id", user.id)
        .order("tracking_date", { ascending: false }),
    ]);

  const profile = (profileRes.data as Profile | null) ?? null;
  const settings = (settingsRes.data as UserSettings | null) ?? null;
  const timezone = settings?.timezone ?? profile?.timezone ?? "UTC";
  const today = getTodayInTimezone(timezone);

  const reminderMap = new Map<string, HabitReminder>();
  for (const r of (remindersRes.data as HabitReminder[] | null) ?? []) {
    reminderMap.set(r.habit_id, r);
  }

  const habits: HabitWithReminder[] = (
    (habitsRes.data as HabitWithReminder[] | null) ?? []
  ).map((h) => ({
    ...h,
    reminder: reminderMap.get(h.id) ?? null,
  }));

  const logs = (logsRes.data as HabitLog[] | null) ?? [];

  return {
    configured: true,
    isDemo: false,
    user: { id: user.id, email: user.email },
    profile,
    settings,
    timezone,
    today,
    habits,
    logs,
    reviews: [],
  };
});

export async function getWorkspaceContext(options?: {
  fromDate?: string;
  toDate?: string;
  includeReviews?: boolean;
}): Promise<WorkspaceContext> {
  const ctx = await _loadFullWorkspace();
  if (!options?.fromDate && !options?.toDate) {
    return ctx;
  }
  const filteredLogs = ctx.logs.filter((l) => {
    if (options.fromDate && l.tracking_date < options.fromDate) return false;
    if (options.toDate && l.tracking_date > options.toDate) return false;
    return true;
  });
  return { ...ctx, logs: filteredLogs };
}
