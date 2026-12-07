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
import { getConsultationLifecycleTimestamps } from "@/server/services/booking-service";
import { generateDayPreviewSlots } from "@/lib/slots";
import { fromLocal, localDateParts } from "@/lib/time";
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

async function getNextAvailableSlotIso(userId: string, profileId: string, professionalData: unknown): Promise<string | null> {
  const pData = (professionalData as DoctorProfessionalData | null) ?? null;
  const cfg = extractDoctorSlotConfig(pData);
  const slots = await openSlots(userId, profileId, cfg.durationMinutes, {
    bufferMinutes: cfg.bufferMinutes,
    breakRange: cfg.breakRange,
    limit: 240,
  });
  const blocked = new Set(pData?.consultation?.blockedDates || []);
  const first = blocked.size === 0 ? slots[0] : slots.find((slot) => !blocked.has(istDateKey(slot.start)));
  return first ? first.start.toISOString() : null;
}

async function loadDoctors(search: URLSearchParams) {
  const { page, pageSize, skip, take } = pageParams(search.get("page"));
  const q = search.get("q")?.trim();
  const feeMax = search.get("feeMax");
  const feeMaxMinor = feeMax ? (Number(feeMax) > 1000 ? Number(feeMax) : Math.round(Number(feeMax) * 100)) : undefined;
  const experienceMin = Number(search.get("experienceMin") || "");
  const language = search.get("language")?.trim().toLowerCase();
  const availableOnly = search.get("available") === "1";
  const sort = search.get("sort");
  const orderBy: Prisma.DoctorProfileOrderByWithRelationInput =
    sort === "experience" ? { experienceYears: "desc" } : sort === "fee-asc" ? { feeOnlineMinor: "asc" } : sort === "fee-desc" ? { feeOnlineMinor: "desc" } : { user: { name: "asc" } };
  const ratingInclude = { user: { select: { id: true, name: true, isDemo: true, reviewsReceived: { where: { module: "DOCTORS" as const }, select: { rating: true } } } } };

  const eligibleRows = await prisma.doctorProfile.findMany({
    where: approvedWhere(),
    select: { specialization: true },
  });
  const specializationCounts: Record<string, number> = {};
  for (const row of eligibleRows) {
    if (row.specialization) {
      specializationCounts[row.specialization] = (specializationCounts[row.specialization] || 0) + 1;
    }
  }
  const totalEligibleDoctors = eligibleRows.length;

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

  const needsFullScan = sort === "rating" || Boolean(language) || availableOnly;
  if (needsFullScan) {
    const all = await prisma.doctorProfile.findMany({
      where,
      include: ratingInclude,
      ...(sort !== "rating" ? { orderBy } : {}),
    });
    const average = (rows: { rating: number }[]) => (rows.length ? rows.reduce((sum, row) => sum + row.rating, 0) / rows.length : 0);
    let filtered = all;
    if (language) {
      filtered = filtered.filter((doc) => {
        const pd = doc.professionalData as DoctorProfessionalData | null;
        const langs = pd?.personal?.languages || [];
        return langs.some((l) => l.toLowerCase().includes(language));
      });
    }
    if (sort === "rating") {
      filtered = [...filtered].sort((left, right) => average(right.user.reviewsReceived) - average(left.user.reviewsReceived) || left.user.name.localeCompare(right.user.name));
    }
    if (availableOnly) {
      const withSlots = await Promise.all(
        filtered.map(async (doc) => ({
          ...withoutPayout(doc),
          nextAvailableSlot: await getNextAvailableSlotIso(doc.userId, doc.id, doc.professionalData),
        })),
      );
      const onlyAvailable = withSlots.filter((doc) => doc.nextAvailableSlot !== null);
      return {
        items: onlyAvailable.slice(skip, skip + take),
        ...pageMeta(onlyAvailable.length, page, pageSize),
        totalEligibleDoctors,
        specializationCounts,
      };
    }
    const paged = filtered.slice(skip, skip + take);
    const items = await Promise.all(
      paged.map(async (doc) => ({
        ...withoutPayout(doc),
        nextAvailableSlot: await getNextAvailableSlotIso(doc.userId, doc.id, doc.professionalData),
      })),
    );
    return { items, ...pageMeta(filtered.length, page, pageSize), totalEligibleDoctors, specializationCounts };
  }

  const [total, rawItems] = await prisma.$transaction([
    prisma.doctorProfile.count({ where }),
    prisma.doctorProfile.findMany({
      where,
      include: ratingInclude,
      orderBy,
      skip,
      take,
    }),
  ]);
  const items = await Promise.all(
    rawItems.map(async (doc) => ({
      ...withoutPayout(doc),
      nextAvailableSlot: await getNextAvailableSlotIso(doc.userId, doc.id, doc.professionalData),
    })),
  );
  return { items, ...pageMeta(total, page, pageSize), totalEligibleDoctors, specializationCounts };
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

export function extractDoctorSlotConfig(pData: DoctorProfessionalData | Record<string, unknown> | null) {
  const typed = pData as DoctorProfessionalData | null;
  const durationMinutes = Number(typed?.consultation?.durationMinutes || 30);
  const bufferMinutes = Number(typed?.consultation?.bufferMinutes || 0);
  const bStart = typed?.consultation?.breakStart ? toMinutes(typed.consultation.breakStart) : null;
  const bEnd = typed?.consultation?.breakEnd ? toMinutes(typed.consultation.breakEnd) : null;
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

const extractSlotConfig = extractDoctorSlotConfig;

export async function doctorSlots(userId: string) {
  await getPublicDoctor(userId);
  const profile = await prisma.doctorProfile.findUniqueOrThrow({ where: { userId } });
  const pData = profile.professionalData as DoctorProfessionalData | null;
  const cfg = extractSlotConfig(pData);
  return openSlots(userId, profile.id, cfg.durationMinutes, {
    bufferMinutes: cfg.bufferMinutes,
    breakRange: cfg.breakRange,
    blockedDates: pData?.consultation?.blockedDates || [],
    limit: 240,
  });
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
    amount =
      pData?.consultation?.feeChat !== undefined
        ? Math.max(0, Math.round(Number(pData.consultation.feeChat) * 100))
        : 0;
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
      blockedDates: pData?.consultation?.blockedDates || [],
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
    const rawDuration = Number(cleanedPd?.consultation?.durationMinutes ?? 30);
    if (!isDraft && (!Number.isInteger(rawDuration) || rawDuration < 10 || rawDuration > 120)) {
      throw new AppError("Appointment duration must be between 10 and 120 minutes.", 400, "INVALID_DURATION");
    }
    const slotMinutes = Number.isInteger(rawDuration) && rawDuration >= 10 && rawDuration <= 120 ? rawDuration : 30;
    const rawBuffer = Number(cleanedPd?.consultation?.bufferMinutes ?? 0);
    if (!isDraft && (!Number.isInteger(rawBuffer) || rawBuffer < 0 || rawBuffer > 60)) {
      throw new AppError("Buffer time must be between 0 and 60 minutes.", 400, "INVALID_BUFFER");
    }
    const bufferMinutes = Number.isInteger(rawBuffer) && rawBuffer >= 0 && rawBuffer <= 60 ? rawBuffer : 0;

    const breakStartStr = cleanedPd?.consultation?.breakStart || "";
    const breakEndStr = cleanedPd?.consultation?.breakEnd || "";
    const breakStart = breakStartStr ? toMinutes(breakStartStr) : null;
    const breakEnd = breakEndStr ? toMinutes(breakEndStr) : null;
    if (!isDraft && ((breakStartStr && !breakEndStr) || (!breakStartStr && breakEndStr))) {
      throw new AppError("Please specify both break start and break end times, or leave both empty.", 400, "INVALID_BREAK");
    }
    if (!isDraft && ((breakStartStr && breakStart === null) || (breakEndStr && breakEnd === null))) {
      throw new AppError("Invalid break timing format.", 400, "INVALID_BREAK");
    }
    if (!isDraft && breakStart !== null && breakEnd !== null && breakStart >= breakEnd) {
      throw new AppError("Break end time must be after break start time.", 400, "INVALID_BREAK");
    }
    const breakRange = breakStart !== null && breakEnd !== null && breakStart < breakEnd ? { startMinute: breakStart, endMinute: breakEnd } : null;

    if (Array.isArray(cleanedPd?.consultation?.blockedDates)) {
      const todayIst = istDateKey(new Date());
      const uniqueDates = Array.from(new Set(cleanedPd.consultation.blockedDates)).sort();
      if (!isDraft && uniqueDates.some((d) => d < todayIst)) {
        throw new AppError("Previous dates cannot be blocked. Choose today or a future date.", 400, "PAST_DATE");
      }
      cleanedPd.consultation.blockedDates = uniqueDates;
    }

    const rulesToSave: Array<{ dayOfWeek: number; startMinute: number; endMinute: number; slotMinutes: number }> = [];

    for (const dayEntry of schedule) {
      if (!dayEntry.enabled) continue;
      const dayMeta = WEEKDAYS.find((w) => w.key === dayEntry.day);
      if (!dayMeta) continue;
      if (!Array.isArray(dayEntry.slots) || dayEntry.slots.length === 0) {
        if (!isDraft) throw new AppError(`Add at least one working interval on ${dayMeta.label}.`, 400, "INVALID_SLOT");
        continue;
      }
      const daySlots: Array<{ startMinute: number; endMinute: number }> = [];

      for (const slot of dayEntry.slots) {
        const startMinute = toMinutes(slot.startTime);
        const endMinute = toMinutes(slot.endTime);
        if (startMinute === null || endMinute === null || startMinute >= endMinute) {
          if (!isDraft) throw new AppError(`End time must be after start time on ${dayMeta.label}.`, 400, "INVALID_SLOT");
          continue;
        }
        for (const existingSlot of daySlots) {
          if (startMinute < existingSlot.endMinute && endMinute > existingSlot.startMinute) {
            if (!isDraft) {
              throw new AppError(`Overlapping working intervals detected on ${dayMeta.label}.`, 400, "SLOT_OVERLAP");
            }
          }
        }
        daySlots.push({ startMinute, endMinute });
        rulesToSave.push({ dayOfWeek: dayMeta.dayOfWeek, startMinute, endMinute, slotMinutes });
      }

      if (!isDraft && daySlots.length > 0) {
        const generated = generateDayPreviewSlots({
          intervals: daySlots,
          durationMinutes: slotMinutes,
          bufferMinutes,
          breakRange,
        });
        if (generated.length === 0) {
          throw new AppError(
            `Working intervals on ${dayMeta.label} must accommodate at least one complete ${slotMinutes}-minute appointment outside break timings.`,
            400,
            "INVALID_SLOT",
          );
        }
      }
    }
    if (!isDraft && rulesToSave.length === 0) {
      throw new AppError("Enable at least one working day with a valid working interval.", 400, "INVALID_SLOT");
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
  const rawBlockedDates =
    normalized.blockedDates !== undefined ? normalized.blockedDates : existingPd.consultation?.blockedDates || [];
  const todayIst = istDateKey(new Date());
  const blockedDates = Array.from(new Set(rawBlockedDates)).sort();
  if (normalized.blockedDates !== undefined && blockedDates.some((d) => d < todayIst)) {
    throw new AppError("Previous dates cannot be blocked. Choose today or a future date.", 400, "PAST_DATE");
  }

  if (!Number.isInteger(durationMinutes) || durationMinutes < 10 || durationMinutes > 120) {
    throw new AppError("Appointment duration must be between 10 and 120 minutes.", 400, "INVALID_DURATION");
  }
  if (!Number.isInteger(bufferMinutes) || bufferMinutes < 0 || bufferMinutes > 60) {
    throw new AppError("Buffer time must be between 0 and 60 minutes.", 400, "INVALID_BUFFER");
  }

  const breakStartMin = breakStartStr ? toMinutes(breakStartStr) : null;
  const breakEndMin = breakEndStr ? toMinutes(breakEndStr) : null;
  if ((breakStartStr && !breakEndStr) || (!breakStartStr && breakEndStr)) {
    throw new AppError("Please specify both break start and break end times, or leave both empty.", 400, "INVALID_BREAK");
  }
  if ((breakStartStr && breakStartMin === null) || (breakEndStr && breakEndMin === null)) {
    throw new AppError("Invalid break timing format.", 400, "INVALID_BREAK");
  }
  if (breakStartMin !== null && breakEndMin !== null && breakStartMin >= breakEndMin) {
    throw new AppError("Break end time must be after break start time.", 400, "INVALID_BREAK");
  }
  const breakRange =
    breakStartMin !== null && breakEndMin !== null && breakStartMin < breakEndMin
      ? { startMinute: breakStartMin, endMinute: breakEndMin }
      : null;

  if (rules.length === 0) {
    throw new AppError("Enable at least one working day with a valid working interval.", 400, "INVALID_SLOT");
  }

  // Validate per-day intervals: end > start, no duplicates, no overlaps, and >= 1 valid appointment slot
  const byDay = new Map<number, Array<{ startMinute: number; endMinute: number }>>();
  for (const rule of rules) {
    const dayLabel = WEEKDAYS.find((w) => w.dayOfWeek === rule.dayOfWeek)?.label || `Day ${rule.dayOfWeek}`;
    if (rule.endMinute <= rule.startMinute) {
      throw new AppError(`End time must be after start time on ${dayLabel}.`, 400, "INVALID_SLOT");
    }
    const existingForDay = byDay.get(rule.dayOfWeek) || [];
    for (const prev of existingForDay) {
      if (prev.startMinute === rule.startMinute && prev.endMinute === rule.endMinute) {
        throw new AppError(`Duplicate working interval on ${dayLabel}.`, 400, "DUPLICATE_SLOT");
      }
      if (rule.startMinute < prev.endMinute && rule.endMinute > prev.startMinute) {
        throw new AppError(`Overlapping working intervals detected on ${dayLabel}.`, 400, "SLOT_OVERLAP");
      }
    }
    existingForDay.push({ startMinute: rule.startMinute, endMinute: rule.endMinute });
    byDay.set(rule.dayOfWeek, existingForDay);
  }

  for (const [dayOfWeek, intervals] of byDay.entries()) {
    const dayLabel = WEEKDAYS.find((w) => w.dayOfWeek === dayOfWeek)?.label || `Day ${dayOfWeek}`;
    const generated = generateDayPreviewSlots({
      intervals,
      durationMinutes,
      bufferMinutes,
      breakRange,
    });
    if (generated.length === 0) {
      throw new AppError(
        `Working intervals on ${dayLabel} must accommodate at least one complete ${durationMinutes}-minute appointment outside break timings.`,
        400,
        "INVALID_SLOT",
      );
    }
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
  const rows = await prisma.booking.findMany({
    where: { memberId, module: "DOCTORS" },
    include: {
      provider: {
        select: {
          id: true,
          name: true,
          doctorProfile: {
            select: {
              specialization: true,
              city: true,
              clinicName: true,
              clinicAddress: true,
              professionalData: true,
            },
          },
          verificationRequests: {
            where: { module: "DOCTORS" },
            select: { status: true },
            take: 1,
          },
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
      paymentOrder: {
        select: {
          id: true,
          status: true,
          amountMinor: true,
          provider: true,
          providerPaymentId: true,
          paidAt: true,
          createdAt: true,
          refunds: {
            select: {
              id: true,
              amountMinor: true,
              status: true,
              reason: true,
              createdAt: true,
            },
            orderBy: { createdAt: "desc" },
          },
        },
      },
    },
    orderBy: { startsAt: "desc" },
  });

  return rows.map((row) => {
    const pd = row.provider.doctorProfile?.professionalData as DoctorProfessionalData | null | undefined;
    const avatarFileId = pd?.personal?.avatarFileId || null;
    const isVerified = row.provider.verificationRequests[0]?.status === "APPROVED";
    return {
      id: row.id,
      startsAt: row.startsAt,
      endsAt: row.endsAt,
      status: row.status,
      amountMinor: row.amountMinor,
      mode: row.mode,
      cancelReason: row.cancelReason,
      meetingLink: row.meetingLink,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      provider: {
        id: row.provider.id,
        name: row.provider.name,
        avatarFileId,
        isVerified,
        specialization: row.provider.doctorProfile?.specialization || "Women's Health",
        clinicName: row.provider.doctorProfile?.clinicName || "",
        clinicAddress: row.provider.doctorProfile?.clinicAddress || "",
        city: row.provider.doctorProfile?.city || "",
      },
      prescription: row.prescription,
      review: row.review,
      paymentOrder: row.paymentOrder,
    };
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
      member: {
        select: {
          id: true,
          name: true,
          memberProfile: { select: { gender: true, dateOfBirth: true } },
        },
      },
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
              professionalData: true,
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

const ALLOWED_PAGE_SIZES = new Set([10, 25, 50, 100]);

function normalizePageSize(raw?: number | string | null): number {
  const n = Number(raw);
  return ALLOWED_PAGE_SIZES.has(n) ? n : 10;
}

function normalizePageNumber(raw?: number | string | null): number {
  const n = Number(raw);
  return Number.isInteger(n) && n >= 1 ? n : 1;
}

function parseIstDateStart(ymd?: string | null): Date | null {
  if (!ymd || !/^\d{4}-\d{2}-\d{2}$/.test(ymd)) return null;
  const [y, m, d] = ymd.split("-").map(Number);
  return fromLocal(y, m, d, 0);
}

function parseIstDateEnd(ymd?: string | null): Date | null {
  if (!ymd || !/^\d{4}-\d{2}-\d{2}$/.test(ymd)) return null;
  const [y, m, d] = ymd.split("-").map(Number);
  return fromLocal(y, m, d, 24 * 60 - 1);
}

export async function doctorConsultationsQuery(
  providerId: string,
  params: {
    tab?: string | null;
    q?: string | null;
    mode?: string | null;
    status?: string | null;
    from?: string | null;
    to?: string | null;
    sort?: string | null;
    page?: number | string | null;
    pageSize?: number | string | null;
  } = {},
) {
  const now = new Date();
  const todayParts = localDateParts(now);
  const todayStart = fromLocal(todayParts.year, todayParts.month, todayParts.day, 0);
  const todayEnd = fromLocal(todayParts.year, todayParts.month, todayParts.day, 24 * 60);

  const baseWhere: Prisma.BookingWhereInput = { providerId, module: "DOCTORS" };

  const [allCount, todayCount, upcomingCount, pendingCount, confirmedCount, inProgressCount, completedCount, cancelledCount] = await Promise.all([
    prisma.booking.count({ where: baseWhere }),
    prisma.booking.count({
      where: {
        ...baseWhere,
        startsAt: { gte: todayStart, lt: todayEnd },
        status: { in: ["CONFIRMED", "IN_PROGRESS", "COMPLETED", "PENDING"] },
      },
    }),
    prisma.booking.count({
      where: {
        ...baseWhere,
        status: "CONFIRMED",
        endsAt: { gt: now },
      },
    }),
    prisma.booking.count({
      where: { ...baseWhere, status: { in: ["PENDING", "PENDING_PAYMENT"] } },
    }),
    prisma.booking.count({
      where: { ...baseWhere, status: "CONFIRMED" },
    }),
    prisma.booking.count({
      where: { ...baseWhere, status: "IN_PROGRESS" },
    }),
    prisma.booking.count({
      where: { ...baseWhere, status: "COMPLETED" },
    }),
    prisma.booking.count({
      where: { ...baseWhere, status: { in: ["CANCELLED", "REJECTED", "REFUNDED", "NO_SHOW"] } },
    }),
  ]);

  const tab = params.tab || "all";
  const tabWhere: Prisma.BookingWhereInput =
    tab === "today"
      ? { startsAt: { gte: todayStart, lt: todayEnd }, status: { in: ["CONFIRMED", "IN_PROGRESS", "COMPLETED", "PENDING"] } }
      : tab === "upcoming"
        ? { status: "CONFIRMED", endsAt: { gt: now } }
        : tab === "inProgress"
          ? { status: "IN_PROGRESS" }
          : tab === "completed"
            ? { status: "COMPLETED" }
            : tab === "cancelled"
              ? { status: { in: ["CANCELLED", "REJECTED", "REFUNDED", "NO_SHOW"] } }
              : {};

  const q = params.q?.trim();
  const mode = params.mode && params.mode !== "ALL" ? params.mode : undefined;
  const status = params.status && params.status !== "ALL" ? params.status : undefined;
  const fromDate = parseIstDateStart(params.from);
  const toDate = parseIstDateEnd(params.to);

  const dateFilter: Prisma.DateTimeFilter | undefined =
    fromDate || toDate
      ? {
          ...(fromDate ? { gte: fromDate } : {}),
          ...(toDate ? { lte: toDate } : {}),
        }
      : undefined;

  const where: Prisma.BookingWhereInput = {
    ...baseWhere,
    ...tabWhere,
    ...(mode ? { mode } : {}),
    ...(status ? { status: status as Prisma.EnumBookingStatusFilter["equals"] } : {}),
    ...(dateFilter ? { startsAt: dateFilter } : {}),
    ...(q
      ? {
          OR: [
            { id: { contains: q, mode: "insensitive" } },
            { member: { name: { contains: q, mode: "insensitive" } } },
          ],
        }
      : {}),
  };

  const pageSize = normalizePageSize(params.pageSize);
  const requestedPage = normalizePageNumber(params.page);
  const total = await prisma.booking.count({ where });
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const page = Math.min(requestedPage, pageCount);
  const skip = (page - 1) * pageSize;

  const sort = params.sort || "soonest";
  const orderBy: Prisma.BookingOrderByWithRelationInput[] =
    sort === "oldest"
      ? [{ startsAt: "asc" }, { id: "asc" }]
      : sort === "newest"
        ? [{ startsAt: "desc" }, { id: "asc" }]
        : [{ startsAt: "desc" }, { id: "asc" }];

  const rows = await prisma.booking.findMany({
    where,
    include: {
      member: {
        select: {
          id: true,
          name: true,
          memberProfile: { select: { avatarKey: true } },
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
      prescription: { select: { id: true, createdAt: true } },
    },
    orderBy,
    skip,
    take: pageSize,
  });

  const lifecycleMap = await getConsultationLifecycleTimestamps(rows.map((r) => r.id));

  return {
    serverNow: new Date().toISOString(),
    items: rows.map((r) => {
      const life = lifecycleMap.get(r.id);
      return {
        id: r.id,
        startsAt: r.startsAt.toISOString(),
        endsAt: r.endsAt.toISOString(),
        status: r.status,
        mode: r.mode,
        amountMinor: r.amountMinor,
        createdAt: r.createdAt.toISOString(),
        updatedAt: r.updatedAt.toISOString(),
        cancelReason: r.cancelReason,
        consultationStartedAt: life?.consultationStartedAt ?? null,
        consultationCompletedAt: life?.consultationCompletedAt ?? null,
        consultationDurationSeconds: life?.consultationDurationSeconds ?? null,
        member: {
          id: r.member.id,
          name: r.member.name,
          avatarKey: r.member.memberProfile?.avatarKey || null,
        },
        paymentOrder: r.paymentOrder
          ? {
              ...r.paymentOrder,
              paidAt: r.paymentOrder.paidAt ? r.paymentOrder.paidAt.toISOString() : null,
            }
          : null,
        prescription: r.prescription
          ? { id: r.prescription.id, createdAt: r.prescription.createdAt.toISOString() }
          : null,
      };
    }),
    total,
    page,
    pageSize,
    pageCount,
    counts: {
      all: allCount,
      today: todayCount,
      upcoming: upcomingCount,
      pending: pendingCount,
      confirmed: confirmedCount,
      inProgress: inProgressCount,
      completed: completedCount,
      cancelled: cancelledCount,
    },
  };
}

function countMedicationsInContent(content: string): number {
  const lines = content.split(/\r?\n/);
  const medStart = lines.findIndex((l) => l.trim().toLowerCase() === "medications");
  if (medStart === -1) return 0;
  let count = 0;
  for (let i = medStart + 1; i < lines.length; i += 1) {
    const trimmed = lines[i].trim();
    if (!trimmed) break;
    if (/^\d+\./.test(trimmed) && !trimmed.toLowerCase().startsWith("none")) {
      count += 1;
    }
  }
  return count;
}

export async function doctorPrescriptionsQuery(
  doctorId: string,
  params: {
    q?: string | null;
    from?: string | null;
    to?: string | null;
    mode?: string | null;
    sort?: string | null;
    page?: number | string | null;
    pageSize?: number | string | null;
  } = {},
) {
  const now = new Date();
  const todayParts = localDateParts(now);
  const todayStart = fromLocal(todayParts.year, todayParts.month, todayParts.day, 0);
  const monthStart = fromLocal(todayParts.year, todayParts.month, 1, 0);

  const baseWhere: Prisma.PrescriptionWhereInput = { doctorId };
  const [totalSaved, createdToday, createdThisMonth] = await Promise.all([
    prisma.prescription.count({ where: baseWhere }),
    prisma.prescription.count({ where: { ...baseWhere, createdAt: { gte: todayStart } } }),
    prisma.prescription.count({ where: { ...baseWhere, createdAt: { gte: monthStart } } }),
  ]);

  const q = params.q?.trim();
  const mode = params.mode && params.mode !== "ALL" ? params.mode : undefined;
  const fromDate = parseIstDateStart(params.from);
  const toDate = parseIstDateEnd(params.to);

  const where: Prisma.PrescriptionWhereInput = {
    ...baseWhere,
    ...((fromDate || toDate)
      ? {
          createdAt: {
            ...(fromDate ? { gte: fromDate } : {}),
            ...(toDate ? { lte: toDate } : {}),
          },
        }
      : {}),
    ...(mode ? { booking: { mode } } : {}),
    ...(q
      ? {
          OR: [
            { id: { contains: q, mode: "insensitive" } },
            { bookingId: { contains: q, mode: "insensitive" } },
            { booking: { member: { name: { contains: q, mode: "insensitive" } } } },
          ],
        }
      : {}),
  };

  const pageSize = normalizePageSize(params.pageSize);
  const requestedPage = normalizePageNumber(params.page);
  const total = await prisma.prescription.count({ where });
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const page = Math.min(requestedPage, pageCount);
  const skip = (page - 1) * pageSize;

  const orderBy: Prisma.PrescriptionOrderByWithRelationInput[] =
    params.sort === "oldest" ? [{ createdAt: "asc" }, { id: "asc" }] : [{ createdAt: "desc" }, { id: "asc" }];

  const rows = await prisma.prescription.findMany({
    where,
    include: {
      booking: {
        select: {
          id: true,
          startsAt: true,
          endsAt: true,
          mode: true,
          status: true,
          member: {
            select: {
              id: true,
              name: true,
              memberProfile: { select: { avatarKey: true } },
            },
          },
        },
      },
    },
    orderBy,
    skip,
    take: pageSize,
  });

  return {
    items: rows.map((row) => ({
      id: row.id,
      bookingId: row.bookingId,
      createdAt: row.createdAt.toISOString(),
      medicationCount: countMedicationsInContent(row.content),
      booking: {
        id: row.booking.id,
        startsAt: row.booking.startsAt.toISOString(),
        endsAt: row.booking.endsAt.toISOString(),
        mode: row.booking.mode,
        status: row.booking.status,
        member: {
          id: row.booking.member.id,
          name: row.booking.member.name,
          avatarKey: row.booking.member.memberProfile?.avatarKey || null,
        },
      },
    })),
    total,
    page,
    pageSize,
    pageCount,
    stats: {
      totalSaved,
      createdToday,
      createdThisMonth,
    },
  };
}

function resolveReportingRange(period?: string | null, from?: string | null, to?: string | null): { fromDate: Date | null; toDate: Date | null } {
  const now = new Date();
  const today = localDateParts(now);
  if (period === "this_month") {
    return { fromDate: fromLocal(today.year, today.month, 1, 0), toDate: now };
  }
  if (period === "last_month") {
    const prevMonth = today.month === 1 ? 12 : today.month - 1;
    const prevYear = today.month === 1 ? today.year - 1 : today.year;
    const lastDay = new Date(Date.UTC(prevYear, prevMonth, 0)).getUTCDate();
    return {
      fromDate: fromLocal(prevYear, prevMonth, 1, 0),
      toDate: fromLocal(prevYear, prevMonth, lastDay, 24 * 60 - 1),
    };
  }
  if (period === "last_3_months") {
    const start = new Date(now.getTime() - 90 * 86_400_000);
    return { fromDate: start, toDate: now };
  }
  if (period === "this_year") {
    return { fromDate: fromLocal(today.year, 1, 1, 0), toDate: now };
  }
  if (period === "custom") {
    return { fromDate: parseIstDateStart(from), toDate: parseIstDateEnd(to) };
  }
  return { fromDate: null, toDate: null };
}

export async function doctorEarningsQuery(
  providerId: string,
  params: {
    period?: string | null;
    q?: string | null;
    paymentStatus?: string | null;
    payoutStatus?: string | null;
    mode?: string | null;
    from?: string | null;
    to?: string | null;
    sort?: string | null;
    page?: number | string | null;
    pageSize?: number | string | null;
  } = {},
) {
  const period = params.period || "all_time";
  const { fromDate, toDate } = resolveReportingRange(period, params.from, params.to);

  const periodCreatedFilter: Prisma.DateTimeFilter | undefined =
    fromDate || toDate
      ? {
          ...(fromDate ? { gte: fromDate } : {}),
          ...(toDate ? { lte: toDate } : {}),
        }
      : undefined;

  const baseOrderWhere: Prisma.PaymentOrderWhereInput = {
    module: "DOCTORS",
    booking: { providerId, module: "DOCTORS" },
    ...(periodCreatedFilter ? { createdAt: periodCreatedFilter } : {}),
  };

  const [allPeriodOrders, payouts, profile, freeLimitSetting, freeUsedCount] = await Promise.all([
    prisma.paymentOrder.findMany({
      where: baseOrderWhere,
      include: {
        booking: { select: { id: true, startsAt: true, mode: true, status: true, member: { select: { name: true } } } },
        commission: true,
        refunds: true,
      },
      orderBy: { createdAt: "asc" },
    }),
    prisma.payout.findMany({
      where: { providerId },
      orderBy: { createdAt: "desc" },
      take: 50,
    }),
    prisma.doctorProfile.findUnique({ where: { userId: providerId } }),
    prisma.platformSetting.findUnique({ where: { key: "doctor_free_consultation_limit" } }),
    prisma.booking.count({
      where: {
        providerId,
        module: "DOCTORS",
        amountMinor: 0,
        status: { in: ["CONFIRMED", "IN_PROGRESS", "COMPLETED"] },
      },
    }),
  ]);

  const paidPeriodOrders = allPeriodOrders.filter((o) => o.status === "PAID");
  const pendingPeriodOrders = allPeriodOrders.filter((o) => o.status === "PENDING" || o.status === "CREATED");
  const grossMinor = paidPeriodOrders.reduce((s, o) => s + o.amountMinor, 0);
  const commissionMinor = paidPeriodOrders.reduce((s, o) => s + (o.commission?.amountMinor ?? o.appliedCommissionMinor ?? 0), 0);
  const refundedMinor = allPeriodOrders.reduce(
    (s, o) => s + o.refunds.filter((r) => r.status === "PAID" || r.status === "REFUNDED").reduce((rs, r) => rs + r.amountMinor, 0),
    0,
  );
  const netMinor = Math.max(0, grossMinor - commissionMinor - refundedMinor);
  const pendingPaymentMinor = pendingPeriodOrders.reduce((s, o) => s + o.amountMinor, 0);

  const paidPayouts = payouts.filter((p) => p.status === "PAID");
  const paidOutMinor = paidPayouts.reduce((s, p) => s + p.amountMinor, 0);
  const pendingSettlementMinor = Math.max(0, netMinor - paidOutMinor);
  const lastPayoutAt = paidPayouts[0]?.createdAt ? paidPayouts[0].createdAt.toISOString() : null;

  // Revenue time-series grouped by IST date/month
  const seriesMap = new Map<string, { label: string; grossMinor: number; commissionMinor: number; netMinor: number }>();
  for (const order of paidPeriodOrders) {
    const dt = order.paidAt || order.createdAt;
    const key = new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", day: "2-digit", month: "short" }).format(dt);
    const comm = order.commission?.amountMinor ?? order.appliedCommissionMinor ?? 0;
    const ref = order.refunds.filter((r) => r.status === "PAID" || r.status === "REFUNDED").reduce((rs, r) => rs + r.amountMinor, 0);
    const cur = seriesMap.get(key) || { label: key, grossMinor: 0, commissionMinor: 0, netMinor: 0 };
    cur.grossMinor += order.amountMinor;
    cur.commissionMinor += comm;
    cur.netMinor += Math.max(0, order.amountMinor - comm - ref);
    seriesMap.set(key, cur);
  }

  // Consultation mode revenue breakdown (enabled modes + modes with historical records)
  const pd = profile?.professionalData as DoctorProfessionalData | null;
  const enabledModes = new Set(pd?.consultation?.selectedModes || (profile?.modes === "BOTH" ? ["IN_PERSON", "ONLINE"] : profile?.modes ? [profile.modes] : []));
  const modeMap = new Map<string, { mode: string; count: number; grossMinor: number; commissionMinor: number; netMinor: number }>();
  for (const m of enabledModes) {
    modeMap.set(m, { mode: m, count: 0, grossMinor: 0, commissionMinor: 0, netMinor: 0 });
  }
  for (const order of paidPeriodOrders) {
    const m = order.booking?.mode || "IN_PERSON";
    const comm = order.commission?.amountMinor ?? order.appliedCommissionMinor ?? 0;
    const ref = order.refunds.filter((r) => r.status === "PAID" || r.status === "REFUNDED").reduce((rs, r) => rs + r.amountMinor, 0);
    const cur = modeMap.get(m) || { mode: m, count: 0, grossMinor: 0, commissionMinor: 0, netMinor: 0 };
    cur.count += 1;
    cur.grossMinor += order.amountMinor;
    cur.commissionMinor += comm;
    cur.netMinor += Math.max(0, order.amountMinor - comm - ref);
    modeMap.set(m, cur);
  }

  // Recent financial activity
  const recentActivity: Array<{ id: string; type: string; title: string; amountMinor: number; status: string; timestamp: string }> = [];
  for (const order of [...allPeriodOrders].reverse().slice(0, 8)) {
    if (order.status === "PAID") {
      recentActivity.push({
        id: `pay-${order.id}`,
        type: "PAYMENT",
        title: `Consultation payment received · ${order.booking?.member.name || "Patient"}`,
        amountMinor: order.amountMinor,
        status: "PAID",
        timestamp: (order.paidAt || order.createdAt).toISOString(),
      });
    }
    for (const rf of order.refunds) {
      recentActivity.push({
        id: `ref-${rf.id}`,
        type: "REFUND",
        title: `Refund ${rf.status.toLowerCase()} · ${order.booking?.member.name || "Patient"}`,
        amountMinor: rf.amountMinor,
        status: rf.status,
        timestamp: rf.createdAt.toISOString(),
      });
    }
  }
  for (const p of payouts.slice(0, 4)) {
    recentActivity.push({
      id: `payout-${p.id}`,
      type: "PAYOUT",
      title: `Payout ${p.status === "PAID" ? "completed" : "recorded"}`,
      amountMinor: p.amountMinor,
      status: p.status,
      timestamp: p.createdAt.toISOString(),
    });
  }
  recentActivity.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

  // Filtered + paginated table query
  const q = params.q?.trim();
  const paymentStatus = params.paymentStatus && params.paymentStatus !== "ALL" ? params.paymentStatus : undefined;
  const payoutStatus = params.payoutStatus && params.payoutStatus !== "ALL" ? params.payoutStatus : undefined;
  const modeFilter = params.mode && params.mode !== "ALL" ? params.mode : undefined;

  const payoutDerivedPaymentFilter: Prisma.PaymentOrderWhereInput =
    payoutStatus === "PENDING_SETTLEMENT"
      ? { status: "PAID" }
      : payoutStatus === "AWAITING_PAYMENT"
        ? { status: { in: ["PENDING", "CREATED"] } }
        : payoutStatus === "REVERSED"
          ? { status: "REFUNDED" }
          : payoutStatus === "NOT_ELIGIBLE"
            ? { status: "FAILED" }
            : {};

  const tableWhere: Prisma.PaymentOrderWhereInput = {
    ...baseOrderWhere,
    ...payoutDerivedPaymentFilter,
    ...(paymentStatus ? { status: paymentStatus as Prisma.EnumPaymentStatusFilter["equals"] } : {}),
    ...(modeFilter ? { booking: { providerId, module: "DOCTORS", mode: modeFilter } } : {}),
    ...(q
      ? {
          OR: [
            { id: { contains: q, mode: "insensitive" } },
            { providerPaymentId: { contains: q, mode: "insensitive" } },
            { bookingId: { contains: q, mode: "insensitive" } },
            { booking: { member: { name: { contains: q, mode: "insensitive" } } } },
          ],
        }
      : {}),
  };

  const pageSize = normalizePageSize(params.pageSize);
  const requestedPage = normalizePageNumber(params.page);
  const total = await prisma.paymentOrder.count({ where: tableWhere });
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const page = Math.min(requestedPage, pageCount);
  const skip = (page - 1) * pageSize;

  const orderBy: Prisma.PaymentOrderOrderByWithRelationInput[] =
    params.sort === "oldest"
      ? [{ createdAt: "asc" }, { id: "asc" }]
      : params.sort === "amount_desc"
        ? [{ amountMinor: "desc" }, { id: "asc" }]
        : params.sort === "amount_asc"
          ? [{ amountMinor: "asc" }, { id: "asc" }]
          : [{ createdAt: "desc" }, { id: "asc" }];

  const pagedOrders = await prisma.paymentOrder.findMany({
    where: tableWhere,
    include: {
      booking: {
        select: {
          id: true,
          startsAt: true,
          endsAt: true,
          mode: true,
          status: true,
          member: { select: { id: true, name: true } },
        },
      },
      commission: true,
      refunds: true,
    },
    orderBy,
    skip,
    take: pageSize,
  });

  const parsedFreeLimit = Number(freeLimitSetting?.value);
  const freeConsultationsLimit = Number.isInteger(parsedFreeLimit) && parsedFreeLimit >= 0 ? parsedFreeLimit : null;

  return {
    items: pagedOrders.map((o) => {
      const rateBps = o.commission?.rateBps ?? o.appliedCommissionRateBps ?? 0;
      const commMinor = o.commission?.amountMinor ?? o.appliedCommissionMinor ?? 0;
      const refMinor = o.refunds
        .filter((r) => r.status === "PAID" || r.status === "REFUNDED")
        .reduce((s, r) => s + r.amountMinor, 0);
      const net = o.status === "PAID" ? Math.max(0, o.amountMinor - commMinor - refMinor) : 0;
      return {
        id: o.id,
        bookingId: o.bookingId,
        provider: o.provider,
        providerPaymentId: o.providerPaymentId,
        status: o.status,
        amountMinor: o.amountMinor,
        commissionRateBps: rateBps,
        commissionMinor: commMinor,
        refundedMinor: refMinor,
        netMinor: net,
        createdAt: o.createdAt.toISOString(),
        paidAt: o.paidAt ? o.paidAt.toISOString() : null,
        booking: o.booking
          ? {
              id: o.booking.id,
              startsAt: o.booking.startsAt.toISOString(),
              endsAt: o.booking.endsAt.toISOString(),
              mode: o.booking.mode,
              status: o.booking.status,
              memberName: o.booking.member.name,
            }
          : null,
        refunds: o.refunds.map((rf) => ({
          id: rf.id,
          amountMinor: rf.amountMinor,
          status: rf.status,
          reason: rf.reason,
          createdAt: rf.createdAt.toISOString(),
        })),
      };
    }),
    total,
    page,
    pageSize,
    pageCount,
    summary: {
      grossMinor,
      commissionMinor,
      refundedMinor,
      netMinor,
      paidCount: paidPeriodOrders.length,
      pendingPaymentCount: pendingPeriodOrders.length,
      pendingPaymentMinor,
      paidOutMinor,
      pendingSettlementMinor,
      lastPayoutAt,
      freeConsultationsUsed: freeUsedCount,
      freeConsultationsLimit,
      maskedPayoutAccount: pd?.payout?.accountNumberMasked || null,
      upiId: pd?.payout?.upiId || null,
    },
    revenueSeries: [...seriesMap.values()],
    modeBreakdown: [...modeMap.values()],
    recentActivity: recentActivity.slice(0, 8),
    payouts: payouts.map((p) => ({
      id: p.id,
      amountMinor: p.amountMinor,
      status: p.status,
      reference: p.note,
      createdAt: p.createdAt.toISOString(),
    })),
  };
}

export async function doctorPatientsQuery(
  providerId: string,
  params: {
    tab?: string | null;
    visitStatus?: string | null;
    q?: string | null;
    mode?: string | null;
    from?: string | null;
    to?: string | null;
    sort?: string | null;
    page?: number | string | null;
    pageSize?: number | string | null;
  } = {},
) {
  const now = new Date();
  const nowMs = now.getTime();
  const todayParts = localDateParts(now);
  const monthStart = fromLocal(todayParts.year, todayParts.month, 1, 0);

  const [bookings, conversations] = await Promise.all([
    prisma.booking.findMany({
      where: { providerId, module: "DOCTORS" },
      select: {
        id: true,
        memberId: true,
        startsAt: true,
        endsAt: true,
        status: true,
        mode: true,
        createdAt: true,
        updatedAt: true,
        member: {
          select: {
            id: true,
            name: true,
            memberProfile: { select: { avatarKey: true } },
          },
        },
        prescription: { select: { id: true, createdAt: true } },
      },
      orderBy: [{ startsAt: "desc" }, { id: "asc" }],
    }),
    prisma.conversation.findMany({
      where: { module: "DOCTORS", participants: { some: { userId: providerId } } },
      select: { participants: { select: { userId: true } } },
    }),
  ]);

  const conversationMemberIds = new Set<string>();
  for (const conv of conversations) {
    for (const p of conv.participants) {
      if (p.userId !== providerId) conversationMemberIds.add(p.userId);
    }
  }

  type PatientBucket = {
    id: string;
    name: string;
    avatarKey: string | null;
    bookingIds: string[];
    bookings: typeof bookings;
    totalAppointments: number;
    completedCount: number;
    upcomingCount: number;
    prescriptionCount: number;
    firstAppointmentAt: Date;
    lastCompletedAt: Date | null;
    nextUpcomingAt: Date | null;
    latestBookedAt: Date;
    modes: Set<string>;
    hasConversation: boolean;
  };

  const patientMap = new Map<string, PatientBucket>();
  for (const b of bookings) {
    let bucket = patientMap.get(b.memberId);
    if (!bucket) {
      bucket = {
        id: b.member.id,
        name: b.member.name,
        avatarKey: b.member.memberProfile?.avatarKey || null,
        bookingIds: [],
        bookings: [],
        totalAppointments: 0,
        completedCount: 0,
        upcomingCount: 0,
        prescriptionCount: 0,
        firstAppointmentAt: b.startsAt,
        lastCompletedAt: null,
        nextUpcomingAt: null,
        latestBookedAt: b.createdAt,
        modes: new Set<string>(),
        hasConversation: conversationMemberIds.has(b.memberId),
      };
      patientMap.set(b.memberId, bucket);
    }
    bucket.bookingIds.push(b.id);
    bucket.bookings.push(b);
    bucket.totalAppointments += 1;
    if (b.startsAt < bucket.firstAppointmentAt) bucket.firstAppointmentAt = b.startsAt;
    if (b.createdAt > bucket.latestBookedAt) bucket.latestBookedAt = b.createdAt;
    if (b.mode) bucket.modes.add(b.mode);
    if (b.prescription) bucket.prescriptionCount += 1;

    if (b.status === "COMPLETED") {
      bucket.completedCount += 1;
      if (!bucket.lastCompletedAt || b.startsAt > bucket.lastCompletedAt) {
        bucket.lastCompletedAt = b.startsAt;
      }
    }

    const isUpcoming =
      b.endsAt.getTime() > nowMs &&
      ["CONFIRMED", "IN_PROGRESS", "PENDING", "PENDING_PAYMENT"].includes(b.status);
    if (isUpcoming) {
      bucket.upcomingCount += 1;
      if (!bucket.nextUpcomingAt || b.startsAt < bucket.nextUpcomingAt) {
        bucket.nextUpcomingAt = b.startsAt;
      }
    }
  }

  const allPatients = [...patientMap.values()];

  const totalPatients = allPatients.length;
  const newThisMonth = allPatients.filter((p) => p.firstAppointmentAt >= monthStart).length;
  const withUpcoming = allPatients.filter((p) => p.upcomingCount > 0).length;
  const withCompleted = allPatients.filter((p) => p.completedCount > 0).length;
  const returningPatients = allPatients.filter((p) => p.completedCount >= 2).length;
  const withPrescriptions = allPatients.filter((p) => p.prescriptionCount > 0).length;
  const awaitingFirstCompleted = totalPatients - withCompleted;

  const q = params.q?.trim().toLowerCase() || "";
  const tab = params.tab || "all";
  const visitStatus = params.visitStatus || "ALL";
  const modeFilter = params.mode && params.mode !== "ALL" ? params.mode : null;
  const fromDate = parseIstDateStart(params.from);
  const toDate = parseIstDateEnd(params.to);

  let filtered = allPatients.filter((p) => {
    if (tab === "upcoming" && p.upcomingCount === 0) return false;
    if (tab === "previouslyConsulted" && p.completedCount === 0) return false;
    if (tab === "returning" && p.completedCount < 2) return false;

    if (visitStatus === "UPCOMING" && p.upcomingCount === 0) return false;
    if (visitStatus === "COMPLETED" && p.completedCount === 0) return false;
    if (visitStatus === "NEW" && p.completedCount > 0) return false;
    if (visitStatus === "RETURNING" && p.completedCount < 2) return false;
    if (visitStatus === "WITH_PRESCRIPTIONS" && p.prescriptionCount === 0) return false;

    if (q) {
      const nameMatch = p.name.toLowerCase().includes(q);
      const refMatch = p.bookingIds.some((id) => id.toLowerCase().includes(q));
      if (!nameMatch && !refMatch) return false;
    }

    if (modeFilter && !p.modes.has(modeFilter)) return false;

    if (fromDate || toDate) {
      const hasInRange = p.bookings.some((b) => {
        if (fromDate && b.startsAt < fromDate) return false;
        if (toDate && b.startsAt > toDate) return false;
        return true;
      });
      if (!hasInRange) return false;
    }

    return true;
  });

  const sort = params.sort || "recently_booked";
  filtered = [...filtered].sort((a, b) => {
    if (sort === "next_upcoming") {
      const ta = a.nextUpcomingAt ? a.nextUpcomingAt.getTime() : Number.MAX_SAFE_INTEGER;
      const tb = b.nextUpcomingAt ? b.nextUpcomingAt.getTime() : Number.MAX_SAFE_INTEGER;
      return ta - tb || a.id.localeCompare(b.id);
    }
    if (sort === "recently_consulted") {
      const ta = a.lastCompletedAt ? a.lastCompletedAt.getTime() : 0;
      const tb = b.lastCompletedAt ? b.lastCompletedAt.getTime() : 0;
      return tb - ta || a.id.localeCompare(b.id);
    }
    if (sort === "most_appointments") {
      return b.totalAppointments - a.totalAppointments || a.id.localeCompare(b.id);
    }
    return b.latestBookedAt.getTime() - a.latestBookedAt.getTime() || a.id.localeCompare(b.id);
  });

  const pageSize = normalizePageSize(params.pageSize);
  const requestedPage = normalizePageNumber(params.page);
  const total = filtered.length;
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const page = Math.min(requestedPage, pageCount);
  const skip = (page - 1) * pageSize;
  const paged = filtered.slice(skip, skip + pageSize);

  const upcomingVisits = bookings
    .filter(
      (b) =>
        b.endsAt.getTime() > nowMs &&
        ["CONFIRMED", "IN_PROGRESS", "PENDING", "PENDING_PAYMENT"].includes(b.status),
    )
    .sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime())
    .slice(0, 6)
    .map((b) => ({
      bookingId: b.id,
      patientId: b.member.id,
      patientName: b.member.name,
      startsAt: b.startsAt.toISOString(),
      endsAt: b.endsAt.toISOString(),
      mode: b.mode,
      status: b.status,
    }));

  const activityEvents: Array<{ id: string; type: string; title: string; patientName: string; timestamp: string }> = [];
  for (const b of bookings.slice(0, 12)) {
    activityEvents.push({
      id: `bk-${b.id}`,
      type: b.status === "COMPLETED" ? "COMPLETED" : "APPOINTMENT",
      title:
        b.status === "COMPLETED"
          ? "Consultation completed"
          : b.status === "CONFIRMED"
            ? "Appointment confirmed"
            : "Appointment booked",
      patientName: b.member.name,
      timestamp: b.updatedAt.toISOString(),
    });
    if (b.prescription) {
      activityEvents.push({
        id: `rx-${b.prescription.id}`,
        type: "PRESCRIPTION",
        title: "Prescription created",
        patientName: b.member.name,
        timestamp: b.prescription.createdAt.toISOString(),
      });
    }
  }
  activityEvents.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

  return {
    items: paged.map((p) => {
      const visitBadge =
        p.completedCount >= 2
          ? "Returning Patient"
          : p.upcomingCount > 0
            ? "Upcoming Visit"
            : p.completedCount === 1
              ? "Previously Consulted"
              : "New Patient";
      return {
        id: p.id,
        name: p.name,
        avatarKey: p.avatarKey,
        totalAppointments: p.totalAppointments,
        completedCount: p.completedCount,
        upcomingCount: p.upcomingCount,
        prescriptionCount: p.prescriptionCount,
        lastCompletedAt: p.lastCompletedAt ? p.lastCompletedAt.toISOString() : null,
        nextUpcomingAt: p.nextUpcomingAt ? p.nextUpcomingAt.toISOString() : null,
        modes: [...p.modes],
        visitBadge,
        hasConversation: p.hasConversation,
      };
    }),
    total,
    page,
    pageSize,
    pageCount,
    stats: {
      totalPatients,
      newThisMonth,
      withUpcoming,
      withCompleted,
      returningPatients,
      withPrescriptions,
      awaitingFirstCompleted,
    },
    tabCounts: {
      all: totalPatients,
      upcoming: withUpcoming,
      previouslyConsulted: withCompleted,
      returning: returningPatients,
    },
    upcomingVisits,
    recentActivity: activityEvents.slice(0, 8),
  };
}

export async function doctorPatientDetail(providerId: string, patientId: string) {
  const [bookings, conversations] = await Promise.all([
    prisma.booking.findMany({
      where: { providerId, memberId: patientId, module: "DOCTORS" },
      include: {
        member: {
          select: {
            id: true,
            name: true,
            memberProfile: { select: { avatarKey: true } },
          },
        },
        paymentOrder: { select: { id: true, status: true, amountMinor: true, paidAt: true } },
        prescription: { select: { id: true, createdAt: true } },
      },
      orderBy: [{ startsAt: "desc" }, { id: "asc" }],
    }),
    prisma.conversation.findFirst({
      where: {
        module: "DOCTORS",
        AND: [
          { participants: { some: { userId: providerId } } },
          { participants: { some: { userId: patientId } } },
        ],
      },
      select: { id: true },
    }),
  ]);

  if (bookings.length === 0) {
    throw new AppError("Patient not found in your practice.", 404, "NOT_FOUND");
  }

  const nowMs = Date.now();
  const member = bookings[0].member;
  const firstAppointmentAt = bookings.reduce(
    (min, b) => (b.startsAt < min ? b.startsAt : min),
    bookings[0].startsAt,
  );
  const completedCount = bookings.filter((b) => b.status === "COMPLETED").length;
  const upcomingVisits = bookings
    .filter(
      (b) =>
        b.endsAt.getTime() > nowMs &&
        ["CONFIRMED", "IN_PROGRESS", "PENDING", "PENDING_PAYMENT"].includes(b.status),
    )
    .sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime());

  const prescriptions = bookings
    .filter((b) => Boolean(b.prescription))
    .map((b) => ({
      id: b.prescription!.id,
      bookingId: b.id,
      createdAt: b.prescription!.createdAt.toISOString(),
      appointmentDate: b.startsAt.toISOString(),
      mode: b.mode,
    }));

  const timeline: Array<{ label: string; time: string; ref: string }> = [];
  for (const b of bookings) {
    timeline.push({
      label: "Appointment booked",
      time: b.createdAt.toISOString(),
      ref: b.id.slice(0, 8),
    });
    if (b.status === "CONFIRMED" || b.status === "COMPLETED" || b.status === "IN_PROGRESS") {
      timeline.push({
        label: b.status === "COMPLETED" ? "Consultation completed" : "Consultation confirmed",
        time: b.updatedAt.toISOString(),
        ref: b.id.slice(0, 8),
      });
    }
    if (b.prescription) {
      timeline.push({
        label: "Prescription created",
        time: b.prescription.createdAt.toISOString(),
        ref: b.id.slice(0, 8),
      });
    }
  }
  timeline.sort((a, b) => new Date(b.time).getTime() - new Date(a.time).getTime());

  return {
    patient: {
      id: member.id,
      name: member.name,
      avatarKey: member.memberProfile?.avatarKey || null,
      firstAppointmentAt: firstAppointmentAt.toISOString(),
      totalAppointments: bookings.length,
      completedCount,
      upcomingCount: upcomingVisits.length,
      hasConversation: Boolean(conversations),
    },
    appointments: bookings.map((b) => ({
      id: b.id,
      startsAt: b.startsAt.toISOString(),
      endsAt: b.endsAt.toISOString(),
      mode: b.mode,
      status: b.status,
      amountMinor: b.amountMinor,
      paymentStatus: b.paymentOrder?.status || null,
      prescriptionId: b.prescription?.id || null,
    })),
    prescriptions,
    upcomingVisits: upcomingVisits.map((b) => ({
      id: b.id,
      startsAt: b.startsAt.toISOString(),
      endsAt: b.endsAt.toISOString(),
      mode: b.mode,
      status: b.status,
    })),
    timeline: timeline.slice(0, 15),
  };
}
