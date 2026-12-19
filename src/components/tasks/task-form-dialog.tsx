"use client";

import * as React from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, MessageSquareText, Plus, X } from "lucide-react";
import { toast } from "sonner";
import { taskFormSchema, type TaskFormValues } from "@/lib/validations/task";
import {
  extractDateKeyFromIso,
  resolveDeadlinePresetDate,
  type DeadlinePreset,
} from "@/lib/tasks/deadlines";
import { REMINDER_PRESETS } from "@/lib/tasks/constants";
import { createTaskAction, updateTaskAction } from "@/app/actions/tasks";
import type { TaskCategory, TaskWithDetails } from "@/types/database";
import {
  Dialog,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select } from "@/components/ui/select";

interface TaskFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  task?: TaskWithDetails | null;
  categories: TaskCategory[];
  today: string;
  timezone: string;
  weekStartsOn?: 0 | 1;
}

export function TaskFormDialog({
  open,
  onOpenChange,
  task,
  categories,
  today,
  timezone,
  weekStartsOn = 1,
}: TaskFormDialogProps) {
  const isEditing = Boolean(task);
  const [nlPrompt, setNlPrompt] = React.useState("");
  const [parsing, setParsing] = React.useState(false);
  const [parseSource, setParseSource] = React.useState<"gemini" | "fallback" | null>(null);
  const [subtaskDraft, setSubtaskDraft] = React.useState("");
  const [tagsText, setTagsText] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);

  const form = useForm<TaskFormValues>({
    resolver: zodResolver(taskFormSchema) as never,
    defaultValues: {
      title: "",
      description: "",
      category_id: "",
      priority: "medium",
      status: "not_started",
      start_date: today,
      deadline_date: "",
      deadline_time: "",
      estimated_duration: null,
      progress_percentage: 0,
      progress_mode: "percentage",
      tags: [],
      project_group: "",
      subtasks: [],
      reminder_offset: "none",
      deadline_change_reason: "",
    },
  });

  React.useEffect(() => {
    if (!open) return;
    setNlPrompt("");
    setParseSource(null);
    setSubtaskDraft("");
    const deadlineDate = extractDateKeyFromIso(task?.deadline_at, timezone) ?? "";
    const timeMatch = task?.deadline_at?.match(/T(\d{2}:\d{2})/);
    const deadlineTime = timeMatch && timeMatch[1] !== "23:59" ? timeMatch[1] : "";
    const startDate = extractDateKeyFromIso(task?.start_at, timezone) ?? today;
    setTagsText(task?.tags?.join(", ") ?? "");

    form.reset({
      title: task?.title ?? "",
      description: task?.description ?? "",
      category_id: task?.category_id ?? "",
      priority: task?.priority ?? "medium",
      status: task?.status ?? "not_started",
      start_date: startDate,
      deadline_date: deadlineDate,
      deadline_time: deadlineTime,
      estimated_duration: task?.estimated_duration ?? null,
      progress_percentage: task?.progress_percentage ?? 0,
      progress_mode: task?.progress_mode ?? "percentage",
      tags: task?.tags ?? [],
      project_group: task?.project_group ?? "",
      subtasks: task?.subtasks?.map((s) => s.title) ?? [],
      reminder_offset: "none",
      deadline_change_reason: "",
    });
  }, [open, task, today, timezone, form]);

  const progressMode = form.watch("progress_mode");
  const subtasks = form.watch("subtasks") ?? [];

  const applyPreset = (preset: DeadlinePreset) => {
    const dateStr = resolveDeadlinePresetDate(preset, timezone, weekStartsOn);
    form.setValue("deadline_date", dateStr);
  };

  const handleParse = async () => {
    if (nlPrompt.trim().length < 3) {
      toast.error("Describe your task first.");
      return;
    }
    setParsing(true);
    try {
      const res = await fetch("/api/ai/parse-task", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: nlPrompt, timezone }),
      });
      const json = await res.json();
      if (!res.ok || !json.draft) {
        toast.error(json.error || "Could not parse task description.");
        return;
      }
      const d = json.draft;
      form.setValue("title", d.title);
      form.setValue("description", d.description ?? "");
      form.setValue("priority", d.priority);
      form.setValue("start_date", d.start_date);
      form.setValue("deadline_date", d.deadline_date ?? "");
      form.setValue("deadline_time", d.deadline_time ?? "");
      form.setValue("estimated_duration", d.estimated_duration);
      form.setValue("reminder_offset", d.reminder_offset);
      if (d.subtasks?.length > 0) {
        form.setValue("subtasks", d.subtasks);
        form.setValue("progress_mode", "subtask");
      }
      const matchedCat = categories.find(
        (c) => c.name.toLowerCase() === String(d.category_name).toLowerCase()
      );
      if (matchedCat) form.setValue("category_id", matchedCat.id);
      setParseSource(d.source);
      toast.success("Preview ready. Review and edit before saving.");
    } catch {
      toast.error("Failed to parse task.");
    } finally {
      setParsing(false);
    }
  };

  const addSubtask = () => {
    const t = subtaskDraft.trim();
    if (!t) return;
    form.setValue("subtasks", [...subtasks, t]);
    form.setValue("progress_mode", "subtask");
    setSubtaskDraft("");
  };

  const removeSubtask = (idx: number) => {
    const next = subtasks.filter((_, i) => i !== idx);
    form.setValue("subtasks", next);
  };

  const onSubmit = async (values: TaskFormValues) => {
    setSubmitting(true);
    const parsedTags = tagsText
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);
    const payload: TaskFormValues = { ...values, tags: parsedTags };

    const res =
      isEditing && task
        ? await updateTaskAction(task.id, payload)
        : await createTaskAction(payload);
    setSubmitting(false);

    if (res.error) {
      toast.error(res.error);
      return;
    }
    toast.success(isEditing ? "Task updated" : "Task created");
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogHeader>
        <DialogTitle>{isEditing ? "Edit task" : "Add task"}</DialogTitle>
        <DialogDescription>
          {isEditing
            ? "Deadline modifications are automatically preserved in task history."
            : "Create a task with a specific deadline manually or via natural language."}
        </DialogDescription>
      </DialogHeader>

      {!isEditing && (
        <div className="mb-4 rounded-md border border-border bg-secondary/40 p-3 space-y-2">
          <div className="flex items-center justify-between">
            <Label htmlFor="nl-task-input" className="flex items-center gap-1.5">
              <MessageSquareText className="h-3.5 w-3.5 text-[#4A75F5]" />
              AI natural-language fill
            </Label>
            {parseSource && (
              <span className="text-[11px] text-muted-foreground">
                {parseSource === "gemini" ? "Extracted via Gemini" : "Extracted locally"}
              </span>
            )}
          </div>
          <div className="flex gap-2">
            <Input
              id="nl-task-input"
              placeholder="e.g., Submit research paper on 15 January at 5 PM"
              value={nlPrompt}
              onChange={(e) => setNlPrompt(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  handleParse();
                }
              }}
            />
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={handleParse}
              disabled={parsing}
            >
              {parsing ? <Loader2 className="h-4 w-4 animate-spin" /> : "Parse"}
            </Button>
          </div>
        </div>
      )}

      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="task-title">Task title</Label>
          <Input
            id="task-title"
            placeholder="e.g., Complete DSA assignment"
            {...form.register("title")}
          />
          {form.formState.errors.title && (
            <p className="text-xs text-destructive">
              {form.formState.errors.title.message}
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="task-desc">Description (optional)</Label>
          <Textarea
            id="task-desc"
            rows={2}
            placeholder="Details, deliverables, or acceptance criteria..."
            {...form.register("description")}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="space-y-1.5">
            <Label htmlFor="task-category">Category</Label>
            <Select id="task-category" {...form.register("category_id")}>
              <option value="">Uncategorized</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="task-priority">Priority</Label>
            <Select id="task-priority" {...form.register("priority")}>
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
              <option value="urgent">Urgent</option>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="task-status">Status</Label>
            <Select id="task-status" {...form.register("status")}>
              <option value="not_started">Not Started</option>
              <option value="in_progress">In Progress</option>
              <option value="completed">Completed</option>
              <option value="on_hold">On Hold</option>
              <option value="cancelled">Cancelled</option>
            </Select>
          </div>
        </div>

        {/* Deadline Presets + Inputs */}
        <div className="space-y-2">
          <Label>Deadline</Label>
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                ["today", "Today"],
                ["tomorrow", "Tomorrow"],
                ["end_of_week", "End of week"],
                ["end_of_month", "End of month"],
                ["end_of_next_month", "Next month-end"],
              ] as const
            ).map(([key, label]) => (
              <Button
                key={key}
                type="button"
                variant="outline"
                size="sm"
                className="h-7 text-[11px]"
                onClick={() => applyPreset(key)}
              >
                {label}
              </Button>
            ))}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1">
              <Label htmlFor="task-start" className="text-[11px] text-muted-foreground">
                Start date
              </Label>
              <Input id="task-start" type="date" {...form.register("start_date")} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="task-deadline" className="text-[11px] text-muted-foreground">
                Deadline date
              </Label>
              <Input
                id="task-deadline"
                type="date"
                {...form.register("deadline_date")}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="task-time" className="text-[11px] text-muted-foreground">
                Time (optional)
              </Label>
              <Input
                id="task-time"
                type="time"
                {...form.register("deadline_time")}
              />
            </div>
          </div>
        </div>

        {isEditing && (
          <div className="space-y-1.5">
            <Label htmlFor="deadline-reason">Deadline change reason (optional)</Label>
            <Input
              id="deadline-reason"
              placeholder="Recorded in deadline history if date changed"
              {...form.register("deadline_change_reason")}
            />
          </div>
        )}

        {/* Progress Mode */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="space-y-1.5">
            <Label htmlFor="progress-mode">Progress mode</Label>
            <Select id="progress-mode" {...form.register("progress_mode")}>
              <option value="percentage">Percentage</option>
              <option value="subtask">Subtasks</option>
            </Select>
          </div>
          {progressMode === "percentage" && (
            <div className="space-y-1.5">
              <Label htmlFor="progress-pct">Progress (%)</Label>
              <Input
                id="progress-pct"
                type="number"
                min={0}
                max={100}
                {...form.register("progress_percentage")}
              />
            </div>
          )}
          <div className="space-y-1.5">
            <Label htmlFor="est-duration">Est. duration (mins)</Label>
            <Input
              id="est-duration"
              type="number"
              min={0}
              placeholder="e.g., 90"
              {...form.register("estimated_duration")}
            />
          </div>
        </div>

        {/* Subtasks Editor (for new tasks) */}
        {!isEditing && (
          <div className="space-y-2">
            <Label>Subtasks (optional)</Label>
            <div className="flex gap-2">
              <Input
                placeholder="Add a subtask..."
                value={subtaskDraft}
                onChange={(e) => setSubtaskDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addSubtask();
                  }
                }}
              />
              <Button type="button" variant="outline" size="sm" onClick={addSubtask}>
                <Plus className="h-4 w-4" />
              </Button>
            </div>
            {subtasks.length > 0 && (
              <ul className="space-y-1">
                {subtasks.map((st, idx) => (
                  <li
                    key={idx}
                    className="flex items-center justify-between rounded-md border border-border px-2.5 py-1.5 text-xs"
                  >
                    <span>{st}</span>
                    <button
                      type="button"
                      onClick={() => removeSubtask(idx)}
                      className="text-muted-foreground hover:text-destructive cursor-pointer"
                      aria-label={`Remove subtask ${st}`}
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {/* Tags, Project, Reminder */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="space-y-1.5">
            <Label htmlFor="task-tags">Tags (comma-separated)</Label>
            <Input
              id="task-tags"
              placeholder="dsa, urgent"
              value={tagsText}
              onChange={(e) => setTagsText(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="task-project">Project group</Label>
            <Input
              id="task-project"
              placeholder="e.g., Semester 5"
              {...form.register("project_group")}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="task-reminder">Reminder</Label>
            <Select id="task-reminder" {...form.register("reminder_offset")}>
              {REMINDER_PRESETS.map((r) => (
                <option key={r.value} value={r.value}>
                  {r.label}
                </option>
              ))}
            </Select>
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </Button>
          <Button type="submit" disabled={submitting}>
            {submitting ? "Saving..." : isEditing ? "Save changes" : "Save task"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
