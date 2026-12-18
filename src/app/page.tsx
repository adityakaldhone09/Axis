import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, BarChart3, CalendarDays, CheckCircle2, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getWorkspaceContext } from "@/lib/data/workspace";
import { enterDemoModeAction } from "@/app/actions/auth";

export default async function HomePage() {
  const ctx = await getWorkspaceContext();
  if (ctx.user) {
    redirect("/dashboard");
  }

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <header className="border-b border-border bg-card">
        <div className="mx-auto max-w-5xl px-4 h-14 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="h-7 w-7 rounded-md bg-teal-600 dark:bg-teal-500 flex items-center justify-center text-white font-semibold text-sm">
              A
            </div>
            <span className="font-semibold tracking-tight text-base">Axis</span>
          </div>
          <div className="flex items-center gap-2">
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

      <main className="flex-1 flex items-center">
        <div className="mx-auto max-w-5xl px-4 py-16 sm:py-24">
          <div className="max-w-2xl space-y-6">
            <p className="text-xs font-mono uppercase tracking-widest text-teal-600 dark:text-teal-400">
              Intent → Execution → Measurement → Analysis → Improvement
            </p>
            <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-foreground">
              Precision habit tracking and consistency analytics.
            </h1>
            <p className="text-base text-muted-foreground leading-relaxed">
              Axis turns daily execution into measurable signal. Track boolean,
              duration, count, and numerical targets, inspect your calendar
              history, and uncover real consistency patterns across weeks,
              months, and years.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-2">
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
              <form action={enterDemoModeAction}>
                <Button type="submit" variant="secondary" size="lg">
                  Try Demo Account
                </Button>
              </form>
            </div>
          </div>

          <div className="mt-16 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-lg border border-border bg-card p-5 space-y-2">
              <CheckCircle2 className="h-5 w-5 text-teal-600 dark:text-teal-400" />
              <h2 className="text-sm font-semibold">Measurable Execution</h2>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Track hours, pages, problems solved, or simple daily check-ins
                with partial and skip states.
              </p>
            </div>
            <div className="rounded-lg border border-border bg-card p-5 space-y-2">
              <CalendarDays className="h-5 w-5 text-teal-600 dark:text-teal-400" />
              <h2 className="text-sm font-semibold">Honest History</h2>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Monthly calendar and yearly heatmap that respect rest days,
                pauses, and schedule changes.
              </p>
            </div>
            <div className="rounded-lg border border-border bg-card p-5 space-y-2">
              <BarChart3 className="h-5 w-5 text-teal-600 dark:text-teal-400" />
              <h2 className="text-sm font-semibold">Multi-Scale Analytics</h2>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Daily, weekly, monthly, yearly, and custom range breakdowns
                computed from actual logs.
              </p>
            </div>
            <div className="rounded-lg border border-border bg-card p-5 space-y-2">
              <Sparkles className="h-5 w-5 text-teal-600 dark:text-teal-400" />
              <h2 className="text-sm font-semibold">Grounded Insights</h2>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Natural-language habit creation and personal performance queries
                backed by your stored records.
              </p>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
