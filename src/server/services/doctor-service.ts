import type { Prisma } from "@prisma/client";
import { AppError } from "@/lib/errors";
import { isDoctorProfileComplete, type DoctorProfessionalData } from "@/lib/doctor-profile";
import { WEEKDAYS } from "@/lib/locations";
import { encryptSensitive, maskAccountNumber } from "@/lib/secrets";
import { pageMeta, pageParams } from "@/lib/pagination";
import { prisma } from "@/server/database/prisma";
import { CACHE_PREFIX, cacheTtl, stableQuery, withCache } from "@/server/redis/cache";
import { invalidateMarketplace } from "@/server/redis/invalidate";
import { bookFixedSlot, feeFromMode, openSlots, parseFee, replaceAvailability } from "@/server/services/schedule-service";
import { ensureDraft } from "@/server/services/verification-service";
import { notifyAdmins } from "@/server/services/notification-service";
import type { doctorProfileSchema } from "@/validations/profiles";
import type { z } from "zod";

const publicDoctor = {
  user: { select: { id: true, name: true, isDemo: true } },
} satisfies Prisma.DoctorProfileInclude;

function approvedWhere(extra: Prisma.DoctorProfileWhereInput = {}): Prisma.DoctorProfileWhereInput {
  return {
    ...extra,
    user: {
      status: "ACTIVE",
      verificationRequests: { some: { module: "DOCTORS", status: "APPROVED" } },
    },
  };
}

function withoutPayout<T extends { professionalData?: unknown }>(row: T): T {
  if (!row.professionalData || typeof row.professionalData !== "object" || Array.isArray(row.professionalData)) return row;
  const copy = { ...(row.professionalData as Record<string, unknown>) };
  delete copy.payout;
  return { ...row, professionalData: copy };
}

export async function listDoctors(search: URLSearchParams) {
  return withCache(`${CACHE_PREFIX}:doctors:list:${stableQuery(search)}`, cacheTtl.list, () => loadDoctors(search));
}

async function loadDoctors(search: URLSearchParams) {
  const { page, pageSize, skip, take } = pageParams(search.get("page"));
  const q = search.get("q")?.trim();
  const feeMax = search.get("feeMax");
  const feeMaxMinor = feeMax ? (Number(feeMax) > 1000 ? Number(feeMax) : Math.round(Number(feeMax) * 100)) : undefined;
  const experienceMin = Number(search.get("experienceMin") || "");
  const sort = search.get("sort");
  const orderBy: Prisma.DoctorProfileOrderByWithRelationInput =
    sort === "experience" ? { experienceYears: "desc" } : sort === "fee-asc" ? { feeOnlineMinor: "asc" } : sort === "fee-desc" ? { feeOnlineMinor: "desc" } : { user: { name: "asc" } };
  const ratingInclude = { user: { select: { id: true, name: true, isDemo: true, reviewsReceived: { where: { module: "DOCTORS" as const }, select: { rating: true } } } } };
  const where = approvedWhere({
    ...(search.get("city") ? { city: { contains: search.get("city")!, mode: "insensitive" } } : {}),
    ...(search.get("specialization")
      ? { specialization: { contains: search.get("specialization")!, mode: "insensitive" } }
      : {}),
    ...(search.get("mode") === "ONLINE" || search.get("mode") === "IN_PERSON" ? { modes: { in: [search.get("mode") as "ONLINE" | "IN_PERSON", "BOTH"] } } : {}),
    ...(feeMaxMinor !== undefined ? { feeInPersonMinor: { lte: feeMaxMinor } } : {}),
    ...(Number.isInteger(experienceMin) && experienceMin > 0 ? { experienceYears: { gte: experienceMin } } : {}),
    ...(q
      ? {
        OR: [
          { specialization: { contains: q, mode: "insensitive" } },
          { city: { contains: q, mode: "insensitive" } },
          { user: { name: { contains: q, mode: "insensitive" } } },
        ],
      }
      : {}),
  });
  if (sort === "rating") {
    const all = await prisma.doctorProfile.findMany({ where, include: ratingInclude });
    const average = (rows: { rating: number }[]) => (rows.length ? rows.reduce((sum, row) => sum + row.rating, 0) / rows.length : 0);
    const ranked = [...all].sort((left, right) => average(right.user.reviewsReceived) - average(left.user.reviewsReceived) || left.user.name.localeCompare(right.user.name));
    return { items: ranked.slice(skip, skip + take).map(withoutPayout), ...pageMeta(all.length, page, pageSize) };
  }
  const [total, items] = await prisma.$transaction([
    prisma.doctorProfile.count({ where }),
    prisma.doctorProfile.findMany({
      where,
      include: ratingInclude,
      orderBy,
      skip,
      take,
    }),
  ]);
  return { items: items.map(withoutPayout), ...pageMeta(total, page, pageSize) };
}

