import type { Prisma } from "@prisma/client";
import { AppError } from "@/lib/errors";
import { isLawyerProfileComplete } from "@/lib/lawyer-profile";
import { WEEKDAYS } from "@/lib/locations";
import { encryptSensitive, maskAccountNumber } from "@/lib/secrets";
import { pageMeta, pageParams } from "@/lib/pagination";
import { localDateParts } from "@/lib/time";
import { prisma } from "@/server/database/prisma";
import { CACHE_PREFIX, cacheTtl, stableQuery, withCache } from "@/server/redis/cache";
import { invalidateMarketplace } from "@/server/redis/invalidate";
import { changeBookingStatus } from "@/server/services/booking-service";
import { bookFixedSlot, feeFromMode, openSlots, parseFee, replaceAvailability } from "@/server/services/schedule-service";
import { ensureDraft } from "@/server/services/verification-service";
import { notify, notifyAdmins } from "@/server/services/notification-service";
import type { lawyerProfileSchema } from "@/validations/profiles";
import type { z } from "zod";

export const publicLawyerSelect = {
  id: true,
  userId: true,
  practiceAreas: true,
  barCouncilId: true,
  qualifications: true,
  experienceYears: true,
  officeAddress: true,
  city: true,
  bio: true,
  feeMinor: true,
  feeOnlineMinor: true,
  feeInPersonMinor: true,
  modes: true,
  isDemo: true,
  professionalData: true,
  user: {
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      isDemo: true,
    },
  },
} as const;

function approvedWhere(extra: Prisma.LawyerProfileWhereInput = {}): Prisma.LawyerProfileWhereInput {
  return {
    ...extra,
    user: {
      status: "ACTIVE",
      verificationRequests: { some: { module: "LAWYERS", status: "APPROVED" } },
    },
  };
}

function sanitizeProfessionalDataForPublic(data: unknown): unknown {
  if (!data || typeof data !== "object") return data;
  const copy = { ...(data as Record<string, unknown>) };
  delete copy.payout;
  return copy;
}

function slotDateKey(date: Date) {
  const parts = localDateParts(date);
  return `${parts.year}-${String(parts.month).padStart(2, "0")}-${String(parts.day).padStart(2, "0")}`;
}

export function extractLawyerSlotConfig(professionalData: unknown) {
  const pd = (professionalData && typeof professionalData === "object" ? professionalData : {}) as {
    consultation?: {
      durationMinutes?: number;
      bufferMinutes?: number;
      breakStart?: string;
      breakEnd?: string;
      blockedDates?: string[];
    };
  };
  const c = pd.consultation || {};
  const rawDuration = Number(c.durationMinutes || 45);
  const durationMinutes = Number.isInteger(rawDuration) && rawDuration >= 15 && rawDuration <= 180 ? rawDuration : 45;
  const rawBuffer = Number(c.bufferMinutes || 0);
  const bufferMinutes = Number.isInteger(rawBuffer) && rawBuffer >= 0 && rawBuffer <= 120 ? rawBuffer : 0;
  const bStart = typeof c.breakStart === "string" && c.breakStart ? toMinutes(c.breakStart) : null;
  const bEnd = typeof c.breakEnd === "string" && c.breakEnd ? toMinutes(c.breakEnd) : null;
  const breakRange = bStart !== null && bEnd !== null && bEnd > bStart ? { startMinute: bStart, endMinute: bEnd } : null;
  const blockedDates = new Set(Array.isArray(c.blockedDates) ? c.blockedDates.filter((d): d is string => typeof d === "string") : []);
  return { durationMinutes, bufferMinutes, breakRange, blockedDates };
}

export async function listLawyers(search: URLSearchParams) {
  return withCache(`${CACHE_PREFIX}:lawyers:list:${stableQuery(search)}`, cacheTtl.list, () => loadLawyers(search));
}

