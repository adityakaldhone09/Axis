"use client";

import * as React from "react";
import { format } from "date-fns";
import {
  Check,
  Minus,
  RotateCcw,
  SkipForward,
  MessageSquare,
} from "lucide-react";
import { toast } from "sonner";
import type { Habit, HabitLog, LogStatus } from "@/types/database";
import {
  buildLogIndex,
  calculateMeasurableProgress,
  isHabitScheduledOnDate,
} from "@/lib/analytics/engine";
import { parseDateString } from "@/lib/date/timezone";
import { deleteHabitLogAction, upsertHabitLogAction } from "@/app/actions/logs";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { HabitIcon } from "@/components/habits/habit-icon";
import { formatPercent } from "@/lib/utils";

interface DailyTrackerProps {
  habits: Habit[];
  logs: HabitLog[];
  trackingDate: string;
  title?: string;
  compact?: boolean;
}

export function DailyTracker({
  habits,
  logs,
  trackingDate,
  title = "Today",
  compact = false,
}: DailyTrackerProps) {
  const logIndex = React.useMemo(() => buildLogIndex(logs), [logs]);
  const [busyId, setBusyId] = React.useState<string | null>(null);
  const [expandedNoteId, setExpandedNoteId] = React.useState<string | null>(null);
  const [draftValues, setDraftValues] = React.useState<Record<string, string>>({});
  const [draftNotes, setDraftNotes] = React.useState<Record<string, string>>({});
  const [draftSkipReasons, setDraftSkipReasons] = React.useState<Record<string, string>>({});

  const scheduledHabits = React.useMemo(() => {
    return habits.filter((h) => {
      const hasLog = logIndex.has(`${h.id}::${trackingDate}`);
      return isHabitScheduledOnDate(h, trackingDate, hasLog);
    });
  }, [habits, logIndex, trackingDate]);

  const summary = React.useMemo(() => {
    let completed = 0;
    let partial = 0;
    let skipped = 0;
    let pending = 0;
    let progressSum = 0;

    for (const habit of scheduledHabits) {
      const log = logIndex.get(`${habit.id}::${trackingDate}`);
      if (!log) {
        pending++;
      } else if (log.status === "completed") {
        completed++;
      } else if (log.status === "partial") {
        partial++;
      } else if (log.status === "skipped") {
        skipped++;
      } else {
        pending++;
      }
      progressSum += calculateMeasurableProgress(habit, log).progressPercent;
    }

    const total = scheduledHabits.length;
    const overallProgress = total > 0 ? progressSum / total : 0;

    return { total, completed, partial, skipped, pending, overallProgress };
  }, [scheduledHabits, logIndex, trackingDate]);

  const handleLog = async (
    habit: Habit,
    status: LogStatus,
    overrides?: { actualValue?: number | null; note?: string; skipReason?: string }
  ) => {
    setBusyId(habit.id);
    const existing = logIndex.get(`${habit.id}::${trackingDate}`);
    const draftVal = draftValues[habit.id];
    const parsedDraft =
      draftVal !== undefined && draftVal !== "" ? Number(draftVal) : undefined;

    const actualValue =
      overrides?.actualValue !== undefined
        ? overrides.actualValue
        : parsedDraft !== undefined && Number.isFinite(parsedDraft)
        ? parsedDraft
        : status === "completed"
        ? habit.target_value
        : existing?.actual_value ?? null;

    const res = await upsertHabitLogAction({
      habit_id: habit.id,
      tracking_date: trackingDate,
      status,
      actual_value: actualValue,
      target_value_snapshot: existing?.target_value_snapshot ?? habit.target_value,
      note: overrides?.note ?? draftNotes[habit.id] ?? existing?.note ?? null,
      skip_reason:
        status === "skipped"
          ? overrides?.skipReason ??
            draftSkipReasons[habit.id] ??
            existing?.skip_reason ??
            null
          : null,
    });
    setBusyId(null);

    if (res.error) {
      toast.error(res.error);
      return;
    }
    toast.success(`Logged "${habit.name}" as ${status}`);
  };

  const handleClear = async (habit: Habit) => {
    setBusyId(habit.id);
    const res = await deleteHabitLogAction(habit.id, trackingDate);
    setBusyId(null);
    if (res.error) {
      toast.error(res.error);
      return;
    }
    toast.success(`Cleared entry for "${habit.name}"`);
  };

  const formattedDate = format(parseDateString(trackingDate), "EEEE, MMMM d, yyyy");

  return (
    <div className="space-y-5">
      {!compact && (
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
            <p className="text-sm text-muted-foreground">{formattedDate}</p>
          </div>
          <div className="flex items-center gap-2 text-xs text-muted-foreground tabular-nums">
            <Badge variant="success">{summary.completed} completed</Badge>
            <Badge variant="warning">{summary.partial} partial</Badge>
            <Badge variant="muted">{summary.skipped} skipped</Badge>
            <Badge variant="outline">{summary.pending} pending</Badge>
          </div>
        </div>
      )}

      {/* Overall Daily Progress */}
      <Card>
        <CardContent className="p-4 sm:p-5 space-y-2.5">
          <div className="flex items-center justify-between text-sm">
            <span className="font-medium">Daily Progress</span>
            <span className="font-semibold tabular-nums">
              {formatPercent(summary.overallProgress)} ({summary.completed}/
              {summary.total} completed)
            </span>
          </div>
          <Progress value={summary.overallProgress} />
        </CardContent>
      </Card>

      {scheduledHabits.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center space-y-1">
            <p className="text-sm font-medium">No habits scheduled for this date</p>
            <p className="text-xs text-muted-foreground">
              Rest days do not count against your consistency.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {scheduledHabits.map((habit) => {
            const log = logIndex.get(`${habit.id}::${trackingDate}`);
            const target = log?.target_value_snapshot ?? habit.target_value;
            const actual = log?.actual_value ?? 0;
            const { progressPercent, rawProgressPercent, overachieved } =
              calculateMeasurableProgress(habit, log);
            const isBusy = busyId === habit.id;
            const showDetails = expandedNoteId === habit.id;

            const currentInput =
              draftValues[habit.id] ??
              (log?.actual_value !== null && log?.actual_value !== undefined
                ? String(log.actual_value)
                : "");

            return (
              <Card key={habit.id}>
                <CardContent className="p-4 sm:p-5 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      <div
                        className="h-9 w-9 rounded-md flex items-center justify-center shrink-0 border border-border"
                        style={{ backgroundColor: `${habit.color}15` }}
                      >
                        <HabitIcon
                          name={habit.icon}
                          className="h-4 w-4"
                          color={habit.color}
                        />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="text-sm font-semibold">{habit.name}</h3>
                          {log && (
                            <Badge
                              variant={
                                log.status === "completed"
                                  ? "success"
                                  : log.status === "partial"
                                  ? "warning"
                                  : log.status === "skipped"
                                  ? "muted"
                                  : "destructive"
                              }
                            >
                              {log.status}
                            </Badge>
                          )}
                          {overachieved && (
                            <Badge variant="outline" className="text-[11px]">
                              {formatPercent(rawProgressPercent)} overachieved
                            </Badge>
                          )}
                        </div>

                        {habit.measurement_type !== "boolean" ? (
                          <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-muted-foreground tabular-nums">
                            <span>
                              Target: <strong className="text-foreground">{target} {habit.unit}</strong>
                            </span>
                            <span>
                              Actual: <strong className="text-foreground">{actual} {habit.unit}</strong>
                            </span>
                            <span>
                              Progress: <strong className="text-foreground">{formatPercent(progressPercent)}</strong>
                            </span>
                          </div>
                        ) : (
                          <p className="text-xs text-muted-foreground mt-0.5">
                            {habit.category} • Boolean check-in
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Action Controls */}
                    <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2 w-full sm:w-auto">
                      {habit.measurement_type !== "boolean" && (
                        <div className="flex items-center gap-1.5 w-full sm:w-auto">
                          <Input
                            type="number"
                            step="any"
                            min="0"
                            placeholder={String(target)}
                            value={currentInput}
                            onChange={(e) =>
                              setDraftValues((prev) => ({
                                ...prev,
                                [habit.id]: e.target.value,
                              }))
                            }
                            className="flex-1 sm:w-20 h-9 sm:h-8 text-xs tabular-nums"
                            aria-label={`Actual ${habit.unit} for ${habit.name}`}
                          />
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={isBusy}
                            onClick={() => {
                              const num = Number(currentInput);
                              if (!Number.isFinite(num) || num < 0) {
                                toast.error("Enter a valid non-negative number.");
                                return;
                              }
                              const autoStatus: LogStatus =
                                num >= target
                                  ? "completed"
                                  : num > 0
                                  ? "partial"
                                  : "missed";
                              handleLog(habit, autoStatus, { actualValue: num });
                            }}
                          >
                            Log
                          </Button>
                        </div>
                      )}

                      <div className="flex flex-wrap items-center gap-1.5 w-full sm:w-auto">
                      <Button
                        type="button"
                        size="sm"
                        className="flex-1 sm:flex-none"
                        variant={log?.status === "completed" ? "default" : "outline"}
                        disabled={isBusy}
                        onClick={() =>
                          handleLog(habit, "completed", {
                            actualValue:
                              habit.measurement_type === "boolean" ? 1 : target,
                          })
                        }
                      >
                        <Check className="h-3.5 w-3.5 mr-1" />
                        Complete
                      </Button>

                      <Button
                        type="button"
                        size="sm"
                        className="flex-1 sm:flex-none"
                        variant={log?.status === "partial" ? "secondary" : "outline"}
                        disabled={isBusy}
                        onClick={() =>
                          handleLog(habit, "partial", {
                            actualValue:
                              habit.measurement_type === "boolean"
                                ? 0.5
                                : Number(currentInput) > 0 &&
                                  Number(currentInput) < target
                                ? Number(currentInput)
                                : Number((target / 2).toFixed(2)),
                          })
                        }
                      >
                        <Minus className="h-3.5 w-3.5 mr-1" />
                        Partial
                      </Button>

                      <Button
                        type="button"
                        size="sm"
                        variant={log?.status === "skipped" ? "secondary" : "ghost"}
                        disabled={isBusy}
                        onClick={() =>
                          handleLog(habit, "skipped", { actualValue: 0 })
                        }
                      >
                        <SkipForward className="h-3.5 w-3.5 mr-1" />
                        Skip
                      </Button>

                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        className="h-9 w-9 sm:h-8 sm:w-8"
                        aria-label={`Add note for ${habit.name}`}
                        onClick={() =>
                          setExpandedNoteId(showDetails ? null : habit.id)
                        }
                      >
                        <MessageSquare className="h-3.5 w-3.5" />
                      </Button>

                      {log && (
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          className="h-9 w-9 sm:h-8 sm:w-8"
                          disabled={isBusy}
                          aria-label={`Clear entry for ${habit.name}`}
                          onClick={() => handleClear(habit)}
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                        </Button>
                      )}
                      </div>
                    </div>
                  </div>

                  {habit.measurement_type !== "boolean" && (
                    <Progress value={progressPercent} className="h-1.5" />
                  )}

                  {(showDetails || log?.note || log?.skip_reason) && (
                    <div className="pt-2 border-t border-border grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <div className="flex gap-1.5">
                        <Input
                          placeholder="Daily note..."
                          className="h-8 text-xs"
                          value={draftNotes[habit.id] ?? log?.note ?? ""}
                          onChange={(e) =>
                            setDraftNotes((prev) => ({
                              ...prev,
                              [habit.id]: e.target.value,
                            }))
                          }
                        />
                      </div>
                      <div className="flex gap-1.5">
                        <Input
                          placeholder="Skip reason (if skipped)..."
                          className="h-8 text-xs"
                          value={
                            draftSkipReasons[habit.id] ?? log?.skip_reason ?? ""
                          }
                          onChange={(e) =>
                            setDraftSkipReasons((prev) => ({
                              ...prev,
                              [habit.id]: e.target.value,
                            }))
                          }
                        />
                        <Button
                          type="button"
                          size="sm"
                          variant="secondary"
                          disabled={isBusy}
                          onClick={() =>
                            handleLog(habit, log?.status ?? "partial")
                          }
                        >
                          Save note
                        </Button>
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
