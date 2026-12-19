import { describe, it, expect } from "vitest";
import { fallbackParseTask } from "../task-parser";

describe("Natural-Language Task Parser Fallback", () => {
  const refNow = new Date("2026-12-20T10:00:00Z");

  it("extracts explicit date and time", () => {
    const res = fallbackParseTask("Submit research paper on 15 January at 5 PM", "UTC", refNow);
    expect(res.deadline_date).toBe("2027-01-15");
    expect(res.deadline_time).toBe("17:00");
    expect(res.category_name).toBe("Research");
    expect(res.priority).toBe("high");
  });

  it("extracts end of this month dynamically", () => {
    const res = fallbackParseTask("Finish BriefReady Phase 2 by the end of this month", "UTC", refNow);
    expect(res.deadline_date).toBe("2026-12-31");
    expect(res.category_name).toBe("Projects");
  });

  it("extracts relative N days deadline", () => {
    const res = fallbackParseTask("Finish the project documentation within 5 days", "UTC", refNow);
    expect(res.deadline_date).toBe("2026-12-25");
  });
});
