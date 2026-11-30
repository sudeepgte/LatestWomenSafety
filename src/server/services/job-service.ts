import { Queue, Worker, type ConnectionOptions } from "bullmq";
import IORedis from "ioredis";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/server/database/prisma";
import { sendEmail } from "@/server/services/email-service";

const QUEUE_NAME = "fight-d-fear";

type JobPayload = Record<string, unknown>;

let queue: Queue | null = null;

function redisConnection(): ConnectionOptions | null {
  if (!process.env.REDIS_URL) return null;
  return new IORedis(process.env.REDIS_URL, { maxRetriesPerRequest: null });
}

export async function enqueue(type: string, payload: JobPayload, runAt = new Date()) {
  if (process.env.REDIS_URL) {
    const connection = redisConnection();
    if (!connection) return;
    queue ??= new Queue(QUEUE_NAME, { connection });
    const delay = Math.max(0, runAt.getTime() - Date.now());
    await queue.add(type, payload, { delay, removeOnComplete: 1000, attempts: 5, backoff: { type: "exponential", delay: 5000 } });
    return;
  }
  await prisma.job.create({ data: { type, payload: payload as Prisma.InputJsonValue, runAt, status: "PENDING" } });
}

export async function processJob(type: string, payload: JobPayload) {
  if (type === "EMAIL") {
    const to = String(payload.to || "");
    const subject = String(payload.subject || "Fight D Fear");
    const body = String(payload.body || "");
    const html = typeof payload.html === "string" ? payload.html : undefined;
    const attachments = Array.isArray(payload.attachments)
      ? (payload.attachments as import("@/server/services/email-service").SendEmailOptions["attachments"])
      : undefined;
    if (to) await sendEmail({ to, subject, body, html, attachments });
    return;
  }
  if (type === "EXPIRE_BOOKING") {
    const bookingId = String(payload.bookingId || "");
    if (!bookingId) return;
    const booking = await prisma.booking.findUnique({ where: { id: bookingId } });
    if (!booking || booking.status !== "PENDING_PAYMENT") return;
    await prisma.booking.update({
      where: { id: bookingId },
      data: { status: "CANCELLED", cancelReason: "Payment window expired" },
    });
    await prisma.slotHold.deleteMany({ where: { bookingId } });
  }
}

export async function processDueJobs(limit = 20) {
  const jobs = await prisma.job.findMany({
    where: { status: "PENDING", runAt: { lte: new Date() } },
    orderBy: { runAt: "asc" },
    take: limit,
  });
  for (const job of jobs) {
    const claimed = await prisma.job.updateMany({
      where: { id: job.id, status: "PENDING" },
      data: { status: "RUNNING", attempts: { increment: 1 } },
    });
    if (claimed.count !== 1) continue;
    try {
      await processJob(job.type, job.payload as JobPayload);
      await prisma.job.update({ where: { id: job.id }, data: { status: "DONE" } });
    } catch (error) {
      const attempts = job.attempts + 1;
      await prisma.job.update({
        where: { id: job.id },
        data: {
          status: attempts >= 5 ? "FAILED" : "PENDING",
          lastError: error instanceof Error ? error.message : "Job failed",
          runAt: new Date(Date.now() + attempts * 30_000),
        },
      });
    }
  }
  return jobs.length;
}

export function startBullWorker() {
  const connection = redisConnection();
  if (!connection) return null;
  return new Worker(QUEUE_NAME, async (job) => processJob(job.name, job.data as JobPayload), { connection });
}
