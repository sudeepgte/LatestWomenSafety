import { mergeTrainerProfile, publicTrainerView } from "@/lib/fitness-profile";
import { AppError } from "@/lib/errors";
import { pageMeta, pageParams } from "@/lib/pagination";
import { prisma } from "@/server/database/prisma";
import { CACHE_PREFIX, cacheTtl, stableQuery, withCache } from "@/server/redis/cache";
import { invalidateMarketplace } from "@/server/redis/invalidate";
import { requireMember } from "@/server/services/booking-service";
import { attachProviderOrder, createPaymentOrder } from "@/server/services/payment-service";
import { bookFixedSlot, openSlots, parseFee, replaceAvailability } from "@/server/services/schedule-service";
import { ensureDraft } from "@/server/services/verification-service";
import type { trainerProfileSchema } from "@/validations/profiles";
import type { z } from "zod";

const approved = {
  user: { status: "ACTIVE" as const, verificationRequests: { some: { module: "FITNESS" as const, status: "APPROVED" as const } } },
};

export async function listTrainers(search: URLSearchParams) {
  return withCache(`${CACHE_PREFIX}:fitness:list:${stableQuery(search)}`, cacheTtl.list, () => loadTrainers(search));
}

async function loadTrainers(search: URLSearchParams) {
  const paging = pageParams(search.get("page"));
  const q = search.get("q")?.trim();
  const experienceMin = Number(search.get("experienceMin") || "");
  const where = {
    ...approved,
    ...(search.get("city") ? { city: { contains: search.get("city")!, mode: "insensitive" as const } } : {}),
    ...(search.get("specialization") ? { specializations: { contains: search.get("specialization")!, mode: "insensitive" as const } } : {}),
    ...(search.get("mode") ? { modes: { in: [search.get("mode")!, "BOTH"] } } : {}),
    ...(search.get("feeMax") ? { sessionFeeMinor: { lte: Number(search.get("feeMax")) } } : {}),
    ...(Number.isInteger(experienceMin) && experienceMin > 0 ? { experienceYears: { gte: experienceMin } } : {}),
    ...(q
      ? {
          OR: [
            { specializations: { contains: q, mode: "insensitive" as const } },
            { city: { contains: q, mode: "insensitive" as const } },
            { user: { name: { contains: q, mode: "insensitive" as const } } },
          ],
        }
      : {}),
  };
  const sort = search.get("sort");
  const orderBy = sort === "price" ? { sessionFeeMinor: "asc" as const } : sort === "experience" ? { experienceYears: "desc" as const } : { user: { name: "asc" as const } };
  const [total, rows] = await prisma.$transaction([
    prisma.fitnessTrainerProfile.count({ where }),
    prisma.fitnessTrainerProfile.findMany({
      where,
      include: { user: { select: { id: true, name: true, isDemo: true } }, packages: { where: { active: true, archivedAt: null }, orderBy: { priceMinor: "asc" }, take: 1 } },
      orderBy,
      skip: paging.skip,
      take: paging.take,
    }),
  ]);
  const items = rows.map((trainer) => {
    const view = publicTrainerView(mergeTrainerProfile(trainer.professionalData, { name: trainer.user.name }));
    return {
      ...trainer,
      publicProfile: view,
      startingPriceMinor: trainer.packages[0]?.priceMinor ?? trainer.sessionFeeMinor,
    };
  });
  return { items, ...pageMeta(total, paging.page, paging.pageSize) };
}

export async function getTrainer(userId: string) {
  return withCache(`${CACHE_PREFIX}:fitness:profile:${userId}`, cacheTtl.profile, () => loadTrainer(userId));
}

async function loadTrainer(userId: string) {
  const trainer = await prisma.fitnessTrainerProfile.findFirst({
    where: { userId, ...approved },
    include: {
      user: { select: { id: true, name: true, isDemo: true } },
      classes: { where: { active: true, startsAt: { gt: new Date() }, status: "SCHEDULED" }, orderBy: { startsAt: "asc" } },
      packages: { where: { active: true, archivedAt: null } },
      sessions: { where: { bookable: true, status: "SCHEDULED", startsAt: { gt: new Date() } }, orderBy: { startsAt: "asc" } },
    },
  });
  if (!trainer) throw new AppError("Trainer not found.", 404, "NOT_FOUND");
  const data = mergeTrainerProfile(trainer.professionalData, { name: trainer.user.name });
  return {
    ...trainer,
    professionalData: undefined,
    publicProfile: publicTrainerView(data),
    classes: trainer.classes.map((item) => ({ ...item, meetingNote: null })),
    sessions: trainer.sessions.map((item) => ({ ...item, meetingNote: null })),
  };
}