async function loadLawyers(search: URLSearchParams) {
  const { page, pageSize, skip, take } = pageParams(search.get("page"));
  const q = search.get("q")?.trim();
  const feeMax = search.get("feeMax");
  const feeMaxMinor = feeMax ? (Number(feeMax) > 1000 ? Number(feeMax) : Math.round(Number(feeMax) * 100)) : undefined;
  const experienceMin = Number(search.get("experienceMin") || "");
  const sort = search.get("sort");
  const practiceArea = search.get("practiceArea") || search.get("category");
  const city = search.get("city");
  const mode = search.get("mode");
  const availableDate = search.get("availableDate")?.trim();

  const orderBy: Prisma.LawyerProfileOrderByWithRelationInput =
    sort === "experience"
      ? { experienceYears: "desc" }
      : sort === "fee-asc"
      ? { feeOnlineMinor: "asc" }
      : sort === "fee-desc"
      ? { feeOnlineMinor: "desc" }
      : { experienceYears: "desc" };

  const where = approvedWhere({
    ...(city ? { city: { contains: city, mode: "insensitive" } } : {}),
    ...(practiceArea ? { practiceAreas: { contains: practiceArea, mode: "insensitive" } } : {}),
    ...(mode === "ONLINE" || mode === "IN_PERSON" ? { modes: { in: [mode as "ONLINE" | "IN_PERSON", "BOTH"] } } : {}),
    ...(feeMaxMinor !== undefined ? { feeMinor: { lte: feeMaxMinor } } : {}),
    ...(Number.isInteger(experienceMin) && experienceMin > 0 ? { experienceYears: { gte: experienceMin } } : {}),
    ...(q
      ? {
          OR: [
            { practiceAreas: { contains: q, mode: "insensitive" } },
            { city: { contains: q, mode: "insensitive" } },
            { user: { name: { contains: q, mode: "insensitive" } } },
          ],
        }
      : {}),
  });

  const allRawItems = await prisma.lawyerProfile.findMany({
    where,
    select: publicLawyerSelect,
    orderBy,
  });

  const userIds = allRawItems.map((l) => l.userId);
  const reviewStats = userIds.length
    ? await prisma.review.groupBy({
        by: ["subjectUserId"],
        where: { subjectUserId: { in: userIds }, module: "LAWYERS" },
        _avg: { rating: true },
        _count: { id: true },
      })
    : [];
  const statsMap = new Map(
    reviewStats.map((s) => [s.subjectUserId, { averageRating: Number(s._avg.rating || 0), reviewCount: s._count.id }]),
  );

  const enrichedAll = await Promise.all(
    allRawItems.map(async (lawyer) => {
      const cfg = extractLawyerSlotConfig(lawyer.professionalData);
      const rawSlots = await openSlots(lawyer.userId, lawyer.id, cfg.durationMinutes, {
        bufferMinutes: cfg.bufferMinutes,
        breakRange: cfg.breakRange,
        limit: 80,
      });
      const validSlots = rawSlots.filter((slot) => !cfg.blockedDates.has(slotDateKey(slot.start)));
      const hasDateMatch = availableDate ? validSlots.some((s) => slotDateKey(s.start) === availableDate) : true;
      const stats = statsMap.get(lawyer.userId) || { averageRating: 0, reviewCount: 0 };
      return {
        ...lawyer,
        professionalData: sanitizeProfessionalDataForPublic(lawyer.professionalData),
        averageRating: stats.averageRating,
        reviewCount: stats.reviewCount,
        nextAvailableSlot: validSlots[0]?.start.toISOString() || null,
        availabilityStatus: validSlots.length > 0 ? "Available" : "No Open Slots",
        hasDateMatch,
      };
    }),
  );

  let filtered = availableDate ? enrichedAll.filter((l) => l.hasDateMatch) : enrichedAll;
  if (sort === "rating") {
    filtered = [...filtered].sort((a, b) => b.averageRating - a.averageRating || b.reviewCount - a.reviewCount);
  }

  const total = filtered.length;
  const items = filtered.slice(skip, skip + take);

  return { items, ...pageMeta(total, page, pageSize) };
}

export async function getPublicLawyer(userId: string) {
  return withCache(`${CACHE_PREFIX}:lawyers:profile:${userId}`, cacheTtl.profile, () => loadPublicLawyer(userId));
}

async function loadPublicLawyer(userId: string) {
  const lawyer = await prisma.lawyerProfile.findFirst({
    where: approvedWhere({ userId }),
    select: publicLawyerSelect,
  });
  if (!lawyer) throw new AppError("Lawyer profile not found or not currently active.", 404, "NOT_FOUND");
  const [reviews, slots] = await Promise.all([
    prisma.review.findMany({
      where: { subjectUserId: userId, module: "LAWYERS" },
      include: {
        author: { select: { id: true, name: true } },
        booking: { select: { id: true, startsAt: true, mode: true } },
      },
      orderBy: { createdAt: "desc" },
    }),
    lawyerSlotsForProfile(lawyer.userId, lawyer.id, lawyer.professionalData),
  ]);
  const reviewCount = reviews.length;
  const averageRating = reviewCount > 0 ? reviews.reduce((sum, r) => sum + r.rating, 0) / reviewCount : 0;
  const ratingDistribution = [5, 4, 3, 2, 1].map((star) => ({
    rating: star,
    count: reviews.filter((r) => r.rating === star).length,
  }));

  return {
    ...lawyer,
    professionalData: sanitizeProfessionalDataForPublic(lawyer.professionalData),
    reviews,
    reviewCount,
    averageRating,
    ratingDistribution,
    nextAvailableSlot: slots[0]?.start.toISOString() || null,
  };
}

async function lawyerSlotsForProfile(userId: string, profileId: string, professionalData: unknown) {
  const cfg = extractLawyerSlotConfig(professionalData);
  const slots = await openSlots(userId, profileId, cfg.durationMinutes, {
    bufferMinutes: cfg.bufferMinutes,
    breakRange: cfg.breakRange,
  });
  return slots.filter((slot) => !cfg.blockedDates.has(slotDateKey(slot.start)));
}

export async function lawyerSlots(userId: string) {
  const profile = await prisma.lawyerProfile.findFirst({
    where: approvedWhere({ userId }),
    select: { id: true, userId: true, professionalData: true },
  });
  if (!profile) throw new AppError("Lawyer profile not found or not currently active.", 404, "NOT_FOUND");
  return lawyerSlotsForProfile(profile.userId, profile.id, profile.professionalData);
}

