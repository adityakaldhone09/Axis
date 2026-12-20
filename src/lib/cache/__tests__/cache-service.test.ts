import { describe, expect, it, vi } from "vitest";
import { CacheService } from "../cache-service";
import { cacheKey } from "../cache-keys";
import type { CacheProvider } from "../cache-interface";
function fixture() {
  let now = 0;
  const entries = new Map<string, { data: string; expires: number }>();
  const provider: CacheProvider = {
    async get(key) { const item = entries.get(key); return item && item.expires > now ? item.data : null; },
    async set(key, data, ttl) { entries.set(key, { data, expires: now + ttl }); },
    async delete(key) { entries.delete(key); },
  };
  return { provider, cache: new CacheService(provider, 30), advance: () => { now += 31; } };
}
describe("cache-aside", () => {
  it("misses, hits, expires and invalidates", async () => {
    const { cache, advance } = fixture(); const load = vi.fn(async () => [1]);
    expect(await cache.read("key", load)).toEqual([1]);
    await cache.read("key", load); expect(load).toHaveBeenCalledTimes(1);
    advance(); await cache.read("key", load); expect(load).toHaveBeenCalledTimes(2);
    await cache.invalidate("key"); await cache.read("key", load); expect(load).toHaveBeenCalledTimes(3);
  });
  it("fails open for reads, writes and invalidation", async () => {
    const fail = async () => { throw new Error("offline"); };
    const cache = new CacheService({ get: fail, set: fail, delete: fail });
    expect(await cache.read("key", async () => 7)).toBe(7);
    await expect(cache.invalidate("key")).resolves.toBeUndefined();
  });
  it("keeps users and mutation versions isolated during simultaneous reads", async () => {
    const { cache } = fixture();
    const a = cacheKey("test", "a", "workspace", ["version-1"]);
    const b = cacheKey("test", "b", "workspace", ["version-1"]);
    const next = cacheKey("test", "a", "workspace", ["version-2"]);
    expect(await Promise.all([cache.read(a, async () => "A"), cache.read(b, async () => "B"), cache.read(next, async () => "new A")])).toEqual(["A", "B", "new A"]);
    expect(await cache.read(next, async () => "wrong")).toBe("new A");
  });
  it("never masks database errors", async () => {
    await expect(new CacheService(null).read("key", async () => { throw new Error("db offline"); })).rejects.toThrow("db offline");
  });
});
