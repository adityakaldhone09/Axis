import { describe, expect, it, vi } from "vitest";
import { collectPages } from "../pagination";

describe("collectPages", () => {
  it("retains history beyond one page including exact page boundaries", async () => {
    const source = [1, 2, 3, 4];
    const fetch = vi.fn(async (from: number, to: number) => ({ data: source.slice(from, to + 1), error: null }));
    expect(await collectPages(fetch, 2)).toEqual(source);
    expect(fetch.mock.calls).toEqual([[0, 1], [2, 3], [4, 5]]);
  });
  it("rejects a failed later page instead of returning incomplete history", async () => {
    await expect(collectPages(async (from) => from === 0
      ? { data: [1, 2], error: null }
      : { data: null, error: new Error("offline") }, 2)).rejects.toThrow("Unable to load data page");
  });
  it("continues when the API caps pages below the requested size", async () => {
    const source = [1, 2, 3];
    expect(await collectPages(async (from) => ({ data: source.slice(from, from + 1), error: null }), 500)).toEqual(source);
  });
  it("handles empty accounts", async () => {
    expect(await collectPages(async () => ({ data: [], error: null }))).toEqual([]);
  });
});
