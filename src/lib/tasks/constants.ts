import type { TaskPriority, TaskStatus } from "@/types/database";

export const DEFAULT_TASK_CATEGORIES = [
  { name: "Academic", color: "#4f46e5" },
  { name: "Coding", color: "#0284c7" },
  { name: "Projects", color: "#4A75F5" },
  { name: "Research", color: "#7c3aed" },
  { name: "Personal", color: "#059669" },
  { name: "Career", color: "#d97706" },
  { name: "Other", color: "#64748b" },
] as const;

export const TASK_PRIORITY_META: Record<
  TaskPriority,
  { label: string; rank: number; badgeVariant: "muted" | "outline" | "warning" | "destructive" }
> = {
  low: { label: "Low", rank: 1, badgeVariant: "muted" },
  medium: { label: "Medium", rank: 2, badgeVariant: "outline" },
  high: { label: "High", rank: 3, badgeVariant: "warning" },
  urgent: { label: "Urgent", rank: 4, badgeVariant: "destructive" },
};

export const TASK_STATUS_META: Record<
  TaskStatus | "overdue",
  {
    label: string;
    badgeVariant: "muted" | "outline" | "success" | "warning" | "destructive";
  }
> = {
  not_started: { label: "Not Started", badgeVariant: "muted" },
  in_progress: { label: "In Progress", badgeVariant: "warning" },
  completed: { label: "Completed", badgeVariant: "success" },
  overdue: { label: "Overdue", badgeVariant: "destructive" },
  cancelled: { label: "Cancelled", badgeVariant: "muted" },
  on_hold: { label: "On Hold", badgeVariant: "outline" },
};

export const REMINDER_PRESETS = [
  { value: "none", label: "No reminder", minutesBefore: null },
  { value: "15m", label: "15 minutes before", minutesBefore: 15 },
  { value: "1h", label: "1 hour before", minutesBefore: 60 },
  { value: "1d", label: "1 day before", minutesBefore: 1440 },
] as const;
