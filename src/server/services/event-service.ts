import { createHash } from "node:crypto";
import QRCode from "qrcode";
import { AppError } from "@/lib/errors";
import { cancellationDecision } from "@/lib/booking-state";
import {
  computeEventHostCompletion,
  hasSensitiveEventHostChanges,
  isValidHostPhone,
  type EventHostProfessionalData,
} from "@/lib/event-host-profile";
import { validatePincodeForCountry } from "@/lib/locations";
import { pageMeta, pageParams } from "@/lib/pagination";
import { encryptSensitive, maskAccountNumber } from "@/lib/secrets";
import { hmacSha256, signaturesMatch } from "@/lib/signatures";
import { prisma } from "@/server/database/prisma";
import type { EventStatus, Prisma } from "@prisma/client";
import { CACHE_PREFIX, cacheTtl, stableQuery, withCache } from "@/server/redis/cache";
import { invalidateMarketplace } from "@/server/redis/invalidate";
import { enqueue } from "@/server/services/job-service";
import { requireMember } from "@/server/services/booking-service";
import { attachProviderOrder, createPaymentOrder } from "@/server/services/payment-service";
import { parseFee } from "@/server/services/schedule-service";
import { ensureDraft } from "@/server/services/verification-service";
import { notify, notifyAdmins } from "@/server/services/notification-service";
import { audit } from "@/server/services/audit-service";
import { parseIstDateTime, parseIstDateTimeLocal, type eventHostProfileSaveSchema, type eventWizardPayloadSchema } from "@/validations/event-host";
import type { hostProfileSchema } from "@/validations/profiles";
import type { z } from "zod";

export async function listEvents(search: URLSearchParams) {
  return withCache(`${CACHE_PREFIX}:events:list:${stableQuery(search)}`, cacheTtl.list, () => loadEvents(search));
}

async function loadEvents(search: URLSearchParams) {
  const paging = pageParams(search.get("page"));
  const q = search.get("q")?.trim();
  const sort = search.get("sort");
  const where = {
    status: "PUBLISHED" as const,
    endsAt: { gt: new Date() },
    host: { user: { status: "ACTIVE" as const, verificationRequests: { some: { module: "EVENTS" as const, status: "APPROVED" as const } } } },
    ...(search.get("category") ? { category: { equals: search.get("category")!, mode: "insensitive" as const } } : {}),
    ...(search.get("city") ? { venue: { contains: search.get("city")!, mode: "insensitive" as const } } : {}),
    ...(q ? { OR: [{ title: { contains: q, mode: "insensitive" as const } }, { description: { contains: q, mode: "insensitive" as const } }] } : {}),
  };
  const orderBy = sort === "latest" ? { createdAt: "desc" as const } : { startsAt: "asc" as const };
  const [total, items] = await prisma.$transaction([
    prisma.event.count({ where }),
    prisma.event.findMany({
      where,
      include: { tickets: true, host: { include: { user: { select: { name: true, isDemo: true } } } } },
      orderBy,
      skip: paging.skip,
      take: paging.take,
    }),
  ]);
  return { items, ...pageMeta(total, paging.page, paging.pageSize) };
}

export async function getEvent(id: string) {
  return withCache(`${CACHE_PREFIX}:events:profile:${id}`, cacheTtl.profile, () => loadEvent(id));
}

async function loadEvent(id: string) {
  const event = await prisma.event.findFirst({
    where: {
      id,
      status: "PUBLISHED",
      host: { user: { status: "ACTIVE", verificationRequests: { some: { module: "EVENTS", status: "APPROVED" } } } },
    },
    include: { tickets: true, host: { include: { user: { select: { name: true, isDemo: true } } } } },
  });
  if (!event) throw new AppError("Event not found.", 404, "NOT_FOUND");
  return event;
}

export function buildEventTicketToken(registrationId: string, memberId: string): string {
  const secret = process.env.AUTH_SECRET || "fight-d-fear-ticket-secret";
  const sig = hmacSha256(secret, `EVENT_TICKET:${registrationId}:${memberId}`).slice(0, 16);
  return `FDF-${registrationId}-${sig}`;
}

export function formatTicketCode(registrationId: string): string {
  return `TKT-${registrationId.slice(-8).toUpperCase()}`;
}

export async function registerForEvent(member: { id: string; role: string; status: string }, eventId: string, ticketTypeId: string, quantity: number) {
  requireMember(member);
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 5) {
    throw new AppError("Choose between 1 and 5 tickets.", 400, "INVALID_QUANTITY");
  }
  const created = await prisma.$transaction(async (tx) => {
    const event = await tx.event.findUnique({ where: { id: eventId }, include: { host: true } });
    const ticket = await tx.ticketType.findFirst({ where: { id: ticketTypeId, eventId } });
    if (!event || event.status !== "PUBLISHED" || !ticket) throw new AppError("Ticket not found.", 404, "NOT_FOUND");
    if (event.registrationDeadline.getTime() < Date.now()) throw new AppError("Registration is closed.", 409, "REGISTRATION_CLOSED");

    const existingConfirmed = await tx.eventRegistration.findFirst({
      where: { eventId, memberId: member.id, status: "CONFIRMED" },
    });
    if (existingConfirmed) {
      throw new AppError("You are already registered for this event.", 409, "ALREADY_REGISTERED");
    }

    const updated = await tx.ticketType.updateMany({
      where: { id: ticket.id, soldCount: { lte: ticket.capacity - quantity } },
      data: { soldCount: { increment: quantity } },
    });
    if (updated.count !== 1) throw new AppError("Not enough tickets remain.", 409, "SOLD_OUT");
    const amount = ticket.priceMinor * quantity;
    const registration = await tx.eventRegistration.create({
      data: {
        eventId,
        ticketTypeId: ticket.id,
        memberId: member.id,
        quantity,
        amountMinor: amount,
        status: amount > 0 ? "PENDING_PAYMENT" : "CONFIRMED",
      },
    });
    const payment = amount > 0
      ? await createPaymentOrder(tx, {
        userId: member.id,
        module: "EVENTS",
        referenceType: "EVENT_TICKET",
        amountMinor: amount,
        registrationId: registration.id,
      })
      : null;
    return { registration, payment, eventTitle: event.title, hostUserId: event.host.userId };
  });
  if (created.payment) {
    created.payment = await attachProviderOrder(created.payment);
    await invalidateMarketplace("events", eventId);
    return { registration: created.registration, payment: created.payment, ticketToken: null, qrDataUrl: null };
  }

  const event = await prisma.event.findUnique({ where: { id: eventId }, select: { startsAt: true } });
  if (event) {
    await enqueue(
      "REMINDER",
      { kind: "event", registrationId: created.registration.id },
      new Date(event.startsAt.getTime() - 24 * 60 * 60 * 1000),
      { jobId: `reminder-event-${created.registration.id}` },
    ).catch((error) => console.error(`Event reminder was not queued: ${error instanceof Error ? error.message : "unknown error"}`));
  }
  await invalidateMarketplace("events", eventId);

  const ticketToken = buildEventTicketToken(created.registration.id, member.id);
  const qrDataUrl = await QRCode.toDataURL(ticketToken, { margin: 1, width: 240 });
  await notify({
    userId: member.id,
    type: "BOOKING_CONFIRMED",
    title: `Ticket Confirmed: ${created.eventTitle}`,
    body: `Your free registration (${formatTicketCode(created.registration.id)}) is confirmed. View your QR ticket in My Tickets.`,
    href: "/women-events/my-registrations",
  });
  await notify({
    userId: created.hostUserId,
    type: "EVENT_UPDATE",
    title: "New Event Registration",
    body: `A participant registered for "${created.eventTitle}" (${quantity} pass).`,
    href: `/women-events/organizer/registrations?eventId=${eventId}`,
  });

  return { registration: created.registration, payment: null, ticketToken, qrDataUrl };
}

