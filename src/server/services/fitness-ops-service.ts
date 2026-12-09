import { createHash, randomBytes } from "node:crypto";
import type { Prisma } from "@prisma/client";
import QRCode from "qrcode";
import { AppError } from "@/lib/errors";
import {
  COACHING_CATEGORIES,
  DELIVERY_MODES,
  isBlockedDate,
  istDateKey,
  istDateTime,
  istMinutes,
  mergeTrainerProfile,
  weekdayName,
  type TrainerProfessionalData,
} from "@/lib/fitness-profile";
import { commissionPaise, formatPaise } from "@/lib/money";
import { prisma } from "@/server/database/prisma";
import { extractInvoiceFromSnapshot } from "@/server/services/invoice-service";
import { sendFitnessEmail } from "@/server/email/fitness-email";
import { audit } from "@/server/services/audit-service";
import { requireMember } from "@/server/services/booking-service";
import { assertTrainerOperational } from "@/server/services/fitness-profile-service";
import { notify } from "@/server/services/notification-service";
import { CACHE_PREFIX, cacheTtl, withCache } from "@/server/redis/cache";
import { invalidateMarketplace } from "@/server/redis/invalidate";
import { publishUserEvent } from "@/server/redis/pubsub";
import { attachProviderOrder, createPaymentOrder } from "@/server/services/payment-service";
import { parseFee } from "@/server/services/schedule-service";

const HOLDING = ["PENDING", "PENDING_PAYMENT", "CONFIRMED", "IN_PROGRESS"] as const;
const CREDIT_STATUSES = new Set(["PRESENT", "LATE"]);

function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

function page(search: URLSearchParams) {
  const size = [10, 25, 50].includes(Number(search.get("pageSize"))) ? Number(search.get("pageSize")) : 10;
  const pageNumber = Math.max(1, Number(search.get("page")) || 1);
  return { page: pageNumber, pageSize: size, skip: (pageNumber - 1) * size, take: size };
}

async function trainerOrThrow(userId: string) {
  return assertTrainerOperational(userId);
}

function withinHours(data: TrainerProfessionalData, start: Date, end: Date) {
  const key = istDateKey(start);
  if (isBlockedDate(data, key)) return "That date is blocked or marked as leave.";
  const schedule = data.availability.days[weekdayName(start)];
  if (!schedule?.enabled) return "The coach is not available on that day.";
  const startMin = istMinutes(start);
  const endMin = istMinutes(end);
  const fits = schedule.shifts.some((shift) => {
    const [sh, sm] = shift.start.split(":").map(Number);
    const [eh, em] = shift.end.split(":").map(Number);
    return startMin >= sh * 60 + sm && endMin <= eh * 60 + em;
  });
  if (!fits) return "The time is outside the coach's working hours.";
  if (schedule.breakStart && schedule.breakEnd) {
    const [bh, bm] = schedule.breakStart.split(":").map(Number);
    const [eh, em] = schedule.breakEnd.split(":").map(Number);
    const breakStart = bh * 60 + bm;
    const breakEnd = eh * 60 + em;
    if (startMin < breakEnd && endMin > breakStart) return "The time overlaps a scheduled break.";
  }
  return null;
}

async function overlaps(trainerUserId: string, trainerProfileId: string, start: Date, end: Date, ignore?: { sessionId?: string; classId?: string }) {
  const [sessions, classes, bookings] = await Promise.all([
    prisma.coachingSession.findMany({
      where: { trainerId: trainerProfileId, status: { in: ["SCHEDULED", "IN_PROGRESS"] }, id: ignore?.sessionId ? { not: ignore.sessionId } : undefined },
    }),
    prisma.fitnessClass.findMany({
      where: { trainerId: trainerProfileId, status: "SCHEDULED", active: true, id: ignore?.classId ? { not: ignore.classId } : undefined },
    }),
    prisma.booking.findMany({
      where: { providerId: trainerUserId, module: "FITNESS", status: { in: [...HOLDING] }, resourceType: "TRAINER_SESSION" },
    }),
  ]);
  const clash = [...sessions, ...classes, ...bookings].find((item) => item.startsAt < end && item.endsAt > start);
  if (clash) throw new AppError("That time overlaps another session, class, or personal booking.", 409, "SCHEDULE_CONFLICT");
}

function assertCategory(value: string) {
  if (
    COACHING_CATEGORIES.includes(value as (typeof COACHING_CATEGORIES)[number]) ||
    value === "Other" ||
    value.startsWith("Other: ")
  ) {
    return;
  }
  // Also permit custom categories between 2 and 60 chars that are not pure whitespace or invalid characters
  const trimmed = value.trim();
  if (trimmed.length >= 2 && trimmed.length <= 60 && !/[<>{}\\]/.test(trimmed)) {
    return;
  }
  throw new AppError("Choose a supported coaching category or provide a valid custom category.", 400, "VALIDATION_ERROR");
}

function assertDelivery(value: string) {
  if (value.trim().length > 0) {
    return;
  }
  throw new AppError("Choose a supported delivery mode.", 400, "VALIDATION_ERROR");
}

export async function studioSummary(userId: string) {
  const { profile } = await trainerOrThrow(userId);
  const now = new Date();
  const [bookings, upcomingSessions, packages, reviews, payments] = await Promise.all([
    prisma.booking.findMany({
      where: { providerId: userId, module: "FITNESS" },
      include: { member: { select: { name: true } }, paymentOrder: { include: { refunds: true, commission: true } } },
      orderBy: { startsAt: "desc" },
      take: 8,
    }),
    prisma.coachingSession.count({ where: { trainerId: profile.id, status: "SCHEDULED", startsAt: { gt: now } } }),
    prisma.fitnessPackage.count({ where: { trainerId: profile.id, active: true, archivedAt: null } }),
    prisma.review.findMany({ where: { subjectUserId: userId, module: "FITNESS" }, select: { rating: true } }),
    prisma.paymentOrder.findMany({
      where: { module: "FITNESS", status: { in: ["PAID", "PARTIALLY_REFUNDED", "REFUNDED"] }, OR: [{ booking: { providerId: userId } }, { packagePurchase: { trainerUserId: userId } }] },
      include: { commission: true, refunds: true },
    }),
  ]);
  const gross = payments.reduce((sum, order) => sum + order.amountMinor, 0);
  const refunded = payments.reduce((sum, order) => sum + order.refunds.filter((refund) => refund.status === "REFUNDED").reduce((inner, refund) => inner + refund.amountMinor, 0), 0);
  const commission = payments.reduce((sum, order) => sum + (order.commission?.amountMinor || 0), 0);
  const activeBookings = await prisma.booking.count({ where: { providerId: userId, module: "FITNESS", status: { in: ["PENDING", "CONFIRMED", "IN_PROGRESS"] } } });
  return {
    earningsMinor: Math.max(0, gross - refunded - commission),
    earningsLabel: "Calculated trainer share after recorded platform fees and refunds. This is not a settled payout.",
    activeBookings,
    reviewCount: reviews.length,
    averageRating: reviews.length ? Math.round((reviews.reduce((sum, review) => sum + review.rating, 0) / reviews.length) * 10) / 10 : null,
    upcomingSessions,
    activePackages: packages,
    recentBookings: bookings,
  };
}

export async function trainerNavCounts(userId: string) {
  const profile = await prisma.fitnessTrainerProfile.findUnique({ where: { userId } });
  if (!profile) return { bookings: 0, upcoming: 0, packages: 0, payments: 0 };
  const [bookings, upcoming, packages, payments] = await Promise.all([
    prisma.booking.count({ where: { providerId: userId, module: "FITNESS" } }),
    prisma.coachingSession.count({ where: { trainerId: profile.id, status: "SCHEDULED", startsAt: { gt: new Date() } } }),
    prisma.fitnessPackage.count({ where: { trainerId: profile.id, active: true, archivedAt: null } }),
    prisma.paymentOrder.count({ where: { module: "FITNESS", status: "PAID", OR: [{ booking: { providerId: userId } }, { packagePurchase: { trainerUserId: userId } }] } }),
  ]);
  return { bookings, upcoming, packages, payments };
}

export async function listTrainerBookings(userId: string, search: URLSearchParams) {
  await trainerOrThrow(userId);
  const paging = page(search);
  const tab = search.get("status") || "ALL";
  const statusWhere =
    tab === "PENDING" ? { status: "PENDING" as const } : tab === "APPROVED" ? { status: { in: ["CONFIRMED", "IN_PROGRESS", "COMPLETED"] as ("CONFIRMED" | "IN_PROGRESS" | "COMPLETED")[] } } : tab === "REJECTED" ? { status: "REJECTED" as const } : {};
  const where = { providerId: userId, module: "FITNESS" as const, ...statusWhere };
  const [total, items, counts] = await Promise.all([
    prisma.booking.count({ where }),
    prisma.booking.findMany({
      where,
      include: {
        member: { select: { id: true, name: true, memberProfile: { select: { avatarKey: true } } } },
        paymentOrder: { select: { status: true, amountMinor: true } },
      },
      orderBy: { startsAt: "desc" },
      skip: paging.skip,
      take: paging.take,
    }),
    prisma.booking.groupBy({ by: ["status"], where: { providerId: userId, module: "FITNESS" }, _count: true }),
  ]);
  return { items, total, ...paging, counts };
}

async function releaseSeat(resourceType: string, resourceId: string) {
  if (resourceType === "FITNESS_CLASS") {
    await prisma.fitnessClass.updateMany({ where: { id: resourceId, bookedCount: { gt: 0 } }, data: { bookedCount: { decrement: 1 } } });
  }
  if (resourceType === "COACHING_SESSION") {
    await prisma.coachingSession.updateMany({ where: { id: resourceId, bookedCount: { gt: 0 } }, data: { bookedCount: { decrement: 1 } } });
  }
}

async function ledgerRefund(actorId: string, bookingId: string, reason: string, settleSandbox: boolean) {
  const order = await prisma.paymentOrder.findUnique({ where: { bookingId }, include: { refunds: true } });
  if (!order || order.status === "CREATED" || order.status === "FAILED" || order.amountMinor === 0) return null;
  const already = order.refunds.filter((refund) => refund.status !== "FAILED").reduce((sum, refund) => sum + refund.amountMinor, 0);
  const amount = order.amountMinor - already;
  if (amount <= 0) return null;
  const idempotencyKey = `fitness:${bookingId}:${reason.slice(0, 40)}`;
  const existing = await prisma.refund.findUnique({ where: { idempotencyKey } });
  if (existing) return existing;
  const sandboxSettle = settleSandbox && order.provider === "SANDBOX";
  const refund = await prisma.refund.create({
    data: {
      orderId: order.id,
      amountMinor: amount,
      reason: sandboxSettle ? `SANDBOX_LEDGER: ${reason}` : `REFUND_REQUEST_NOT_SENT_TO_PROVIDER: ${reason}`,
      idempotencyKey,
      status: sandboxSettle ? "REFUNDED" : "PENDING",
    },
  });
  if (sandboxSettle) {
    await prisma.paymentOrder.update({ where: { id: order.id }, data: { status: "REFUNDED" } });
  }
  await audit({
    actorId,
    action: sandboxSettle ? "FITNESS_SANDBOX_REFUND" : "FITNESS_REFUND_REQUEST",
    resourceType: "PaymentOrder",
    resourceId: order.id,
    reason,
    metadata: { providerCall: false, provider: order.provider },
  });
  return refund;
}

