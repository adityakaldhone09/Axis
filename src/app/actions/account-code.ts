"use server";

import { cookies } from "next/headers";
import { createClient as isolatedClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { codeAdmin, consumeAttempts, auditCode } from "@/lib/security/account-code";
import { decryptCode, encryptCode, generateCode, matchesCode, validateCode } from "@/lib/security/code-crypto";

const genericError = "Unable to verify. Check your details or try again later.";
const challengeCookie = "axis-code-challenge";

export async function manageAccountCode(input: { action: "set" | "regenerate" | "reveal" | "disable"; password: string; code?: string }) {
  try {
    if (!["set", "regenerate", "reveal", "disable"].includes(input.action) || typeof input.password !== "string" || input.password.length > 1024) throw new Error("Invalid request");
    const supabase = await createClient();
    const { data: { user }, error } = await supabase.auth.getUser();
    if (error || !user?.email) throw new Error("Unauthorized");
    await consumeAttempts(user.id, "manage");
    const { url, key } = getSupabaseEnv();
    const verifier = isolatedClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
    const verified = await verifier.auth.signInWithPassword({ email: user.email, password: input.password });
    if (verified.error || verified.data.user?.id !== user.id) throw new Error("Reauthentication required");
    // The temporary password-verification session never reaches the browser.
    await verifier.auth.signOut({ scope: "local" });
    const admin = codeAdmin();
    if (input.action === "reveal") {
      const { data, error } = await admin.from("account_access_codes").select("encrypted_code").eq("user_id", user.id).maybeSingle();
      if (error) throw error;
      if (!data) return { error: "No account code is enabled. Set one first." };
      await auditCode("reveal", user.id);
      return { code: decryptCode(data.encrypted_code, user.id), success: true };
    }
    if (input.action === "disable") {
      const { error } = await admin.rpc("write_account_code", { p_user: user.id, p_encrypted: null });
      if (error) throw error;
      return { success: true };
    }
    const code = input.action === "regenerate" ? generateCode() : input.code;
    if (!validateCode(code)) return { error: "Enter exactly four digits." };
    const { error: writeError } = await admin.rpc("write_account_code", { p_user: user.id, p_encrypted: encryptCode(code, user.id) });
    if (writeError) throw writeError;
    return { success: true };
  } catch {
    return { error: genericError };
  }
}

export async function requestAccountCodeLogin(email: string, code: string) {
  const store = await cookies();
  store.delete(challengeCookie);
  try {
    const normalized = typeof email === "string" ? email.trim().toLowerCase() : "";
    if (normalized.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized) || !validateCode(code)) throw new Error("Invalid request");
    await consumeAttempts(normalized, "login");
    const admin = codeAdmin();
    const { data, error } = await admin.rpc("lookup_account_code", { p_email: normalized });
    const record = data?.[0];
    if (error || !record || !matchesCode(code, record.encrypted_code, record.user_id)) {
      await auditCode("denied");
      throw new Error("Invalid credentials");
    }
    const supabase = await createClient();
    const { error: otpError } = await supabase.auth.signInWithOtp({ email: normalized, options: { shouldCreateUser: false } });
    if (otpError) throw otpError;
    const { data: challenge, error: challengeError } = await admin.from("account_code_challenges").insert({ user_id: record.user_id, code_version: record.version }).select("id").single();
    if (challengeError || !challenge) throw new Error("Challenge unavailable");
    await auditCode("login_requested", record.user_id);
    store.set(challengeCookie, challenge.id, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "strict", path: "/", maxAge: 600 });
  } catch {
    // Identical response for absent accounts, invalid codes, limits and provider errors.
  }
  return { success: true, message: "If your details are valid, check your email for a verification code." };
}

export async function verifyAccountCodeLogin(email: string, token: string) {
  try {
    if (typeof email !== "string" || email.length > 254 || typeof token !== "string" || !/^\d{6,10}$/.test(token)) throw new Error("Invalid request");
    const normalized = email.trim().toLowerCase();
    await consumeAttempts(normalized, "otp");
    const store = await cookies();
    const id = store.get(challengeCookie)?.value;
    store.delete(challengeCookie);
    if (!id || !/^[0-9a-f-]{36}$/.test(id)) throw new Error("Missing challenge");
    const admin = codeAdmin();
    // Consume once, even on a failed OTP; retry starts with the account code again.
    const { data: challenge, error } = await admin.from("account_code_challenges").delete().eq("id", id).gt("expires_at", new Date().toISOString()).select("user_id,code_version").maybeSingle();
    if (error || !challenge) throw new Error("Expired challenge");
    const { data: records, error: lookupError } = await admin.rpc("lookup_account_code", { p_email: normalized });
    const record = records?.[0];
    if (lookupError || !record || record.user_id !== challenge.user_id || record.version !== challenge.code_version) throw new Error("Code changed");
    await auditCode("otp_attempt", record.user_id);
    const supabase = await createClient();
    const verified = await supabase.auth.verifyOtp({ email: normalized, token, type: "email" });
    if (verified.error || verified.data.user?.id !== record.user_id) {
      if (verified.data.session) await supabase.auth.signOut({ scope: "local" });
      throw new Error("Verification failed");
    }
    try { await auditCode("login_verified", record.user_id); } catch { await supabase.auth.signOut({ scope: "local" }); throw new Error("Audit unavailable"); }
    return { success: true };
  } catch {
    return { error: genericError + " Start again with your account code." };
  }
}