export async function bookLawyer(input: {
  member: { id: string; role: string; status: string };
  lawyerUserId: string;
  startsAt: string;
  mode: "ONLINE" | "IN_PERSON";
  legalCategory?: string;
  matterDescription?: string;
  clientNotes?: string;
  opposingParty?: string;
  documentFileIds?: string[];
  idempotencyKey?: string;
}) {
  const lawyer = await getPublicLawyer(input.lawyerUserId);
  const feeOnline = lawyer.feeOnlineMinor > 0 ? lawyer.feeOnlineMinor : lawyer.feeMinor;
  const feeInPerson = lawyer.feeInPersonMinor > 0 ? lawyer.feeInPersonMinor : lawyer.feeMinor;
  const amountMinor = feeFromMode(lawyer.modes, input.mode, feeInPerson, feeOnline);
  const cfg = extractLawyerSlotConfig(lawyer.professionalData);
  const startDate = new Date(input.startsAt);
  if (Number.isNaN(startDate.getTime()) || cfg.blockedDates.has(slotDateKey(startDate))) {
    throw new AppError("Selected date is blocked or invalid.", 409, "SLOT_UNAVAILABLE");
  }

  const booking = await bookFixedSlot({
    module: "LAWYERS",
    member: input.member,
    providerId: lawyer.userId,
    resourceId: lawyer.id,
    resourceType: "LAWYER",
    startsAt: input.startsAt,
    amountMinor,
    mode: input.mode,
    durationMinutes: cfg.durationMinutes,
    slotOptions: {
      bufferMinutes: cfg.bufferMinutes,
      breakRange: cfg.breakRange,
    },
    idempotencyKey: input.idempotencyKey,
    meetingLink: input.mode === "ONLINE" ? `/messages?with=${lawyer.userId}` : undefined,
  });

  if (input.clientNotes?.trim() || input.matterDescription?.trim()) {
    await prisma.booking.update({
      where: { id: booking.id },
      data: {
        notes: [input.matterDescription?.trim(), input.clientNotes?.trim()].filter(Boolean).join(" — "),
      },
    });
  }

  // Intelligent scoped conflict-of-interest check within this lawyer's practice records
  const opposingName = input.opposingParty?.trim();
  let conflictStatus: "CLEARED" | "POTENTIAL_CONFLICT" | "FLAGGED" = "CLEARED";
  let conflictNotes = "Automated pre-screening: No adverse parties identified at intake.";

  if (opposingName) {
    // Check if the proposed opposing party matches any existing client of this lawyer
    const existingClientMatch = await prisma.legalMatter.findFirst({
      where: {
        lawyerUserId: lawyer.userId,
        clientUser: {
          name: { contains: opposingName, mode: "insensitive" },
        },
      },
      include: { clientUser: { select: { name: true } } },
    });

    // Check if the prospective client matches an opposing party in any past/active matter of this lawyer
    const prospectiveMember = await prisma.user.findUnique({ where: { id: input.member.id }, select: { name: true } });
    const adversePartyMatch = prospectiveMember?.name
      ? await prisma.legalMatter.findFirst({
          where: {
            lawyerUserId: lawyer.userId,
            opposingParty: { contains: prospectiveMember.name, mode: "insensitive" },
          },
        })
      : null;

    if (existingClientMatch) {
      conflictStatus = "FLAGGED";
      conflictNotes = `CRITICAL CONFLICT DETECTED: Opposing party "${opposingName}" matches an existing client record (${existingClientMatch.clientUser.name}). Requires immediate review or representation decline.`;
    } else if (adversePartyMatch) {
      conflictStatus = "FLAGGED";
      conflictNotes = `CRITICAL CONFLICT DETECTED: Prospective client "${prospectiveMember?.name}" is named as adverse opposing party in matter ${adversePartyMatch.matterNumber}.`;
    } else {
      conflictStatus = "POTENTIAL_CONFLICT";
      conflictNotes = `Prospective opposing party specified: "${opposingName}". Pending advocate conflict clearance review.`;
    }
  }

  // Create associated Confidential Legal Matter record
  const matterNumber = `LM-${Date.now().toString(36).toUpperCase()}-${Math.floor(100 + Math.random() * 900)}`;
  const matter = await prisma.legalMatter.create({
    data: {
      matterNumber,
      title: input.legalCategory ? `${input.legalCategory} Consultation` : "Initial Legal Consultation",
      category: input.legalCategory || "General Consultation",
      description: input.matterDescription || "Initial consultation scheduled through Fight D Fear platform.",
      status: "INTAKE",
      urgency: "MEDIUM",
      jurisdiction: lawyer.city,
      clientUserId: input.member.id,
      lawyerUserId: lawyer.userId,
      bookingId: booking.id,
      conflictStatus,
      opposingParty: opposingName || null,
      conflictNotes,
    },
  });

  if (Array.isArray(input.documentFileIds) && input.documentFileIds.length > 0) {
    const ownedFiles = await prisma.uploadedFile.findMany({
      where: { id: { in: input.documentFileIds }, ownerId: input.member.id },
      select: { id: true },
    });
    if (ownedFiles.length > 0) {
      await prisma.legalMatterDocument.createMany({
        data: ownedFiles.map((f) => ({
          matterId: matter.id,
          fileId: f.id,
          category: "CLIENT_UPLOAD",
          description: "Supporting document uploaded during booking",
          uploadedBy: input.member.id,
        })),
      });
    }
  }

  return booking;
}

export { isLawyerProfileComplete } from "@/lib/lawyer-profile";

