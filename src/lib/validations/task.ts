import { z } from "zod";

export const taskFormSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Task title is required")
    .max(200, "Task title must be 200 characters or fewer"),
  description: z.string().trim().max(1000).optional().nullable(),
  category_id: z.string().optional().nullable().or(z.literal("")),
  priority: z.enum(["low", "medium", "high", "urgent"]).default("medium"),
  status: z
    .enum(["not_started", "in_progress", "completed", "cancelled", "on_hold"])
    .default("not_started"),
  start_date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional()
    .nullable()
    .or(z.literal("")),
  deadline_date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional()
    .nullable()
    .or(z.literal("")),
  deadline_time: z
    .string()
    .regex(/^([01]\d|2[0-3]):([0-5]\d)$/)
    .optional()
    .nullable()
    .or(z.literal("")),
  estimated_duration: z.coerce
    .number()
    .int()
    .min(0)
    .max(100000)
    .optional()
    .nullable(),
  progress_percentage: z.coerce.number().min(0).max(100).default(0),
  progress_mode: z.enum(["percentage", "subtask"]).default("percentage"),
  tags: z.array(z.string().trim().min(1).max(30)).optional().default([]),
  project_group: z.string().trim().max(80).optional().nullable(),
  subtasks: z.array(z.string().trim().min(1).max(200)).optional().default([]),
  reminder_offset: z.enum(["none", "15m", "1h", "1d"]).optional().default("none"),
  deadline_change_reason: z.string().trim().max(240).optional().nullable(),
});

export type TaskFormValues = z.infer<typeof taskFormSchema>;

export const taskCategorySchema = z.object({
  name: z.string().trim().min(1, "Category name is required").max(60),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Invalid color"),
});