function toCalendarDateInTz(dateInput: Date | string, timeZone = "Asia/Kolkata"): string {
  const date = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

function isTrainerDateBlocked(professionalData: unknown, startsAt: Date | string): boolean {
  const data = mergeTrainerProfile(professionalData);
  const targetDate = toCalendarDateInTz(startsAt, "Asia/Kolkata");
  if (!targetDate) return false;
  if (data.availability.blockedDates.includes(targetDate)) return true;
  return data.availability.leaves.some(
    (leave) => leave.from && leave.to && targetDate >= leave.from && targetDate <= leave.to
  );
}

export async function trainerSlots(userId: string) {
  const trainer = await getTrainer(userId);
  const slots = await openSlots(userId, trainer.id);
  return slots.filter((slot) => !isTrainerDateBlocked(trainer.professionalData, slot.start));
}

export async function bookTrainerSession(input: {
  member: { id: string; role: string; status: string };
  trainerUserId: string;
  startsAt: string;
  mode: "ONLINE" | "IN_PERSON";
  idempotencyKey?: string;
}) {
  const trainer = await getTrainer(input.trainerUserId);
  if (!trainer.onlineActive) {
    throw new AppError("This coach is offline and is not accepting new personal-session requests. Existing bookings stay in place.", 409, "COACH_OFFLINE");
  }
  if (isTrainerDateBlocked(trainer.professionalData, input.startsAt)) {
    throw new AppError("The trainer is unavailable on the selected date. Please choose another available date.", 409, "TRAINER_UNAVAILABLE_DATE");
  }
  return bookFixedSlot({
    module: "FITNESS",
    member: input.member,
    providerId: trainer.userId,
    resourceId: trainer.id,
    resourceType: "TRAINER_SESSION",
    startsAt: input.startsAt,
    amountMinor: trainer.sessionFeeMinor,
    mode: input.mode,
    durationMinutes: 60,
    idempotencyKey: input.idempotencyKey,
  });
}

export async function listClasses() {
  return withCache(`${CACHE_PREFIX}:fitness:list:classes`, cacheTtl.list, () =>
    prisma.fitnessClass.findMany({
      where: { active: true, startsAt: { gt: new Date() }, trainer: approved },
      include: { trainer: { include: { user: { select: { name: true, id: true, isDemo: true } } } } },
      orderBy: { startsAt: "asc" },
    }),
  );
}

export async function bookClass(member: { id: string; role: string; status: string }, classId: string, idempotencyKey?: string) {
  requireMember(member);
  const created = await prisma.$transaction(async (tx) => {
    const fitnessClass = await tx.fitnessClass.findUnique({ where: { id: classId }, include: { trainer: true } });
    if (!fitnessClass || !fitnessClass.active) throw new AppError("Class not found.", 404, "NOT_FOUND");
    const updated = await tx.fitnessClass.updateMany({
      where: { id: classId, bookedCount: { lt: fitnessClass.capacity } },
      data: { bookedCount: { increment: 1 } },
    });
    if (updated.count !== 1) throw new AppError("This class is full.", 409, "SOLD_OUT");
    const booking = await tx.booking.create({
      data: {
        module: "FITNESS",
        memberId: member.id,
        providerId: fitnessClass.trainer.userId,
        resourceType: "FITNESS_CLASS",
        resourceId: fitnessClass.id,
        startsAt: fitnessClass.startsAt,
        endsAt: fitnessClass.endsAt,
        status: fitnessClass.feeMinor > 0 ? "PENDING_PAYMENT" : "CONFIRMED",
        amountMinor: fitnessClass.feeMinor,
        mode: fitnessClass.mode,
        idempotencyKey,
      },
    });
    const payment = fitnessClass.feeMinor > 0
      ? await createPaymentOrder(tx, {
          userId: member.id,
          module: "FITNESS",
          referenceType: "FITNESS_CLASS",
          amountMinor: fitnessClass.feeMinor,
          bookingId: booking.id,
          idempotencyKey: idempotencyKey ? `pay:${idempotencyKey}` : undefined,
        })
      : null;
    return { booking, payment };
  });
  if (created.payment) created.payment = await attachProviderOrder(created.payment);
  await invalidateMarketplace("fitness", created.booking.providerId);
  return created;
}

export async function purchasePackage(member: { id: string; role: string; status: string }, packageId: string) {
  requireMember(member);
  const created = await prisma.$transaction(async (tx) => {
    const pack = await tx.fitnessPackage.findUnique({ where: { id: packageId } });
    if (!pack || !pack.active) throw new AppError("Package not found.", 404, "NOT_FOUND");
    const purchase = await tx.packagePurchase.create({
      data: {
        packageId: pack.id,
        memberId: member.id,
        sessionsTotal: pack.sessions,
        status: "PENDING_PAYMENT",
        snapshot: {
          name: pack.name,
          category: pack.category,
          sessions: pack.sessions,
          priceMinor: pack.priceMinor,
          validityDays: pack.validityDays,
          deliveryMode: pack.deliveryMode,
        },
      },
    });
    const payment = await createPaymentOrder(tx, {
      userId: member.id,
      module: "FITNESS",
      referenceType: "FITNESS_PACKAGE",
      amountMinor: pack.priceMinor,
      packagePurchaseId: purchase.id,
    });
    return { purchase, payment };
  });
  created.payment = await attachProviderOrder(created.payment);
  return created;
}

export async function saveTrainerProfile(userId: string, input: z.infer<typeof trainerProfileSchema>) {
  const data = {
    specializations: input.specializations,
    certifications: input.certifications,
    experienceYears: input.experienceYears,
    city: input.city,
    bio: input.bio,
    sessionFeeMinor: parseFee(input.sessionFee),
    modes: input.modes,
  };
  const profile = await prisma.fitnessTrainerProfile.upsert({
    where: { userId },
    create: { userId, ...data },
    update: data,
  });
  await ensureDraft(userId, "FITNESS");
  await invalidateMarketplace("fitness", userId);
  return profile;
}

export async function saveTrainerAvailability(userId: string, rules: Parameters<typeof replaceAvailability>[2]) {
  const profile = await prisma.fitnessTrainerProfile.findUnique({ where: { userId } });
  if (!profile) throw new AppError("Complete your profile first.", 400, "INCOMPLETE");
  await replaceAvailability(userId, profile.id, rules);
  await invalidateMarketplace("fitness", userId);
}

export async function myFitness(memberId: string) {
  const [bookings, packages, progress] = await Promise.all([
    prisma.booking.findMany({
      where: { memberId, module: "FITNESS" },
      include: { provider: { select: { name: true } } },
      orderBy: { startsAt: "desc" },
    }),
    prisma.packagePurchase.findMany({ where: { memberId }, include: { package: true } }),
    prisma.fitnessProgress.findMany({ where: { memberId }, orderBy: { recordedAt: "desc" } }),
  ]);
  return { bookings, packages, progress };
}

export async function addProgress(trainerId: string, memberId: string, metric: string, value: string, note: string) {
  const relationship = await prisma.booking.findFirst({
    where: { providerId: trainerId, memberId, module: "FITNESS", status: { in: ["CONFIRMED", "COMPLETED", "IN_PROGRESS"] } },
  });
  if (!relationship) throw new AppError("Progress can be recorded for booked clients only.", 403, "FORBIDDEN");
  return prisma.fitnessProgress.create({ data: { trainerId, memberId, metric, value, note } });
}

export async function upsertClass(trainerUserId: string, input: {
  id?: string;
  title: string;
  description: string;
  fee: string;
  mode: string;
  capacity: number;
  startsAt: string;
  endsAt: string;
}) {
  const trainer = await prisma.fitnessTrainerProfile.findUnique({ where: { userId: trainerUserId } });
  if (!trainer) throw new AppError("Complete your trainer profile first.", 400, "INCOMPLETE");
  const data = {
    title: input.title,
    description: input.description,
    feeMinor: parseFee(input.fee),
    mode: input.mode,
    capacity: input.capacity,
    startsAt: new Date(input.startsAt),
    endsAt: new Date(input.endsAt),
  };
  if (input.id) {
    const existing = await prisma.fitnessClass.findFirst({ where: { id: input.id, trainerId: trainer.id } });
    if (!existing) throw new AppError("Class not found.", 404, "NOT_FOUND");
    const saved = await prisma.fitnessClass.update({ where: { id: existing.id }, data });
    await invalidateMarketplace("fitness", trainerUserId);
    return saved;
  }
  const created = await prisma.fitnessClass.create({ data: { ...data, trainerId: trainer.id } });
  await invalidateMarketplace("fitness", trainerUserId);
  return created;
}

export async function upsertPackage(trainerUserId: string, input: { id?: string; name: string; description: string; sessions: number; price: string }) {
  const trainer = await prisma.fitnessTrainerProfile.findUnique({ where: { userId: trainerUserId } });
  if (!trainer) throw new AppError("Complete your trainer profile first.", 400, "INCOMPLETE");
  const data = { name: input.name, description: input.description, sessions: input.sessions, priceMinor: parseFee(input.price) };
  if (input.id) {
    const existing = await prisma.fitnessPackage.findFirst({ where: { id: input.id, trainerId: trainer.id } });
    if (!existing) throw new AppError("Package not found.", 404, "NOT_FOUND");
    const saved = await prisma.fitnessPackage.update({ where: { id: existing.id }, data });
    await invalidateMarketplace("fitness", trainerUserId);
    return saved;
  }
  const created = await prisma.fitnessPackage.create({ data: { ...data, trainerId: trainer.id } });
  await invalidateMarketplace("fitness", trainerUserId);
  return created;
}

export async function deactivatePackage(trainerUserId: string, packageId: string) {
  const trainer = await prisma.fitnessTrainerProfile.findUnique({ where: { userId: trainerUserId } });
  const pack = await prisma.fitnessPackage.findFirst({ where: { id: packageId, trainerId: trainer?.id || "" } });
  if (!pack) throw new AppError("Package not found.", 404, "NOT_FOUND");
  const saved = await prisma.fitnessPackage.update({ where: { id: pack.id }, data: { active: false } });
  await invalidateMarketplace("fitness", trainerUserId);
  return saved;
}