async function findLinkedPackagePurchaseId(booking: { id: string; resourceType: string; notes: string | null }) {
  if (booking.notes?.startsWith("packagePurchase:")) {
    const raw = booking.notes.split("\n")[0]?.replace("packagePurchase:", "").trim();
    if (raw) return raw;
  }
  if (booking.resourceType === "FITNESS_PACKAGE") {
    const order = await prisma.paymentOrder.findFirst({
      where: { bookingId: booking.id, packagePurchaseId: { not: null } },
      select: { packagePurchaseId: true },
    });
    if (order?.packagePurchaseId) return order.packagePurchaseId;
  }
  return null;
}

async function activatePackagePurchaseIfPending(packagePurchaseId: string | null, trainerUserId: string) {
  if (!packagePurchaseId) return null;
  const purchase = await prisma.packagePurchase.findUnique({
    where: { id: packagePurchaseId },
    include: { package: true },
  });
  if (!purchase || purchase.status !== "PAID_PENDING_ACCEPTANCE") return purchase;
  const start = new Date();
  const validityDays = purchase.package?.validityDays || 30;
  const expiresAt = new Date(start.getTime() + validityDays * 86400000);
  const activated = await prisma.packagePurchase.update({
    where: { id: purchase.id },
    data: {
      status: "ACTIVE",
      startsAt: start,
      expiresAt,
      trainerUserId: purchase.trainerUserId || trainerUserId,
    },
  });
  await publishUserEvent(purchase.memberId, {
    kind: "membership",
    module: "FITNESS",
    id: purchase.id,
    status: "ACTIVE",
  });
  return activated;
}

export async function trainerBookingAction(userId: string, bookingId: string, action: string, body: { reason?: string; date?: string; time?: string }) {
  const { user } = await trainerOrThrow(userId);
  const booking = await prisma.booking.findFirst({ where: { id: bookingId, providerId: userId, module: "FITNESS" }, include: { member: true, paymentOrder: true } });
  if (!booking) {
    const pkgPurchase = await prisma.packagePurchase.findFirst({
      where: { id: bookingId, package: { trainer: { userId } } },
      include: { member: true, package: true, paymentOrder: true },
    });
    if (!pkgPurchase) throw new AppError("Booking not found.", 404, "NOT_FOUND");
    if (action === "approve") {
      const isPaid = pkgPurchase.paymentOrder?.status === "PAID" || pkgPurchase.status === "PAID_PENDING_ACCEPTANCE";
      const updated = await prisma.packagePurchase.update({
        where: { id: pkgPurchase.id },
        data: {
          startsAt: pkgPurchase.startsAt || new Date(),
          ...(isPaid ? { status: "ACTIVE" } : {}),
        },
      });
      await notify({
        userId: pkgPurchase.memberId,
        type: "BOOKING_CONFIRMED",
        title: "Package request approved",
        body: `${user.name} approved your ${pkgPurchase.package.name} request. You can now complete payment.`,
        href: "/fitness/my-bookings",
      });
      return updated;
    }
    if (action === "reject") {
      return prisma.packagePurchase.update({
        where: { id: pkgPurchase.id },
        data: { status: "CANCELLED" },
      });
    }
    if (action === "delete") {
      return prisma.$transaction(async (tx) => {
        await tx.paymentOrder.updateMany({
          where: { packagePurchaseId: pkgPurchase.id },
          data: { packagePurchaseId: null },
        });
        return tx.packagePurchase.delete({ where: { id: pkgPurchase.id } });
      });
    }
    throw new AppError("Booking not found.", 404, "NOT_FOUND");
  }
  const reason = body.reason?.trim() || "";
  const packagePurchaseId = await findLinkedPackagePurchaseId(booking);

  if (action === "delete") {
    if (HOLDING.includes(booking.status as (typeof HOLDING)[number])) {
      await releaseSeat(booking.resourceType, booking.resourceId);
    }
    const deleted = await prisma.$transaction(async (tx) => {
      await tx.slotHold.deleteMany({ where: { bookingId: booking.id } });
      await tx.paymentOrder.updateMany({ where: { bookingId: booking.id }, data: { bookingId: null } });
      await tx.review.updateMany({ where: { bookingId: booking.id }, data: { bookingId: null } });
      await tx.attendance.updateMany({ where: { bookingId: booking.id }, data: { bookingId: null } });
      return tx.booking.delete({ where: { id: booking.id } });
    });
    await publishUserEvent(booking.memberId, { kind: "booking", module: "FITNESS", id: booking.id, status: "DELETED" });
    return deleted;
  }
  if (action === "approve") {
    if (booking.status !== "PENDING") throw new AppError("Only pending requests can be approved.", 409, "INVALID_STATE");
    const updated = await prisma.booking.update({ where: { id: booking.id }, data: { status: "CONFIRMED" } });
    await activatePackagePurchaseIfPending(packagePurchaseId, userId);

    await notify({ userId: booking.memberId, type: "BOOKING_CONFIRMED", title: "Session approved", body: `${user.name} approved your fitness booking.`, href: "/fitness/my-bookings" });
    await publishUserEvent(booking.memberId, { kind: "booking", module: "FITNESS", id: booking.id, status: updated.status });
    await sendFitnessEmail(booking.member.email, "Fitness booking approved", [`Dear ${booking.member.name},`, `${user.name} approved your booking ${booking.id}.`, "Payment was already recorded if this session had a fee."]);
    return updated;
  }
  if (action === "reject") {
    if (reason.length < 3) throw new AppError("A rejection reason is required.", 400, "NOTE_REQUIRED");
    if (!["PENDING", "PENDING_PAYMENT"].includes(booking.status)) throw new AppError("This booking can no longer be rejected.", 409, "INVALID_STATE");
    const updated = await prisma.booking.update({ where: { id: booking.id }, data: { status: "REJECTED", cancelReason: reason } });
    if (HOLDING.includes(booking.status as (typeof HOLDING)[number])) await releaseSeat(booking.resourceType, booking.resourceId);
    await prisma.slotHold.deleteMany({ where: { bookingId: booking.id } });

    if (packagePurchaseId) {
      await prisma.packagePurchase.updateMany({
        where: { id: packagePurchaseId, sessionsUsed: 0, status: { in: ["PENDING_PAYMENT", "PAID_PENDING_ACCEPTANCE"] } },
        data: { status: "REJECTED" },
      });
      await publishUserEvent(booking.memberId, { kind: "membership", module: "FITNESS", id: packagePurchaseId, status: "REJECTED" });
    }

    const refund = await ledgerRefund(userId, booking.id, reason, true);
    await notify({ userId: booking.memberId, type: "BOOKING_CANCELLED", title: "Booking request declined", body: reason, href: "/fitness/my-bookings" });
    await publishUserEvent(booking.memberId, { kind: "booking", module: "FITNESS", id: booking.id, status: updated.status });
    await sendFitnessEmail(booking.member.email, "Fitness booking declined", [`Dear ${booking.member.name},`, `${user.name} declined the booking.`, `Reason: ${reason}`, refund ? "A sandbox ledger refund was recorded for the paid amount. This is not a bank settlement." : "No captured payment was available to refund."]);
    return updated;
  }
  if (action === "cancel") {
    if (reason.length < 3) throw new AppError("A cancellation reason is required.", 400, "NOTE_REQUIRED");
    if (!["PENDING", "CONFIRMED"].includes(booking.status)) throw new AppError("This booking cannot be cancelled from its current status.", 409, "INVALID_STATE");
    await prisma.booking.update({ where: { id: booking.id }, data: { status: "CANCELLED", cancelReason: reason } });
    if (packagePurchaseId) {
      await prisma.packagePurchase.updateMany({
        where: { id: packagePurchaseId, sessionsUsed: 0, status: { in: ["PENDING_PAYMENT", "PAID_PENDING_ACCEPTANCE", "ACTIVE", "CONFIRMED"] } },
        data: { status: "CANCELLED" },
      });
      await publishUserEvent(booking.memberId, { kind: "membership", module: "FITNESS", id: packagePurchaseId, status: "CANCELLED" });
    }
    await releaseSeat(booking.resourceType, booking.resourceId);
    await prisma.slotHold.deleteMany({ where: { bookingId: booking.id } });
    await ledgerRefund(userId, booking.id, reason, true);
    await notify({ userId: booking.memberId, type: "BOOKING_CANCELLED", title: "Session cancelled by coach", body: reason, href: "/fitness/my-bookings" });
    await publishUserEvent(booking.memberId, { kind: "booking", module: "FITNESS", id: booking.id, status: "CANCELLED" });
    return { ok: true };
  }
  if (action === "reschedule") {
    if (!body.date || !body.time || reason.length < 3) throw new AppError("Choose a new date, time, and reason.", 400, "VALIDATION_ERROR");
    const start = istDateTime(body.date, body.time);
    const end = new Date(start.getTime() + (booking.endsAt.getTime() - booking.startsAt.getTime()));
    if (Number.isNaN(start.getTime()) || start.getTime() < Date.now()) throw new AppError("Choose a future date and time.", 400, "VALIDATION_ERROR");
    const { data, profile } = await trainerOrThrow(userId);
    const hours = withinHours(data, start, end);
    if (hours) throw new AppError(hours, 400, "OUTSIDE_HOURS");
    await overlaps(userId, profile.id, start, end);
    const updated = await prisma.booking.update({
      where: { id: booking.id },
      data: { proposedStartsAt: start, proposedEndsAt: end, proposedBy: "TRAINER" },
    });
    await notify({ userId: booking.memberId, type: "BOOKING_RESCHEDULED", title: "Reschedule proposed", body: reason, href: "/fitness/my-bookings" });
    await publishUserEvent(booking.memberId, { kind: "booking", module: "FITNESS", id: booking.id, status: updated.status });
    return updated;
  }
  if (action === "start") {
    if (booking.status !== "CONFIRMED") throw new AppError("Only a confirmed booking can be started.", 409, "INVALID_STATE");
    const updated = await prisma.booking.update({ where: { id: booking.id }, data: { status: "IN_PROGRESS" } });
    await activatePackagePurchaseIfPending(packagePurchaseId, userId);
    await publishUserEvent(booking.memberId, { kind: "booking", module: "FITNESS", id: booking.id, status: "IN_PROGRESS" });
    return updated;
  }
  if (action === "complete" || action === "terminate") {
    if (booking.status !== "IN_PROGRESS" && !(action === "complete" && booking.status === "CONFIRMED")) {
      throw new AppError("This session is not in progress.", 409, "INVALID_STATE");
    }
    if (action === "terminate" && reason.length < 3) throw new AppError("A reason is required to end a session early.", 400, "NOTE_REQUIRED");
    const updated = await prisma.booking.update({ where: { id: booking.id }, data: { status: "COMPLETED", notes: action === "terminate" ? `${booking.notes || ""}\nEnded early: ${reason}`.trim() : booking.notes } });
    await activatePackagePurchaseIfPending(packagePurchaseId, userId);
    await publishUserEvent(booking.memberId, { kind: "booking", module: "FITNESS", id: booking.id, status: "COMPLETED" });
    return updated;
  }
  if (action === "noshow") {
    if (booking.status !== "CONFIRMED") throw new AppError("Only a confirmed booking can be marked as a no-show.", 409, "INVALID_STATE");
    await releaseSeat(booking.resourceType, booking.resourceId);
    return prisma.booking.update({ where: { id: booking.id }, data: { status: "NO_SHOW", cancelReason: reason || "No-show" } });
  }
  throw new AppError("Unknown booking action.", 400, "VALIDATION_ERROR");
}

