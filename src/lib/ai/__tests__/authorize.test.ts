import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ configured: vi.fn(), getUser: vi.fn(), rpc: vi.fn() }));
vi.mock("@/lib/supabase/env", () => ({ isSupabaseConfigured: mocks.configured }));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({ auth: { getUser: mocks.getUser }, rpc: mocks.rpc }) }));
import { authorizeAiRequest } from "../authorize";
describe("AI authorization", () => {
  beforeEach(() => { vi.clearAllMocks(); mocks.configured.mockReturnValue(true); mocks.getUser.mockResolvedValue({ data: { user: { id: "user" } }, error: null }); });
  it("rejects anonymous callers before consuming quota", async () => {
    mocks.getUser.mockResolvedValue({ data: { user: null }, error: null });
    expect((await authorizeAiRequest())?.status).toBe(401);
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
  it("fails closed without configuration", async () => {
    mocks.configured.mockReturnValue(false);
    expect((await authorizeAiRequest())?.status).toBe(503);
  });
  it("rejects exhausted quota", async () => {
    mocks.rpc.mockResolvedValue({ data: false, error: null });
    expect((await authorizeAiRequest())?.status).toBe(429);
  });
  it("permits authenticated callers with quota", async () => {
    mocks.rpc.mockResolvedValue({ data: true, error: null });
    expect(await authorizeAiRequest()).toBeNull();
    expect(mocks.rpc).toHaveBeenCalledWith("consume_ai_quota");
  });
});
