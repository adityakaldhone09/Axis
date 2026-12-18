"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { loginSchema, signupSchema } from "@/lib/validations/auth";

export async function signInAction(formData: {
  email: string;
  password: string;
}) {
  if (!isSupabaseConfigured()) {
    return {
      error:
        "Supabase is not configured. Add environment variables in .env.local or use the Demo Account.",
    };
  }

  const parsed = loginSchema.safeParse(formData);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid credentials" };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });

  if (error) {
    return { error: error.message };
  }

  const cookieStore = await cookies();
  cookieStore.delete("axis_demo");
  cookieStore.delete("axis_demo_logs");

  revalidatePath("/", "layout");
  return { success: true };
}

export async function signUpAction(formData: {
  displayName: string;
  email: string;
  password: string;
  timezone: string;
}) {
  if (!isSupabaseConfigured()) {
    return {
      error:
        "Supabase is not configured. Add environment variables in .env.local or use the Demo Account.",
    };
  }

  const parsed = signupSchema.safeParse(formData);
  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Invalid signup details",
    };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      data: {
        display_name: parsed.data.displayName,
        timezone: parsed.data.timezone,
      },
    },
  });

  if (error) {
    return { error: error.message };
  }

  const cookieStore = await cookies();
  cookieStore.delete("axis_demo");
  cookieStore.delete("axis_demo_logs");

  revalidatePath("/", "layout");
  return { success: true };
}

export async function enterDemoModeAction() {
  const cookieStore = await cookies();
  cookieStore.set("axis_demo", "1", {
    path: "/",
    httpOnly: true,
    sameSite: "lax",
    maxAge: 60 * 60 * 24 * 7,
  });
  revalidatePath("/", "layout");
  redirect("/dashboard");
}

export async function signOutAction() {
  const cookieStore = await cookies();
  cookieStore.delete("axis_demo");
  cookieStore.delete("axis_demo_logs");

  if (isSupabaseConfigured()) {
    const supabase = await createClient();
    await supabase.auth.signOut();
  }
  revalidatePath("/", "layout");
  redirect("/login");
}
