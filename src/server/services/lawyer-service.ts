import type { Prisma } from "@prisma/client";
import { AppError } from "@/lib/errors";
import { pageMeta, pageParams } from "@/lib/pagination";
import { prisma } from "@/server/database/prisma";
import { bookFixedSlot, feeFromMode, openSlots, parseFee, replaceAvailability } from "@/server/services/schedule-service";
import { ensureDraft } from "@/server/services/verification-service";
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

export async function listLawyers(search: URLSearchParams) {
  const { page, pageSize, skip, take } = pageParams(search.get("page"));
  const q = search.get("q")?.trim();
  const feeMax = search.get("feeMax");
  const feeMaxMinor = feeMax ? (Number(feeMax) > 1000 ? Number(feeMax) : Math.round(Number(feeMax) * 100)) : undefined;
  const experienceMin = Number(search.get("experienceMin") || "");
  const sort = search.get("sort");
  const practiceArea = search.get("practiceArea") || search.get("category");
  const city = search.get("city");
  const mode = search.get("mode");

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

  const [total, rawItems] = await prisma.$transaction([
    prisma.lawyerProfile.count({ where }),
    prisma.lawyerProfile.findMany({
      where,
      select: publicLawyerSelect,
      orderBy,
      skip,
      take,
    }),
  ]);

  const items = rawItems.map((lawyer) => ({
    ...lawyer,
    professionalData: sanitizeProfessionalDataForPublic(lawyer.professionalData),
  }));

  return { items, ...pageMeta(total, page, pageSize) };
}

export async function getPublicLawyer(userId: string) {
  const lawyer = await prisma.lawyerProfile.findFirst({
    where: approvedWhere({ userId }),
    select: publicLawyerSelect,
  });
  if (!lawyer) throw new AppError("Lawyer profile not found or not currently active.", 404, "NOT_FOUND");
  return {
    ...lawyer,
    professionalData: sanitizeProfessionalDataForPublic(lawyer.professionalData),
  };
}

export async function lawyerSlots(userId: string) {
  await getPublicLawyer(userId);
  const profile = await prisma.lawyerProfile.findUniqueOrThrow({ where: { userId } });
  return openSlots(userId, profile.id);
}

export async function bookLawyer(input: {
  member: { id: string; role: string; status: string };
  lawyerUserId: string;
  startsAt: string;
  mode: "ONLINE" | "IN_PERSON";
  legalCategory?: string;
  matterDescription?: string;
  opposingParty?: string;
  idempotencyKey?: string;
}) {
  const lawyer = await getPublicLawyer(input.lawyerUserId);
  const feeOnline = lawyer.feeOnlineMinor > 0 ? lawyer.feeOnlineMinor : lawyer.feeMinor;
  const feeInPerson = lawyer.feeInPersonMinor > 0 ? lawyer.feeInPersonMinor : lawyer.feeMinor;
  const amountMinor = feeFromMode(lawyer.modes, input.mode, feeInPerson, feeOnline);

  const booking = await bookFixedSlot({
    module: "LAWYERS",
    member: input.member,
    providerId: lawyer.userId,
    resourceId: lawyer.id,
    resourceType: "LAWYER",
    startsAt: input.startsAt,
    amountMinor,
    mode: input.mode,
    durationMinutes: 45,
    idempotencyKey: input.idempotencyKey,
    meetingLink: input.mode === "ONLINE" ? `/messages?with=${lawyer.userId}` : undefined,
  });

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
  await prisma.legalMatter.create({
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

  return booking;
}

export { isLawyerProfileComplete } from "@/lib/lawyer-profile";

export async function saveLawyerProfile(userId: string, input: z.infer<typeof lawyerProfileSchema>, professionalData?: unknown) {
  const feeOnlineMinor = input.feeOnline ? parseFee(input.feeOnline) : input.fee ? parseFee(input.fee) : 0;
  const feeInPersonMinor = input.feeInPerson ? parseFee(input.feeInPerson) : input.fee ? parseFee(input.fee) : 0;
  const feeMinor = feeOnlineMinor > 0 ? feeOnlineMinor : feeInPersonMinor;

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
      professionalData: professionalData as Prisma.InputJsonValue,
    },
    update: {
      ...data,
      ...(professionalData !== undefined ? { professionalData: professionalData as Prisma.InputJsonValue } : {}),
    },
  });

  await ensureDraft(userId, "LAWYERS");
  return profile;
}

