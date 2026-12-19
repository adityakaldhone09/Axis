import { addDaysToDateString, getWeekdayFromDateString } from "@/lib/date/timezone";
import type {
  HabitLog,
  HabitWithReminder,
  Profile,
  UserSettings,
} from "@/types/database";

export const DEMO_USER = {
  id: "00000000-0000-0000-0000-00000000d3m0",
  email: "demo@axis.app",
};

export function getDemoWorkspaceData(today: string): {
  profile: Profile;
  settings: UserSettings;
  habits: HabitWithReminder[];
  logs: HabitLog[];
} {
  const start60 = addDaysToDateString(today, -60);
  const nowIso = `${today}T08:00:00.000Z`;

  const profile: Profile = {
    id: DEMO_USER.id,
    display_name: "Alex Rivera (Demo)",
    timezone: "UTC",
    preferences: {},
    created_at: `${start60}T00:00:00.000Z`,
    updated_at: nowIso,
  };

  const settings: UserSettings = {
    id: "00000000-0000-0000-0000-000000000001",
    user_id: DEMO_USER.id,
    theme: "system",
    timezone: "UTC",
    week_starts_on: 1,
    date_format: "MMM d, yyyy",
    default_analytics_period: "monthly",
    reminders_enabled: true,
    preferences: {},
    created_at: `${start60}T00:00:00.000Z`,
    updated_at: nowIso,
  };

  const habits: HabitWithReminder[] = [
    {
      id: "10000000-0000-0000-0000-000000000001",
      user_id: DEMO_USER.id,
      name: "Study DSA",
      description: "Data structures, algorithms, and timed problem sets",
      category: "Engineering",
      icon: "Code2",
      color: "#4f46e5",
      measurement_type: "duration",
      target_value: 3,
      unit: "hours",
      frequency: "daily",
      scheduled_days: [0, 1, 2, 3, 4, 5, 6],
      weekly_target_days: 7,
      start_date: start60,
      end_date: null,
      priority: "high",
      status: "active",
      created_at: `${start60}T00:00:00.000Z`,
      updated_at: nowIso,
      reminder: {
        id: "20000000-0000-0000-0000-000000000001",
        habit_id: "10000000-0000-0000-0000-000000000001",
        user_id: DEMO_USER.id,
        reminder_time: "18:30:00",
        enabled: true,
        created_at: `${start60}T00:00:00.000Z`,
        updated_at: nowIso,
      },
    },
    {
      id: "10000000-0000-0000-0000-000000000002",
      user_id: DEMO_USER.id,
      name: "Read 20 pages",
      description: "Technical or non-fiction reading before bed",
      category: "Reading",
      icon: "BookOpen",
      color: "#059669",
      measurement_type: "count",
      target_value: 20,
      unit: "pages",
      frequency: "custom",
      scheduled_days: [1, 2, 3, 4, 5],
      weekly_target_days: 5,
      start_date: start60,
      end_date: null,
      priority: "medium",
      status: "active",
      created_at: `${start60}T00:00:00.000Z`,
      updated_at: nowIso,
      reminder: {
        id: "20000000-0000-0000-0000-000000000002",
        habit_id: "10000000-0000-0000-0000-000000000002",
        user_id: DEMO_USER.id,
        reminder_time: "21:30:00",
        enabled: true,
        created_at: `${start60}T00:00:00.000Z`,
        updated_at: nowIso,
      },
    },
    {
      id: "10000000-0000-0000-0000-000000000003",
      user_id: DEMO_USER.id,
      name: "Exercise",
      description: "Strength training or zone-2 cardio",
      category: "Health & Fitness",
      icon: "Dumbbell",
      color: "#e11d48",
      measurement_type: "duration",
      target_value: 45,
      unit: "minutes",
      frequency: "custom",
      scheduled_days: [1, 2, 4, 5, 6],
      weekly_target_days: 5,
      start_date: start60,
      end_date: null,
      priority: "high",
      status: "active",
      created_at: `${start60}T00:00:00.000Z`,
      updated_at: nowIso,
      reminder: {
        id: "20000000-0000-0000-0000-000000000003",
        habit_id: "10000000-0000-0000-0000-000000000003",
        user_id: DEMO_USER.id,
        reminder_time: "07:30:00",
        enabled: true,
        created_at: `${start60}T00:00:00.000Z`,
        updated_at: nowIso,
      },
    },
    {
      id: "10000000-0000-0000-0000-000000000004",
      user_id: DEMO_USER.id,
      name: "Solve 5 coding problems",
      description: "Medium/Hard problems without hints",
      category: "Learning",
      icon: "Brain",
      color: "#0284c7",
      measurement_type: "count",
      target_value: 5,
      unit: "problems",
      frequency: "custom",
      scheduled_days: [1, 3, 5],
      weekly_target_days: 3,
      start_date: start60,
      end_date: null,
      priority: "medium",
      status: "active",
      created_at: `${start60}T00:00:00.000Z`,
      updated_at: nowIso,
      reminder: null,
    },
    {
      id: "10000000-0000-0000-0000-000000000005",
      user_id: DEMO_USER.id,
      name: "Daily Reflection",
      description: "5-minute evening review of wins and blockers",
      category: "Mindfulness",
      icon: "Compass",
      color: "#4A75F5",
      measurement_type: "boolean",
      target_value: 1,
      unit: "times",
      frequency: "daily",
      scheduled_days: [0, 1, 2, 3, 4, 5, 6],
      weekly_target_days: 7,
      start_date: start60,
      end_date: null,
      priority: "low",
      status: "active",
      created_at: `${start60}T00:00:00.000Z`,
      updated_at: nowIso,
      reminder: null,
    },
  ];

  // Deterministic historical logs for the past 59 days (leaving today partially logged/open)
  const logs: HabitLog[] = [];
  for (let offset = -59; offset <= -1; offset++) {
    const dateStr = addDaysToDateString(today, offset);
    const weekday = getWeekdayFromDateString(dateStr);
    const daySeed = Math.abs(offset);

    for (let hIdx = 0; hIdx < habits.length; hIdx++) {
      const habit = habits[hIdx];
      if (!habit.scheduled_days.includes(weekday)) continue;

      const mod = (daySeed * 7 + hIdx * 3) % 10;
      let status: HabitLog["status"] = "completed";
      let actual: number = habit.target_value;
      let skipReason: string | null = null;
      let note: string | null = null;

      if (hIdx === 0) {
        // Study DSA: mostly completed, occasional partial
        if (mod === 8) {
          status = "partial";
          actual = 2;
          note = "Wrapped up graph traversal notes";
        } else if (mod === 9 && offset < -10) {
          status = "missed";
          actual = 0;
        }
      } else if (hIdx === 1) {
        // Read 20 pages
        if (mod === 7) {
          status = "partial";
          actual = 12;
        } else if (mod === 9) {
          status = "skipped";
          actual = 0;
          skipReason = "Late work evening";
        }
      } else if (hIdx === 2) {
        // Exercise
        if (mod === 6) {
          status = "skipped";
          actual = 0;
          skipReason = "Recovery day";
        } else if (mod === 8 && offset < -5) {
          status = "missed";
          actual = 0;
        }
      } else if (hIdx === 3) {
        // Solve 5 problems: slightly lower consistency so analytics shows contrast
        if (mod >= 7) {
          status = "partial";
          actual = 3;
        } else if (mod === 5 && offset < -4) {
          status = "missed";
          actual = 0;
        }
      } else {
        // Daily Reflection
        if (mod === 9 && offset < -6) {
          status = "missed";
          actual = 0;
        }
      }

      if (status === "missed") {
        // Unlogged past scheduled days are automatically evaluated as missed by the engine
        continue;
      }

      logs.push({
        id: `30000000-0000-0000-0000-${String(daySeed).padStart(4, "0")}${String(
          hIdx
        ).padStart(8, "0")}`,
        habit_id: habit.id,
        user_id: DEMO_USER.id,
        tracking_date: dateStr,
        status,
        actual_value: actual,
        target_value_snapshot: habit.target_value,
        note,
        skip_reason: skipReason,
        created_at: `${dateStr}T20:00:00.000Z`,
        updated_at: `${dateStr}T20:00:00.000Z`,
      });
    }
  }

  return { profile, settings, habits, logs };
}
