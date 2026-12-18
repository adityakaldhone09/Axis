import type { HabitFrequency, MeasurementType } from "@/types/database";
import { getTodayInTimezone } from "@/lib/date/timezone";

export interface ParsedHabitDraft {
  name: string;
  description: string;
  category: string;
  icon: string;
  color: string;
  measurement_type: MeasurementType;
  target_value: number;
  unit: string;
  frequency: HabitFrequency;
  scheduled_days: number[];
  weekly_target_days: number | null;
  start_date: string;
  priority: "low" | "medium" | "high";
  reminder_time: string | null;
  source: "gemini" | "fallback";
}

const WEEKDAY_MAP: Record<string, number> = {
  sunday: 0,
  sun: 0,
  monday: 1,
  mon: 1,
  tuesday: 2,
  tue: 2,
  tues: 2,
  wednesday: 3,
  wed: 3,
  thursday: 4,
  thu: 4,
  thur: 4,
  thurs: 4,
  friday: 5,
  fri: 5,
  saturday: 6,
  sat: 6,
};

export function fallbackParseHabit(
  prompt: string,
  timezone: string = "UTC"
): ParsedHabitDraft {
  const raw = prompt.trim();
  const lower = raw.toLowerCase();

  // Extract measurement type, target, and unit
  let measurement_type: MeasurementType = "boolean";
  let target_value = 1;
  let unit = "times";

  const durationMatch = lower.match(
    /(\d+(?:\.\d+)?)\s*(hours?|hrs?|hr|minutes?|mins?|min)\b/
  );
  const countMatch = lower.match(
    /(\d+(?:\.\d+)?)\s*(pages?|problems?|questions?|reps?|sets?|km|kilometers?|kilometres?|miles?|chapters?|glasses?|liters?|litres?)\b/
  );

  if (durationMatch) {
    const val = parseFloat(durationMatch[1]);
    const u = durationMatch[2];
    if (u.startsWith("h")) {
      measurement_type = "duration";
      target_value = val;
      unit = val === 1 ? "hour" : "hours";
    } else {
      measurement_type = "duration";
      target_value = val;
      unit = val === 1 ? "minute" : "minutes";
    }
  } else if (countMatch) {
    const val = parseFloat(countMatch[1]);
    const u = countMatch[2];
    measurement_type = u.startsWith("km") || u.startsWith("kilo") || u.startsWith("mile") || u.startsWith("lit")
      ? "numerical"
      : "count";
    target_value = val;
    unit = u;
  }

  // Extract schedule & frequency
  let frequency: HabitFrequency = "daily";
  let scheduled_days: number[] = [0, 1, 2, 3, 4, 5, 6];
  let weekly_target_days: number | null = null;

  const foundDays = new Set<number>();
  for (const [token, dayNum] of Object.entries(WEEKDAY_MAP)) {
    const regex = new RegExp(`\\b${token}\\b`, "i");
    if (regex.test(lower)) {
      foundDays.add(dayNum);
    }
  }

  if (foundDays.size > 0) {
    frequency = "custom";
    scheduled_days = Array.from(foundDays).sort((a, b) => a - b);
    weekly_target_days = scheduled_days.length;
  } else if (/\bweekdays?\b/i.test(lower)) {
    frequency = "custom";
    scheduled_days = [1, 2, 3, 4, 5];
    weekly_target_days = 5;
  } else if (/\bweekends?\b/i.test(lower)) {
    frequency = "custom";
    scheduled_days = [0, 6];
    weekly_target_days = 2;
  } else {
    const daysPerWeekMatch = lower.match(
      /\b(one|two|three|four|five|six|seven|\d)\s*days?\s*(?:a|per)\s*week\b/
    );
    if (daysPerWeekMatch) {
      const wordToNum: Record<string, number> = {
        one: 1,
        two: 2,
        three: 3,
        four: 4,
        five: 5,
        six: 6,
        seven: 7,
      };
      const n =
        wordToNum[daysPerWeekMatch[1]] ?? parseInt(daysPerWeekMatch[1], 10);
      const count = Math.min(7, Math.max(1, n || 5));
      frequency = "weekly";
      weekly_target_days = count;
      scheduled_days = [1, 2, 3, 4, 5, 6, 0].slice(0, count).sort((a, b) => a - b);
    }
  }

  // Extract category, icon, color, and suggested reminder
  let category = "General";
  let icon = "Target";
  let color = "#0d9488";
  let reminder_time: string | null = "09:00";

  if (/\b(dsa|code|coding|program|build|project|react|system design|leetcode)\b/i.test(lower)) {
    category = "Engineering";
    icon = "Code2";
    color = "#4f46e5";
    reminder_time = "19:00";
  } else if (/\b(study|learn|course|lecture|math|notes)\b/i.test(lower)) {
    category = "Learning";
    icon = "Brain";
    color = "#0284c7";
    reminder_time = "18:00";
  } else if (/\b(read|book|pages?|chapter)\b/i.test(lower)) {
    category = "Reading";
    icon = "BookOpen";
    color = "#059669";
    reminder_time = "21:00";
  } else if (/\b(exercise|workout|gym|run|jog|walk|yoga|stretch)\b/i.test(lower)) {
    category = "Health & Fitness";
    icon = "Dumbbell";
    color = "#e11d48";
    reminder_time = "07:30";
  } else if (/\b(meditat|journal|breathe|mindful)\b/i.test(lower)) {
    category = "Mindfulness";
    icon = "Compass";
    color = "#7c3aed";
    reminder_time = "08:00";
  }

  // Clean up habit name
  let cleanedName = raw
    .replace(/^(i want to|i'd like to|want to|need to|plan to)\s+/i, "")
    .replace(/\s+(every\s+day|daily|on\s+weekdays|on\s+weekends|every\s+(monday|tuesday|wednesday|thursday|friday|saturday|sunday|mon|tue|wed|thu|fri|sat|sun).*)$/i, "")
    .replace(/,?\s*(one|two|three|four|five|six|seven|\d)\s*days?\s*(a|per)\s*week.*$/i, "")
    .trim();

  if (!cleanedName) {
    cleanedName = raw.slice(0, 80);
  }
  cleanedName = cleanedName.charAt(0).toUpperCase() + cleanedName.slice(1);

  return {
    name: cleanedName.slice(0, 120),
    description: raw,
    category,
    icon,
    color,
    measurement_type,
    target_value,
    unit,
    frequency,
    scheduled_days,
    weekly_target_days,
    start_date: getTodayInTimezone(timezone),
    priority: "medium",
    reminder_time,
    source: "fallback",
  };
}
