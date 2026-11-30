import { AppError } from "@/lib/errors";
import { prisma } from "@/server/database/prisma";
import { commandRedis } from "@/server/redis/client";
import { rateLimitBypassAllowed } from "@/server/security/rate-limit-policy";

export { rateLimitBypassAllowed } from "@/server/security/rate-limit-policy";

const WINDOW_SCRIPT = `
local current = redis.call("INCR", KEYS[1])
local ttl = redis.call("PTTL", KEYS[1])
if ttl < 0 then
  redis.call("PEXPIRE", KEYS[1], ARGV[1])
end
return current
`;

function isRateLimited(error: unknown): error is AppError {
  return error instanceof AppError && error.code === "RATE_LIMITED";
}

async function redisFixedWindow(key: string, limit: number, windowMs: number) {
  const redis = await commandRedis();
  if (!redis) return false;
  const windowStart = Math.floor(Date.now() / windowMs) * windowMs;
  const count = Number(await redis.eval(WINDOW_SCRIPT, 1, `fdf:rl:v1:${key}:${windowStart}`, String(windowMs)));
  if (count > limit) {
    throw new AppError("Too many attempts. Please wait and try again.", 429, "RATE_LIMITED");
  }
  return true;
}

async function databaseFixedWindow(key: string, limit: number, windowMs: number) {
  const windowStart = new Date(Math.floor(Date.now() / windowMs) * windowMs);
  const row = await prisma.rateLimit.upsert({
    where: { key_windowStart: { key, windowStart } },
    create: { key, windowStart, count: 1 },
    update: { count: { increment: 1 } },
  });
  if (row.count > limit) {
    throw new AppError("Too many attempts. Please wait and try again.", 429, "RATE_LIMITED");
  }
}

export async function rateLimit(key: string, limit: number, windowMs: number) {
  if (rateLimitBypassAllowed(key)) return;
  try {
    if (await redisFixedWindow(key, limit, windowMs)) return;
  } catch (error) {
    if (isRateLimited(error)) throw error;
    console.error(`Redis rate limit unavailable, using database: ${error instanceof Error ? error.message : "unknown error"}`);
  }
  await databaseFixedWindow(key, limit, windowMs);
}
