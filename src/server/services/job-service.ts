import { Queue, Worker, type Queue as QueueType, type Worker as WorkerType } from "bullmq";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/server/database/prisma";
import { commandRedis, getBullRedis } from "@/server/redis/client";
import { sendEmail } from "@/server/services/email-service";

const QUEUE_NAME = "fight-d-fear";

type JobPayload = Record<string, unknown>;

type EnqueueOptions = { jobId?: string };

const globalJobs = globalThis as unknown as {
  fdfQueue?: QueueType;
  fdfWorker?: WorkerType;
};

function getQueue() {
  const connection = getBullRedis();
  if (!connection) return null;
  globalJobs.fdfQueue ??= new Queue(QUEUE_NAME, { connection });
  return globalJobs.fdfQueue;
}

function duplicateJob(error: unknown) {
  const message = error instanceof Error ? error.message : "";
  return message.includes("already") || message.includes("JobId");
}

export async function enqueue(type: string, payload: JobPayload, runAt = new Date(), options?: EnqueueOptions) {
  const jobId = options?.jobId;
  const queue = getQueue();
  const bullConnection = queue ? getBullRedis() : null;
  const redisReady = bullConnection
    ? bullConnection.status === "ready" || Boolean(await commandRedis())
    : false;
  if (queue && redisReady) {
    try {
      const delay = Math.max(0, runAt.getTime() - Date.now());
      await queue.add(type, payload, {
        jobId,
        delay,
        removeOnComplete: 1000,
        removeOnFail: 1000,
        attempts: 5,
        backoff: { type: "exponential", delay: 5000 },
      });
      return;
    } catch (error) {
      if (duplicateJob(error)) return;
      console.error(`Redis enqueue failed, using database queue: ${error instanceof Error ? error.message : "unknown error"}`);
    }
  }
  if (jobId) {
    try {
      const existing = await prisma.job.findFirst({
        where: {
          type,
          status: { in: ["PENDING", "RUNNING", "DONE"] },
          payload: { path: ["jobId"], equals: jobId },
        },
      });
      if (existing) return;
    } catch (error) {
      console.error(`Job duplicate check skipped: ${error instanceof Error ? error.message : "unknown error"}`);
    }
  }
  await prisma.job.create({
    data: {
      type,
      payload: { ...payload, ...(jobId ? { jobId } : {}) } as Prisma.InputJsonValue,
      runAt,
      status: "PENDING",
    },
  });
}

async function sendReminder(payload: JobPayload) {
  const { notify } = await import("@/server/services/notification-service");
  const kind = String(payload.kind || "");
  if (kind === "booking") {
    const booking = await prisma.booking.findUnique({ where: { id: String(payload.bookingId || "") } });
    if (!booking || !["CONFIRMED", "PENDING"].includes(booking.status)) return;
    const delta = booking.startsAt.getTime() - Date.now();
    if (delta < 0 || delta > 2 * 60 * 60 * 1000) return;
    const href = booking.module === "FITNESS" ? "/fitness/my-bookings" : booking.module === "LAWYERS" ? "/lawyers/consultations" : "/doctors/myAppointments";
    const title = booking.module === "FITNESS" ? "Fitness session reminder" : booking.module === "LAWYERS" ? "Consultation reminder" : "Appointment reminder";
    await notify({ userId: booking.memberId, type: "GENERAL", title, body: "You have a confirmed session starting within the hour.", href });
    await notify({ userId: booking.providerId, type: "GENERAL", title, body: "A confirmed session on your schedule starts within the hour.", href: booking.module === "FITNESS" ? "/fitness/trainer/bookings" : href, email: false });
    return;
  }
  if (kind === "event") {
    const registration = await prisma.eventRegistration.findUnique({ where: { id: String(payload.registrationId || "") }, include: { event: true } });
    if (!registration || registration.status !== "CONFIRMED") return;
    const delta = registration.event.startsAt.getTime() - Date.now();
    if (delta < 0 || delta > 26 * 60 * 60 * 1000) return;
    await notify({ userId: registration.memberId, type: "GENERAL", title: "Event reminder", body: `${registration.event.title} starts within a day.`, href: "/women-events/my-registrations" });
    return;
  }
  if (kind === "membership") {
    const purchase = await prisma.packagePurchase.findUnique({ where: { id: String(payload.purchaseId || "") }, include: { package: true } });
    if (!purchase || purchase.status !== "ACTIVE" || !purchase.expiresAt) return;
    const delta = purchase.expiresAt.getTime() - Date.now();
    if (delta < 0 || delta > 4 * 24 * 60 * 60 * 1000) return;
    await notify({ userId: purchase.memberId, type: "GENERAL", title: "Membership expiry reminder", body: `${purchase.package.name} expires within three days. Remaining credits stay on the membership until it expires.`, href: "/fitness/my-bookings" });
  }
}

export async function processJob(type: string, payload: JobPayload) {
  if (type === "EMAIL") {
    const to = String(payload.to || "");
    const subject = String(payload.subject || "Fight D Fear");
    const body = String(payload.body || "");
    const html = typeof payload.html === "string" ? payload.html : undefined;
    let attachments = Array.isArray(payload.attachments)
      ? ([...payload.attachments] as import("@/server/services/email-service").SendEmailOptions["attachments"])
      : [];
    if (typeof payload.invoiceOrderId === "string" && payload.invoiceOrderId) {
      const { getInvoiceAttachmentForWorker } = await import("@/server/services/invoice-service");
      const invoiceAtt = await getInvoiceAttachmentForWorker(payload.invoiceOrderId);
      if (invoiceAtt) attachments = [...(attachments || []), invoiceAtt.attachment];
    }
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
    return;
  }
  if (type === "REMINDER") {
    await sendReminder(payload);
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
  const connection = getBullRedis();
  if (!connection) return null;
  if (globalJobs.fdfWorker) return globalJobs.fdfWorker;
  let lastWorkerErrAt = 0;
  globalJobs.fdfWorker = new Worker(QUEUE_NAME, async (job) => processJob(job.name, job.data as JobPayload), {
    connection,
    concurrency: 4,
  });
  globalJobs.fdfWorker.on("error", (error) => {
    const now = Date.now();
    if (now - lastWorkerErrAt >= 30_000) {
      lastWorkerErrAt = now;
      console.error(`BullMQ worker error: ${error.message}`);
    }
  });
  globalJobs.fdfWorker.on("failed", (job, error) => {
    console.error(`Job ${job?.name || "unknown"} failed: ${error.message}`);
  });
  return globalJobs.fdfWorker;
}

export async function stopBullWorker() {
  const worker = globalJobs.fdfWorker;
  globalJobs.fdfWorker = undefined;
  if (worker) await worker.close();
  if (globalJobs.fdfQueue) {
    await globalJobs.fdfQueue.close();
    globalJobs.fdfQueue = undefined;
  }
}

export async function findQueuedJob(jobId: string) {
  const queue = getQueue();
  if (!queue) return null;
  return queue.getJob(jobId);
}

export async function removeQueuedJob(jobId: string) {
  const job = await findQueuedJob(jobId);
  if (job) await job.remove();
}
