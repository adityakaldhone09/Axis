import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export async function authorizeAiRequest() {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "AI service is not configured." }, { status: 503 });
  }
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) {
    return NextResponse.json({ error: "Sign in to use AI." }, { status: 401 });
  }
  const { data, error } = await supabase.rpc("consume_ai_quota");
  if (error) {
    console.error("AI quota unavailable", { code: error.code });
    return NextResponse.json({ error: "AI is temporarily unavailable." }, { status: 503 });
  }
  if (data !== true) {
    return NextResponse.json({ error: "Hourly AI limit reached. Try again next hour." }, {
      status: 429, headers: { "Retry-After": "3600" },
    });
  }
  return null;
}
