import { AppError } from "@/lib/errors";
import { cancellationDecision } from "@/lib/booking-state";
import { pageMeta, pageParams } from "@/lib/pagination";
import { prisma } from "@/server/database/prisma";
import { CACHE_PREFIX, cacheTtl, stableQuery, withCache } from "@/server/redis/cache";
import { invalidateMarketplace } from "@/server/redis/invalidate";
import { enqueue } from "@/server/services/job-service";
import { requireMember } from "@/server/services/booking-service";
import { attachProviderOrder, createPaymentOrder } from "@/server/services/payment-service";
import { parseFee } from "@/server/services/schedule-service";
import { ensureDraft } from "@/server/services/verification-service";
import { notify } from "@/server/services/notification-service";
import type { hostProfileSchema } from "@/validations/profiles";
import type { z } from "zod";

export async function listEvents(search: URLSearchParams) {
  return withCache(`${CACHE_PREFIX}:events:list:${stableQuery(search)}`, cacheTtl.list, () => loadEvents(search));
}

async function loadEvents(search: URLSearchParams) {
  const paging = pageParams(search.get("page"));
  const q = search.get("q")?.trim();
  const where = {
    status: "PUBLISHED" as const,
    endsAt: { gt: new Date() },
    host: { user: { status: "ACTIVE" as const, verificationRequests: { some: { module: "EVENTS" as const, status: "APPROVED" as const } } } },
    ...(search.get("category") ? { category: { equals: search.get("category")!, mode: "insensitive" as const } } : {}),
    ...(search.get("city") ? { venue: { contains: search.get("city")!, mode: "insensitive" as const } } : {}),
    ...(q ? { OR: [{ title: { contains: q, mode: "insensitive" as const } }, { description: { contains: q, mode: "insensitive" as const } }] } : {}),
  };
  const [total, items] = await prisma.$transaction([
    prisma.event.count({ where }),
    prisma.event.findMany({
      where,
      include: { tickets: true, host: { include: { user: { select: { name: true, isDemo: true } } } } },
      orderBy: { startsAt: "asc" },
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
    return { registration, payment };
  });
  if (created.payment) created.payment = await attachProviderOrder(created.payment);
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
  return created;
}

export async function myRegistrations(memberId: string) {
  return prisma.eventRegistration.findMany({
    where: { memberId },
    include: { event: true, ticketType: true },
    orderBy: { createdAt: "desc" },
  });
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
  return { profile, verification, user };
}

export async function hostDashboardData(userId: string) {
  const host = await prisma.eventHostProfile.findUnique({ where: { userId } });
  if (!host) throw new AppError("Host profile not found.", 404, "NOT_FOUND");

  const [events, verification] = await Promise.all([
    prisma.event.findMany({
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
      orderBy: { startsAt: "desc" },
    }),
    prisma.verificationRequest.findUnique({
      where: { userId_module: { userId, module: "EVENTS" } },
    }),
  ]);

  const totalBookings = events.reduce((sum, e) => sum + e.registrations.length, 0);
  const totalRevenuePaise = events.reduce(
    (sum, e) => sum + e.registrations.filter((r) => r.status === "CONFIRMED").reduce((rSum, r) => rSum + r.amountMinor, 0),
    0
  );
  const totalAttendees = events.reduce(
    (sum, e) => sum + e.registrations.filter((r) => r.attendance !== null).length,
    0
  );

  return {
    host,
    verification,
    events,
    stats: {
      totalEvents: events.length,
      publishedEvents: events.filter((e) => e.status === "PUBLISHED").length,
      pendingEvents: events.filter((e) => e.status === "PENDING_REVIEW").length,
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
    status: input.submit ? "PENDING_REVIEW" as const : "DRAFT" as const,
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
  return prisma.event.findUnique({ where: { id: event.id }, include: { tickets: true } });
}

export async function reviewEvent(actorId: string, eventId: string, decision: "PUBLISHED" | "REJECTED" | "CHANGES_REQUESTED", note?: string) {
  const event = await prisma.event.findUnique({ where: { id: eventId }, include: { host: true } });
  if (!event) throw new AppError("Event not found.", 404, "NOT_FOUND");
  const status = decision === "CHANGES_REQUESTED" ? "CHANGES_REQUESTED" : decision === "REJECTED" ? "REJECTED" : "PUBLISHED";
  const updated = await prisma.event.update({ where: { id: event.id }, data: { status, reviewNote: note } });
  await notify({
    userId: event.host.userId,
    type: decision === "PUBLISHED" ? "APPROVED" : "REJECTED",
    title: `Event ${status.replaceAll("_", " ").toLowerCase()}`,
    body: note || "Your event review status changed.",
    href: "/women-events/organizer/dashboard",
  });
  await invalidateMarketplace("events", event.id);
  return updated;
}
