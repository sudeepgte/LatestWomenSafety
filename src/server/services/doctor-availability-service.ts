import type { Prisma } from "@prisma/client";
import { AppError } from "@/lib/errors";
import { isDoctorProfileComplete, type DoctorProfessionalData } from "@/lib/doctor-profile";
import { prisma } from "@/server/database/prisma";
import { commandRedis } from "@/server/redis/client";
import { publishDoctorAvailability } from "@/server/redis/pubsub";

export type EffectiveAvailabilityStatus = "ONLINE" | "BUSY" | "OFFLINE";

export type DoctorAvailabilitySnapshot = {
  doctorUserId: string;
  manualOnline: boolean;
  connectionOnline: boolean;
  withinWorkingHours: boolean;
  isBlockedToday: boolean;
  inActiveConsultation: boolean;
  isVerifiedAndActive: boolean;
  effectiveStatus: EffectiveAvailabilityStatus;
  canAcceptInstantConsultation: boolean;
  reason: string;
  updatedAt: string;
};

const HEARTBEAT_TTL_MS = 45_000;
const REDIS_HB_PREFIX = "fdf:rt:doctor:hb:";

const globalStore = globalThis as unknown as {
  __fdfDoctorHeartbeats?: Map<string, number>;
};

function heartbeatMap() {
  if (!globalStore.__fdfDoctorHeartbeats) {
    globalStore.__fdfDoctorHeartbeats = new Map<string, number>();
  }
  return globalStore.__fdfDoctorHeartbeats;
}

function parseMinutes(hhmm?: string | null): number | null {
  if (!hhmm || !/^\d{2}:\d{2}$/.test(hhmm)) return null;
  const [h, m] = hhmm.split(":").map(Number);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return null;
  return h * 60 + m;
}

function getIstScheduleContext(now = new Date()) {
  const todayKey = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(now);
  const weekday = new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Kolkata", weekday: "long" })
    .format(now)
    .toUpperCase();
  const timeParts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(now);
  const hour = Number(timeParts.find((p) => p.type === "hour")?.value ?? "0");
  const minute = Number(timeParts.find((p) => p.type === "minute")?.value ?? "0");
  return { todayKey, weekday, nowMinutes: hour * 60 + minute };
}

function isWithinConfiguredWorkingHours(pData: DoctorProfessionalData | null, now = new Date()): {
  withinWorkingHours: boolean;
  isBlockedToday: boolean;
} {
  const { todayKey, weekday, nowMinutes } = getIstScheduleContext(now);
  const blockedDates = pData?.consultation?.blockedDates || [];
  const isBlockedToday = blockedDates.includes(todayKey);
  if (isBlockedToday) {
    return { withinWorkingHours: false, isBlockedToday: true };
  }

  const daySchedule = (pData?.consultation?.schedule || []).find((d) => d.day === weekday);
  if (!daySchedule?.enabled || !daySchedule.slots?.length) {
    return { withinWorkingHours: false, isBlockedToday: false };
  }

  const breakStart = parseMinutes(pData?.consultation?.breakStart);
  const breakEnd = parseMinutes(pData?.consultation?.breakEnd);
  if (breakStart !== null && breakEnd !== null && nowMinutes >= breakStart && nowMinutes < breakEnd) {
    return { withinWorkingHours: false, isBlockedToday: false };
  }

  const inSlot = daySchedule.slots.some((slot) => {
    const start = parseMinutes(slot.startTime);
    const end = parseMinutes(slot.endTime);
    if (start === null || end === null) return false;
    return nowMinutes >= start && nowMinutes < end;
  });

  return { withinWorkingHours: inSlot, isBlockedToday: false };
}

