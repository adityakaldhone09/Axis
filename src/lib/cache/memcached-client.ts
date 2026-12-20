import "server-only";
import { Client } from "@platformatic/memcached";
import type { CacheProvider } from "./cache-interface";
let client: Client | undefined;
let retryAfter = 0;
let closing: Promise<void> | undefined;
let pending = 0;

export function memcachedProvider(): CacheProvider | null {
  if (process.env.AXIS_CACHE_PROVIDER !== "memcached") return null;
  const endpoint = process.env.MEMCACHED_URL;
  const cert = process.env.MEMCACHED_CLIENT_CERT;
  const key = process.env.MEMCACHED_CLIENT_KEY;
  const username = process.env.MEMCACHED_USERNAME;
  const password = process.env.MEMCACHED_PASSWORD;
  if (!endpoint?.startsWith("memcacheds://") || (!(cert && key) && !(username && password))) throw new Error("Memcached requires TLS and client authentication");
  async function execute<T>(operation: (connection: Client) => Promise<T>): Promise<T> {
    if (closing || pending >= 64 || Date.now() < retryAfter) throw new Error("Cache temporarily unavailable");
    const connection = client ??= new Client(endpoint!, {
      poolSize: 1, connectTimeout: 200,
      tls: { rejectUnauthorized: true, minVersion: "TLSv1.2", ...(cert && key ? { cert, key } : {}), ...(process.env.MEMCACHED_CA ? { ca: process.env.MEMCACHED_CA } : {}) },
      ...(username && password ? { username, password } : {}),
    });
    pending++;
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      return await Promise.race([operation(connection), new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error("Cache timeout")), 250); })]);
    } catch (error) {
      retryAfter = Date.now() + 5000;
      if (!closing) {
        // The client drains before closing. Quarantine it until that finishes,
        // rather than opening unbounded replacement sockets on a stalled server.
        closing = connection.close().catch(() => {}).finally(() => {
          if (client === connection) client = undefined;
          closing = undefined;
        });
      }
      throw error;
    } finally { clearTimeout(timer); pending--; }
  }
  return {
    get: key => execute(async c => (await c.get(key))?.toString("utf8") ?? null),
    set: (key, value, ttl) => execute(c => c.set(key, value, { ttl })),
    delete: key => execute(async c => { await c.delete(key); }),
  };
}
