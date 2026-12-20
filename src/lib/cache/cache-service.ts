import type { CacheProvider } from "./cache-interface";
import { metric, measure } from "@/lib/observability/metrics";

export class CacheService {
  constructor(private readonly provider: CacheProvider | null, private readonly ttl = 30) {}
  async read<T>(key: string, load: () => Promise<T>): Promise<T> {
    if (!this.provider) return load();
    try {
      const cached = await measure("cache.read", () => this.provider!.get(key));
      if (cached !== null) { const parsed = JSON.parse(cached) as T; metric("cache.hit", 1); return parsed; }
      metric("cache.miss", 1);
    } catch { metric("cache.failure", 1); }
    const value = await load();
    try {
      const serialized = JSON.stringify(value);
      // Keep individual cache items bounded, below common provider limits.
      if (Buffer.byteLength(serialized) <= 512_000) await measure("cache.write", () => this.provider!.set(key, serialized, this.ttl));
    } catch { metric("cache.failure", 1); }
    return value;
  }
  async invalidate(key: string) {
    try { await this.provider?.delete(key); } catch { metric("cache.failure", 1); }
  }
}
