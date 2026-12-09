import type { Prisma } from "@prisma/client";
import { AppError } from "@/lib/errors";
import { formatPaise } from "@/lib/money";
import { prisma } from "@/server/database/prisma";
import { renderBrandedEmail, resolveAppOrigin } from "@/server/email/branded-template";
import { sendEmail } from "@/server/services/email-service";
import { readStoredFile, savePrivateFile } from "@/server/services/file-service";
import { generateInvoicePdfBuffer, type InvoicePdfData } from "@/server/services/invoice-pdf";

export interface InvoiceSnapshotRecord {
  invoiceNumber: string;
  invoiceFileId: string;
  issuedAt: string;
  documentTitle: string;
  isSandbox: boolean;
  isTestMode?: boolean;
  memberName: string;
  memberEmail: string;
  trainerName: string;
  packageName: string;
  category: string;
  deliveryMode: string;
  sessionsLabel: string;
  validityDays: number;
  bookingId: string;
  purchaseId: string;
  orderId: string;
  providerPaymentId: string | null;
  provider: string;
  paymentStatus: string;
  acceptanceStatus: string;
  paidAt: string;
  amountMinor: number;
  currency: string;
  moduleLabel?: string;
  providerLabel?: string;
  serviceHeading?: string;
  acceptanceLabel?: string;
  footerText?: string;
}

function buildInvoiceNumber(orderId: string, paidAt: Date): string {
  const yyyymmdd = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  })
    .format(paidAt)
    .replace(/-/g, "");
  const suffix = orderId.slice(-6).toUpperCase();
  return `FDF-INV-${yyyymmdd}-${suffix}`;
}

export function extractInvoiceFromSnapshot(snapshot: unknown): InvoiceSnapshotRecord | null {
  if (!snapshot || typeof snapshot !== "object") return null;
  const rec = (snapshot as Record<string, unknown>).invoice;
  if (!rec || typeof rec !== "object") return null;
  const inv = rec as Partial<InvoiceSnapshotRecord>;
  if (!inv.invoiceNumber || !inv.invoiceFileId) return null;
  return inv as InvoiceSnapshotRecord;
}

export async function ensureFitnessPackageInvoice(orderId: string): Promise<InvoiceSnapshotRecord | null> {
  const order = await prisma.paymentOrder.findUnique({
    where: { id: orderId },
    include: {
      user: { select: { id: true, name: true, email: true } },
      booking: true,
      packagePurchase: {
        include: {
          package: {
            include: {
              trainer: { include: { user: { select: { id: true, name: true } } } },
            },
          },
        },
      },
    },
  });

  if (!order || order.module !== "FITNESS" || !order.packagePurchase) return null;
  if (!["PAID", "PARTIALLY_REFUNDED", "REFUNDED"].includes(order.status)) return null;

  const existingInvoice = extractInvoiceFromSnapshot(order.packagePurchase.snapshot);
  if (existingInvoice) return existingInvoice;

  const purchase = order.packagePurchase;
  const snap = (purchase.snapshot && typeof purchase.snapshot === "object"
    ? (purchase.snapshot as Record<string, unknown>)
    : {}) as Record<string, unknown>;

  const paidAt = order.paidAt || order.updatedAt || new Date();
  const issuedAt = new Date();
  const invoiceNumber = buildInvoiceNumber(order.id, paidAt);
  const isSandbox = order.provider === "SANDBOX";
  const sessions = Number(snap.sessions ?? purchase.sessionsTotal ?? 0);
  const sessionsLabel = sessions === 0 ? "Unlimited Sessions" : `${sessions} Sessions`;
  const validityDays = Number(snap.validityDays ?? purchase.package.validityDays ?? 30);

  const pdfData: InvoicePdfData = {
    invoiceNumber,
    issuedAt,
    documentTitle: isSandbox ? "Sandbox Payment Receipt" : "Payment Receipt",
    isSandbox,
    memberName: order.user.name,
    memberEmail: order.user.email,
    trainerName: purchase.package.trainer.user.name,
    packageName: String(snap.name || purchase.package.name),
    category: String(snap.category || purchase.package.category),
    deliveryMode: String(snap.deliveryMode || purchase.package.deliveryMode),
    sessionsLabel,
    validityDays,
    bookingId: order.bookingId || purchase.id,
    purchaseId: purchase.id,
    orderId: order.id,
    providerPaymentId: order.providerPaymentId,
    provider: order.provider,
    paymentStatus: order.status,
    acceptanceStatus:
      purchase.status === "ACTIVE"
        ? "Approved & Active"
        : purchase.status === "REJECTED"
          ? "Declined"
          : "Awaiting Trainer Acceptance",
    paidAt,
    amountMinor: order.amountMinor,
    currency: order.currency || "INR",
  };

  const pdfBytes = generateInvoicePdfBuffer(pdfData);
  const savedFile = await savePrivateFile({
    ownerId: order.user.id,
    bytes: pdfBytes,
    mimeType: "application/pdf",
    fileName: `${invoiceNumber}.pdf`,
    purpose: "invoice",
    visibility: "PRIVATE",
  });

  const invoiceRecord: InvoiceSnapshotRecord = {
    ...pdfData,
    providerPaymentId: pdfData.providerPaymentId ?? null,
    issuedAt: issuedAt.toISOString(),
    paidAt: paidAt.toISOString(),
    invoiceFileId: savedFile.id,
  };

  await prisma.packagePurchase.update({
    where: { id: purchase.id },
    data: {
      snapshot: {
        ...snap,
        invoice: invoiceRecord,
      } as unknown as Prisma.InputJsonValue,
    },
  });

  return invoiceRecord;
}