function toMinutes(hhmm: string): number | null {
  const match = /^(\d{2}):(\d{2})$/.exec(hhmm.trim());
  if (!match) return null;
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (h < 0 || h > 23 || m < 0 || m > 59) return null;
  return h * 60 + m;
}

function sanitizeLawyerProfessionalData(
  incoming: Record<string, unknown> | undefined,
  existing: Record<string, unknown> | null,
  isDraft: boolean,
): Record<string, unknown> | undefined {
  if (!incoming) return existing ?? undefined;
  const next = { ...incoming } as Record<string, unknown> & { payout?: Record<string, unknown> };
  next.schemaVersion = 2;
  next.isDraft = isDraft;
  next.lastSavedAt = new Date().toISOString();

  if (next.payout && typeof next.payout === "object") {
    const existingPayout = (existing?.payout as Record<string, unknown> | undefined) || {};
    const rawAccountNumber =
      typeof next.payout.accountNumber === "string" ? next.payout.accountNumber.replace(/\s+/g, "") : "";
    const rawConfirm =
      typeof next.payout.confirmAccountNumber === "string"
        ? next.payout.confirmAccountNumber.replace(/\s+/g, "")
        : "";
    if (rawAccountNumber && rawConfirm && rawAccountNumber !== rawConfirm) {
      throw new AppError("Account Number and Re-enter Account Number do not match.", 400, "VALIDATION_ERROR");
    }
    next.payout = {
      upiId: typeof next.payout.upiId === "string" ? next.payout.upiId.trim() : existingPayout.upiId || "",
      accountType: next.payout.accountType === "CURRENT" ? "CURRENT" : existingPayout.accountType || "SAVINGS",
      accountHolderName:
        typeof next.payout.accountHolderName === "string"
          ? next.payout.accountHolderName.trim()
          : existingPayout.accountHolderName || "",
      bankName:
        typeof next.payout.bankName === "string" ? next.payout.bankName.trim() : existingPayout.bankName || "",
      branchName:
        typeof next.payout.branchName === "string" ? next.payout.branchName.trim() : existingPayout.branchName || "",
      ifscCode:
        typeof next.payout.ifscCode === "string"
          ? next.payout.ifscCode.trim().toUpperCase()
          : existingPayout.ifscCode || "",
      accountNumberEncrypted: rawAccountNumber
        ? encryptSensitive(rawAccountNumber)
        : existingPayout.accountNumberEncrypted || "",
      accountNumberMasked: rawAccountNumber
        ? maskAccountNumber(rawAccountNumber)
        : existingPayout.accountNumberMasked || "",
    };
  }

  if (next.declarations && typeof next.declarations === "object") {
    const decl = next.declarations as Record<string, unknown>;
    const existingDecl = (existing?.declarations as Record<string, unknown> | undefined) || {};
    const allAccepted =
      Boolean(decl.accurateInfo) &&
      Boolean(decl.ownershipOfCredentials) &&
      Boolean(decl.agreeToPartnerTerms) &&
      Boolean(decl.advocateConductAgreement) &&
      Boolean(decl.clientConfidentialityAgreement);
    next.declarations = {
      accurateInfo: Boolean(decl.accurateInfo),
      ownershipOfCredentials: Boolean(decl.ownershipOfCredentials),
      agreeToPartnerTerms: Boolean(decl.agreeToPartnerTerms),
      advocateConductAgreement: Boolean(decl.advocateConductAgreement),
      clientConfidentialityAgreement: Boolean(decl.clientConfidentialityAgreement),
      policyVersion: "2026-01",
      acceptedAt: allAccepted
        ? typeof existingDecl.acceptedAt === "string" && existingDecl.acceptedAt
          ? existingDecl.acceptedAt
          : new Date().toISOString()
        : null,
    };
  }

  if (!next.availabilityStatus && existing?.availabilityStatus) {
    next.availabilityStatus = existing.availabilityStatus;
  }

  return next;
}

