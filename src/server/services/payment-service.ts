import { createHmac } from "node:crypto";
import type { ModuleKey, PaymentOrder, Prisma } from "@prisma/client";
import { AppError } from "@/lib/errors";
import { commissionPaise } from "@/lib/money";
import { hmacSha256, razorpayPaymentSignature, signaturesMatch } from "@/lib/signatures";
import { prisma } from "@/server/database/prisma";
import { audit } from "@/server/services/audit-service";
import { notify } from "@/server/services/notification-service";

type Tx = Prisma.TransactionClient;

export function activePaymentProvider(): "RAZORPAY" | "SANDBOX" {
  const key = process.env.RAZORPAY_KEY_ID || "";
  const secret = process.env.RAZORPAY_KEY_SECRET || "";
  if (key.startsWith("rzp_") && secret.length > 8) return "RAZORPAY";
  return "SANDBOX";
}

export async function commissionRateBps() {
  const row = await prisma.platformSetting.findUnique({ where: { key: "commission_bps" } });
  const parsed = Number(row?.value ?? "1000");
  return Number.isInteger(parsed) && parsed >= 0 && parsed <= 10000 ? parsed : 1000;
}

export async function createPaymentOrder(
  tx: Tx,
  input: {
    userId: string;
    module: ModuleKey;
    referenceType: string;
    amountMinor: number;
    bookingId?: string;
    enrollmentId?: string;
    registrationId?: string;
    packagePurchaseId?: string;
    proposalId?: string;
    idempotencyKey?: string;
  },
) {
  if (!Number.isInteger(input.amountMinor) || input.amountMinor < 0) {
    throw new AppError("The amount could not be calculated.", 400, "INVALID_AMOUNT");
  }
  if (input.idempotencyKey) {
    const existing = await tx.paymentOrder.findUnique({ where: { idempotencyKey: input.idempotencyKey } });
    if (existing) {
      if (existing.userId !== input.userId || existing.amountMinor !== input.amountMinor) {
        throw new AppError("This payment request does not match the original order.", 409, "IDEMPOTENCY_CONFLICT");
      }
      return existing;
    }
  }
  return tx.paymentOrder.create({
    data: {
      userId: input.userId,
      module: input.module,
      referenceType: input.referenceType,
      amountMinor: input.amountMinor,
      provider: activePaymentProvider(),
      status: input.amountMinor === 0 ? "PAID" : "CREATED",
      paidAt: input.amountMinor === 0 ? new Date() : null,
      bookingId: input.bookingId,
      enrollmentId: input.enrollmentId,
      registrationId: input.registrationId,
      packagePurchaseId: input.packagePurchaseId,
      proposalId: input.proposalId,
      idempotencyKey: input.idempotencyKey,
    },
  });
}

async function razorpayClient() {
  const key_id = process.env.RAZORPAY_KEY_ID;
  const key_secret = process.env.RAZORPAY_KEY_SECRET;
  if (!key_id || !key_secret) throw new AppError("Razorpay is not configured.", 503, "PAYMENTS_UNAVAILABLE");
  const { default: Razorpay } = await import("razorpay");
  return new Razorpay({ key_id, key_secret });
}

export async function attachProviderOrder(order: PaymentOrder) {
  if (order.provider !== "RAZORPAY" || order.providerOrderId || order.amountMinor === 0) return order;
  const client = await razorpayClient();
  const created = await client.orders.create({
    amount: order.amountMinor,
    currency: "INR",
    receipt: order.id,
    notes: { module: order.module, referenceType: order.referenceType },
  });
  return prisma.paymentOrder.update({
    where: { id: order.id },
    data: { providerOrderId: created.id, status: "PENDING" },
  });
}