export async function getAuthorizedInvoicePdf(orderId: string, actorUserId: string, isAdmin: boolean) {
  const order = await prisma.paymentOrder.findUnique({
    where: { id: orderId },
    include: {
      packagePurchase: true,
      enrollment: {
        include: {
          batch: {
            include: {
              program: {
                include: {
                  centre: { select: { ownerId: true } },
                },
              },
            },
          },
        },
      },
      booking: true,
      user: { select: { name: true, email: true } },
    },
  });
  const isFitnessPackage = Boolean(order && order.module === "FITNESS" && order.packagePurchase);
  const isFitnessBooking = Boolean(order && order.module === "FITNESS" && order.booking);
  const isMartial = Boolean(order && order.module === "MARTIAL_ARTS" && order.enrollment);
  const isDoctor = Boolean(order && order.module === "DOCTORS" && order.booking);
  const isGlow = Boolean(order && order.module === "GLOW_SPACE" && order.booking);
  if (!order || (!isFitnessPackage && !isFitnessBooking && !isMartial && !isDoctor && !isGlow)) {
    throw new AppError("Invoice not found.", 404, "NOT_FOUND");
  }
  const isTrainerOwner =
    (order.packagePurchase && order.packagePurchase.trainerUserId === actorUserId) ||
    (order.booking && order.booking.providerId === actorUserId) ||
    (order.enrollment?.batch?.program?.centre?.ownerId === actorUserId);
  if (order.userId !== actorUserId && !isTrainerOwner && !isAdmin) {
    throw new AppError("You do not have permission to access this invoice.", 403, "FORBIDDEN");
  }
  if (!["PAID", "PARTIALLY_REFUNDED", "REFUNDED"].includes(order.status)) {
    throw new AppError("An invoice is only available for paid orders.", 409, "NOT_PAID");
  }

  if (isFitnessBooking && !isFitnessPackage) {
    const invoiceNumber = buildInvoiceNumber(order.id, order.paidAt || new Date());
    const bytes = generateInvoicePdfBuffer({
      invoiceNumber,
      issuedAt: order.paidAt || new Date(),
      paidAt: order.paidAt || new Date(),
      documentTitle: "Fitness Session Payment Receipt",
      isSandbox: order.provider === "SANDBOX",
      providerLabel: order.provider === "RAZORPAY" ? "Razorpay" : "Sandbox",
      provider: order.provider,
      paymentStatus: order.status,
      orderId: order.id,
      purchaseId: order.booking?.id || order.id,
      providerPaymentId: order.providerPaymentId || null,
      memberName: order.user?.name || "Member",
      memberEmail: order.user?.email || "",
      trainerName: "Fitness Coach",
      packageName: order.referenceType.replaceAll("_", " "),
      category: "Fitness Session",
      deliveryMode: order.booking?.mode || "STUDIO",
      sessionsLabel: "1 Session",
      validityDays: 1,
      bookingId: order.booking?.id || order.id,
      acceptanceStatus: order.booking?.status || "CONFIRMED",
      amountMinor: order.amountMinor,
      currency: order.currency,
    });
    return {
      invoice: { invoiceNumber, invoiceFileId: "" } as unknown as InvoiceSnapshotRecord,
      bytes,
      fileName: `${invoiceNumber}.pdf`,
    };
  }

  const invoice = isMartial
    ? await ensureMartialEnrollmentReceipt(order.id)
    : isDoctor
      ? await ensureDoctorAppointmentInvoice(order.id)
      : isGlow
        ? await ensureGlowBookingReceipt(order.id)
        : await ensureFitnessPackageInvoice(order.id);
  if (!invoice) throw new AppError("Invoice not found.", 404, "NOT_FOUND");

  const file = await prisma.uploadedFile.findUnique({ where: { id: invoice.invoiceFileId } });
  let bytes: Buffer;
  if (file) {
    try {
      bytes = await readStoredFile(file.storageKey);
    } catch {
      bytes = generateInvoicePdfBuffer({
        ...invoice,
        issuedAt: new Date(invoice.issuedAt),
        paidAt: new Date(invoice.paidAt),
      });
    }
  } else {
    bytes = generateInvoicePdfBuffer({
      ...invoice,
      issuedAt: new Date(invoice.issuedAt),
      paidAt: new Date(invoice.paidAt),
    });
  }

  return {
    invoice,
    bytes,
    fileName: `${invoice.invoiceNumber}.pdf`,
  };
}