export async function getPublicDoctor(userId: string) {
  return withCache(`${CACHE_PREFIX}:doctors:profile:${userId}`, cacheTtl.profile, () => loadPublicDoctor(userId));
}

async function loadPublicDoctor(userId: string) {
  const doctor = await prisma.doctorProfile.findFirst({
    where: approvedWhere({ userId }),
    include: {
      ...publicDoctor,
      user: {
        select: {
          id: true,
          name: true,
          isDemo: true,
          reviewsReceived: {
            where: { module: "DOCTORS" },
            include: { author: { select: { name: true } } },
            orderBy: { createdAt: "desc" },
            take: 20,
          },
        },
      },
    },
  });
  if (!doctor) throw new AppError("Doctor not found.", 404, "NOT_FOUND");
  return withoutPayout(doctor);
}

function istDateKey(date: Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(date);
}

function extractSlotConfig(pData: DoctorProfessionalData | null) {
  const durationMinutes = Number(pData?.consultation?.durationMinutes || 30);
  const bufferMinutes = Number(pData?.consultation?.bufferMinutes || 0);
  const bStart = pData?.consultation?.breakStart ? toMinutes(pData.consultation.breakStart) : null;
  const bEnd = pData?.consultation?.breakEnd ? toMinutes(pData.consultation.breakEnd) : null;
  const breakRange =
    bStart !== null && bEnd !== null && bStart < bEnd
      ? { startMinute: bStart, endMinute: bEnd }
      : null;
  return {
    durationMinutes: Number.isInteger(durationMinutes) && durationMinutes >= 10 && durationMinutes <= 120 ? durationMinutes : 30,
    bufferMinutes: Number.isInteger(bufferMinutes) && bufferMinutes >= 0 && bufferMinutes <= 60 ? bufferMinutes : 0,
    breakRange,
  };
}

export async function doctorSlots(userId: string) {
  await getPublicDoctor(userId);
  const profile = await prisma.doctorProfile.findUniqueOrThrow({ where: { userId } });
  const pData = profile.professionalData as DoctorProfessionalData | null;
  const cfg = extractSlotConfig(pData);
  const slots = await openSlots(userId, profile.id, cfg.durationMinutes, {
    bufferMinutes: cfg.bufferMinutes,
    breakRange: cfg.breakRange,
    limit: 240,
  });
  const blocked = new Set(pData?.consultation?.blockedDates || []);
  if (blocked.size === 0) return slots;
  return slots.filter((slot) => !blocked.has(istDateKey(slot.start)));
}

export async function bookDoctor(input: {
  member: { id: string; role: string; status: string };
  doctorUserId: string;
  startsAt: string;
  mode: "ONLINE" | "IN_PERSON" | "VIDEO" | "AUDIO" | "CHAT";
  idempotencyKey?: string;
}) {
  const doctor = await getPublicDoctor(input.doctorUserId);
  const pData = doctor.professionalData as DoctorProfessionalData | null;
  const blocked = new Set(pData?.consultation?.blockedDates || []);
  const requestedDate = new Date(input.startsAt);
  if (!Number.isNaN(requestedDate.getTime()) && blocked.has(istDateKey(requestedDate))) {
    throw new AppError("The doctor is unavailable on the selected date.", 409, "DATE_BLOCKED");
  }

  let amount = 0;
  const selectedModes = pData?.consultation?.selectedModes;
  if (input.mode === "CHAT") {
    if (Array.isArray(selectedModes) && !selectedModes.includes("CHAT")) {
      throw new AppError("Chat consultation is not offered by this doctor.", 400, "INVALID_MODE");
    }
    amount = 0;
  } else if (input.mode === "VIDEO" || input.mode === "AUDIO") {
    if (
      input.mode === "VIDEO" &&
      Array.isArray(selectedModes) &&
      !selectedModes.includes("VIDEO")
    ) {
      throw new AppError("Video consultation is not offered by this doctor.", 400, "INVALID_MODE");
    }
    amount = doctor.feeOnlineMinor;
  } else {
    amount = feeFromMode(doctor.modes, input.mode, doctor.feeInPersonMinor, doctor.feeOnlineMinor);
  }

  const cfg = extractSlotConfig(pData);
  const isOnline =
    input.mode === "ONLINE" ||
    input.mode === "VIDEO" ||
    input.mode === "AUDIO" ||
    input.mode === "CHAT";

  return bookFixedSlot({
    module: "DOCTORS",
    member: input.member,
    providerId: doctor.userId,
    resourceId: doctor.id,
    resourceType: "DOCTOR",
    startsAt: input.startsAt,
    amountMinor: amount,
    mode: input.mode,
    durationMinutes: cfg.durationMinutes,
    idempotencyKey: input.idempotencyKey,
    meetingLink: isOnline ? `/messages?with=${doctor.userId}` : undefined,
    slotOptions: {
      bufferMinutes: cfg.bufferMinutes,
      breakRange: cfg.breakRange,
      limit: 240,
    },
  });
}

