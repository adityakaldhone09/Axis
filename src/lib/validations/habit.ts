import { z } from "zod";

export const habitFormSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, "Habit name is required")
      .max(120, "Habit name must be 120 characters or fewer"),
    description: z.string().trim().max(500).optional().nullable(),
    category: z.string().trim().min(1).max(50),
    icon: z.string().trim().min(1).max(40),
    color: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Invalid hex color"),
    measurement_type: z.enum(["boolean", "numerical", "duration", "count"]),
    target_value: z.coerce
      .number()
      .positive("Target must be greater than 0")
      .max(100000),
    unit: z.string().trim().min(1, "Unit is required").max(30),
    frequency: z.enum(["daily", "weekly", "custom"]),
    scheduled_days: z
      .array(z.number().int().min(0).max(6))
      .min(1, "Select at least one scheduled day"),
    weekly_target_days: z.coerce
      .number()
      .int()
      .min(1)
      .max(7)
      .optional()
      .nullable(),
    start_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid start date"),
    end_date: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid end date")
      .optional()
      .nullable()
      .or(z.literal("")),
    priority: z.enum(["low", "medium", "high"]),
    status: z.enum(["active", "paused", "archived"]).default("active"),
    reminder_time: z
      .string()
      .regex(/^([01]\d|2[0-3]):([0-5]\d)$/, "Use HH:MM format")
      .optional()
      .nullable()
      .or(z.literal("")),
    reminder_enabled: z.boolean().optional().default(false),
  })
  .refine(
    (data) => {
      if (!data.end_date) return true;
      return data.end_date >= data.start_date;
    },
    {
      message: "End date must be on or after start date",
      path: ["end_date"],
    }
  );

export type HabitFormValues = z.infer<typeof habitFormSchema>;

export const habitLogSchema = z.object({
  habit_id: z.string().uuid(),
  tracking_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  status: z.enum(["completed", "partial", "missed", "skipped"]),
  actual_value: z.coerce.number().min(0).max(100000).optional().nullable(),
  target_value_snapshot: z.coerce.number().positive().optional().nullable(),
  note: z.string().trim().max(500).optional().nullable(),
  skip_reason: z.string().trim().max(240).optional().nullable(),
});

export type HabitLogInput = z.infer<typeof habitLogSchema>;

export const userSettingsSchema = z.object({
  display_name: z.string().trim().max(80).optional().nullable(),
  theme: z.enum(["light", "dark", "system"]),
  timezone: z.string().min(1),
  week_starts_on: z.union([z.literal(0), z.literal(1)]),
  date_format: z.string().min(1).max(30),
  default_analytics_period: z.enum(["daily", "weekly", "monthly", "yearly"]),
  reminders_enabled: z.boolean(),
});

export type UserSettingsInput = z.infer<typeof userSettingsSchema>;
