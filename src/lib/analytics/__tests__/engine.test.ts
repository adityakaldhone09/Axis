import { describe, it, expect } from "vitest";
import {
  evaluateOccurrences,
  computeOverallPerformance,
  computeHabitStreaks,
  calculateMeasurableProgress,
} from "../engine";
import { isLeapYear } from "@/lib/date/timezone";
import type { Habit, HabitLog } from "@/types/database";

const baseHabit: Habit = {
  id: "h1",
  user_id: "u1",
  name: "Study DSA",
  description: "Algorithms practice",
  category: "Learning",
  icon: "Code2",
  color: "#4A75F5",
  measurement_type: "numerical",
  target_value: 3,
  unit: "hours",
  frequency: "custom",
  scheduled_days: [1, 3, 5], // Mon, Wed, Fri
  weekly_target_days: 3,
  start_date: "2026-02-02", // Monday
  end_date: null,
  priority: "high",
  status: "active",
  created_at: "2026-02-01T00:00:00Z",
  updated_at: "2026-02-01T00:00:00Z",
};

function makeLog(
  date: string,
  status: HabitLog["status"],
  actual: number | null = null,
  habitId = "h1"
): HabitLog {
  return {
    id: `log-${date}`,
    habit_id: habitId,
    user_id: "u1",
    tracking_date: date,
    status,
    actual_value: actual,
    target_value_snapshot: 3,
    note: null,
    skip_reason: null,
    created_at: `${date}T12:00:00Z`,
    updated_at: `${date}T12:00:00Z`,
  };
}

describe("Analytics Engine", () => {
  it("excludes rest days and future dates from scheduled occurrences", () => {
    // 2026-02-02 (Mon) to 2026-02-08 (Sun), with today = 2026-02-06 (Fri)
    // Scheduled days: Mon (02), Wed (04), Fri (06). Future Sat/Sun ignored.
    const logs = [
      makeLog("2026-02-02", "completed", 3),
      makeLog("2026-02-04", "partial", 2),
    ];

    const occs = evaluateOccurrences(
      [baseHabit],
      logs,
      "2026-02-01", // before start_date (should not penalize)
      "2026-02-10", // extends into future
      "2026-02-06"
    );

    expect(occs).toHaveLength(3);
    expect(occs.map((o) => [o.date, o.status])).toEqual([
      ["2026-02-02", "completed"],
      ["2026-02-04", "partial"],
      ["2026-02-06", "pending"], // today unlogged is pending, not missed
    ]);

    const summary = computeOverallPerformance(occs);
    expect(summary.totalScheduled).toBe(3);
    expect(summary.completed).toBe(1);
    expect(summary.partial).toBe(1);
    expect(summary.pending).toBe(1);
    expect(summary.missed).toBe(0);
  });

  it("computes streaks across rest days and intentional skips", () => {
    const logs = [
      makeLog("2026-02-02", "completed", 3), // Mon
      makeLog("2026-02-04", "completed", 3), // Wed
      makeLog("2026-02-06", "skipped", null), // Fri (intentional skip)
      makeLog("2026-02-09", "completed", 3), // Mon
    ];

    const streaks = computeHabitStreaks(baseHabit, logs, "2026-02-11"); // Wed (today, unlogged)
    expect(streaks.currentStreak).toBe(3);
    expect(streaks.longestStreak).toBe(3);
  });

  it("does not generate missed occurrences for paused habits", () => {
    const pausedHabit: Habit = { ...baseHabit, status: "paused" };
    const logs = [makeLog("2026-02-02", "completed", 3)];

    const occs = evaluateOccurrences(
      [pausedHabit],
      logs,
      "2026-02-02",
      "2026-02-09",
      "2026-02-09"
    );

    expect(occs).toHaveLength(1);
    expect(occs[0].date).toBe("2026-02-02");
  });

  it("caps standard progress at 100% and tracks overachievement separately", () => {
    const log = makeLog("2026-02-02", "completed", 4.5);
    const res = calculateMeasurableProgress(baseHabit, log);
    expect(res.progressPercent).toBe(100);
    expect(res.rawProgressPercent).toBe(150);
    expect(res.overachieved).toBe(true);
  });

  it("handles leap years accurately", () => {
    expect(isLeapYear(2024)).toBe(true);
    expect(isLeapYear(2026)).toBe(false);
    expect(isLeapYear(2000)).toBe(true);
    expect(isLeapYear(1900)).toBe(false);
  });
});
