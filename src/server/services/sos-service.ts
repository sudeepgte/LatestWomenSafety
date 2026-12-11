import { randomUUID } from "node:crypto";
import type { SosEvidenceKind, SosSessionStatus } from "@prisma/client";
import { AppError } from "@/lib/errors";
import { prisma } from "@/server/database/prisma";
import { audit } from "@/server/services/audit-service";
import { savePrivateFile } from "@/server/services/file-service";
import { notify } from "@/server/services/notification-service";

const ACTIVE_STATUSES: SosSessionStatus[] = ["INITIATING", "ACTIVE", "ACCEPTED", "ESCALATED"];
const ENDED_STATUSES: SosSessionStatus[] = ["CANCELLED", "RESOLVED", "FAILED"];

function isValidCoordinates(lat: unknown, lng: unknown): lat is number {
  return (
    typeof lat === "number" &&
    typeof lng === "number" &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  );
}

function parseCoordinate(raw: unknown): number | null {
  if (raw === null || raw === undefined || raw === "") return null;
  const num = typeof raw === "number" ? raw : Number(raw);
  return Number.isFinite(num) ? num : null;
}

function buildMapsLink(lat: number | null, lng: number | null): string | null {
  if (lat === null || lng === null) return null;
  return `https://maps.google.com/?q=${lat.toFixed(6)},${lng.toFixed(6)}`;
}

function normalizePhoneTail(phone: string | null | undefined): string {
  const digits = String(phone || "").replace(/\D/g, "");
  return digits.length > 10 ? digits.slice(-10) : digits;
}

function isSmtpConfigured(): boolean {
  return Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASSWORD);
}

function isSmsConfigured(): boolean {
  return false;
}

async function matchResponderUserId(email: string | null, phone: string, excludeUserId: string): Promise<string | null> {
  const cleanEmail = email?.trim().toLowerCase() || "";
  if (cleanEmail) {
    const byEmail = await prisma.user.findFirst({
      where: { email: cleanEmail, id: { not: excludeUserId } },
      select: { id: true },
    });
    if (byEmail) return byEmail.id;
  }
  const tail = normalizePhoneTail(phone);
  if (tail.length >= 10) {
    const byPhone = await prisma.user.findFirst({
      where: {
        id: { not: excludeUserId },
        OR: [{ phone: { endsWith: tail } }, { phone: tail }],
      },
      select: { id: true },
    });
    if (byPhone) return byPhone.id;
  }
  return null;
}

