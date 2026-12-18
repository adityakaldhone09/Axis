import { NextResponse } from "next/server";
import { z } from "zod";
import { fallbackParseHabit, type ParsedHabitDraft } from "@/lib/ai/habit-parser";
import { getTodayInTimezone } from "@/lib/date/timezone";

const requestSchema = z.object({
  prompt: z.string().trim().min(3).max(400),
  timezone: z.string().optional().default("UTC"),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = requestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Please enter a clearer habit description (at least 3 characters)." },
        { status: 400 }
      );
    }

    const { prompt, timezone } = parsed.data;
    const apiKey = process.env.GEMINI_API_KEY;

    if (!apiKey) {
      return NextResponse.json({
        draft: fallbackParseHabit(prompt, timezone),
      });
    }

    const systemInstruction = `You are a structured habit parser for Axis.
Extract a habit definition from the user's natural-language goal.
Return ONLY valid JSON with these exact keys:
{
  "name": string (concise 2-6 words),
  "description": string,
  "category": one of ["Learning", "Engineering", "Health & Fitness", "Mindfulness", "Reading", "Deep Work", "Creative", "Finance", "General"],
  "icon": one of ["Target", "BookOpen", "Code2", "Dumbbell", "Clock", "Flame", "Brain", "Heart", "Pencil", "Music", "Coffee", "CheckCircle2", "Laptop", "Compass", "Zap"],
  "color": hex string from ["#0d9488", "#475569", "#4f46e5", "#059669", "#d97706", "#e11d48", "#0284c7", "#7c3aed"],
  "measurement_type": one of ["boolean", "numerical", "duration", "count"],
  "target_value": number (> 0),
  "unit": string (e.g. "hours", "minutes", "pages", "problems", "times"),
  "frequency": one of ["daily", "weekly", "custom"],
  "scheduled_days": array of integers 0-6 (0=Sunday..6=Saturday),
  "weekly_target_days": number 1-7 or null,
  "priority": one of ["low", "medium", "high"],
  "reminder_time": "HH:MM" 24-hour string or null
}`;

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(
        apiKey
      )}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [
            {
              role: "user",
              parts: [{ text: `${systemInstruction}\n\nUser goal: "${prompt}"` }],
            },
          ],
          generationConfig: {
            responseMimeType: "application/json",
            temperature: 0.1,
          },
        }),
      }
    );

    if (!response.ok) {
      return NextResponse.json({
        draft: fallbackParseHabit(prompt, timezone),
      });
    }

    const json = await response.json();
    const text = json?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) {
      return NextResponse.json({
        draft: fallbackParseHabit(prompt, timezone),
      });
    }

    const aiData = JSON.parse(text);
    const fallback = fallbackParseHabit(prompt, timezone);

    const draft: ParsedHabitDraft = {
      name: typeof aiData.name === "string" && aiData.name.trim() ? aiData.name.trim() : fallback.name,
      description: typeof aiData.description === "string" ? aiData.description : prompt,
      category: typeof aiData.category === "string" ? aiData.category : fallback.category,
      icon: typeof aiData.icon === "string" ? aiData.icon : fallback.icon,
      color: typeof aiData.color === "string" && /^#[0-9a-fA-F]{6}$/.test(aiData.color) ? aiData.color : fallback.color,
      measurement_type: ["boolean", "numerical", "duration", "count"].includes(aiData.measurement_type)
        ? aiData.measurement_type
        : fallback.measurement_type,
      target_value: Number(aiData.target_value) > 0 ? Number(aiData.target_value) : fallback.target_value,
      unit: typeof aiData.unit === "string" && aiData.unit.trim() ? aiData.unit.trim() : fallback.unit,
      frequency: ["daily", "weekly", "custom"].includes(aiData.frequency)
        ? aiData.frequency
        : fallback.frequency,
      scheduled_days: Array.isArray(aiData.scheduled_days) && aiData.scheduled_days.length > 0
        ? aiData.scheduled_days.filter((d: unknown) => typeof d === "number" && d >= 0 && d <= 6)
        : fallback.scheduled_days,
      weekly_target_days:
        typeof aiData.weekly_target_days === "number"
          ? Math.min(7, Math.max(1, aiData.weekly_target_days))
          : fallback.weekly_target_days,
      start_date: getTodayInTimezone(timezone),
      priority: ["low", "medium", "high"].includes(aiData.priority) ? aiData.priority : "medium",
      reminder_time:
        typeof aiData.reminder_time === "string" && /^([01]\d|2[0-3]):([0-5]\d)$/.test(aiData.reminder_time)
          ? aiData.reminder_time
          : fallback.reminder_time,
      source: "gemini",
    };

    return NextResponse.json({ draft });
  } catch {
    return NextResponse.json(
      { error: "Unable to parse habit description." },
      { status: 500 }
    );
  }
}
