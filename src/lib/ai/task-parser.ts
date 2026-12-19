import { addDays, endOfWeek } from "date-fns";
import type { TaskPriority, TaskStatus } from "@/types/database";
import {
  formatDateKey,
  getTodayInTimezone,
  parseDateString,
} from "@/lib/date/timezone";
import { resolveDeadlinePresetDate } from "@/lib/tasks/deadlines";

export interface ParsedTaskDraft {
  title: string;
  description: string;
  category_name: string;
  priority: TaskPriority;
  status: TaskStatus;
  start_date: string;
  deadline_date: string | null;
  deadline_time: string | null;
  estimated_duration: number | null;
  subtasks: string[];
  reminder_offset: "none" | "15m" | "1h" | "1d";
  source: "gemini" | "fallback";
}

const MONTHS: Record<string, number> = {
  january: 0,
  jan: 0,
  february: 1,
  feb: 1,
  march: 2,
  mar: 2,
  april: 3,
  apr: 3,
  may: 4,
  june: 5,
  jun: 5,
  july: 6,
  jul: 6,
  august: 7,
  aug: 7,
  september: 8,
  sep: 8,
  sept: 8,
  october: 9,
  oct: 9,
  november: 10,
  nov: 10,
  december: 11,
  dec: 11,
};

export function fallbackParseTask(
  prompt: string,
  timezone: string = "UTC",
  now: Date = new Date()
): ParsedTaskDraft {
  const raw = prompt.trim();
  const lower = raw.toLowerCase();
  const todayStr = getTodayInTimezone(timezone, now);
  const todayDate = parseDateString(todayStr);

  // Deadline date detection
  let deadline_date: string | null = null;
  let deadline_time: string | null = null;

  if (/\bend of (?:this )?month\b/.test(lower)) {
    deadline_date = resolveDeadlinePresetDate("end_of_month", timezone, 1, now);
  } else if (/\bend of next month\b/.test(lower)) {
    deadline_date = resolveDeadlinePresetDate("end_of_next_month", timezone, 1, now);
  } else if (/\b(?:before|by|end of) (?:this )?week\b|\bbefore sunday\b/.test(lower)) {
    deadline_date = formatDateKey(endOfWeek(todayDate, { weekStartsOn: 1 }));
  } else if (/\btomorrow\b/.test(lower)) {
    deadline_date = resolveDeadlinePresetDate("tomorrow", timezone, 1, now);
  } else if (/\btoday\b/.test(lower)) {
    deadline_date = todayStr;
  } else {
    const withinDays = lower.match(/\b(?:within|in)\s+(\d+)\s+days?\b/);
    if (withinDays) {
      deadline_date = formatDateKey(addDays(todayDate, parseInt(withinDays[1], 10)));
    } else {
      // "by 24 December" or "on December 24" or "on 15 January"
      const dm = lower.match(
        /\b(\d{1,2})\s+(january|jan|february|feb|march|mar|april|apr|may|june|jun|july|jul|august|aug|september|sep|sept|october|oct|november|nov|december|dec)\b/
      );
      const md = lower.match(
        /\b(january|jan|february|feb|march|mar|april|apr|may|june|jun|july|jul|august|aug|september|sep|sept|october|oct|november|nov|december|dec)\s+(\d{1,2})\b/
      );
      if (dm || md) {
        const day = dm ? parseInt(dm[1], 10) : parseInt(md![2], 10);
        const monthName = dm ? dm[2] : md![1];
        const monthIdx = MONTHS[monthName];
        let year = todayDate.getFullYear();
        let candidate = new Date(year, monthIdx, day);
        if (formatDateKey(candidate) < todayStr) {
          year += 1;
          candidate = new Date(year, monthIdx, day);
        }
        deadline_date = formatDateKey(candidate);
      }
    }
  }

  // Time detection e.g. "at 5 PM" or "at 17:30"
  const time12 = lower.match(/\bat\s+(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/);
  const time24 = lower.match(/\bat\s+(\d{1,2}):(\d{2})\b/);
  if (time12) {
    let h = parseInt(time12[1], 10);
    const m = time12[2] ? parseInt(time12[2], 10) : 0;
    if (time12[3] === "pm" && h < 12) h += 12;
    if (time12[3] === "am" && h === 12) h = 0;
    deadline_time = `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
  } else if (time24) {
    deadline_time = `${String(parseInt(time24[1], 10)).padStart(2, "0")}:${time24[2]}`;
  }

  // Priority detection
  let priority: TaskPriority = "medium";
  if (/\b(urgent|asap|critical|immediately)\b/.test(lower)) priority = "urgent";
  else if (/\b(high priority|important|submit|exam|paper|deadline)\b/.test(lower))
    priority = "high";
  else if (/\b(low priority|optional|whenever)\b/.test(lower)) priority = "low";

  // Category detection
  let category_name = "Other";
  if (/\b(dsa|code|coding|bug|api|module|refactor)\b/.test(lower))
    category_name = "Coding";
  else if (/\b(assignment|exam|homework|course|lecture|quiz|class)\b/.test(lower))
    category_name = "Academic";
  else if (/\b(research|paper|thesis|literature|experiment)\b/.test(lower))
    category_name = "Research";
  else if (/\b(project|phase|build|deploy|documentation|briefready)\b/.test(lower))
    category_name = "Projects";
  else if (/\b(resume|interview|job|application|career)\b/.test(lower))
    category_name = "Career";
  else if (/\b(personal|errand|health|bill|buy)\b/.test(lower))
    category_name = "Personal";

  // Clean title
  const cleaned = raw
    .replace(
      /\s+(?:by|on|before|within|in)\s+(?:the\s+end\s+of\s+(?:this|next)\s+month|today|tomorrow|sunday|\d+\s+days?|\d{1,2}\s+\w+|\w+\s+\d{1,2})(?:\s+at\s+\d{1,2}(?::\d{2})?\s*(?:am|pm)?)?.*$/i,
      ""
    )
    .trim();

  const title = cleaned
    ? cleaned.charAt(0).toUpperCase() + cleaned.slice(1)
    : raw.slice(0, 120);

  return {
    title: title.slice(0, 200),
    description: raw,
    category_name,
    priority,
    status: "not_started",
    start_date: todayStr,
    deadline_date,
    deadline_time,
    estimated_duration: null,
    subtasks: [],
    reminder_offset: deadline_date ? "1d" : "none",
    source: "fallback",
  };
}