export { isDoctorProfileComplete } from "@/lib/doctor-profile";

function toMinutes(hhmm: string): number | null {
  const match = /^(\d{2}):(\d{2})$/.exec(hhmm.trim());
  if (!match) return null;
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (h < 0 || h > 23 || m < 0 || m > 59) return null;
  return h * 60 + m;
}

function sanitizeProfessionalData(
  incoming: Record<string, unknown> | undefined,
  existing: DoctorProfessionalData | null,
  isDraft: boolean,
): DoctorProfessionalData | undefined {
  if (!incoming) return existing ?? undefined;
  const next = { ...incoming } as DoctorProfessionalData & {
    payout?: Record<string, unknown>;
  };
  next.schemaVersion = 2;
  next.isDraft = isDraft;
  next.lastSavedAt = new Date().toISOString();

  if (next.payout && typeof next.payout === "object") {
    const rawAccountNumber =
      typeof next.payout.accountNumber === "string" ? next.payout.accountNumber.replace(/\s+/g, "") : "";
    const rawConfirm =
      typeof next.payout.confirmAccountNumber === "string"
        ? next.payout.confirmAccountNumber.replace(/\s+/g, "")
        : "";

    if (rawAccountNumber && rawConfirm && rawAccountNumber !== rawConfirm) {
      throw new AppError("Account Number and Confirm Account Number do not match.", 400, "VALIDATION_ERROR");
    }

    const cleanPayout: DoctorProfessionalData["payout"] = {
      upiId: typeof next.payout.upiId === "string" ? next.payout.upiId.trim() : existing?.payout?.upiId || "",
      accountType:
        next.payout.accountType === "CURRENT" ? "CURRENT" : existing?.payout?.accountType || "SAVINGS",
      accountHolderName:
        typeof next.payout.accountHolderName === "string"
          ? next.payout.accountHolderName.trim()
          : existing?.payout?.accountHolderName || "",
      bankName:
        typeof next.payout.bankName === "string"
          ? next.payout.bankName.trim()
          : existing?.payout?.bankName || "",
      branchName:
        typeof next.payout.branchName === "string"
          ? next.payout.branchName.trim()
          : existing?.payout?.branchName || "",
      ifscCode:
        typeof next.payout.ifscCode === "string"
          ? next.payout.ifscCode.trim().toUpperCase()
          : existing?.payout?.ifscCode || "",
      accountNumberEncrypted: rawAccountNumber
        ? encryptSensitive(rawAccountNumber)
        : existing?.payout?.accountNumberEncrypted || "",
      accountNumberMasked: rawAccountNumber
        ? maskAccountNumber(rawAccountNumber)
        : existing?.payout?.accountNumberMasked || "",
    };
    next.payout = cleanPayout as unknown as Record<string, unknown>;
  }

  return next as DoctorProfessionalData;
}

