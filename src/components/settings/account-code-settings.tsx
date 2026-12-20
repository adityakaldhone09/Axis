"use client";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { manageAccountCode } from "@/app/actions/account-code";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";

export function AccountCodeSettings() {
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [revealed, setRevealed] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!revealed) return;
    const hide = () => setRevealed("");
    const timeout = setTimeout(hide, 30000);
    window.addEventListener("blur", hide);
    return () => { clearTimeout(timeout); window.removeEventListener("blur", hide); };
  }, [revealed]);
  async function run(action: "set" | "regenerate" | "reveal" | "disable") {
    setBusy(true);
    setRevealed("");
    try {
      const result = await manageAccountCode({ action, password, code });
      if (result.error) { toast.error(result.error); return; }
      if (result.code) setRevealed(result.code);
      setCode("");
      toast.success(action === "disable" ? "Account code disabled" : action === "reveal" ? "Code revealed for 30 seconds" : "Account code saved");
    } catch { toast.error("Unable to update your account code. Try again."); }
    finally { setBusy(false); setPassword(""); }
  }
  return <Card>
    <CardHeader><CardTitle>Security</CardTitle><CardDescription>Use a four-digit account access code followed by email verification to sign in. Your password still works.</CardDescription></CardHeader>
    <CardContent className="space-y-4">
      <div className="space-y-1.5"><Label htmlFor="security-password">Confirm your current password</Label><Input id="security-password" type="password" autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} disabled={busy} /><p className="text-xs text-muted-foreground">Required each time you reveal, change or disable your code.</p></div>
      <div className="space-y-1.5"><Label htmlFor="account-code">New account access code</Label><Input id="account-code" type="password" inputMode="numeric" maxLength={4} pattern="[0-9]{4}" autoComplete="off" value={code} onChange={e => setCode(e.target.value.replace(/\D/g, ""))} disabled={busy} placeholder="Four digits" /></div>
      <div className="flex flex-wrap gap-2">
        <Button type="button" disabled={busy || !password || code.length !== 4} onClick={() => run("set")}>Set / change code</Button>
        <Button type="button" variant="outline" disabled={busy || !password} onClick={() => run("regenerate")}>Generate new code</Button>
        <Button type="button" variant="outline" disabled={busy || !password} onClick={() => run("reveal")}>Reveal code</Button>
        <Button type="button" variant="outline" disabled={busy || !password} onClick={() => run("disable")}>Disable code</Button>
      </div>
      <div aria-live="polite" className="flex flex-wrap items-center gap-3">
        <span className="font-mono tabular-nums" aria-label={revealed ? "Revealed account code" : "Account code hidden"}>{revealed || "••••"}</span>
        {revealed && <><Button type="button" variant="outline" size="sm" onClick={() => setRevealed("")}>Hide</Button><Button type="button" variant="outline" size="sm" onClick={async () => { try { await navigator.clipboard.writeText(revealed); toast.success("Code copied"); } catch { toast.error("Unable to copy code"); } }}>Copy</Button></>}
        {busy && <span className="text-sm text-muted-foreground" role="status">Verifying…</span>}
      </div>
    </CardContent>
  </Card>;
}
