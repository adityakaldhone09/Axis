import { beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
const mocks = vi.hoisted(() => ({
  getUser: vi.fn(), signInWithPassword: vi.fn(), signOut: vi.fn(), signInWithOtp: vi.fn(), verifyOtp: vi.fn(),
  rpc: vi.fn(), from: vi.fn(), limits: vi.fn(), audit: vi.fn(), get: vi.fn(), set: vi.fn(), remove: vi.fn(),
}));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: mocks.get, set: mocks.set, delete: mocks.remove }) }));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({ auth: mocks }) }));
vi.mock("@supabase/supabase-js", () => ({ createClient: () => ({ auth: mocks }) }));
vi.mock("@/lib/supabase/env", () => ({ getSupabaseEnv: () => ({ url: "http://test", key: "key" }) }));
vi.mock("@/lib/security/account-code", () => ({ codeAdmin: () => ({ rpc: mocks.rpc, from: mocks.from }), consumeAttempts: mocks.limits, auditCode: mocks.audit }));
import { manageAccountCode, requestAccountCodeLogin, verifyAccountCodeLogin } from "@/app/actions/account-code";
import { encryptCode } from "../code-crypto";
function query(data: unknown) {
  const builder = { insert: vi.fn(), upsert: vi.fn(), delete: vi.fn(), select: vi.fn(), eq: vi.fn(), gt: vi.fn(), single: vi.fn(), maybeSingle: vi.fn(), then: vi.fn() };
  for (const method of ["insert", "upsert", "delete", "select", "eq", "gt"] as const) builder[method].mockReturnValue(builder);
  builder.single.mockResolvedValue({ data, error: null }); builder.maybeSingle.mockResolvedValue({ data, error: null });
  builder.then.mockImplementation((resolve: (value: unknown) => unknown) => Promise.resolve(resolve({ data, error: null })));
  return builder;
}
beforeEach(() => {
  vi.resetAllMocks(); process.env.ACCOUNT_CODE_ENCRYPTION_KEY = "ab".repeat(32);
  mocks.getUser.mockResolvedValue({ data: { user: { id: "a", email: "a@example.com" } }, error: null });
  mocks.signInWithPassword.mockResolvedValue({ data: { user: { id: "a" } }, error: null });
  mocks.signInWithOtp.mockResolvedValue({ error: null });
  mocks.verifyOtp.mockResolvedValue({ data: { user: { id: "a" } }, error: null });
  mocks.from.mockReturnValue(query({ id: "11111111-1111-1111-1111-111111111111", user_id: "a", code_version: "v1" }));
  mocks.rpc.mockResolvedValue({ data: [{ user_id: "a", encrypted_code: encryptCode("0027", "a"), version: "v1" }], error: null });
});
describe("account code actions", () => {
  it("requires reauthentication for reveal", async () => {
    mocks.signInWithPassword.mockResolvedValue({ error: { message: "invalid" }, data: {} });
    expect((await manageAccountCode({ action: "reveal", password: "wrong" })).error).toBeTruthy();
    expect(mocks.from).not.toHaveBeenCalled();
  });
  it("rejects a reauthenticated different user", async () => {
    mocks.signInWithPassword.mockResolvedValue({ error: null, data: { user: { id: "b" } } });
    expect((await manageAccountCode({ action: "set", password: "password", code: "0027" })).error).toBeTruthy();
  });
  it("rotates encrypted storage and scopes disables to the authenticated owner", async () => {
    const builder = query(null); mocks.from.mockReturnValue(builder);
    expect((await manageAccountCode({ action: "set", password: "password", code: "0027" })).success).toBe(true);
    expect(mocks.rpc.mock.calls[0][1]).toMatchObject({ p_user: "a" });
    expect(mocks.rpc.mock.calls[0][1].p_encrypted).not.toBe("0027");
    expect((await manageAccountCode({ action: "disable", password: "password" })).success).toBe(true);
    expect(mocks.rpc).toHaveBeenCalledWith("write_account_code", { p_user: "a", p_encrypted: null });
  });
  it("requires OTP after valid PIN without creating a session", async () => {
    await requestAccountCodeLogin("a@example.com", "0027");
    expect(mocks.signInWithOtp).toHaveBeenCalledWith({ email: "a@example.com", options: { shouldCreateUser: false } });
    expect(mocks.verifyOtp).not.toHaveBeenCalled(); expect(mocks.set).toHaveBeenCalled();
  });
  it("returns identical response for invalid codes and blocked attempts", async () => {
    const invalid = await requestAccountCodeLogin("a@example.com", "1111");
    mocks.limits.mockRejectedValue(new Error("locked"));
    expect(await requestAccountCodeLogin("a@example.com", "0027")).toEqual(invalid);
    expect(mocks.signInWithOtp).not.toHaveBeenCalled();
  });
  it("rejects OTP without a challenge and after rotation", async () => {
    expect((await verifyAccountCodeLogin("a@example.com", "123456")).error).toBeTruthy();
    mocks.get.mockReturnValue({ value: "11111111-1111-1111-1111-111111111111" });
    mocks.rpc.mockResolvedValue({ data: [{ user_id: "a", version: "v2" }], error: null });
    expect((await verifyAccountCodeLogin("a@example.com", "123456")).error).toBeTruthy();
    expect(mocks.verifyOtp).not.toHaveBeenCalled();
  });
  it("only verifies OTP for the same account and code version", async () => {
    mocks.get.mockReturnValue({ value: "11111111-1111-1111-1111-111111111111" });
    expect((await verifyAccountCodeLogin("a@example.com", "123456")).success).toBe(true);
    expect(mocks.verifyOtp).toHaveBeenCalledWith({ email: "a@example.com", token: "123456", type: "email" });
    mocks.rpc.mockResolvedValue({ data: [{ user_id: "b", version: "v1" }], error: null });
    expect((await verifyAccountCodeLogin("b@example.com", "123456")).error).toBeTruthy();
    expect(mocks.verifyOtp).toHaveBeenCalledTimes(1);
  });
});
