export type MeasurementType = "boolean" | "numerical" | "duration" | "count";
export type HabitFrequency = "daily" | "weekly" | "custom";
export type HabitPriority = "low" | "medium" | "high";
export type HabitStatus = "active" | "paused" | "archived";
export type LogStatus = "completed" | "partial" | "missed" | "skipped";
export type ThemePreference = "light" | "dark" | "system";
export type AnalyticsPeriod = "daily" | "weekly" | "monthly" | "yearly";

export interface Profile {
  id: string;
  display_name: string | null;
  timezone: string;
  preferences: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export interface Habit {
  id: string;
  user_id: string;
  name: string;
  description: string | null;
  category: string;
  icon: string;
  color: string;
  measurement_type: MeasurementType;
  target_value: number;
  unit: string;
  frequency: HabitFrequency;
  scheduled_days: number[]; // 0 = Sunday .. 6 = Saturday
  weekly_target_days: number | null;
  start_date: string; // YYYY-MM-DD
  end_date: string | null; // YYYY-MM-DD
  priority: HabitPriority;
  status: HabitStatus;
  created_at: string;
  updated_at: string;
}

export interface HabitLog {
  id: string;
  habit_id: string;
  user_id: string;
  tracking_date: string; // YYYY-MM-DD
  status: LogStatus;
  actual_value: number | null;
  target_value_snapshot: number | null;
  note: string | null;
  skip_reason: string | null;
  created_at: string;
  updated_at: string;
}

export interface HabitReminder {
  id: string;
  habit_id: string;
  user_id: string;
  reminder_time: string; // HH:MM:SS
  enabled: boolean;
  created_at: string;
  updated_at: string;
}

export interface WeeklyReview {
  id: string;
  user_id: string;
  period_start: string;
  period_end: string;
  summary: Record<string, unknown>;
  created_at: string;
}

export interface UserSettings {
  id: string;
  user_id: string;
  theme: ThemePreference;
  timezone: string;
  week_starts_on: 0 | 1;
  date_format: string;
  default_analytics_period: AnalyticsPeriod;
  reminders_enabled: boolean;
  preferences: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export interface HabitWithReminder extends Habit {
  reminder?: HabitReminder | null;
}

// Tasks & Deadlines Module
export type TaskPriority = "low" | "medium" | "high" | "urgent";
export type TaskStatus =
  | "not_started"
  | "in_progress"
  | "completed"
  | "cancelled"
  | "on_hold";
export type TaskDerivedStatus = TaskStatus | "overdue";
export type TaskProgressMode = "percentage" | "subtask";
export type TaskReminderStatus = "pending" | "sent" | "cancelled";

export interface TaskCategory {
  id: string;
  user_id: string;
  name: string;
  color: string;
  created_at: string;
}

export interface Task {
  id: string;
  user_id: string;
  title: string;
  description: string | null;
  category_id: string | null;
  priority: TaskPriority;
  status: TaskStatus;
  start_at: string | null;
  deadline_at: string | null;
  original_deadline_at: string | null;
  completed_at: string | null;
  estimated_duration: number | null; // minutes
  progress_percentage: number; // 0..100
  progress_mode: TaskProgressMode;
  tags: string[];
  project_group: string | null;
  created_at: string;
  updated_at: string;
  archived_at: string | null;
}

export interface TaskSubtask {
  id: string;
  task_id: string;
  user_id: string;
  title: string;
  is_completed: boolean;
  completed_at: string | null;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface TaskReminder {
  id: string;
  task_id: string;
  user_id: string;
  reminder_at: string;
  is_enabled: boolean;
  notification_status: TaskReminderStatus;
  created_at: string;
}

export interface TaskDeadlineChange {
  id: string;
  task_id: string;
  user_id: string;
  previous_deadline_at: string | null;
  new_deadline_at: string | null;
  reason: string | null;
  created_at: string;
}

export interface TaskWithDetails extends Task {
  category?: TaskCategory | null;
  subtasks: TaskSubtask[];
  reminders: TaskReminder[];
  deadline_history?: TaskDeadlineChange[];
}