export async function saveDoctorProfile(
  userId: string,
  input: z.infer<typeof doctorProfileSchema>,
  professionalData?: Record<string, unknown>,
  options?: { isDraft?: boolean; doctorName?: string; phone?: string },
) {
  const isDraft = Boolean(options?.isDraft);
  const existingProfile = await prisma.doctorProfile.findUnique({ where: { userId } });
  const existingPd = (existingProfile?.professionalData as DoctorProfessionalData | null) || null;
  const existingVerification = await prisma.verificationRequest.findUnique({
    where: { userId_module: { userId, module: "DOCTORS" } },
  });

  const feeInPersonMinor = parseFee(input.feeInPerson || "0");
  const feeOnlineMinor = parseFee(input.feeOnline || "0");
  const cleanedPd = sanitizeProfessionalData(professionalData, existingPd, isDraft);

  if (options?.doctorName || options?.phone) {
    const cleanPhone = options.phone ? options.phone.trim().replace(/[\s()-]/g, "") : undefined;
    if (cleanPhone) {
      const clash = await prisma.user.findFirst({ where: { phone: cleanPhone, NOT: { id: userId } } });
      if (clash) throw new AppError("An account with this phone number already exists.", 409, "PHONE_IN_USE");
    }
    await prisma.user.update({
      where: { id: userId },
      data: {
        ...(options.doctorName?.trim() ? { name: options.doctorName.trim() } : {}),
        ...(cleanPhone ? { phone: cleanPhone } : {}),
      },
    });
  }

  const profile = await prisma.doctorProfile.upsert({
    where: { userId },
    create: {
      userId,
      ...rest(input),
      feeInPersonMinor,
      feeOnlineMinor,
      professionalData: cleanedPd as Prisma.InputJsonValue,
    },
    update: {
      ...rest(input),
      feeInPersonMinor,
      feeOnlineMinor,
      ...(cleanedPd !== undefined ? { professionalData: cleanedPd as Prisma.InputJsonValue } : {}),
    },
  });

  // Sync availability rules if valid schedule is provided
  const schedule = cleanedPd?.consultation?.schedule;
  if (Array.isArray(schedule)) {
    const duration = Number(cleanedPd?.consultation?.durationMinutes || 30);
    const slotMinutes = Number.isInteger(duration) && duration >= 10 && duration <= 120 ? duration : 30;
    const breakStart = cleanedPd?.consultation?.breakStart ? toMinutes(cleanedPd.consultation.breakStart) : null;
    const breakEnd = cleanedPd?.consultation?.breakEnd ? toMinutes(cleanedPd.consultation.breakEnd) : null;
    const rulesToSave: Array<{ dayOfWeek: number; startMinute: number; endMinute: number; slotMinutes: number }> = [];

    for (const dayEntry of schedule) {
      if (!dayEntry.enabled || !Array.isArray(dayEntry.slots)) continue;
      const dayMeta = WEEKDAYS.find((w) => w.key === dayEntry.day);
      if (!dayMeta) continue;
      const daySlots: Array<{ startMinute: number; endMinute: number }> = [];

      for (const slot of dayEntry.slots) {
        const startMinute = toMinutes(slot.startTime);
        const endMinute = toMinutes(slot.endTime);
        if (startMinute === null || endMinute === null || startMinute >= endMinute) {
          if (!isDraft) throw new AppError(`Invalid slot timing on ${dayMeta.label}.`, 400, "INVALID_SLOT");
          continue;
        }
        if (breakStart !== null && breakEnd !== null && breakStart < breakEnd) {
          if (startMinute < breakEnd && endMinute > breakStart) {
            if (!isDraft) {
              throw new AppError(`Slot on ${dayMeta.label} overlaps with break time.`, 400, "SLOT_BREAK_OVERLAP");
            }
            continue;
          }
        }
        for (const existingSlot of daySlots) {
          if (startMinute < existingSlot.endMinute && endMinute > existingSlot.startMinute) {
            if (!isDraft) {
              throw new AppError(`Overlapping slots detected on ${dayMeta.label}.`, 400, "SLOT_OVERLAP");
            }
          }
        }
        daySlots.push({ startMinute, endMinute });
        rulesToSave.push({ dayOfWeek: dayMeta.dayOfWeek, startMinute, endMinute, slotMinutes });
      }
    }
    if (rulesToSave.length > 0) {
      await replaceAvailability(userId, profile.id, rulesToSave);
    }
  }

  // If already approved and verification-sensitive details changed, trigger re-approval
  if (!isDraft && existingVerification?.status === "APPROVED" && existingProfile) {
    const sensitiveChanged =
      existingProfile.specialization !== profile.specialization ||
      existingProfile.qualifications !== profile.qualifications ||
      existingProfile.registrationNumber !== profile.registrationNumber ||
      existingProfile.experienceYears !== profile.experienceYears ||
      existingProfile.clinicName !== profile.clinicName ||
      existingProfile.clinicAddress !== profile.clinicAddress ||
      existingProfile.city !== profile.city;

    if (sensitiveChanged) {
      await prisma.$transaction(async (tx) => {
        await tx.verificationRequest.update({
          where: { id: existingVerification.id },
          data: { status: "PENDING_REVIEW", submittedAt: new Date(), reviewNote: "Verification-sensitive profile details updated; re-review required." },
        });
        await tx.verificationHistory.create({
          data: {
            requestId: existingVerification.id,
            actorId: userId,
            fromStatus: "APPROVED",
            toStatus: "PENDING_REVIEW",
            note: "Verification-sensitive profile details updated.",
          },
        });
      });
      await notifyAdmins({
        type: "PROFILE_SUBMITTED",
        title: "Doctor profile update requires re-review",
        body: "An approved doctor updated verification-sensitive profile details.",
        href: `/admin/doctor-application/${userId}`,
      });
    }
  } else {
    await ensureDraft(userId, "DOCTORS");
  }

  await invalidateMarketplace("doctors", userId);
  return profile;
}

