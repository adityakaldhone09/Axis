import { NextResponse } from "next/server";
import { z } from "zod";
import { getWorkspaceContext } from "@/lib/data/workspace";
import {
  computeHabitWisePerformance,
  computeMonthlyTimeSeries,
  computeOverallPerformance,
  evaluateOccurrences,
} from "@/lib/analytics/engine";
import { getPeriodBounds } from "@/lib/date/timezone";

const querySchema = z.object({
  question: z.string().trim().min(2).max(500),
});

function buildDeterministicAnswer(
  question: string,
  contextSummary: {
    today: string;
    monthRate: number;
    prevMonthRate: number | null;
    weekRate: number;
    habitSummaries: Array<{
      name: string;
      category: string;
      completionRate: number;
      currentStreak: number;
      longestStreak: number;
      totalActualValue: number;
      unit: string;
      missed: number;
    }>;
    monthlySeries: Array<{ label: string; completionRate: number; scheduled: number }>;
  }
): string {
  const q = question.toLowerCase();
  const { monthRate, prevMonthRate, weekRate, habitSummaries, monthlySeries } =
    contextSummary;

  if (habitSummaries.length === 0) {
    return "You don't have any habits or tracking logs recorded yet. Create a habit and log your daily execution to unlock data-backed insights.";
  }

  const sortedByRate = [...habitSummaries].sort(
    (a, b) => b.completionRate - a.completionRate
  );
  const best = sortedByRate[0];
  const weakest = sortedByRate[sortedByRate.length - 1];

  if (q.includes("neglect") || q.includes("weak") || q.includes("problem")) {
    return `Based on this month's records, your lowest-performing habit is **${weakest.name}** at **${weakest.completionRate.toFixed(1)}%** completion (${weakest.missed} missed occurrences). Consider lowering its daily friction or adjusting its scheduled days to rebuild momentum.`;
  }

  if (q.includes("best") && q.includes("month")) {
    const activeMonths = monthlySeries.filter((m) => m.scheduled > 0);
    if (activeMonths.length === 0) {
      return "There are no scheduled habit occurrences recorded this year yet.";
    }
    const topMonth = [...activeMonths].sort(
      (a, b) => b.completionRate - a.completionRate
    )[0];
    return `Your best-performing month this year is **${topMonth.label}** with a **${topMonth.completionRate.toFixed(1)}%** completion rate across ${topMonth.scheduled} scheduled occurrences.`;
  }

  if (q.includes("hour") || q.includes("spent") || q.includes("study") || q.includes("total")) {
    const measurable = habitSummaries.filter((h) => h.totalActualValue > 0);
    if (measurable.length === 0) {
      return "No numerical or duration progress has been logged this month yet.";
    }
    const lines = measurable
      .map((h) => `- **${h.name}**: ${h.totalActualValue} ${h.unit}`)
      .join("\n");
    return `Here are your logged totals for this month:\n${lines}`;
  }

  if (q.includes("compare") || q.includes("previous")) {
    const delta =
      prevMonthRate !== null ? (monthRate - prevMonthRate).toFixed(1) : null;
    return prevMonthRate !== null
      ? `This month's completion rate is **${monthRate.toFixed(1)}%** compared to **${prevMonthRate.toFixed(1)}%** last month (${Number(delta) >= 0 ? "+" : ""}${delta} percentage points).`
      : `This month's completion rate is **${monthRate.toFixed(1)}%**. There is no previous-month data to compare against yet.`;
  }

  return `This month you are at **${monthRate.toFixed(1)}%** completion (and **${weekRate.toFixed(1)}%** this week). Your strongest habit is **${best.name}** (${best.completionRate.toFixed(1)}%, ${best.currentStreak}d streak), while **${weakest.name}** (${weakest.completionRate.toFixed(1)}%) has the most room for improvement.`;
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = querySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Please enter a valid question." },
        { status: 400 }
      );
    }

    const ctx = await getWorkspaceContext();
    if (!ctx.configured || !ctx.user) {
      return NextResponse.json(
        { error: "Sign in with a configured Supabase workspace to query your tracking data." },
        { status: 401 }
      );
    }

    const weekStartsOn = ctx.settings?.week_starts_on ?? 1;
    const monthBounds = getPeriodBounds("monthly", ctx.today, weekStartsOn);
    const weekBounds = getPeriodBounds("weekly", ctx.today, weekStartsOn);

    const monthOccs = evaluateOccurrences(
      ctx.habits,
      ctx.logs,
      monthBounds.start,
      monthBounds.end,
      ctx.today
    );
    const prevMonthOccs = evaluateOccurrences(
      ctx.habits,
      ctx.logs,
      monthBounds.prevStart,
      monthBounds.prevEnd,
      ctx.today
    );
    const weekOccs = evaluateOccurrences(
      ctx.habits,
      ctx.logs,
      weekBounds.start,
      weekBounds.end,
      ctx.today
    );

    const monthPerf = computeOverallPerformance(monthOccs);
    const prevMonthPerf = computeOverallPerformance(prevMonthOccs);
    const weekPerf = computeOverallPerformance(weekOccs);

    const habitPerfs = computeHabitWisePerformance(
      ctx.habits,
      ctx.logs,
      monthBounds.start,
      monthBounds.end,
      ctx.today
    );

    const monthlySeries = computeMonthlyTimeSeries(
      ctx.habits,
      ctx.logs,
      `${ctx.today.slice(0, 4)}-01-01`,
      ctx.today,
      ctx.today
    );

    const groundedContext = {
      today: ctx.today,
      monthRate: Number(monthPerf.completionRate.toFixed(1)),
      prevMonthRate:
        prevMonthOccs.length > 0
          ? Number(prevMonthPerf.completionRate.toFixed(1))
          : null,
      weekRate: Number(weekPerf.completionRate.toFixed(1)),
      habitSummaries: habitPerfs.map((hp) => ({
        name: hp.habit.name,
        category: hp.habit.category,
        completionRate: Number(hp.completionRate.toFixed(1)),
        currentStreak: hp.currentStreak,
        longestStreak: hp.longestStreak,
        totalActualValue: hp.totalActualValue,
        unit: hp.habit.unit,
        missed: hp.missed,
      })),
      monthlySeries: monthlySeries.map((m) => ({
        label: m.label,
        completionRate: m.completionRate,
        scheduled: m.scheduled,
      })),
    };

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json({
        answer: buildDeterministicAnswer(parsed.data.question, groundedContext),
        source: "local",
      });
    }

    const prompt = `You are the Axis Personal Performance Assistant.
Answer the user's question concisely and actionably using ONLY the verified tracking data below.
Do NOT invent statistics, dates, or habits that are not present in the data. If data is missing, state that clearly.

Verified User Tracking Data (JSON):
${JSON.stringify(groundedContext, null, 2)}

User Question: "${parsed.data.question}"`;

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(
        apiKey
      )}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0.2 },
        }),
      }
    );

    if (!response.ok) {
      return NextResponse.json({
        answer: buildDeterministicAnswer(parsed.data.question, groundedContext),
        source: "local",
      });
    }

    const json = await response.json();
    const answer = json?.candidates?.[0]?.content?.parts?.[0]?.text;

    return NextResponse.json({
      answer:
        answer ||
        buildDeterministicAnswer(parsed.data.question, groundedContext),
      source: answer ? "gemini" : "local",
    });
  } catch {
    return NextResponse.json(
      { error: "Unable to generate insight right now." },
      { status: 500 }
    );
  }
}