export async function saveLawyerProfile(
  userId: string,
  input: z.infer<typeof lawyerProfileSchema>,
  professionalData?: Record<string, unknown>,
  options?: { isDraft?: boolean; lawyerName?: string; phone?: string },
) {
  const isDraft = Boolean(options?.isDraft);
  const existingProfile = await prisma.lawyerProfile.findUnique({ where: { userId } });
  const existingPd = (existingProfile?.professionalData as Record<string, unknown> | null) || null;
  const existingVerification = await prisma.verificationRequest.findUnique({
    where: { userId_module: { userId, module: "LAWYERS" } },
  });

  const feeOnlineMinor = input.feeOnline ? parseFee(input.feeOnline) : input.fee ? parseFee(input.fee) : 0;
  const feeInPersonMinor = input.feeInPerson ? parseFee(input.feeInPerson) : input.fee ? parseFee(input.fee) : 0;
  const feeMinor = feeOnlineMinor > 0 ? feeOnlineMinor : feeInPersonMinor;
  const cleanedPd = sanitizeLawyerProfessionalData(professionalData, existingPd, isDraft);

  if (!isDraft) {
    const decl = (cleanedPd?.declarations as Record<string, unknown> | undefined) || {};
    if (!decl.accurateInfo) {
      throw new AppError("Please confirm that your Bar Council enrollment and credentials are accurate.", 400, "DECLARATION_REQUIRED");
    }
    if (!decl.ownershipOfCredentials) {
      throw new AppError("Please confirm sole ownership of your uploaded certificates.", 400, "DECLARATION_REQUIRED");
    }
    if (!decl.agreeToPartnerTerms) {
      throw new AppError("Please agree to Fight D Fear Legal Partner Terms.", 400, "DECLARATION_REQUIRED");
    }
    if (!decl.advocateConductAgreement) {
      throw new AppError("Please confirm your compliance with Bar Council Professional Conduct & Etiquette before submitting your application.", 400, "DECLARATION_REQUIRED");
    }
    if (!decl.clientConfidentialityAgreement) {
      throw new AppError("Please confirm your adherence to Client Privilege & Confidentiality.", 400, "DECLARATION_REQUIRED");
    }
  }

  if (options?.lawyerName || options?.phone) {
    const cleanPhone = options.phone ? options.phone.trim().replace(/[\s()-]/g, "") : undefined;
    if (cleanPhone) {
      const clash = await prisma.user.findFirst({ where: { phone: cleanPhone, NOT: { id: userId } } });
      if (clash) throw new AppError("An account with this phone number already exists.", 409, "PHONE_IN_USE");
    }
    await prisma.user.update({
      where: { id: userId },
      data: {
        ...(options.lawyerName?.trim() ? { name: options.lawyerName.trim() } : {}),
        ...(cleanPhone ? { phone: cleanPhone } : {}),
      },
    });
  }

  const data = {
    practiceAreas: input.practiceAreas,
    barCouncilId: input.barCouncilId,
    qualifications: input.qualifications,
    experienceYears: input.experienceYears,
    officeAddress: input.officeAddress,
    city: input.city,
    bio: input.bio,
    feeMinor,
    feeOnlineMinor,
    feeInPersonMinor,
    modes: input.modes,
  };

  const profile = await prisma.lawyerProfile.upsert({
    where: { userId },
    create: {
      userId,
      ...data,
      professionalData: cleanedPd as Prisma.InputJsonValue,
    },
    update: {
      ...data,
      ...(cleanedPd !== undefined ? { professionalData: cleanedPd as Prisma.InputJsonValue } : {}),
    },
  });

  // Sync AvailabilityRule from consultation.schedule if present
  const consultation = (cleanedPd?.consultation as Record<string, unknown> | undefined) || {};
  const schedule = consultation.schedule as Array<{ day: string; enabled: boolean; slots: Array<{ startTime: string; endTime: string }> }> | undefined;
  if (Array.isArray(schedule)) {
    const duration = Number(consultation.durationMinutes || 60);
    const slotMinutes = Number.isInteger(duration) && duration >= 15 && duration <= 180 ? duration : 60;
    const bStart = typeof consultation.breakStart === "string" && consultation.breakStart ? toMinutes(consultation.breakStart) : null;
    const bEnd = typeof consultation.breakEnd === "string" && consultation.breakEnd ? toMinutes(consultation.breakEnd) : null;
    const rulesToSave: Array<{ dayOfWeek: number; startMinute: number; endMinute: number; slotMinutes: number }> = [];

    for (const dayEntry of schedule) {
      if (!dayEntry.enabled || !Array.isArray(dayEntry.slots)) continue;
      const dayMeta = WEEKDAYS.find((w) => w.key === dayEntry.day);
      if (!dayMeta) continue;
      const daySlots: Array<{ startMinute: number; endMinute: number }> = [];
      for (const slot of dayEntry.slots) {
        const s = toMinutes(slot.startTime);
        const e = toMinutes(slot.endTime);
        if (s === null || e === null || s >= e) {
          if (!isDraft) throw new AppError(`Invalid slot timing on ${dayMeta.label}.`, 400, "INVALID_SLOT");
          continue;
        }
        if (bStart !== null && bEnd !== null && bStart < bEnd && s < bEnd && e > bStart) {
          if (!isDraft) throw new AppError(`Slot on ${dayMeta.label} overlaps with break time.`, 400, "SLOT_BREAK_OVERLAP");
          continue;
        }
        if (daySlots.some((p) => s < p.endMinute && e > p.startMinute)) {
          if (!isDraft) throw new AppError(`Overlapping slots detected on ${dayMeta.label}.`, 400, "SLOT_OVERLAP");
          continue;
        }
        daySlots.push({ startMinute: s, endMinute: e });
        rulesToSave.push({ dayOfWeek: dayMeta.dayOfWeek, startMinute: s, endMinute: e, slotMinutes });
      }
    }
    if (rulesToSave.length > 0) {
      await replaceAvailability(userId, profile.id, rulesToSave);
    }
  }

  if (!isDraft && existingVerification?.status === "APPROVED" && existingProfile) {
    const sensitiveChanged =
      existingProfile.barCouncilId !== profile.barCouncilId ||
      existingProfile.practiceAreas !== profile.practiceAreas ||
      existingProfile.officeAddress !== profile.officeAddress ||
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
        title: "Lawyer profile update requires re-review",
        body: "An approved lawyer updated verification-sensitive profile details.",
        href: "/admin/lawyer-verification",
      });
    }
  } else {
    await ensureDraft(userId, "LAWYERS");
  }
  await invalidateMarketplace("lawyers", userId);
  return profile;
}