export async function getDoctorOnboardingDraft(userId: string) {
  const [profile, verification, user] = await Promise.all([
    prisma.doctorProfile.findUnique({ where: { userId } }),
    prisma.verificationRequest.findUnique({
      where: { userId_module: { userId, module: "DOCTORS" } },
      include: { documents: { include: { file: true } }, history: { orderBy: { createdAt: "desc" } } },
    }),
    prisma.user.findUnique({ where: { id: userId }, select: { name: true, email: true, phone: true } }),
  ]);

  if (profile?.professionalData && typeof profile.professionalData === "object") {
    const pd = { ...(profile.professionalData as DoctorProfessionalData) };
    if (pd.payout) {
      const { accountNumberEncrypted: _omitted, ...safePayout } = pd.payout;
      void _omitted;
      pd.payout = safePayout;
    }
    return { profile: { ...profile, professionalData: pd }, verification, user };
  }
  return { profile, verification, user };
}

export async function acknowledgeDoctorApprovalPopup(userId: string) {
  const profile = await prisma.doctorProfile.findUnique({ where: { userId } });
  if (!profile) return { ok: true };
  const pd = (profile.professionalData && typeof profile.professionalData === "object"
    ? { ...(profile.professionalData as Record<string, unknown>) }
    : {}) as Record<string, unknown>;
  pd.approvalPopupSeen = true;
  await prisma.doctorProfile.update({
    where: { userId },
    data: { professionalData: pd as Prisma.InputJsonValue },
  });
  return { ok: true };
}

function rest(input: z.infer<typeof doctorProfileSchema>) {
  return {
    specialization: input.specialization,
    qualifications: input.qualifications,
    registrationNumber: input.registrationNumber,
    experienceYears: input.experienceYears,
    clinicName: input.clinicName,
    clinicAddress: input.clinicAddress,
    city: input.city,
    bio: input.bio,
    modes: input.modes,
  };
}

