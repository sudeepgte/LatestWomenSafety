import { afterAll, describe, expect, it } from "vitest";
import IORedis from "ioredis";
import { cacheDelete, cacheDeleteByPrefix, cacheGet, cacheSet, stableQuery } from "@/server/redis/cache";
import { closeRedis, commandRedis, getRedis, redisPing } from "@/server/redis/client";
import { enqueue, findQueuedJob, removeQueuedJob, stopBullWorker } from "@/server/services/job-service";
import { rateLimit } from "@/server/security/rate-limit";

const redisReady = Boolean(process.env.REDIS_URL);

describe("cache keys", () => {
  it("uses one key for the same filters in any order", () => {
    const left = new URLSearchParams("city=Pune&q=yoga");
    const right = new URLSearchParams("q=yoga&city=Pune");
    expect(stableQuery(left)).toBe(stableQuery(right));
    expect(stableQuery(new URLSearchParams())).toBe("all");
  });
});

describe.skipIf(!redisReady)("redis integration", () => {
  const stamp = `${Date.now()}`;

  afterAll(async () => {
    await cacheDeleteByPrefix(`fdf:v1:test:${stamp}`);
    const redis = await commandRedis();
    if (redis) {
      const keys = await redis.keys(`fdf:rl:v1:redis-it-${stamp}*`).catch(() => [] as string[]);
      if (keys.length) await redis.del(...keys);
    }
    await removeQueuedJob(`redis-it-${stamp}`).catch(() => undefined);
    await stopBullWorker();
    await closeRedis();
  });

  it("answers PING, reuses one client, and round-trips an expiring key", async () => {
    expect(await redisPing()).toBe(true);
    const first = getRedis();
    const second = getRedis();
    expect(first).toBe(second);
    const key = `fdf:v1:test:${stamp}:value`;
    await cacheSet(key, { when: new Date("2026-11-30T00:00:00.000Z"), label: "coach" }, 30);
    const stored = await cacheGet<{ when: Date; label: string }>(key);
    expect(stored?.label).toBe("coach");
    expect(stored?.when).toBeInstanceOf(Date);
    await cacheSet(key, { label: "short" }, 1);
    await new Promise((resolve) => setTimeout(resolve, 1100));
    expect(await cacheGet(key)).toBeUndefined();
  });

  it("invalidates a prefix without deleting other keys", async () => {
    await cacheSet(`fdf:v1:test:${stamp}:list:a`, { ok: true }, 30);
    await cacheSet(`fdf:v1:test:${stamp}:list:b`, { ok: true }, 30);
    await cacheSet(`fdf:v1:test:${stamp}:keep`, { ok: true }, 30);
    await cacheDeleteByPrefix(`fdf:v1:test:${stamp}:list:`);
    expect(await cacheGet(`fdf:v1:test:${stamp}:list:a`)).toBeUndefined();
    expect(await cacheGet(`fdf:v1:test:${stamp}:keep`)).toEqual({ ok: true });
    await cacheDelete(`fdf:v1:test:${stamp}:keep`);
  });

  it("enforces a fixed window in Redis", async () => {
    const key = `redis-it-${stamp}`;
    await rateLimit(key, 2, 60_000);
    await rateLimit(key, 2, 60_000);
    await expect(rateLimit(key, 2, 60_000)).rejects.toMatchObject({ code: "RATE_LIMITED", status: 429 });
  });

  it("queues one background job when the same job id is submitted twice", async () => {
    const jobId = `redis-it-${stamp}`;
    await enqueue("REDIS_HEALTHCHECK", { ok: true }, new Date(), { jobId });
    await enqueue("REDIS_HEALTHCHECK", { ok: true }, new Date(), { jobId });
    const job = await findQueuedJob(jobId);
    expect(job?.name).toBe("REDIS_HEALTHCHECK");
    await removeQueuedJob(jobId);
  });

  it("keeps serving cache misses when a command connection is closed", async () => {
    const dead = new IORedis("redis://127.0.0.1:6399", {
      maxRetriesPerRequest: 0,
      enableOfflineQueue: false,
      connectTimeout: 300,
      lazyConnect: true,
      retryStrategy: () => null,
    });
    dead.on("error", () => undefined);
    await expect(dead.get("fdf:v1:test:missing").catch((error: Error) => error.message)).resolves.toBeTruthy();
    dead.disconnect();
    const current = getRedis();
    current?.disconnect();
    await expect(cacheGet(`fdf:v1:test:${stamp}:after-close`)).resolves.toBeUndefined();
    expect(await redisPing()).toBe(true);
  });
});