export async function getLawyerOnboardingDraft(userId: string) {
  const [profile, verification, user] = await Promise.all([
    prisma.lawyerProfile.findUnique({ where: { userId } }),
    prisma.verificationRequest.findUnique({
      where: { userId_module: { userId, module: "LAWYERS" } },
      include: { documents: { include: { file: true } } },
    }),
    prisma.user.findUnique({ where: { id: userId }, select: { name: true, email: true, phone: true } }),
  ]);
  return { profile, verification, user };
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
          lawyerProfile: { select: { practiceAreas: true, city: true, officeAddress: true } },
        },
      },
      legalMatter: {
        select: { id: true, matterNumber: true, title: true, status: true, conflictStatus: true },
      },
      paymentOrder: { select: { id: true, status: true, amountMinor: true } },
    },
    orderBy: { startsAt: "desc" },
  });
}

export async function providerConsultations(providerId: string) {
  return prisma.booking.findMany({
    where: { providerId, module: "LAWYERS" },
    include: {
      member: { select: { id: true, name: true, phone: true, email: true } },
      legalMatter: { select: { id: true, matterNumber: true, title: true, category: true, status: true, conflictStatus: true, opposingParty: true } },
      paymentOrder: { select: { id: true, status: true, amountMinor: true } },
    },
    orderBy: { startsAt: "asc" },
  });
}

export async function lawyerPracticeSummary(providerId: string) {
  const [consultations, matters, commissions] = await Promise.all([
    providerConsultations(providerId),
    prisma.legalMatter.findMany({
      where: { lawyerUserId: providerId },
      include: {
        clientUser: { select: { id: true, name: true, phone: true } },
        documents: { include: { file: true } },
      },
      orderBy: { updatedAt: "desc" },
    }),
    prisma.commission.findMany({
      where: { providerId, module: "LAWYERS" },
      include: { order: true },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  const today = new Date();
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const end = new Date(start.getTime() + 86_400_000);
  const gross = commissions.reduce((sum, row) => sum + row.order.amountMinor, 0);
  const commission = commissions.reduce((sum, row) => sum + row.amountMinor, 0);
  const clients = new Map(consultations.map((item) => [item.member.id, item.member]));

  return {
    consultations,
    matters,
    clients: [...clients.values()],
    commissions,
    today: consultations.filter((item) => item.startsAt >= start && item.startsAt < end),
    pending: consultations.filter((item) => item.status === "PENDING_PAYMENT" || item.status === "PENDING"),
    upcoming: consultations.filter(
      (item) => ["CONFIRMED", "IN_PROGRESS", "PENDING_PAYMENT"].includes(item.status) && item.startsAt >= start
    ),
    completed: consultations.filter((item) => item.status === "COMPLETED"),
    grossMinor: gross,
    commissionMinor: commission,
    netMinor: gross - commission,
  };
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

  return prisma.legalMatter.update({
    where: { id: matterId },
    data,
  });
}

export async function attachMatterDocument(matterId: string, actorUserId: string, fileId: string, category: string, description?: string) {
  const matter = await prisma.legalMatter.findUnique({ where: { id: matterId } });
  if (!matter || (matter.lawyerUserId !== actorUserId && matter.clientUserId !== actorUserId)) {
    throw new AppError("Unauthorized to attach documents to this legal matter.", 403, "FORBIDDEN");
  }

  return prisma.legalMatterDocument.create({
    data: {
      matterId,
      fileId,
      category,
      description,
      uploadedBy: actorUserId,
    },
    include: { file: true },
  });
}
