"use client";

import * as React from "react";
import {
  Plus,
  Search,
  Pause,
  Play,
  Archive,
  Trash2,
  Pencil,
  Bell,
} from "lucide-react";
import { toast } from "sonner";
import type { HabitStatus, HabitWithReminder } from "@/types/database";
import { HABIT_CATEGORIES, WEEKDAYS } from "@/lib/habits/constants";
import {
  deleteHabitAction,
  setHabitStatusAction,
} from "@/app/actions/habits";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { HabitIcon } from "@/components/habits/habit-icon";
import { HabitFormDialog } from "@/components/habits/habit-form-dialog";

export function HabitsManager({
  habits,
  today,
  timezone,
}: {
  habits: HabitWithReminder[];
  today: string;
  timezone: string;
}) {
  const [search, setSearch] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState<string>("active");
  const [categoryFilter, setCategoryFilter] = React.useState<string>("all");
  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [editingHabit, setEditingHabit] = React.useState<HabitWithReminder | null>(
    null
  );

  const filtered = React.useMemo(() => {
    return habits.filter((h) => {
      if (statusFilter !== "all" && h.status !== statusFilter) return false;
      if (categoryFilter !== "all" && h.category !== categoryFilter) return false;
      if (
        search.trim() &&
        !h.name.toLowerCase().includes(search.toLowerCase()) &&
        !(h.description ?? "").toLowerCase().includes(search.toLowerCase())
      ) {
        return false;
      }
      return true;
    });
  }, [habits, statusFilter, categoryFilter, search]);

  const handleStatusChange = async (id: string, next: HabitStatus) => {
    const res = await setHabitStatusAction(id, next);
    if (res.error) {
      toast.error(res.error);
    } else {
      toast.success(`Habit marked as ${next}`);
    }
  };

  const handleDelete = async (id: string, name: string) => {
    if (!window.confirm(`Delete "${name}" and all its tracking logs?`)) return;
    const res = await deleteHabitAction(id);
    if (res.error) {
      toast.error(res.error);
    } else {
      toast.success("Habit deleted");
    }
  };

  const formatSchedule = (days: number[]) => {
    if (days.length === 7) return "Every day";
    if (
      days.length === 5 &&
      [1, 2, 3, 4, 5].every((d) => days.includes(d))
    ) {
      return "Weekdays";
    }
    return days
      .map((d) => WEEKDAYS.find((w) => w.value === d)?.short ?? "")
      .join(", ");
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">My Habits</h1>
          <p className="text-sm text-muted-foreground">
            Create, schedule, and manage your active, paused, and archived habits.
          </p>
        </div>
        <Button
          onClick={() => {
            setEditingHabit(null);
            setDialogOpen(true);
          }}
        >
          <Plus className="h-4 w-4 mr-1.5" />
          New habit
        </Button>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search habits..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
        <Select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="sm:w-40"
          aria-label="Filter by status"
        >
          <option value="all">All statuses</option>
          <option value="active">Active</option>
          <option value="paused">Paused</option>
          <option value="archived">Archived</option>
        </Select>
        <Select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="sm:w-44"
          aria-label="Filter by category"
        >
          <option value="all">All categories</option>
          {HABIT_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </Select>
      </div>

      {filtered.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center space-y-3">
            <p className="text-sm font-medium">No habits match your filters</p>
            <p className="text-xs text-muted-foreground max-w-md mx-auto">
              Create your first habit manually or describe a goal in natural
              language to get started.
            </p>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setEditingHabit(null);
                setDialogOpen(true);
              }}
            >
              <Plus className="h-4 w-4 mr-1.5" />
              Create habit
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((habit) => (
            <Card key={habit.id} className="flex flex-col justify-between">
              <CardContent className="p-5 space-y-4">
                <div className="flex items-start justify-between gap-3">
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
                      <h3 className="text-sm font-semibold truncate">
                        {habit.name}
                      </h3>
                      <p className="text-xs text-muted-foreground line-clamp-2 mt-0.5">
                        {habit.description || habit.category}
                      </p>
                    </div>
                  </div>
                  <Badge
                    variant={
                      habit.status === "active"
                        ? "success"
                        : habit.status === "paused"
                        ? "warning"
                        : "muted"
                    }
                  >
                    {habit.status}
                  </Badge>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                  <Badge variant="outline">{habit.category}</Badge>
                  <span>•</span>
                  <span>
                    {habit.measurement_type === "boolean"
                      ? "Check-in"
                      : `${habit.target_value} ${habit.unit}`}
                  </span>
                  <span>•</span>
                  <span>{formatSchedule(habit.scheduled_days)}</span>
                  {habit.reminder?.enabled && (
                    <>
                      <span>•</span>
                      <span className="inline-flex items-center gap-1">
                        <Bell className="h-3 w-3" />
                        {habit.reminder.reminder_time.slice(0, 5)}
                      </span>
                    </>
                  )}
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-border">
                  <span className="text-[11px] text-muted-foreground capitalize">
                    Priority: {habit.priority}
                  </span>
                  <div className="flex items-center gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8"
                      aria-label={`Edit ${habit.name}`}
                      onClick={() => {
                        setEditingHabit(habit);
                        setDialogOpen(true);
                      }}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                    {habit.status === "active" ? (
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8"
                        aria-label={`Pause ${habit.name}`}
                        onClick={() => handleStatusChange(habit.id, "paused")}
                      >
                        <Pause className="h-3.5 w-3.5" />
                      </Button>
                    ) : (
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8"
                        aria-label={`Resume ${habit.name}`}
                        onClick={() => handleStatusChange(habit.id, "active")}
                      >
                        <Play className="h-3.5 w-3.5" />
                      </Button>
                    )}
                    {habit.status !== "archived" && (
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8"
                        aria-label={`Archive ${habit.name}`}
                        onClick={() => handleStatusChange(habit.id, "archived")}
                      >
                        <Archive className="h-3.5 w-3.5" />
                      </Button>
                    )}
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-destructive hover:text-destructive"
                      aria-label={`Delete ${habit.name}`}
                      onClick={() => handleDelete(habit.id, habit.name)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <HabitFormDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        habit={editingHabit}
        today={today}
        timezone={timezone}
      />
    </div>
  );
}
