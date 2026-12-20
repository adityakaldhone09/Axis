import { beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
vi.mock("next/server", () => ({ connection: async () => {} }));
vi.mock("@/lib/cache/user-cache", () => ({ readUserCache: async (_resource: string, _query: unknown, load: () => Promise<unknown>) => load() }));
vi.mock("@/lib/supabase/env", () => ({ isSupabaseConfigured: () => true }));
const state = vi.hoisted(() => ({ calls: [] as Array<{ table: string; method: string; args: unknown[] }>, errorTable: "" }));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({
  auth: { getUser: async () => ({ data: { user: { id: "a", email: "a@example.com" } }, error: null }) },
  from: (table: string) => {
    let from = 0; let to = 499;
    const q: Record<string, unknown> = {};
    for (const method of ["select","eq","order","gte","lte","maybeSingle","range"]) q[method] = (...args: unknown[]) => {
      state.calls.push({ table, method, args });
      if (method === "range") { from = args[0] as number; to = args[1] as number; }
      return q;
    };
    q.then = (resolve: (value: unknown) => unknown) => {
      const rows = table === "habit_logs" ? [{ id: "log", tracking_date: "2026-12-20" }] : [];
      return Promise.resolve(resolve({ data: table === "profiles" || table === "user_settings" ? { timezone: "UTC" } : rows.slice(from, to + 1), error: state.errorTable === table ? new Error("offline") : null }));
    };
    return q;
  },
}) }));
import { getWorkspaceContext, getWorkspaceIdentity } from "../workspace";
beforeEach(() => { state.calls = []; state.errorTable = ""; });
describe("workspace queries", () => {
  it("applies inclusive date bounds and authenticated ownership in the database", async () => {
    const result = await getWorkspaceContext({ fromDate: "2026-12-01", toDate: "2026-12-20" });
    expect(result.logs).toHaveLength(1);
    expect(state.calls).toContainEqual({ table: "habit_logs", method: "gte", args: ["tracking_date", "2026-12-01"] });
    expect(state.calls).toContainEqual({ table: "habit_logs", method: "lte", args: ["tracking_date", "2026-12-20"] });
    expect(state.calls).toContainEqual({ table: "habit_logs", method: "eq", args: ["user_id", "a"] });
  });
  it("keeps identity-only pages free of history reads", async () => {
    await getWorkspaceIdentity();
    expect(state.calls.every(call => ["profiles", "user_settings"].includes(call.table))).toBe(true);
  });
  it("does not silently represent database failures as an empty workspace", async () => {
    state.errorTable = "habits";
    await expect(getWorkspaceContext()).rejects.toThrow("Unable to load data page");
  });
});
