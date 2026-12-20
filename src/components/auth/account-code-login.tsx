"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { requestAccountCodeLogin, verifyAccountCodeLogin } from "@/app/actions/account-code";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function AccountCodeLogin({ redirectTo }: { redirectTo: string }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [token, setToken] = useState("");
  const [step, setStep] = useState<"code" | "email">("code");
  const [busy, setBusy] = useState(false);
  return <form className="space-y-4" onSubmit={async e => {
    e.preventDefault(); setBusy(true);
    try {
      if (step === "code") {
        const result = await requestAccountCodeLogin(email, code);
        setCode(""); setStep("email"); toast.message(result.message);
      } else {
        const result = await verifyAccountCodeLogin(email, token);
        setToken("");
        if (result.error) { toast.error(result.error); setStep("code"); }
        else { router.push(redirectTo); router.refresh(); }
      }
    } catch { toast.error("Unable to sign in. Try again."); }
    finally { setBusy(false); }
  }}>
    <div className="space-y-1.5"><Label htmlFor="code-email">Email</Label><Input id="code-email" type="email" autoComplete="email" required value={email} disabled={busy || step === "email"} onChange={e => setEmail(e.target.value)} /></div>
    {step === "code" ? <div className="space-y-1.5"><Label htmlFor="login-account-code">Account access code</Label><Input id="login-account-code" type="password" inputMode="numeric" maxLength={4} pattern="[0-9]{4}" autoComplete="off" required value={code} disabled={busy} onChange={e => setCode(e.target.value.replace(/\D/g, ""))} /><p className="text-xs text-muted-foreground">You’ll also verify a code sent to your email.</p></div> : <div className="space-y-1.5"><Label htmlFor="email-verification">Email verification code</Label><Input id="email-verification" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6,10}" maxLength={10} required value={token} disabled={busy} onChange={e => setToken(e.target.value.replace(/\D/g, ""))} /><p className="text-xs text-muted-foreground">If your account details are valid, a verification code is on its way. Check your spam folder too.</p></div>}
    <Button className="w-full" disabled={busy}>{busy ? "Verifying…" : step === "code" ? "Continue with email verification" : "Verify and sign in"}</Button>
    {step === "email" && <Button type="button" variant="ghost" disabled={busy} onClick={() => { setStep("code"); setToken(""); }}>Start again</Button>}
  </form>;
}
