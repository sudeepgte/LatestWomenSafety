import { AppError } from "@/lib/errors";
import { pageMeta, pageParams } from "@/lib/pagination";
import { prisma } from "@/server/database/prisma";
import { requireMember } from "@/server/services/booking-service";
import { attachProviderOrder, createPaymentOrder } from "@/server/services/payment-service";
import { parseFee } from "@/server/services/schedule-service";
import { ensureDraft } from "@/server/services/verification-service";
import type { centreProfileSchema } from "@/validations/profiles";
import type { z } from "zod";

const approved = {
  owner: { status: "ACTIVE" as const, verificationRequests: { some: { module: "MARTIAL_ARTS" as const, status: "APPROVED" as const } } },
};

export async function listCentres(search: URLSearchParams) {
  const paging = pageParams(search.get("page"));
  const q = search.get("q")?.trim();
  const discipline = search.get("discipline");
  const where = {
    ...approved,
    ...(search.get("city") ? { city: { contains: search.get("city")!, mode: "insensitive" as const } } : {}),
    ...(q ? { OR: [{ name: { contains: q, mode: "insensitive" as const } }, { city: { contains: q, mode: "insensitive" as const } }] } : {}),
    ...(discipline ? { programs: { some: { discipline: { contains: discipline, mode: "insensitive" as const }, active: true } } } : {}),
  };
  const [total, items] = await prisma.$transaction([
    prisma.martialCentre.count({ where }),
    prisma.martialCentre.findMany({
      where,
      include: {
        programs: {
          where: { active: true },
          take: 3,
          include: { batches: { where: { active: true }, select: { id: true, monthlyFeeMinor: true } } },
        },
        owner: { select: { isDemo: true } },
      },
      skip: paging.skip,
      take: paging.take,
    }),
  ]);
  return { items, ...pageMeta(total, paging.page, paging.pageSize) };
}

export async function getCentre(id: string) {
  const centre = await prisma.martialCentre.findFirst({
    where: { id, ...approved },
    include: {
      programs: { where: { active: true }, include: { batches: { where: { active: true } } } },
      instructors: true,
      owner: { select: { name: true, isDemo: true } },
    },
  });
  if (!centre) throw new AppError("Centre not found.", 404, "NOT_FOUND");
  return centre;
}

export async function enroll(member: { id: string; role: string; status: string }, batchId: string) {
  requireMember(member);
  const created = await prisma.$transaction(async (tx) => {
    const batch = await tx.batch.findUnique({
      where: { id: batchId },
      include: { program: { include: { centre: true } } },
    });
    if (!batch || !batch.active || !batch.program.active) throw new AppError("Batch not found.", 404, "NOT_FOUND");
    const centreApproved = await tx.verificationRequest.findFirst({
      where: { userId: batch.program.centre.ownerId, module: "MARTIAL_ARTS", status: "APPROVED" },
    });
    if (!centreApproved) throw new AppError("Centre not found.", 404, "NOT_FOUND");
    const updated = await tx.batch.updateMany({
      where: { id: batch.id, enrolledCount: { lt: batch.capacity } },
      data: { enrolledCount: { increment: 1 } },
    });
    if (updated.count !== 1) throw new AppError("This batch is full.", 409, "SOLD_OUT");
    const enrollment = await tx.enrollment.create({
      data: {
        batchId: batch.id,
        memberId: member.id,
        amountMinor: batch.program.feeMinor,
        status: batch.program.feeMinor > 0 ? "PENDING_PAYMENT" : "CONFIRMED",
      },
    });
    const payment = batch.program.feeMinor > 0
      ? await createPaymentOrder(tx, {
          userId: member.id,
          module: "MARTIAL_ARTS",
          referenceType: "ENROLLMENT",
          amountMinor: batch.program.feeMinor,
          enrollmentId: enrollment.id,
        })
      : null;
    return { enrollment, payment, centre: batch.program.centre.name };
  });
  if (created.payment) created.payment = await attachProviderOrder(created.payment);
  return created;
}

export async function myEnrollments(memberId: string) {
  return prisma.enrollment.findMany({
    where: { memberId },
    include: { batch: { include: { program: { include: { centre: true } } } }, beltProgress: true },
    orderBy: { createdAt: "desc" },
  });
}

export async function saveCentre(ownerId: string, input: z.infer<typeof centreProfileSchema>) {
  const centre = await prisma.martialCentre.upsert({
    where: { ownerId },
    create: { ownerId, ...input },
    update: input,
  });
  await ensureDraft(ownerId, "MARTIAL_ARTS");
  return centre;
}

export async function addProgram(ownerId: string, input: {
  discipline: string;
  title: string;
  description: string;
  fee: string;
  mode: string;
  durationWeeks: number;
}) {
  const centre = await prisma.martialCentre.findUnique({ where: { ownerId } });
  if (!centre) throw new AppError("Complete the centre profile first.", 400, "INCOMPLETE");
  return prisma.martialProgram.create({
    data: {
      centreId: centre.id,
      discipline: input.discipline,
      title: input.title,
      description: input.description,
      feeMinor: parseFee(input.fee),
      mode: input.mode,
      durationWeeks: input.durationWeeks,
    },
  });
}

export async function addBatch(ownerId: string, input: {
  programId: string;
  name: string;
  days: string;
  startMinute: number;
  endMinute: number;
  capacity: number;
}) {
  const program = await prisma.martialProgram.findFirst({ where: { id: input.programId, centre: { ownerId } } });
  if (!program) throw new AppError("Program not found.", 404, "NOT_FOUND");
  return prisma.batch.create({ data: { ...input, programId: program.id } });
}

export async function addInstructor(ownerId: string, input: { name: string; credentials: string; bio: string }) {
  const centre = await prisma.martialCentre.findUnique({ where: { ownerId } });
  if (!centre) throw new AppError("Complete the centre profile first.", 400, "INCOMPLETE");
  return prisma.instructor.create({ data: { ...input, centreId: centre.id } });
}

export async function awardBelt(ownerId: string, enrollmentId: string, belt: string, notes?: string) {
  const enrollment = await prisma.enrollment.findFirst({
    where: { id: enrollmentId, batch: { program: { centre: { ownerId } } }, status: { in: ["CONFIRMED", "COMPLETED", "IN_PROGRESS"] } },
  });
  if (!enrollment) throw new AppError("Enrollment not found.", 404, "NOT_FOUND");
  return prisma.beltProgress.create({ data: { enrollmentId, belt, notes } });
}