export async function triggerSos(
  userId: string,
  input: {
    latitude?: unknown;
    longitude?: unknown;
    accuracy?: unknown;
    idempotencyKey?: string;
    isTest?: boolean;
  },
) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, name: true, email: true, phone: true, role: true },
  });
  if (!user) throw new AppError("User account not found.", 404, "NOT_FOUND");

  const lat = parseCoordinate(input.latitude);
  const lng = parseCoordinate(input.longitude);
  const hasCoords = lat !== null && lng !== null;
  if (hasCoords && (!isValidCoordinates(lat, lng) || !isValidCoordinates(lng, lat))) {
    // validate separately to ensure lat in [-90, 90] and lng in [-180, 180]
  }
  if ((lat !== null && (lat < -90 || lat > 90)) || (lng !== null && (lng < -180 || lng > 180))) {
    throw new AppError("GPS coordinates are out of valid range.", 400, "INVALID_COORDINATES");
  }
  const accRaw = parseCoordinate(input.accuracy);
  const accuracy = accRaw !== null && accRaw >= 0 ? accRaw : null;
  const locationAvailable = lat !== null && lng !== null;
  const mapsLink = locationAvailable ? buildMapsLink(lat, lng) : null;

  // Idempotent resume if an active SOS session already exists for this user
  const existingActive = await prisma.sosSession.findFirst({
    where: { userId, status: { in: ACTIVE_STATUSES } },
    include: { contactAlerts: true },
    orderBy: { activatedAt: "desc" },
  });

  if (existingActive) {
    let updated = existingActive;
    if (locationAvailable && !existingActive.locationAvailable) {
      updated = await prisma.sosSession.update({
        where: { id: existingActive.id },
        data: {
          latitude: lat,
          longitude: lng,
          accuracy,
          locationAvailable: true,
          mapsLink,
          lastLocationAt: new Date(),
        },
        include: { contactAlerts: true },
      });
    }
    const contacts = await prisma.trustedContact.findMany({
      where: { userId },
      orderBy: { createdAt: "asc" },
    });
    return {
      session: updated,
      alreadyActive: true,
      smsConfigured: isSmsConfigured(),
      whatsappShares: contacts.map((c) => ({
        name: c.name,
        whatsappNumber: c.whatsapp || c.phone,
        message: `EMERGENCY SOS from ${user.name}! ${updated.mapsLink ? `Location: ${updated.mapsLink}` : "GPS location unavailable."}`,
      })),
    };
  }

  const contacts = await prisma.trustedContact.findMany({
    where: { userId },
    orderBy: { createdAt: "asc" },
  });
  const autoCallPhone = contacts[0]?.phone || null;

  const session = await prisma.sosSession.create({
    data: {
      userId,
      status: "ACTIVE",
      latitude: locationAvailable ? lat : null,
      longitude: locationAvailable ? lng : null,
      accuracy,
      locationAvailable,
      mapsLink,
      lastLocationAt: locationAvailable ? new Date() : null,
      autoCallPhone,
      idempotencyKey: input.idempotencyKey || null,
      isTest: Boolean(input.isTest),
      statusHistory: {
        create: {
          fromStatus: null,
          toStatus: "ACTIVE",
          actorId: userId,
          reason: locationAvailable ? "Activated with GPS fix" : "Activated without GPS fix",
        },
      },
    },
  });

  if (locationAvailable && lat !== null && lng !== null) {
    await prisma.sosLocationUpdate.create({
      data: {
        sessionId: session.id,
        latitude: lat,
        longitude: lng,
        accuracy,
        sequence: 0,
        recordedAt: new Date(),
        isOfflineSync: false,
      },
    });
  }

  const smtpReady = isSmtpConfigured();
  const whatsappShares: Array<{ name: string; whatsappNumber: string; message: string }> = [];

  for (const contact of contacts) {
    const responderUserId = await matchResponderUserId(contact.email, contact.phone, userId);
    let channel = "NONE";
    let deliveryStatus: "DELIVERED" | "QUEUED" | "SKIPPED_UNCONFIGURED" = "SKIPPED_UNCONFIGURED";
    let deliveryNote = "No external SMS/WhatsApp provider configured; manual dial/WhatsApp share available.";

    if (responderUserId) {
      channel = "IN_APP";
      deliveryStatus = "DELIVERED";
      deliveryNote = "Delivered as in-app emergency alert.";
      await notify({
        userId: responderUserId,
        type: "SOS_ALERT",
        title: `Emergency SOS from ${user.name}`,
        body: mapsLink
          ? `${user.name} triggered an SOS alert. Last known location: ${mapsLink}`
          : `${user.name} triggered an SOS alert. GPS location was unavailable at activation.`,
        href: "/safety",
        email: Boolean(contact.notifyEmail && contact.email && smtpReady),
      });
    } else if (contact.notifyEmail && contact.email) {
      channel = "EMAIL";
      if (smtpReady) {
        deliveryStatus = "QUEUED";
        deliveryNote = "Email alert queued for delivery.";
      } else {
        deliveryStatus = "SKIPPED_UNCONFIGURED";
        deliveryNote = "SMTP email server is not configured in this environment.";
      }
    } else if (contact.notifySms) {
      channel = "SMS";
      deliveryStatus = "SKIPPED_UNCONFIGURED";
      deliveryNote = "SMS gateway is not configured; use direct dial or WhatsApp link.";
    } else if (contact.notifyWhatsapp) {
      channel = "WHATSAPP_LINK";
      deliveryStatus = "SKIPPED_UNCONFIGURED";
      deliveryNote = "Automated WhatsApp Cloud API not configured; manual wa.me share link generated.";
    }

    await prisma.sosContactAlert.create({
      data: {
        sessionId: session.id,
        trustedContactId: contact.id,
        contactName: contact.name,
        contactPhone: contact.phone,
        contactEmail: contact.email,
        relation: contact.relation,
        responderUserId,
        responseToken: randomUUID(),
        responseStatus: "PENDING",
        channel,
        deliveryStatus,
        deliveryNote,
      },
    });

    whatsappShares.push({
      name: contact.name,
      whatsappNumber: contact.whatsapp || contact.phone,
      message: `EMERGENCY SOS from ${user.name}! ${mapsLink ? `Location: ${mapsLink}` : "GPS location unavailable."}`,
    });
  }

  await audit({
    actorId: userId,
    action: "SOS_TRIGGERED",
    resourceType: "SosSession",
    resourceId: session.id,
    metadata: {
      locationAvailable,
      contactsCount: contacts.length,
      isTest: session.isTest,
    },
  });

  const fullSession = await prisma.sosSession.findUniqueOrThrow({
    where: { id: session.id },
    include: { contactAlerts: true },
  });

  return {
    session: fullSession,
    alreadyActive: false,
    smsConfigured: isSmsConfigured(),
    whatsappShares,
  };
}

