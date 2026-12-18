import { AppShell } from "@/components/layout/app-shell";
import { getWorkspaceContext } from "@/lib/data/workspace";

export default async function AppGroupLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const ctx = await getWorkspaceContext();

  return (
    <AppShell
      userEmail={ctx.user?.email}
      displayName={ctx.profile?.display_name}
      supabaseConfigured={ctx.configured}
      isDemo={ctx.isDemo}
    >
      {children}
    </AppShell>
  );
}
