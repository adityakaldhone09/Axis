import { NextResponse } from "next/server";
import { z } from "zod";
import { fallbackParseTask, type ParsedTaskDraft } from "@/lib/ai/task-parser";
import { getTodayInTimezone } from "@/lib/date/timezone";

const reqSchema = z.object({
  prompt: z.string().trim().min(3).max(400),
  timezone: z.string().optional().default("UTC"),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = reqSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Enter a task description (at least 3 characters)." },
        { status: 400 }
      );
    }

    const { prompt, timezone } = parsed.data;
    const apiKey = process.env.GEMINI_API_KEY;

    if (!apiKey) {
      return NextResponse.json({
        draft: fallbackParseTask(prompt, timezone),
      });
    }

    const today = getTodayInTimezone(timezone);
    const systemPrompt = `You are a structured task parser for Axis. Today is ${today} (${timezone}).
Extract a one-time task with deadline from the user's input.
Return ONLY valid JSON with these keys:
{
  "title": string (concise),
  "description": string,
  "category_name": one of ["Academic", "Coding", "Projects", "Research", "Personal", "Career", "Other"],
  "priority": one of ["low", "medium", "high", "urgent"],
  "status": "not_started",
  "start_date": "YYYY-MM-DD",
  "deadline_date": "YYYY-MM-DD" or null,
  "deadline_time": "HH:MM" (24-hour) or null,
  "estimated_duration": integer minutes or null,
  "subtasks": array of strings (empty if none implied),
  "reminder_offset": one of ["none", "15m", "1h", "1d"]
}`;

    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(
        apiKey
      )}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [
            { role: "user", parts: [{ text: `${systemPrompt}\n\nTask: "${prompt}"` }] },
          ],
          generationConfig: {
            responseMimeType: "application/json",
            temperature: 0.1,
          },
        }),
      }
    );

    if (!res.ok) {
      return NextResponse.json({ draft: fallbackParseTask(prompt, timezone) });
    }

    const json = await res.json();
    const text = json?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) {
      return NextResponse.json({ draft: fallbackParseTask(prompt, timezone) });
    }

    const ai = JSON.parse(text);
    const fb = fallbackParseTask(prompt, timezone);

    const draft: ParsedTaskDraft = {
      title: typeof ai.title === "string" && ai.title.trim() ? ai.title.trim() : fb.title,
      description: typeof ai.description === "string" ? ai.description : prompt,
      category_name: typeof ai.category_name === "string" ? ai.category_name : fb.category_name,
      priority: ["low", "medium", "high", "urgent"].includes(ai.priority)
        ? ai.priority
        : fb.priority,
      status: "not_started",
      start_date:
        typeof ai.start_date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(ai.start_date)
          ? ai.start_date
          : fb.start_date,
      deadline_date:
        typeof ai.deadline_date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(ai.deadline_date)
          ? ai.deadline_date
          : fb.deadline_date,
      deadline_time:
        typeof ai.deadline_time === "string" && /^([01]\d|2[0-3]):([0-5]\d)$/.test(ai.deadline_time)
          ? ai.deadline_time
          : fb.deadline_time,
      estimated_duration:
        typeof ai.estimated_duration === "number" && ai.estimated_duration >= 0
          ? Math.round(ai.estimated_duration)
          : null,
      subtasks: Array.isArray(ai.subtasks)
        ? ai.subtasks.filter((s: unknown) => typeof s === "string" && s.trim())
        : [],
      reminder_offset: ["none", "15m", "1h", "1d"].includes(ai.reminder_offset)
        ? ai.reminder_offset
        : fb.reminder_offset,
      source: "gemini",
    };

    return NextResponse.json({ draft });
  } catch {
    return NextResponse.json(
      { error: "Unable to parse task description." },
      { status: 500 }
    );
  }
}
