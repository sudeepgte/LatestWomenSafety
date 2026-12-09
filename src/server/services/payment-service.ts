import { createHmac } from "node:crypto";
import type { ModuleKey, PaymentOrder, Prisma } from "@prisma/client";
import { AppError } from "@/lib/errors";
import { commissionPaise } from "@/lib/money";
import { hmacSha256, razorpayPaymentSignature, signaturesMatch } from "@/lib/signatures";
import { prisma } from "@/server/database/prisma";
import { audit } from "@/server/services/audit-service";
import { isCommissionableModule } from "@/lib/commission";
import { resolveCommissionForOrder } from "@/server/services/commission-service";
import { notify } from "@/server/services/notification-service";
import { enqueue } from "@/server/services/job-service";
import { invalidateModuleRecord } from "@/server/redis/invalidate";
import { publishUserEvent } from "@/server/redis/pubsub";

type Tx = Prisma.TransactionClient;

export function activePaymentProvider(): "RAZORPAY" | "SANDBOX" {
  const key = process.env.RAZORPAY_KEY_ID || "";
  const secret = process.env.RAZORPAY_KEY_SECRET || "";
  if (key.startsWith("rzp_") && secret.length > 8) return "RAZORPAY";
  return "SANDBOX";
}

export async function commissionRateBps(module: ModuleKey = "DOCTORS", referenceType?: string | null) {
  const resolved = await resolveCommissionForOrder(prisma, {
    module,
    referenceType,
    amountMinor: 0,
  });
  return resolved.rateBps;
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
  const snapshot = await resolveCommissionForOrder(tx, {
    module: input.module,
    referenceType: input.referenceType,
    amountMinor: input.amountMinor,
  });
  const provider: "RAZORPAY" | "SANDBOX" =
    input.module === "LAWYERS"
      ? (() => {
          const active = activePaymentProvider();
          if (active !== "RAZORPAY") {
            throw new AppError(
              "Razorpay payment gateway is not configured for legal consultations.",
              503,
              "PAYMENTS_UNAVAILABLE",
            );
          }
          return "RAZORPAY" as const;
        })()
      : input.module === "DOCTORS" || input.module === "FITNESS" || input.module === "MARTIAL_ARTS"
        ? activePaymentProvider()
        : "SANDBOX";
  return tx.paymentOrder.create({
    data: {
      userId: input.userId,
      module: input.module,
      referenceType: input.referenceType,
      amountMinor: input.amountMinor,
      provider,
      status: input.amountMinor === 0 ? "PAID" : "CREATED",
      paidAt: input.amountMinor === 0 ? new Date() : null,
      bookingId: input.bookingId,
      enrollmentId: input.enrollmentId,
      registrationId: input.registrationId,
      packagePurchaseId: input.packagePurchaseId,
      proposalId: input.proposalId,
      idempotencyKey: input.idempotencyKey,
      appliedCommissionRuleId: snapshot.ruleId,
      appliedCommissionRateBps: snapshot.rateBps,
      appliedCommissionMinor: snapshot.commissionMinor,
      appliedProviderShareMinor: snapshot.providerShareMinor,
      commissionSnapshotAt: new Date(),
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
  if ((order.module === "DOCTORS" || order.module === "LAWYERS") && order.bookingId) {
    const booking = await prisma.booking.findUnique({ where: { id: order.bookingId } });
    if (!booking || booking.status !== "PENDING_PAYMENT") {
      throw new AppError("This appointment reservation has expired or is no longer payable.", 409, "RESERVATION_EXPIRED");
    }
    if (booking.amountMinor !== order.amountMinor) {
      throw new AppError("Appointment fee mismatch.", 409, "AMOUNT_MISMATCH");
    }
    const approved = await prisma.verificationRequest.findUnique({
      where: { userId_module: { userId: booking.providerId, module: order.module } },
      select: { status: true },
    });
    if (approved?.status !== "APPROVED") {
      throw new AppError(
        order.module === "LAWYERS"
          ? "This advocate is currently not accepting appointments."
          : "This doctor is currently not accepting appointments.",
        409,
        "PROVIDER_UNAVAILABLE",
      );
    }
  }
  if (order.module === "MARTIAL_ARTS" && order.enrollmentId) {
    const enrollment = await prisma.enrollment.findUnique({
      where: { id: order.enrollmentId },
      select: { applicationStatus: true, status: true, amountMinor: true },
    });
    if (
      !enrollment ||
      enrollment.applicationStatus !== "APPROVED" ||
      enrollment.status !== "PENDING_PAYMENT"
    ) {
      throw new AppError(
        "This Martial Arts enrollment must be approved before payment can proceed.",
        409,
        "ENROLLMENT_NOT_PAYABLE",
      );
    }
    if (enrollment.amountMinor !== order.amountMinor) {
      throw new AppError("Enrollment fee mismatch.", 409, "AMOUNT_MISMATCH");
    }
  }
  const client = await razorpayClient();
  const created = await client.orders.create({
    amount: order.amountMinor,
    currency: order.currency || "INR",
    receipt: order.id,
    notes: {
      module: order.module,
      referenceType: order.referenceType,
      ...(order.bookingId ? { bookingId: order.bookingId } : {}),
      ...(order.enrollmentId ? { enrollmentId: order.enrollmentId } : {}),
    },
  });
  return prisma.paymentOrder.update({
    where: { id: order.id },
    data: { providerOrderId: created.id, status: "PENDING" },
  });
}

async function applyPaidEffects(tx: Tx, order: PaymentOrder) {
  const hasSnapshot = typeof order.appliedCommissionRateBps === "number";
  let rateBps: number;
  let commissionMinor: number;
  let commissionable = isCommissionableModule(order.module);

  if (hasSnapshot) {
    rateBps = order.appliedCommissionRateBps as number;
    commissionMinor =
      typeof order.appliedCommissionMinor === "number"
        ? order.appliedCommissionMinor
        : commissionPaise(order.amountMinor, rateBps);
  } else {
    const resolved = await resolveCommissionForOrder(tx, {
      module: order.module,
      referenceType: order.referenceType,
      amountMinor: order.amountMinor,
      asOf: order.createdAt,
    });
    commissionable = resolved.isCommissionable;
    rateBps = resolved.rateBps;
    commissionMinor = resolved.commissionMinor;
  }

  let providerId: string | null = null;
  let conversationToEnsure: { bookingId: string; module: ModuleKey; memberId: string; providerId: string } | null = null;

  if (order.bookingId) {
    const booking = await tx.booking.findUnique({ where: { id: order.bookingId } });
    if (booking) {
      providerId = booking.providerId;
      if (booking.status === "PENDING_PAYMENT" || booking.status === "PENDING") {
        let nextStatus: "CONFIRMED" | "PENDING" = "CONFIRMED";
        if (booking.module === "DOCTORS") {
          const docProfile = await tx.doctorProfile.findUnique({ where: { userId: booking.providerId } });
          const pd = docProfile?.professionalData as { consultation?: { autoConfirm?: boolean } } | null;
          if (pd?.consultation?.autoConfirm === false) {
            nextStatus = "PENDING";
          }
        }
        if (booking.module === "LAWYERS") {
          const lawProfile = await tx.lawyerProfile.findUnique({ where: { userId: booking.providerId } });
          const pd = lawProfile?.professionalData as { consultation?: { autoConfirm?: boolean } } | null;
          if (pd?.consultation?.autoConfirm === false) {
            nextStatus = "PENDING";
          }
        }
        if (
          booking.module === "FITNESS" &&
          (booking.resourceType === "TRAINER_SESSION" ||
            booking.resourceType === "COACHING_SESSION" ||
            booking.resourceType === "FITNESS_PACKAGE")
        ) {
          nextStatus = "PENDING";
        }
        if (booking.module === "GLOW_SPACE" && booking.resourceType === "SALON_SERVICE") {
          const salon = await tx.salon.findUnique({ where: { ownerId: booking.providerId }, select: { profileData: true } });
          const hours = salon?.profileData && typeof salon.profileData === "object" && !Array.isArray(salon.profileData)
            ? (salon.profileData as { hours?: { autoConfirm?: boolean } }).hours
            : undefined;
          if (hours?.autoConfirm === false) nextStatus = "PENDING";
        }
        if (booking.module === "GLOW_SPACE" && booking.resourceType === "SALON_PACKAGE") {
          const purchase = await tx.salonPackagePurchase.findUnique({ where: { bookingId: booking.id }, include: { package: true } });
          if (purchase && purchase.status === "PENDING_PAYMENT") {
            const days = purchase.package.validityDays || 90;
            await tx.salonPackagePurchase.update({
              where: { id: purchase.id },
              data: { status: "ACTIVE", expiresAt: new Date(Date.now() + days * 86400000) },
            });
          }
        }
        await tx.booking.update({ where: { id: booking.id }, data: { status: nextStatus } });
        if (nextStatus === "CONFIRMED") {
          conversationToEnsure = {
            bookingId: booking.id,
            module: booking.module,
            memberId: booking.memberId,
            providerId: booking.providerId,
          };
        }
      }
    }
  }
  if (order.enrollmentId) {
    const updated = await tx.enrollment.updateMany({
      where: { id: order.enrollmentId, status: "PENDING_PAYMENT", applicationStatus: "APPROVED" },
      data: { status: "CONFIRMED", paidAt: new Date(), applicationStatus: "APPROVED" },
    });
    const enrollment = await tx.enrollment.findUnique({
      where: { id: order.enrollmentId },
      include: { batch: { include: { program: { include: { centre: true } } } } },
    });
    providerId = enrollment?.batch.program.centre.ownerId ?? providerId;
    if (updated.count === 1 && enrollment) {
      const confirmed = await tx.enrollment.count({
        where: { batchId: enrollment.batchId, status: { in: ["CONFIRMED", "IN_PROGRESS", "COMPLETED"] } },
      });
      const nextStatus = confirmed >= enrollment.batch.capacity
        ? "FULL"
        : enrollment.batch.status === "FULL" || enrollment.batch.status === "CLOSED"
          ? enrollment.batch.status === "CLOSED" ? "CLOSED" : "ACTIVE"
          : enrollment.batch.status;
      await tx.batch.update({
        where: { id: enrollment.batchId },
        data: { enrolledCount: confirmed, status: nextStatus, active: nextStatus !== "CLOSED" },
      });
    }
  }
  if (order.registrationId) {
    await tx.eventRegistration.updateMany({
      where: { id: order.registrationId, status: "PENDING_PAYMENT" },
      data: { status: "CONFIRMED" },
    });
    if (!providerId) {
      const registration = await tx.eventRegistration.findUnique({
        where: { id: order.registrationId },
        include: { event: { include: { host: true } } },
      });
      providerId = registration?.event.host.userId ?? null;
    }
  }
  if (order.packagePurchaseId) {
    const purchase = await tx.packagePurchase.findUnique({
      where: { id: order.packagePurchaseId },
      include: { package: { include: { trainer: true } } },
    });
    if (purchase) {
      providerId = purchase.package.trainer.userId ?? purchase.trainerUserId ?? null;
      if (purchase.status === "PENDING_PAYMENT") {
        // Mark as paid awaiting trainer acceptance, rather than activating immediately
        await tx.packagePurchase.update({
          where: { id: purchase.id },
          data: {
            status: "PAID_PENDING_ACCEPTANCE",
            trainerUserId: purchase.trainerUserId || purchase.package.trainer.userId,
          },
        });
        // Keep linked package enrollment booking in PENDING awaiting explicit trainer acceptance
        if (order.bookingId) {
          await tx.booking.updateMany({
            where: { id: order.bookingId, status: { in: ["PENDING_PAYMENT", "CONFIRMED"] } },
            data: { status: "PENDING" },
          });
        } else {
          await tx.booking.updateMany({
            where: { resourceType: "FITNESS_PACKAGE", resourceId: purchase.packageId, memberId: order.userId, status: "PENDING_PAYMENT" },
            data: { status: "PENDING" },
          });
        }
      }
    }
  }
  if (order.proposalId) {
    await tx.proposalUnlock.upsert({
      where: { proposalId_investorId: { proposalId: order.proposalId, investorId: order.userId } },
      create: { proposalId: order.proposalId, investorId: order.userId },
      update: {},
    });
  }
  if (order.amountMinor > 0 && commissionable) {
    if (!providerId) {
      providerId = await providerForOrder(tx, order);
    }
    if (providerId) {
      await tx.commission.upsert({
        where: { orderId: order.id },
        create: {
          orderId: order.id,
          providerId,
          module: order.module,
          rateBps,
          amountMinor: commissionMinor,
        },
        update: {},
      });
    }
  }

  return { conversationToEnsure };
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

  const { order, newlyPaid, conversationToEnsure } = await prisma.$transaction(
    async (tx) => {
      const current = await tx.paymentOrder.findUnique({ where: { id: orderId } });
      if (!current) throw new AppError("Payment order not found.", 404, "NOT_FOUND");
      await tx.paymentEvent.create({ data: { orderId, providerEventId, payload } });
      if (current.status === "PAID" || current.status === "REFUNDED") {
        return { order: current, newlyPaid: false, conversationToEnsure: null };
      }
      const paid = await tx.paymentOrder.update({
        where: { id: orderId },
        data: { status: "PAID", paidAt: new Date(), ...(providerPaymentId ? { providerPaymentId } : {}) },
      });
      const effectsResult = await applyPaidEffects(tx, paid);
      return { order: paid, newlyPaid: true, conversationToEnsure: effectsResult?.conversationToEnsure ?? null };
    },
    { timeout: 15000, maxWait: 10000 },
  );

  if (newlyPaid) {
    if (conversationToEnsure) {
      try {
        const { ensureConversation } = await import("@/server/services/booking-service");
        await ensureConversation(
          conversationToEnsure.bookingId,
          conversationToEnsure.module,
          conversationToEnsure.memberId,
          conversationToEnsure.providerId,
        );
      } catch (err) {
        console.error("Failed to ensure conversation after payment:", err);
      }
    }
    const memberHref =
      order.module === "DOCTORS"
        ? "/doctors/myAppointments"
        : order.module === "LAWYERS"
          ? "/lawyers/consultations"
          : order.module === "EVENTS"
            ? "/women-events/my-registrations"
            : order.module === "FITNESS"
              ? "/fitness/my-bookings"
              : order.module === "MARTIAL_ARTS"
                ? "/centres/my-enrollments"
                : order.module === "GLOW_SPACE"
                  ? "/user/bookings"
                  : "/payments";
    const isFitnessPackage = order.module === "FITNESS" && Boolean(order.packagePurchaseId);
    const isMartialEnrollment = order.module === "MARTIAL_ARTS" && Boolean(order.enrollmentId);
    const isDoctorBooking = order.module === "DOCTORS" && Boolean(order.bookingId);
    const isLawyerBooking = order.module === "LAWYERS" && Boolean(order.bookingId);
    const isGlowBooking = order.module === "GLOW_SPACE" && Boolean(order.bookingId);
    await notify({
      userId: order.userId,
      type: "PAYMENT_SUCCESS",
      title: isLawyerBooking ? "Legal Consultation Confirmed" : "Payment confirmed",
      body: isDoctorBooking
        ? "Your appointment payment has been received successfully."
        : isLawyerBooking
          ? "Your payment has been verified and your legal consultation is confirmed. You can now chat with your lawyer."
          : isFitnessPackage
          ? "Your fitness package payment was confirmed. Your booking is awaiting trainer acceptance."
          : isMartialEnrollment
            ? "Your martial arts enrollment payment was verified. The enrollment is now active."
              : order.module === "EVENTS"
              ? "Your event ticket payment is confirmed. Your QR ticket is ready in My Event Tickets."
              : isGlowBooking
                ? "Your Glow Space payment was verified. Open My Glow Space Bookings for the appointment status."
                : `Your payment${order.bookingId ? ` for booking ${order.bookingId.slice(0, 10)}` : ""} was confirmed. Your consultation is now booked.`,
      href: memberHref,
      email: !isFitnessPackage && !isMartialEnrollment && !isDoctorBooking && !isGlowBooking,
    });

    if (isGlowBooking) {
      try {
        const { buildGlowPaymentConfirmationEmail } = await import("@/server/services/invoice-service");
        const emailData = await buildGlowPaymentConfirmationEmail(order.id);
        if (emailData) {
          await enqueue(
            "EMAIL",
            {
              to: emailData.invoice.memberEmail,
              subject: emailData.rendered.subject,
              body: emailData.rendered.text,
              html: emailData.rendered.html,
              attachments: [emailData.rendered.attachment],
              invoiceOrderId: order.id,
            },
            new Date(),
            { jobId: `payment-invoice-email-${order.id}` },
          );
        }
      } catch (err) {
        console.error("Failed to queue Glow Space payment receipt:", err);
      }
    }

    if (isDoctorBooking) {
      try {
        const { buildDoctorPaymentConfirmationEmail } = await import("@/server/services/invoice-service");
        const emailData = await buildDoctorPaymentConfirmationEmail(order.id);
        if (emailData) {
          await enqueue(
            "EMAIL",
            {
              to: emailData.invoice.memberEmail,
              subject: emailData.rendered.subject,
              body: emailData.rendered.text,
              html: emailData.rendered.html,
              attachments: [emailData.rendered.attachment],
              invoiceOrderId: order.id,
            },
            new Date(),
            { jobId: `payment-invoice-email-${order.id}` },
          );
        }
      } catch (err) {
        console.error("Failed to generate/queue doctor appointment invoice email:", err);
      }
    }

    if (isMartialEnrollment) {
      try {
        const { buildMartialPaymentConfirmationEmail } = await import("@/server/services/invoice-service");
        const emailData = await buildMartialPaymentConfirmationEmail(order.id);
        if (emailData) {
          await enqueue(
            "EMAIL",
            {
              to: emailData.invoice.memberEmail,
              subject: emailData.rendered.subject,
              body: emailData.rendered.text,
              html: emailData.rendered.html,
              attachments: [emailData.rendered.attachment],
              invoiceOrderId: order.id,
            },
            new Date(),
            { jobId: `payment-invoice-email-${order.id}` },
          );
        }
        const enrollment = await prisma.enrollment.findUnique({
          where: { id: order.enrollmentId! },
          include: { member: { select: { name: true } }, batch: { include: { program: { include: { centre: true } } } } },
        });
        if (enrollment) {
          await notify({
            userId: enrollment.batch.program.centre.ownerId,
            type: "PAYMENT_SUCCESS",
            title: "Enrollment payment received",
            body: `${enrollment.member.name} completed payment for ${enrollment.batch.name}.`,
            href: "/centres/finance",
          });
        }
      } catch (err) {
        console.error("Failed to generate martial arts payment receipt:", err);
      }
    }

    if (isFitnessPackage) {
      try {
        const { buildPaymentConfirmationEmail } = await import("@/server/services/invoice-service");
        const emailData = await buildPaymentConfirmationEmail(order.id);
        if (emailData) {
          await enqueue(
            "EMAIL",
            {
              to: emailData.invoice.memberEmail,
              subject: emailData.rendered.subject,
              body: emailData.rendered.text,
              html: emailData.rendered.html,
              attachments: [emailData.rendered.attachment],
              invoiceOrderId: order.id,
            },
            new Date(),
            { jobId: `payment-invoice-email-${order.id}` },
          );
        }
      } catch (err) {
        console.error("Failed to generate/queue fitness package invoice email:", err);
      }
    }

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
              : booking.module === "FITNESS"
                ? "/fitness/trainer/bookings"
                : "/partner";
        await notify({
          userId: booking.providerId,
          type: "BOOKING_CONFIRMED",
          title:
            booking.module === "DOCTORS"
              ? "New paid appointment"
              : booking.module === "LAWYERS"
                ? "New Paid Legal Consultation"
                : `New appointment (${booking.status})`,
          body:
            booking.module === "DOCTORS"
              ? `You have received a new paid appointment from ${booking.member.name} for ${whenStr} · Ref ${booking.id.slice(0, 10)}.`
              : booking.module === "LAWYERS"
                ? `You have received a confirmed legal consultation from ${booking.member.name} for ${whenStr} · Ref FDF-${booking.id.slice(-8).toUpperCase()}.`
                : `${booking.member.name} booked ${booking.mode || "IN_PERSON"} for ${whenStr} · Ref ${booking.id.slice(0, 10)} · Payment PAID`,
          href: providerHref,
        });
        if (booking.module === "LAWYERS") {
          const admins = await prisma.user.findMany({
            where: { role: { in: ["ADMIN", "SUPER_ADMIN"] }, status: "ACTIVE" },
            select: { id: true },
          });
          await Promise.all(
            admins.map((admin) =>
              notify({
                userId: admin.id,
                type: "PAYMENT_SUCCESS",
                title: "Legal Consultation Payment Verified",
                body: `Legal consultation payment (${(order.amountMinor / 100).toFixed(2)} INR) verified for ${booking.member.name} · Ref FDF-${booking.id.slice(-8).toUpperCase()}.`,
                href: "/admin/payments",
              }),
            ),
          );
        }
        await publishUserEvent(booking.memberId, { kind: "booking", module: booking.module, id: booking.id, status: booking.status });
        await publishUserEvent(booking.providerId, { kind: "booking", module: booking.module, id: booking.id, status: booking.status });
        await invalidateModuleRecord(booking.module, booking.providerId);
      }
    }
    if (order.packagePurchaseId) {
      const purchase = await prisma.packagePurchase.findUnique({ where: { id: order.packagePurchaseId } });
      if (purchase?.expiresAt && purchase.status === "ACTIVE") {
        await enqueue(
          "REMINDER",
          { kind: "membership", purchaseId: purchase.id },
          new Date(purchase.expiresAt.getTime() - 3 * 24 * 60 * 60 * 1000),
          { jobId: `reminder-membership-${purchase.id}` },
        ).catch((error) => console.error(`Membership reminder was not queued: ${error instanceof Error ? error.message : "unknown error"}`));
        await publishUserEvent(purchase.memberId, { kind: "membership", module: "FITNESS", id: purchase.id, status: purchase.status });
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
  if (order.module === "LAWYERS") {
    throw new AppError(
      "Sandbox payment is disabled for legal consultations. Please complete payment via Razorpay.",
      403,
      "SANDBOX_DISABLED",
    );
  }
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
  const order = await prisma.paymentOrder.findUnique({
    where: { id: input.orderId },
    include: { booking: true },
  });
  if (!order || order.userId !== input.userId) throw new AppError("Payment order not found.", 404, "NOT_FOUND");
  if (order.providerOrderId !== input.razorpayOrderId) {
    throw new AppError("Payment confirmation was rejected.", 403, "PAYMENT_REJECTED");
  }
  const expected = razorpayPaymentSignature(secret, input.razorpayOrderId, input.razorpayPaymentId);
  if (!signaturesMatch(expected, input.razorpaySignature)) {
    throw new AppError("Payment confirmation was rejected.", 403, "PAYMENT_REJECTED");
  }

  // Verify payment status, amount, and currency directly with Razorpay API
  if (order.status !== "PAID") {
    const client = await razorpayClient();
    const rzpPayment = await client.payments.fetch(input.razorpayPaymentId);
    if (
      rzpPayment.order_id !== input.razorpayOrderId ||
      Number(rzpPayment.amount) !== order.amountMinor ||
      rzpPayment.currency !== (order.currency || "INR")
    ) {
      throw new AppError("Payment amount or currency did not match the order.", 409, "AMOUNT_MISMATCH");
    }
    if (rzpPayment.status !== "captured" && rzpPayment.status !== "authorized") {
      throw new AppError("Payment has not been captured yet.", 409, "PAYMENT_NOT_CAPTURED");
    }
    if (rzpPayment.status === "authorized") {
      await client.payments.capture(input.razorpayPaymentId, order.amountMinor, order.currency || "INR");
    }

    // Handle expired reservation safely: do not assign another slot; refund & record
    if (order.booking && (order.booking.status === "CANCELLED" || order.booking.status === "REFUNDED")) {
      await client.payments.refund(input.razorpayPaymentId, { amount: order.amountMinor }).catch(() => {});
      await prisma.paymentOrder.update({
        where: { id: order.id },
        data: {
          status: "REFUNDED",
          providerPaymentId: input.razorpayPaymentId,
          failureReason: "Appointment reservation expired before payment verification; refunded automatically.",
        },
      });
      throw new AppError(
        "Your appointment reservation expired before payment completed. A refund has been initiated.",
        409,
        "RESERVATION_EXPIRED",
      );
    }
  }

  const paid = await markOrderPaid(
    order.id,
    `razorpay:${input.razorpayPaymentId}`,
    {
      razorpayOrderId: input.razorpayOrderId,
      razorpayPaymentId: input.razorpayPaymentId,
    },
    input.razorpayPaymentId,
  );
  const booking = paid.bookingId
    ? await prisma.booking.findUnique({ where: { id: paid.bookingId }, select: { id: true, status: true } })
    : null;
  return { ...paid, bookingStatus: booking?.status ?? null };
}

export function verifyWebhookSignature(rawBody: string, header: string | null) {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!secret || !header) return false;
  const expected = createHmac("sha256", secret).update(rawBody).digest("hex");
  return signaturesMatch(expected, header);
}

export async function handleRazorpayWebhookEvent(rawBody: string, signature: string | null) {
  if (!verifyWebhookSignature(rawBody, signature)) {
    throw new AppError("Webhook signature was rejected.", 401, "WEBHOOK_REJECTED");
  }
  const payload = JSON.parse(rawBody) as {
    event?: string;
    payload?: {
      payment?: {
        entity?: {
          id?: string;
          order_id?: string;
          amount?: number;
          currency?: string;
          status?: string;
          error_description?: string;
        };
      };
      refund?: {
        entity?: {
          id?: string;
          payment_id?: string;
          amount?: number;
          status?: string;
        };
      };
    };
  };

  const event = payload.event || "";

  if (event === "refund.processed" || event === "refund.created" || event === "refund.failed") {
    const refundEntity = payload.payload?.refund?.entity;
    if (!refundEntity?.payment_id || !refundEntity.id) {
      throw new AppError("Webhook refund payload was incomplete.", 400, "INVALID_WEBHOOK");
    }
    const order = await prisma.paymentOrder.findFirst({
      where: { providerPaymentId: refundEntity.payment_id },
      include: { refunds: true },
    });
    if (!order) return { received: true, ignored: true };
    if (event === "refund.processed") {
      await prisma.refund.updateMany({
        where: { orderId: order.id, status: "PENDING" },
        data: { status: "REFUNDED" },
      });
      if (refundEntity.amount === order.amountMinor) {
        await prisma.paymentOrder.update({ where: { id: order.id }, data: { status: "REFUNDED" } });
      }
    } else if (event === "refund.failed") {
      await prisma.refund.updateMany({
        where: { orderId: order.id, status: "PENDING" },
        data: { status: "FAILED" },
      });
    }
    return { received: true };
  }

  const entity = payload.payload?.payment?.entity;
  if (!entity?.order_id || !entity.id || !Number.isInteger(entity.amount)) {
    throw new AppError("Webhook payload was incomplete.", 400, "INVALID_WEBHOOK");
  }

  const order = await prisma.paymentOrder.findFirst({
    where: { providerOrderId: entity.order_id },
    include: { booking: true },
  });
  if (!order || order.amountMinor !== entity.amount) {
    throw new AppError("Webhook amount did not match the order.", 409, "AMOUNT_MISMATCH");
  }

  if (event === "payment.authorized") {
    if (order.status !== "PAID" && order.status !== "REFUNDED") {
      await prisma.paymentOrder.update({
        where: { id: order.id },
        data: { status: "PENDING", providerPaymentId: entity.id },
      });
    }
    return { received: true, awaitingCapture: true };
  }

  if (event === "payment.failed") {
    if (order.status !== "PAID" && order.status !== "REFUNDED") {
      await prisma.paymentOrder.update({
        where: { id: order.id },
        data: {
          status: "FAILED",
          providerPaymentId: entity.id,
          failureReason: entity.error_description || "Payment failed at Razorpay.",
        },
      });
    }
    return { received: true };
  }

  // payment.captured or order.paid
  if (event === "payment.captured" || event === "order.paid" || !event) {
    if (order.booking && (order.booking.status === "CANCELLED" || order.booking.status === "REFUNDED")) {
      const client = await razorpayClient().catch(() => null);
      if (client) {
        await client.payments.refund(entity.id, { amount: order.amountMinor }).catch(() => {});
      }
      await prisma.paymentOrder.update({
        where: { id: order.id },
        data: {
          status: "REFUNDED",
          providerPaymentId: entity.id,
          failureReason: "Appointment reservation expired before webhook payment capture; refunded automatically.",
        },
      });
      return { received: true, refundedExpired: true };
    }
    await markOrderPaid(order.id, `razorpay:${entity.id}`, payload as object, entity.id);
  }

  return { received: true };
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
