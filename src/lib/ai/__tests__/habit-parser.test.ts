import { describe, it, expect } from "vitest";
import { fallbackParseHabit } from "../habit-parser";

describe("Natural-Language Habit Parser Fallback", () => {
  it("extracts duration, category, and daily schedule", () => {
    const res = fallbackParseHabit("I want to study DSA for 3 hours every day");
    expect(res.measurement_type).toBe("duration");
    expect(res.target_value).toBe(3);
    expect(res.unit).toBe("hours");
    expect(res.category).toBe("Engineering");
    expect(res.scheduled_days).toEqual([0, 1, 2, 3, 4, 5, 6]);
  });

  it("extracts pages and weekdays schedule", () => {
    const res = fallbackParseHabit("Read 15 pages on weekdays");
    expect(res.measurement_type).toBe("count");
    expect(res.target_value).toBe(15);
    expect(res.unit).toBe("pages");
    expect(res.category).toBe("Reading");
    expect(res.scheduled_days).toEqual([1, 2, 3, 4, 5]);
  });

  it("extracts specific weekdays", () => {
    const res = fallbackParseHabit("Practice coding every Monday, Wednesday and Friday");
    expect(res.frequency).toBe("custom");
    expect(res.scheduled_days).toEqual([1, 3, 5]);
    expect(res.category).toBe("Engineering");
  });

  it("extracts N days a week", () => {
    const res = fallbackParseHabit("Exercise for 45 minutes, five days a week");
    expect(res.measurement_type).toBe("duration");
    expect(res.target_value).toBe(45);
    expect(res.unit).toBe("minutes");
    expect(res.frequency).toBe("weekly");
    expect(res.weekly_target_days).toBe(5);
    expect(res.scheduled_days).toHaveLength(5);
  });
});