export async function ensureMartialEnrollmentReceipt(orderId: string): Promise<InvoiceSnapshotRecord | null> {
  const order = await prisma.paymentOrder.findUnique({
    where: { id: orderId },
    include: {
      user: { select: { id: true, name: true, email: true } },
      enrollment: {
        include: { batch: { include: { program: { include: { centre: true } } } } },
      },
    },
  });
  if (!order || order.module !== "MARTIAL_ARTS" || !order.enrollment) return null;
  if (!["PAID", "PARTIALLY_REFUNDED", "REFUNDED"].includes(order.status)) return null;
  const snap = (order.enrollment.snapshot && typeof order.enrollment.snapshot === "object"
    ? (order.enrollment.snapshot as Record<string, unknown>)
    : {}) as Record<string, unknown>;
  const existing = extractInvoiceFromSnapshot(snap);
  if (existing) return existing;
  const paidAt = order.paidAt || order.updatedAt || new Date();
  const issuedAt = new Date();
  const invoiceNumber = buildInvoiceNumber(order.id, paidAt);
  const isSandbox = order.provider === "SANDBOX";
  const batch = order.enrollment.batch;
  const pdfData: InvoicePdfData = {
    invoiceNumber,
    issuedAt,
    documentTitle: isSandbox ? "Sandbox Payment Receipt" : "Payment Receipt",
    isSandbox,
    memberName: order.user.name,
    memberEmail: order.user.email,
    trainerName: batch.program.centre.name,
    packageName: batch.name,
    category: batch.program.discipline,
    deliveryMode: batch.trainingMode,
    sessionsLabel: "Initial admission and first monthly tuition",
    validityDays: 30,
    bookingId: order.enrollment.reference || order.enrollment.id,
    purchaseId: order.enrollment.id,
    orderId: order.id,
    providerPaymentId: order.providerPaymentId,
    provider: order.provider,
    paymentStatus: order.status,
    acceptanceStatus: "Enrollment active",
    paidAt,
    amountMinor: order.amountMinor,
    currency: order.currency || "INR",
  };
  const pdfBytes = generateInvoicePdfBuffer(pdfData);
  const savedFile = await savePrivateFile({
    ownerId: order.user.id,
    bytes: pdfBytes,
    mimeType: "application/pdf",
    fileName: `${invoiceNumber}.pdf`,
    purpose: "invoice",
    visibility: "PRIVATE",
  });
  const invoiceRecord: InvoiceSnapshotRecord = {
    ...pdfData,
    providerPaymentId: pdfData.providerPaymentId ?? null,
    issuedAt: issuedAt.toISOString(),
    paidAt: paidAt.toISOString(),
    invoiceFileId: savedFile.id,
  };
  await prisma.enrollment.update({
    where: { id: order.enrollment.id },
    data: { snapshot: { ...snap, invoice: invoiceRecord } as unknown as Prisma.InputJsonValue },
  });
  return invoiceRecord;
}

