"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTheme } from "next-themes";
import {
  LayoutDashboard,
  CheckSquare,
  ListChecks,
  CalendarClock,
  CalendarDays,
  BarChart3,
  MessageSquareText,
  FileText,
  Settings,
  LogOut,
  Menu,
  X,
  Sun,
  Moon,
  AlertTriangle,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { AxisLogo } from "@/components/layout/axis-logo";
import { signOutAction } from "@/app/actions/auth";

const NAV_ITEMS = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/today", label: "Today", icon: CheckSquare },
  { href: "/habits", label: "My Habits", icon: ListChecks },
  { href: "/tasks", label: "Tasks & Deadlines", icon: CalendarClock },
  { href: "/calendar", label: "Calendar", icon: CalendarDays },
  { href: "/analytics", label: "Analytics", icon: BarChart3 },
  { href: "/insights", label: "AI Insights", icon: MessageSquareText },
  { href: "/reviews", label: "Reviews", icon: FileText },
  { href: "/settings", label: "Settings", icon: Settings },
] as const;

export function AppShell({
  children,
  userEmail,
  displayName,
  supabaseConfigured,
  isDemo = false,
}: {
  children: React.ReactNode;
  userEmail?: string | null;
  displayName?: string | null;
  supabaseConfigured: boolean;
  isDemo?: boolean;
}) {
  const pathname = usePathname();
  const { theme, setTheme } = useTheme();
  const [mobileOpen, setMobileOpen] = React.useState(false);

  const toggleTheme = () => {
    setTheme(theme === "dark" ? "light" : "dark");
  };

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-background">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:w-60 md:flex-col md:fixed md:inset-y-0 border-r border-zinc-800 bg-black text-zinc-100">
        <div className="flex h-14 items-center justify-between px-5 border-b border-zinc-800">
          <Link href="/dashboard" className="flex items-center">
            <AxisLogo variant="dark" size={26} />
          </Link>
          <Button
            variant="ghost"
            size="icon"
            onClick={toggleTheme}
            aria-label="Toggle theme"
            className="h-8 w-8 text-zinc-400 hover:bg-zinc-900 hover:text-white"
          >
            <Sun className="h-4 w-4 rotate-0 scale-100 transition-all dark:-rotate-90 dark:scale-0" />
            <Moon className="absolute h-4 w-4 rotate-90 scale-0 transition-all dark:rotate-0 dark:scale-100" />
          </Button>
        </div>

        <nav
          className="flex-1 overflow-y-auto px-3 py-4 space-y-1"
          aria-label="Main navigation"
        >
          {NAV_ITEMS.map((item) => {
            const active =
              pathname === item.href || pathname.startsWith(`${item.href}/`);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "relative flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors",
                  active
                    ? "bg-white/10 text-white before:absolute before:left-0 before:top-1.5 before:bottom-1.5 before:w-0.5 before:rounded-full before:bg-[#4A75F5]"
                    : "text-zinc-400 hover:bg-white/5 hover:text-zinc-100"
                )}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-zinc-800 p-3 space-y-2">
          {userEmail && (
            <div className="px-2 py-1">
              <p className="text-xs font-medium text-zinc-100 truncate">
                {displayName || userEmail.split("@")[0]}
              </p>
              <p className="text-[11px] text-zinc-400 truncate">{userEmail}</p>
            </div>
          )}
          {userEmail ? (
            <form action={signOutAction}>
              <Button
                type="submit"
                variant="ghost"
                size="sm"
                className="w-full justify-start text-zinc-400 hover:bg-zinc-900 hover:text-zinc-100"
              >
                <LogOut className="h-4 w-4 mr-2" />
                {isDemo ? "Exit demo" : "Sign out"}
              </Button>
            </form>
          ) : (
            <Link href="/login">
              <Button
                variant="outline"
                size="sm"
                className="w-full border-zinc-800 bg-zinc-950 text-zinc-100 hover:bg-zinc-900"
              >
                Sign in
              </Button>
            </Link>
          )}
        </div>
      </aside>

      {/* Mobile Header */}
      <header className="md:hidden sticky top-0 z-40 flex h-14 items-center justify-between border-b border-zinc-800 bg-black px-4 text-zinc-100">
        <Link href="/dashboard" className="flex items-center min-h-[44px]">
          <AxisLogo variant="dark" size={24} />
        </Link>
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon"
            onClick={toggleTheme}
            aria-label="Toggle theme"
            className="h-11 w-11 text-zinc-300 hover:bg-white/10 hover:text-white"
          >
            <Sun className="h-4 w-4 dark:hidden" />
            <Moon className="hidden h-4 w-4 dark:block" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label="Toggle menu"
            className="h-11 w-11 text-zinc-300 hover:bg-white/10 hover:text-white"
          >
            {mobileOpen ? (
              <X className="h-5 w-5" />
            ) : (
              <Menu className="h-5 w-5" />
            )}
          </Button>
        </div>
      </header>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <div className="md:hidden fixed inset-0 top-14 z-50 bg-black/95 backdrop-blur-xs border-b border-zinc-800 p-4 space-y-1 overflow-y-auto pb-24">
          {NAV_ITEMS.map((item) => {
            const active =
              pathname === item.href || pathname.startsWith(`${item.href}/`);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={cn(
                  "relative flex items-center gap-3 rounded-md px-3 py-3 text-sm font-medium min-h-[44px]",
                  active
                    ? "bg-white/10 text-white before:absolute before:left-0 before:top-2 before:bottom-2 before:w-0.5 before:rounded-full before:bg-[#4A75F5]"
                    : "text-zinc-400 hover:bg-white/5 hover:text-white"
                )}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}
          {userEmail && (
            <form
              action={signOutAction}
              className="pt-4 mt-2 border-t border-zinc-800"
            >
              <Button
                type="submit"
                variant="ghost"
                size="sm"
                className="w-full justify-start min-h-[44px] text-zinc-400 hover:bg-white/10 hover:text-white"
              >
                <LogOut className="h-4 w-4 mr-2" />
                {isDemo ? "Exit demo" : "Sign out"}
              </Button>
            </form>
          )}
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 min-w-0 md:pl-60">
        {isDemo && (
          <div className="border-b border-[#4A75F5]/25 bg-[#4A75F5]/10 px-4 py-2 text-xs text-[#2648B3] dark:text-[#9CB6FF] flex items-center justify-between gap-2">
            <span>
              Viewing <strong>Demo Account</strong> (
              <code className="font-mono">demo@axis.app</code>) with 60 days of
              sample tracking history. Today&apos;s logs are interactive.
            </span>
          </div>
        )}
        {!supabaseConfigured && !isDemo && (
          <div className="border-b border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-800 dark:text-amber-300 flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>
              Supabase environment variables are not configured. Set{" "}
              <code className="font-mono">NEXT_PUBLIC_SUPABASE_URL</code> and{" "}
              <code className="font-mono">NEXT_PUBLIC_SUPABASE_ANON_KEY</code>{" "}
              in <code className="font-mono">.env.local</code> and apply{" "}
              <code className="font-mono">
                supabase/migrations/001_initial_schema.sql
              </code>{" "}
              to enable persistence.
            </span>
          </div>
        )}
        <div className="mx-auto max-w-6xl px-4 py-5 pb-24 sm:px-6 md:py-6 md:pb-8 lg:px-8">
          {children}
        </div>
      </main>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile quick navigation"
        className="md:hidden fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-border bg-card/95 backdrop-blur-xs pb-[env(safe-area-inset-bottom)]"
      >
        {[
          { href: "/dashboard", label: "Home", icon: LayoutDashboard },
          { href: "/today", label: "Today", icon: CheckSquare },
          { href: "/habits", label: "Habits", icon: ListChecks },
          { href: "/tasks", label: "Tasks", icon: CalendarClock },
          { href: "/analytics", label: "Stats", icon: BarChart3 },
        ].map((item) => {
          const active =
            pathname === item.href || pathname.startsWith(`${item.href}/`);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex flex-col items-center justify-center gap-1 py-2 min-h-[56px] text-[10px] font-medium transition-colors",
                active
                  ? "text-[#4A75F5]"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <Icon className="h-4.5 w-4.5 shrink-0" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