export async function memberRespondReschedule(memberId: string, bookingId: string, accept: boolean) {
  const booking = await prisma.booking.findFirst({ where: { id: bookingId, memberId, module: "FITNESS" } });
  if (!booking?.proposedStartsAt || !booking.proposedEndsAt || booking.proposedBy !== "TRAINER") {
    throw new AppError("There is no trainer reschedule proposal on this booking.", 404, "NOT_FOUND");
  }
  if (accept) {
    await overlaps(booking.providerId, (await prisma.fitnessTrainerProfile.findUnique({ where: { userId: booking.providerId } }))?.id || "", booking.proposedStartsAt, booking.proposedEndsAt);
    const updated = await prisma.booking.update({
      where: { id: booking.id },
      data: { startsAt: booking.proposedStartsAt, endsAt: booking.proposedEndsAt, proposedStartsAt: null, proposedEndsAt: null, proposedBy: null, status: booking.status === "PENDING" ? "PENDING" : "CONFIRMED" },
    });
    await notify({ userId: booking.providerId, type: "BOOKING_RESCHEDULED", title: "Reschedule accepted", body: "The member accepted the new time.", href: "/fitness/trainer/bookings" });
    return updated;
  }
  const updated = await prisma.booking.update({ where: { id: booking.id }, data: { proposedStartsAt: null, proposedEndsAt: null, proposedBy: null } });
  await notify({ userId: booking.providerId, type: "BOOKING_RESCHEDULED", title: "Reschedule declined", body: "The member kept the original time.", href: "/fitness/trainer/bookings" });
  return updated;
}

export async function memberCancelBooking(memberId: string, bookingId: string, reason: string) {
  if (reason.trim().length < 3) throw new AppError("A cancellation reason is required.", 400, "NOTE_REQUIRED");
  const booking = await prisma.booking.findFirst({ where: { id: bookingId, memberId, module: "FITNESS" }, include: { member: true } });
  if (!booking) throw new AppError("Booking not found.", 404, "NOT_FOUND");
  if (!["PENDING", "CONFIRMED", "PENDING_PAYMENT"].includes(booking.status)) throw new AppError("This booking cannot be cancelled.", 409, "INVALID_STATE");
  const packagePurchaseId = await findLinkedPackagePurchaseId(booking);
  await prisma.booking.update({ where: { id: booking.id }, data: { status: "CANCELLED", cancelReason: reason.trim() } });
  if (packagePurchaseId) {
    await prisma.packagePurchase.updateMany({
      where: { id: packagePurchaseId, sessionsUsed: 0, status: { in: ["PENDING_PAYMENT", "PAID_PENDING_ACCEPTANCE", "ACTIVE", "CONFIRMED"] } },
      data: { status: "CANCELLED" },
    });
    await publishUserEvent(memberId, { kind: "membership", module: "FITNESS", id: packagePurchaseId, status: "CANCELLED" });
  }
  await releaseSeat(booking.resourceType, booking.resourceId);
  await prisma.slotHold.deleteMany({ where: { bookingId: booking.id } });
  await ledgerRefund(memberId, booking.id, `Member cancellation: ${reason.trim()}`, false);
  await notify({ userId: booking.providerId, type: "BOOKING_CANCELLED", title: "Member cancelled a booking", body: reason.trim(), href: "/fitness/trainer/bookings" });
  await publishUserEvent(memberId, { kind: "booking", module: "FITNESS", id: booking.id, status: "CANCELLED" });
  return { ok: true, refund: "A refund request was recorded and was not sent to a payment provider. No automatic refund percentage is applied." };
}

type SessionInput = {
  id?: string;
  title: string;
  category: string;
  description: string;
  sessionType: string;
  deliveryMode: string;
  date: string;
  startTime: string;
  endTime: string;
  capacity: number;
  price?: string;
  location?: string;
  meetingNote?: string;
  instructions?: string;
  bookable?: boolean;
};

function assertFutureScheduleSlot(
  data: TrainerProfessionalData,
  dateStr: string,
  startTime: string,
  endTime: string,
) {
  const todayIst = istDateKey(new Date());
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr) || dateStr < todayIst) {
    throw new AppError("Please select today or a future date.", 400, "PAST_DATE");
  }
  const start = istDateTime(dateStr, startTime);
  const end = istDateTime(dateStr, endTime);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    throw new AppError("Invalid date or time format.", 400, "VALIDATION_ERROR");
  }
  if (start.getTime() <= Date.now()) {
    throw new AppError("The session start time must be in the future.", 400, "PAST_TIME");
  }
  if (end <= start) {
    throw new AppError("End time must be after the start time.", 400, "VALIDATION_ERROR");
  }
  if (isBlockedDate(data, dateStr)) {
    throw new AppError(
      "You have marked this date as unavailable. Update your availability before creating a session.",
      400,
      "BLOCKED_DATE",
    );
  }
  return { start, end };
}

export async function saveCoachingSession(userId: string, input: SessionInput) {
  const { profile, data } = await trainerOrThrow(userId);
  assertCategory(input.category);
  assertDelivery(input.deliveryMode);
  if (input.title.trim().length < 3 || input.description.trim().length < 10) throw new AppError("Add a title and description.", 400, "VALIDATION_ERROR");
  const { start, end } = assertFutureScheduleSlot(data, input.date, input.startTime, input.endTime);
  if (input.capacity < 1 || input.capacity > 200) throw new AppError("Capacity must be between 1 and 200.", 400, "VALIDATION_ERROR");
  const hours = withinHours(data, start, end);
  if (hours) throw new AppError(hours, 400, "OUTSIDE_HOURS");
  await overlaps(userId, profile.id, start, end, { sessionId: input.id });
  const priceMinor = input.price ? parseFee(input.price) : 0;
  const payload = {
    title: input.title.trim(),
    category: input.category,
    description: input.description.trim(),
    sessionType: input.sessionType || "GROUP",
    deliveryMode: input.deliveryMode,
    startsAt: start,
    endsAt: end,
    capacity: input.capacity,
    priceMinor,
    location: input.location?.trim() || "",
    meetingNote: input.meetingNote?.trim() || null,
    instructions: input.instructions?.trim() || "",
    bookable: input.bookable !== false,
    status: "SCHEDULED",
  };
  if (input.id) {
    const existing = await prisma.coachingSession.findFirst({ where: { id: input.id, trainerId: profile.id } });
    if (!existing) throw new AppError("Session not found.", 404, "NOT_FOUND");
    if (existing.bookedCount > input.capacity) throw new AppError("Capacity cannot be lower than the seats already booked.", 409, "CAPACITY");
    return prisma.coachingSession.update({ where: { id: existing.id }, data: payload }).then(async (saved) => {
      await invalidateMarketplace("fitness", userId);
      return saved;
    });
  }
  const createdSession = await prisma.coachingSession.create({ data: { ...payload, trainerId: profile.id } });
  await invalidateMarketplace("fitness", userId);
  return createdSession;
}

export async function listTrainerSessions(userId: string) {
  const { profile } = await trainerOrThrow(userId);
  return prisma.coachingSession.findMany({ where: { trainerId: profile.id }, orderBy: { startsAt: "asc" } });
}

export async function sessionAction(userId: string, sessionId: string, action: string, reason?: string) {
  const { profile } = await trainerOrThrow(userId);
  const session = await prisma.coachingSession.findFirst({ where: { id: sessionId, trainerId: profile.id } });
  if (!session) throw new AppError("Session not found.", 404, "NOT_FOUND");
  if (action === "cancel") {
    if (!reason || reason.trim().length < 3) throw new AppError("A cancellation reason is required.", 400, "NOTE_REQUIRED");
    await prisma.coachingSession.update({ where: { id: session.id }, data: { status: "CANCELLED", bookable: false } });
    const bookings = await prisma.booking.findMany({ where: { resourceId: session.id, resourceType: "COACHING_SESSION", status: { in: [...HOLDING] } }, include: { member: true } });
    for (const booking of bookings) {
      await prisma.booking.update({ where: { id: booking.id }, data: { status: "CANCELLED", cancelReason: reason.trim() } });
      await ledgerRefund(userId, booking.id, `Session cancelled: ${reason.trim()}`, true);
      await notify({ userId: booking.memberId, type: "BOOKING_CANCELLED", title: "Coaching session cancelled", body: reason.trim(), href: "/fitness/my-bookings" });
    }
    await invalidateMarketplace("fitness", userId);
    return { cancelledBookings: bookings.length };
  }
  if (action === "start") {
    const saved = await prisma.coachingSession.update({ where: { id: session.id }, data: { status: "IN_PROGRESS" } });
    await invalidateMarketplace("fitness", userId);
    return saved;
  }
  if (action === "complete") {
    const saved = await prisma.coachingSession.update({ where: { id: session.id }, data: { status: "COMPLETED", bookable: false } });
    await invalidateMarketplace("fitness", userId);
    return saved;
  }
  if (action === "delete") {
    await prisma.coachingSession.delete({ where: { id: session.id } });
    await invalidateMarketplace("fitness", userId);
    return { deleted: true };
  }
  throw new AppError("Unknown session action.", 400, "VALIDATION_ERROR");
}

type ClassInput = {
  id?: string;
  title: string;
  category: string;
  description: string;
  difficulty: string;
  audience: string;
  deliveryMode: string;
  startDate: string;
  endDate?: string;
  days: string[];
  startTime: string;
  endTime: string;
  capacity: number;
  price: string;
  location?: string;
  meetingNote?: string;
  instructions?: string;
  equipment?: string;
};

export async function saveGroupClass(userId: string, input: ClassInput) {
  const { profile, data } = await trainerOrThrow(userId);
  assertCategory(input.category);
  assertDelivery(input.deliveryMode);
  if (!data.audience.delivery.includes(input.deliveryMode)) throw new AppError("This delivery mode is not on your profile.", 400, "DELIVERY_NOT_OFFERED");
  if (input.capacity < 1) throw new AppError("Capacity must be at least 1.", 400, "VALIDATION_ERROR");
  const priceMinor = parseFee(input.price);
  const days = input.days.length ? input.days : [weekdayName(istDateTime(input.startDate, input.startTime))];
  const endDate = input.endDate || input.startDate;
  if (input.startDate < istDateKey(new Date())) throw new AppError("Please select today or a future date.", 400, "PAST_DATE");
  if (endDate < input.startDate) throw new AppError("The class end date must be on or after the start date.", 400, "VALIDATION_ERROR");
  const occurrences: Date[] = [];
  let cursorKey = input.startDate;
  while (cursorKey <= endDate && occurrences.length < 60) {
    const noon = new Date(`${cursorKey}T12:00:00+05:30`);
    if (days.includes(weekdayName(noon))) occurrences.push(istDateTime(cursorKey, input.startTime));
    const [year, month, day] = cursorKey.split("-").map(Number);
    const next = new Date(Date.UTC(year, month - 1, day + 1));
    cursorKey = next.toISOString().slice(0, 10);
  }
  if (!occurrences.length) throw new AppError("No class dates match the selected days.", 400, "VALIDATION_ERROR");
  const created = [];
  for (const start of occurrences) {
    const dateKey = istDateKey(start);
    const { end } = assertFutureScheduleSlot(data, dateKey, input.startTime, input.endTime);
    const hours = withinHours(data, start, end);
    if (hours) throw new AppError(`${dateKey}: ${hours}`, 400, "OUTSIDE_HOURS");
    await overlaps(userId, profile.id, start, end, { classId: input.id });
    const payload = {
      title: input.title.trim(),
      description: input.description.trim(),
      feeMinor: priceMinor,
      mode: input.deliveryMode,
      capacity: input.capacity,
      startsAt: start,
      endsAt: end,
      category: input.category,
      difficulty: input.difficulty || "ALL_LEVELS",
      audience: input.audience || "ADULTS",
      recurring: occurrences.length > 1,
      weekdays: days.join(", "),
      seriesEnd: occurrences.length > 1 ? occurrences[occurrences.length - 1] : null,
      location: input.location?.trim() || "",
      meetingNote: input.meetingNote?.trim() || null,
      instructions: input.instructions?.trim() || "",
      equipment: input.equipment?.trim() || "",
      status: "SCHEDULED",
      active: true,
    };
    if (input.id && occurrences.length === 1) {
      const existing = await prisma.fitnessClass.findFirst({ where: { id: input.id, trainerId: profile.id } });
      if (!existing) throw new AppError("Class not found.", 404, "NOT_FOUND");
      if (existing.bookedCount > input.capacity) throw new AppError("Capacity cannot be lower than enrolled seats.", 409, "CAPACITY");
      created.push(await prisma.fitnessClass.update({ where: { id: existing.id }, data: payload }));
    } else {
      created.push(await prisma.fitnessClass.create({ data: { ...payload, trainerId: profile.id } }));
    }
  }
  await invalidateMarketplace("fitness", userId);
  return { count: created.length, items: created };
}