async function applyPaidEffects(tx: Tx, order: PaymentOrder) {
  const rate = Number((await tx.platformSetting.findUnique({ where: { key: "commission_bps" } }))?.value ?? "1000");
  const rateBps = Number.isInteger(rate) ? rate : 1000;
  if (order.bookingId) {
    const booking = await tx.booking.findUnique({ where: { id: order.bookingId } });
    if (booking && (booking.status === "PENDING_PAYMENT" || booking.status === "PENDING")) {
      let nextStatus: "CONFIRMED" | "PENDING" = "CONFIRMED";
      if (booking.module === "DOCTORS") {
        const docProfile = await tx.doctorProfile.findUnique({ where: { userId: booking.providerId } });
        const pd = docProfile?.professionalData as { consultation?: { autoConfirm?: boolean } } | null;
        if (pd?.consultation?.autoConfirm === false) {
          nextStatus = "PENDING";
        }
      }
      await tx.booking.update({ where: { id: booking.id }, data: { status: nextStatus } });
      if (nextStatus === "CONFIRMED") {
        const { ensureConversation } = await import("@/server/services/booking-service");
        await ensureConversation(booking.id, booking.module, booking.memberId, booking.providerId);
      }
    }
  }
  if (order.enrollmentId) {
    await tx.enrollment.updateMany({
      where: { id: order.enrollmentId, status: "PENDING_PAYMENT" },
      data: { status: "CONFIRMED" },
    });
  }
  if (order.registrationId) {
    await tx.eventRegistration.updateMany({
      where: { id: order.registrationId, status: "PENDING_PAYMENT" },
      data: { status: "CONFIRMED" },
    });
  }
  if (order.packagePurchaseId) {
    await tx.packagePurchase.updateMany({
      where: { id: order.packagePurchaseId, status: "PENDING_PAYMENT" },
      data: { status: "CONFIRMED" },
    });
  }
  if (order.proposalId) {
    await tx.proposalUnlock.upsert({
      where: { proposalId_investorId: { proposalId: order.proposalId, investorId: order.userId } },
      create: { proposalId: order.proposalId, investorId: order.userId },
      update: {},
    });
  }
  if (order.amountMinor > 0) {
    const providerId = await providerForOrder(tx, order);
    if (providerId) {
      await tx.commission.upsert({
        where: { orderId: order.id },
        create: {
          orderId: order.id,
          providerId,
          module: order.module,
          rateBps,
          amountMinor: commissionPaise(order.amountMinor, rateBps),
        },
        update: {},
      });
    }
  }
}

async function providerForOrder(tx: Tx, order: PaymentOrder) {
  if (order.bookingId) {
    const booking = await tx.booking.findUnique({ where: { id: order.bookingId } });
    return booking?.providerId ?? null;
  }
  if (order.enrollmentId) {
    const enrollment = await tx.enrollment.findUnique({
      where: { id: order.enrollmentId },
      include: { batch: { include: { program: { include: { centre: true } } } } },
    });
    return enrollment?.batch.program.centre.ownerId ?? null;
  }
  if (order.registrationId) {
    const registration = await tx.eventRegistration.findUnique({
      where: { id: order.registrationId },
      include: { event: { include: { host: true } } },
    });
    return registration?.event.host.userId ?? null;
  }
  if (order.packagePurchaseId) {
    const purchase = await tx.packagePurchase.findUnique({
      where: { id: order.packagePurchaseId },
      include: { package: { include: { trainer: true } } },
    });
    return purchase?.package.trainer.userId ?? null;
  }
  return null;
}