function formatMinutesHHMM(minute: number): string {
  const h = Math.floor(minute / 60);
  const m = minute % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export type SaveDoctorAvailabilityInput = {
  rules: Parameters<typeof replaceAvailability>[2];
  durationMinutes?: number;
  bufferMinutes?: number;
  breakStart?: string;
  breakEnd?: string;
  blockedDates?: string[];
};

export async function saveDoctorAvailability(
  userId: string,
  input: SaveDoctorAvailabilityInput | Parameters<typeof replaceAvailability>[2],
) {
  await assertDoctorApproved(userId);
  const profile = await prisma.doctorProfile.findUnique({ where: { userId } });
  if (!profile) throw new AppError("Complete your profile first.", 400, "INCOMPLETE");

  const normalized: SaveDoctorAvailabilityInput = Array.isArray(input) ? { rules: input } : input;
  const rules = normalized.rules;
  const existingPd = (profile.professionalData as DoctorProfessionalData | null) || {};
  const durationMinutes =
    normalized.durationMinutes ?? Number(existingPd.consultation?.durationMinutes || rules[0]?.slotMinutes || 30);
  const bufferMinutes = normalized.bufferMinutes ?? Number(existingPd.consultation?.bufferMinutes || 0);
  const breakStartStr =
    normalized.breakStart !== undefined ? normalized.breakStart : existingPd.consultation?.breakStart || "";
  const breakEndStr =
    normalized.breakEnd !== undefined ? normalized.breakEnd : existingPd.consultation?.breakEnd || "";
  const blockedDates =
    normalized.blockedDates !== undefined ? normalized.blockedDates : existingPd.consultation?.blockedDates || [];

  const breakStartMin = breakStartStr ? toMinutes(breakStartStr) : null;
  const breakEndMin = breakEndStr ? toMinutes(breakEndStr) : null;
  if ((breakStartStr && breakStartMin === null) || (breakEndStr && breakEndMin === null)) {
    throw new AppError("Invalid break timing format.", 400, "INVALID_BREAK");
  }
  if (breakStartMin !== null && breakEndMin !== null && breakStartMin >= breakEndMin) {
    throw new AppError("Break end time must be after break start time.", 400, "INVALID_BREAK");
  }

  // Validate per-day intervals: end > start, no duplicates, no overlaps, no break overlap
  const byDay = new Map<number, Array<{ startMinute: number; endMinute: number }>>();
  for (const rule of rules) {
    const dayLabel = WEEKDAYS.find((w) => w.dayOfWeek === rule.dayOfWeek)?.label || `Day ${rule.dayOfWeek}`;
    if (rule.endMinute <= rule.startMinute) {
      throw new AppError(`End time must be after start time on ${dayLabel}.`, 400, "INVALID_SLOT");
    }
    if (breakStartMin !== null && breakEndMin !== null && rule.startMinute < breakEndMin && rule.endMinute > breakStartMin) {
      throw new AppError(`Slot on ${dayLabel} overlaps with break timings.`, 400, "SLOT_BREAK_OVERLAP");
    }
    const existingForDay = byDay.get(rule.dayOfWeek) || [];
    for (const prev of existingForDay) {
      if (prev.startMinute === rule.startMinute && prev.endMinute === rule.endMinute) {
        throw new AppError(`Duplicate time slot on ${dayLabel}.`, 400, "DUPLICATE_SLOT");
      }
      if (rule.startMinute < prev.endMinute && rule.endMinute > prev.startMinute) {
        throw new AppError(`Overlapping time slots detected on ${dayLabel}.`, 400, "SLOT_OVERLAP");
      }
    }
    existingForDay.push({ startMinute: rule.startMinute, endMinute: rule.endMinute });
    byDay.set(rule.dayOfWeek, existingForDay);
  }

  // Protect existing future confirmed/in-progress/pending-payment appointments
  const activeBookings = await prisma.booking.findMany({
    where: {
      providerId: userId,
      module: "DOCTORS",
      status: { in: ["CONFIRMED", "IN_PROGRESS", "PENDING_PAYMENT"] },
      startsAt: { gt: new Date() },
    },
    select: { id: true, startsAt: true, endsAt: true },
  });

  const blockedSet = new Set(blockedDates);
  for (const booking of activeBookings) {
    const dateKey = istDateKey(booking.startsAt);
    if (blockedSet.has(dateKey)) {
      throw new AppError(
        `Cannot block ${dateKey} because you have an active appointment scheduled on that date.`,
        409,
        "SLOT_HAS_BOOKINGS",
      );
    }
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone: "Asia/Kolkata",
      weekday: "short",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).formatToParts(booking.startsAt);
    const weekdayShort = parts.find((p) => p.type === "weekday")?.value || "";
    const hour = Number(parts.find((p) => p.type === "hour")?.value || 0) % 24;
    const minute = Number(parts.find((p) => p.type === "minute")?.value || 0);
    const startMin = hour * 60 + minute;
    const durationMin = Math.max(10, Math.round((booking.endsAt.getTime() - booking.startsAt.getTime()) / 60000));
    const endMin = startMin + durationMin;
    const weekdayMap: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
    const dow = weekdayMap[weekdayShort];
    const dayIntervals = byDay.get(dow) || [];
    const covered = dayIntervals.some((r) => startMin >= r.startMinute && endMin <= r.endMinute);
    if (!covered) {
      throw new AppError(
        `Cannot remove or shrink availability on ${weekdayShort} because an active appointment exists at ${formatMinutesHHMM(startMin)}.`,
        409,
        "SLOT_HAS_BOOKINGS",
      );
    }
  }

  const normalizedRules = rules.map((r) => ({ ...r, slotMinutes: durationMinutes }));
  await replaceAvailability(userId, profile.id, normalizedRules);

  // Sync professionalData.consultation.schedule so My Profile, Schedule & Availability stay in sync
  const schedule = WEEKDAYS.map((dayMeta) => {
    const intervals = (byDay.get(dayMeta.dayOfWeek) || []).sort((a, b) => a.startMinute - b.startMinute);
    return {
      day: dayMeta.key,
      enabled: intervals.length > 0,
      slots: intervals.map((i) => ({
        startTime: formatMinutesHHMM(i.startMinute),
        endTime: formatMinutesHHMM(i.endMinute),
      })),
    };
  });

  const nextPd: DoctorProfessionalData = {
    ...existingPd,
    consultation: {
      ...existingPd.consultation,
      durationMinutes,
      bufferMinutes,
      breakStart: breakStartStr,
      breakEnd: breakEndStr,
      blockedDates,
      schedule,
    },
  };

  await prisma.doctorProfile.update({
    where: { id: profile.id },
    data: { professionalData: nextPd as Prisma.InputJsonValue },
  });

  await invalidateMarketplace("doctors", userId);
  return { saved: true };
}

