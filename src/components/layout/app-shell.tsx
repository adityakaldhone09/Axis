"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTheme } from "next-themes";
import {
  LayoutDashboard,
  CheckSquare,
  ListChecks,
  CalendarDays,
  BarChart3,
  Sparkles,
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
import { signOutAction } from "@/app/actions/auth";

const NAV_ITEMS = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/today", label: "Today", icon: CheckSquare },
  { href: "/habits", label: "My Habits", icon: ListChecks },
  { href: "/calendar", label: "Calendar", icon: CalendarDays },
  { href: "/analytics", label: "Analytics", icon: BarChart3 },
  { href: "/insights", label: "AI Insights", icon: Sparkles },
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
      <aside className="hidden md:flex md:w-60 md:flex-col md:fixed md:inset-y-0 border-r border-border bg-card">
        <div className="flex h-14 items-center justify-between px-5 border-b border-border">
          <aside className="hidden md:flex md:w-60 md:flex-col md:fixed md:inset-y-0 border-r border-zinc-800 bg-black text-zinc-100">
            <div className="flex h-14 items-center justify-between px-5 border-b border-zinc-800">
              <Link href="/dashboard" className="flex items-center gap-2.5">
                <div className="h-7 w-7 rounded-md bg-teal-600 dark:bg-teal-500 flex items-center justify-center text-white font-semibold text-sm">
                  A
                </div>
                <span className="font-semibold tracking-tight text-base">Axis</span>
                <span className="font-semibold tracking-tight text-base text-white">Axis</span>
              </Link>
              <Button
                variant="ghost"
                size="icon"
                onClick={toggleTheme}
                aria-label="Toggle theme"
                className="h-8 w-8"
                className="h-8 w-8 text-zinc-400 hover:bg-zinc-900 hover:text-white"
              >
                <Sun className="h-4 w-4 rotate-0 scale-100 transition-all dark:-rotate-90 dark:scale-0" />
                <Moon className="absolute h-4 w-4 rotate-90 scale-0 transition-all dark:rotate-0 dark:scale-100" />
              </Button>
            </div>

            <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1" aria-label="Main navigation">
              {NAV_ITEMS.map((item) => {
                const active =
                  pathname === item.href || pathname.startsWith(`${item.href}/`);
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={cn(
                      "flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors",
                      active
                        ? "bg-secondary text-foreground"
                        : "text-muted-foreground hover:bg-secondary/60 hover:text-foreground"
                          ? "bg-zinc-900 text-white"
                          : "text-zinc-400 hover:bg-zinc-900/70 hover:text-zinc-100"
                    )}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </nav>

            <div className="border-t border-border p-3 space-y-2">
              <div className="border-t border-zinc-800 p-3 space-y-2">
                {userEmail && (
                  <div className="px-2 py-1">
                    <p className="text-xs font-medium truncate">
                      <p className="text-xs font-medium text-zinc-100 truncate">
                        {displayName || userEmail.split("@")[0]}
                      </p>
                      <p className="text-[11px] text-muted-foreground truncate">
                        <p className="text-[11px] text-zinc-400 truncate">
                          {userEmail}
                        </p>
                      </div>
          )}
                      {userEmail ? (
                        <form action={signOutAction}>
                          <Button
                            type="submit"
                            variant="ghost"
                            size="sm"
                            className="w-full justify-start text-muted-foreground hover:text-foreground"
                            className="w-full justify-start text-zinc-400 hover:bg-zinc-900 hover:text-zinc-100"
                          >
                            <LogOut className="h-4 w-4 mr-2" />
                            {isDemo ? "Exit demo" : "Sign out"}
                          </Button>
                        </form>
                      ) : (
                        <Link href="/login">
                          <Button variant="outline" size="sm" className="w-full">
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
              <header className="md:hidden sticky top-0 z-40 flex h-14 items-center justify-between border-b border-border bg-card px-4">
                <Link href="/dashboard" className="flex items-center gap-2">
                  <div className="h-7 w-7 rounded-md bg-teal-600 dark:bg-teal-500 flex items-center justify-center text-white font-semibold text-sm">
                    A
                  </div>
                  <span className="font-semibold tracking-tight">Axis</span>
                </Link>
                <div className="flex items-center gap-1">
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={toggleTheme}
                    aria-label="Toggle theme"
                  >
                    <Sun className="h-4 w-4 dark:hidden" />
                    <Moon className="hidden h-4 w-4 dark:block" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => setMobileOpen((prev) => !prev)}
                    aria-label="Toggle menu"
                  >
                    {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
                  </Button>
                </div>
              </header>

              {/* Mobile Navigation Drawer */}
              {mobileOpen && (
                <div className="md:hidden fixed inset-0 top-14 z-30 bg-background/95 backdrop-blur-xs border-b border-border p-4 space-y-1 overflow-y-auto">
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
                          "flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium",
                          active
                            ? "bg-secondary text-foreground"
                            : "text-muted-foreground hover:bg-secondary/60 hover:text-foreground"
                        )}
                      >
                        <Icon className="h-4 w-4" />
                        <span>{item.label}</span>
                      </Link>
                    );
                  })}
                  {userEmail && (
                    <form action={signOutAction} className="pt-4 border-t border-border">
                      <Button
                        type="submit"
                        variant="ghost"
                        size="sm"
                        className="w-full justify-start text-muted-foreground"
                      >
                        <LogOut className="h-4 w-4 mr-2" />
                        Sign out
                      </Button>
                    </form>
                  )}
                </div>
              )}

              {/* Main Content */}
              <main className="flex-1 md:pl-60">
                {isDemo && (
                  <div className="border-b border-teal-500/25 bg-teal-500/10 px-4 py-2 text-xs text-teal-800 dark:text-teal-300 flex items-center justify-between gap-2">
                    <span>
                      Viewing <strong>Demo Account</strong> (<code className="font-mono">demo@axis.app</code>) with 60 days of sample tracking history. Today&apos;s logs are interactive.
                    </span>
                  </div>
                )}
                {!supabaseConfigured && !isDemo && (
                  <div className="border-b border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-800 dark:text-amber-300 flex items-center gap-2">
                    <AlertTriangle className="h-4 w-4 shrink-0" />
                    <span>
                      Supabase environment variables are not configured. Set{" "}
                      <code className="font-mono">NEXT_PUBLIC_SUPABASE_URL</code> and{" "}
                      <code className="font-mono">NEXT_PUBLIC_SUPABASE_ANON_KEY</code> in{" "}
                      <code className="font-mono">.env.local</code> and apply{" "}
                      <code className="font-mono">supabase/migrations/001_initial_schema.sql</code>{" "}
                      to enable persistence.
                    </span>
                  </div>
                )}
                <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8">
                  {children}
                </div>
              </main>
            </div>
            );
}
