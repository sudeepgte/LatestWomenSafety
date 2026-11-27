import { AppError } from "@/lib/errors";
import { prisma } from "@/server/database/prisma";
import { rateLimitBypassAllowed } from "@/server/security/rate-limit-policy";

export { rateLimitBypassAllowed } from "@/server/security/rate-limit-policy";

export async function rateLimit(key: string, limit: number, windowMs: number) {
  if (rateLimitBypassAllowed(key)) return;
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