export async function buildMartialPaymentConfirmationEmail(orderId: string) {
  const invoice = await ensureMartialEnrollmentReceipt(orderId);
  if (!invoice) return null;
  const origin = resolveAppOrigin();
  const rendered = renderBrandedEmail({
    subject: "Payment Successful — Martial Arts Enrollment Receipt",
    moduleName: "Martial Arts",
    heading: "Payment Successful",
    subHeading: `${invoice.packageName} — Receipt ${invoice.invoiceNumber}`,
    greeting: `Hello ${invoice.memberName},`,
    statusLabel: invoice.isSandbox ? "PAID (SANDBOX)" : "PAID",
    statusTone: "success",
    paragraphs: [
      `Your enrollment payment for ${invoice.packageName} at ${invoice.trainerName} has been verified.`,
      "This document is a payment receipt. It is not a tax invoice, because a GST registration is not configured for this transaction.",
      "Renewal billing is not automatic. The one-time admission fee is included only in this initial payment.",
    ],
    infoTitle: "Payment Summary",
    infoItems: [
      { label: "Centre", value: invoice.trainerName },
      { label: "Batch", value: invoice.packageName },
      { label: "Discipline", value: invoice.category },
      { label: "Amount Paid", value: formatPaise(invoice.amountMinor) },
      { label: "Receipt", value: invoice.invoiceNumber },
      { label: "Application", value: invoice.bookingId },
      { label: "Status", value: invoice.paymentStatus },
    ],
    ctaLabel: "Open My Enrollments",
    ctaUrl: `${origin}/centres/my-enrollments`,
    secondaryNote: invoice.isSandbox
      ? "Sandbox test document. No live bank settlement occurred."
      : "Keep this receipt for your records.",
  });
  return { invoice, rendered };
}

function doctorModeLabel(mode: string | null | undefined): string {
  if (mode === "VIDEO") return "Video Consultation";
  if (mode === "AUDIO") return "Audio Consultation";
  if (mode === "CHAT") return "Chat Consultation";
  if (mode === "ONLINE") return "Online Consultation";
  return "In-Person Consultation";
}

function formatIstSlot(startsAt: Date, endsAt: Date): string {
  const dateStr = new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    dateStyle: "medium",
  }).format(startsAt);
  const startStr = new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    hour: "numeric",
    minute: "2-digit",
  }).format(startsAt);
  const endStr = new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    hour: "numeric",
    minute: "2-digit",
  }).format(endsAt);
  return `${dateStr}, ${startStr} - ${endStr}`;
}

export async function ensureDoctorAppointmentInvoice(orderId: string): Promise<InvoiceSnapshotRecord | null> {
  const order = await prisma.paymentOrder.findUnique({
    where: { id: orderId },
    include: {
      user: { select: { id: true, name: true, email: true } },
      booking: {
        include: {
          provider: {
            select: {
              id: true,
              name: true,
              doctorProfile: { select: { specialization: true, clinicName: true, clinicAddress: true, city: true } },
            },
          },
        },
      },
    },
  });

  if (!order || order.module !== "DOCTORS" || !order.booking) return null;
  if (!["PAID", "PARTIALLY_REFUNDED", "REFUNDED"].includes(order.status)) return null;

  const booking = order.booking;
  const paidAt = order.paidAt || order.updatedAt || new Date();
  const issuedAt = new Date();
  const invoiceNumber = buildInvoiceNumber(order.id, paidAt);
  const isSandbox = order.provider === "SANDBOX";
  const isTestMode = isSandbox || (process.env.RAZORPAY_KEY_ID || "").startsWith("rzp_test_");
  const modeText = doctorModeLabel(booking.mode);
  const slotText = formatIstSlot(booking.startsAt, booking.endsAt);
  const durationMin = Math.max(10, Math.round((booking.endsAt.getTime() - booking.startsAt.getTime()) / 60000));
  const specialization = booking.provider.doctorProfile?.specialization || "Women's Health";
  const acceptanceStatus =
    booking.status === "CONFIRMED"
      ? "Appointment Confirmed"
      : booking.status === "PENDING"
        ? "Awaiting Doctor Acceptance"
        : booking.status;

  const pdfData: InvoicePdfData = {
    invoiceNumber,
    issuedAt,
    documentTitle: isTestMode ? "Test Mode Payment Receipt" : "Appointment Payment Receipt",
    isSandbox,
    isTestMode,
    moduleLabel: "Women Doctors",
    providerLabel: "Doctor",
    serviceHeading: "CONSULTATION DESCRIPTION",
    acceptanceLabel: "Appointment Status:",
    footerText: "Fight D Fear - Authorized Payment Receipt for Doctor Consultation",
    memberName: order.user.name,
    memberEmail: order.user.email,
    trainerName: booking.provider.name,
    packageName: `Medical Consultation (${specialization})`,
    category: specialization,
    deliveryMode: modeText,
    sessionsLabel: `${slotText} (${durationMin} min)`,
    validityDays: 1,
    bookingId: booking.id,
    purchaseId: booking.id,
    orderId: order.id,
    providerPaymentId: order.providerPaymentId,
    provider: order.provider,
    paymentStatus: order.status,
    acceptanceStatus,
    paidAt,
    amountMinor: order.amountMinor,
    currency: order.currency || "INR",
  };

  const existingFile = await prisma.uploadedFile.findFirst({
    where: { ownerId: order.user.id, purpose: "doctor-invoice", fileName: `${invoiceNumber}.pdf` },
    orderBy: { createdAt: "desc" },
  });

  if (existingFile) {
    return {
      ...pdfData,
      providerPaymentId: pdfData.providerPaymentId ?? null,
      issuedAt: existingFile.createdAt.toISOString(),
      paidAt: paidAt.toISOString(),
      invoiceFileId: existingFile.id,
    };
  }

  const pdfBytes = generateInvoicePdfBuffer(pdfData);
  const savedFile = await savePrivateFile({
    ownerId: order.user.id,
    bytes: pdfBytes,
    mimeType: "application/pdf",
    fileName: `${invoiceNumber}.pdf`,
    purpose: "doctor-invoice",
    visibility: "PRIVATE",
  });

  return {
    ...pdfData,
    providerPaymentId: pdfData.providerPaymentId ?? null,
    issuedAt: issuedAt.toISOString(),
    paidAt: paidAt.toISOString(),
    invoiceFileId: savedFile.id,
  };
}

