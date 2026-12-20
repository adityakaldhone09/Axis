import "server-only";
import { createClient } from "@supabase/supabase-js";
import { createHmac } from "node:crypto";
import { headers } from "next/headers";
import { getSupabaseEnv } from "@/lib/supabase/env";

export function codeAdmin() {
  const { url } = getSupabaseEnv();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key || !/^[a-fA-F0-9]{64}$/.test(process.env.ACCOUNT_CODE_ENCRYPTION_KEY ?? "")) throw new Error("Account code is unavailable");
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}
export async function consumeAttempts(identity: string, purpose: string) {
  const requestHeaders = await headers();
  // Only trust Vercel's overwritten platform header; elsewhere share a conservative bucket.
  const ip = process.env.VERCEL === "1" ? requestHeaders.get("x-vercel-forwarded-for") ?? "unknown" : "local";
  const admin = codeAdmin();
  const secret = process.env.ACCOUNT_CODE_ENCRYPTION_KEY!;
  // Reserve the source bucket first, so blocked sources cannot grow arbitrary
  // account buckets by submitting new email addresses indefinitely.
  const buckets = [[`${purpose}:ip:${ip}`, 30], [`${purpose}:account:${identity}`, 5]] as const;
  for (const [value, limit] of buckets) {
    const result = await admin.rpc("consume_account_code_attempt", {
      p_bucket: createHmac("sha256", secret).update(value).digest("hex"), p_limit: limit,
    });
    if (result.error || result.data !== true) throw new Error("Try again later");
  }
}
export async function auditCode(event: string, userId?: string) {
  const { error } = await codeAdmin().from("account_code_audit").insert({ event, user_id: userId ?? null });
  if (error) throw new Error("Unable to record security event");
}
