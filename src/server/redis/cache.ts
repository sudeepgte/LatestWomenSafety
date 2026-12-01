import { createHash } from "node:crypto";
import { commandRedis, noteCommandFailure } from "@/server/redis/client";

export const CACHE_PREFIX = "fdf:v1";

const LIST_TTL_SECONDS = 30;
const PROFILE_TTL_SECONDS = 60;
const DASHBOARD_TTL_SECONDS = 30;

export const cacheTtl = {
  list: LIST_TTL_SECONDS,
  profile: PROFILE_TTL_SECONDS,
  dashboard: DASHBOARD_TTL_SECONDS,
} as const;

export function stableQuery(search: URLSearchParams) {
  const raw = [...search.entries()]
    .filter(([, value]) => value !== "")
    .sort(([leftKey, leftValue], [rightKey, rightValue]) => leftKey.localeCompare(rightKey) || leftValue.localeCompare(rightValue))
    .map(([key, value]) => `${key}=${value}`)
    .join("&");
  if (!raw) return "all";
  return createHash("sha256").update(raw).digest("hex").slice(0, 24);
}

function tagDates(value: unknown): unknown {
  if (value instanceof Date) return { __d: value.toISOString() };
  if (Array.isArray(value)) return value.map(tagDates);
  if (value && typeof value === "object") {
    const output: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value)) output[key] = tagDates(entry);
    return output;
  }
  return value;
}

function reviveDates(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(reviveDates);
  if (value && typeof value === "object") {
    const record = value as Record<string, unknown>;
    if (typeof record.__d === "string" && Object.keys(record).length === 1) return new Date(record.__d);
    const output: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(record)) output[key] = reviveDates(entry);
    return output;
  }
  return value;
}

export async function cacheGet<T>(key: string): Promise<T | undefined> {
  const redis = await commandRedis();
  if (!redis) return undefined;
  try {
    const raw = await redis.get(key);
    if (raw === null) return undefined;
    return reviveDates(JSON.parse(raw)) as T;
  } catch (error) {
    console.error(`Redis cache read failed: ${error instanceof Error ? error.message : "unknown error"}`);
    noteCommandFailure(error);
    return undefined;
  }
}

export async function cacheSet(key: string, value: unknown, ttlSeconds: number) {
  const redis = await commandRedis();
  if (!redis) return;
  try {
    await redis.set(key, JSON.stringify(tagDates(value)), "EX", ttlSeconds);
  } catch (error) {
    console.error(`Redis cache write failed: ${error instanceof Error ? error.message : "unknown error"}`);
    noteCommandFailure(error);
  }
}

export async function cacheDelete(...keys: string[]) {
  const redis = await commandRedis();
  if (!redis || keys.length === 0) return;
  try {
    await redis.del(...keys);
  } catch (error) {
    console.error(`Redis cache delete failed: ${error instanceof Error ? error.message : "unknown error"}`);
    noteCommandFailure(error);
  }
}

export async function cacheDeleteByPrefix(prefix: string) {
  const redis = await commandRedis();
  if (!redis) return;
  try {
    let cursor = "0";
    do {
      const [next, keys] = await redis.scan(cursor, "MATCH", `${prefix}*`, "COUNT", 100);
      cursor = next;
      if (keys.length > 0) await redis.del(...keys);
    } while (cursor !== "0");
  } catch (error) {
    console.error(`Redis cache invalidation failed: ${error instanceof Error ? error.message : "unknown error"}`);
    noteCommandFailure(error);
  }
}

export async function withCache<T>(key: string, ttlSeconds: number, load: () => Promise<T>): Promise<T> {
  const cached = await cacheGet<T>(key);
  if (cached !== undefined) return cached;
  const fresh = await load();
  await cacheSet(key, fresh, ttlSeconds);
  return fresh;
}
