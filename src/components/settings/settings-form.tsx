"use client";

import { AccountCodeSettings } from "@/components/settings/account-code-settings";
import * as React from "react";
import { useTheme } from "next-themes";
import { Download } from "lucide-react";
import { toast } from "sonner";
import type { AnalyticsPeriod, ThemePreference } from "@/types/database";
import { COMMON_TIMEZONES } from "@/lib/habits/constants";
import { updateSettingsAction } from "@/app/actions/settings";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";

interface SettingsFormProps {
  initialDisplayName: string;
  initialTheme: ThemePreference;
  initialTimezone: string;
  initialWeekStartsOn: 0 | 1;
  initialDateFormat: string;
  initialDefaultPeriod: AnalyticsPeriod;
  initialRemindersEnabled: boolean;
}

export function SettingsForm({
  initialDisplayName,
  initialTheme,
  initialTimezone,
  initialWeekStartsOn,
  initialDateFormat,
  initialDefaultPeriod,
  initialRemindersEnabled,
}: SettingsFormProps) {
  const { setTheme: applyTheme } = useTheme();
  const [displayName, setDisplayName] = React.useState(initialDisplayName);
  const [theme, setTheme] = React.useState<ThemePreference>(initialTheme);
  const [timezone, setTimezone] = React.useState(initialTimezone);
  const [weekStartsOn, setWeekStartsOn] = React.useState<0 | 1>(
    initialWeekStartsOn
  );
  const [dateFormat, setDateFormat] = React.useState(initialDateFormat);
  const [defaultPeriod, setDefaultPeriod] = React.useState<AnalyticsPeriod>(
    initialDefaultPeriod
  );
  const [remindersEnabled, setRemindersEnabled] = React.useState(
    initialRemindersEnabled
  );
  const [saving, setSaving] = React.useState(false);

  const timezoneOptions = React.useMemo(() => {
    const set = new Set<string>(COMMON_TIMEZONES);
    if (timezone) set.add(timezone);
    return Array.from(set);
  }, [timezone]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await updateSettingsAction({
        display_name: displayName, theme, timezone, week_starts_on: weekStartsOn,
        date_format: dateFormat, default_analytics_period: defaultPeriod,
        reminders_enabled: remindersEnabled,
      });
      if (res.error) { toast.error(res.error); return; }
      applyTheme(theme);
      toast.success("Settings saved");
    } catch { toast.error("Unable to save settings. Try again."); }
    finally { setSaving(false); }
  };

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>
        <p className="text-sm text-muted-foreground">
          Configure your profile, timezone, analytics defaults, and data export.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>Preferences</CardTitle>
            <CardDescription>
              Personalize how Axis displays dates, weeks, and themes.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="display-name">Display name</Label>
              <Input
                id="display-name"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Your name"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="theme-select">Theme</Label>
                <Select
                  id="theme-select"
                  value={theme}
                  onChange={(e) => setTheme(e.target.value as ThemePreference)}
                >
                  <option value="system">System</option>
                  <option value="light">Light</option>
                  <option value="dark">Dark</option>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="tz-select">Timezone</Label>
                <Select
                  id="tz-select"
                  value={timezone}
                  onChange={(e) => setTimezone(e.target.value)}
                >
                  {timezoneOptions.map((tz) => (
                    <option key={tz} value={tz}>
                      {tz}
                    </option>
                  ))}
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="week-start">Week starts on</Label>
                <Select
                  id="week-start"
                  value={String(weekStartsOn)}
                  onChange={(e) =>
                    setWeekStartsOn(Number(e.target.value) as 0 | 1)
                  }
                >
                  <option value="1">Monday</option>
                  <option value="0">Sunday</option>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="date-format">Date format</Label>
                <Select
                  id="date-format"
                  value={dateFormat}
                  onChange={(e) => setDateFormat(e.target.value)}
                >
                  <option value="MMM d, yyyy">MMM d, yyyy</option>
                  <option value="yyyy-MM-dd">yyyy-MM-dd</option>
                  <option value="dd/MM/yyyy">dd/MM/yyyy</option>
                  <option value="MM/dd/yyyy">MM/dd/yyyy</option>
                </Select>
              </div>

              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="default-period">Default analytics period</Label>
                <Select
                  id="default-period"
                  value={defaultPeriod}
                  onChange={(e) =>
                    setDefaultPeriod(e.target.value as AnalyticsPeriod)
                  }
                >
                  <option value="daily">Daily</option>
                  <option value="weekly">Weekly</option>
                  <option value="monthly">Monthly</option>
                  <option value="yearly">Yearly</option>
                </Select>
              </div>
            </div>

            <div className="flex items-center justify-between pt-2">
              <div>
                <Label>Reminders enabled</Label>
                <p className="text-xs text-muted-foreground">
                  Show scheduled reminder times on your habits
                </p>
              </div>
              <Switch
                checked={remindersEnabled}
                onCheckedChange={setRemindersEnabled}
                aria-label="Enable reminders"
              />
            </div>

            <div className="pt-2">
              <Button type="submit" disabled={saving}>
                {saving ? "Saving..." : "Save settings"}
              </Button>
            </div>
          </CardContent>
        </Card>
      </form>

      <AccountCodeSettings />

      <Card>
        <CardHeader>
          <CardTitle>Data Export</CardTitle>
          <CardDescription>
            Download your habits and complete tracking history at any time.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-3">
          <a href="/api/export?format=csv" className={buttonVariants({ variant: "outline", size: "sm" })}>
              <Download className="h-4 w-4 mr-1.5" />
              Export CSV
          </a>
          <a href="/api/export?format=json" className={buttonVariants({ variant: "outline", size: "sm" })}>
              <Download className="h-4 w-4 mr-1.5" />
              Export JSON
          </a>
        </CardContent>
      </Card>
    </div>
  );
}