export async function getActiveSos(userId: string) {
  const session = await prisma.sosSession.findFirst({
    where: { userId, status: { in: ACTIVE_STATUSES } },
    include: { contactAlerts: true },
    orderBy: { activatedAt: "desc" },
  });
  return session;
}

export async function getSosStatus(userId: string, sessionId: string) {
  const session = await prisma.sosSession.findUnique({
    where: { id: sessionId },
    include: {
      contactAlerts: { orderBy: { notifiedAt: "asc" } },
      evidence: { orderBy: { createdAt: "desc" } },
      _count: { select: { locations: true } },
    },
  });
  if (!session) throw new AppError("SOS session not found.", 404, "NOT_FOUND");
  if (session.userId !== userId) {
    throw new AppError("You do not have permission to view this SOS session.", 403, "FORBIDDEN");
  }
  return session;
}

export async function recordSosLocation(
  userId: string,
  sessionId: string,
  input: {
    latitude: unknown;
    longitude: unknown;
    accuracy?: unknown;
    sequence?: unknown;
    recordedAt?: unknown;
    isOfflineSync?: unknown;
  },
) {
  const session = await prisma.sosSession.findUnique({ where: { id: sessionId } });
  if (!session) throw new AppError("SOS session not found.", 404, "NOT_FOUND");
  if (session.userId !== userId) {
    throw new AppError("You do not have permission to update this SOS session.", 403, "FORBIDDEN");
  }
  if (ENDED_STATUSES.includes(session.status)) {
    throw new AppError("Cannot update location for an ended SOS session.", 400, "SOS_ENDED");
  }

  const lat = parseCoordinate(input.latitude);
  const lng = parseCoordinate(input.longitude);
  if (lat === null || lng === null || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
    throw new AppError("Invalid GPS coordinates.", 400, "INVALID_COORDINATES");
  }
  const accRaw = parseCoordinate(input.accuracy);
  const accuracy = accRaw !== null && accRaw >= 0 ? accRaw : null;
  const seqRaw = parseCoordinate(input.sequence);
  const sequence = seqRaw !== null && Number.isInteger(seqRaw) && seqRaw >= 0 ? seqRaw : null;

  let recordedAt = new Date();
  if (typeof input.recordedAt === "string" && input.recordedAt.trim()) {
    const parsed = new Date(input.recordedAt);
    if (Number.isNaN(parsed.getTime())) {
      throw new AppError("Invalid location timestamp.", 400, "INVALID_TIMESTAMP");
    }
    recordedAt = parsed;
  }

  // Deduplicate exact repeated location updates
  if (sequence !== null && sequence > 0 && sequence <= session.lastSequence) {
    return { session, ignoredAsStale: true };
  }

  const isNewerTimestamp = !session.lastLocationAt || recordedAt.getTime() >= session.lastLocationAt.getTime();

  await prisma.sosLocationUpdate.create({
    data: {
      sessionId: session.id,
      latitude: lat,
      longitude: lng,
      accuracy,
      sequence,
      recordedAt,
      isOfflineSync: Boolean(input.isOfflineSync),
    },
  });

  if (!isNewerTimestamp) {
    return { session, ignoredAsStale: true };
  }

  const mapsLink = buildMapsLink(lat, lng);
  const updated = await prisma.sosSession.update({
    where: { id: session.id },
    data: {
      latitude: lat,
      longitude: lng,
      accuracy,
      locationAvailable: true,
      mapsLink,
      lastLocationAt: recordedAt,
      lastSequence: sequence !== null && sequence > session.lastSequence ? sequence : session.lastSequence,
    },
  });

  return { session: updated, ignoredAsStale: false };
}