export async function getLawyerOnboardingDraft(userId: string) {
  const [profile, verification, user] = await Promise.all([
    prisma.lawyerProfile.findUnique({ where: { userId } }),
    prisma.verificationRequest.findUnique({
      where: { userId_module: { userId, module: "LAWYERS" } },
      include: { documents: { include: { file: true } }, history: { orderBy: { createdAt: "desc" } } },
    }),
    prisma.user.findUnique({ where: { id: userId }, select: { name: true, email: true, phone: true } }),
  ]);
  if (profile?.professionalData && typeof profile.professionalData === "object") {
    const pd = { ...(profile.professionalData as Record<string, unknown>) };
    if (pd.payout && typeof pd.payout === "object") {
      const { accountNumberEncrypted: _omitted, ...safePayout } = pd.payout as Record<string, unknown>;
      void _omitted;
      pd.payout = safePayout;
    }
    return { profile: { ...profile, professionalData: pd }, verification, user };
  }
  return { profile, verification, user };
}

export async function acknowledgeLawyerPopup(userId: string) {
  const profile = await prisma.lawyerProfile.findUnique({ where: { userId } });
  if (!profile) return { ok: true };
  const pd = (profile.professionalData && typeof profile.professionalData === "object"
    ? { ...(profile.professionalData as Record<string, unknown>) }
    : {}) as Record<string, unknown>;
  pd.approvalPopupSeen = true;
  await prisma.lawyerProfile.update({
    where: { userId },
    data: { professionalData: pd as Prisma.InputJsonValue },
  });
  return { ok: true };
}

export async function assertLawyerProfileComplete(userId: string) {
  const [profile, verification] = await Promise.all([
    prisma.lawyerProfile.findUnique({ where: { userId } }),
    lawyerVerification(userId),
  ]);
  const check = isLawyerProfileComplete(profile as Parameters<typeof isLawyerProfileComplete>[0]);
  if (!check.complete) {
    throw new AppError("Please complete your lawyer profile before accessing this feature.", 403, "PROFILE_INCOMPLETE");
  }
  if (verification?.status !== "APPROVED") {
    throw new AppError("Your lawyer profile must be approved by an administrator before accessing this feature.", 403, "NOT_APPROVED");
  }
  return profile;
}

export async function lawyerVerification(userId: string) {
  return prisma.verificationRequest.findUnique({ where: { userId_module: { userId, module: "LAWYERS" } } });
}

export async function assertLawyerApproved(userId: string) {
  const request = await lawyerVerification(userId);
  if (request?.status !== "APPROVED") {
    throw new AppError("Professional practice tools are accessible after Bar Council credentials verification approval.", 403, "NOT_APPROVED");
  }
}

export async function saveLawyerAvailability(userId: string, rules: Parameters<typeof replaceAvailability>[2]) {
  await assertLawyerApproved(userId);
  const profile = await prisma.lawyerProfile.findUnique({ where: { userId } });
  if (!profile) throw new AppError("Complete your professional profile first.", 400, "INCOMPLETE");
  await replaceAvailability(userId, profile.id, rules);
  await invalidateMarketplace("lawyers", userId);
  return { saved: true };
}

export async function myConsultations(memberId: string) {
  return prisma.booking.findMany({
    where: { memberId, module: "LAWYERS" },
    include: {
      provider: {
        select: {
          id: true,
          name: true,
          lawyerProfile: { select: { practiceAreas: true, city: true, officeAddress: true, professionalData: true } },
        },
      },
      legalMatter: {
        select: { id: true, matterNumber: true, title: true, category: true, status: true, conflictStatus: true },
      },
      paymentOrder: {
        select: {
          id: true,
          status: true,
          amountMinor: true,
          provider: true,
          refunds: { select: { id: true, status: true, amountMinor: true } },
        },
      },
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
    },
    orderBy: { startsAt: "desc" },
  });
}

export async function providerConsultations(providerId: string) {
  return prisma.booking.findMany({
    where: { providerId, module: "LAWYERS" },
    include: {
      member: { select: { id: true, name: true, phone: true, email: true } },
      legalMatter: {
        select: {
          id: true,
          matterNumber: true,
          title: true,
          category: true,
          description: true,
          status: true,
          conflictStatus: true,
          opposingParty: true,
          documents: { include: { file: true } },
        },
      },
      paymentOrder: {
        select: {
          id: true,
          status: true,
          amountMinor: true,
          provider: true,
          refunds: { select: { id: true, status: true, amountMinor: true } },
        },
      },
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
    },
    orderBy: { startsAt: "desc" },
  });
}