async function isConnectionAlive(userId: string): Promise<boolean> {
  const memTs = heartbeatMap().get(userId);
  if (memTs && Date.now() - memTs < HEARTBEAT_TTL_MS) {
    return true;
  }
  const redis = await commandRedis();
  if (redis) {
    try {
      const val = await redis.get(`${REDIS_HB_PREFIX}${userId}`);
      if (val) {
        const ts = Number(val);
        if (Number.isFinite(ts) && Date.now() - ts < HEARTBEAT_TTL_MS) {
          heartbeatMap().set(userId, ts);
          return true;
        }
      }
    } catch {
      // ignore redis read error
    }
  }
  return false;
}

function computeSnapshot(params: {
  doctorUserId: string;
  pData: DoctorProfessionalData | null;
  profileComplete: boolean;
  userStatus?: string | null;
  verificationStatus?: string | null;
  connectionOnline: boolean;
  inActiveConsultation: boolean;
}): DoctorAvailabilitySnapshot {
  const {
    doctorUserId,
    pData,
    profileComplete,
    userStatus,
    verificationStatus,
    connectionOnline,
    inActiveConsultation,
  } = params;

  const manualOnline = Boolean(pData?.availabilityStatus?.manualOnline);
  const updatedAt = pData?.availabilityStatus?.updatedAt || new Date().toISOString();
  const isVerifiedAndActive = userStatus === "ACTIVE" && verificationStatus === "APPROVED" && profileComplete;
  const { withinWorkingHours, isBlockedToday } = isWithinConfiguredWorkingHours(pData);

  let effectiveStatus: EffectiveAvailabilityStatus = "OFFLINE";
  let reason = "Doctor is currently offline";

  if (!isVerifiedAndActive) {
    effectiveStatus = "OFFLINE";
    reason = "Account pending verification or inactive";
  } else if (!manualOnline) {
    effectiveStatus = "OFFLINE";
    reason = "Offline — Not accepting instant consultations";
  } else if (!connectionOnline) {
    effectiveStatus = "OFFLINE";
    reason = "Disconnected from real-time portal";
  } else if (isBlockedToday) {
    effectiveStatus = "OFFLINE";
    reason = "Unavailable today (blocked date)";
  } else if (!withinWorkingHours) {
    effectiveStatus = "OFFLINE";
    reason = "Outside configured working hours";
  } else if (inActiveConsultation) {
    effectiveStatus = "BUSY";
    reason = "Currently in an active consultation";
  } else {
    effectiveStatus = "ONLINE";
    reason = "Online — Accepting consultations";
  }

  return {
    doctorUserId,
    manualOnline,
    connectionOnline,
    withinWorkingHours,
    isBlockedToday,
    inActiveConsultation,
    isVerifiedAndActive,
    effectiveStatus,
    canAcceptInstantConsultation: effectiveStatus === "ONLINE",
    reason,
    updatedAt,
  };
}

export async function getDoctorAvailabilitySnapshot(doctorUserId: string): Promise<DoctorAvailabilitySnapshot> {
  const [profile, verification, activeBookingCount, connectionOnline] = await Promise.all([
    prisma.doctorProfile.findUnique({
      where: { userId: doctorUserId },
      include: { user: { select: { status: true } } },
    }),
    prisma.verificationRequest.findUnique({
      where: { userId_module: { userId: doctorUserId, module: "DOCTORS" } },
      select: { status: true },
    }),
    prisma.booking.count({
      where: { providerId: doctorUserId, module: "DOCTORS", status: "IN_PROGRESS" },
    }),
    isConnectionAlive(doctorUserId),
  ]);

  const pData = (profile?.professionalData as DoctorProfessionalData | null) ?? null;

  return computeSnapshot({
    doctorUserId,
    pData,
    profileComplete: isDoctorProfileComplete(profile),
    userStatus: profile?.user?.status ?? null,
    verificationStatus: verification?.status ?? null,
    connectionOnline,
    inActiveConsultation: activeBookingCount > 0,
  });
}

