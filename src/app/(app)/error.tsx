"use client";
import { Button } from "@/components/ui/button";
export default function WorkspaceError({ reset }: { reset: () => void }) {
  return <div role="alert" className="mx-auto max-w-md space-y-3 py-12">
    <h1 className="text-2xl">Unable to load your workspace</h1>
    <p className="text-sm text-muted-foreground">Your data has not been changed. Try loading this page again.</p>
    <Button onClick={reset}>Try again</Button>
  </div>;
}
