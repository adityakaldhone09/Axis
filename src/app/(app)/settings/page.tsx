import type { Metadata } from "next";
import { getWorkspaceIdentity } from "@/lib/data/workspace";
import { SettingsForm } from "@/components/settings/settings-form";

export const metadata: Metadata = {
  title: "Settings",
  description: "Configure theme, timezone, analytics defaults, reminders, and data export.",
};

export const instant = false;

export default async function SettingsPage() {
  const ctx = await getWorkspaceIdentity();

  return (
    <SettingsForm
      initialDisplayName={ctx.profile?.display_name ?? ""}
      initialTheme={ctx.settings?.theme ?? "system"}
      initialTimezone={ctx.timezone}
      initialWeekStartsOn={ctx.settings?.week_starts_on ?? 1}
      initialDateFormat={ctx.settings?.date_format ?? "MMM d, yyyy"}
      initialDefaultPeriod={ctx.settings?.default_analytics_period ?? "monthly"}
      initialRemindersEnabled={ctx.settings?.reminders_enabled ?? true}
    />
  );
}