export async function markOrderPaid(orderId: string, providerEventId: string, payload: Prisma.InputJsonValue, providerPaymentId?: string) {
  const existingEvent = await prisma.paymentEvent.findUnique({ where: { providerEventId } });
  if (existingEvent) return prisma.paymentOrder.findUniqueOrThrow({ where: { id: existingEvent.orderId } });

  const { order, newlyPaid } = await prisma.$transaction(async (tx) => {
    const current = await tx.paymentOrder.findUnique({ where: { id: orderId } });
    if (!current) throw new AppError("Payment order not found.", 404, "NOT_FOUND");
    await tx.paymentEvent.create({ data: { orderId, providerEventId, payload } });
    if (current.status === "PAID" || current.status === "REFUNDED") return { order: current, newlyPaid: false };
    const paid = await tx.paymentOrder.update({
      where: { id: orderId },
      data: { status: "PAID", paidAt: new Date(), ...(providerPaymentId ? { providerPaymentId } : {}) },
    });
    await applyPaidEffects(tx, paid);
    return { order: paid, newlyPaid: true };
  });

  if (newlyPaid) {
    const memberHref =
      order.module === "DOCTORS"
        ? "/doctors/myAppointments"
        : order.module === "LAWYERS"
          ? "/lawyers/consultations"
          : order.module === "EVENTS"
            ? "/women-events/my-registrations"
            : "/payments";
    await notify({
      userId: order.userId,
      type: "PAYMENT_SUCCESS",
      title: "Payment confirmed",
      body:
        order.module === "EVENTS"
          ? "Your event ticket payment is confirmed. Your QR ticket is ready in My Event Tickets."
          : `Your payment${order.bookingId ? ` for booking ${order.bookingId.slice(0, 10)}` : ""} was confirmed. Your consultation is now booked.`,
      href: memberHref,
    });

    if (order.registrationId) {
      const reg = await prisma.eventRegistration.findUnique({
        where: { id: order.registrationId },
        include: { event: { include: { host: true } }, member: { select: { name: true } } },
      });
      if (reg) {
        await notify({
          userId: reg.event.host.userId,
          type: "EVENT_UPDATE",
          title: "New Paid Ticket Booking",
          body: `${reg.member.name} booked ${reg.quantity} paid pass(es) for "${reg.event.title}".`,
          href: `/women-events/organizer/registrations?eventId=${reg.eventId}`,
        });
      }
    }

    if (order.bookingId) {
      const booking = await prisma.booking.findUnique({
        where: { id: order.bookingId },
        include: { member: { select: { name: true } } },
      });
      if (booking) {
        const whenStr = new Intl.DateTimeFormat("en-IN", {
          dateStyle: "medium",
          timeStyle: "short",
          timeZone: "Asia/Kolkata",
        }).format(booking.startsAt);
        const providerHref =
          booking.module === "DOCTORS"
            ? "/doctors/dashboard/appointments"
            : booking.module === "LAWYERS"
              ? "/lawyer/dashboard/appointments"
              : "/partner";
        await notify({
          userId: booking.providerId,
          type: "BOOKING_CONFIRMED",
          title: `New appointment (${booking.status})`,
          body: `${booking.member.name} booked ${booking.mode || "IN_PERSON"} for ${whenStr} · Ref ${booking.id.slice(0, 10)} · Payment PAID`,
          href: providerHref,
        });
      }
    }
  }
  await audit({
    actorId: order.userId,
    action: "PAYMENT_PAID",
    resourceType: "PaymentOrder",
    resourceId: order.id,
  });
  return order;
}

export async function confirmSandboxPayment(userId: string, orderId: string, proof: string) {
  const secret = process.env.SANDBOX_PAYMENT_SECRET;
  if (!secret) throw new AppError("Sandbox payments are not configured.", 503, "PAYMENTS_UNAVAILABLE");
  const expected = hmacSha256(secret, orderId);
  if (!signaturesMatch(expected, proof)) {
    throw new AppError("Payment confirmation was rejected.", 403, "PAYMENT_REJECTED");
  }
  const order = await prisma.paymentOrder.findUnique({ where: { id: orderId } });
  if (!order || order.userId !== userId) throw new AppError("Payment order not found.", 404, "NOT_FOUND");
  if (order.provider !== "SANDBOX") throw new AppError("This order uses a different payment provider.", 409, "PROVIDER_MISMATCH");
  return markOrderPaid(order.id, `sandbox:${order.id}`, { source: "sandbox" });
}

export function sandboxProof(orderId: string) {
  const secret = process.env.SANDBOX_PAYMENT_SECRET || "";
  return hmacSha256(secret, orderId);
}