export async function listTrainerClasses(userId: string) {
  const { profile } = await trainerOrThrow(userId);
  return prisma.fitnessClass.findMany({ where: { trainerId: profile.id }, orderBy: { startsAt: "asc" } });
}

export async function cancelClass(userId: string, classId: string, reason: string) {
  if (reason.trim().length < 3) throw new AppError("A cancellation reason is required.", 400, "NOTE_REQUIRED");
  const { profile } = await trainerOrThrow(userId);
  const fitnessClass = await prisma.fitnessClass.findFirst({ where: { id: classId, trainerId: profile.id } });
  if (!fitnessClass) throw new AppError("Class not found.", 404, "NOT_FOUND");
  await prisma.fitnessClass.update({ where: { id: fitnessClass.id }, data: { status: "CANCELLED", active: false } });
  const bookings = await prisma.booking.findMany({ where: { resourceId: fitnessClass.id, status: { in: [...HOLDING] } } });
  for (const booking of bookings) {
    await prisma.booking.update({ where: { id: booking.id }, data: { status: "CANCELLED", cancelReason: reason.trim() } });
    await ledgerRefund(userId, booking.id, `Class cancelled: ${reason.trim()}`, true);
    await notify({ userId: booking.memberId, type: "BOOKING_CANCELLED", title: "Class cancelled", body: reason.trim(), href: "/fitness/my-bookings" });
  }
  await invalidateMarketplace("fitness", userId);
  return { cancelledBookings: bookings.length };
}

type PackageInput = {
  id?: string;
  name: string;
  category: string;
  description: string;
  deliveryMode: string;
  meetingLink?: string | null;
  price: string;
  sessions: number;
  validityDays: number;
  reference?: string;
  benefits?: string;
  qrEnabled?: boolean;
  cancellationPolicy: string;
  refundPolicy: string;
  imageFileId?: string;
  maxEnrolment?: number;
};

export async function saveFitnessPackage(userId: string, input: PackageInput) {
  const { profile, data } = await trainerOrThrow(userId);
  const rawCategory = input.category.trim();
  const matchedPredefined = COACHING_CATEGORIES.find(
    (c) => c.toLowerCase() === rawCategory.toLowerCase()
  );
  const normalizedCategory = matchedPredefined || rawCategory;
  assertCategory(normalizedCategory);

  assertDelivery(input.deliveryMode);
  if (!data.audience.delivery.includes(input.deliveryMode)) throw new AppError("Enable this delivery mode on your profile first.", 400, "DELIVERY_NOT_OFFERED");
  const requiresMeetingLink = ["Online 1-on-1", "Online Group Coaching", "Hybrid Coaching"].includes(input.deliveryMode);
  let resolvedMeetingLink: string | null = null;
  if (requiresMeetingLink) {
    const trimmedLink = input.meetingLink?.trim() || "";
    if (!trimmedLink) {
      throw new AppError("Meeting link is required for Online and Hybrid training modes.", 400, "MEETING_LINK_REQUIRED");
    }
    try {
      const parsed = new URL(trimmedLink);
      if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
        throw new Error("Invalid protocol");
      }
      resolvedMeetingLink = trimmedLink;
    } catch {
      throw new AppError("Enter a valid meeting URL starting with http:// or https://.", 400, "INVALID_MEETING_LINK");
    }
  }
  if (input.sessions < 0 || input.validityDays < 1) throw new AppError("Sessions must be 0 or more and validity must be positive.", 400, "VALIDATION_ERROR");
  if (input.cancellationPolicy.trim().length < 8 || input.refundPolicy.trim().length < 8) {
    throw new AppError("Add a cancellation policy and a refund policy. The platform does not invent these terms.", 400, "POLICY_REQUIRED");
  }
  const priceMinor = parseFee(input.price);
  const payload = {
    name: input.name.trim(),
    description: input.description.trim(),
    sessions: input.sessions,
    priceMinor,
    category: normalizedCategory,
    deliveryMode: input.deliveryMode,
    meetingLink: resolvedMeetingLink,
    validityDays: input.validityDays,
    benefits: input.benefits?.trim() || "",
    qrEnabled: Boolean(input.qrEnabled),
    cancellationPolicy: input.cancellationPolicy.trim(),
    refundPolicy: input.refundPolicy.trim(),
    imageFileId: input.imageFileId || null,
    maxEnrolment: input.maxEnrolment || null,
    active: true,
  };
  let pack;
  if (input.id) {
    const existing = await prisma.fitnessPackage.findFirst({ where: { id: input.id, trainerId: profile.id }, include: { purchases: true } });
    if (!existing) throw new AppError("Package not found.", 404, "NOT_FOUND");
    pack = await prisma.fitnessPackage.update({ where: { id: existing.id }, data: payload });
  } else {
    const reference = input.reference?.trim() || `PKG-FIT-${randomBytes(3).toString("hex").toUpperCase()}`;
    pack = await prisma.fitnessPackage.create({ data: { ...payload, trainerId: profile.id, reference } });
  }
  const lowest = await prisma.fitnessPackage.findFirst({ where: { trainerId: profile.id, active: true, archivedAt: null }, orderBy: { priceMinor: "asc" } });
  if (lowest) await prisma.fitnessTrainerProfile.update({ where: { id: profile.id }, data: { sessionFeeMinor: lowest.priceMinor } });
  await invalidateMarketplace("fitness", userId);
  return pack;
}

export async function setPackageActive(userId: string, packageId: string, active: boolean) {
  const { profile } = await trainerOrThrow(userId);
  const pack = await prisma.fitnessPackage.findFirst({ where: { id: packageId, trainerId: profile.id } });
  if (!pack) throw new AppError("Package not found.", 404, "NOT_FOUND");
  const saved = await prisma.fitnessPackage.update({ where: { id: pack.id }, data: { active } });
  await invalidateMarketplace("fitness", userId);
  return saved;
}

export async function archivePackage(userId: string, packageId: string) {
  const { profile } = await trainerOrThrow(userId);
  const pack = await prisma.fitnessPackage.findFirst({ where: { id: packageId, trainerId: profile.id }, include: { purchases: true } });
  if (!pack) throw new AppError("Package not found.", 404, "NOT_FOUND");
  if (pack.purchases.length) {
    const saved = await prisma.fitnessPackage.update({ where: { id: pack.id }, data: { active: false, archivedAt: new Date() } });
    await invalidateMarketplace("fitness", userId);
    return saved;
  }
  await prisma.fitnessPackage.delete({ where: { id: pack.id } });
  await invalidateMarketplace("fitness", userId);
  return { deleted: true };
}

export async function deletePackage(userId: string, packageId: string) {
  const { profile } = await trainerOrThrow(userId);
  const pack = await prisma.fitnessPackage.findFirst({ where: { id: packageId, trainerId: profile.id } });
  if (!pack) throw new AppError("Package not found.", 404, "NOT_FOUND");
  await prisma.$transaction(async (tx) => {
    const purchases = await tx.packagePurchase.findMany({
      where: { packageId: pack.id },
      select: { id: true },
    });
    const purchaseIds = purchases.map((p) => p.id);
    if (purchaseIds.length > 0) {
      await tx.paymentOrder.updateMany({
        where: { packagePurchaseId: { in: purchaseIds } },
        data: { packagePurchaseId: null },
      });
      await tx.packagePurchase.deleteMany({ where: { id: { in: purchaseIds } } });
    }
    await tx.fitnessPackage.delete({ where: { id: pack.id } });
  });
  await invalidateMarketplace("fitness", userId);
  return { deleted: true };
}

export async function listTrainerPackages(userId: string) {
  const { profile } = await trainerOrThrow(userId);
  return prisma.fitnessPackage.findMany({
    where: { trainerId: profile.id },
    include: { _count: { select: { purchases: true } } },
    orderBy: { name: "asc" },
  });
}

function membershipOpen(purchase: { status: string; sessionsUsed: number; sessionsTotal: number; expiresAt: Date | null }) {
  if (!["ACTIVE", "CONFIRMED"].includes(purchase.status)) return false;
  // If sessionsTotal is 0, it indicates an Unlimited membership
  if (purchase.sessionsTotal > 0 && purchase.sessionsUsed >= purchase.sessionsTotal) return false;
  if (purchase.expiresAt && purchase.expiresAt.getTime() < Date.now()) return false;
  return true;
}

async function applyCredit(tx: Prisma.TransactionClient, purchaseId: string, apply: boolean) {
  if (!apply) return 0;
  const purchase = await tx.packagePurchase.findUnique({ where: { id: purchaseId } });
  if (!purchase || !membershipOpen(purchase)) throw new AppError("No eligible membership credit is available.", 409, "NO_CREDITS");
  
  // Unlimited membership: do not exhaust or limit credits
  if (purchase.sessionsTotal === 0) {
    await tx.packagePurchase.update({
      where: { id: purchaseId },
      data: { sessionsUsed: { increment: 1 } },
    });
    return 1;
  }

  const updated = await tx.packagePurchase.updateMany({
    where: { id: purchaseId, sessionsUsed: { lt: purchase.sessionsTotal }, status: { in: ["ACTIVE", "CONFIRMED"] } },
    data: { sessionsUsed: { increment: 1 } },
  });
  if (updated.count !== 1) throw new AppError("Session balance could not be updated.", 409, "NO_CREDITS");
  const next = await tx.packagePurchase.findUnique({ where: { id: purchaseId } });
  if (next && next.sessionsTotal > 0 && next.sessionsUsed >= next.sessionsTotal) {
    await tx.packagePurchase.update({ where: { id: purchaseId }, data: { status: "EXHAUSTED" } });
  }
  return 1;
}

async function reservedCredits(purchaseId: string) {
  return prisma.booking.count({
    where: {
      module: "FITNESS",
      notes: { contains: `membership:${purchaseId}` },
      status: { in: ["PENDING", "CONFIRMED", "IN_PROGRESS", "PENDING_PAYMENT"] },
    },
  });
}