export async function buildDoctorPaymentConfirmationEmail(orderId: string) {
  const invoice = await ensureDoctorAppointmentInvoice(orderId);
  if (!invoice) return null;

  const origin = resolveAppOrigin();
  const isConfirmed = invoice.acceptanceStatus === "Appointment Confirmed";
  const rendered = renderBrandedEmail({
    subject: `Payment Successful — Doctor Appointment Receipt (${invoice.invoiceNumber})`,
    moduleName: "Women Doctors",
    heading: "Payment Successful!",
    subHeading: `${invoice.packageName} — Receipt ${invoice.invoiceNumber}`,
    greeting: `Hello ${invoice.memberName},`,
    statusLabel: invoice.isTestMode ? "PAID (TEST MODE)" : "PAID",
    statusTone: "success",
    paragraphs: [
      `Your consultation payment for ${invoice.trainerName} has been verified successfully.`,
      isConfirmed
        ? "Your appointment is confirmed. You can view your appointment details and join or manage your consultation from your dashboard."
        : "Your payment has been received. Your appointment is currently awaiting confirmation from the doctor — you will receive a separate update once accepted.",
    ],
    infoTitle: "Appointment & Payment Summary",
    infoItems: [
      { label: "Doctor", value: invoice.trainerName },
      { label: "Specialization", value: invoice.category },
      { label: "Consultation Mode", value: invoice.deliveryMode },
      { label: "Date & Time", value: invoice.sessionsLabel },
      { label: "Amount Paid", value: formatPaise(invoice.amountMinor) },
      { label: "Transaction Ref", value: invoice.providerPaymentId || invoice.orderId },
      { label: "Appointment Ref", value: invoice.bookingId },
      { label: "Appointment Status", value: invoice.acceptanceStatus },
    ],
    ctaLabel: "View My Appointments",
    ctaUrl: `${origin}/doctors/myAppointments`,
    secondaryNote: `Your PDF receipt (${invoice.invoiceNumber}.pdf) is attached to this email and is also available under Payment History.`,
    securityLines: [
      invoice.isTestMode
        ? "Test Mode payment receipt — no real bank settlement occurred and this is not a tax invoice."
        : "Keep this receipt for your records.",
    ],
  });

  return { invoice, rendered };
}

