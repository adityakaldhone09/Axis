import { getWorkspaceContext } from "@/lib/data/workspace";
import { SettingsForm } from "@/components/settings/settings-form";

export const instant = false;

export default async function SettingsPage() {
  const ctx = await getWorkspaceContext();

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
