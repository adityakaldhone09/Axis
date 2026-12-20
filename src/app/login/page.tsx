"use client";

import { AccountCodeLogin } from "@/components/auth/account-code-login";
import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { signInAction } from "@/app/actions/auth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AxisLogo } from "@/components/layout/axis-logo";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const requestedPath = searchParams.get("redirectTo") || "/dashboard";
  const redirectTo = /^\/(?![\/\\])/.test(requestedPath) && !/[\\\x00-\x20]/.test(requestedPath) ? requestedPath : "/dashboard";
  const [useCode, setUseCode] = React.useState(false);
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [loading, setLoading] = React.useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await signInAction({ email, password });
      if (res.error) { toast.error(res.error); return; }
      toast.success("Welcome back to Axis");
      router.push(redirectTo);
      router.refresh();
    } catch { toast.error("Unable to sign in. Try again."); }
    finally { setLoading(false); }
  };

  return (
    <Card className="w-full max-w-sm">
      <CardHeader className="space-y-1">
        <div className="mb-2">
          <AxisLogo size={28} />
        </div>
        <CardTitle className="font-display text-2xl font-normal">Sign in</CardTitle>
        <CardDescription>
          {useCode ? "Sign in with your account code and email verification." : "Enter your email and password to access your habits."}
        </CardDescription>
      </CardHeader>
      <CardContent>
        {useCode ? <AccountCodeLogin redirectTo={redirectTo} /> : <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              autoComplete="email"
              required
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="password">Password</Label>
            <Input
              id="password"
              type="password"
              autoComplete="current-password"
              required
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
          <Button type="submit" className="w-full" disabled={loading}>
            {loading ? "Signing in..." : "Sign in"}
          </Button>
        </form>}
        <Button type="button" variant="ghost" className="mt-3 w-full" onClick={() => setUseCode(!useCode)}>{useCode ? "Use password" : "Use account code"}</Button>
        <p className="mt-4 text-center text-xs text-muted-foreground">
          Don&apos;t have an account?{" "}
          <Link href="/signup" className="font-medium text-foreground underline underline-offset-4">
            Create one
          </Link>
        </p>
      </CardContent>
    </Card>
  );
}

export default function LoginPage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-background px-4">
      <React.Suspense fallback={<div className="text-sm text-muted-foreground">Loading...</div>}>
        <LoginForm />
      </React.Suspense>
    </div>
  );
}