export async function bookWithOptions(member: { id: string; role: string; status: string }, input: {
  trainerUserId: string;
  kind: "PACKAGE" | "SESSION" | "CLASS" | "PERSONAL";
  packageId?: string;
  sessionId?: string;
  classId?: string;
  date?: string;
  time?: string;
  mode?: "ONLINE" | "IN_PERSON";
  membershipId?: string;
  goals?: string;
  requirements?: string;
  acknowledgements?: boolean;
  idempotencyKey?: string;
}) {
  requireMember(member);
  if (!input.acknowledgements) throw new AppError("Accept the displayed policies before continuing.", 400, "POLICY_REQUIRED");
  const trainer = await prisma.fitnessTrainerProfile.findFirst({
    where: { userId: input.trainerUserId, user: { status: "ACTIVE", verificationRequests: { some: { module: "FITNESS", status: "APPROVED" } } } },
    include: { user: true },
  });
  if (!trainer) throw new AppError("This coach is not available for booking.", 404, "NOT_FOUND");
  const data = mergeTrainerProfile(trainer.professionalData);

  if (input.kind === "PACKAGE") {
    if (!input.packageId) throw new AppError("Choose a package.", 400, "VALIDATION_ERROR");
    return purchaseMembership(member, input.packageId, input.idempotencyKey);
  }

  if (input.membershipId) {
    const purchase = await prisma.packagePurchase.findFirst({ where: { id: input.membershipId, memberId: member.id }, include: { package: true } });
    if (!purchase || purchase.package.trainerId !== trainer.id || !membershipOpen(purchase)) {
      throw new AppError("That membership cannot be used for a new booking.", 409, "MEMBERSHIP_UNUSABLE");
    }
    const reserved = await reservedCredits(purchase.id);
    if (purchase.sessionsTotal > 0 && purchase.sessionsUsed + reserved >= purchase.sessionsTotal) {
      throw new AppError("All remaining session credits are already reserved or used.", 409, "NO_CREDITS");
    }
  }

  if (input.kind === "CLASS") {
    return bookClassSeat(member, input.classId || "", input.membershipId, input.idempotencyKey);
  }
  if (input.kind === "SESSION") {
    if (!trainer.onlineActive && !input.membershipId) {
      // Online status gates new requests. Credit bookings against an existing membership are still requests.
    }
    if (!trainer.onlineActive) throw new AppError("This coach is offline and is not accepting new session requests. Existing bookings are unchanged.", 409, "COACH_OFFLINE");
    return bookPublishedSession(member, trainer, input.sessionId || "", input.membershipId, input.idempotencyKey, input.requirements);
  }
  if (!input.date || !input.time || !input.mode) throw new AppError("Choose a date, time, and delivery mode.", 400, "VALIDATION_ERROR");
  if (!trainer.onlineActive) throw new AppError("This coach is offline and is not accepting new personal-session requests.", 409, "COACH_OFFLINE");
  const start = istDateTime(input.date, input.time);
  const hours = withinHours(data, start, new Date(start.getTime() + data.availability.sessionMinutes * 60000));
  if (hours) throw new AppError(hours, 400, "OUTSIDE_HOURS");
  const { bookFixedSlot } = await import("@/server/services/schedule-service");
  const created = await bookFixedSlot({
    module: "FITNESS",
    member,
    providerId: trainer.userId,
    resourceId: trainer.id,
    resourceType: "TRAINER_SESSION",
    startsAt: start.toISOString(),
    amountMinor: input.membershipId ? 0 : trainer.sessionFeeMinor,
    mode: input.mode,
    durationMinutes: data.availability.sessionMinutes || 60,
    idempotencyKey: input.idempotencyKey,
    slotOptions: { bufferMinutes: data.availability.bufferMinutes },
  });
  if (input.membershipId) {
    await prisma.booking.update({ where: { id: created.id }, data: { notes: `membership:${input.membershipId}`, amountMinor: 0, status: "PENDING" } });
  }
  await notify({ userId: trainer.userId, type: "BOOKING_CREATED", title: "New session request", body: "A member requested a personal session.", href: "/fitness/trainer/bookings" });
  return created;
}

async function purchaseMembership(member: { id: string; role: string; status: string }, packageId: string, idempotencyKey?: string) {
  const created = await prisma.$transaction(async (tx) => {
    const pack = await tx.fitnessPackage.findUnique({ where: { id: packageId }, include: { trainer: true } });
    if (!pack || !pack.active || pack.archivedAt) throw new AppError("This package is not open for purchase.", 404, "NOT_FOUND");
    const approved = await tx.verificationRequest.findFirst({ where: { userId: pack.trainer.userId, module: "FITNESS", status: "APPROVED" } });
    if (!approved) throw new AppError("This coach cannot sell packages yet.", 403, "NOT_APPROVED");
    if (pack.maxEnrolment) {
      const activeCount = await tx.packagePurchase.count({ where: { packageId: pack.id, status: { in: ["ACTIVE", "CONFIRMED", "PENDING_PAYMENT"] } } });
      if (activeCount >= pack.maxEnrolment) throw new AppError("This package has reached its enrolment limit.", 409, "SOLD_OUT");
    }
    if (idempotencyKey) {
      const existingOrder = await tx.paymentOrder.findUnique({ where: { idempotencyKey } });
      if (existingOrder) return { purchaseId: existingOrder.packagePurchaseId, bookingId: existingOrder.bookingId, payment: existingOrder, reused: true };
    }
    const recent = await tx.packagePurchase.findFirst({
      where: { packageId: pack.id, memberId: member.id, status: "PENDING_PAYMENT", createdAt: { gt: new Date(Date.now() - 15 * 60 * 1000) } },
      include: { paymentOrder: true },
    });
    if (recent?.paymentOrder) return { purchaseId: recent.id, bookingId: recent.paymentOrder.bookingId, payment: recent.paymentOrder, reused: true };
    const purchase = await tx.packagePurchase.create({
      data: {
        packageId: pack.id,
        memberId: member.id,
        trainerUserId: pack.trainer.userId,
        sessionsTotal: pack.sessions,
        status: "PENDING_PAYMENT",
        startsAt: null,
        expiresAt: null,
        snapshot: {
          name: pack.name,
          category: pack.category,
          sessions: pack.sessions,
          priceMinor: pack.priceMinor,
          validityDays: pack.validityDays,
          deliveryMode: pack.deliveryMode,
          cancellationPolicy: pack.cancellationPolicy,
          refundPolicy: pack.refundPolicy,
        },
      },
    });
    // Create corresponding Booking row so Trainer sees this package purchase in Booking Requests queue
    const now = new Date();
    const booking = await tx.booking.create({
      data: {
        module: "FITNESS",
        memberId: member.id,
        providerId: pack.trainer.userId,
        resourceType: "FITNESS_PACKAGE",
        resourceId: pack.id,
        startsAt: now,
        endsAt: new Date(now.getTime() + pack.validityDays * 86400000),
        status: pack.priceMinor > 0 ? "PENDING_PAYMENT" : "PENDING",
        amountMinor: pack.priceMinor,
        mode: pack.deliveryMode,
        idempotencyKey,
        notes: `packagePurchase:${purchase.id}`,
      },
    });
    const payment = await createPaymentOrder(tx, {
      userId: member.id,
      module: "FITNESS",
      referenceType: "FITNESS_PACKAGE",
      amountMinor: pack.priceMinor,
      packagePurchaseId: purchase.id,
      bookingId: booking.id,
      idempotencyKey,
    });
    return { purchaseId: purchase.id, bookingId: booking.id, payment, reused: false };
  });
  if (!created.reused && created.payment) created.payment = await attachProviderOrder(created.payment);
  return created;
}

async function bookClassSeat(member: { id: string; role: string; status: string }, classId: string, membershipId?: string, idempotencyKey?: string) {
  const created = await prisma.$transaction(async (tx) => {
    const fitnessClass = await tx.fitnessClass.findUnique({ where: { id: classId }, include: { trainer: true } });
    if (!fitnessClass || !fitnessClass.active || fitnessClass.status !== "SCHEDULED") throw new AppError("Class not found.", 404, "NOT_FOUND");
    const updated = await tx.fitnessClass.updateMany({ where: { id: classId, bookedCount: { lt: fitnessClass.capacity } }, data: { bookedCount: { increment: 1 } } });
    if (updated.count !== 1) throw new AppError("This class is full.", 409, "SOLD_OUT");
    const amount = membershipId ? 0 : fitnessClass.feeMinor;
    const booking = await tx.booking.create({
      data: {
        module: "FITNESS",
        memberId: member.id,
        providerId: fitnessClass.trainer.userId,
        resourceType: "FITNESS_CLASS",
        resourceId: fitnessClass.id,
        startsAt: fitnessClass.startsAt,
        endsAt: fitnessClass.endsAt,
        status: amount > 0 ? "PENDING_PAYMENT" : "CONFIRMED",
        amountMinor: amount,
        mode: fitnessClass.mode,
        idempotencyKey,
        notes: membershipId ? `membership:${membershipId}` : fitnessClass.instructions || null,
        meetingLink: amount === 0 ? fitnessClass.meetingNote : null,
      },
    });
    const payment = amount > 0
      ? await createPaymentOrder(tx, { userId: member.id, module: "FITNESS", referenceType: "FITNESS_CLASS", amountMinor: amount, bookingId: booking.id, idempotencyKey: idempotencyKey ? `pay:${idempotencyKey}` : undefined })
      : null;
    return { booking, payment };
  });
  if (created.payment) created.payment = await attachProviderOrder(created.payment);
  return created;
}

async function bookPublishedSession(member: { id: string }, trainer: { id: string; userId: string }, sessionId: string, membershipId?: string, idempotencyKey?: string, requirements?: string) {
  const created = await prisma.$transaction(async (tx) => {
    const session = await tx.coachingSession.findFirst({ where: { id: sessionId, trainerId: trainer.id, status: "SCHEDULED", bookable: true } });
    if (!session || session.endsAt.getTime() < Date.now()) throw new AppError("This session is not open.", 404, "NOT_FOUND");
    if (Date.now() < session.startsAt.getTime() - 30 * 60 * 1000) {
      throw new AppError("Booking opens 30 minutes before the session starts.", 409, "BOOKING_NOT_OPEN");
    }
    const updated = await tx.coachingSession.updateMany({ where: { id: session.id, bookedCount: { lt: session.capacity } }, data: { bookedCount: { increment: 1 } } });
    if (updated.count !== 1) throw new AppError("This session is full.", 409, "SOLD_OUT");
    const amount = membershipId ? 0 : session.priceMinor;
    const booking = await tx.booking.create({
      data: {
        module: "FITNESS",
        memberId: member.id,
        providerId: trainer.userId,
        resourceType: "COACHING_SESSION",
        resourceId: session.id,
        startsAt: session.startsAt,
        endsAt: session.endsAt,
        status: "PENDING",
        amountMinor: amount,
        mode: session.deliveryMode,
        idempotencyKey,
        notes: [membershipId ? `membership:${membershipId}` : "", requirements || ""].filter(Boolean).join("\n") || null,
      },
    });
    const payment = amount > 0
      ? await createPaymentOrder(tx, { userId: member.id, module: "FITNESS", referenceType: "COACHING_SESSION", amountMinor: amount, bookingId: booking.id, idempotencyKey: idempotencyKey ? `pay:${idempotencyKey}` : undefined })
      : null;
    return { booking, payment };
  });
  if (created.payment) created.payment = await attachProviderOrder(created.payment);
  await notify({ userId: trainer.userId, type: "BOOKING_CREATED", title: "New session booking", body: "A member booked an upcoming session.", href: "/fitness/trainer/bookings" });
  return created;
}

