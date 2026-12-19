import { Suspense } from "react";
import { AppShell } from "@/components/layout/app-shell";
import { getShellUser } from "@/lib/data/workspace";
import AppLoading from "./loading";

export const instant = false;

export default async function AppGroupLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const shell = await getShellUser();

  return (
    <AppShell
      userEmail={shell.userEmail}
      displayName={shell.displayName}
      supabaseConfigured={shell.configured}
      isDemo={shell.isDemo}
    >
      <Suspense fallback={<AppLoading />}>{children}</Suspense>
    </AppShell>
  );
}
