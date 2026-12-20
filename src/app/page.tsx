import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ArrowRight,
  BarChart3,
  CalendarClock,
  CalendarDays,
  Check,
  CheckCircle2,
  ListChecks,
  MessageSquareText,
  ShieldCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { AxisLogo } from "@/components/layout/axis-logo";
import { HeroScrollPreview } from "@/components/landing/hero-scroll-preview";
import { getWorkspaceContext } from "@/lib/data/workspace";

export const instant = false;

export default async function HomePage() {
  const ctx = await getWorkspaceContext();
  if (ctx.user) {
    redirect("/dashboard");
  }

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      {/* Sticky Header */}
      <header className="sticky top-0 z-40 border-b border-border bg-card/90 backdrop-blur-xs">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center shrink-0">
            <AxisLogo size={26} />
          </Link>
          <nav
            aria-label="Landing navigation"
            className="hidden md:flex items-center gap-6 text-sm text-muted-foreground"
          >
            <a
              href="#preview"
              className="hover:text-foreground transition-colors"
            >
              Preview
            </a>
            <a
              href="#features"
              className="hover:text-foreground transition-colors"
            >
              Features
            </a>
            <a
              href="#workflow"
              className="hover:text-foreground transition-colors"
            >
              How it works
            </a>
          </nav>
          <div className="flex items-center gap-2 shrink-0">
            <Link href="/login">
              <Button variant="ghost" size="sm">
                Sign in
              </Button>
            </Link>
            <Link href="/signup">
              <Button size="sm">Get started</Button>
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero */}
        <section className="mx-auto max-w-4xl px-4 sm:px-6 pt-16 pb-8 sm:pt-24 sm:pb-12 text-center">
          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-semibold tracking-tight leading-[1.06] text-foreground">
            Track daily habits and meet every deadline in one calm workspace
          </h1>
          <p className="mx-auto mt-5 max-w-2xl text-base sm:text-lg text-muted-foreground leading-relaxed">
            Axis separates recurring daily consistency from one-time project
            deadlines, backed by PostgreSQL Row Level Security, honest analytics,
            and account-scoped AI insights.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Link href="/signup">
              <Button size="lg">
                Create account
                <ArrowRight className="h-4 w-4 ml-1" />
              </Button>
            </Link>
            <Link href="/login">
              <Button variant="outline" size="lg">
                Sign in
              </Button>
            </Link>
          </div>
          <p className="mt-4 inline-flex items-center gap-1.5 text-xs text-muted-foreground">
            <ShieldCheck className="h-3.5 w-3.5 text-[#4A75F5]" />
            Isolated per-user data with Supabase Auth &amp; PostgreSQL RLS
          </p>
        </section>

        {/* Interactive 3D Scroll Preview */}
        <section id="preview" className="scroll-mt-16">
          <HeroScrollPreview />
        </section>

        {/* Two Pillars: Habits vs Tasks */}
        <section
          id="features"
          className="scroll-mt-16 mx-auto max-w-6xl px-4 sm:px-6 py-16 sm:py-24 space-y-12"
        >
          <div className="max-w-2xl space-y-3">
            <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight">
              Two systems that belong side by side, not mixed together
            </h2>
            <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
              Combining daily habits and one-off deadlines into one percentage
              hides what actually needs attention. Axis keeps them distinct from
              database schema to analytics charts.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="rounded-xl border border-border bg-card p-6 sm:p-8 space-y-5">
              <div className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-[#4A75F5]/10 text-[#4A75F5]">
                <ListChecks className="h-5 w-5" />
              </div>
              <div className="space-y-2">
                <h3 className="text-lg font-semibold tracking-tight">
                  Recurring Habits
                </h3>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  Build repeatable routines with boolean, duration, count, and
                  numerical targets on the exact weekdays you choose.
                </p>
              </div>
              <ul className="space-y-2.5 text-sm text-foreground/90">
                {[
                  "Rest days and paused habits never count as missed",
                  "Partial progress and intentional skips stay distinct",
                  "Schedule-aware streaks and yearly contribution heatmap",
                  "Overachievement tracked separately above 100%",
                ].map((item) => (
                  <li key={item} className="flex items-start gap-2.5">
                    <Check className="h-4 w-4 text-[#4A75F5] mt-0.5 shrink-0" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-xl border border-border bg-card p-6 sm:p-8 space-y-5">
              <div className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-indigo-500/10 text-indigo-600 dark:text-indigo-400">
                <CalendarClock className="h-5 w-5" />
              </div>
              <div className="space-y-2">
                <h3 className="text-lg font-semibold tracking-tight">
                  Tasks &amp; Deadlines
                </h3>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  Plan assignments, project milestones, and deliverables with
                  dynamic timezone-aware deadlines and full change history.
                </p>
              </div>
              <ul className="space-y-2.5 text-sm text-foreground/90">
                {[
                  "Dynamic month-end presets including leap-year February",
                  "Overdue status derived live (completed tasks never go overdue)",
                  "Manual percentage or auto-calculated subtask progress",
                  "On-time vs late completion metrics with deadline history",
                ].map((item) => (
                  <li key={item} className="flex items-start gap-2.5">
                    <Check className="h-4 w-4 text-indigo-500 mt-0.5 shrink-0" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Four Capabilities */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-2">
            <div className="rounded-xl border border-border bg-card p-5 space-y-2.5">
              <CheckCircle2 className="h-5 w-5 text-[#4A75F5]" />
              <h3 className="text-sm font-semibold">Measurable Execution</h3>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Track hours, pages, coding problems, or daily check-ins with
                inline notes and skip reasons.
              </p>
            </div>
            <div className="rounded-xl border border-border bg-card p-5 space-y-2.5">
              <CalendarDays className="h-5 w-5 text-[#4A75F5]" />
              <h3 className="text-sm font-semibold">Honest Calendar</h3>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Monthly view with distinct habit dots, task deadline markers,
                and inline historical editing.
              </p>
            </div>
            <div className="rounded-xl border border-border bg-card p-5 space-y-2.5">
              <BarChart3 className="h-5 w-5 text-[#4A75F5]" />
              <h3 className="text-sm font-semibold">Multi-Scale Analytics</h3>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Daily, weekly, monthly, yearly, and custom date-range reports
                computed from actual logs.
              </p>
            </div>
            <div className="rounded-xl border border-border bg-card p-5 space-y-2.5">
              <MessageSquareText className="h-5 w-5 text-[#4A75F5]" />
              <h3 className="text-sm font-semibold">Scoped AI Insights</h3>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Natural-language habit/task creation and Q&amp;A strictly
                grounded in your stored records.
              </p>
            </div>
          </div>
        </section>

        {/* Workflow Steps */}
        <section
          id="workflow"
          className="scroll-mt-16 border-y border-border bg-card/50"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6 py-16 sm:py-20 space-y-10">
            <div className="max-w-xl space-y-2">
              <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight">
                How Axis fits into your day
              </h2>
              <p className="text-sm text-muted-foreground">
                Three short loops from setup to measurable improvement.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              {[
                {
                  step: "01",
                  title: "Define habits and deadlines",
                  body: "Add recurring habits and one-time tasks manually or parse them from plain English, reviewing every field before saving.",
                },
                {
                  step: "02",
                  title: "Log real progress in seconds",
                  body: "Mark completions, partial effort, or intentional skips on Today, and update subtasks or manual percentages as tasks move forward.",
                },
                {
                  step: "03",
                  title: "Review trends and adjust",
                  body: "Inspect streaks, monthly comparisons, on-time completion rates, and weekly reviews built purely from your saved history.",
                },
              ].map((item) => (
                <div key={item.step} className="space-y-2.5">
                  <span className="font-mono text-xs font-medium text-[#4A75F5] tabular-nums">
                    {item.step}
                  </span>
                  <h3 className="text-base font-semibold tracking-tight">
                    {item.title}
                  </h3>
                  <p className="text-sm text-muted-foreground leading-relaxed">
                    {item.body}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Bottom CTA Band matching Black Sidebar Rail */}
        <section className="mx-auto max-w-6xl px-4 sm:px-6 py-16 sm:py-24">
          <div className="rounded-2xl border border-zinc-800 bg-black px-6 py-12 sm:px-12 sm:py-16 text-center text-white space-y-6">
            <div className="flex justify-center">
              <AxisLogo variant="dark" size={32} showWordmark={false} />
            </div>
            <h2 className="mx-auto max-w-xl text-2xl sm:text-3xl font-semibold tracking-tight">
              Start measuring what actually gets done
            </h2>
            <p className="mx-auto max-w-md text-sm text-zinc-400 leading-relaxed">
              Create your account to track habits, manage deadlines, and export
              your complete history as CSV or JSON whenever you want.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
              <Link href="/signup">
                <Button size="lg">
                  Create account
                  <ArrowRight className="h-4 w-4 ml-1" />
                </Button>
              </Link>
              <Link href="/login">
                <Button
                  variant="outline"
                  size="lg"
                  className="border-zinc-700 bg-zinc-950 text-zinc-100 hover:bg-zinc-900"
                >
                  Sign in
                </Button>
              </Link>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-border bg-card">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-muted-foreground">
          <AxisLogo size={20} wordmarkClassName="text-sm" />
          <p>Built with Next.js, Supabase PostgreSQL, Recharts, and Gemini.</p>
          <div className="flex items-center gap-4">
            <Link href="/login" className="hover:text-foreground transition-colors">
              Sign in
            </Link>
            <Link href="/signup" className="hover:text-foreground transition-colors">
              Create account
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