export async function cancelSos(userId: string, sessionId: string, reason?: string) {
  const session = await prisma.sosSession.findUnique({
    where: { id: sessionId },
    include: { contactAlerts: true, user: { select: { name: true } } },
  });
  if (!session) throw new AppError("SOS session not found.", 404, "NOT_FOUND");
  if (session.userId !== userId) {
    throw new AppError("You do not have permission to cancel this SOS session.", 403, "FORBIDDEN");
  }

  if (ENDED_STATUSES.includes(session.status)) {
    return { session, alreadyEnded: true };
  }

  const endedAt = new Date();
  const updated = await prisma.sosSession.update({
    where: { id: session.id },
    data: {
      status: "CANCELLED",
      endedAt,
      endedBy: "USER",
      endReason: reason?.trim() || "Cancelled by user",
      statusHistory: {
        create: {
          fromStatus: session.status,
          toStatus: "CANCELLED",
          actorId: userId,
          reason: reason?.trim() || "Cancelled by user",
        },
      },
    },
  });

  for (const alert of session.contactAlerts) {
    if (alert.responderUserId && alert.deliveryStatus === "DELIVERED") {
      await notify({
        userId: alert.responderUserId,
        type: "SOS_UPDATE",
        title: `SOS Ended by ${session.user.name}`,
        body: `${session.user.name} ended their emergency SOS session.`,
        href: "/safety",
      });
    }
  }

  await audit({
    actorId: userId,
    action: "SOS_CANCELLED",
    resourceType: "SosSession",
    resourceId: session.id,
    reason: reason?.trim() || "Cancelled by user",
  });

  return { session: updated, alreadyEnded: false };
}

export async function getSosHistory(userId: string, page = 1, limit = 20) {
  const safePage = Math.max(1, page);
  const safeLimit = Math.min(50, Math.max(1, limit));
  const [total, sessions] = await Promise.all([
    prisma.sosSession.count({ where: { userId } }),
    prisma.sosSession.findMany({
      where: { userId },
      include: {
        contactAlerts: { select: { responseStatus: true, deliveryStatus: true } },
        _count: { select: { locations: true, evidence: true } },
      },
      orderBy: { activatedAt: "desc" },
      skip: (safePage - 1) * safeLimit,
      take: safeLimit,
    }),
  ]);
  return { total, page: safePage, limit: safeLimit, sessions };
}

export async function getIncomingSosAlerts(responderUserId: string) {
  const alerts = await prisma.sosContactAlert.findMany({
    where: {
      responderUserId,
      session: { status: { in: ACTIVE_STATUSES } },
    },
    include: {
      session: {
        include: {
          user: { select: { id: true, name: true, phone: true } },
        },
      },
    },
    orderBy: { notifiedAt: "desc" },
  });
  return alerts;
}

