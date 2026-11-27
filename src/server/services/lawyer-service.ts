import type { Prisma } from "@prisma/client";
import { AppError } from "@/lib/errors";
import { pageMeta, pageParams } from "@/lib/pagination";
import { prisma } from "@/server/database/prisma";
import { bookFixedSlot, feeFromMode, openSlots, parseFee, replaceAvailability } from "@/server/services/schedule-service";
import { ensureDraft } from "@/server/services/verification-service";
import type { lawyerProfileSchema } from "@/validations/profiles";
import type { z } from "zod";

function approved(extra: Prisma.LawyerProfileWhereInput = {}): Prisma.LawyerProfileWhereInput {
  return {
    ...extra,
    user: { status: "ACTIVE", verificationRequests: { some: { module: "LAWYERS", status: "APPROVED" } } },
  };
}

export async function listLawyers(search: URLSearchParams) {
  const paging = pageParams(search.get("page"));
  const q = search.get("q")?.trim();
  const where = approved({
    ...(search.get("city") ? { city: { contains: search.get("city")!, mode: "insensitive" } } : {}),
    ...(search.get("practiceArea") ? { practiceAreas: { contains: search.get("practiceArea")!, mode: "insensitive" } } : {}),
    ...(search.get("feeMax") ? { feeMinor: { lte: Number(search.get("feeMax")) } } : {}),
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
  const [total, items] = await prisma.$transaction([
    prisma.lawyerProfile.count({ where }),
    prisma.lawyerProfile.findMany({
      where,
      include: { user: { select: { id: true, name: true, isDemo: true } } },
      skip: paging.skip,
      take: paging.take,
      orderBy: { experienceYears: "desc" },
    }),
  ]);
  return { items, ...pageMeta(total, paging.page, paging.pageSize) };
}

export async function getPublicLawyer(userId: string) {
  const lawyer = await prisma.lawyerProfile.findFirst({
    where: approved({ userId }),
    include: { user: { select: { id: true, name: true, isDemo: true } } },
  });
  if (!lawyer) throw new AppError("Lawyer not found.", 404, "NOT_FOUND");
  return lawyer;
}

export async function lawyerSlots(userId: string) {
  const lawyer = await getPublicLawyer(userId);
  return openSlots(userId, lawyer.id);
}

export async function bookLawyer(input: {
  member: { id: string; role: string; status: string };
  lawyerUserId: string;
  startsAt: string;
  mode: "ONLINE" | "IN_PERSON";
  idempotencyKey?: string;
}) {
  const lawyer = await getPublicLawyer(input.lawyerUserId);
  return bookFixedSlot({
    module: "LAWYERS",
    member: input.member,
    providerId: lawyer.userId,
    resourceId: lawyer.id,
    resourceType: "LAWYER",
    startsAt: input.startsAt,
    amountMinor: feeFromMode(lawyer.modes, input.mode, lawyer.feeMinor, lawyer.feeMinor),
    mode: input.mode,
    durationMinutes: 45,
    idempotencyKey: input.idempotencyKey,
  });
}

export async function saveLawyerProfile(userId: string, input: z.infer<typeof lawyerProfileSchema>) {
  const data = {
    practiceAreas: input.practiceAreas,
    barCouncilId: input.barCouncilId,
    qualifications: input.qualifications,
    experienceYears: input.experienceYears,
    officeAddress: input.officeAddress,
    city: input.city,
    bio: input.bio,
    feeMinor: parseFee(input.fee),
    modes: input.modes,
  };
  const profile = await prisma.lawyerProfile.upsert({ where: { userId }, create: { userId, ...data }, update: data });
  await ensureDraft(userId, "LAWYERS");
  return profile;
}

export async function saveLawyerAvailability(userId: string, rules: Parameters<typeof replaceAvailability>[2]) {
  const profile = await prisma.lawyerProfile.findUnique({ where: { userId } });
  if (!profile) throw new AppError("Complete your profile first.", 400, "INCOMPLETE");
  await replaceAvailability(userId, profile.id, rules);
  return { saved: true };
}

export async function myConsultations(memberId: string) {
  return prisma.booking.findMany({
    where: { memberId, module: "LAWYERS" },
    include: { provider: { select: { name: true, id: true } } },
    orderBy: { startsAt: "desc" },
  });
}
