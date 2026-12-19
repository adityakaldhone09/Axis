"use client";

import * as React from "react";
import {
  AlertTriangle,
  Archive,
  CalendarClock,
  Check,
  LayoutGrid,
  List,
  Pencil,
  Play,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import type { TaskCategory, TaskWithDetails } from "@/types/database";
import {
  formatTaskDeadline,
  getEffectiveTaskProgress,
  getTaskDisplayStatus,
  isTaskDueToday,
  isTaskOverdue,
  isTaskUpcoming,
  resolveDeadlinePresetDate,
} from "@/lib/tasks/deadlines";
import { TASK_PRIORITY_META, TASK_STATUS_META } from "@/lib/tasks/constants";
import {
  archiveTaskAction,
  createSubtaskAction,
  createTaskCategoryAction,
  deleteSubtaskAction,
  deleteTaskAction,
  postponeTaskDeadlineAction,
  toggleSubtaskAction,
  updateTaskProgressAction,
  updateTaskStatusAction,
} from "@/app/actions/tasks";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { TaskFormDialog } from "@/components/tasks/task-form-dialog";
import { cn } from "@/lib/utils";

type SortKey = "deadline" | "created" | "priority" | "progress" | "alpha";
type ViewMode = "list" | "card";

export function TasksManager({
  tasks,
  categories,
  today,
  timezone,
  weekStartsOn = 1,
  schemaReady,
  isDemo,
}: {
  tasks: TaskWithDetails[];
  categories: TaskCategory[];
  today: string;
  timezone: string;
  weekStartsOn?: 0 | 1;
  schemaReady: boolean;
  isDemo: boolean;
}) {
  const [search, setSearch] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState("all");
  const [priorityFilter, setPriorityFilter] = React.useState("all");
  const [categoryFilter, setCategoryFilter] = React.useState("all");
  const [sortBy, setSortBy] = React.useState<SortKey>("deadline");
  const [viewMode, setViewMode] = React.useState<ViewMode>("list");
  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [editingTask, setEditingTask] = React.useState<TaskWithDetails | null>(null);
  const [newSubtaskDrafts, setNewSubtaskDrafts] = React.useState<Record<string, string>>({});
  const [newCategoryName, setNewCategoryName] = React.useState("");
  const [showAddCategory, setShowAddCategory] = React.useState(false);

  const activeTasks = React.useMemo(
    () => tasks.filter((t) => !t.archived_at),
    [tasks]
  );

  const counts = React.useMemo(() => {
    const overdue = activeTasks.filter((t) => isTaskOverdue(t)).length;
    const dueToday = activeTasks.filter(
      (t) => isTaskDueToday(t, today, timezone) && t.status !== "completed"
    ).length;
    const completed = activeTasks.filter((t) => t.status === "completed").length;
    const inProgress = activeTasks.filter((t) => t.status === "in_progress").length;
    const pending = activeTasks.filter(
      (t) => t.status === "not_started" || t.status === "on_hold" || t.status === "in_progress"
    ).length;
    return {
      total: activeTasks.length,
      completed,
      pending,
      inProgress,
      overdue,
      dueToday,
    };
  }, [activeTasks, today, timezone]);

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return activeTasks
      .filter((t) => {
        const displayStatus = getTaskDisplayStatus(t);
        if (statusFilter !== "all" && displayStatus !== statusFilter) return false;
        if (priorityFilter !== "all" && t.priority !== priorityFilter) return false;
        if (categoryFilter !== "all" && (t.category_id ?? "none") !== categoryFilter)
          return false;
        if (q) {
          const hay = [
            t.title,
            t.description ?? "",
            t.project_group ?? "",
            t.category?.name ?? "",
            ...(t.tags ?? []),
          ]
            .join(" ")
            .toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        switch (sortBy) {
          case "priority":
            return TASK_PRIORITY_META[b.priority].rank - TASK_PRIORITY_META[a.priority].rank;
          case "progress":
            return (
              getEffectiveTaskProgress(b, b.subtasks) -
              getEffectiveTaskProgress(a, a.subtasks)
            );
          case "alpha":
            return a.title.localeCompare(b.title);
          case "created":
            return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
          case "deadline":
          default: {
            const ad = a.deadline_at ? new Date(a.deadline_at).getTime() : Infinity;
            const bd = b.deadline_at ? new Date(b.deadline_at).getTime() : Infinity;
            return ad - bd;
          }
        }
      });
  }, [activeTasks, search, statusFilter, priorityFilter, categoryFilter, sortBy]);

  const sections = React.useMemo(() => {
    const overdue = filtered.filter((t) => isTaskOverdue(t));
    const dueToday = filtered.filter(
      (t) => !isTaskOverdue(t) && t.status !== "completed" && t.status !== "cancelled" && isTaskDueToday(t, today, timezone)
    );
    const inProgress = filtered.filter(
      (t) => !isTaskOverdue(t) && t.status === "in_progress" && !isTaskDueToday(t, today, timezone)
    );
    const upcoming = filtered.filter(
      (t) =>
        !isTaskOverdue(t) &&
        t.status !== "completed" &&
        t.status !== "cancelled" &&
        t.status !== "in_progress" &&
        (isTaskUpcoming(t, today, timezone) || !t.deadline_at)
    );
    const completed = filtered.filter((t) => t.status === "completed");
    return [
      { key: "overdue", title: "Overdue", items: overdue, accent: "text-rose-600 dark:text-rose-400" },
      { key: "today", title: "Due Today", items: dueToday, accent: "text-amber-600 dark:text-amber-400" },
      { key: "progress", title: "In Progress", items: inProgress, accent: "text-[#4A75F5]" },
      { key: "upcoming", title: "Upcoming", items: upcoming, accent: "text-foreground" },
      { key: "completed", title: "Completed", items: completed, accent: "text-muted-foreground" },
    ];
  }, [filtered, today, timezone]);

  const runAction = async (
    fn: () => Promise<{ error?: string }>,
    successMsg: string
  ) => {
    if (isDemo) {
      toast.info("Demo tasks are read-only. Sign in to save task changes.");
      return;
    }
    const res = await fn();
    if (res.error) toast.error(res.error);
    else toast.success(successMsg);
  };

  const handleAddCategory = async () => {
    if (!newCategoryName.trim()) return;
    await runAction(
      () => createTaskCategoryAction(newCategoryName.trim(), "#4f46e5"),
      `Added category "${newCategoryName.trim()}"`
    );
    setNewCategoryName("");
    setShowAddCategory(false);
  };

  const renderTaskItem = (task: TaskWithDetails) => {
    const displayStatus = getTaskDisplayStatus(task);
    const statusMeta = TASK_STATUS_META[displayStatus];
    const prioMeta = TASK_PRIORITY_META[task.priority];
    const progress = getEffectiveTaskProgress(task, task.subtasks);
    const completedSubs = task.subtasks.filter((s) => s.is_completed).length;

    return (
      <Card
        key={task.id}
        className={cn(
          displayStatus === "overdue" && "border-rose-500/40",
          task.status === "completed" && "opacity-75"
        )}
      >
        <CardContent className="p-4 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
            <div className="space-y-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h3
                  className={cn(
                    "text-sm font-semibold",
                    task.status === "completed" && "line-through text-muted-foreground"
                  )}
                >
                  {task.title}
                </h3>
                <Badge variant={prioMeta.badgeVariant}>{prioMeta.label}</Badge>
                <Badge variant={statusMeta.badgeVariant}>{statusMeta.label}</Badge>
                {task.category && (
                  <Badge variant="outline" className="text-[11px]">
                    {task.category.name}
                  </Badge>
                )}
              </div>
              {task.description && (
                <p className="text-xs text-muted-foreground line-clamp-2">
                  {task.description}
                </p>
              )}
              <div className="flex flex-wrap items-center gap-3 text-[11px] text-muted-foreground tabular-nums">
                <span className="inline-flex items-center gap-1">
                  <CalendarClock className="h-3 w-3" />
                  {formatTaskDeadline(task.deadline_at, timezone)}
                </span>
                {task.estimated_duration ? (
                  <span>Est. {task.estimated_duration}m</span>
                ) : null}
                {task.subtasks.length > 0 && (
                  <span>
                    Subtasks: {completedSubs}/{task.subtasks.length}
                  </span>
                )}
                {task.project_group && <span>Project: {task.project_group}</span>}
                {task.tags?.map((tag) => (
                  <span key={tag} className="font-mono text-[10px]">
                    #{tag}
                  </span>
                ))}
              </div>
            </div>

            {/* Quick Actions */}
            <div className="flex items-center gap-1 shrink-0">
              {task.status === "not_started" && (
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8"
                  aria-label={`Start ${task.title}`}
                  onClick={() =>
                    runAction(
                      () => updateTaskStatusAction(task.id, "in_progress"),
                      "Task started"
                    )
                  }
                >
                  <Play className="h-3.5 w-3.5" />
                </Button>
              )}
              {task.status !== "completed" && (
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 text-[#4A75F5]"
                  aria-label={`Complete ${task.title}`}
                  onClick={() =>
                    runAction(
                      () => updateTaskStatusAction(task.id, "completed"),
                      "Task completed"
                    )
                  }
                >
                  <Check className="h-4 w-4" />
                </Button>
              )}
              {task.status !== "completed" && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-8 text-[11px] px-2"
                  onClick={() => {
                    const nextDate = resolveDeadlinePresetDate(
                      "tomorrow",
                      timezone,
                      weekStartsOn
                    );
                    runAction(
                      () =>
                        postponeTaskDeadlineAction(
                          task.id,
                          nextDate,
                          null,
                          "Postponed to tomorrow"
                        ),
                      "Deadline postponed to tomorrow"
                    );
                  }}
                >
                  +1d
                </Button>
              )}
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8"
                aria-label={`Edit ${task.title}`}
                onClick={() => {
                  setEditingTask(task);
                  setDialogOpen(true);
                }}
              >
                <Pencil className="h-3.5 w-3.5" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8"
                aria-label={`Archive ${task.title}`}
                onClick={() =>
                  runAction(() => archiveTaskAction(task.id), "Task archived")
                }
              >
                <Archive className="h-3.5 w-3.5" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 text-destructive hover:text-destructive"
                aria-label={`Delete ${task.title}`}
                onClick={() => {
                  if (!window.confirm(`Delete "${task.title}" permanently?`)) return;
                  runAction(() => deleteTaskAction(task.id), "Task deleted");
                }}
              >
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>

          {/* Progress Bar */}
          <div className="space-y-1">
            <div className="flex items-center justify-between text-[11px] text-muted-foreground tabular-nums">
              <span>
                Progress ({task.progress_mode === "subtask" ? "subtasks" : "manual"})
              </span>
              <span className="font-medium text-foreground">{progress}%</span>
            </div>
            <Progress value={progress} className="h-1.5" />
            {task.progress_mode === "percentage" && task.status !== "completed" && (
              <div className="flex items-center gap-2 pt-1">
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={progress}
                  aria-label={`Progress percentage for ${task.title}`}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    runAction(
                      () => updateTaskProgressAction(task.id, val),
                      `Progress set to ${val}%`
                    );
                  }}
                  className="w-full max-w-48 accent-[#4A75F5] cursor-pointer"
                />
              </div>
            )}
          </div>

          {/* Subtasks List */}
          {(task.subtasks.length > 0 || task.progress_mode === "subtask") && (
            <div className="pt-2 border-t border-border space-y-1.5">
              {task.subtasks.map((st) => (
                <div
                  key={st.id}
                  className="flex items-center justify-between gap-2 text-xs"
                >
                  <label className="flex items-center gap-2 cursor-pointer min-w-0">
                    <input
                      type="checkbox"
                      checked={st.is_completed}
                      onChange={(e) =>
                        runAction(
                          () => toggleSubtaskAction(st.id, task.id, e.target.checked),
                          e.target.checked ? "Subtask completed" : "Subtask reopened"
                        )
                      }
                      className="accent-[#4A75F5]"
                    />
                    <span
                      className={cn(
                        "truncate",
                        st.is_completed && "line-through text-muted-foreground"
                      )}
                    >
                      {st.title}
                    </span>
                  </label>
                  <button
                    type="button"
                    aria-label={`Delete subtask ${st.title}`}
                    onClick={() =>
                      runAction(
                        () => deleteSubtaskAction(st.id, task.id),
                        "Subtask removed"
                      )
                    }
                    className="text-muted-foreground hover:text-destructive cursor-pointer"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              ))}
              <div className="flex gap-1.5 pt-1">
                <Input
                  placeholder="Add subtask..."
                  className="h-7 text-xs"
                  value={newSubtaskDrafts[task.id] ?? ""}
                  onChange={(e) =>
                    setNewSubtaskDrafts((prev) => ({
                      ...prev,
                      [task.id]: e.target.value,
                    }))
                  }
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      const val = newSubtaskDrafts[task.id] ?? "";
                      if (!val.trim()) return;
                      runAction(
                        () => createSubtaskAction(task.id, val),
                        "Subtask added"
                      );
                      setNewSubtaskDrafts((prev) => ({ ...prev, [task.id]: "" }));
                    }
                  }}
                />
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-7 px-2 text-xs"
                  onClick={() => {
                    const val = newSubtaskDrafts[task.id] ?? "";
                    if (!val.trim()) return;
                    runAction(
                      () => createSubtaskAction(task.id, val),
                      "Subtask added"
                    );
                    setNewSubtaskDrafts((prev) => ({ ...prev, [task.id]: "" }));
                  }}
                >
                  Add
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Tasks &amp; Deadlines
          </h1>
          <p className="text-sm text-muted-foreground">
            One-time tasks with specific deadlines, tracked separately from recurring habits.
          </p>
        </div>
        <div className="flex items-center gap-2 w-full sm:w-auto">
          <Button
            variant="outline"
            size="sm"
            className="flex-1 sm:flex-none"
            onClick={() => setShowAddCategory((prev) => !prev)}
          >
            + Category
          </Button>
          <Button
            className="flex-1 sm:flex-none"
            onClick={() => {
              setEditingTask(null);
              setDialogOpen(true);
            }}
          >
            <Plus className="h-4 w-4 mr-1.5" />
            Add task
          </Button>
        </div>
      </div>

      {!schemaReady && (
        <div className="rounded-md border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-800 dark:text-amber-300 flex items-start gap-2">
          <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>
            The Tasks &amp; Deadlines tables are not yet created in Supabase.
            Run{" "}
            <code className="font-mono">
              supabase/migrations/002_tasks_schema.sql
            </code>{" "}
            in your Supabase SQL Editor to enable persistence.
          </span>
        </div>
      )}

      {showAddCategory && (
        <Card>
          <CardContent className="p-3 flex items-center gap-2">
            <Input
              placeholder="New category name..."
              value={newCategoryName}
              onChange={(e) => setNewCategoryName(e.target.value)}
              className="max-w-xs h-8 text-xs"
            />
            <Button size="sm" onClick={handleAddCategory}>
              Save
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setShowAddCategory(false)}
            >
              Cancel
            </Button>
          </CardContent>
        </Card>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {[
          { label: "Total", value: counts.total },
          { label: "Due Today", value: counts.dueToday },
          { label: "In Progress", value: counts.inProgress },
          { label: "Pending", value: counts.pending },
          {
            label: "Overdue",
            value: counts.overdue,
            cls: counts.overdue > 0 ? "text-rose-600 dark:text-rose-400" : "",
          },
          {
            label: "Completed",
            value: counts.completed,
            cls: "text-[#4A75F5]",
          },
        ].map((kpi) => (
          <Card key={kpi.label}>
            <CardHeader className="p-4 pb-1">
              <CardDescription className="text-[11px]">{kpi.label}</CardDescription>
              <CardTitle className={cn("text-xl tabular-nums", kpi.cls)}>
                {kpi.value}
              </CardTitle>
            </CardHeader>
          </Card>
        ))}
      </div>

      {/* Filters & Controls */}
      <div className="flex flex-col lg:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search tasks, tags, or projects..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
        <div className="grid grid-cols-2 sm:flex sm:flex-wrap sm:items-center gap-2">
          <Select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-full sm:w-36"
            aria-label="Filter by status"
          >
            <option value="all">All statuses</option>
            <option value="overdue">Overdue</option>
            <option value="not_started">Not Started</option>
            <option value="in_progress">In Progress</option>
            <option value="completed">Completed</option>
            <option value="on_hold">On Hold</option>
            <option value="cancelled">Cancelled</option>
          </Select>

          <Select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            className="w-full sm:w-32"
            aria-label="Filter by priority"
          >
            <option value="all">All priorities</option>
            <option value="urgent">Urgent</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </Select>

          <Select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="w-full sm:w-36"
            aria-label="Filter by category"
          >
            <option value="all">All categories</option>
            <option value="none">Uncategorized</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>

          <Select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortKey)}
            className="w-full sm:w-40"
            aria-label="Sort tasks"
          >
            <option value="deadline">Upcoming deadline</option>
            <option value="priority">Priority</option>
            <option value="progress">Progress</option>
            <option value="created">Recently created</option>
            <option value="alpha">Alphabetical</option>
          </Select>

          <div className="col-span-2 sm:col-span-1 flex justify-end">
          <div className="inline-flex rounded-md border border-border overflow-hidden">
            <Button
              type="button"
              variant={viewMode === "list" ? "secondary" : "ghost"}
              size="icon"
              className="h-9 w-9 rounded-none"
              aria-label="List view"
              onClick={() => setViewMode("list")}
            >
              <List className="h-4 w-4" />
            </Button>
            <Button
              type="button"
              variant={viewMode === "card" ? "secondary" : "ghost"}
              size="icon"
              className="h-9 w-9 rounded-none"
              aria-label="Card view"
              onClick={() => setViewMode("card")}
            >
              <LayoutGrid className="h-4 w-4" />
            </Button>
          </div>
          </div>
        </div>
      </div>

      {/* Sections */}
      {filtered.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center space-y-3">
            <p className="text-sm font-medium">No tasks match your filters</p>
            <p className="text-xs text-muted-foreground">
              Add a task with a specific deadline or describe it in plain English.
            </p>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setEditingTask(null);
                setDialogOpen(true);
              }}
            >
              <Plus className="h-4 w-4 mr-1.5" />
              Add task
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-6">
          {sections
            .filter((s) => s.items.length > 0)
            .map((section) => (
              <section key={section.key} className="space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className={cn("text-sm font-semibold", section.accent)}>
                    {section.title} ({section.items.length})
                  </h2>
                </div>
                <div
                  className={cn(
                    viewMode === "card"
                      ? "grid grid-cols-1 md:grid-cols-2 gap-3"
                      : "space-y-3"
                  )}
                >
                  {section.items.map(renderTaskItem)}
                </div>
              </section>
            ))}
        </div>
      )}

      <TaskFormDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        task={editingTask}
        categories={categories}
        today={today}
        timezone={timezone}
        weekStartsOn={weekStartsOn}
      />
    </div>
  );
}