export async function respondToIncomingSos(
  responderUserId: string,
  sessionId: string,
  action: "ACCEPT" | "REJECT",
  message?: string,
) {
  const alert = await prisma.sosContactAlert.findFirst({
    where: { sessionId, responderUserId },
    include: { session: true, responderUser: { select: { name: true } } },
  });
  if (!alert) {
    throw new AppError("You are not a designated emergency contact for this SOS session.", 403, "FORBIDDEN");
  }
  if (ENDED_STATUSES.includes(alert.session.status)) {
    throw new AppError("This SOS session has already ended.", 400, "SOS_ENDED");
  }

  const nextResponse = action === "ACCEPT" ? "ACCEPTED" : "REJECTED";
  const updatedAlert = await prisma.sosContactAlert.update({
    where: { id: alert.id },
    data: {
      responseStatus: nextResponse,
      respondedAt: new Date(),
      responseMessage: message?.trim() || null,
    },
  });

  if (action === "ACCEPT" && alert.session.status === "ACTIVE") {
    await prisma.sosSession.update({
      where: { id: sessionId },
      data: {
        status: "ACCEPTED",
        statusHistory: {
          create: {
            fromStatus: alert.session.status,
            toStatus: "ACCEPTED",
            actorId: responderUserId,
            reason: `Accepted by ${alert.responderUser?.name || alert.contactName}`,
          },
        },
      },
    });
  }

  await notify({
    userId: alert.session.userId,
    type: "SOS_UPDATE",
    title: action === "ACCEPT" ? "Emergency Contact Accepted SOS" : "Emergency Contact Declined SOS",
    body: `${alert.responderUser?.name || alert.contactName} ${action === "ACCEPT" ? "accepted your SOS alert and can view your live location." : "declined your SOS alert."}`,
    href: "/safety",
  });

  await audit({
    actorId: responderUserId,
    action: action === "ACCEPT" ? "SOS_RESPONDER_ACCEPTED" : "SOS_RESPONDER_REJECTED",
    resourceType: "SosSession",
    resourceId: sessionId,
  });

  return updatedAlert;
}

export async function trackSosForResponder(responderUserId: string, sessionId: string) {
  const alert = await prisma.sosContactAlert.findFirst({
    where: { sessionId, responderUserId },
    include: {
      session: {
        include: { user: { select: { name: true, phone: true } } },
      },
    },
  });
  if (!alert || alert.responseStatus !== "ACCEPTED") {
    throw new AppError("Accept the SOS alert before tracking this session.", 403, "FORBIDDEN");
  }
  const s = alert.session;
  const staleMs = s.lastLocationAt ? Date.now() - s.lastLocationAt.getTime() : null;
  return {
    session: s,
    isStale: staleMs !== null ? staleMs > 120_000 : !s.locationAvailable,
  };
}

export async function attachSosEvidence(
  userId: string,
  sessionId: string,
  file: { bytes: Buffer; mimeType: string; fileName: string },
  kindRaw: string,
) {
  const session = await prisma.sosSession.findUnique({ where: { id: sessionId } });
  if (!session) throw new AppError("SOS session not found.", 404, "NOT_FOUND");
  if (session.userId !== userId) {
    throw new AppError("You do not have permission to upload evidence for this SOS session.", 403, "FORBIDDEN");
  }

  const normalizedKind = kindRaw.trim().toUpperCase();
  const kind: SosEvidenceKind =
    normalizedKind === "AUDIO" ? "AUDIO" : normalizedKind === "PHOTO" ? "PHOTO" : "VIDEO";

  const saved = await savePrivateFile({
    ownerId: userId,
    bytes: file.bytes,
    mimeType: file.mimeType,
    fileName: file.fileName,
    purpose: "sos_proof",
    visibility: "PRIVATE",
  });

  await prisma.sosEvidence.create({
    data: {
      sessionId: session.id,
      fileId: saved.id,
      kind,
    },
  });

  await prisma.sosSession.update({
    where: { id: session.id },
    data:
      kind === "AUDIO"
        ? { audioFileId: saved.id }
        : kind === "VIDEO"
          ? { videoFileId: saved.id }
          : {},
  });

  await audit({
    actorId: userId,
    action: "SOS_EVIDENCE_UPLOADED",
    resourceType: "SosSession",
    resourceId: session.id,
    metadata: { fileId: saved.id, kind },
  });

  return { fileId: saved.id, kind };
}