export async function getDoctorsAvailabilitySnapshots(
  doctorUserIds: string[],
): Promise<Record<string, DoctorAvailabilitySnapshot>> {
  const uniqueIds = Array.from(new Set(doctorUserIds.filter(Boolean))).slice(0, 60);
  if (uniqueIds.length === 0) return {};

  const [profiles, verifications, activeBookings, connectionStates] = await Promise.all([
    prisma.doctorProfile.findMany({
      where: { userId: { in: uniqueIds } },
      include: { user: { select: { status: true } } },
    }),
    prisma.verificationRequest.findMany({
      where: { userId: { in: uniqueIds }, module: "DOCTORS" },
      select: { userId: true, status: true },
    }),
    prisma.booking.findMany({
      where: { providerId: { in: uniqueIds }, module: "DOCTORS", status: "IN_PROGRESS" },
      select: { providerId: true },
    }),
    Promise.all(uniqueIds.map(async (id) => [id, await isConnectionAlive(id)] as const)),
  ]);

  const profileByUserId = new Map(profiles.map((p) => [p.userId, p]));
  const verifByUserId = new Map(verifications.map((v) => [v.userId, v.status]));
  const activeSet = new Set(activeBookings.map((b) => b.providerId));
  const connMap = new Map(connectionStates);

  const result: Record<string, DoctorAvailabilitySnapshot> = {};
  for (const id of uniqueIds) {
    const profile = profileByUserId.get(id) ?? null;
    const pData = (profile?.professionalData as DoctorProfessionalData | null) ?? null;
    result[id] = computeSnapshot({
      doctorUserId: id,
      pData,
      profileComplete: isDoctorProfileComplete(profile),
      userStatus: profile?.user?.status ?? null,
      verificationStatus: verifByUserId.get(id) ?? null,
      connectionOnline: connMap.get(id) ?? false,
      inActiveConsultation: activeSet.has(id),
    });
  }
  return result;
}

export async function recordDoctorHeartbeat(doctorUserId: string, active = true): Promise<DoctorAvailabilitySnapshot> {
  const nowMs = Date.now();
  const prevAlive = heartbeatMap().has(doctorUserId);
  const redis = await commandRedis();

  if (active) {
    heartbeatMap().set(doctorUserId, nowMs);
    if (redis) {
      await redis.set(`${REDIS_HB_PREFIX}${doctorUserId}`, String(nowMs), "EX", 45).catch(() => {});
    }
  } else {
    heartbeatMap().delete(doctorUserId);
    if (redis) {
      await redis.del(`${REDIS_HB_PREFIX}${doctorUserId}`).catch(() => {});
    }
  }

  const snapshot = await getDoctorAvailabilitySnapshot(doctorUserId);
  if (!active || !prevAlive) {
    await publishDoctorAvailability(snapshot);
  }
  return snapshot;
}

export async function setDoctorManualAvailability(
  doctorUserId: string,
  online: boolean,
): Promise<DoctorAvailabilitySnapshot> {
  const profile = await prisma.doctorProfile.findUnique({
    where: { userId: doctorUserId },
    select: { id: true, professionalData: true },
  });
  if (!profile) {
    throw new AppError("Doctor profile not found.", 404, "NOT_FOUND");
  }

  const currentData = (profile.professionalData as DoctorProfessionalData | null) ?? {};
  const nextData: DoctorProfessionalData = {
    ...currentData,
    availabilityStatus: {
      manualOnline: online,
      updatedAt: new Date().toISOString(),
    },
  };

  await prisma.doctorProfile.update({
    where: { userId: doctorUserId },
    data: { professionalData: nextData as unknown as Prisma.InputJsonValue },
  });

  // Mark connection alive since the doctor just interacted with the portal
  const nowMs = Date.now();
  heartbeatMap().set(doctorUserId, nowMs);
  const redis = await commandRedis();
  if (redis) {
    await redis.set(`${REDIS_HB_PREFIX}${doctorUserId}`, String(nowMs), "EX", 45).catch(() => {});
  }

  const snapshot = await getDoctorAvailabilitySnapshot(doctorUserId);
  await publishDoctorAvailability(snapshot);
  return snapshot;
}
