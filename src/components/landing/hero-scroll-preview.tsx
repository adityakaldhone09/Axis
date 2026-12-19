"use client";

import * as React from "react";
import {
  BarChart3,
  CalendarClock,
  CalendarDays,
  Check,
  CheckSquare,
  LayoutDashboard,
  ListChecks,
} from "lucide-react";
import { ContainerScroll } from "@/components/ui/container-scroll-animation";
import { AxisLogo } from "@/components/layout/axis-logo";
import { cn } from "@/lib/utils";

type PreviewTab = "dashboard" | "today" | "tasks" | "calendar";

const PREVIEW_TABS: Array<{
  id: PreviewTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { id: "today", label: "Today", icon: CheckSquare },
  { id: "tasks", label: "Tasks", icon: CalendarClock },
  { id: "calendar", label: "Calendar", icon: CalendarDays },
];

export function HeroScrollPreview() {
  const [activeTab, setActiveTab] = React.useState<PreviewTab>("dashboard");

  return (
    <ContainerScroll
      titleComponent={
        <div className="space-y-2">
          <p className="text-xs font-medium text-[#4A75F5]">
            Live interface preview
          </p>
          <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-foreground">
            Built to separate daily consistency from deadline pressure
          </h2>
        </div>
      }
    >
      <div className="grid grid-cols-1 md:grid-cols-[180px_1fr] min-h-[380px] sm:min-h-[430px] text-left">
        {/* Mini Black Navigation Rail */}
        <aside className="flex md:flex-col items-center md:items-stretch justify-between md:justify-start gap-2 bg-black p-3 sm:p-4 text-zinc-100 border-b md:border-b-0 md:border-r border-zinc-800">
          <div className="shrink-0 md:mb-5">
            <AxisLogo variant="dark" size={22} wordmarkClassName="text-sm" />
          </div>
          <div className="flex md:flex-col gap-1 overflow-x-auto">
            {PREVIEW_TABS.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={cn(
                    "relative flex items-center gap-2 rounded-md px-2.5 py-2 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer",
                    active
                      ? "bg-white/10 text-white md:before:absolute md:before:left-0 md:before:top-1.5 md:before:bottom-1.5 md:before:w-0.5 md:before:rounded-full md:before:bg-[#4A75F5]"
                      : "text-zinc-400 hover:bg-white/5 hover:text-zinc-100"
                  )}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </aside>

        {/* Preview Canvas */}
        <div className="bg-background p-4 sm:p-6 space-y-5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-semibold tracking-tight text-foreground capitalize">
                {activeTab}
              </h3>
              <p className="text-xs text-muted-foreground">
                {activeTab === "dashboard" &&
                  "Snapshot of habit progress, streaks, and upcoming deadlines."}
                {activeTab === "today" &&
                  "Log boolean, duration, count, and numerical targets."}
                {activeTab === "tasks" &&
                  "One-time deliverables tracked separately from recurring habits."}
                {activeTab === "calendar" &&
                  "Rest days stay neutral; task deadlines display distinctly."}
              </p>
            </div>
            <span className="hidden sm:inline-flex items-center rounded-full border border-[#4A75F5]/25 bg-[#4A75F5]/10 px-2.5 py-0.5 text-[11px] font-medium text-[#2E55CC] dark:text-[#84A4FF]">
              Interactive preview
            </span>
          </div>

          {activeTab === "dashboard" && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {[
                  { label: "Measurement", value: "4 types", note: "Boolean to duration" },
                  { label: "Analytics", value: "5 ranges", note: "Daily to custom" },
                  { label: "Task states", value: "6 states", note: "Derived overdue" },
                ].map((stat) => (
                  <div
                    key={stat.label}
                    className="rounded-lg border border-border bg-card p-3.5 space-y-1"
                  >
                    <p className="text-[11px] text-muted-foreground">{stat.label}</p>
                    <p className="text-lg font-semibold tabular-nums text-foreground">
                      {stat.value}
                    </p>
                    <p className="text-[11px] text-muted-foreground">{stat.note}</p>
                  </div>
                ))}
              </div>
              <div className="rounded-lg border border-border bg-card p-4 space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium inline-flex items-center gap-1.5">
                    <BarChart3 className="h-3.5 w-3.5 text-[#4A75F5]" />
                    Core workflow loop
                  </span>
                  <span className="text-muted-foreground">PostgreSQL + RLS</span>
                </div>
                <div className="flex items-end gap-2 h-24 pt-2">
                  {[38, 52, 46, 68, 74, 62, 84, 79, 92, 86, 94, 88].map((h, i) => (
                    <div
                      key={i}
                      className="flex-1 rounded-t-sm bg-[#4A75F5]/20 overflow-hidden"
                      style={{ height: `${h}%` }}
                    >
                      <div className="h-full w-full bg-[#4A75F5]" style={{ opacity: 0.45 + i * 0.045 }} />
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {activeTab === "today" && (
            <div className="space-y-2.5">
              {[
                { name: "Boolean check-in", meta: "Complete, partial, or skip with reason", done: true },
                { name: "Duration target", meta: "Log hours or minutes against your goal", done: false },
                { name: "Count / numerical log", meta: "Track pages, problems, or kilometres", done: false },
              ].map((row) => (
                <div
                  key={row.name}
                  className="flex items-center justify-between gap-3 rounded-lg border border-border bg-card p-3.5"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={cn(
                        "flex h-6 w-6 shrink-0 items-center justify-center rounded-md border",
                        row.done
                          ? "border-[#4A75F5] bg-[#4A75F5] text-white"
                          : "border-border bg-background"
                      )}
                    >
                      {row.done && <Check className="h-3.5 w-3.5" />}
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-medium truncate">{row.name}</p>
                      <p className="text-xs text-muted-foreground truncate">{row.meta}</p>
                    </div>
                  </div>
                  <span className="hidden sm:inline text-xs font-medium text-[#4A75F5]">
                    {row.done ? "Logged" : "Pending"}
                  </span>
                </div>
              ))}
            </div>
          )}

          {activeTab === "tasks" && (
            <div className="space-y-2.5">
              {[
                { title: "Percentage progress mode", tag: "Manual slider", badge: "Flexible" },
                { title: "Subtask progress mode", tag: "Auto-calculated completion", badge: "Structured" },
                { title: "Deadline history log", tag: "Original date preserved", badge: "Auditable" },
              ].map((item) => (
                <div
                  key={item.title}
                  className="flex items-center justify-between gap-3 rounded-lg border border-border bg-card p-3.5"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium truncate">{item.title}</p>
                    <p className="text-xs text-muted-foreground truncate">{item.tag}</p>
                  </div>
                  <span className="rounded-md border border-[#4A75F5]/25 bg-[#4A75F5]/10 px-2 py-0.5 text-[11px] font-medium text-[#2E55CC] dark:text-[#84A4FF] shrink-0">
                    {item.badge}
                  </span>
                </div>
              ))}
            </div>
          )}

          {activeTab === "calendar" && (
            <div className="rounded-lg border border-border bg-card p-4 space-y-3">
              <div className="grid grid-cols-7 gap-1.5 text-center text-[10px] font-medium text-muted-foreground">
                {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
                  <span key={d}>{d}</span>
                ))}
              </div>
              <div className="grid grid-cols-7 gap-1.5">
                {Array.from({ length: 28 }).map((_, i) => {
                  const hasTask = i === 10 || i === 18 || i === 24;
                  const level = i % 5 === 0 ? "bg-muted/70" : i % 3 === 0 ? "bg-[#4A75F5]/35" : "bg-[#4A75F5]";
                  return (
                    <div
                      key={i}
                      className="flex h-9 flex-col items-center justify-center gap-1 rounded-md border border-border bg-background text-[11px] tabular-nums"
                    >
                      <span>{i + 1}</span>
                      <span className="flex items-center gap-0.5">
                        <span className={cn("h-1.5 w-1.5 rounded-full", level)} />
                        {hasTask && (
                          <span className="h-1.5 w-1.5 rounded-[1px] bg-indigo-500" />
                        )}
                      </span>
                    </div>
                  );
                })}
              </div>
              <div className="flex items-center gap-4 text-[11px] text-muted-foreground pt-1">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-[#4A75F5]" />
                  Habit status
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-[1px] bg-indigo-500" />
                  Task deadline
                </span>
                <span className="inline-flex items-center gap-1.5 ml-auto">
                  <ListChecks className="h-3.5 w-3.5" />
                  Leap-year safe
                </span>
              </div>
            </div>
          )}
        </div>
      </div>
    </ContainerScroll>
  );
}
