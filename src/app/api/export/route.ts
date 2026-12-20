import { NextResponse } from "next/server";
import { getWorkspaceContext } from "@/lib/data/workspace";

function escapeCsv(val: unknown): string {
  let str = val === null || val === undefined ? "" : String(val);
  if (/^[=+@\-\t\r]/.test(str)) str = "\'" + str;
  if (str.includes(",") || str.includes('"') || str.includes("\n")) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const format = searchParams.get("format") === "csv" ? "csv" : "json";

  const ctx = await getWorkspaceContext();
  if (!ctx.configured || !ctx.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (format === "json") {
    const payload = {
      exported_at: new Date().toISOString(),
      profile: ctx.profile,
      settings: ctx.settings,
      habits: ctx.habits,
      habit_logs: ctx.logs,
    };
    return new NextResponse(JSON.stringify(payload, null, 2), {
      headers: {
        "Cache-Control": "private, no-store",
        "Content-Type": "application/json",
        "Content-Disposition": `attachment; filename="axis-export-${ctx.today}.json"`,
      },
    });
  }

  const habitMap = new Map(ctx.habits.map((h) => [h.id, h]));
  const headers = [
    "tracking_date",
    "habit_name",
    "category",
    "status",
    "actual_value",
    "target_value",
    "unit",
    "note",
    "skip_reason",
  ];
  const rows = ctx.logs.map((log) => {
    const habit = habitMap.get(log.habit_id);
    return [
      log.tracking_date,
      habit?.name ?? log.habit_id,
      habit?.category ?? "",
      log.status,
      log.actual_value ?? "",
      log.target_value_snapshot ?? habit?.target_value ?? "",
      habit?.unit ?? "",
      log.note ?? "",
      log.skip_reason ?? "",
    ]
      .map(escapeCsv)
      .join(",");
  });

  const csv = [headers.join(","), ...rows].join("\n");
  return new NextResponse(csv, {
    headers: {
      "Cache-Control": "private, no-store",
        "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="axis-logs-${ctx.today}.csv"`,
    },
  });
}