export async function ensureFitnessBookingPaymentOrder(memberId: string, bookingId: string) {
  const booking = await prisma.booking.findFirst({
    where: { id: bookingId, memberId, module: "FITNESS" },
    include: { paymentOrder: { select: { id: true, status: true } } },
  });
  if (!booking) throw new AppError("Booking not found.", 404, "NOT_FOUND");
  if (booking.paymentOrder?.id) {
    return { orderId: booking.paymentOrder.id };
  }
  let amountMinor = booking.amountMinor;
  if (amountMinor <= 0 && booking.resourceType === "COACHING_SESSION") {
    const ses = await prisma.coachingSession.findUnique({
      where: { id: booking.resourceId },
      select: { priceMinor: true },
    });
    if (ses && ses.priceMinor > 0) {
      amountMinor = ses.priceMinor;
      await prisma.booking.update({ where: { id: booking.id }, data: { amountMinor } });
    }
  }
  if (amountMinor <= 0) {
    throw new AppError("This booking has no payable amount.", 400, "INVALID_AMOUNT");
  }
  const order = await prisma.$transaction((tx) =>
    createPaymentOrder(tx, {
      userId: memberId,
      module: "FITNESS",
      referenceType: booking.resourceType || "COACHING_SESSION",
      amountMinor,
      bookingId: booking.id,
    }),
  );
  const attached = await attachProviderOrder(order);
  return { orderId: attached.id };
}

export async function saveMemberMetric(
  memberId: string,
  input: {
    trainerUserId?: string;
    weightKg?: number;
    heightCm?: number;
    bodyFatPercent?: number;
    chestCm?: number;
    waistCm?: number;
    hipCm?: number;
    muscleMassKg?: number;
    notes?: string;
  },
) {
  let trainerUserId = input.trainerUserId?.trim() || "";
  if (!trainerUserId) {
    const latestPurchase = await prisma.packagePurchase.findFirst({
      where: { memberId },
      orderBy: { createdAt: "desc" },
      select: { trainerUserId: true },
    });
    if (latestPurchase?.trainerUserId) {
      trainerUserId = latestPurchase.trainerUserId;
    } else {
      const latestBooking = await prisma.booking.findFirst({
        where: { memberId, module: "FITNESS" },
        orderBy: { createdAt: "desc" },
        select: { providerId: true },
      });
      if (latestBooking) trainerUserId = latestBooking.providerId;
    }
  }
  if (!trainerUserId) {
    throw new AppError("Please select or enroll with a fitness trainer first.", 400, "TRAINER_REQUIRED");
  }

  const noteParts: string[] = [];
  if (typeof input.heightCm === "number" && input.heightCm > 0) {
    noteParts.push(`Height: ${input.heightCm} cm`);
  }
  if (input.notes?.trim()) {
    noteParts.push(input.notes.trim());
  }

  const metric = await prisma.fitnessMetric.create({
    data: {
      trainerUserId,
      memberId,
      assessedAt: new Date(),
      weightGrams: typeof input.weightKg === "number" && input.weightKg > 0 ? Math.round(input.weightKg * 1000) : null,
      bodyFatBps: typeof input.bodyFatPercent === "number" && input.bodyFatPercent > 0 ? Math.round(input.bodyFatPercent * 100) : null,
      chestMm: typeof input.chestCm === "number" && input.chestCm > 0 ? Math.round(input.chestCm * 10) : null,
      waistMm: typeof input.waistCm === "number" && input.waistCm > 0 ? Math.round(input.waistCm * 10) : null,
      hipMm: typeof input.hipCm === "number" && input.hipCm > 0 ? Math.round(input.hipCm * 10) : null,
      muscleMassGrams: typeof input.muscleMassKg === "number" && input.muscleMassKg > 0 ? Math.round(input.muscleMassKg * 1000) : null,
      notes: noteParts.join(" · "),
    },
  });
  await invalidateMarketplace("fitness", trainerUserId);
  return metric;
}

