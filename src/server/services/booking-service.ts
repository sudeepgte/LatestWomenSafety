import type { BookingStatus, ModuleKey, Prisma } from "@prisma/client";
import { ACTIVE_BOOKING_STATUSES, assertTransition, cancellationDecision, type BookingStatus as Status } from "@/lib/booking-state";
import { evaluateConsultationEligibility } from "@/lib/consultation-lifecycle";
import { AppError } from "@/lib/errors";
import { prisma } from "@/server/database/prisma";
import { audit } from "@/server/services/audit-service";
import { enqueue } from "@/server/services/job-service";
import { notify } from "@/server/services/notification-service";
import { invalidateModuleRecord } from "@/server/redis/invalidate";
import { publishDoctorAvailability, publishUserEvent } from "@/server/redis/pubsub";
import { attachProviderOrder, createPaymentOrder } from "@/server/services/payment-service";
import { getDoctorAvailabilitySnapshot } from "@/server/services/doctor-availability-service";

type Tx = Prisma.TransactionClient;

const HOLD_MINUTES_FALLBACK = 15;

async function holdMinutes(tx: Tx) {
  const row = await tx.platformSetting.findUnique({ where: { key: "unpaid_hold_minutes" } });
  const value = Number(row?.value ?? HOLD_MINUTES_FALLBACK);
  return Number.isInteger(value) && value > 0 ? value : HOLD_MINUTES_FALLBACK;
}

async function cancelWindow(tx: Tx) {
  const row = await tx.platformSetting.findUnique({ where: { key: "cancel_window_hours" } });
  const value = Number(row?.value ?? 24);
  return Number.isInteger(value) && value >= 0 ? value : 24;
}