export async function memberAppointments(memberId: string) {
  return prisma.booking.findMany({
    where: { memberId, module: "DOCTORS" },
    include: {
      provider: {
        select: {
          id: true,
          name: true,
          doctorProfile: { select: { specialization: true, city: true, clinicName: true, professionalData: true } },
        },
      },
      prescription: { select: { id: true, createdAt: true } },
      review: {
        select: {
          id: true,
          rating: true,
          title: true,
          comment: true,
          doctorReply: true,
          doctorRepliedAt: true,
          createdAt: true,
        },
      },
      paymentOrder: { select: { id: true, status: true } },
    },
    orderBy: { startsAt: "desc" },
  });
}

export async function providerAppointments(providerId: string) {
  return prisma.booking.findMany({
    where: { providerId, module: "DOCTORS" },
    include: {
      member: { select: { id: true, name: true, email: true, phone: true } },
      paymentOrder: { include: { commission: true, refunds: true } },
    },
    orderBy: { startsAt: "asc" },
  });
}

export async function doctorVerification(userId: string) {
  return prisma.verificationRequest.findUnique({ where: { userId_module: { userId, module: "DOCTORS" } } });
}

export async function assertDoctorProfileComplete(userId: string) {
  const [profile, verification] = await Promise.all([
    prisma.doctorProfile.findUnique({ where: { userId } }),
    doctorVerification(userId),
  ]);
  if (!isDoctorProfileComplete(profile)) {
    throw new AppError(
      "Please complete your doctor profile before accessing this feature.",
      403,
      "PROFILE_INCOMPLETE",
    );
  }
  if (verification?.status !== "APPROVED") {
    throw new AppError(
      "Your doctor profile must be approved by an administrator before accessing this feature.",
      403,
      "NOT_APPROVED",
    );
  }
  return profile;
}

export async function assertDoctorApproved(userId: string) {
  const request = await doctorVerification(userId);
  if (request?.status !== "APPROVED") {
    throw new AppError("Professional tools open after verification is approved.", 403, "NOT_APPROVED");
  }
}

export async function addPrescription(doctorId: string, bookingId: string, content: string) {
  await assertDoctorApproved(doctorId);
  const booking = await prisma.booking.findUnique({ where: { id: bookingId } });
  if (!booking || booking.providerId !== doctorId || booking.module !== "DOCTORS") {
    throw new AppError("Appointment not found.", 404, "NOT_FOUND");
  }
  if (!["CONFIRMED", "IN_PROGRESS", "COMPLETED"].includes(booking.status)) {
    throw new AppError("A prescription can be added after the appointment is confirmed.", 409, "INVALID_STATE");
  }
  const existing = await prisma.prescription.findUnique({ where: { bookingId } });
  if (existing) {
    throw new AppError("This appointment already has a prescription. It is not overwritten.", 409, "ALREADY_EXISTS");
  }
  return prisma.prescription.create({ data: { bookingId, doctorId, memberId: booking.memberId, content } });
}