export async function ensureGlowBookingReceipt(orderId: string): Promise<InvoiceSnapshotRecord | null> {
  const order = await prisma.paymentOrder.findUnique({
    where: { id: orderId },
    include: { user: { select: { id: true, name: true, email: true } }, booking: true },
  });
  if (!order || order.module !== "GLOW_SPACE" || !order.booking) return null;
  if (!["PAID", "PARTIALLY_REFUNDED", "REFUNDED"].includes(order.status)) return null;
  const snap = order.booking.snapshot && typeof order.booking.snapshot === "object" && !Array.isArray(order.booking.snapshot)
    ? (order.booking.snapshot as Record<string, unknown>)
    : {};
  const existing = extractInvoiceFromSnapshot(snap);
  if (existing?.moduleLabel === "Glow Space") return existing;
  const provider = await prisma.user.findUnique({ where: { id: order.booking.providerId }, select: { name: true } });
  const salon = await prisma.salon.findUnique({ where: { ownerId: order.booking.providerId }, select: { name: true } });
  const paidAt = order.paidAt || order.updatedAt || new Date();
  const issuedAt = new Date();
  const invoiceNumber = buildInvoiceNumber(order.id, paidAt);
  const isSandbox = order.provider === "SANDBOX";
  const when = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" }).format(order.booking.startsAt);
  const pdfData: InvoicePdfData = {
    invoiceNumber,
    issuedAt,
    documentTitle: isSandbox ? "Sandbox Payment Receipt" : "Payment Receipt",
    isSandbox,
    memberName: order.user.name,
    memberEmail: order.user.email,
    trainerName: salon?.name || provider?.name || "Glow Space",
    packageName: typeof snap.serviceName === "string" ? snap.serviceName : order.booking.notes || "Glow Space service",
    category: "Glow Space",
    deliveryMode: order.booking.mode || "IN_SALON",
    sessionsLabel: when,
    validityDays: 0,
    bookingId: order.booking.id,
    purchaseId: order.id,
    orderId: order.id,
    providerPaymentId: order.providerPaymentId,
    provider: order.provider,
    paymentStatus: order.status,
    acceptanceStatus: order.booking.status.replaceAll("_", " "),
    paidAt,
    amountMinor: order.amountMinor,
    currency: order.currency || "INR",
    moduleLabel: "Glow Space",
    providerLabel: "Salon",
    serviceHeading: "BEAUTY SERVICE",
    acceptanceLabel: "Appointment Status:",
    footerText: "Fight D Fear - Glow Space sandbox receipt. Not a bank settlement or tax invoice.",
  };
  const pdfBytes = generateInvoicePdfBuffer(pdfData);
  const savedFile = await savePrivateFile({
    ownerId: order.user.id,
    bytes: pdfBytes,
    mimeType: "application/pdf",
    fileName: `${invoiceNumber}.pdf`,
    purpose: "invoice",
    visibility: "PRIVATE",
  });
  const invoiceRecord: InvoiceSnapshotRecord = {
    ...pdfData,
    providerPaymentId: pdfData.providerPaymentId ?? null,
    issuedAt: issuedAt.toISOString(),
    paidAt: paidAt.toISOString(),
    invoiceFileId: savedFile.id,
  };
  await prisma.booking.update({
    where: { id: order.booking.id },
    data: { snapshot: { ...snap, invoice: invoiceRecord } as unknown as Prisma.InputJsonValue },
  });
  return invoiceRecord;
}

export async function buildGlowPaymentConfirmationEmail(orderId: string) {
  const invoice = await ensureGlowBookingReceipt(orderId);
  if (!invoice) return null;
  const origin = resolveAppOrigin();
  const rendered = renderBrandedEmail({
    subject: "Payment Successful — Glow Space Appointment Receipt",
    moduleName: "Glow Space",
    heading: "Payment Successful",
    subHeading: `${invoice.packageName} · ${invoice.invoiceNumber}`,
    greeting: `Hello ${invoice.memberName},`,
    statusLabel: invoice.isSandbox ? "PAID (SANDBOX)" : "PAID",
    statusTone: "success",
    paragraphs: [
      `Your payment to ${invoice.trainerName} for ${invoice.packageName} has been verified.`,
      `Current appointment status: ${invoice.acceptanceStatus}.`,
    ],
    infoTitle: "Appointment & Payment Summary",
    infoItems: [
      { label: "Studio", value: invoice.trainerName },
      { label: "Service", value: invoice.packageName },
      { label: "When", value: invoice.sessionsLabel },
      { label: "Amount Paid", value: formatPaise(invoice.amountMinor) },
      { label: "Payment Reference", value: invoice.providerPaymentId || invoice.orderId },
      { label: "Booking Reference", value: invoice.bookingId },
      { label: "Status", value: invoice.acceptanceStatus },
    ],
    ctaLabel: "View Glow Space Booking",
    ctaUrl: `${origin}/user/bookings`,
    secondaryNote: "The PDF receipt is attached. This is a payment receipt, not a tax invoice, unless tax registration is configured for the platform.",
    securityLines: [
      invoice.isSandbox
        ? "Test-mode receipt. No real bank settlement occurred."
        : "Provider bank payout remains deferred until a settlement is recorded.",
    ],
  });
  return { invoice, rendered };
}