export async function verifyRazorpayCheckout(input: {
  userId: string;
  orderId: string;
  razorpayOrderId: string;
  razorpayPaymentId: string;
  razorpaySignature: string;
}) {
  const secret = process.env.RAZORPAY_KEY_SECRET;
  if (!secret) throw new AppError("Razorpay is not configured.", 503, "PAYMENTS_UNAVAILABLE");
  const order = await prisma.paymentOrder.findUnique({ where: { id: input.orderId } });
  if (!order || order.userId !== input.userId) throw new AppError("Payment order not found.", 404, "NOT_FOUND");
  if (order.providerOrderId !== input.razorpayOrderId) {
    throw new AppError("Payment confirmation was rejected.", 403, "PAYMENT_REJECTED");
  }
  const expected = razorpayPaymentSignature(secret, input.razorpayOrderId, input.razorpayPaymentId);
  if (!signaturesMatch(expected, input.razorpaySignature)) {
    throw new AppError("Payment confirmation was rejected.", 403, "PAYMENT_REJECTED");
  }
  return markOrderPaid(order.id, `razorpay:${input.razorpayPaymentId}`, {
    razorpayOrderId: input.razorpayOrderId,
    razorpayPaymentId: input.razorpayPaymentId,
  }, input.razorpayPaymentId);
}

export function verifyWebhookSignature(rawBody: string, header: string | null) {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!secret || !header) return false;
  const expected = createHmac("sha256", secret).update(rawBody).digest("hex");
  return signaturesMatch(expected, header);
}

export async function createRefund(input: {
  actorId: string;
  orderId: string;
  amountMinor: number;
  reason: string;
  idempotencyKey: string;
}) {
  if (!Number.isInteger(input.amountMinor) || input.amountMinor <= 0) {
    throw new AppError("Enter a refund amount.", 400, "INVALID_AMOUNT");
  }
  const existing = await prisma.refund.findUnique({ where: { idempotencyKey: input.idempotencyKey } });
  if (existing) return existing;
  const order = await prisma.paymentOrder.findUnique({ where: { id: input.orderId }, include: { refunds: true } });
  if (!order || order.status === "CREATED" || order.status === "FAILED") {
    throw new AppError("This payment cannot be refunded.", 409, "NOT_REFUNDABLE");
  }
  const already = order.refunds.filter((refund) => refund.status !== "FAILED").reduce((sum, refund) => sum + refund.amountMinor, 0);
  if (already + input.amountMinor > order.amountMinor) {
    throw new AppError("The refund is larger than the remaining amount.", 409, "REFUND_EXCEEDS_PAYMENT");
  }
  const refund = await prisma.refund.create({
    data: {
      orderId: order.id,
      amountMinor: input.amountMinor,
      reason: input.reason,
      idempotencyKey: input.idempotencyKey,
      status: order.provider === "SANDBOX" ? "REFUNDED" : "PENDING",
    },
  });
  if (order.provider === "RAZORPAY") {
    if (!order.providerPaymentId) {
      throw new AppError("The provider payment reference is missing, so the refund was not sent.", 409, "REFUND_UNAVAILABLE");
    }
    try {
      const client = await razorpayClient();
      await client.payments.refund(order.providerPaymentId, { amount: input.amountMinor });
      await prisma.refund.update({ where: { id: refund.id }, data: { status: "REFUNDED" } });
    } catch {
      await prisma.refund.update({ where: { id: refund.id }, data: { status: "FAILED" } });
      throw new AppError("The payment provider rejected the refund.", 502, "REFUND_FAILED");
    }
  }
  const refunded = already + input.amountMinor;
  if (refunded === order.amountMinor) {
    await prisma.paymentOrder.update({ where: { id: order.id }, data: { status: "REFUNDED" } });
    if (order.bookingId) {
      await prisma.booking.updateMany({
        where: { id: order.bookingId, status: { in: ["CONFIRMED", "CANCELLED", "PENDING_PAYMENT"] } },
        data: { status: "REFUNDED" },
      });
      await prisma.slotHold.deleteMany({ where: { bookingId: order.bookingId } });
    }
  }
  await notify({
    userId: order.userId,
    type: "REFUND",
    title: "Refund updated",
    body: `A refund on your payment${order.bookingId ? ` (Ref ${order.bookingId.slice(0, 10)})` : ""} was recorded. Open your appointments or payment history for status.`,
    href: order.module === "LAWYERS" ? "/lawyers/consultations" : "/payments",
  });
  await audit({
    actorId: input.actorId,
    action: "REFUND",
    resourceType: "PaymentOrder",
    resourceId: order.id,
    reason: input.reason,
  });
  return refund;
}
