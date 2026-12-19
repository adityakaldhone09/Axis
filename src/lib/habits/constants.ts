import {
  BookOpen,
  Brain,
  CheckCircle2,
  Clock,
  Code2,
  Coffee,
  Compass,
  Dumbbell,
  Flame,
  Heart,
  Laptop,
  Music,
  Pencil,
  Target,
  Zap,
  type LucideIcon,
} from "lucide-react";

export const HABIT_ICONS: Record<string, LucideIcon> = {
  Target,
  BookOpen,
  Code2,
  Dumbbell,
  Clock,
  Flame,
  Brain,
  Heart,
  Pencil,
  Music,
  Coffee,
  CheckCircle2,
  Laptop,
  Compass,
  Zap,
};

export const HABIT_ICON_NAMES = Object.keys(HABIT_ICONS);

export const HABIT_CATEGORIES = [
  "Learning",
  "Engineering",
  "Health & Fitness",
  "Mindfulness",
  "Reading",
  "Deep Work",
  "Creative",
  "Finance",
  "General",
] as const;

export const HABIT_COLORS = [
  { name: "Cobalt", value: "#4A75F5" },
  { name: "Slate", value: "#475569" },
  { name: "Indigo", value: "#4f46e5" },
  { name: "Emerald", value: "#059669" },
  { name: "Amber", value: "#d97706" },
  { name: "Rose", value: "#e11d48" },
  { name: "Sky", value: "#0284c7" },
  { name: "Violet", value: "#7c3aed" },
] as const;

export const WEEKDAYS = [
  { value: 0, short: "Sun", label: "Sunday" },
  { value: 1, short: "Mon", label: "Monday" },
  { value: 2, short: "Tue", label: "Tuesday" },
  { value: 3, short: "Wed", label: "Wednesday" },
  { value: 4, short: "Thu", label: "Thursday" },
  { value: 5, short: "Fri", label: "Friday" },
  { value: 6, short: "Sat", label: "Saturday" },
] as const;

export const COMMON_TIMEZONES = [
  "UTC",
  "America/New_York",
  "America/Chicago",
  "America/Denver",
  "America/Los_Angeles",
  "Europe/London",
  "Europe/Berlin",
  "Europe/Paris",
  "Asia/Kolkata",
  "Asia/Dubai",
  "Asia/Singapore",
  "Asia/Tokyo",
  "Australia/Sydney",
] as const;