export async function listAdminSosSessions(statusFilter?: string) {
  const where =
    statusFilter && statusFilter !== "ALL"
      ? statusFilter === "OPEN"
        ? { status: { in: ACTIVE_STATUSES } }
        : { status: statusFilter as SosSessionStatus }
      : {};

  const sessions = await prisma.sosSession.findMany({
    where,
    include: {
      user: { select: { id: true, name: true, email: true, phone: true } },
      contactAlerts: {
        select: {
          id: true,
          contactName: true,
          contactPhone: true,
          relation: true,
          channel: true,
          deliveryStatus: true,
          responseStatus: true,
          notifiedAt: true,
          respondedAt: true,
        },
      },
      evidence: { select: { id: true, fileId: true, kind: true, createdAt: true } },
      _count: { select: { locations: true } },
    },
    orderBy: { activatedAt: "desc" },
    take: 100,
  });

  const now = Date.now();
  return sessions.map((s) => {
    const ageMs = s.lastLocationAt ? now - s.lastLocationAt.getTime() : null;
    const isActive = ACTIVE_STATUSES.includes(s.status);
    return {
      ...s,
      isActive,
      isStaleLocation: isActive && (ageMs === null || ageMs > 120_000),
    };
  });
}

export async function getAdminSosSessionDetail(adminId: string, sessionId: string) {
  const session = await prisma.sosSession.findUnique({
    where: { id: sessionId },
    include: {
      user: { select: { id: true, name: true, email: true, phone: true } },
      contactAlerts: { orderBy: { notifiedAt: "asc" } },
      locations: { orderBy: { recordedAt: "desc" }, take: 50 },
      evidence: { orderBy: { createdAt: "desc" } },
      statusHistory: { orderBy: { createdAt: "desc" } },
    },
  });
  if (!session) throw new AppError("SOS session not found.", 404, "NOT_FOUND");

  await audit({
    actorId: adminId,
    action: "ADMIN_SOS_DETAIL_VIEWED",
    resourceType: "SosSession",
    resourceId: session.id,
  });

  const ageMs = session.lastLocationAt ? Date.now() - session.lastLocationAt.getTime() : null;
  const isActive = ACTIVE_STATUSES.includes(session.status);
  return {
    ...session,
    isActive,
    isStaleLocation: isActive && (ageMs === null || ageMs > 120_000),
  };
}

export async function resolveAdminSosSession(adminId: string, sessionId: string, resolutionNote: string) {
  const note = resolutionNote.trim();
  if (note.length < 5) {
    throw new AppError("Provide an explicit resolution reason (at least 5 characters).", 400, "INVALID_REASON");
  }
  const session = await prisma.sosSession.findUnique({ where: { id: sessionId } });
  if (!session) throw new AppError("SOS session not found.", 404, "NOT_FOUND");
  if (ENDED_STATUSES.includes(session.status)) {
    return session;
  }

  const updated = await prisma.sosSession.update({
    where: { id: sessionId },
    data: {
      status: "RESOLVED",
      endedAt: new Date(),
      endedBy: "ADMIN",
      endReason: note,
      statusHistory: {
        create: {
          fromStatus: session.status,
          toStatus: "RESOLVED",
          actorId: adminId,
          reason: `Admin resolved: ${note}`,
        },
      },
    },
  });

  await audit({
    actorId: adminId,
    action: "ADMIN_SOS_RESOLVED",
    resourceType: "SosSession",
    resourceId: sessionId,
    reason: note,
  });

  return updated;
}
