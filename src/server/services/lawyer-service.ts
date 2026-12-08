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
import { audit } from "@/server/services/audit-service";
import { notify, notifyAdmins } from "@/server/services/notification-service";
import {
  humanMatterStatus,
  isMatterClosedStatus,
  isPrivateLawyerDocCategory,
  parseMatterSharedPayload,
  serializeMatterSharedPayload,
} from "@/lib/legal-matter";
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
  delete copy.documents;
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
  const feeMaxNum = feeMax ? Number(feeMax) : NaN;
  const feeMaxMinor =
    Number.isFinite(feeMaxNum) && feeMaxNum > 0
      ? feeMaxNum > 50000
        ? feeMaxNum
        : Math.round(feeMaxNum * 100)
      : undefined;
  const experienceMin = Number(search.get("experienceMin") || "");
  const experienceMax = Number(search.get("experienceMax") || "");
  const sort = search.get("sort") || "recommended";
  const practiceArea = (search.get("practiceArea") || search.get("category") || "").trim();
  const city = search.get("city")?.trim();
  const mode = search.get("mode")?.trim();
  const language = search.get("language")?.trim().toLowerCase();
  const availableDate = search.get("availableDate")?.trim();

  const where = approvedWhere({
    ...(city ? { city: { contains: city, mode: "insensitive" } } : {}),
    ...(mode === "ONLINE" || mode === "IN_PERSON" ? { modes: { in: [mode as "ONLINE" | "IN_PERSON", "BOTH"] } } : {}),
    ...(Number.isInteger(experienceMin) && experienceMin > 0 ? { experienceYears: { gte: experienceMin } } : {}),
    ...(Number.isInteger(experienceMax) && experienceMax > 0 ? { experienceYears: { ...(Number.isInteger(experienceMin) && experienceMin > 0 ? { gte: experienceMin } : {}), lte: experienceMax } } : {}),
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

  const allApproved = await prisma.lawyerProfile.findMany({
    where: approvedWhere(),
    select: { practiceAreas: true, professionalData: true },
  });
  const practiceAreaCounts: Record<string, number> = {};
  for (const row of allApproved) {
    const pd = (row.professionalData && typeof row.professionalData === "object" ? row.professionalData : {}) as {
      practice?: { areas?: unknown };
    };
    const areas = new Set<string>();
    if (Array.isArray(pd.practice?.areas)) {
      for (const a of pd.practice.areas) {
        if (typeof a === "string" && a.trim()) areas.add(a.trim());
      }
    }
    for (const a of (row.practiceAreas || "").split(",")) {
      if (a.trim()) areas.add(a.trim());
    }
    for (const a of areas) {
      practiceAreaCounts[a] = (practiceAreaCounts[a] || 0) + 1;
    }
  }

  const allRawItems = await prisma.lawyerProfile.findMany({
    where,
    select: publicLawyerSelect,
    orderBy: { experienceYears: "desc" },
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
  if (practiceArea && practiceArea !== "All Practice Areas") {
    const targetLower = practiceArea.toLowerCase();
    filtered = filtered.filter((l) => {
      const pd = (l.professionalData && typeof l.professionalData === "object" ? l.professionalData : {}) as {
        practice?: { areas?: unknown };
      };
      const areas: string[] = [];
      if (Array.isArray(pd.practice?.areas)) {
        for (const a of pd.practice.areas) {
          if (typeof a === "string" && a.trim()) areas.push(a.trim());
        }
      }
      for (const a of (l.practiceAreas || "").split(",")) {
        if (a.trim()) areas.push(a.trim());
      }
      return areas.some((a) => a.toLowerCase() === targetLower || a.toLowerCase().includes(targetLower));
    });
  }
  if (feeMaxMinor !== undefined) {
    filtered = filtered.filter((l) => {
      const fees: number[] = [];
      if (l.modes === "ONLINE" || l.modes === "BOTH") fees.push(l.feeOnlineMinor);
      if (l.modes === "IN_PERSON" || l.modes === "BOTH") fees.push(l.feeInPersonMinor);
      const effectiveMin = fees.length > 0 ? Math.min(...fees) : l.feeMinor;
      return effectiveMin <= feeMaxMinor;
    });
  }
  if (language) {
    filtered = filtered.filter((l) => {
      const pd = (l.professionalData && typeof l.professionalData === "object" ? l.professionalData : {}) as {
        personal?: { languages?: unknown };
      };
      const langs = Array.isArray(pd.personal?.languages)
        ? pd.personal.languages.filter((x): x is string => typeof x === "string")
        : [];
      return langs.some((item) => item.toLowerCase().includes(language));
    });
  }

  const effectiveFee = (l: (typeof filtered)[number]) => {
    const fees: number[] = [];
    if (l.modes === "ONLINE" || l.modes === "BOTH") fees.push(l.feeOnlineMinor);
    if (l.modes === "IN_PERSON" || l.modes === "BOTH") fees.push(l.feeInPersonMinor);
    return fees.length > 0 ? Math.min(...fees) : l.feeMinor;
  };

  if (sort === "experience" || sort === "experience-desc") {
    filtered = [...filtered].sort((a, b) => b.experienceYears - a.experienceYears);
  } else if (sort === "experience-asc") {
    filtered = [...filtered].sort((a, b) => a.experienceYears - b.experienceYears);
  } else if (sort === "fee-asc") {
    filtered = [...filtered].sort((a, b) => effectiveFee(a) - effectiveFee(b));
  } else if (sort === "fee-desc") {
    filtered = [...filtered].sort((a, b) => effectiveFee(b) - effectiveFee(a));
  } else if (sort === "availability") {
    filtered = [...filtered].sort((a, b) => {
      if (a.nextAvailableSlot && b.nextAvailableSlot) return a.nextAvailableSlot.localeCompare(b.nextAvailableSlot);
      if (a.nextAvailableSlot) return -1;
      if (b.nextAvailableSlot) return 1;
      return b.experienceYears - a.experienceYears;
    });
  } else if (sort === "name-asc") {
    filtered = [...filtered].sort((a, b) => a.user.name.localeCompare(b.user.name));
  } else if (sort === "rating") {
    filtered = [...filtered].sort((a, b) => b.averageRating - a.averageRating || b.reviewCount - a.reviewCount);
  } else {
    // Recommended: availability + rating + experience
    filtered = [...filtered].sort((a, b) => {
      const scoreA = (a.nextAvailableSlot ? 100 : 0) + a.averageRating * 10 + Math.min(a.experienceYears, 20);
      const scoreB = (b.nextAvailableSlot ? 100 : 0) + b.averageRating * 10 + Math.min(b.experienceYears, 20);
      return scoreB - scoreA;
    });
  }

  const total = filtered.length;
  const items = filtered.slice(skip, skip + take);

  return {
    items,
    ...pageMeta(total, page, pageSize),
    practiceAreaCounts,
    totalEligibleLawyers: allApproved.length,
  };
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
  const requestedCategory = input.legalCategory?.trim();
  if (requestedCategory && requestedCategory !== "General Consultation") {
    const pd = (lawyer.professionalData && typeof lawyer.professionalData === "object" ? lawyer.professionalData : {}) as {
      practice?: { areas?: unknown };
    };
    const supportedAreas = new Set<string>();
    if (Array.isArray(pd.practice?.areas)) {
      for (const a of pd.practice.areas) {
        if (typeof a === "string" && a.trim()) supportedAreas.add(a.trim().toLowerCase());
      }
    }
    for (const a of (lawyer.practiceAreas || "").split(",")) {
      if (a.trim()) supportedAreas.add(a.trim().toLowerCase());
    }
    if (
      supportedAreas.size > 0 &&
      !Array.from(supportedAreas).some((a) => a === requestedCategory.toLowerCase() || a.includes(requestedCategory.toLowerCase()))
    ) {
      throw new AppError(`This advocate does not list "${requestedCategory}" in their verified practice areas.`, 400, "INVALID_PRACTICE_AREA");
    }
  }
  const feeOnline = lawyer.feeOnlineMinor;
  const feeInPerson = lawyer.feeInPersonMinor;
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

  const rawOnlineFee = input.feeOnline?.trim() || (input.modes !== "IN_PERSON" ? input.fee?.trim() : "");
  const rawInPersonFee = input.feeInPerson?.trim() || (input.modes !== "ONLINE" ? input.fee?.trim() : "");
  const parseOptionalFee = (raw: string | undefined) => {
    if (!raw) return 0;
    try {
      return parseFee(raw);
    } catch (err) {
      if (isDraft) return 0;
      throw err;
    }
  };
  const feeOnlineMinor = input.modes === "ONLINE" || input.modes === "BOTH" ? parseOptionalFee(rawOnlineFee) : 0;
  const feeInPersonMinor = input.modes === "IN_PERSON" || input.modes === "BOTH" ? parseOptionalFee(rawInPersonFee) : 0;
  const feeMinor =
    input.modes === "ONLINE"
      ? feeOnlineMinor
      : input.modes === "IN_PERSON"
        ? feeInPersonMinor
        : feeOnlineMinor > 0 && feeInPersonMinor > 0
          ? Math.min(feeOnlineMinor, feeInPersonMinor)
          : Math.max(feeOnlineMinor, feeInPersonMinor);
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
  const [user, profile, verification] = await Promise.all([
    prisma.user.findUnique({ where: { id: userId }, select: { status: true } }),
    prisma.lawyerProfile.findUnique({ where: { userId } }),
    lawyerVerification(userId),
  ]);
  if (!user || user.status !== "ACTIVE" || verification?.status === "SUSPENDED") {
    throw new AppError("Your lawyer account is currently restricted or suspended.", 403, "ACCOUNT_SUSPENDED");
  }
  if (verification?.status === "APPROVED") {
    return profile;
  }
  const check = isLawyerProfileComplete(profile as Parameters<typeof isLawyerProfileComplete>[0]);
  if (!check.complete) {
    throw new AppError("Please complete your lawyer profile before accessing this feature.", 403, "PROFILE_INCOMPLETE");
  }
  throw new AppError("Your lawyer profile must be approved by an administrator before accessing this feature.", 403, "NOT_APPROVED");
}

export async function lawyerVerification(userId: string) {
  return prisma.verificationRequest.findUnique({ where: { userId_module: { userId, module: "LAWYERS" } } });
}

export async function assertLawyerApproved(userId: string) {
  const [user, request] = await Promise.all([
    prisma.user.findUnique({ where: { id: userId }, select: { status: true } }),
    lawyerVerification(userId),
  ]);
  if (!user || user.status !== "ACTIVE" || request?.status === "SUSPENDED") {
    throw new AppError("Your lawyer account is currently restricted or suspended.", 403, "ACCOUNT_SUSPENDED");
  }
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
        select: {
          id: true,
          matterNumber: true,
          title: true,
          category: true,
          description: true,
          status: true,
          conflictStatus: true,
          documents: {
            include: {
              file: { select: { id: true, fileName: true, mimeType: true } },
            },
          },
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
          refunds: { select: { id: true, status: true, amountMinor: true, reason: true, createdAt: true } },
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

export async function getMemberLegalMatters(memberUserId: string) {
  const rows = await prisma.legalMatter.findMany({
    where: { clientUserId: memberUserId },
    include: {
      lawyerUser: {
        select: {
          id: true,
          name: true,
          lawyerProfile: { select: { practiceAreas: true, city: true, officeAddress: true, professionalData: true } },
        },
      },
      booking: { select: { id: true, startsAt: true, endsAt: true, status: true, mode: true } },
      documents: { include: { file: true }, orderBy: { createdAt: "desc" } },
    },
    orderBy: { updatedAt: "desc" },
  });

  return rows.map((matter) => {
    const payload = parseMatterSharedPayload(matter.sharedUpdates);
    return {
      ...matter,
      notes: null,
      conflictNotes: null,
      opposingParty: null,
      sharedUpdates: serializeMatterSharedPayload({
        ...payload,
        activityLog: payload.activityLog.filter((item) => item.clientVisible),
      }),
      documents: matter.documents.filter((doc) => !isPrivateLawyerDocCategory(doc.category)),
    };
  });
}

export async function getLegalMatterDetails(matterId: string, actorUserId: string) {
  const matter = await prisma.legalMatter.findUnique({
    where: { id: matterId },
    include: {
      clientUser: { select: { id: true, name: true, email: true, phone: true } },
      lawyerUser: {
        select: {
          id: true,
          name: true,
          lawyerProfile: { select: { practiceAreas: true, city: true, officeAddress: true, professionalData: true } },
        },
      },
      booking: true,
      documents: { include: { file: true }, orderBy: { createdAt: "desc" } },
    },
  });

  if (!matter) throw new AppError("Legal matter not found.", 404, "NOT_FOUND");
  if (matter.lawyerUserId !== actorUserId && matter.clientUserId !== actorUserId) {
    throw new AppError("Access denied: You are not authorized to view this confidential legal matter.", 403, "FORBIDDEN");
  }

  // If the viewer is the client, protect confidential advocate notes, internal conflict screening notes,
  // internal activity events, and lawyer internal working documents.
  if (matter.clientUserId === actorUserId && matter.lawyerUserId !== actorUserId) {
    const payload = parseMatterSharedPayload(matter.sharedUpdates);
    return {
      ...matter,
      notes: null,
      conflictNotes: null,
      opposingParty: null,
      sharedUpdates: serializeMatterSharedPayload({
        ...payload,
        activityLog: payload.activityLog.filter((item) => item.clientVisible),
      }),
      documents: matter.documents.filter((doc) => !isPrivateLawyerDocCategory(doc.category)),
    };
  }

  return matter;
}

export async function updateLegalMatter(
  matterId: string,
  lawyerUserId: string,
  data: {
    status?: "INTAKE" | "CONFLICT_REVIEW" | "ACTIVE" | "AWAITING_CLIENT" | "ON_HOLD" | "COMPLETED" | "CLOSED" | "WITHDRAWN";
    conflictStatus?: "CLEARED" | "POTENTIAL_CONFLICT" | "FLAGGED";
    conflictNotes?: string;
    notes?: string;
    sharedUpdates?: string;
  },
) {
  await assertLawyerApproved(lawyerUserId);
  const matter = await prisma.legalMatter.findUnique({
    where: { id: matterId },
    include: { lawyerUser: { select: { name: true } } },
  });
  if (!matter || matter.lawyerUserId !== lawyerUserId) {
    throw new AppError("Legal matter not found or unauthorized.", 404, "NOT_FOUND");
  }
  if (isMatterClosedStatus(matter.status)) {
    throw new AppError("This legal matter is closed and cannot be modified.", 409, "MATTER_CLOSED");
  }

  const payload = parseMatterSharedPayload(matter.sharedUpdates);
  const nextLog = [...payload.activityLog];
  const nowIso = new Date().toISOString();
  const actorName = matter.lawyerUser.name;

  const statusChanged = Boolean(data.status && data.status !== matter.status);
  if (statusChanged && data.status) {
    nextLog.unshift({
      id: `act_${Date.now()}_st`,
      type: "STATUS_UPDATED",
      title: `Status updated to ${humanMatterStatus(data.status).label}`,
      description: `Matter lifecycle updated by ${actorName}.`,
      actorName,
      actorRole: "LAWYER",
      clientVisible: true,
      createdAt: nowIso,
    });
  }

  const conflictChanged = Boolean(data.conflictStatus && data.conflictStatus !== matter.conflictStatus);
  if (conflictChanged && data.conflictStatus) {
    nextLog.unshift({
      id: `act_${Date.now()}_cf`,
      type: "CONFLICT_SCREENED",
      title: `Conflict screening updated`,
      description: `Conflict decision recorded as ${data.conflictStatus.replaceAll("_", " ")}.`,
      actorName,
      actorRole: "LAWYER",
      clientVisible: false,
      createdAt: nowIso,
    });
  }
  const updated = await prisma.legalMatter.update({
    where: { id: matterId },
    data: {
      ...(data.status ? { status: data.status } : {}),
      ...(data.conflictStatus ? { conflictStatus: data.conflictStatus } : {}),
      ...(data.conflictNotes !== undefined ? { conflictNotes: data.conflictNotes } : {}),
      ...(data.notes !== undefined ? { notes: data.notes } : {}),
      sharedUpdates:
        statusChanged || conflictChanged
          ? serializeMatterSharedPayload({ ...payload, activityLog: nextLog })
          : data.sharedUpdates !== undefined
            ? data.sharedUpdates
            : matter.sharedUpdates,
    },
  });

  await audit({
    actorId: lawyerUserId,
    action: "LEGAL_MATTER_UPDATED",
    resourceType: "LegalMatter",
    resourceId: matterId,
  });

  if (statusChanged && data.status) {
    const label = humanMatterStatus(data.status).label;
    await notify({
      userId: matter.clientUserId,
      type: "BOOKING_CONFIRMED",
      title: `Legal Matter ${label}`,
      body: `Case ${matter.matterNumber} status has been updated to "${label}".`,
      href: `/lawyers/matters/${matter.id}`,
    });
  }

  return updated;
}

export async function publishMatterClientUpdate(
  matterId: string,
  lawyerUserId: string,
  input: { title: string; description: string; nextSteps?: string; documentIds?: string[] },
) {
  await assertLawyerApproved(lawyerUserId);
  const matter = await prisma.legalMatter.findUnique({
    where: { id: matterId },
    include: { lawyerUser: { select: { name: true } } },
  });
  if (!matter || matter.lawyerUserId !== lawyerUserId) {
    throw new AppError("Legal matter not found or unauthorized.", 404, "NOT_FOUND");
  }
  if (isMatterClosedStatus(matter.status)) {
    throw new AppError("This legal matter is closed and cannot accept new updates.", 409, "MATTER_CLOSED");
  }

  const payload = parseMatterSharedPayload(matter.sharedUpdates);
  const nowIso = new Date().toISOString();
  const updateId = `upd_${Date.now()}`;
  const cleanTitle = input.title.trim();
  const cleanDesc = input.description.trim();
  const cleanNext = input.nextSteps?.trim() || null;

  const nextPayload = serializeMatterSharedPayload({
    ...payload,
    updates: [
      {
        id: updateId,
        title: cleanTitle,
        description: cleanDesc,
        nextSteps: cleanNext,
        documentIds: input.documentIds || [],
        publishedAt: nowIso,
        publishedBy: matter.lawyerUser.name,
      },
      ...payload.updates,
    ],
    activityLog: [
      {
        id: `act_${Date.now()}_upd`,
        type: "UPDATE_PUBLISHED",
        title: cleanTitle,
        description: cleanDesc,
        actorName: matter.lawyerUser.name,
        actorRole: "LAWYER",
        clientVisible: true,
        createdAt: nowIso,
      },
      ...payload.activityLog,
    ],
  });

  const updated = await prisma.legalMatter.update({
    where: { id: matterId },
    data: { sharedUpdates: nextPayload },
  });

  await audit({
    actorId: lawyerUserId,
    action: "LEGAL_MATTER_UPDATE_PUBLISHED",
    resourceType: "LegalMatter",
    resourceId: matterId,
  });

  await notify({
    userId: matter.clientUserId,
    type: "BOOKING_CONFIRMED",
    title: "New Case Update Published",
    body: `Your advocate published a new update on ${matter.matterNumber}: "${cleanTitle}".`,
    href: `/lawyers/matters/${matter.id}`,
  });

  return updated;
}

export async function shareMatterDocument(matterId: string, lawyerUserId: string, docId: string) {
  await assertLawyerApproved(lawyerUserId);
  const matter = await prisma.legalMatter.findUnique({
    where: { id: matterId },
    include: { lawyerUser: { select: { name: true } } },
  });
  if (!matter || matter.lawyerUserId !== lawyerUserId) {
    throw new AppError("Legal matter not found or unauthorized.", 404, "NOT_FOUND");
  }
  if (isMatterClosedStatus(matter.status)) {
    throw new AppError("This legal matter is closed and documents cannot be modified.", 409, "MATTER_CLOSED");
  }

  const doc = await prisma.legalMatterDocument.findUnique({
    where: { id: docId },
    include: { file: true },
  });
  if (!doc || doc.matterId !== matterId) {
    throw new AppError("Document not found on this legal matter.", 404, "NOT_FOUND");
  }

  const updatedDoc = await prisma.legalMatterDocument.update({
    where: { id: docId },
    data: { category: "SHARED_CLIENT_DOCUMENT" },
    include: { file: true },
  });

  const payload = parseMatterSharedPayload(matter.sharedUpdates);
  const nowIso = new Date().toISOString();
  await prisma.legalMatter.update({
    where: { id: matterId },
    data: {
      sharedUpdates: serializeMatterSharedPayload({
        ...payload,
        activityLog: [
          {
            id: `act_${Date.now()}_share`,
            type: "DOCUMENT_SHARED",
            title: "Document shared with client",
            description: `${doc.file.fileName} is now accessible in your case workspace.`,
            actorName: matter.lawyerUser.name,
            actorRole: "LAWYER",
            clientVisible: true,
            createdAt: nowIso,
          },
          ...payload.activityLog,
        ],
      }),
    },
  });

  await audit({
    actorId: lawyerUserId,
    action: "LEGAL_MATTER_DOCUMENT_SHARED",
    resourceType: "LegalMatterDocument",
    resourceId: docId,
  });

  await notify({
    userId: matter.clientUserId,
    type: "BOOKING_CONFIRMED",
    title: "New Case Document Shared",
    body: `Your advocate shared a document on case ${matter.matterNumber}. Open your case workspace to review it.`,
    href: `/lawyers/matters/${matter.id}`,
  });

  return updatedDoc;
}

export async function closeLegalMatter(
  matterId: string,
  lawyerUserId: string,
  input: { reason: string; finalSummary: string; memberMessage: string; nextSteps?: string },
) {
  await assertLawyerApproved(lawyerUserId);
  const matter = await prisma.legalMatter.findUnique({
    where: { id: matterId },
    include: { lawyerUser: { select: { name: true } } },
  });
  if (!matter || matter.lawyerUserId !== lawyerUserId) {
    throw new AppError("Legal matter not found or unauthorized.", 404, "NOT_FOUND");
  }
  if (isMatterClosedStatus(matter.status)) {
    throw new AppError("This legal matter is already closed.", 409, "MATTER_CLOSED");
  }

  const payload = parseMatterSharedPayload(matter.sharedUpdates);
  const nowIso = new Date().toISOString();
  const nextPayload = serializeMatterSharedPayload({
    ...payload,
    closure: {
      reason: input.reason.trim(),
      finalSummary: input.finalSummary.trim(),
      memberMessage: input.memberMessage.trim(),
      nextSteps: input.nextSteps?.trim() || null,
      closedAt: nowIso,
      closedBy: matter.lawyerUser.name,
    },
    activityLog: [
      {
        id: `act_${Date.now()}_close`,
        type: "MATTER_CLOSED",
        title: "Legal matter closed",
        description: input.memberMessage.trim(),
        actorName: matter.lawyerUser.name,
        actorRole: "LAWYER",
        clientVisible: true,
        createdAt: nowIso,
      },
      ...payload.activityLog,
    ],
  });

  const closed = await prisma.legalMatter.update({
    where: { id: matterId },
    data: {
      status: "CLOSED",
      sharedUpdates: nextPayload,
    },
  });

  await audit({
    actorId: lawyerUserId,
    action: "LEGAL_MATTER_CLOSED",
    resourceType: "LegalMatter",
    resourceId: matterId,
  });

  await notify({
    userId: matter.clientUserId,
    type: "BOOKING_CONFIRMED",
    title: "Legal Matter Closed",
    body: `Case ${matter.matterNumber} has been closed with a final summary from your advocate.`,
    href: `/lawyers/matters/${matter.id}`,
  });

  return closed;
}

export async function attachMatterDocument(
  matterId: string,
  actorUserId: string,
  fileId: string,
  category: string,
  description?: string,
) {
  const matter = await prisma.legalMatter.findUnique({
    where: { id: matterId },
    include: {
      lawyerUser: { select: { name: true } },
      clientUser: { select: { name: true } },
    },
  });
  if (!matter || (matter.lawyerUserId !== actorUserId && matter.clientUserId !== actorUserId)) {
    throw new AppError("Unauthorized to attach documents to this legal matter.", 403, "FORBIDDEN");
  }
  if (isMatterClosedStatus(matter.status)) {
    throw new AppError("This legal matter is closed and cannot accept new documents.", 409, "MATTER_CLOSED");
  }

  const isClient = matter.clientUserId === actorUserId && matter.lawyerUserId !== actorUserId;
  // Never default lawyer uploads to client-visible; require explicit sharing unless explicitly marked SHARED_CLIENT_DOCUMENT
  const normalizedCategory = isClient
    ? "CLIENT_SUBMITTED"
    : category === "SHARED_CLIENT_DOCUMENT"
      ? "SHARED_CLIENT_DOCUMENT"
      : "LAWYER_INTERNAL";

  const created = await prisma.legalMatterDocument.create({
    data: {
      matterId,
      fileId,
      category: normalizedCategory,
      description,
      uploadedBy: actorUserId,
    },
    include: { file: true },
  });

  const payload = parseMatterSharedPayload(matter.sharedUpdates);
  const nowIso = new Date().toISOString();
  const isClientVisible = !isPrivateLawyerDocCategory(normalizedCategory);
  await prisma.legalMatter.update({
    where: { id: matterId },
    data: {
      sharedUpdates: serializeMatterSharedPayload({
        ...payload,
        activityLog: [
          {
            id: `act_${Date.now()}_doc`,
            type: isClient ? "CLIENT_DOCUMENT_SUBMITTED" : isClientVisible ? "DOCUMENT_SHARED" : "DOCUMENT_UPLOADED",
            title: isClient
              ? "Client submitted supporting document"
              : isClientVisible
                ? "Document uploaded & shared with client"
                : "Private lawyer document uploaded",
            description: created.file.fileName,
            actorName: isClient ? matter.clientUser.name : matter.lawyerUser.name,
            actorRole: isClient ? "MEMBER" : "LAWYER",
            clientVisible: isClientVisible,
            createdAt: nowIso,
          },
          ...payload.activityLog,
        ],
      }),
    },
  });

  if (isClient) {
    await notify({
      userId: matter.lawyerUserId,
      type: "BOOKING_CONFIRMED",
      title: "Client Submitted Case Document",
      body: `${matter.clientUser.name} uploaded a document for case ${matter.matterNumber}.`,
      href: `/lawyer/dashboard/legal-matters/${matter.id}`,
    });
  } else if (isClientVisible) {
    await notify({
      userId: matter.clientUserId,
      type: "BOOKING_CONFIRMED",
      title: "New Case Document Shared",
      body: `Your advocate shared a document on case ${matter.matterNumber}.`,
      href: `/lawyers/matters/${matter.id}`,
    });
  }

  return created;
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
