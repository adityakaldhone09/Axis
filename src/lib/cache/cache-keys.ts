import { createHash } from "node:crypto";
export function cacheKey(environment: string, userId: string, resource: string, query: unknown): string {
  if (![environment, userId, resource].every(v => /^[a-zA-Z0-9_-]+$/.test(v))) throw new Error("Invalid cache namespace");
  return `axis:v1:${environment}:${userId}:${resource}:${createHash("sha256").update(JSON.stringify(query)).digest("hex")}`;
}