export async function myRegistrations(memberId: string) {
  const rows = await prisma.eventRegistration.findMany({
    where: { memberId },
    include: {
      event: { include: { host: { include: { user: { select: { name: true } } } } } },
      ticketType: true,
      attendance: true,
      paymentOrder: { select: { id: true, status: true, provider: true, providerOrderId: true, providerPaymentId: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  return Promise.all(
    rows.map(async (row) => {
      if (row.status !== "CONFIRMED") {
        return { ...row, ticketCode: formatTicketCode(row.id), ticketToken: null as string | null, qrDataUrl: null as string | null };
      }
      const ticketToken = buildEventTicketToken(row.id, memberId);
      const qrDataUrl = await QRCode.toDataURL(ticketToken, { margin: 1, width: 220 });
      return { ...row, ticketCode: formatTicketCode(row.id), ticketToken, qrDataUrl };
    }),
  );
}

export type ScanTicketResult = {
  outcome: "SUCCESS" | "WARNING" | "ERROR";
  code: "VALID_TICKET" | "ALREADY_USED" | "INVALID_TICKET" | "WRONG_EVENT" | "PAYMENT_NOT_CONFIRMED";
  message: string;
  attendee?: {
    name: string;
    email: string;
    ticketCode: string;
    bookingId: string;
    ticketType: string;
    quantity: number;
    checkedInAt: string;
  };
};

export async function scanEventTicket(hostUserId: string, eventId: string, rawToken: string): Promise<ScanTicketResult> {
  const host = await prisma.eventHostProfile.findUnique({ where: { userId: hostUserId } });
  if (!host) throw new AppError("Host profile not found.", 403, "FORBIDDEN");

  const ownedEvent = await prisma.event.findFirst({ where: { id: eventId, hostId: host.id } });
  if (!ownedEvent) throw new AppError("Event not found or unauthorized.", 403, "FORBIDDEN");

  const trimmed = rawToken.trim();
  const match = /^FDF-([a-zA-Z0-9]+)-([a-f0-9]{16})$/.exec(trimmed);
  if (!match) {
    return { outcome: "ERROR", code: "INVALID_TICKET", message: "ERROR – Invalid Ticket" };
  }

  const [, regId, providedSig] = match;
  const reg = await prisma.eventRegistration.findUnique({
    where: { id: regId },
    include: {
      member: { select: { id: true, name: true, email: true } },
      ticketType: true,
      attendance: true,
    },
  });

  if (!reg) {
    return { outcome: "ERROR", code: "INVALID_TICKET", message: "ERROR – Invalid Ticket" };
  }

  const secret = process.env.AUTH_SECRET || "fight-d-fear-ticket-secret";
  const expectedSig = hmacSha256(secret, `EVENT_TICKET:${reg.id}:${reg.memberId}`).slice(0, 16);
  if (!signaturesMatch(expectedSig, providedSig)) {
    return { outcome: "ERROR", code: "INVALID_TICKET", message: "ERROR – Invalid Ticket" };
  }

  if (reg.eventId !== eventId) {
    return { outcome: "ERROR", code: "WRONG_EVENT", message: "ERROR – Ticket Does Not Belong to This Event" };
  }

  if (reg.status === "CANCELLED") {
    return { outcome: "ERROR", code: "CANCELLED_TICKET" as unknown as "PAYMENT_NOT_CONFIRMED", message: "ERROR – Ticket Cancelled" };
  }

  if (reg.status !== "CONFIRMED") {
    return { outcome: "ERROR", code: "PAYMENT_NOT_CONFIRMED", message: "ERROR – Payment Not Confirmed" };
  }

  if (reg.attendance) {
    return {
      outcome: "WARNING",
      code: "ALREADY_USED",
      message: "WARNING – Ticket Already Used",
      attendee: {
        name: reg.member.name,
        email: reg.member.email,
        ticketCode: formatTicketCode(reg.id),
        bookingId: reg.id,
        ticketType: reg.ticketType.name,
        quantity: reg.quantity,
        checkedInAt: reg.attendance.checkedInAt.toISOString(),
      },
    };
  }

  const tokenHash = createHash("sha256").update(trimmed).digest("hex");
  try {
    const attendance = await prisma.$transaction(async (tx) => {
      const existing = await tx.attendance.findUnique({ where: { registrationId: reg.id } });
      if (existing) return null;
      return tx.attendance.create({
        data: {
          module: "EVENTS",
          memberId: reg.memberId,
          providerId: hostUserId,
          registrationId: reg.id,
          tokenHash,
        },
      });
    });

    if (!attendance) {
      return { outcome: "WARNING", code: "ALREADY_USED", message: "WARNING – Ticket Already Used" };
    }

    await notify({
      userId: reg.memberId,
      type: "BOOKING_CONFIRMED",
      title: "Event Check-in Confirmed",
      body: `Welcome to ${ownedEvent.title}! Ticket ${formatTicketCode(reg.id)} has been checked in.`,
      href: "/women-events/my-registrations",
    });

    return {
      outcome: "SUCCESS",
      code: "VALID_TICKET",
      message: "SUCCESS – Valid Ticket",
      attendee: {
        name: reg.member.name,
        email: reg.member.email,
        ticketCode: formatTicketCode(reg.id),
        bookingId: reg.id,
        ticketType: reg.ticketType.name,
        quantity: reg.quantity,
        checkedInAt: attendance.checkedInAt.toISOString(),
      },
    };
  } catch {
    return { outcome: "WARNING", code: "ALREADY_USED", message: "WARNING – Ticket Already Used" };
  }
}

export async function cancelRegistration(memberId: string, registrationId: string) {
  const registration = await prisma.eventRegistration.findFirst({
    where: { id: registrationId, memberId },
    include: { event: true },
  });
  if (!registration) throw new AppError("Registration not found.", 404, "NOT_FOUND");
  const decision = cancellationDecision(registration.event.startsAt, new Date(), 24);
  if (!decision.allowed || !["CONFIRMED", "PENDING_PAYMENT"].includes(registration.status)) {
    throw new AppError("This registration can no longer be cancelled.", 409, "CANCEL_WINDOW");
  }
  await prisma.$transaction(async (tx) => {
    await tx.eventRegistration.update({ where: { id: registration.id }, data: { status: "CANCELLED" } });
    await tx.ticketType.update({
      where: { id: registration.ticketTypeId },
      data: { soldCount: { decrement: registration.quantity } },
    });
  });
  await notify({ userId: memberId, type: "BOOKING_CANCELLED", title: "Registration cancelled", body: "Your event registration was cancelled.", href: "/women-events/my-registrations" });
  await invalidateMarketplace("events", registration.eventId);
  return { cancelled: true, refundEligible: decision.refundEligible && registration.amountMinor > 0 };
}

export async function getHostOnboardingDraft(userId: string) {
  const [profile, verification, user] = await Promise.all([
    prisma.eventHostProfile.findUnique({ where: { userId } }),
    prisma.verificationRequest.findUnique({
      where: { userId_module: { userId, module: "EVENTS" } },
      include: { documents: { include: { file: true } } },
    }),
    prisma.user.findUnique({
      where: { id: userId },
      select: { name: true, email: true, phone: true },
    }),
  ]);
  const pData = (profile?.professionalData as EventHostProfessionalData | null) ?? null;
  const completion = computeEventHostCompletion(
    pData,
    verification?.documents?.map((d) => ({ kind: d.kind, fileId: d.fileId })),
  );
  return { profile, verification, user, completion };
}

export async function requireApprovedEventHost(userId: string) {
  const [host, verification] = await Promise.all([
    prisma.eventHostProfile.findUnique({ where: { userId }, include: { user: true } }),
    prisma.verificationRequest.findFirst({ where: { userId, module: "EVENTS" } }),
  ]);
  if (!host || !verification || verification.status !== "APPROVED") {
    throw new AppError("Your host profile must be approved by an administrator before accessing this feature.", 403, "NOT_APPROVED");
  }
  return { host, verification };
}

export async function acknowledgeHostApprovalPopup(userId: string) {
  await prisma.eventHostProfile.updateMany({
    where: { userId },
    data: { approvalAcknowledgedAt: new Date() },
  });
  return { acknowledged: true };
}

const HOST_EVENT_STATUSES = new Set<EventStatus>([
  "DRAFT",
  "PENDING_REVIEW",
  "CHANGES_REQUESTED",
  "REJECTED",
  "PUBLISHED",
  "CANCELLED",
  "COMPLETED",
]);

const HOST_EVENT_PAGE_SIZES = new Set([5, 10, 20, 50]);

function hostEventDisplayStatus(status: EventStatus, endsAt: Date, now: Date) {
  if (status === "PUBLISHED" && endsAt.getTime() < now.getTime()) return "COMPLETED";
  return status;
}

function hostEventSort(sort: string | null): Prisma.EventOrderByWithRelationInput[] {
  if (sort === "oldest") return [{ createdAt: "asc" }, { id: "asc" }];
  if (sort === "start_asc") return [{ startsAt: "asc" }, { id: "asc" }];
  if (sort === "start_desc") return [{ startsAt: "desc" }, { id: "desc" }];
  if (sort === "title") return [{ title: "asc" }, { id: "asc" }];
  return [{ createdAt: "desc" }, { id: "desc" }];
}

function completedWhere(now: Date): Prisma.EventWhereInput {
  return {
    OR: [{ status: "COMPLETED" }, { status: "PUBLISHED", endsAt: { lt: now } }],
  };
}

export async function listHostEvents(userId: string, search: URLSearchParams) {
  const { host } = await requireApprovedEventHost(userId);
  const now = new Date();
  const rawPage = Number.parseInt(search.get("page") || "1", 10);
  const requestedPage = Number.isFinite(rawPage) && rawPage > 0 ? rawPage : 1;
  const rawSize = Number.parseInt(search.get("pageSize") || "10", 10);
  const pageSize = HOST_EVENT_PAGE_SIZES.has(rawSize) ? rawSize : 10;
  const tab = search.get("tab") || "all";
  const q = (search.get("q") || "").trim().slice(0, 120);
  const category = (search.get("category") || "").trim();
  const mode = (search.get("mode") || "").trim().toUpperCase();
  const ticket = (search.get("ticket") || "").trim().toUpperCase();
  const statusParam = (search.get("status") || "").trim().toUpperCase();
  const sort = search.get("sort") || "newest";

  const shared: Prisma.EventWhereInput[] = [{ hostId: host.id }];
  if (q) {
    shared.push({
      OR: [
        { title: { contains: q, mode: "insensitive" } },
        { category: { contains: q, mode: "insensitive" } },
      ],
    });
  }
  if (category && category.toLowerCase() !== "all" && category.toLowerCase() !== "all categories") {
    shared.push({ category: { equals: category, mode: "insensitive" } });
  }
  if (mode === "IN_PERSON" || mode === "OFFLINE") shared.push({ mode: { in: ["OFFLINE", "IN_PERSON"] } });
  else if (mode === "ONLINE" || mode === "HYBRID") shared.push({ mode });
  if (ticket === "PAID") shared.push({ tickets: { some: { priceMinor: { gt: 0 } } } });
  if (ticket === "FREE") shared.push({ tickets: { none: { priceMinor: { gt: 0 } } } });

  const statusFilter: Prisma.EventWhereInput[] = [];
  if (tab === "published") statusFilter.push({ status: "PUBLISHED", endsAt: { gte: now } });
  else if (tab === "pending") statusFilter.push({ status: { in: ["PENDING_REVIEW", "CHANGES_REQUESTED"] } });
  else if (tab === "drafts") statusFilter.push({ status: "DRAFT" });
  else if (tab === "completed") statusFilter.push(completedWhere(now));
  else if (tab === "cancelled") statusFilter.push({ status: "CANCELLED" });
  else if (HOST_EVENT_STATUSES.has(statusParam as EventStatus)) {
    if (statusParam === "COMPLETED") statusFilter.push(completedWhere(now));
    else if (statusParam === "PUBLISHED") statusFilter.push({ status: "PUBLISHED", endsAt: { gte: now } });
    else statusFilter.push({ status: statusParam as EventStatus });
  }

  const where: Prisma.EventWhereInput = { AND: [...shared, ...statusFilter] };
  const countBase: Prisma.EventWhereInput = { AND: shared };
  const total = await prisma.event.count({ where });
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const page = Math.min(requestedPage, pageCount);
  const skip = (page - 1) * pageSize;

  const [rows, categories, allCount, publishedCount, pendingCount, draftCount, completedCount, cancelledCount] = await Promise.all([
    prisma.event.findMany({
      where,
      include: { tickets: { select: { priceMinor: true } } },
      orderBy: hostEventSort(sort),
      skip,
      take: pageSize,
    }),
    prisma.event.findMany({
      where: { hostId: host.id },
      distinct: ["category"],
      select: { category: true },
      orderBy: { category: "asc" },
    }),
    prisma.event.count({ where: countBase }),
    prisma.event.count({ where: { AND: [countBase, { status: "PUBLISHED", endsAt: { gte: now } }] } }),
    prisma.event.count({ where: { AND: [countBase, { status: { in: ["PENDING_REVIEW", "CHANGES_REQUESTED"] } }] } }),
    prisma.event.count({ where: { AND: [countBase, { status: "DRAFT" }] } }),
    prisma.event.count({ where: { AND: [countBase, completedWhere(now)] } }),
    prisma.event.count({ where: { AND: [countBase, { status: "CANCELLED" }] } }),
  ]);

  return {
    items: rows.map((event) => {
      const prices = event.tickets.map((ticketRow) => ticketRow.priceMinor);
      const minPriceMinor = prices.length ? Math.min(...prices) : 0;
      const paid = prices.some((price) => price > 0);
      return {
        id: event.id,
        title: event.title,
        category: event.category,
        startsAt: event.startsAt.toISOString(),
        endsAt: event.endsAt.toISOString(),
        mode: event.mode,
        status: event.status,
        displayStatus: hostEventDisplayStatus(event.status, event.endsAt, now),
        coverImage: event.coverImage,
        reviewNote: event.reviewNote,
        ticketType: paid ? "PAID" : "FREE",
        minPriceMinor,
      };
    }),
    categories: categories.map((row) => row.category).filter(Boolean),
    total,
    page,
    pageSize,
    pageCount,
    counts: {
      all: allCount,
      published: publishedCount,
      pending: pendingCount,
      drafts: draftCount,
      completed: completedCount,
      cancelled: cancelledCount,
    },
  };
}

export async function listHostRecentEvents(userId: string, search: URLSearchParams) {
  return listHostEvents(userId, search);
}

export async function listHostNotifications(userId: string, search: URLSearchParams) {
  const rawPage = Number.parseInt(search.get("page") || "1", 10);
  const requestedPage = Number.isFinite(rawPage) && rawPage > 0 ? rawPage : 1;
  const rawSize = Number.parseInt(search.get("pageSize") || "10", 10);
  const pageSize = HOST_EVENT_PAGE_SIZES.has(rawSize) ? rawSize : 10;
  const where = { userId, archivedAt: null };
  const total = await prisma.notification.count({ where });
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const page = Math.min(requestedPage, pageCount);
  const items = await prisma.notification.findMany({
    where,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    skip: (page - 1) * pageSize,
    take: pageSize,
  });
  return { items, total, page, pageSize, pageCount };
}

export async function hostDashboardData(userId: string) {
  const [host, verification, recentNotifications] = await Promise.all([
    prisma.eventHostProfile.findUnique({ where: { userId } }),
    prisma.verificationRequest.findUnique({
      where: { userId_module: { userId, module: "EVENTS" } },
      include: { documents: true },
    }),
    prisma.notification.findMany({
      where: { userId, archivedAt: null },
      orderBy: { createdAt: "desc" },
      take: 40,
    }),
  ]);

  const events = host
    ? await prisma.event.findMany({
      where: { hostId: host.id },
      include: {
        tickets: true,
        registrations: {
          include: {
            member: { select: { name: true, email: true, phone: true } },
            ticketType: true,
            attendance: true,
          },
        },
      },
      orderBy: { updatedAt: "desc" },
    })
    : [];

  const totalBookings = events.reduce((sum, e) => sum + e.registrations.length, 0);
  const totalRevenuePaise = events.reduce(
    (sum, e) => sum + e.registrations.filter((r) => r.status === "CONFIRMED").reduce((rSum, r) => rSum + r.amountMinor, 0),
    0,
  );
  const totalAttendees = events.reduce(
    (sum, e) => sum + e.registrations.filter((r) => r.status === "CONFIRMED").reduce((rSum, r) => rSum + r.quantity, 0),
    0,
  );

  const pData = (host?.professionalData as EventHostProfessionalData | null) ?? null;
  const completion = computeEventHostCompletion(
    pData,
    verification?.documents?.map((d) => ({ kind: d.kind, fileId: d.fileId })),
  );

  const showApprovalPopup = Boolean(
    verification?.status === "APPROVED" && host && !host.approvalAcknowledgedAt,
  );

  return {
    host,
    verification,
    events,
    recentNotifications,
    completion,
    showApprovalPopup,
    stats: {
      totalEvents: events.length,
      publishedEvents: events.filter((e) => e.status === "PUBLISHED").length,
      pendingEvents: events.filter((e) => e.status === "PENDING_REVIEW").length,
      rejectedEvents: events.filter((e) => e.status === "REJECTED").length,
      draftEvents: events.filter((e) => e.status === "DRAFT").length,
      totalBookings,
      totalRevenuePaise,
      totalAttendees,
    },
  };
}

export async function checkInAttendee(actorId: string, registrationId: string) {
  const host = await prisma.eventHostProfile.findUnique({ where: { userId: actorId } });
  if (!host) throw new AppError("Host not found.", 403, "FORBIDDEN");

  const reg = await prisma.eventRegistration.findUnique({
    where: { id: registrationId },
    include: { event: true, attendance: true },
  });
  if (!reg || reg.event.hostId !== host.id) {
    throw new AppError("Registration not found or unauthorized.", 404, "NOT_FOUND");
  }
  if (reg.status !== "CONFIRMED") {
    throw new AppError(`Cannot check in registration with status ${reg.status}.`, 400, "INVALID_STATUS");
  }
  if (reg.attendance) {
    throw new AppError("Attendee has already checked in.", 409, "ALREADY_CHECKED_IN");
  }

  const attendance = await prisma.attendance.create({
    data: {
      module: "EVENTS",
      memberId: reg.memberId,
      providerId: actorId,
      registrationId: reg.id,
      tokenHash: `CHECKIN_${reg.id}_${Date.now()}`,
    },
  });

  await notify({
    userId: reg.memberId,
    type: "BOOKING_CONFIRMED",
    title: "Check-in Confirmed",
    body: `Welcome to ${reg.event.title}! Your attendance is marked.`,
    href: "/women-events/my-registrations",
  });

  return attendance;
}

export async function saveHost(userId: string, input: z.infer<typeof hostProfileSchema>) {
  const host = await prisma.eventHostProfile.upsert({
    where: { userId },
    create: { userId, ...input },
    update: input,
  });
  await ensureDraft(userId, "EVENTS");
  return host;
}

export async function saveHostProfile(userId: string, input: z.infer<typeof eventHostProfileSaveSchema>) {
  const [existingHost, existingVerification] = await Promise.all([
    prisma.eventHostProfile.findUnique({ where: { userId } }),
    prisma.verificationRequest.findUnique({
      where: { userId_module: { userId, module: "EVENTS" } },
      include: { documents: true },
    }),
  ]);

  if (existingVerification?.status === "PENDING_REVIEW") {
    throw new AppError("Your profile is currently under admin review and cannot be edited until review completes.", 409, "PROFILE_LOCKED");
  }

  const prevData = (existingHost?.professionalData as EventHostProfessionalData | null) ?? {};
  const nextData: EventHostProfessionalData = {
    lastSavedStep: input.lastSavedStep ?? prevData.lastSavedStep ?? 0,
    identity: { ...(prevData.identity ?? {}), ...(input.identity ?? {}) },
    location: { ...(prevData.location ?? {}), ...(input.location ?? {}) },
    categories: input.categories ? { selected: input.categories.selected ?? [] } : prevData.categories,
    audience: input.audience ? { ...(prevData.audience ?? {}), ...input.audience } : prevData.audience,
    amenities: input.amenities ? { selected: input.amenities.selected ?? [] } : prevData.amenities,
    schedule: input.schedule ? { ...(prevData.schedule ?? {}), ...input.schedule } : prevData.schedule,
    bio: input.bio ? { ...(prevData.bio ?? {}), ...input.bio } : prevData.bio,
    offering: input.offering ? { ...(prevData.offering ?? {}), ...input.offering } : prevData.offering,
    payout: { ...(prevData.payout ?? {}) },
    visuals: input.visuals ? { ...(prevData.visuals ?? {}), ...input.visuals } : prevData.visuals,
    social: input.social ? { ...(prevData.social ?? {}), ...input.social } : prevData.social,
  };

  // Validate schedule time if provided
  if (nextData.schedule?.openingTime && nextData.schedule?.closingTime) {
    if (nextData.schedule.closingTime <= nextData.schedule.openingTime) {
      throw new AppError("Closing time must be after opening time.", 400, "INVALID_SCHEDULE");
    }
  }

  const countryName = nextData.location?.country || "India";
  if (input.identity?.officialPhone && !isValidHostPhone(input.identity.officialPhone, countryName)) {
    throw new AppError("Enter a valid official phone number for the selected country.", 400, "INVALID_PHONE");
  }
  if (input.identity?.whatsappNumber && input.identity.whatsappNumber.trim() && !isValidHostPhone(input.identity.whatsappNumber, countryName)) {
    throw new AppError("Enter a valid WhatsApp phone number for the selected country.", 400, "INVALID_PHONE");
  }
  if (input.location?.pincode && input.location.pincode.trim() && !validatePincodeForCountry(countryName, input.location.pincode)) {
    throw new AppError(`Enter a valid postal/PIN code for ${countryName}.`, 400, "INVALID_PINCODE");
  }

  // Handle payout encryption & validation
  if (input.payout) {
    const p = input.payout;
    if (p.upiId !== undefined) {
      const cleanUpi = p.upiId.trim();
      if (cleanUpi && !/^[a-zA-Z0-9.\-_]{2,256}@[a-zA-Z]{2,64}$/.test(cleanUpi)) {
        throw new AppError("Enter a valid UPI ID (e.g. name@okhdfcbank).", 400, "INVALID_UPI");
      }
      nextData.payout!.upiId = cleanUpi;
    }
    if (p.accountType !== undefined) nextData.payout!.accountType = p.accountType.trim();
    if (p.accountHolderName !== undefined) nextData.payout!.accountHolderName = p.accountHolderName.trim();
    if (p.bankName !== undefined) nextData.payout!.bankName = p.bankName.trim();
    if (p.branchName !== undefined) nextData.payout!.branchName = p.branchName.trim();

    if (p.ifscCode !== undefined && p.ifscCode.trim()) {
      const cleanIfsc = p.ifscCode.trim().toUpperCase();
      if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(cleanIfsc)) {
        throw new AppError("Enter a valid 11-character IFSC code (e.g. HDFC0001234).", 400, "INVALID_IFSC");
      }
      nextData.payout!.ifscCode = cleanIfsc;
    }

    if (p.accountNumber && p.accountNumber.trim()) {
      const cleanAcc = p.accountNumber.replace(/\s+/g, "");
      if (p.confirmAccountNumber !== undefined && p.confirmAccountNumber.replace(/\s+/g, "") !== cleanAcc) {
        throw new AppError("Account Number and Confirm Account Number do not match.", 400, "ACCOUNT_MISMATCH");
      }
      if (!/^\d{6,20}$/.test(cleanAcc)) {
        throw new AppError("Account number must be between 6 and 20 digits.", 400, "INVALID_ACCOUNT");
      }
      nextData.payout!.accountNumberEncrypted = encryptSensitive(cleanAcc);
      nextData.payout!.accountLast4 = cleanAcc.slice(-4);
      nextData.payout!.accountMasked = maskAccountNumber(cleanAcc);
    }
  }

  const orgName = nextData.identity?.organizationName?.trim() || existingHost?.organization || "";
  const cityName =
    nextData.location?.city === "Other"
      ? nextData.location?.customCity?.trim() || "Other"
      : nextData.location?.city?.trim() || existingHost?.city || "";
  const bioText = nextData.bio?.missionBio?.trim() || existingHost?.bio || "";

  const verificationReq = await ensureDraft(userId, "EVENTS");

  await prisma.$transaction(async (tx) => {
    if (nextData.identity?.fullName?.trim()) {
      await tx.user.update({
        where: { id: userId },
        data: { name: nextData.identity.fullName.trim() },
      });
    }

    await tx.eventHostProfile.upsert({
      where: { userId },
      create: {
        userId,
        organization: orgName,
        city: cityName,
        bio: bioText,
        professionalData: nextData as unknown as Record<string, never>,
      },
      update: {
        organization: orgName,
        city: cityName,
        bio: bioText,
        professionalData: nextData as unknown as Record<string, never>,
      },
    });

    // Sync uploaded document records
    const docPairs: { kind: string; fileId?: string }[] = [
      { kind: "PROFILE_PHOTO", fileId: nextData.visuals?.profilePhotoFileId },
      { kind: "BRAND_LOGO", fileId: nextData.visuals?.brandLogoFileId },
      { kind: "ID_PROOF", fileId: nextData.visuals?.idProofFileId },
    ];
    for (const pair of docPairs) {
      if (pair.fileId) {
        const owned = await tx.uploadedFile.findFirst({ where: { id: pair.fileId, ownerId: userId } });
        if (owned) {
          await tx.verificationDocument.deleteMany({ where: { requestId: verificationReq.id, kind: pair.kind } });
          await tx.verificationDocument.create({
            data: { requestId: verificationReq.id, fileId: owned.id, kind: pair.kind },
          });
        }
      } else if (input.visuals) {
        // If visuals was explicitly passed with empty string, remove that doc link
        if (
          (pair.kind === "PROFILE_PHOTO" && input.visuals.profilePhotoFileId === "") ||
          (pair.kind === "BRAND_LOGO" && input.visuals.brandLogoFileId === "") ||
          (pair.kind === "ID_PROOF" && input.visuals.idProofFileId === "")
        ) {
          await tx.verificationDocument.deleteMany({ where: { requestId: verificationReq.id, kind: pair.kind } });
        }
      }
    }
  });

  const updatedDocs = await prisma.verificationDocument.findMany({
    where: { requestId: verificationReq.id },
    select: { kind: true, fileId: true },
  });
  const completion = computeEventHostCompletion(nextData, updatedDocs);

  // Re-verification check if already APPROVED and sensitive fields changed
  let triggeredReverification = false;
  if (existingVerification?.status === "APPROVED" && hasSensitiveEventHostChanges(prevData, nextData)) {
    triggeredReverification = true;
    await prisma.$transaction([
      prisma.verificationRequest.update({
        where: { id: verificationReq.id },
        data: { status: "PENDING_REVIEW", submittedAt: new Date(), reviewNote: "Profile updated with verification-sensitive changes." },
      }),
      prisma.verificationHistory.create({
        data: {
          requestId: verificationReq.id,
          actorId: userId,
          fromStatus: "APPROVED",
          toStatus: "PENDING_REVIEW",
          note: "Sensitive profile changes triggered re-verification.",
        },
      }),
      prisma.eventHostProfile.update({
        where: { userId },
        data: { approvalAcknowledgedAt: null },
      }),
    ]);
    await notify({
      userId,
      type: "PROFILE_SUBMITTED",
      title: "Re-verification required",
      body: "Your profile changes to identity, location, or credentials require admin re-verification.",
      href: "/women-events/organizer/profile-completion",
    });
    await notifyAdmins({
      type: "PROFILE_SUBMITTED",
      title: "Event Host re-verification required",
      body: `${orgName || "An approved host"} modified verification-sensitive profile details.`,
      href: `/admin/event-host-application/${userId}`,
    });
  } else if (input.submitForVerification) {
    if (!completion.isComplete) {
      throw new AppError(
        `Please complete all mandatory sections before submitting. Missing: ${completion.missingFields.slice(0, 4).join(", ")}`,
        400,
        "INCOMPLETE",
      );
    }
    await prisma.$transaction([
      prisma.verificationRequest.update({
        where: { id: verificationReq.id },
        data: { status: "PENDING_REVIEW", submittedAt: new Date() },
      }),
      prisma.verificationHistory.create({
        data: {
          requestId: verificationReq.id,
          actorId: userId,
          fromStatus: verificationReq.status,
          toStatus: "PENDING_REVIEW",
        },
      }),
    ]);
    await notify({
      userId,
      type: "PROFILE_SUBMITTED",
      title: "Profile submitted for verification",
      body: "Your 11-section organizer profile has been submitted for admin review.",
      href: "/women-events/organizer/dashboard",
    });
    await notifyAdmins({
      type: "PROFILE_SUBMITTED",
      title: "New Event Host profile submitted",
      body: `${orgName || "An event host"} submitted their profile for verification.`,
      href: `/admin/event-host-application/${userId}`,
    });
  }

  return {
    saved: true,
    completion,
    triggeredReverification,
    submitted: Boolean(input.submitForVerification),
  };
}

export async function saveEventWizard(userId: string, input: z.infer<typeof eventWizardPayloadSchema>) {
  const { host } = await requireApprovedEventHost(userId);
  const submit = Boolean(input.submit);

  if (submit) {
    if (!input.title || input.title.trim().length < 3) throw new AppError("Event Name is required.", 400, "INVALID_EVENT");
    if (!input.category) throw new AppError("Category is required.", 400, "INVALID_EVENT");
    const hostPd = (host.professionalData as EventHostProfessionalData | null) ?? null;
    const hostCats = hostPd?.categories?.selected ?? [];
    if (hostCats.length > 0 && !hostCats.includes(input.category)) {
      throw new AppError("Selected category is not in your approved organizer profile categories.", 400, "INVALID_CATEGORY");
    }
    if (!input.organizerType) throw new AppError("Organizer Type is required.", 400, "INVALID_EVENT");
    if (!input.organizerName) throw new AppError("Organizer Name is required.", 400, "INVALID_EVENT");
    if (!input.description || input.description.trim().length < 20) {
      throw new AppError("Event Description must be at least 20 characters.", 400, "INVALID_EVENT");
    }
    if (!input.eventDate || !input.startTime || !input.endTime) {
      throw new AppError("Event Date, Start Time, and End Time are required.", 400, "INVALID_DATE");
    }
    const contact = (input.contactInfo || "").trim();
    const isPhone = /^\d{10}$/.test(contact);
    const isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact);
    if (!isPhone && !isEmail) {
      throw new AppError("Contact Info must be a valid 10-digit phone number or email address.", 400, "INVALID_CONTACT");
    }
    if (input.mode === "ONLINE" && !(input.meetingLink || "").trim()) {
      throw new AppError("Virtual meeting link is required for Online events.", 400, "INVALID_LOCATION");
    }
    if ((input.mode === "OFFLINE" || input.mode === "HYBRID") && (!(input.streetAddress || "").trim() || !(input.city || "").trim() || !(input.state || "").trim())) {
      throw new AppError("Street address, State/UT, and City/District are required for Offline/Hybrid events.", 400, "INVALID_LOCATION");
    }
    if (input.mode === "HYBRID" && !(input.meetingLink || "").trim()) {
      throw new AppError("Virtual meeting link is required for Hybrid events.", 400, "INVALID_LOCATION");
    }
  }

  const fallbackDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const effectiveStartDate = input.eventDate || fallbackDate;
  const effectiveEndDate = input.endDate || effectiveStartDate;
  const startsAt = parseIstDateTime(effectiveStartDate, input.startTime || "10:00") ?? new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  const endsAt = parseIstDateTime(effectiveEndDate, input.endTime || "12:00") ?? new Date(startsAt.getTime() + 2 * 60 * 60 * 1000);
  const regDeadline = input.registrationCloses
    ? parseIstDateTimeLocal(input.registrationCloses) ?? startsAt
    : startsAt;

  if (submit) {
    const now = new Date();
    if (startsAt.getTime() < now.getTime()) {
      throw new AppError("Event date/time cannot be in the past (Asia/Kolkata).", 400, "PAST_DATE");
    }
    if (endsAt <= startsAt) {
      throw new AppError("End date/time cannot precede start date/time.", 400, "INVALID_SLOT");
    }
    if (regDeadline.getTime() < now.getTime()) {
      throw new AppError("Registration closing cannot be in the past.", 400, "PAST_DEADLINE");
    }
    if (regDeadline > startsAt) {
      throw new AppError("Registration closing cannot be after the event start.", 400, "INVALID_DEADLINE");
    }
  }

  const cityLabel = input.city === "Other" ? input.customCity || "Other" : input.city;
  const venueSummary =
    input.mode === "ONLINE"
      ? "Online Event"
      : [input.streetAddress, input.area, cityLabel, input.state, input.pincode].filter(Boolean).join(", ");

  const priceInr = input.entryFeeType === "PAID" ? Math.max(0, Number(input.ticketPriceInr || 0)) : 0;
  const priceMinor = Math.round(priceInr * 100);
  const capacity =
    input.maxParticipants !== null && input.maxParticipants !== undefined && String(input.maxParticipants).trim() !== ""
      ? Math.max(1, Number(input.maxParticipants))
      : 999999;

  const coverImage = input.bannerFileId ? `/api/files/${input.bannerFileId}` : null;

  const detailsJson = {
    currentStep: input.currentStep ?? 1,
    organizerType: input.organizerType,
    eventDate: input.eventDate,
    startTime: input.startTime,
    endDate: input.endDate,
    endTime: input.endTime,
    registrationCloses: input.registrationCloses,
    virtualInstructions: input.virtualInstructions,
    streetAddress: input.streetAddress,
    country: input.country,
    state: input.state,
    city: input.city,
    customCity: input.customCity,
    pincode: input.pincode,
    area: input.area,
    googleMapsUrl: input.googleMapsUrl,
    latitude: input.latitude ?? null,
    longitude: input.longitude ?? null,
    entryFeeType: input.entryFeeType,
    ticketPriceInr: String(priceInr),
    boothFeeInr: String(Number(input.boothFeeInr || 0)),
    maxParticipants: input.maxParticipants ?? "",
    refundPolicy: input.refundPolicy,
    ageRestriction: input.ageRestriction,
    whatToBring: input.whatToBring,
    participantRequirements: input.participantRequirements,
    contactInfo: input.contactInfo,
    bannerFileId: input.bannerFileId,
  };

  const data = {
    title: input.title || "Untitled Draft Event",
    category: input.category || "Women Empowerment",
    description: input.description || "",
    organizerName: input.organizerName || host.organization || host.user.name,
    startsAt,
    endsAt,
    mode: input.mode || "OFFLINE",
    venue: venueSummary || null,
    meetingLink: input.meetingLink || null,
    registrationDeadline: regDeadline,
    cancellationPolicy: input.cancellationPolicy || "Standard cancellation policy applies.",
    coverImage,
    detailsJson: detailsJson as unknown as Record<string, never>,
    status: submit ? ("PUBLISHED" as const) : ("DRAFT" as const),
  };

  let event;
  if (input.id) {
    const owned = await prisma.event.findFirst({ where: { id: input.id, hostId: host.id } });
    if (!owned) throw new AppError("Event not found.", 404, "NOT_FOUND");
    if (owned.status === "PUBLISHED") {
      throw new AppError("Published events cannot be edited directly.", 409, "INVALID_STATE");
    }
    event = await prisma.event.update({ where: { id: owned.id }, data });
  } else {
    event = await prisma.event.create({ data: { ...data, hostId: host.id } });
  }

  await prisma.ticketType.deleteMany({ where: { eventId: event.id, registrations: { none: {} } } });
  const existingTickets = await prisma.ticketType.count({ where: { eventId: event.id } });
  if (existingTickets === 0) {
    await prisma.ticketType.create({
      data: {
        eventId: event.id,
        name: input.entryFeeType === "PAID" ? "Standard Pass" : "Free Entry Pass",
        priceMinor,
        capacity,
      },
    });
  }

  if (submit) {
    await notify({
      userId,
      type: "EVENT_UPDATE",
      title: "Event Published",
      body: `"${event.title}" is now published and live on Women Events.`,
      href: `/women-events/${event.id}`,
    });
  }

  return prisma.event.findUnique({ where: { id: event.id }, include: { tickets: true } });
}

export async function deleteDraftEvent(userId: string, eventId: string) {
  const { host } = await requireApprovedEventHost(userId);
  const event = await prisma.event.findFirst({ where: { id: eventId, hostId: host.id } });
  if (!event) throw new AppError("Draft event not found.", 404, "NOT_FOUND");
  if (event.status !== "DRAFT") {
    throw new AppError("Only draft events can be deleted.", 409, "INVALID_STATE");
  }
  await prisma.event.delete({ where: { id: event.id } });
  return { deleted: true };
}

export async function getHostEvent(userId: string, eventId: string) {
  const { host } = await requireApprovedEventHost(userId);
  const event = await prisma.event.findFirst({
    where: { id: eventId, hostId: host.id },
    include: { tickets: true, registrations: { include: { member: { select: { name: true, email: true } }, ticketType: true } } },
  });
  if (!event) throw new AppError("Event not found.", 404, "NOT_FOUND");
  return event;
}

export async function saveEvent(userId: string, input: {
  id?: string;
  title: string;
  category: string;
  description: string;
  organizerName: string;
  startsAt: string;
  endsAt: string;
  mode: string;
  venue?: string;
  meetingLink?: string;
  registrationDeadline: string;
  cancellationPolicy: string;
  tickets: { name: string; price: string; capacity: number }[];
  submit?: boolean;
}) {
  const host = await prisma.eventHostProfile.findUnique({ where: { userId }, include: { user: true } });
  const approved = await prisma.verificationRequest.findFirst({ where: { userId, module: "EVENTS", status: "APPROVED" } });
  if (!host || !approved) throw new AppError("Your host profile must be approved before you create an event.", 403, "NOT_APPROVED");
  const data = {
    title: input.title,
    category: input.category,
    description: input.description,
    organizerName: input.organizerName,
    startsAt: new Date(input.startsAt),
    endsAt: new Date(input.endsAt),
    mode: input.mode,
    venue: input.venue,
    meetingLink: input.meetingLink,
    registrationDeadline: new Date(input.registrationDeadline),
    cancellationPolicy: input.cancellationPolicy,
    status: input.submit ? "PUBLISHED" as const : "DRAFT" as const,
  };
  if (data.endsAt <= data.startsAt) throw new AppError("The event end must be after the start.", 400, "INVALID_SLOT");
  let event;
  if (input.id) {
    const owned = await prisma.event.findFirst({ where: { id: input.id, hostId: host.id } });
    if (!owned) throw new AppError("Event not found.", 404, "NOT_FOUND");
    if (owned.status === "PUBLISHED") throw new AppError("Published events must be reviewed again before major edits. Duplicate it as a draft instead.", 409, "INVALID_STATE");
    event = await prisma.event.update({ where: { id: owned.id }, data });
  } else {
    event = await prisma.event.create({ data: { ...data, hostId: host.id } });
  }
  if (!input.id || input.tickets.length) {
    await prisma.ticketType.deleteMany({ where: { eventId: event.id, registrations: { none: {} } } });
    for (const ticket of input.tickets) {
      await prisma.ticketType.create({
        data: { eventId: event.id, name: ticket.name, priceMinor: parseFee(ticket.price), capacity: ticket.capacity },
      });
    }
  }
  if (input.submit) {
    await notify({
      userId,
      type: "EVENT_UPDATE",
      title: "Event Published",
      body: `"${event.title}" is now live on Women Events.`,
      href: `/women-events/${event.id}`,
    });
  }
  return prisma.event.findUnique({ where: { id: event.id }, include: { tickets: true } });
}

export async function reviewEvent(actorId: string, eventId: string, decision: "PUBLISHED" | "REJECTED" | "CHANGES_REQUESTED", note?: string) {
  const event = await prisma.event.findUnique({ where: { id: eventId }, include: { host: true } });
  if (!event) throw new AppError("Event not found.", 404, "NOT_FOUND");
  if ((decision === "REJECTED" || decision === "CHANGES_REQUESTED") && (!note || note.trim().length < 3)) {
    throw new AppError("A rejection reason is mandatory.", 400, "NOTE_REQUIRED");
  }
  const status = decision === "CHANGES_REQUESTED" ? "CHANGES_REQUESTED" : decision === "REJECTED" ? "REJECTED" : "PUBLISHED";
  const updated = await prisma.event.update({ where: { id: event.id }, data: { status, reviewNote: note?.trim() || null } });
  await audit({ actorId, action: `EVENT_${status}`, resourceType: "Event", resourceId: event.id, reason: note?.trim() });
  await notify({
    userId: event.host.userId,
    type: decision === "PUBLISHED" ? "APPROVED" : "REJECTED",
    title: decision === "PUBLISHED" ? `Event Approved: ${event.title}` : `Event Rejected: ${event.title}`,
    body: decision === "PUBLISHED"
      ? `"${event.title}" is now approved and live on Fight D Fear.`
      : note?.trim() || "Your event was not approved.",
    href: "/women-events/organizer/events",
  });
  await invalidateMarketplace("events", event.id);
  return updated;
}