export async function memberFitnessHome(memberId: string) {
  const [bookings, packages, attendance, reviews, metrics, legacyProgress] = await Promise.all([
    prisma.booking.findMany({
      where: { memberId, module: "FITNESS" },
      include: {
        provider: {
          select: {
            id: true,
            name: true,
            trainerProfile: { select: { city: true, professionalData: true } },
          },
        },
        paymentOrder: {
          select: {
            id: true,
            status: true,
            amountMinor: true,
            provider: true,
            providerPaymentId: true,
            paidAt: true,
          },
        },
        review: { select: { id: true } },
      },
      orderBy: { startsAt: "desc" },
    }),
    prisma.packagePurchase.findMany({
      where: { memberId },
      include: {
        package: {
          include: {
            trainer: {
              include: {
                user: { select: { id: true, name: true } },
              },
            },
          },
        },
        paymentOrder: {
          select: {
            id: true,
            status: true,
            amountMinor: true,
            provider: true,
            providerPaymentId: true,
            paidAt: true,
            bookingId: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.fitnessAttendanceMark.findMany({
      where: { memberId },
      orderBy: { createdAt: "desc" },
      take: 100,
    }),
    prisma.review.findMany({
      where: { authorId: memberId, module: "FITNESS" },
      include: {
        subject: { select: { id: true, name: true } },
        booking: { select: { id: true, resourceType: true, startsAt: true } },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.fitnessMetric.findMany({
      where: { memberId },
      orderBy: { assessedAt: "asc" },
    }),
    prisma.fitnessProgress.findMany({
      where: { memberId },
      orderBy: { recordedAt: "desc" },
    }),
  ]);

  const classIds = [...new Set(bookings.filter((b) => b.resourceType === "FITNESS_CLASS").map((b) => b.resourceId).concat(attendance.filter((a) => a.resourceType === "CLASS").map((a) => a.resourceId)))];
  const sessionIds = [...new Set(bookings.filter((b) => b.resourceType === "COACHING_SESSION").map((b) => b.resourceId).concat(attendance.filter((a) => a.resourceType === "SESSION").map((a) => a.resourceId)))];
  const packageIds = [...new Set(bookings.filter((b) => b.resourceType === "FITNESS_PACKAGE").map((b) => b.resourceId).concat(attendance.filter((a) => a.resourceType === "PACKAGE").map((a) => a.resourceId)))];
  const extraTrainerIds = [
    ...new Set([
      ...attendance.map((a) => a.trainerUserId),
      ...metrics.map((m) => m.trainerUserId),
      ...legacyProgress.map((p) => p.trainerId),
      ...packages.map((p) => p.package.trainer.user.id),
    ]),
  ];

  const [classes, sessions, extraPackages, trainerUsers] = await Promise.all([
    classIds.length ? prisma.fitnessClass.findMany({ where: { id: { in: classIds } }, select: { id: true, title: true } }) : Promise.resolve([]),
    sessionIds.length ? prisma.coachingSession.findMany({ where: { id: { in: sessionIds } }, select: { id: true, title: true } }) : Promise.resolve([]),
    packageIds.length ? prisma.fitnessPackage.findMany({ where: { id: { in: packageIds } }, select: { id: true, name: true } }) : Promise.resolve([]),
    extraTrainerIds.length
      ? prisma.user.findMany({
          where: { id: { in: extraTrainerIds } },
          select: { id: true, name: true, trainerProfile: { select: { professionalData: true } } },
        })
      : Promise.resolve([]),
  ]);

  const classMap = new Map(classes.map((c) => [c.id, c.title]));
  const sessionMap = new Map(sessions.map((s) => [s.id, s.title]));
  const packageMap = new Map(extraPackages.map((p) => [p.id, p.name]));
  const resolveTrainerPhotoUrl = (rawProfessionalData: unknown): string | null => {
    const merged = mergeTrainerProfile(rawProfessionalData);
    const pub = merged.publicSnapshot || merged;
    const cover = pub.gallery.images.find((img) => img.authorized && img.cover)?.fileId
      || pub.gallery.images.find((img) => img.authorized)?.fileId;
    const fileId = pub.identity.photoFileId || cover || "";
    return fileId ? `/api/media/${fileId}` : null;
  };
  const trainerMap = new Map(
    trainerUsers.map((t) => [
      t.id,
      { name: t.name, photoUrl: resolveTrainerPhotoUrl(t.trainerProfile?.professionalData) },
    ]),
  );

  const enrichedPackages = packages.map((p) => {
    const trainerInfo = trainerMap.get(p.package.trainer.user.id);
    const linkedBooking = bookings.find(
      (b) =>
        b.id === p.paymentOrder?.bookingId ||
        (b.notes && b.notes.includes(`packagePurchase:${p.id}`)),
    );
    const invoice = extractInvoiceFromSnapshot(p.snapshot);
    return {
      ...p,
      trainerPhotoUrl: trainerInfo?.photoUrl ?? null,
      linkedBookingId: linkedBooking?.id ?? null,
      linkedBookingStatus: linkedBooking?.status ?? null,
      invoice,
    };
  });

  const enrichedBookings = bookings.map((b) => {
    let title = b.resourceType.replaceAll("_", " ");
    if (b.resourceType === "FITNESS_CLASS") title = classMap.get(b.resourceId) || "Group Fitness Class";
    else if (b.resourceType === "COACHING_SESSION") title = sessionMap.get(b.resourceId) || "1-on-1 Coaching Session";
    else if (b.resourceType === "FITNESS_PACKAGE") title = packageMap.get(b.resourceId) || "Membership Package Enrolment";
    else if (b.resourceType === "TRAINER_SESSION") title = "Personal Coaching Session";
    return {
      ...b,
      title,
      providerPhotoUrl: resolveTrainerPhotoUrl(b.provider.trainerProfile?.professionalData),
    };
  });

  const enrichedAttendance = attendance.map((a) => {
    let resourceTitle = a.resourceType;
    if (a.resourceType === "PACKAGE") resourceTitle = packageMap.get(a.resourceId) || "Package Check-In";
    else if (a.resourceType === "CLASS") resourceTitle = classMap.get(a.resourceId) || "Group Class";
    else if (a.resourceType === "SESSION") resourceTitle = sessionMap.get(a.resourceId) || "Training Session";
    const trainerInfo = trainerMap.get(a.trainerUserId);
    return {
      ...a,
      resourceTitle,
      trainerName: trainerInfo?.name || "Coach",
    };
  });

  const enrichedMetrics = metrics.map((m) => ({
    ...m,
    trainerName: trainerMap.get(m.trainerUserId)?.name || "Coach",
  }));

  return {
    bookings: enrichedBookings,
    packages: enrichedPackages,
    attendance: enrichedAttendance,
    reviews,
    metrics: enrichedMetrics,
    legacyProgress: legacyProgress.map((lp) => ({
      ...lp,
      trainerName: trainerMap.get(lp.trainerId)?.name || "Coach",
    })),
  };
}

export async function rosterFor(userId: string, resourceType: string, resourceId: string, date: string) {
  const { profile } = await trainerOrThrow(userId);
  const occurrenceKey = `${resourceType}:${resourceId}:${date}`;
  let memberIds: string[] = [];
  if (resourceType === "PACKAGE") {
    const purchases = await prisma.packagePurchase.findMany({
      where: { packageId: resourceId, trainerUserId: userId, status: { in: ["ACTIVE", "CONFIRMED"] } },
    });
    memberIds = purchases.map((purchase) => purchase.memberId);
  } else {
    const bookings = await prisma.booking.findMany({
      where: { providerId: userId, resourceId, status: { in: ["CONFIRMED", "IN_PROGRESS", "COMPLETED"] } },
    });
    memberIds = bookings.map((booking) => booking.memberId);
  }
  const uniqueIds = [...new Set(memberIds)];
  const [members, marks, purchases] = await Promise.all([
    prisma.user.findMany({ where: { id: { in: uniqueIds } }, select: { id: true, name: true, memberProfile: { select: { avatarKey: true } } } }),
    prisma.fitnessAttendanceMark.findMany({ where: { trainerUserId: userId, occurrenceKey } }),
    prisma.packagePurchase.findMany({ where: { memberId: { in: uniqueIds }, trainerUserId: userId, status: { in: ["ACTIVE", "CONFIRMED"] } }, include: { package: true } }),
  ]);
  return {
    occurrenceKey,
    trainerProfileId: profile.id,
    trainees: members.map((member) => ({
      ...member,
      mark: marks.find((mark) => mark.memberId === member.id) || null,
      memberships: purchases.filter((purchase) => purchase.memberId === member.id).map((purchase) => ({
        id: purchase.id,
        name: purchase.package.name,
        remaining: purchase.sessionsTotal - purchase.sessionsUsed,
        total: purchase.sessionsTotal,
        used: purchase.sessionsUsed,
        expiresAt: purchase.expiresAt,
        status: purchase.status,
      })),
    })),
  };
}



export async function saveRoster(userId: string, input: { occurrenceKey: string; resourceType: string; resourceId: string; rows: { memberId: string; status: string; purchaseId?: string; remarks?: string }[] }) {
  await trainerOrThrow(userId);
  const allowed = new Set(["PRESENT", "ABSENT", "LATE", "EXCUSED"]);
  await prisma.$transaction(async (tx) => {
    for (const row of input.rows) {
      if (!allowed.has(row.status)) throw new AppError("Unknown attendance status.", 400, "VALIDATION_ERROR");
      const eligible = await tx.booking.findFirst({ where: { providerId: userId, memberId: row.memberId, resourceId: input.resourceId, module: "FITNESS" } })
        || await tx.packagePurchase.findFirst({ where: { memberId: row.memberId, trainerUserId: userId, packageId: input.resourceType === "PACKAGE" ? input.resourceId : undefined, status: { in: ["ACTIVE", "CONFIRMED", "EXHAUSTED"] } } });
      if (!eligible) throw new AppError("Attendance can only be recorded for enrolled trainees.", 403, "FORBIDDEN");
      const existing = await tx.fitnessAttendanceMark.findUnique({ where: { memberId_occurrenceKey: { memberId: row.memberId, occurrenceKey: input.occurrenceKey } } });
      const shouldCredit = CREDIT_STATUSES.has(row.status);
      if (!existing) {
        let purchaseId = row.purchaseId;
        if (shouldCredit && !purchaseId) {
          const purchase = await tx.packagePurchase.findFirst({ where: { memberId: row.memberId, trainerUserId: userId, status: { in: ["ACTIVE", "CONFIRMED"] } }, orderBy: { expiresAt: "asc" } });
          if (!purchase || !membershipOpen(purchase)) throw new AppError("Present or late attendance needs an eligible session credit.", 409, "NO_CREDITS");
          purchaseId = purchase.id;
        }
        if (shouldCredit && purchaseId) await applyCredit(tx, purchaseId, true);
        await tx.fitnessAttendanceMark.create({
          data: {
            trainerUserId: userId,
            memberId: row.memberId,
            occurrenceKey: input.occurrenceKey,
            resourceType: input.resourceType,
            resourceId: input.resourceId,
            packagePurchaseId: purchaseId,
            status: row.status,
            method: "MANUAL",
            checkInAt: shouldCredit ? new Date() : null,
            remarks: row.remarks,
            creditApplied: shouldCredit,
            recordedBy: userId,
          },
        });
      } else if (existing.status !== row.status) {
        const wasCredit = existing.creditApplied;
        const nowCredit = shouldCredit;
        let delta = 0;
        if (!wasCredit && nowCredit) {
          const purchaseId = existing.packagePurchaseId || row.purchaseId;
          if (!purchaseId) throw new AppError("A membership is required before marking this trainee present.", 409, "NO_CREDITS");
          delta = await applyCredit(tx, purchaseId, true);
        }
        if (wasCredit && !nowCredit && existing.packagePurchaseId) {
          await tx.packagePurchase.updateMany({ where: { id: existing.packagePurchaseId, sessionsUsed: { gt: 0 } }, data: { sessionsUsed: { decrement: 1 }, status: "ACTIVE" } });
          delta = -1;
        }
        await tx.fitnessAttendanceMark.update({
          where: { id: existing.id },
          data: { status: row.status, remarks: row.remarks, creditApplied: nowCredit, checkInAt: nowCredit ? existing.checkInAt || new Date() : existing.checkInAt },
        });
        await tx.fitnessAttendanceAudit.create({
          data: { markId: existing.id, actorId: userId, fromStatus: existing.status, toStatus: row.status, creditDelta: delta, reason: row.remarks || "Attendance correction" },
        });
      }
    }
  });
  await invalidateMarketplace("fitness", userId);
  for (const row of input.rows) {
    await publishUserEvent(row.memberId, { kind: "attendance", module: "FITNESS", id: input.occurrenceKey, status: row.status });
    await publishUserEvent(row.memberId, { kind: "membership", module: "FITNESS", id: row.purchaseId, status: row.status });
  }
  return { saved: true };
}

export async function openQrWindow(userId: string, resourceType: string, resourceId: string, date: string) {
  const { profile } = await trainerOrThrow(userId);
  if (resourceType === "SESSION") {
    const session = await prisma.coachingSession.findFirst({ where: { id: resourceId, trainerId: profile.id, status: { in: ["SCHEDULED", "IN_PROGRESS"] } } });
    if (!session) throw new AppError("Choose an active session.", 404, "NOT_FOUND");
  }
  const occurrenceKey = `${resourceType}:${resourceId}:${date}`;
  await prisma.fitnessQrWindow.updateMany({ where: { trainerUserId: userId, occurrenceKey, revokedAt: null }, data: { revokedAt: new Date() } });
  const token = randomBytes(24).toString("base64url");
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000);
  await prisma.fitnessQrWindow.create({
    data: { trainerUserId: userId, resourceType, resourceId, occurrenceKey, tokenHash: hashToken(token), expiresAt },
  });
  const qrDataUrl = await QRCode.toDataURL(`fdf-fit:${token}`, { margin: 1, width: 320 });
  return { token, qrDataUrl, expiresAt, occurrenceKey };
}

export async function closeQrWindow(userId: string, occurrenceKey: string) {
  await trainerOrThrow(userId);
  await prisma.fitnessQrWindow.updateMany({ where: { trainerUserId: userId, occurrenceKey, revokedAt: null }, data: { revokedAt: new Date() } });
  return { closed: true };
}

export async function memberQrCheckIn(memberId: string, rawToken: string) {
  const cleanInput = rawToken.trim();
  const token = cleanInput.replace(/^fdf-fit:/, "");

  // 1. Check if token matches a live dynamic QR window
  const window = await prisma.fitnessQrWindow.findUnique({ where: { tokenHash: hashToken(token) } });

  let targetTrainerUserId = "";
  let targetOccurrenceKey = "";
  let targetResourceType = "";
  let targetResourceId = "";

  if (window) {
    if (window.revokedAt) {
      throw new AppError("This attendance check-in window has been closed by the trainer.", 409, "WINDOW_CLOSED");
    }
    if (window.expiresAt.getTime() < Date.now()) {
      throw new AppError("This dynamic check-in QR has expired. Ask your coach to generate a new check-in code.", 409, "WINDOW_EXPIRED");
    }
    targetTrainerUserId = window.trainerUserId;
    targetOccurrenceKey = window.occurrenceKey;
    targetResourceType = window.resourceType;
    targetResourceId = window.resourceId;
  } else {
    // 2. Check if cleanInput matches a package reference code (e.g. PKG-FIT-XXXXXX)
    const normalizedRef = cleanInput.toUpperCase();
    const matchedPackage = await prisma.fitnessPackage.findFirst({
      where: { reference: normalizedRef },
      include: { trainer: true },
    });
    if (!matchedPackage) {
      throw new AppError("This QR code or package code is invalid or expired.", 400, "INVALID_QR");
    }
    targetTrainerUserId = matchedPackage.trainer.userId;
    const today = istDateKey(new Date());
    targetOccurrenceKey = `PACKAGE:${matchedPackage.id}:${today}`;
    targetResourceType = "PACKAGE";
    targetResourceId = matchedPackage.id;
  }

  const member = await prisma.user.findUnique({ where: { id: memberId } });
  if (!member || member.role !== "MEMBER" || member.status !== "ACTIVE") {
    throw new AppError("An active member account is required.", 403, "FORBIDDEN");
  }

  const result = await prisma.$transaction(async (tx) => {
    const existing = await tx.fitnessAttendanceMark.findUnique({
      where: { memberId_occurrenceKey: { memberId, occurrenceKey: targetOccurrenceKey } },
    });
    if (existing) {
      throw new AppError("You have already checked in for this session today.", 409, "DUPLICATE_CHECKIN");
    }

    // Load all member purchases for this package/trainer to give precise eligibility diagnostics
    const candidatePurchases = await tx.packagePurchase.findMany({
      where: {
        memberId,
        trainerUserId: targetTrainerUserId,
        ...(targetResourceType === "PACKAGE" ? { packageId: targetResourceId } : {}),
      },
      orderBy: [{ createdAt: "desc" }],
    });

    const purchase = candidatePurchases.find((item) => membershipOpen(item));
    if (!purchase) {
      const latest = candidatePurchases[0];
      if (!latest) {
        throw new AppError("No active membership credit is available for this package or coach.", 409, "NO_CREDITS");
      }
      if (latest.status === "PAID_PENDING_ACCEPTANCE") {
        throw new AppError(
          "Your payment is confirmed. Check-in will become available after your Trainer accepts the membership.",
          409,
          "MEMBERSHIP_PENDING_ACCEPTANCE",
        );
      }
      if (latest.status === "PENDING_PAYMENT") {
        throw new AppError(
          "Payment for this membership is still pending. Complete checkout before checking in.",
          409,
          "PAYMENT_PENDING",
        );
      }
      if (latest.status === "REJECTED" || latest.status === "CANCELLED") {
        throw new AppError(
          "This membership was declined or cancelled and cannot be used for check-in.",
          409,
          "MEMBERSHIP_INACTIVE",
        );
      }
      if (latest.expiresAt && latest.expiresAt.getTime() < Date.now()) {
        throw new AppError(
          `Your membership expired on ${latest.expiresAt.toLocaleDateString("en-IN")}. Renew or purchase a new package to check in.`,
          409,
          "MEMBERSHIP_EXPIRED",
        );
      }
      if (latest.status === "EXHAUSTED" || (latest.sessionsTotal > 0 && latest.sessionsUsed >= latest.sessionsTotal)) {
        throw new AppError(
          "All session credits for this membership have been used (0 credits remaining).",
          409,
          "CREDITS_EXHAUSTED",
        );
      }
      throw new AppError("No active membership credit is available for this package or coach.", 409, "NO_CREDITS");
    }

    if (targetResourceType === "CLASS" || targetResourceType === "SESSION") {
      const booking = await tx.booking.findFirst({
        where: { memberId, providerId: targetTrainerUserId, resourceId: targetResourceId, status: { in: ["CONFIRMED", "IN_PROGRESS"] } },
      });
      if (!booking) throw new AppError("You are not enrolled in this session.", 403, "NOT_ENROLLED");
    }

    await applyCredit(tx, purchase.id, true);
    const mark = await tx.fitnessAttendanceMark.create({
      data: {
        trainerUserId: targetTrainerUserId,
        memberId,
        occurrenceKey: targetOccurrenceKey,
        resourceType: targetResourceType,
        resourceId: targetResourceId,
        packagePurchaseId: purchase.id,
        status: "PRESENT",
        method: targetResourceType === "PACKAGE" ? "MANUAL" : "QR",
        checkInAt: new Date(),
        creditApplied: true,
        recordedBy: memberId,
      },
    });
    const balance = await tx.packagePurchase.findUnique({ where: { id: purchase.id } });
    const isUnlimited = balance?.sessionsTotal === 0;
    const remaining = isUnlimited ? 999999 : Math.max(0, (balance?.sessionsTotal || 0) - (balance?.sessionsUsed || 0));
    return { mark, remaining, isUnlimited };
  });

  await notify({ userId: targetTrainerUserId, type: "GENERAL", title: "Member checked in", body: `${member.name} checked in via QR / package code.`, href: "/fitness/trainer/attendance" });
  await notify({
    userId: memberId,
    type: "GENERAL",
    title: "Check-in recorded",
    body: result.isUnlimited ? "Check-in successful! (Unlimited Membership)" : `One session credit was used. Remaining: ${result.remaining}.`,
    href: "/fitness/my-bookings",
  });
  await publishUserEvent(memberId, { kind: "attendance", module: "FITNESS", id: targetOccurrenceKey, status: "PRESENT" });
  await publishUserEvent(memberId, { kind: "membership", module: "FITNESS", id: result.mark.packagePurchaseId || undefined, status: "PRESENT" });
  await publishUserEvent(targetTrainerUserId, { kind: "attendance", module: "FITNESS", id: targetOccurrenceKey, status: "PRESENT" });
  return { checkedIn: true, remaining: result.remaining, isUnlimited: result.isUnlimited };
}

export async function saveClientMetric(userId: string, input: {
  memberId: string;
  assessedAt: string;
  weightKg?: number;
  bodyFatPercent?: number;
  chestCm?: number;
  waistCm?: number;
  hipCm?: number;
  muscleMassKg?: number;
  notes?: string;
}) {
  await trainerOrThrow(userId);
  const relationship = await prisma.booking.findFirst({ where: { providerId: userId, memberId: input.memberId, module: "FITNESS", status: { in: ["CONFIRMED", "COMPLETED", "IN_PROGRESS"] } } })
    || await prisma.packagePurchase.findFirst({ where: { trainerUserId: userId, memberId: input.memberId, status: { in: ["ACTIVE", "CONFIRMED", "EXHAUSTED"] } } });
  if (!relationship) throw new AppError("Metrics can be recorded only for your enrolled clients.", 403, "FORBIDDEN");
  const assessedAt = new Date(input.assessedAt);
  if (Number.isNaN(assessedAt.getTime()) || assessedAt.getTime() > Date.now() + 86400000) throw new AppError("Choose a valid assessment date.", 400, "VALIDATION_ERROR");
  function scaled(value: number | undefined, min: number, max: number, factor: number, label: string) {
    if (value === undefined || value === null || Number.isNaN(value)) return null;
    if (value < min || value > max) throw new AppError(`${label} is outside the allowed range.`, 400, "VALIDATION_ERROR");
    return Math.round(value * factor);
  }
  const metric = await prisma.fitnessMetric.create({
    data: {
      trainerUserId: userId,
      memberId: input.memberId,
      assessedAt,
      weightGrams: scaled(input.weightKg, 20, 400, 1000, "Weight"),
      bodyFatBps: scaled(input.bodyFatPercent, 2, 70, 100, "Body fat"),
      chestMm: scaled(input.chestCm, 20, 200, 10, "Chest"),
      waistMm: scaled(input.waistCm, 20, 200, 10, "Waist"),
      hipMm: scaled(input.hipCm, 20, 200, 10, "Hip"),
      muscleMassGrams: scaled(input.muscleMassKg, 5, 150, 1000, "Muscle mass"),
      notes: input.notes?.trim().slice(0, 1000) || "",
    },
  });
  const trainerUser = await prisma.user.findUnique({ where: { id: userId }, select: { name: true } });
  await notify({
    userId: input.memberId,
    type: "GENERAL",
    title: "Your Fitness Progress Has Been Updated",
    body: `Coach ${trainerUser?.name || "Your trainer"} recorded a new fitness progress update. View your fitness journey to see the latest details.`,
    href: "/fitness/my-bookings#my-progress",
  }).catch((err) => console.error("Progress notification failed:", err));
  return metric;
}

export async function listClientMetrics(userId: string, memberId?: string) {
  await trainerOrThrow(userId);
  return prisma.fitnessMetric.findMany({
    where: { trainerUserId: userId, ...(memberId ? { memberId } : {}) },
    include: { member: { select: { id: true, name: true } } },
    orderBy: { assessedAt: "desc" },
  });
}

export async function trainerFinance(userId: string) {
  const { user, data } = await trainerOrThrow(userId);
  const orders = await prisma.paymentOrder.findMany({
    where: { module: "FITNESS", OR: [{ booking: { providerId: userId } }, { packagePurchase: { trainerUserId: userId } }] },
    include: {
      user: { select: { name: true, email: true } },
      commission: true,
      refunds: true,
      booking: true,
      packagePurchase: { include: { package: true } },
    },
    orderBy: { createdAt: "desc" },
  });
  const { resolveCommissionForOrder } = await import("@/server/services/commission-service");
  const resolvedFitnessCommission = await resolveCommissionForOrder(prisma, {
    module: "FITNESS",
    referenceType: "ALL",
    amountMinor: 0,
  });
  let gross = 0;
  let fees = 0;
  let refunds = 0;
  for (const order of orders) {
    if (order.status === "PAID" || order.status === "PARTIALLY_REFUNDED" || order.status === "REFUNDED") gross += order.amountMinor;
    fees += order.commission?.amountMinor || order.appliedCommissionMinor || 0;
    refunds += order.refunds.filter((refund) => refund.status === "REFUNDED").reduce((sum, refund) => sum + refund.amountMinor, 0);
  }
  return {
    grossMinor: gross,
    feeMinor: fees,
    refundMinor: refunds,
    netMinor: gross - fees - refunds,
    settlement: "No payout has been settled. Amounts are calculated receivables.",
    rateSource:
      resolvedFitnessCommission.source === "PLATFORM_SETTING"
        ? "platform default used by the existing payment service"
        : `CommissionRule v${resolvedFitnessCommission.version ?? 1} (${resolvedFitnessCommission.serviceType})`,
    rateBps: resolvedFitnessCommission.rateBps,
    trainerName: user.name,
    trainerPayout: {
      accountHolder: data.payout?.accountHolder || user.name,
      bankName: data.payout?.bankName || "",
      accountLast4: data.payout?.accountLast4 || "",
      ifsc: data.payout?.ifsc || "",
      upiId: data.payout?.upiId || "",
    },
    orders,
    rateKnown: true,
  };
}

export async function trainerReviewInbox(userId: string) {
  await trainerOrThrow(userId);
  const reviews = await prisma.review.findMany({
    where: { subjectUserId: userId, module: "FITNESS" },
    include: { author: { select: { name: true } }, booking: { select: { resourceType: true, startsAt: true } } },
    orderBy: { createdAt: "desc" },
  });
  const average = reviews.length ? Math.round((reviews.reduce((sum, review) => sum + review.rating, 0) / reviews.length) * 10) / 10 : null;
  return { reviews, average, count: reviews.length };
}

export async function replyToFitnessReview(userId: string, reviewId: string, response: string) {
  await trainerOrThrow(userId);
  const text = response.trim();
  if (text.length < 2 || text.length > 1000) throw new AppError("Write a response between 2 and 1000 characters.", 400, "VALIDATION_ERROR");
  const review = await prisma.review.findFirst({ where: { id: reviewId, subjectUserId: userId, module: "FITNESS" } });
  if (!review) throw new AppError("Review not found.", 404, "NOT_FOUND");
  const updated = await prisma.review.update({ where: { id: review.id }, data: { doctorReply: text, doctorRepliedAt: new Date() } });
  await notify({ userId: review.authorId, type: "GENERAL", title: "Your coach replied", body: "A trainer responded to your fitness review.", href: "/fitness/my-bookings" });
  await audit({ actorId: userId, action: "FITNESS_REVIEW_REPLY", resourceType: "Review", resourceId: review.id });
  return updated;
}

export async function submitFitnessReview(memberId: string, bookingId: string, rating: number, comment: string) {
  const booking = await prisma.booking.findFirst({ where: { id: bookingId, memberId, module: "FITNESS", status: "COMPLETED" } });
  if (!booking) throw new AppError("You can review a session after it is completed.", 403, "NOT_ELIGIBLE");
  const { createReview } = await import("@/server/services/review-service");
  const review = await createReview(memberId, bookingId, rating, comment);
  await invalidateMarketplace("fitness", booking.providerId);
  return review;
}

export async function adminFitnessOverview() {
  return withCache(`${CACHE_PREFIX}:dash:fitness-admin`, cacheTtl.dashboard, () => loadAdminFitnessOverview());
}

async function loadAdminFitnessOverview() {
  const [trainers, pending, approved, packages, bookings, sessions, classes, memberships, attendance, paid, refunds] = await Promise.all([
    prisma.user.count({ where: { role: "FITNESS_TRAINER" } }),
    prisma.verificationRequest.count({ where: { module: "FITNESS", status: "PENDING_REVIEW" } }),
    prisma.verificationRequest.count({ where: { module: "FITNESS", status: "APPROVED" } }),
    prisma.fitnessPackage.count({ where: { active: true, archivedAt: null } }),
    prisma.booking.count({ where: { module: "FITNESS", status: { in: ["PENDING", "CONFIRMED", "IN_PROGRESS"] } } }),
    prisma.coachingSession.count({ where: { status: "SCHEDULED", startsAt: { gt: new Date() } } }),
    prisma.fitnessClass.count({ where: { active: true, status: "SCHEDULED", startsAt: { gt: new Date() } } }),
    prisma.packagePurchase.count({ where: { status: { in: ["ACTIVE", "CONFIRMED"] } } }),
    prisma.fitnessAttendanceMark.count(),
    prisma.paymentOrder.aggregate({ where: { module: "FITNESS", status: "PAID" }, _sum: { amountMinor: true }, _count: true }),
    prisma.refund.aggregate({ where: { order: { module: "FITNESS" }, status: "REFUNDED" }, _sum: { amountMinor: true }, _count: true }),
  ]);
  const fee = await prisma.commission.aggregate({ where: { module: "FITNESS" }, _sum: { amountMinor: true } });
  const activity = await prisma.auditLog.findMany({ where: { action: { startsWith: "FITNESS" } }, orderBy: { createdAt: "desc" }, take: 8 });
  return { trainers, pending, approved, packages, bookings, sessions, classes, memberships, attendance, grossMinor: paid._sum.amountMinor || 0, paidCount: paid._count, feeMinor: fee._sum.amountMinor || 0, refundMinor: refunds._sum.amountMinor || 0, refundCount: refunds._count, activity };
}

export function money(minor: number) {
  return formatPaise(minor);
}

export function feeAmount(amountMinor: number, rateBps: number) {
  return commissionPaise(amountMinor, rateBps);
}

export async function publishTrainerSnapshot(userId: string) {
  const profile = await prisma.fitnessTrainerProfile.findUnique({ where: { userId } });
  if (!profile) return;
  const data = mergeTrainerProfile(profile.professionalData);
  const published = mergeTrainerProfile(data);
  published.publicSnapshot = null;
  published.credentialReviewPending = false;
  data.publicSnapshot = published;
  data.credentialReviewPending = false;
  await prisma.fitnessTrainerProfile.update({ where: { userId }, data: { professionalData: data as unknown as Prisma.InputJsonValue } });
  await invalidateMarketplace("fitness", userId);
}