export async function doctorPracticeSummary(providerId: string) {
  const [appointments, reviews, commissions, profile, freeLimitSetting] = await Promise.all([
    providerAppointments(providerId),
    prisma.review.findMany({ where: { subjectUserId: providerId, module: "DOCTORS" }, include: { author: { select: { name: true } } }, orderBy: { createdAt: "desc" } }),
    prisma.commission.findMany({ where: { providerId, module: "DOCTORS" }, include: { order: { include: { refunds: true, booking: { include: { member: { select: { name: true } } } } } } }, orderBy: { createdAt: "desc" } }),
    prisma.doctorProfile.findUnique({ where: { userId: providerId } }),
    prisma.platformSetting.findUnique({ where: { key: "doctor_free_consultation_limit" } }),
  ]);
  const today = new Date();
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const end = new Date(start.getTime() + 86_400_000);

  const paidOrders = appointments
    .map((a) => a.paymentOrder)
    .filter((o): o is NonNullable<typeof o> => Boolean(o && o.status === "PAID"));
  const pendingOrders = appointments
    .map((a) => a.paymentOrder)
    .filter((o): o is NonNullable<typeof o> => Boolean(o && (o.status === "PENDING" || o.status === "CREATED")));

  const gross = paidOrders.reduce((sum, order) => sum + order.amountMinor, 0);
  const commission = paidOrders.reduce((sum, order) => sum + (order.commission?.amountMinor || 0), 0);
  const refunded = paidOrders.reduce(
    (sum, order) => sum + order.refunds.filter((r) => r.status === "PAID" || r.status === "REFUNDED").reduce((rs, r) => rs + r.amountMinor, 0),
    0,
  );
  const pendingAmountMinor = pendingOrders.reduce((sum, order) => sum + order.amountMinor, 0);
  const freeConsultationsUsed = appointments.filter(
    (item) => item.amountMinor === 0 && ["CONFIRMED", "IN_PROGRESS", "COMPLETED"].includes(item.status),
  ).length;
  const parsedFreeLimit = Number(freeLimitSetting?.value);
  const freeConsultationsLimit = Number.isInteger(parsedFreeLimit) && parsedFreeLimit >= 0 ? parsedFreeLimit : null;

  const ratingTotal = reviews.reduce((sum, row) => sum + row.rating, 0);
  const patients = new Map(appointments.map((item) => [item.member.id, item.member]));
  return {
    profile,
    appointments,
    reviews,
    commissions,
    paidOrders,
    pendingOrders,
    paidBookingsCount: paidOrders.length,
    pendingAmountMinor,
    freeConsultationsUsed,
    freeConsultationsLimit,
    patients: [...patients.values()],
    today: appointments.filter((item) => item.startsAt >= start && item.startsAt < end),
    pending: appointments.filter((item) => ["PENDING", "PENDING_PAYMENT"].includes(item.status)),
    confirmed: appointments.filter((item) => ["CONFIRMED", "IN_PROGRESS"].includes(item.status)),
    cancelled: appointments.filter((item) => ["CANCELLED", "REJECTED", "REFUNDED"].includes(item.status)),
    upcoming: appointments.filter((item) => ["CONFIRMED", "IN_PROGRESS", "PENDING", "PENDING_PAYMENT"].includes(item.status) && item.startsAt >= start),
    completed: appointments.filter((item) => item.status === "COMPLETED"),
    grossMinor: gross,
    commissionMinor: commission,
    netMinor: Math.max(0, gross - commission - refunded),
    averageRating: reviews.length ? ratingTotal / reviews.length : 0,
  };
}

export async function updatePrescription(doctorId: string, bookingId: string, content: string) {
  await assertDoctorApproved(doctorId);
  const existing = await prisma.prescription.findUnique({ where: { bookingId } });
  if (!existing || existing.doctorId !== doctorId) {
    throw new AppError("Prescription not found.", 404, "NOT_FOUND");
  }
  return prisma.prescription.update({
    where: { bookingId },
    data: { content },
  });
}

export async function getPrescriptionWorkspace(userId: string, bookingId: string) {
  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    include: {
      member: { select: { id: true, name: true, email: true, phone: true } },
      provider: {
        select: {
          id: true,
          name: true,
          doctorProfile: {
            select: {
              specialization: true,
              qualifications: true,
              registrationNumber: true,
              clinicName: true,
              clinicAddress: true,
              city: true,
            },
          },
        },
      },
      prescription: true,
    },
  });
  if (!booking || (booking.memberId !== userId && booking.providerId !== userId)) {
    throw new AppError("Prescription not found.", 404, "NOT_FOUND");
  }
  return booking;
}

export async function readPrescription(userId: string, bookingId: string) {
  const prescription = await prisma.prescription.findUnique({ where: { bookingId } });
  if (!prescription || (prescription.memberId !== userId && prescription.doctorId !== userId)) {
    throw new AppError("Prescription not found.", 404, "NOT_FOUND");
  }
  return prescription;
}
