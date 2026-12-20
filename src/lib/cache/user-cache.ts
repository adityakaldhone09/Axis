import "server-only";
import { createClient } from "@/lib/supabase/server";
import { getCachedAuthUser } from "@/lib/data/workspace";
import { CacheService } from "./cache-service";
import { cacheKey } from "./cache-keys";
import { memcachedProvider } from "./memcached-client";
import { metric } from "@/lib/observability/metrics";

export async function readUserCache<T>(resource: "workspace" | "tasks", query: unknown, load: () => Promise<T>) {
  if (process.env.AXIS_CACHE_PROVIDER !== "memcached") return load();
  // Identity is derived here, never accepted from the browser or callers.
  const { user } = await getCachedAuthUser();
  if (!user) return load();
  let cache: CacheService;
  let key: string;
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.from("read_model_versions").select("version").eq("user_id", user.id).eq("resource", resource).maybeSingle();
    // Missing migration/version: bypass shared caching, rather than cache stale data.
    if (error || !data) return load();
    const environment = process.env.AXIS_CACHE_NAMESPACE;
    if (!environment) return load();
    key = cacheKey(environment, user.id, resource, [data.version, query]);
    const ttl = Number(process.env.AXIS_CACHE_TTL_SECONDS ?? 30);
    cache = new CacheService(memcachedProvider(), Number.isFinite(ttl) ? Math.max(15, Math.min(60, Math.floor(ttl))) : 30);
  } catch { metric("cache.failure", 1); return load(); }
  return cache.read(key, load);
}