export async function getInvoiceAttachmentForWorker(orderId: string) {
  const invoice =
    (await ensureFitnessPackageInvoice(orderId)) ||
    (await ensureMartialEnrollmentReceipt(orderId)) ||
    (await ensureDoctorAppointmentInvoice(orderId)) ||
    (await ensureGlowBookingReceipt(orderId));
  if (!invoice) return null;
  const file = await prisma.uploadedFile.findUnique({ where: { id: invoice.invoiceFileId } });
  const content = file
    ? await readStoredFile(file.storageKey).catch(() =>
        generateInvoicePdfBuffer({
          ...invoice,
          issuedAt: new Date(invoice.issuedAt),
          paidAt: new Date(invoice.paidAt),
        }),
      )
    : generateInvoicePdfBuffer({
        ...invoice,
        issuedAt: new Date(invoice.issuedAt),
        paidAt: new Date(invoice.paidAt),
      });

  return {
    invoice,
    attachment: {
      filename: `${invoice.invoiceNumber}.pdf`,
      content,
      contentType: "application/pdf",
    },
  };
}

export async function buildPaymentConfirmationEmail(orderId: string) {
  const invoice = await ensureFitnessPackageInvoice(orderId);
  if (!invoice) return null;

  const origin = resolveAppOrigin();
  const rendered = renderBrandedEmail({
    subject: "Payment Successful — Your Fight D Fear Fitness Package Invoice",
    moduleName: "Fitness & Wellness",
    heading: "Payment Successful!",
    subHeading: `${invoice.packageName} — Receipt ${invoice.invoiceNumber}`,
    greeting: `Hello ${invoice.memberName},`,
    statusLabel: invoice.isSandbox ? "PAID (SANDBOX)" : "PAID",
    statusTone: "success",
    paragraphs: [
      `Thank you for purchasing ${invoice.packageName} with Coach ${invoice.trainerName}. Your payment has been verified and recorded.`,
      "Your booking request is currently Awaiting Trainer Acceptance. You will receive a separate confirmation once the coach approves and activates your membership.",
    ],
    infoTitle: "Payment & Membership Summary",
    infoItems: [
      { label: "Package", value: invoice.packageName },
      { label: "Trainer", value: invoice.trainerName },
      { label: "Category & Mode", value: `${invoice.category} · ${invoice.deliveryMode}` },
      { label: "Sessions & Validity", value: `${invoice.sessionsLabel} · ${invoice.validityDays} days` },
      { label: "Amount Paid", value: formatPaise(invoice.amountMinor) },
      { label: "Invoice Number", value: invoice.invoiceNumber },
      { label: "Booking Reference", value: invoice.bookingId },
      { label: "Booking Status", value: invoice.acceptanceStatus },
    ],
    ctaLabel: "View My Fitness Booking",
    ctaUrl: `${origin}/fitness/my-bookings`,
    secondaryNote: `Your PDF invoice (${invoice.invoiceNumber}.pdf) is attached to this email and is also available anytime under Payment History in your Member Portal.`,
    securityLines: [
      invoice.isSandbox
        ? "This transaction was processed in Sandbox test mode (no real bank settlement)."
        : "Keep this receipt for your records.",
      "Do not share attendance QR codes outside the studio.",
    ],
  });

  return {
    invoice,
    rendered,
  };
}

export async function sendPaymentConfirmationEmailNow(orderId: string) {
  const data = await buildPaymentConfirmationEmail(orderId);
  if (!data) return null;
  const att = await getInvoiceAttachmentForWorker(orderId);
  await sendEmail({
    to: data.invoice.memberEmail,
    subject: data.rendered.subject,
    body: data.rendered.text,
    html: data.rendered.html,
    attachments: [
      data.rendered.attachment,
      ...(att ? [att.attachment] : []),
    ],
  });
  return data.invoice;
}
