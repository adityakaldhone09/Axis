"use client";

import * as React from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { MessageSquareText, Loader2 } from "lucide-react";
import { toast } from "sonner";
import {
  habitFormSchema,
  type HabitFormValues,
} from "@/lib/validations/habit";
import {
  HABIT_CATEGORIES,
  HABIT_COLORS,
  HABIT_ICON_NAMES,
  WEEKDAYS,
} from "@/lib/habits/constants";
import { createHabitAction, updateHabitAction } from "@/app/actions/habits";
import type { HabitWithReminder } from "@/types/database";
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
import { Switch } from "@/components/ui/switch";
import { HabitIcon } from "@/components/habits/habit-icon";
import { cn } from "@/lib/utils";

interface HabitFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  habit?: HabitWithReminder | null;
  today: string;
  timezone: string;
}

export function HabitFormDialog({
  open,
  onOpenChange,
  habit,
  today,
  timezone,
}: HabitFormDialogProps) {
  const isEditing = Boolean(habit);
  const [nlPrompt, setNlPrompt] = React.useState("");
  const [parsing, setParsing] = React.useState(false);
  const [parseSource, setParseSource] = React.useState<"gemini" | "fallback" | null>(null);
  const [submitting, setSubmitting] = React.useState(false);

  const form = useForm<HabitFormValues>({
    resolver: zodResolver(habitFormSchema) as never,
    defaultValues: {
      name: habit?.name ?? "",
      description: habit?.description ?? "",
      category: habit?.category ?? "General",
      icon: habit?.icon ?? "Target",
      color: habit?.color ?? "#4A75F5",
      measurement_type: habit?.measurement_type ?? "boolean",
      target_value: habit?.target_value ?? 1,
      unit: habit?.unit ?? "times",
      frequency: habit?.frequency ?? "daily",
      scheduled_days: habit?.scheduled_days ?? [0, 1, 2, 3, 4, 5, 6],
      weekly_target_days: habit?.weekly_target_days ?? null,
      start_date: habit?.start_date ?? today,
      end_date: habit?.end_date ?? "",
      priority: habit?.priority ?? "medium",
      status: habit?.status ?? "active",
      reminder_time: habit?.reminder?.reminder_time?.slice(0, 5) ?? "",
      reminder_enabled: habit?.reminder?.enabled ?? false,
    },
  });

  React.useEffect(() => {
    if (open) {
      setParseSource(null);
      setNlPrompt("");
      form.reset({
        name: habit?.name ?? "",
        description: habit?.description ?? "",
        category: habit?.category ?? "General",
        icon: habit?.icon ?? "Target",
        color: habit?.color ?? "#4A75F5",
        measurement_type: habit?.measurement_type ?? "boolean",
        target_value: habit?.target_value ?? 1,
        unit: habit?.unit ?? "times",
        frequency: habit?.frequency ?? "daily",
        scheduled_days: habit?.scheduled_days ?? [0, 1, 2, 3, 4, 5, 6],
        weekly_target_days: habit?.weekly_target_days ?? null,
        start_date: habit?.start_date ?? today,
        end_date: habit?.end_date ?? "",
        priority: habit?.priority ?? "medium",
        status: habit?.status ?? "active",
        reminder_time: habit?.reminder?.reminder_time?.slice(0, 5) ?? "",
        reminder_enabled: habit?.reminder?.enabled ?? false,
      });
    }
  }, [open, habit, today, form]);

  const measurementType = form.watch("measurement_type");
  const scheduledDays = form.watch("scheduled_days");
  const selectedIcon = form.watch("icon");
  const selectedColor = form.watch("color");
  const reminderEnabled = form.watch("reminder_enabled");

  const handleParseNaturalLanguage = async () => {
    if (nlPrompt.trim().length < 3) {
      toast.error("Describe what you want to achieve first.");
      return;
    }
    setParsing(true);
    try {
      const res = await fetch("/api/ai/parse-habit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: nlPrompt, timezone }),
      });
      const json = await res.json();
      if (!res.ok || !json.draft) {
        toast.error(json.error || "Could not parse habit description.");
        return;
      }
      const d = json.draft;
      form.setValue("name", d.name);
      form.setValue("description", d.description ?? "");
      form.setValue("category", d.category);
      form.setValue("icon", d.icon);
      form.setValue("color", d.color);
      form.setValue("measurement_type", d.measurement_type);
      form.setValue("target_value", d.target_value);
      form.setValue("unit", d.unit);
      form.setValue("frequency", d.frequency);
      form.setValue("scheduled_days", d.scheduled_days);
      form.setValue("weekly_target_days", d.weekly_target_days);
      form.setValue("start_date", d.start_date);
      form.setValue("priority", d.priority);
      if (d.reminder_time) {
        form.setValue("reminder_time", d.reminder_time);
        form.setValue("reminder_enabled", true);
      }
      setParseSource(d.source);
      toast.success(
        "Structured preview ready. Review and edit any field before saving."
      );
    } catch {
      toast.error("Failed to parse habit description.");
    } finally {
      setParsing(false);
    }
  };

  const toggleDay = (day: number) => {
    const current = form.getValues("scheduled_days");
    const next = current.includes(day)
      ? current.filter((d) => d !== day)
      : [...current, day].sort((a, b) => a - b);
    form.setValue("scheduled_days", next, { shouldValidate: true });
    if (next.length === 7) {
      form.setValue("frequency", "daily");
    } else {
      form.setValue("frequency", "custom");
    }
  };

  const onSubmit = async (values: HabitFormValues) => {
    setSubmitting(true);
    const res = isEditing && habit
      ? await updateHabitAction(habit.id, values)
      : await createHabitAction(values);
    setSubmitting(false);

    if (res.error) {
      toast.error(res.error);
      return;
    }

    toast.success(isEditing ? "Habit updated" : "Habit created");
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogHeader>
        <DialogTitle>{isEditing ? "Edit habit" : "Create habit"}</DialogTitle>
        <DialogDescription>
          {isEditing
            ? "Update habit details. Historical logs remain preserved."
            : "Describe your goal in plain English or configure every field manually."}
        </DialogDescription>
      </DialogHeader>

      {!isEditing && (
        <div className="mb-5 rounded-md border border-border bg-secondary/40 p-3 space-y-2">
          <div className="flex items-center justify-between">
            <Label htmlFor="nl-habit-input" className="flex items-center gap-1.5">
              <MessageSquareText className="h-3.5 w-3.5 text-[#4A75F5]" />
              Natural-language quick fill
            </Label>
            {parseSource && (
              <span className="text-[11px] text-muted-foreground">
                {parseSource === "gemini" ? "Extracted via Gemini" : "Extracted locally"}
              </span>
            )}
          </div>
          <div className="flex gap-2">
            <Input
              id="nl-habit-input"
              placeholder="Describe what you want to achieve... (e.g. Study DSA for 3 hours every day)"
              value={nlPrompt}
              onChange={(e) => setNlPrompt(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  handleParseNaturalLanguage();
                }
              }}
            />
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={handleParseNaturalLanguage}
              disabled={parsing}
            >
              {parsing ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                "Parse"
              )}
            </Button>
          </div>
        </div>
      )}

      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="habit-name">Habit name</Label>
            <Input
              id="habit-name"
              placeholder="e.g., Study DSA"
              {...form.register("name")}
            />
            {form.formState.errors.name && (
              <p className="text-xs text-destructive">
                {form.formState.errors.name.message}
              </p>
            )}
          </div>

          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="habit-desc">Description (optional)</Label>
            <Textarea
              id="habit-desc"
              rows={2}
              placeholder="What does completion look like?"
              {...form.register("description")}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="habit-category">Category</Label>
            <Select id="habit-category" {...form.register("category")}>
              {HABIT_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="habit-priority">Priority</Label>
            <Select id="habit-priority" {...form.register("priority")}>
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </Select>
          </div>
        </div>

        {/* Icon & Color */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label>Icon</Label>
            <div className="flex flex-wrap gap-1.5">
              {HABIT_ICON_NAMES.map((iconName) => (
                <button
                  key={iconName}
                  type="button"
                  onClick={() => form.setValue("icon", iconName)}
                  className={cn(
                    "h-8 w-8 rounded-md border flex items-center justify-center transition-colors cursor-pointer",
                    selectedIcon === iconName
                      ? "border-[#4A75F5] bg-[#4A75F5]/10 text-foreground"
                      : "border-border text-muted-foreground hover:bg-accent"
                  )}
                  aria-label={`Select ${iconName} icon`}
                >
                  <HabitIcon name={iconName} className="h-4 w-4" />
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>Color</Label>
            <div className="flex flex-wrap gap-2 pt-1">
              {HABIT_COLORS.map((c) => (
                <button
                  key={c.value}
                  type="button"
                  onClick={() => form.setValue("color", c.value)}
                  className={cn(
                    "h-6 w-6 rounded-full border-2 transition-transform cursor-pointer",
                    selectedColor === c.value
                      ? "border-foreground scale-110"
                      : "border-transparent"
                  )}
                  style={{ backgroundColor: c.value }}
                  aria-label={`Select ${c.name} color`}
                />
              ))}
            </div>
          </div>
        </div>

        {/* Measurement */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="space-y-1.5">
            <Label htmlFor="measurement-type">Measurement</Label>
            <Select
              id="measurement-type"
              {...form.register("measurement_type")}
            >
              <option value="boolean">Boolean (Done / Not)</option>
              <option value="duration">Duration (Time)</option>
              <option value="numerical">Numerical (Amount)</option>
              <option value="count">Count (Repetitions)</option>
            </Select>
          </div>

          {measurementType !== "boolean" && (
            <>
              <div className="space-y-1.5">
                <Label htmlFor="target-value">Daily Target</Label>
                <Input
                  id="target-value"
                  type="number"
                  step="any"
                  min="0.1"
                  {...form.register("target_value")}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="unit">Unit</Label>
                <Input
                  id="unit"
                  placeholder="hours, pages, problems..."
                  {...form.register("unit")}
                />
              </div>
            </>
          )}
        </div>

        {/* Schedule */}
        <div className="space-y-2">
          <Label>Scheduled weekdays</Label>
          <div className="flex flex-wrap gap-1.5">
            {WEEKDAYS.map((day) => {
              const active = scheduledDays.includes(day.value);
              return (
                <button
                  key={day.value}
                  type="button"
                  onClick={() => toggleDay(day.value)}
                  className={cn(
                    "px-2.5 py-1 rounded-md text-xs font-medium border transition-colors cursor-pointer",
                    active
                      ? "bg-primary text-primary-foreground border-primary"
                      : "bg-background text-muted-foreground border-border hover:bg-accent"
                  )}
                >
                  {day.short}
                </button>
              );
            })}
          </div>
          {form.formState.errors.scheduled_days && (
            <p className="text-xs text-destructive">
              {form.formState.errors.scheduled_days.message}
            </p>
          )}
        </div>

        {/* Dates */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label htmlFor="start-date">Start date</Label>
            <Input
              id="start-date"
              type="date"
              {...form.register("start_date")}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="end-date">End date (optional)</Label>
            <Input id="end-date" type="date" {...form.register("end_date")} />
            {form.formState.errors.end_date && (
              <p className="text-xs text-destructive">
                {form.formState.errors.end_date.message}
              </p>
            )}
          </div>
        </div>

        {/* Reminder */}
        <div className="flex items-center justify-between rounded-md border border-border px-3 py-2.5">
          <div className="space-y-0.5">
            <Label htmlFor="reminder-time">Daily reminder</Label>
            <p className="text-[11px] text-muted-foreground">
              Optional target time for this habit
            </p>
          </div>
          <div className="flex items-center gap-3">
            <Input
              id="reminder-time"
              type="time"
              className="w-28 h-8"
              {...form.register("reminder_time")}
            />
            <Switch
              checked={Boolean(reminderEnabled)}
              onCheckedChange={(val) => form.setValue("reminder_enabled", val)}
              aria-label="Enable reminder"
            />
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
            {submitting
              ? "Saving..."
              : isEditing
              ? "Save changes"
              : "Save habit"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
