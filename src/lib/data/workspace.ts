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

export async function getWorkspaceContext(options?: {
  fromDate?: string;
  toDate?: string;
  includeReviews?: boolean;
}): Promise<WorkspaceContext> {
  await connection();
  const cookieStore = await cookies();
  const isDemoCookie = cookieStore.get("axis_demo")?.value === "1";

  const buildDemoContext = (): WorkspaceContext => {
    const today = getTodayInTimezone("UTC");
    const demo = getDemoWorkspaceData(today);

    // Merge any interactive demo log overrides stored in cookie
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
      configured: isSupabaseConfigured(),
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

  if (!isSupabaseConfigured()) {
    if (isDemoCookie) {
      return buildDemoContext();
    }
    return {
      configured: false,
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
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    if (isDemoCookie) {
      return buildDemoContext();
    }
    return {
      configured: true,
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

  const [profileRes, settingsRes, habitsRes, remindersRes] = await Promise.all([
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

  let logsQuery = supabase
    .from("habit_logs")
    .select("*")
    .eq("user_id", user.id)
    .order("tracking_date", { ascending: false });

  if (options?.fromDate) {
    logsQuery = logsQuery.gte("tracking_date", options.fromDate);
  }
  if (options?.toDate) {
    logsQuery = logsQuery.lte("tracking_date", options.toDate);
  }

  const logsRes = await logsQuery;
  const logs = (logsRes.data as HabitLog[] | null) ?? [];

  let reviews: WeeklyReview[] = [];
  if (options?.includeReviews) {
    const reviewsRes = await supabase
      .from("weekly_reviews")
      .select("*")
      .eq("user_id", user.id)
      .order("period_start", { ascending: false })
      .limit(24);
    reviews = (reviewsRes.data as WeeklyReview[] | null) ?? [];
  }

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
    reviews,
  };
}