export async function lawyerPracticeSummary(providerId: string) {
  const [consultations, matters, orders, payouts, reviews] = await Promise.all([
    providerConsultations(providerId),
    prisma.legalMatter.findMany({
      where: { lawyerUserId: providerId },
      include: {
        clientUser: { select: { id: true, name: true, phone: true } },
        documents: { include: { file: true } },
      },
      orderBy: { updatedAt: "desc" },
    }),
    prisma.paymentOrder.findMany({
      where: {
        module: "LAWYERS",
        booking: { providerId, module: "LAWYERS" },
      },
      include: {
        booking: {
          include: {
            member: { select: { id: true, name: true, email: true } },
            legalMatter: { select: { id: true, matterNumber: true, category: true } },
          },
        },
        commission: true,
        refunds: true,
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.payout.findMany({
      where: { providerId },
      orderBy: { createdAt: "desc" },
    }),
    prisma.review.findMany({
      where: { subjectUserId: providerId, module: "LAWYERS" },
      include: {
        author: { select: { id: true, name: true } },
        booking: { select: { id: true, startsAt: true, mode: true } },
      },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  const today = new Date();
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const end = new Date(start.getTime() + 86_400_000);

  const paidOrders = orders.filter((o) => o.status === "PAID" && o.amountMinor > 0);
  const completedPaidOrders = paidOrders.filter((o) => o.booking?.status === "COMPLETED");
  const grossPaidMinor = paidOrders.reduce((sum, o) => sum + o.amountMinor, 0);
  const completedRevenueMinor = completedPaidOrders.reduce((sum, o) => sum + o.amountMinor, 0);
  const commissionMinor = paidOrders.reduce((sum, o) => sum + (o.commission?.amountMinor || 0), 0);
  const completedCommissionMinor = completedPaidOrders.reduce((sum, o) => sum + (o.commission?.amountMinor || 0), 0);
  const netMinor = grossPaidMinor - commissionMinor;
  const completedNetMinor = completedRevenueMinor - completedCommissionMinor;
  const creditedPayoutMinor = payouts.filter((p) => p.status === "PAID").reduce((sum, p) => sum + p.amountMinor, 0);
  const pendingPayoutMinor = payouts
    .filter((p) => p.status === "CREATED" || p.status === "AUTHORIZED")
    .reduce((sum, p) => sum + p.amountMinor, 0);
  const withdrawableBalanceMinor = Math.max(0, completedNetMinor - creditedPayoutMinor - pendingPayoutMinor);

  // Deduplicated client summary retaining consultation history
  const clientMap = new Map<
    string,
    {
      id: string;
      name: string;
      email: string;
      phone: string | null;
      latestBookingId: string;
      latestCaseType: string;
      latestRequestDate: Date;
      latestStatus: string;
      totalConsultations: number;
      consultations: typeof consultations;
    }
  >();

  for (const c of consultations) {
    const existing = clientMap.get(c.member.id);
    const caseType = c.legalMatter?.category || c.legalMatter?.title || "Legal Consultation";
    if (!existing) {
      clientMap.set(c.member.id, {
        id: c.member.id,
        name: c.member.name,
        email: c.member.email,
        phone: c.member.phone,
        latestBookingId: c.id,
        latestCaseType: caseType,
        latestRequestDate: c.createdAt,
        latestStatus: c.status,
        totalConsultations: 1,
        consultations: [c],
      });
    } else {
      existing.totalConsultations += 1;
      existing.consultations.push(c);
      if (c.createdAt > existing.latestRequestDate) {
        existing.latestBookingId = c.id;
        existing.latestCaseType = caseType;
        existing.latestRequestDate = c.createdAt;
        existing.latestStatus = c.status;
      }
    }
  }

  const averageRating =
    reviews.length > 0 ? reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length : 0;

  return {
    consultations,
    matters,
    clients: [...clientMap.values()],
    orders,
    payouts,
    reviews,
    averageRating,
    reviewCount: reviews.length,
    today: consultations.filter((item) => item.startsAt >= start && item.startsAt < end),
    pending: consultations.filter((item) => item.status === "PENDING_PAYMENT" || item.status === "PENDING"),
    confirmed: consultations.filter((item) => item.status === "CONFIRMED" || item.status === "IN_PROGRESS"),
    upcoming: consultations.filter(
      (item) => ["CONFIRMED", "IN_PROGRESS", "PENDING_PAYMENT"].includes(item.status) && item.startsAt >= start,
    ),
    completed: consultations.filter((item) => item.status === "COMPLETED"),
    cancelled: consultations.filter((item) => ["CANCELLED", "REJECTED", "REFUNDED", "NO_SHOW"].includes(item.status)),
    grossMinor: grossPaidMinor,
    completedRevenueMinor,
    commissionMinor,
    netMinor,
    withdrawableBalanceMinor,
    pendingPayoutMinor,
    creditedPayoutMinor,
  };
}

export async function lawyerAppointmentAction(
  lawyerUserId: string,
  bookingId: string,
  status: "CONFIRMED" | "IN_PROGRESS" | "COMPLETED" | "CANCELLED" | "REJECTED",
  reason?: string,
) {
  await assertLawyerApproved(lawyerUserId);
  const booking = await prisma.booking.findUnique({ where: { id: bookingId } });
  if (!booking || booking.providerId !== lawyerUserId || booking.module !== "LAWYERS") {
    throw new AppError("Appointment not found.", 404, "NOT_FOUND");
  }
  return changeBookingStatus({
    bookingId,
    actorId: lawyerUserId,
    actorIsProvider: true,
    next: status,
    reason,
  });
}

export async function getLawyerLegalMatters(lawyerUserId: string) {
  await assertLawyerApproved(lawyerUserId);
  return prisma.legalMatter.findMany({
    where: { lawyerUserId },
    include: {
      clientUser: { select: { id: true, name: true, email: true, phone: true } },
      booking: { select: { id: true, startsAt: true, status: true, mode: true } },
      documents: { include: { file: true } },
    },
    orderBy: { updatedAt: "desc" },
  });
}

export async function getLegalMatterDetails(matterId: string, actorUserId: string) {
  const matter = await prisma.legalMatter.findUnique({
    where: { id: matterId },
    include: {
      clientUser: { select: { id: true, name: true, email: true, phone: true } },
      lawyerUser: { select: { id: true, name: true, lawyerProfile: { select: { practiceAreas: true, officeAddress: true } } } },
      booking: true,
      documents: { include: { file: true }, orderBy: { createdAt: "desc" } },
    },
  });

  if (!matter) throw new AppError("Legal matter not found.", 404, "NOT_FOUND");
  if (matter.lawyerUserId !== actorUserId && matter.clientUserId !== actorUserId) {
    throw new AppError("Access denied: You are not authorized to view this confidential legal matter.", 403, "FORBIDDEN");
  }

  // If the viewer is the client, protect confidential advocate notes, internal conflict screening notes,
  // and filter out lawyer internal working documents
  if (matter.clientUserId === actorUserId && matter.lawyerUserId !== actorUserId) {
    return {
      ...matter,
      notes: null,
      conflictNotes: null,
      documents: matter.documents.filter(
        (doc) => doc.category !== "LAWYER_INTERNAL" && doc.category !== "CONFIDENTIAL_WORK_PRODUCT"
      ),
    };
  }

  return matter;
}

export async function updateLegalMatter(matterId: string, lawyerUserId: string, data: {
  status?: "INTAKE" | "CONFLICT_REVIEW" | "ACTIVE" | "AWAITING_CLIENT" | "ON_HOLD" | "COMPLETED" | "CLOSED" | "WITHDRAWN";
  conflictStatus?: "CLEARED" | "POTENTIAL_CONFLICT" | "FLAGGED";
  conflictNotes?: string;
  notes?: string;
  sharedUpdates?: string;
}) {
  await assertLawyerApproved(lawyerUserId);
  const matter = await prisma.legalMatter.findUnique({ where: { id: matterId } });
  if (!matter || matter.lawyerUserId !== lawyerUserId) {
    throw new AppError("Legal matter not found or unauthorized.", 404, "NOT_FOUND");
  }

  const updated = await prisma.legalMatter.update({
    where: { id: matterId },
    data,
  });

  if (data.sharedUpdates && data.sharedUpdates.trim()) {
    await notify({
      userId: matter.clientUserId,
      type: "GENERAL",
      title: "Legal consultation summary updated",
      body: `Your advocate updated the shared summary for matter "${matter.title}".`,
      href: `/lawyers/matters/${matterId}`,
    });
  }

  return updated;
}

export async function attachMatterDocument(matterId: string, actorUserId: string, fileId: string, category: string, description?: string) {
  const matter = await prisma.legalMatter.findUnique({ where: { id: matterId } });
  if (!matter || (matter.lawyerUserId !== actorUserId && matter.clientUserId !== actorUserId)) {
    throw new AppError("Unauthorized to attach documents to this legal matter.", 403, "FORBIDDEN");
  }

  const doc = await prisma.legalMatterDocument.create({
    data: {
      matterId,
      fileId,
      category,
      description,
      uploadedBy: actorUserId,
    },
    include: { file: true },
  });

  const isLawyerActor = actorUserId === matter.lawyerUserId;
  const recipientId = isLawyerActor ? matter.clientUserId : matter.lawyerUserId;
  await notify({
    userId: recipientId,
    type: "GENERAL",
    title: isLawyerActor ? "New legal document available" : "Client shared a legal document",
    body: `${isLawyerActor ? "Your advocate" : "Your client"} uploaded "${doc.file.fileName}" (${category}) in "${matter.title}".`,
    href: isLawyerActor ? `/lawyers/matters/${matterId}` : `/lawyer/dashboard/legal-matters/${matterId}`,
  });

  return doc;
}

export async function getLawyerOnlineStatus(userId: string): Promise<{ manualOnline: boolean; updatedAt: string | null }> {
  const profile = await prisma.lawyerProfile.findUnique({
    where: { userId },
    select: { professionalData: true },
  });
  const pd = (profile?.professionalData as Record<string, unknown> | null) || {};
  const avail = (pd.availabilityStatus as { manualOnline?: boolean; updatedAt?: string } | undefined) || {};
  return {
    manualOnline: Boolean(avail.manualOnline),
    updatedAt: typeof avail.updatedAt === "string" ? avail.updatedAt : null,
  };
}

export async function setLawyerOnlineStatus(userId: string, online: boolean): Promise<{ manualOnline: boolean; updatedAt: string }> {
  const profile = await prisma.lawyerProfile.findUnique({
    where: { userId },
    select: { id: true, professionalData: true },
  });
  if (!profile) {
    throw new AppError("Lawyer profile not found.", 404, "NOT_FOUND");
  }
  const pd = (profile.professionalData as Record<string, unknown> | null) || {};
  const updatedAt = new Date().toISOString();
  const nextPd = {
    ...pd,
    availabilityStatus: {
      manualOnline: online,
      updatedAt,
    },
  };
  await prisma.lawyerProfile.update({
    where: { userId },
    data: { professionalData: nextPd as Prisma.InputJsonValue },
  });
  await invalidateMarketplace("lawyers", userId);
  return { manualOnline: online, updatedAt };
}
