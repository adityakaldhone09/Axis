import { describe, it, expect } from "vitest";
import {
  resolveDeadlinePresetDate,
  isTaskOverdue,
  getTaskDisplayStatus,
  computeSubtaskProgress,
  getEffectiveTaskProgress,
  computeTaskAnalytics,
} from "../deadlines";
import type { TaskSubtask, TaskWithDetails } from "@/types/database";

describe("Tasks Deadline Engine", () => {
  it("computes month-end dynamically for December and February (leap & non-leap)", () => {
    expect(
      resolveDeadlinePresetDate("end_of_month", "UTC", 1, new Date("2026-12-10T10:00:00Z"))
    ).toBe("2026-12-31");

    expect(
      resolveDeadlinePresetDate("end_of_month", "UTC", 1, new Date("2024-02-05T10:00:00Z"))
    ).toBe("2024-02-29");

    expect(
      resolveDeadlinePresetDate("end_of_month", "UTC", 1, new Date("2026-02-05T10:00:00Z"))
    ).toBe("2026-02-28");

    expect(
      resolveDeadlinePresetDate("end_of_next_month", "UTC", 1, new Date("2024-01-15T10:00:00Z"))
    ).toBe("2024-02-29");
  });

  it("derives overdue dynamically and never marks completed tasks overdue", () => {
    const now = new Date("2026-12-20T12:00:00Z");

    expect(
      isTaskOverdue(
        { status: "in_progress", deadline_at: "2026-12-19T23:59:00Z", archived_at: null },
        now
      )
    ).toBe(true);
    expect(
      getTaskDisplayStatus(
        { status: "in_progress", deadline_at: "2026-12-19T23:59:00Z", archived_at: null },
        now
      )
    ).toBe("overdue");

    // Completed task must NEVER become overdue
    expect(
      isTaskOverdue(
        { status: "completed", deadline_at: "2026-12-19T23:59:00Z", archived_at: null },
        now
      )
    ).toBe(false);
    expect(
      getTaskDisplayStatus(
        { status: "completed", deadline_at: "2026-12-19T23:59:00Z", archived_at: null },
        now
      )
    ).toBe("completed");
  });

  it("computes subtask-based progress without conflicting with manual percentage", () => {
    const subtasks: TaskSubtask[] = [
      { id: "1", task_id: "t1", user_id: "u1", title: "A", is_completed: true, completed_at: null, sort_order: 0, created_at: "", updated_at: "" },
      { id: "2", task_id: "t1", user_id: "u1", title: "B", is_completed: true, completed_at: null, sort_order: 1, created_at: "", updated_at: "" },
      { id: "3", task_id: "t1", user_id: "u1", title: "C", is_completed: false, completed_at: null, sort_order: 2, created_at: "", updated_at: "" },
      { id: "4", task_id: "t1", user_id: "u1", title: "D", is_completed: false, completed_at: null, sort_order: 3, created_at: "", updated_at: "" },
    ];
    expect(computeSubtaskProgress(subtasks)).toBe(50);
    expect(
      getEffectiveTaskProgress(
        { progress_mode: "subtask", progress_percentage: 90, status: "in_progress" },
        subtasks
      )
    ).toBe(50);
    expect(
      getEffectiveTaskProgress(
        { progress_mode: "percentage", progress_percentage: 65, status: "in_progress" },
        subtasks
      )
    ).toBe(65);
  });

  it("differentiates on-time vs late completions in analytics", () => {
    const tasks: TaskWithDetails[] = [
      {
        id: "t1",
        user_id: "u1",
        title: "On-time task",
        description: null,
        category_id: null,
        priority: "high",
        status: "completed",
        start_at: null,
        deadline_at: "2026-12-10T23:59:00Z",
        original_deadline_at: "2026-12-10T23:59:00Z",
        completed_at: "2026-12-10T18:00:00Z",
        estimated_duration: 60,
        progress_percentage: 100,
        progress_mode: "percentage",
        tags: [],
        project_group: null,
        created_at: "2026-12-08T18:00:00Z",
        updated_at: "2026-12-10T18:00:00Z",
        archived_at: null,
        subtasks: [],
        reminders: [],
      },
      {
        id: "t2",
        user_id: "u1",
        title: "Late task",
        description: null,
        category_id: null,
        priority: "urgent",
        status: "completed",
        start_at: null,
        deadline_at: "2026-12-10T12:00:00Z",
        original_deadline_at: "2026-12-10T12:00:00Z",
        completed_at: "2026-12-11T12:00:00Z",
        estimated_duration: 120,
        progress_percentage: 100,
        progress_mode: "percentage",
        tags: [],
        project_group: null,
        created_at: "2026-12-09T12:00:00Z",
        updated_at: "2026-12-11T12:00:00Z",
        archived_at: null,
        subtasks: [],
        reminders: [],
      },
    ];

    const summary = computeTaskAnalytics(
      tasks,
      "2026-12-01",
      "2026-12-31",
      "UTC",
      new Date("2026-12-20T00:00:00Z")
    );
    expect(summary.totalCreated).toBe(2);
    expect(summary.totalCompleted).toBe(2);
    expect(summary.onTimeCompleted).toBe(1);
    expect(summary.lateCompleted).toBe(1);
    expect(summary.onTimeRate).toBe(50);
    expect(summary.avgDelayHours).toBe(24);
  });
});