async function lockResource(tx: Tx, providerId: string, resourceId: string) {
  const key = `${providerId}:${resourceId}`;
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${key}), 0)`;
}

async function releaseExpired(tx: Tx, providerId: string, resourceId: string) {
  const minutes = await holdMinutes(tx);
  const cutoff = new Date(Date.now() - minutes * 60 * 1000);
  await tx.booking.updateMany({
    where: { providerId, resourceId, status: "PENDING_PAYMENT", createdAt: { lt: cutoff } },
    data: { status: "CANCELLED", cancelReason: "Payment window expired" },
  });
  await tx.slotHold.deleteMany({
    where: {
      providerId,
      resourceId,
      booking: { status: { notIn: [...ACTIVE_BOOKING_STATUSES] } },
    },
  });
}

export async function createReservedBooking(input: {
  module: ModuleKey;
  memberId: string;
  providerId: string;
  resourceType: string;
  resourceId: string;
  startsAt: Date;
  endsAt: Date;
  amountMinor: number;
  mode?: string;
  notes?: string;
  meetingLink?: string;
  idempotencyKey?: string;
  holdSlot?: boolean;
  bufferMinutes?: number;
}) {
  if (input.memberId === input.providerId) {
    throw new AppError("You cannot book your own service.", 409, "SELF_BOOKING");
  }
  if (input.endsAt.getTime() <= input.startsAt.getTime()) {
    throw new AppError("The selected time is invalid.", 400, "INVALID_SLOT");
  }
  const bufferMs = Math.max(0, input.bufferMinutes ?? 0) * 60 * 1000;
  const checkStart = new Date(input.startsAt.getTime() - bufferMs);
  const checkEnd = new Date(input.endsAt.getTime() + bufferMs);

  const created = await prisma.$transaction(async (tx) => {
    if (input.idempotencyKey) {
      const existing = await tx.booking.findUnique({
        where: { idempotencyKey: input.idempotencyKey },
        include: { paymentOrder: true },
      });
      if (existing) {
        if (existing.memberId !== input.memberId) throw new AppError("This request conflicts with an existing booking.", 409, "IDEMPOTENCY_CONFLICT");
        return existing;
      }
    }
    await lockResource(tx, input.providerId, input.resourceId);
    await releaseExpired(tx, input.providerId, input.resourceId);
    const overlap = await tx.booking.findFirst({
      where: {
        providerId: input.providerId,
        resourceId: input.resourceId,
        status: { in: [...ACTIVE_BOOKING_STATUSES] },
        startsAt: { lt: checkEnd },
        endsAt: { gt: checkStart },
      },
    });
    if (overlap) throw new AppError("That time is no longer available.", 409, "SLOT_TAKEN");
    const status: BookingStatus = input.amountMinor > 0 ? "PENDING_PAYMENT" : "CONFIRMED";
    const booking = await tx.booking.create({
      data: {
        module: input.module,
        memberId: input.memberId,
        providerId: input.providerId,
        resourceType: input.resourceType,
        resourceId: input.resourceId,
        startsAt: input.startsAt,
        endsAt: input.endsAt,
        status,
        amountMinor: input.amountMinor,
        mode: input.mode,
        notes: input.notes,
        meetingLink: input.meetingLink,
        idempotencyKey: input.idempotencyKey,
      },
    });
    if (input.holdSlot !== false) {
      await tx.slotHold.create({
        data: {
          bookingId: booking.id,
          providerId: input.providerId,
          resourceId: input.resourceId,
          startsAt: input.startsAt,
        },
      });
    }
    const payment = input.amountMinor > 0
      ? await createPaymentOrder(tx, {
          userId: input.memberId,
          module: input.module,
          referenceType: input.resourceType,
          amountMinor: input.amountMinor,
          bookingId: booking.id,
          idempotencyKey: input.idempotencyKey ? `pay:${input.idempotencyKey}` : undefined,
        })
      : null;
    return { ...booking, paymentOrder: payment };
  });

  if (created.paymentOrder) {
    created.paymentOrder = await attachProviderOrder(created.paymentOrder);
    await enqueue("EXPIRE_BOOKING", { bookingId: created.id }, new Date(Date.now() + 15 * 60 * 1000), { jobId: `expire-booking-${created.id}` });
  }
  await enqueue(
    "REMINDER",
    { kind: "booking", bookingId: created.id },
    new Date(created.startsAt.getTime() - 60 * 60 * 1000),
    { jobId: `reminder-booking-${created.id}` },
  ).catch((error) => console.error(`Reminder was not queued: ${error instanceof Error ? error.message : "unknown error"}`));
  await invalidateModuleRecord(input.module, input.providerId);
  await publishUserEvent(input.memberId, { kind: "booking", module: input.module, id: created.id, status: created.status });
  await publishUserEvent(input.providerId, { kind: "booking", module: input.module, id: created.id, status: created.status });
  await notify({
    userId: input.providerId,
    type: "BOOKING_CREATED",
    title: "New booking request",
    body: "A member booked a time with you. Open your dashboard to review it.",
    href: dashboardHref(input.module),
  });
  await notify({
    userId: input.memberId,
    type: created.status === "CONFIRMED" ? "BOOKING_CONFIRMED" : "BOOKING_CREATED",
    title: created.status === "CONFIRMED" ? "Booking confirmed" : "Complete your payment",
    body: created.status === "CONFIRMED"
      ? "Your booking is confirmed."
      : "Your time is held. Complete payment to confirm it.",
    href: "/payments",
  });
  if (created.status === "CONFIRMED" || input.module === "GLOW_SPACE") {
    await ensureConversation(created.id, input.module, input.memberId, input.providerId);
  }
  return created;
}

function dashboardHref(module: ModuleKey) {
  const map: Record<ModuleKey, string> = {
    DOCTORS: "/doctors/dashboard",
    LAWYERS: "/lawyer/dashboard",
    FITNESS: "/fitness/trainer/dashboard",
    GLOW_SPACE: "/salons/dashboard",
    MARTIAL_ARTS: "/centres/dashboard",
    EVENTS: "/women-events/organizer/dashboard",
    ENTREPRENEURS: "/entrepreneur/dashboard",
    INVESTORS: "/investor/dashboard",
    CREATOR_HUB: "/dashboard/creator-hub",
  };
  return map[module];
}

export async function ensureConversation(subjectId: string, module: ModuleKey, memberId: string, providerId: string, subjectType = "BOOKING") {
  const canonicalType =
    module === "DOCTORS"
      ? "DOCTOR_MEMBER"
      : module === "LAWYERS"
        ? "LAWYER_MEMBER"
        : module === "GLOW_SPACE"
          ? "GLOW_CUSTOMER"
          : subjectType;
  const canonicalId =
    module === "DOCTORS" || module === "LAWYERS" || module === "GLOW_SPACE"
      ? `${providerId}:${memberId}`
      : subjectId;
  const conversation = await prisma.conversation.upsert({
    where: { module_subjectType_subjectId: { module, subjectType: canonicalType, subjectId: canonicalId } },
    create: {
      module,
      subjectType: canonicalType,
      subjectId: canonicalId,
      participants: { create: [{ userId: memberId }, { userId: providerId }] },
    },
    update: {},
  });
  return conversation;
}

export async function changeBookingStatus(input: {
  bookingId: string;
  actorId: string;
  actorIsProvider: boolean;
  next: Status;
  reason?: string;
}) {
  const booking = await prisma.booking.findUnique({
    where: { id: input.bookingId },
    include: { paymentOrder: true, member: { select: { name: true } }, provider: { select: { name: true } } },
  });
  if (!booking) throw new AppError("Booking not found.", 404, "NOT_FOUND");
  const allowed = input.actorIsProvider ? booking.providerId === input.actorId : booking.memberId === input.actorId;
  if (!allowed) throw new AppError("You do not have access to this booking.", 403, "FORBIDDEN");

  if ((booking.module === "DOCTORS" || booking.module === "GLOW_SPACE") && input.next === "COMPLETED") {
      if (booking.status === "COMPLETED") {
        throw new AppError("This appointment has already been completed.", 409, "INVALID_STATE");
      }
      if (["CANCELLED", "REJECTED", "REFUNDED", "NO_SHOW"].includes(booking.status)) {
        throw new AppError("Cancelled appointments cannot be completed.", 409, "INVALID_STATE");
      }
      const eligibility = evaluateConsultationEligibility(
        {
          status: booking.status,
          startsAt: booking.startsAt,
          endsAt: booking.endsAt,
          amountMinor: booking.amountMinor,
          paymentStatus: booking.paymentOrder?.status ?? null,
        },
        Date.now(),
      );
      if (!eligibility.canComplete) {
        throw new AppError(eligibility.reason, 409, "NOT_ELIGIBLE_YET");
      }
  }

  try {
    assertTransition(booking.status, input.next);
  } catch (error) {
    throw new AppError(error instanceof Error ? error.message : "That status change is not allowed.", 409, "INVALID_STATE");
  }
  let refundEligible = true;
  if (input.next === "CANCELLED" && !input.actorIsProvider && booking.status !== "PENDING_PAYMENT") {
    const window = await prisma.platformSetting.findUnique({ where: { key: "cancel_window_hours" } });
    const decision = cancellationDecision(booking.startsAt, new Date(), Number(window?.value ?? 24));
    if (!decision.allowed) throw new AppError("This booking can no longer be cancelled.", 409, "CANCEL_WINDOW");
    refundEligible = decision.refundEligible;
  }
  const updated = await prisma.$transaction(async (tx) => {
    const row = await tx.booking.update({
      where: { id: booking.id },
      data: { status: input.next, cancelReason: input.reason },
    });
    if (["CANCELLED", "REJECTED", "RESCHEDULED", "REFUNDED", "NO_SHOW"].includes(input.next)) {
      await tx.slotHold.deleteMany({ where: { bookingId: booking.id } });
    }
    return row;
  });
  if (booking.module === "GLOW_SPACE" && input.next === "COMPLETED") {
    const { redeemGlowEntitlement } = await import("@/server/services/glow-dashboard-service");
    await redeemGlowEntitlement(booking.id);
  }

  if ((input.next === "CANCELLED" || input.next === "REJECTED") && booking.paymentOrder?.status === "PAID" && (input.actorIsProvider || refundEligible)) {
    const { createRefund } = await import("@/server/services/payment-service");
    await createRefund({
      actorId: input.actorId,
      orderId: booking.paymentOrder.id,
      amountMinor: booking.paymentOrder.amountMinor,
      reason: input.reason || `Booking ${input.next.toLowerCase()}`,
      idempotencyKey: `refund:booking:${booking.id}:${input.next}`,
    }).catch(() => {});
  }

  const recipientId = booking.memberId === input.actorId ? booking.providerId : booking.memberId;
  const recipientIsProvider = recipientId === booking.providerId;
  const memberHref = booking.module === "LAWYERS" ? "/lawyers/consultations" : booking.module === "DOCTORS" ? "/doctors/myAppointments" : booking.module === "GLOW_SPACE" ? "/user/bookings" : "/dashboard";
  const providerHref = booking.module === "LAWYERS" ? "/lawyer/dashboard/appointments" : booking.module === "DOCTORS" ? "/doctors/dashboard/appointments" : dashboardHref(booking.module);
  const type = input.next === "CANCELLED" ? "BOOKING_CANCELLED" : input.next === "CONFIRMED" ? "BOOKING_CONFIRMED" : "GENERAL";
  const refCode = booking.id.slice(0, 10);
  const titleMap: Partial<Record<Status, string>> = {
    CONFIRMED: "Booking confirmed",
    IN_PROGRESS: "Consultation started",
    CANCELLED: "Appointment cancelled",
    REJECTED: "Booking rejected",
    COMPLETED: booking.module === "GLOW_SPACE" ? "Service completed" : "Consultation Completed",
  };

  const customDoctorBody =
    booking.module === "DOCTORS" && !recipientIsProvider
      ? input.next === "IN_PROGRESS"
        ? "Your doctor has started your scheduled consultation."
        : input.next === "COMPLETED"
          ? "Your consultation has been completed. Share your experience by submitting a review."
          : null
      : null;

  let memberNotified = false;
  try {
    await notify({
      userId: recipientId,
      type,
      title: titleMap[input.next] || "Booking updated",
      body:
        customDoctorBody ||
        `${recipientIsProvider ? booking.member.name : booking.provider.name} · Ref ${refCode} is now ${input.next.replaceAll("_", " ").toLowerCase()}${input.reason ? ` (${input.reason})` : ""}.`,
      href:
        booking.module === "DOCTORS" && !recipientIsProvider && input.next === "IN_PROGRESS" && ["CHAT", "VIDEO", "AUDIO", "ONLINE"].includes(booking.mode || "")
          ? `/messages?with=${booking.providerId}`
          : recipientIsProvider
            ? providerHref
            : memberHref,
    });
    memberNotified = true;
  } catch (err) {
    console.error("Failed to send booking status notification:", err);
  }

  if (input.next === "COMPLETED" && booking.memberId !== input.actorId) {
    try {
      await notify({
        userId: input.actorId,
        type: "GENERAL",
        title: "Consultation Completed",
        body: `Consultation with ${booking.member.name} (Ref ${refCode}) has been marked completed.`,
        href: providerHref,
        email: false,
      });
    } catch (err) {
      console.error("Failed to send provider completion notification:", err);
    }
  }

  await audit({
    actorId: input.actorId,
    action: `BOOKING_${input.next}`,
    resourceType: "Booking",
    resourceId: booking.id,
    reason: input.reason,
  });
  await invalidateModuleRecord(booking.module, booking.providerId);
  await publishUserEvent(booking.memberId, { kind: "booking", module: booking.module, id: booking.id, status: input.next });
  await publishUserEvent(booking.providerId, { kind: "booking", module: booking.module, id: booking.id, status: input.next });
  if (booking.module === "DOCTORS") {
    void getDoctorAvailabilitySnapshot(booking.providerId)
      .then((snap) => publishDoctorAvailability(snap))
      .catch(() => {});
  }
  return { ...updated, memberNotified };
}

export async function rescheduleBooking(input: {
  bookingId: string;
  memberId: string;
  startsAt: Date;
  endsAt: Date;
}) {
  const original = await prisma.booking.findUnique({ where: { id: input.bookingId }, include: { paymentOrder: true } });
  if (!original || original.memberId !== input.memberId) throw new AppError("Booking not found.", 404, "NOT_FOUND");
  if (original.module === "GLOW_SPACE") {
    const { rescheduleGlowBooking } = await import("@/server/services/glow-service");
    return rescheduleGlowBooking(input.memberId, input.bookingId, input.startsAt.toISOString());
  }
  if (original.status !== "CONFIRMED") throw new AppError("Only confirmed bookings can be rescheduled.", 409, "INVALID_STATE");
  if (input.startsAt.getTime() <= Date.now()) {
    throw new AppError("Cannot reschedule an appointment to a past date or time.", 400, "PAST_DATE");
  }
  let doctorBufferMinutes = 0;
  let targetEndsAt = input.endsAt;
  if (original.module === "DOCTORS") {
    const { doctorSlots, extractDoctorSlotConfig } = await import("@/server/services/doctor-service");
    const docProfile = await prisma.doctorProfile.findUnique({
      where: { userId: original.providerId },
      select: { professionalData: true },
    });
    const cfg = extractDoctorSlotConfig((docProfile?.professionalData as Record<string, unknown> | null) || null);
    doctorBufferMinutes = cfg.bufferMinutes;
    const validSlots = await doctorSlots(original.providerId);
    const matched = validSlots.find((s) => s.start.toISOString() === input.startsAt.toISOString());
    if (!matched) {
      throw new AppError("The selected time is not an available slot.", 409, "SLOT_UNAVAILABLE");
    }
    targetEndsAt = matched.end;
  } else if (original.module === "LAWYERS") {
    const { lawyerSlots, extractLawyerSlotConfig } = await import("@/server/services/lawyer-service");
    const lawProfile = await prisma.lawyerProfile.findUnique({
      where: { userId: original.providerId },
      select: { professionalData: true },
    });
    const cfg = extractLawyerSlotConfig((lawProfile?.professionalData as Record<string, unknown> | null) || null);
    doctorBufferMinutes = cfg.bufferMinutes;
    const validSlots = await lawyerSlots(original.providerId);
    const matched = validSlots.find((s) => s.start.toISOString() === input.startsAt.toISOString());
    if (!matched) {
      throw new AppError("The selected time is not an available slot.", 409, "SLOT_UNAVAILABLE");
    }
    targetEndsAt = matched.end;
  }
  const decision = cancellationDecision(original.startsAt, new Date(), 0);
  if (!decision.allowed) throw new AppError("This booking can no longer be rescheduled.", 409, "CANCEL_WINDOW");

  const bufferMs = Math.max(0, doctorBufferMinutes) * 60 * 1000;
  const checkStart = new Date(input.startsAt.getTime() - bufferMs);
  const checkEnd = new Date(targetEndsAt.getTime() + bufferMs);

  const created = await prisma.$transaction(async (tx) => {
    await lockResource(tx, original.providerId, original.resourceId);
    await releaseExpired(tx, original.providerId, original.resourceId);
    const overlap = await tx.booking.findFirst({
      where: {
        id: { not: original.id },
        providerId: original.providerId,
        resourceId: original.resourceId,
        status: { in: [...ACTIVE_BOOKING_STATUSES] },
        startsAt: { lt: checkEnd },
        endsAt: { gt: checkStart },
      },
    });
    if (overlap) throw new AppError("That time is no longer available.", 409, "SLOT_TAKEN");
    await tx.slotHold.deleteMany({ where: { bookingId: original.id } });
    await tx.booking.update({ where: { id: original.id }, data: { status: "RESCHEDULED" } });
    const next = await tx.booking.create({
      data: {
        module: original.module,
        memberId: original.memberId,
        providerId: original.providerId,
        resourceType: original.resourceType,
        resourceId: original.resourceId,
        startsAt: input.startsAt,
        endsAt: targetEndsAt,
        status: "CONFIRMED",
        amountMinor: original.amountMinor,
        currency: original.currency,
        mode: original.mode,
        notes: `Rescheduled from ${original.id}`,
        meetingLink: original.meetingLink,
      },
    });
    await tx.slotHold.create({
      data: {
        bookingId: next.id,
        providerId: next.providerId,
        resourceId: next.resourceId,
        startsAt: next.startsAt,
      },
    });
    if (original.paymentOrder) {
      await tx.paymentOrder.update({ where: { id: original.paymentOrder.id }, data: { bookingId: next.id } });
    }
    if (original.module === "LAWYERS") {
      await tx.legalMatter.updateMany({
        where: { bookingId: original.id },
        data: { bookingId: next.id },
      });
    }
    return next;
  });
  await invalidateModuleRecord(original.module, original.providerId);
  await notify({
    userId: original.providerId,
    type: "BOOKING_RESCHEDULED",
    title: "Booking rescheduled",
    body: "A member moved a confirmed booking to a new time.",
    href: dashboardHref(original.module),
  });
  await audit({ actorId: input.memberId, action: "BOOKING_RESCHEDULED", resourceType: "Booking", resourceId: created.id });
  return created;
}

export async function busyRanges(providerId: string, resourceId: string) {
  await prisma.$transaction(async (tx) => releaseExpired(tx, providerId, resourceId));
  return prisma.booking.findMany({
    where: { providerId, resourceId, status: { in: [...ACTIVE_BOOKING_STATUSES] } },
    select: { startsAt: true, endsAt: true },
  });
}

export async function requireMember(user: { id: string; role: string; status: string }) {
  if (user.role !== "MEMBER" || user.status !== "ACTIVE") {
    throw new AppError("An active member account is required for this booking.", 403, "FORBIDDEN");
  }
}

export async function settingsNumber(key: string, fallback: number) {
  const row = await prisma.platformSetting.findUnique({ where: { key } });
  const value = Number(row?.value ?? fallback);
  return Number.isFinite(value) ? value : fallback;
}

export async function getConsultationLifecycleTimestamps(bookingIds: string[]): Promise<
  Map<
    string,
    {
      consultationStartedAt: string | null;
      consultationCompletedAt: string | null;
      consultationDurationSeconds: number | null;
    }
  >
> {
  const result = new Map<
    string,
    {
      consultationStartedAt: string | null;
      consultationCompletedAt: string | null;
      consultationDurationSeconds: number | null;
    }
  >();
  if (bookingIds.length === 0) return result;

  const logs = await prisma.auditLog.findMany({
    where: {
      resourceType: "Booking",
      resourceId: { in: bookingIds },
      action: { in: ["BOOKING_IN_PROGRESS", "BOOKING_COMPLETED"] },
    },
    select: {
      resourceId: true,
      action: true,
      createdAt: true,
    },
    orderBy: { createdAt: "asc" },
  });

  const grouped = new Map<string, { start?: Date; end?: Date }>();
  for (const log of logs) {
    if (!log.resourceId) continue;
    const cur = grouped.get(log.resourceId) || {};
    if (log.action === "BOOKING_IN_PROGRESS" && !cur.start) {
      cur.start = log.createdAt;
    } else if (log.action === "BOOKING_COMPLETED") {
      cur.end = log.createdAt;
    }
    grouped.set(log.resourceId, cur);
  }

  for (const id of bookingIds) {
    const entry = grouped.get(id);
    const start = entry?.start ?? null;
    const end = entry?.end ?? null;
    const durationSeconds =
      start && end && end.getTime() >= start.getTime()
        ? Math.round((end.getTime() - start.getTime()) / 1000)
        : null;
    result.set(id, {
      consultationStartedAt: start ? start.toISOString() : null,
      consultationCompletedAt: end ? end.toISOString() : null,
      consultationDurationSeconds: durationSeconds,
    });
  }
  return result;
}

void cancelWindow;
