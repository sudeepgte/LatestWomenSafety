import type { Prisma } from "@prisma/client";
import { AppError } from "@/lib/errors";
import { pageMeta, pageParams } from "@/lib/pagination";
import { prisma } from "@/server/database/prisma";
import { bookFixedSlot, feeFromMode, openSlots, parseFee, replaceAvailability } from "@/server/services/schedule-service";
import { ensureDraft } from "@/server/services/verification-service";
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

export async function listDoctors(search: URLSearchParams) {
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
    return { items: ranked.slice(skip, skip + take), ...pageMeta(all.length, page, pageSize) };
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
  return { items, ...pageMeta(total, page, pageSize) };
}

export async function getPublicDoctor(userId: string) {
  const doctor = await prisma.doctorProfile.findFirst({
    where: approvedWhere({ userId }),
    include: {
      ...publicDoctor,
      user: {
        select: {
          id: true,
          name: true,
          isDemo: true,
          reviewsReceived: { where: { module: "DOCTORS" }, include: { author: { select: { name: true } } }, take: 10 },
        },
      },
    },
  });
  if (!doctor) throw new AppError("Doctor not found.", 404, "NOT_FOUND");
  return doctor;
}

export async function doctorSlots(userId: string) {
  await getPublicDoctor(userId);
  const profile = await prisma.doctorProfile.findUniqueOrThrow({ where: { userId } });
  return openSlots(userId, profile.id);
}

export async function bookDoctor(input: {
  member: { id: string; role: string; status: string };
  doctorUserId: string;
  startsAt: string;
  mode: "ONLINE" | "IN_PERSON";
  idempotencyKey?: string;
}) {
  const doctor = await getPublicDoctor(input.doctorUserId);
  const amount = feeFromMode(doctor.modes, input.mode, doctor.feeInPersonMinor, doctor.feeOnlineMinor);
  return bookFixedSlot({
    module: "DOCTORS",
    member: input.member,
    providerId: doctor.userId,
    resourceId: doctor.id,
    resourceType: "DOCTOR",
    startsAt: input.startsAt,
    amountMinor: amount,
    mode: input.mode,
    durationMinutes: 30,
    idempotencyKey: input.idempotencyKey,
    meetingLink: input.mode === "ONLINE" ? `/messages?with=${doctor.userId}` : undefined,
  });
}

export { isDoctorProfileComplete } from "@/lib/doctor-profile";

export async function saveDoctorProfile(userId: string, input: z.infer<typeof doctorProfileSchema>, professionalData?: unknown) {
  const feeInPersonMinor = parseFee(input.feeInPerson);
  const feeOnlineMinor = parseFee(input.feeOnline);
  const profile = await prisma.doctorProfile.upsert({
    where: { userId },
    create: { userId, ...rest(input), feeInPersonMinor, feeOnlineMinor, professionalData: professionalData as Prisma.InputJsonValue },
    update: { ...rest(input), feeInPersonMinor, feeOnlineMinor, ...(professionalData !== undefined ? { professionalData: professionalData as Prisma.InputJsonValue } : {}) },
  });
  await ensureDraft(userId, "DOCTORS");
  return profile;
}

export async function getDoctorOnboardingDraft(userId: string) {
  const [profile, verification, user] = await Promise.all([
    prisma.doctorProfile.findUnique({ where: { userId } }),
    prisma.verificationRequest.findUnique({
      where: { userId_module: { userId, module: "DOCTORS" } },
      include: { documents: { include: { file: true } } },
    }),
    prisma.user.findUnique({ where: { id: userId }, select: { name: true, email: true, phone: true } }),
  ]);
  return { profile, verification, user };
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

export async function saveDoctorAvailability(userId: string, rules: Parameters<typeof replaceAvailability>[2]) {
  await assertDoctorApproved(userId);
  const profile = await prisma.doctorProfile.findUnique({ where: { userId } });
  if (!profile) throw new AppError("Complete your profile first.", 400, "INCOMPLETE");
  await replaceAvailability(userId, profile.id, rules);
  return { saved: true };
}

export async function memberAppointments(memberId: string) {
  return prisma.booking.findMany({
    where: { memberId, module: "DOCTORS" },
    include: {
      provider: { select: { id: true, name: true, doctorProfile: { select: { specialization: true, city: true, clinicName: true } } } },
      prescription: { select: { id: true, createdAt: true } },
      review: { select: { id: true } },
      paymentOrder: { select: { id: true, status: true } },
    },
    orderBy: { startsAt: "desc" },
  });
}

export async function providerAppointments(providerId: string) {
  return prisma.booking.findMany({
    where: { providerId, module: "DOCTORS" },
    include: { member: { select: { id: true, name: true } } },
    orderBy: { startsAt: "asc" },
  });
}

export async function doctorVerification(userId: string) {
  return prisma.verificationRequest.findUnique({ where: { userId_module: { userId, module: "DOCTORS" } } });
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
  const [appointments, reviews, commissions] = await Promise.all([
    providerAppointments(providerId),
    prisma.review.findMany({ where: { subjectUserId: providerId, module: "DOCTORS" }, include: { author: { select: { name: true } } }, orderBy: { createdAt: "desc" } }),
    prisma.commission.findMany({ where: { providerId, module: "DOCTORS" }, include: { order: true }, orderBy: { createdAt: "desc" } }),
  ]);
  const today = new Date();
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const end = new Date(start.getTime() + 86_400_000);
  const gross = commissions.reduce((sum, row) => sum + row.order.amountMinor, 0);
  const commission = commissions.reduce((sum, row) => sum + row.amountMinor, 0);
  const ratingTotal = reviews.reduce((sum, row) => sum + row.rating, 0);
  const patients = new Map(appointments.map((item) => [item.member.id, item.member]));
  return {
    appointments,
    reviews,
    commissions,
    patients: [...patients.values()],
    today: appointments.filter((item) => item.startsAt >= start && item.startsAt < end),
    pending: appointments.filter((item) => item.status === "PENDING_PAYMENT"),
    upcoming: appointments.filter((item) => ["CONFIRMED", "IN_PROGRESS", "PENDING_PAYMENT"].includes(item.status) && item.startsAt >= start),
    completed: appointments.filter((item) => item.status === "COMPLETED"),
    grossMinor: gross,
    commissionMinor: commission,
    netMinor: gross - commission,
    averageRating: reviews.length ? ratingTotal / reviews.length : 0,
  };
}

export async function readPrescription(userId: string, bookingId: string) {
  const prescription = await prisma.prescription.findUnique({ where: { bookingId } });
  if (!prescription || (prescription.memberId !== userId && prescription.doctorId !== userId)) {
    throw new AppError("Prescription not found.", 404, "NOT_FOUND");
  }
  return prescription;
}
