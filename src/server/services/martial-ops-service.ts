import { createHash, randomBytes } from "node:crypto";
import type { Prisma } from "@prisma/client";
import QRCode from "qrcode";
import { AppError } from "@/lib/errors";
import { rupeesToPaise } from "@/lib/money";
import {
  asProfileData,
  assessCentre,
  centreFieldErrors,
  computeBatchUpcomingSlots,
  formatClock,
  indianMobile,
  isMinorAgeGroup,
  labelAgeGroup,
  normalizeIndianMobile,
  overallScore,
  PROMOTION_THRESHOLD,
  ranksFor,
  validateSchedule,
  weekdayOf,
  zonedMinutes,
  zonedToday,
} from "@/lib/martial-arts";
import { prisma } from "@/server/database/prisma";
import { renderBrandedEmail, resolveAppOrigin } from "@/server/email/branded-template";
import { audit } from "@/server/services/audit-service";
import { sendEmail } from "@/server/services/email-service";
import { generateCertificatePdf } from "@/server/services/martial-certificate-pdf";
import { notify, notifyAdmins } from "@/server/services/notification-service";
import { activePaymentProvider, attachProviderOrder, createPaymentOrder } from "@/server/services/payment-service";
import { savePrivateFile } from "@/server/services/file-service";
import { submitForReview } from "@/server/services/verification-service";
import { publishUserEvent } from "@/server/redis/pubsub";

const ACTIVE_ENROLLMENT = ["CONFIRMED", "IN_PROGRESS", "COMPLETED"] as const;

function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

function reference(prefix: string) {
  return `${prefix}-${randomBytes(4).toString("hex").toUpperCase()}`;
}

async function ownerCentre(ownerId: string) {
  const centre = await prisma.martialCentre.findUnique({
    where: { ownerId },
    include: { blockedDates: true, instructors: true },
  });
  if (!centre) throw new AppError("Complete the centre profile first.", 400, "INCOMPLETE");
  return centre;
}

async function verificationFor(ownerId: string) {
  return prisma.verificationRequest.findUnique({ where: { userId_module: { userId: ownerId, module: "MARTIAL_ARTS" } } });
}

export async function assertCentreOperational(ownerId: string) {
  const [user, verification] = await Promise.all([
    prisma.user.findUnique({ where: { id: ownerId } }),
    verificationFor(ownerId),
  ]);
  if (!user || user.status !== "ACTIVE" || verification?.status !== "APPROVED") {
    throw new AppError("This action is available after the centre is approved.", 403, "NOT_APPROVED");
  }
  return verification;
}

function publicProfile(centre: {
  id: string;
  name: string;
  philosophy: string;
  methodology: string;
  address: string;
  city: string;
  facilities: string;
  bio: string;
  phone: string | null;
  whatsapp: string | null;
  centreType: string | null;
  designation: string | null;
  yearStarted: number | null;
  affiliation: string | null;
  country: string | null;
  state: string | null;
  district: string | null;
  pincode: string | null;
  latitude: number | null;
  longitude: number | null;
  logoFileId: string | null;
  coverFileId: string | null;
  profileData: Prisma.JsonValue;
  womenOnly: boolean;
  femaleInstructor: boolean;
  timezone: string;
}) {
  const profile = asProfileData(centre.profileData);
  return { ...centre, profile };
}

export async function getCentreWorkspace(ownerId: string) {
  const user = await prisma.user.findUnique({ where: { id: ownerId } });
  if (!user) throw new AppError("Account not found.", 404, "NOT_FOUND");
  const [centre, verification, documents] = await Promise.all([
    prisma.martialCentre.findUnique({ where: { ownerId }, include: { blockedDates: { orderBy: { date: "asc" } } } }),
    verificationFor(ownerId),
    prisma.verificationDocument.findMany({
      where: { request: { userId: ownerId, module: "MARTIAL_ARTS" } },
      include: { file: { select: { id: true, fileName: true, mimeType: true } } },
    }),
  ]);
  const profile = asProfileData(centre?.profileData);
  const shaped = centre ? publicProfile(centre) : null;
  const assessment = assessCentre({
    name: centre?.name || "",
    centreType: centre?.centreType,
    phone: centre?.phone,
    address: centre?.address || "",
    city: centre?.city || "",
    pincode: centre?.pincode,
    philosophy: centre?.philosophy || "",
    methodology: centre?.methodology || "",
    bio: centre?.bio || "",
    profile,
    hasDocument: documents.length > 0 || Boolean(profile.documents.registrationProofFileId),
    yearStarted: centre?.yearStarted,
  });
  return {
    user: { id: user.id, name: user.name, email: user.email, phone: user.phone },
    centre: shaped,
    blockedDates: centre?.blockedDates.map((item) => item.date) || [],
    verification: verification ? { id: verification.id, status: verification.status, reviewNote: verification.reviewNote, submittedAt: verification.submittedAt } : null,
    documents: documents.map((item) => ({ id: item.id, kind: item.kind, fileId: item.fileId, fileName: item.file.fileName })),
    assessment,
    payout: profile.payout,
  };
}

export async function saveCentreProfile(ownerId: string, input: Record<string, unknown>) {
  const current = await prisma.martialCentre.findUnique({ where: { ownerId } });
  const profile = asProfileData({ ...asProfileData(current?.profileData), ...((input.profile as object) || {}) });
  const phone = typeof input.phone === "string" && input.phone.trim() ? normalizeIndianMobile(input.phone) : current?.phone || null;
  if (phone && !indianMobile(phone)) throw new AppError("Please enter a valid 10-digit mobile number.", 400, "VALIDATION_ERROR");
  const whatsapp = typeof input.whatsapp === "string" && input.whatsapp.trim() ? normalizeIndianMobile(input.whatsapp) : current?.whatsapp || null;
  if (whatsapp && !indianMobile(whatsapp)) throw new AppError("Please enter a valid WhatsApp number.", 400, "VALIDATION_ERROR");
  const yearStarted = input.yearStarted === "" || input.yearStarted === null || input.yearStarted === undefined
    ? current?.yearStarted || null
    : Number(input.yearStarted);
  if (yearStarted && (yearStarted < 1950 || yearStarted > new Date().getFullYear())) {
    throw new AppError(`Year started must be between 1950 and ${new Date().getFullYear()}.`, 400, "VALIDATION_ERROR");
  }
  const data = {
    name: String(input.name ?? current?.name ?? "").trim() || "Draft centre",
    philosophy: String(input.philosophy ?? current?.philosophy ?? "").trim(),
    methodology: String(input.methodology ?? current?.methodology ?? "").trim(),
    address: String(input.address ?? current?.address ?? "").trim(),
    city: String(input.city ?? current?.city ?? "").trim(),
    facilities: profile.amenities.filter((item) => item !== "Other").concat(profile.customAmenity ? [profile.customAmenity] : []).join(", "),
    bio: String(input.bio ?? input.philosophy ?? current?.bio ?? "").trim(),
    phone,
    whatsapp,
    centreType: typeof input.centreType === "string" ? input.centreType : current?.centreType,
    designation: typeof input.designation === "string" ? input.designation : current?.designation,
    yearStarted,
    affiliation: typeof input.affiliation === "string" ? input.affiliation : current?.affiliation,
    country: typeof input.country === "string" ? input.country : current?.country || "India",
    state: typeof input.state === "string" ? input.state : current?.state,
    district: typeof input.district === "string" ? input.district : current?.district,
    pincode: typeof input.pincode === "string" ? input.pincode : current?.pincode,
    latitude: input.latitude !== undefined ? (typeof input.latitude === "number" ? input.latitude : null) : current?.latitude,
    longitude: input.longitude !== undefined ? (typeof input.longitude === "number" ? input.longitude : null) : current?.longitude,
    logoFileId: input.logoFileId !== undefined ? (typeof input.logoFileId === "string" && input.logoFileId ? input.logoFileId : null) : current?.logoFileId,
    coverFileId: input.coverFileId !== undefined ? (typeof input.coverFileId === "string" && input.coverFileId ? input.coverFileId : null) : current?.coverFileId,
    womenOnly: Boolean(input.womenOnly ?? current?.womenOnly),
    femaleInstructor: Boolean(input.femaleInstructor ?? current?.femaleInstructor),
    profileData: profile as unknown as Prisma.InputJsonValue,
  };
  const centre = await prisma.martialCentre.upsert({
    where: { ownerId },
    create: { ownerId, ...data },
    update: data,
  });
  if (typeof input.ownerName === "string" && input.ownerName.trim()) {
    await prisma.user.update({ where: { id: ownerId }, data: { name: input.ownerName.trim() } });
  }
  if (Array.isArray(input.blockedDates)) {
    const today = zonedToday(centre.timezone);
    const dates = [...new Set(input.blockedDates.map(String))].filter((date) => /^\d{4}-\d{2}-\d{2}$/.test(date) && date >= today);
    await prisma.martialBlockedDate.deleteMany({ where: { centreId: centre.id, date: { gte: today, notIn: dates.length ? dates : ["0000-00-00"] } } });
    for (const date of dates) {
      await prisma.martialBlockedDate.upsert({
        where: { centreId_date: { centreId: centre.id, date } },
        create: { centreId: centre.id, date },
        update: {},
      });
    }
  }
  await prisma.verificationRequest.upsert({
    where: { userId_module: { userId: ownerId, module: "MARTIAL_ARTS" } },
    create: { userId: ownerId, module: "MARTIAL_ARTS", status: "DRAFT" },
    update: {},
  });
  await audit({ actorId: ownerId, action: "CENTRE_PROFILE_SAVED", resourceType: "MartialCentre", resourceId: centre.id });
  return getCentreWorkspace(ownerId);
}

export async function submitCentre(ownerId: string) {
  const workspace = await getCentreWorkspace(ownerId);
  const centre = workspace.centre;
  if (!centre) throw new AppError("Complete the centre profile first.", 400, "INCOMPLETE");
  const errors = centreFieldErrors({
    name: centre.name,
    centreType: centre.centreType || "",
    ownerName: workspace.user.name,
    phone: centre.phone || "",
    address: centre.address,
    city: centre.city,
    pincode: centre.pincode || "",
    philosophy: centre.philosophy,
    methodology: centre.methodology,
    yearStarted: centre.yearStarted,
    profile: centre.profile,
    hasDocument: workspace.documents.length > 0 || Boolean(centre.profile.documents.registrationProofFileId),
  });
  if (Object.keys(errors).length) {
    throw new AppError("Please correct the highlighted fields.", 400, "VALIDATION_ERROR", errors);
  }
  const submitted = await submitForReview(ownerId, "MARTIAL_ARTS");
  await notifyAdmins({
    type: "PROFILE_SUBMITTED",
    title: "Martial arts centre submitted",
    body: `${centre.name} is waiting for verification.`,
    href: "/admin/martial-pending",
    email: false,
  });
  await audit({ actorId: ownerId, action: "CENTRE_PROFILE_SUBMITTED", resourceType: "MartialCentre", resourceId: centre.id });
  return submitted;
}

async function ownedBatch(ownerId: string, batchId: string) {
  const batch = await prisma.batch.findFirst({
    where: { id: batchId, program: { centre: { ownerId } } },
    include: { program: { include: { centre: { include: { blockedDates: true } } } }, instructor: true, enrollments: true },
  });
  if (!batch) throw new AppError("Batch not found.", 404, "NOT_FOUND");
  return batch;
}

function batchMoney(batch: { monthlyFeeMinor: number | null; admissionFeeMinor: number; program: { feeMinor: number } }) {
  const monthly = batch.monthlyFeeMinor ?? batch.program.feeMinor;
  return { monthly, admission: batch.admissionFeeMinor, total: monthly + batch.admissionFeeMinor };
}

async function ensureBatchSessionCode(
  batch: { id: string; program: { centreId: string } },
  preferredCode?: string,
) {
  const cleanPreferred = preferredCode?.trim();
  const existing = await prisma.martialQrSession.findFirst({
    where: {
      batchId: batch.id,
      occurrenceDate: "BATCH",
      revokedAt: null,
      expiresAt: { gt: new Date() },
    },
    orderBy: { createdAt: "desc" },
  });

  if (cleanPreferred && cleanPreferred.length >= 6) {
    if (existing?.token === cleanPreferred) return existing.token;
    const collision = await prisma.martialQrSession.findUnique({
      where: { tokenHash: hashToken(cleanPreferred) },
      select: { batchId: true },
    });
    if (!collision) {
      await prisma.martialQrSession.updateMany({
        where: { batchId: batch.id, occurrenceDate: "BATCH", revokedAt: null },
        data: { revokedAt: new Date() },
      });
      await prisma.martialQrSession.create({
        data: {
          centreId: batch.program.centreId,
          batchId: batch.id,
          occurrenceDate: "BATCH",
          tokenHash: hashToken(cleanPreferred),
          token: cleanPreferred,
          expiresAt: new Date(Date.now() + 365 * 86_400_000),
        },
      });
      return cleanPreferred;
    }
  }

  if (existing) return existing.token;
  const autoToken = `MA-${randomBytes(4).toString("hex").toUpperCase()}`;
  await prisma.martialQrSession.create({
    data: {
      centreId: batch.program.centreId,
      batchId: batch.id,
      occurrenceDate: "BATCH",
      tokenHash: hashToken(autoToken),
      token: autoToken,
      expiresAt: new Date(Date.now() + 365 * 86_400_000),
    },
  });
  return autoToken;
}

export async function listCentreBatches(ownerId: string) {
  const centre = await ownerCentre(ownerId);
  const batches = await prisma.batch.findMany({
    where: { program: { centreId: centre.id } },
    include: { program: true, instructor: true, enrollments: true },
    orderBy: { name: "asc" },
  });
  const activeBatchPasses = await prisma.martialQrSession.findMany({
    where: {
      centreId: centre.id,
      occurrenceDate: "BATCH",
      revokedAt: null,
      expiresAt: { gt: new Date() },
    },
    orderBy: { createdAt: "desc" },
  });
  const codeByBatch = new Map<string, string>();
  for (const pass of activeBatchPasses) {
    if (!codeByBatch.has(pass.batchId)) codeByBatch.set(pass.batchId, pass.token);
  }
  const results = [];
  for (const batch of batches) {
    const code = codeByBatch.get(batch.id) || (await ensureBatchSessionCode({ id: batch.id, program: { centreId: centre.id } }));
    results.push({ ...serializeBatch(batch), sessionCode: code });
  }
  return results;
}

function serializeBatch(batch: {
  id: string;
  name: string;
  days: string;
  startMinute: number;
  endMinute: number;
  capacity: number;
  enrolledCount: number;
  active: boolean;
  skillLevel: string;
  ageGroup: string;
  trainingMode: string;
  monthlyFeeMinor: number | null;
  admissionFeeMinor: number;
  location: string | null;
  meetingLink: string | null;
  freeTrial: boolean;
  status: string;
  startDate: Date | null;
  closedAt: Date | null;
  instructor: { id: string; name: string } | null;
  program: { id: string; discipline: string; feeMinor: number; description: string };
  enrollments: { status: string; applicationStatus: string }[];
}) {
  const held = batch.enrollments.filter((item) =>
    ACTIVE_ENROLLMENT.includes(item.status as (typeof ACTIVE_ENROLLMENT)[number]) ||
    (item.applicationStatus === "APPROVED" && item.status === "PENDING_PAYMENT"),
  ).length;
  const fees = batchMoney(batch);
  return {
    id: batch.id,
    programId: batch.program.id,
    name: batch.name,
    discipline: batch.program.discipline,
    description: batch.program.description,
    instructorId: batch.instructor?.id || null,
    instructorName: batch.instructor?.name || "Head coach",
    days: batch.days.split(",").filter(Boolean),
    startTime: formatClock(batch.startMinute),
    endTime: formatClock(batch.endMinute),
    capacity: batch.capacity,
    held,
    seatsRemaining: Math.max(0, batch.capacity - held),
    skillLevel: batch.skillLevel,
    ageGroup: batch.ageGroup,
    ageGroupLabel: labelAgeGroup(batch.ageGroup),
    trainingMode: batch.trainingMode,
    monthlyFeeMinor: fees.monthly,
    admissionFeeMinor: fees.admission,
    totalMinor: fees.total,
    location: batch.location,
    meetingLink: batch.meetingLink,
    freeTrial: batch.freeTrial,
    status: batch.status,
    active: batch.active,
    startDate: batch.startDate?.toISOString().slice(0, 10) || null,
    closedAt: batch.closedAt,
  };
}

export async function saveBatch(ownerId: string, input: {
  id?: string;
  discipline: string;
  customDiscipline?: string;
  name: string;
  instructorId?: string | null;
  days: string[];
  startTime: string;
  endTime: string;
  monthlyFee: string;
  admissionFee?: string;
  capacity: number;
  location?: string;
  skillLevel: string;
  ageGroup: string;
  trainingMode: string;
  freeTrial: boolean;
  status: string;
  startDate?: string | null;
  meetingLink?: string;
  sessionCode?: string;
}) {
  await assertCentreOperational(ownerId);
  const centre = await ownerCentre(ownerId);
  const profile = asProfileData(centre.profileData);
  const discipline = input.discipline === "Other" ? (input.customDiscipline || "").trim() : input.discipline;
  if (!profile.disciplines.includes(input.discipline) && !profile.disciplines.includes(discipline)) {
    throw new AppError("Choose a discipline configured on the centre profile.", 400, "VALIDATION_ERROR");
  }
  if (input.discipline === "Other" && discipline.length < 2) {
    throw new AppError("Please specify your custom martial arts discipline.", 400, "VALIDATION_ERROR");
  }
  if (isMinorAgeGroup(input.ageGroup)) {
    throw new AppError("Under-18 batches stay unavailable until guardian consent enrollment is approved.", 400, "MINOR_ENROLLMENT_UNAVAILABLE");
  }
  const today = zonedToday(centre.timezone);
  const existing = input.id ? await ownedBatch(ownerId, input.id) : null;
  const existingStartDate = existing?.startDate?.toISOString().slice(0, 10) || null;
  const startDateToValidate = existing && existingStartDate && input.startDate === existingStartDate && input.startDate < today
    ? null
    : input.startDate;
  const errors = validateSchedule({
    days: input.days,
    centreDays: profile.openDays,
    start: input.startTime,
    end: input.endTime,
    centreOpen: profile.openTime,
    centreClose: profile.closeTime,
    capacity: input.capacity,
    monthlyFeeMinor: 0,
    admissionFeeMinor: 0,
    startDate: startDateToValidate,
    today,
    nowMinutes: zonedMinutes(centre.timezone),
    blocked: centre.blockedDates.map((item) => item.date),
  });
  let monthly = 0;
  let admission = 0;
  try {
    monthly = rupeesToPaise(input.monthlyFee || "0");
    admission = rupeesToPaise(input.admissionFee || "0");
  } catch (error) {
    throw new AppError(error instanceof Error ? error.message : "Enter a valid fee.", 400, "VALIDATION_ERROR");
  }
  if (monthly < 0) errors.monthlyFee = "Please enter a valid monthly fee.";
  if (admission < 0) errors.admissionFee = "Please enter a valid admission fee.";
  if (input.trainingMode === "ONLINE" && !(input.meetingLink || "").trim()) errors.meetingLink = "Please enter the online class link.";
  if (input.trainingMode === "OFFLINE" && !(input.location || "").trim()) errors.location = "Please enter the hall or dojo room.";
  if (Object.keys(errors).length) throw new AppError("Please correct the highlighted fields.", 400, "VALIDATION_ERROR", errors);
  if (input.instructorId) {
    const instructor = centre.instructors.find((item) => item.id === input.instructorId && item.active);
    if (!instructor) throw new AppError("Choose an instructor from this centre.", 400, "VALIDATION_ERROR");
  }
  const startMinute = Number(input.startTime.slice(0, 2)) * 60 + Number(input.startTime.slice(3));
  const endMinute = Number(input.endTime.slice(0, 2)) * 60 + Number(input.endTime.slice(3));
  if (input.instructorId) {
    const clashes = await prisma.batch.findMany({
      where: {
        id: input.id ? { not: input.id } : undefined,
        instructorId: input.instructorId,
        active: true,
        status: { not: "CLOSED" },
        program: { centreId: centre.id },
      },
    });
    for (const clash of clashes) {
      const overlapDay = input.days.some((day) => clash.days.split(",").includes(day));
      const overlapTime = startMinute < clash.endMinute && endMinute > clash.startMinute;
      if (overlapDay && overlapTime) {
        throw new AppError(`This instructor already teaches "${clash.name}" during that schedule.`, 409, "SCHEDULE_CONFLICT");
      }
    }
  }
  if (existing) {
    const committed = existing.enrollments.filter((item) => ACTIVE_ENROLLMENT.includes(item.status as (typeof ACTIVE_ENROLLMENT)[number]) || (item.applicationStatus === "APPROVED" && item.status === "PENDING_PAYMENT")).length;
    if (input.capacity < committed) throw new AppError("Capacity cannot be lower than committed seats.", 400, "CAPACITY");
  }
  const program = existing
    ? await prisma.martialProgram.update({
        where: { id: existing.programId },
        data: { discipline, title: input.name.trim(), description: input.name.trim(), feeMinor: monthly, mode: input.trainingMode },
      })
    : await prisma.martialProgram.create({
        data: { centreId: centre.id, discipline, title: input.name.trim(), description: input.name.trim(), feeMinor: monthly, mode: input.trainingMode, durationWeeks: 4 },
      });
  const saved = await prisma.batch.upsert({
    where: { id: existing?.id || "missing" },
    create: {
      programId: program.id,
      name: input.name.trim(),
      days: input.days.join(","),
      startMinute,
      endMinute,
      capacity: input.capacity,
      instructorId: input.instructorId || null,
      skillLevel: input.skillLevel,
      ageGroup: input.ageGroup,
      trainingMode: input.trainingMode,
      monthlyFeeMinor: monthly,
      admissionFeeMinor: admission,
      location: input.location || null,
      meetingLink: input.trainingMode === "ONLINE" ? input.meetingLink || null : null,
      freeTrial: input.freeTrial,
      status: input.status === "FULL" ? "ACTIVE" : input.status,
      active: input.status !== "CLOSED",
      startDate: input.startDate ? new Date(`${input.startDate}T00:00:00.000Z`) : null,
    },
    update: {
      name: input.name.trim(),
      days: input.days.join(","),
      startMinute,
      endMinute,
      capacity: input.capacity,
      instructorId: input.instructorId || null,
      skillLevel: input.skillLevel,
      ageGroup: input.ageGroup,
      trainingMode: input.trainingMode,
      monthlyFeeMinor: monthly,
      admissionFeeMinor: admission,
      location: input.location || null,
      meetingLink: input.trainingMode === "ONLINE" ? input.meetingLink || null : null,
      freeTrial: input.freeTrial,
      status: input.status,
      active: input.status !== "CLOSED",
      startDate: input.startDate ? new Date(`${input.startDate}T00:00:00.000Z`) : null,
      closedAt: input.status === "CLOSED" ? new Date() : null,
    },
    include: { program: true, instructor: true, enrollments: true },
  });
  if (existing) {
    const scheduleChanged =
      existing.days !== input.days.join(",") ||
      existing.startMinute !== startMinute ||
      existing.endMinute !== endMinute ||
      existing.trainingMode !== input.trainingMode ||
      (existing.location || null) !== (input.location || null) ||
      (existing.meetingLink || null) !== (input.trainingMode === "ONLINE" ? input.meetingLink || null : null) ||
      (existing.instructorId || null) !== (input.instructorId || null);
    if (scheduleChanged) {
      const impacted = existing.enrollments.filter((item) => ACTIVE_ENROLLMENT.includes(item.status as (typeof ACTIVE_ENROLLMENT)[number]));
      for (const enrollment of impacted) {
        await notify({
          userId: enrollment.memberId,
          type: "EVENT_UPDATE",
          title: "Batch schedule updated",
          body: `${saved.name} schedule was updated to ${input.days.join(", ")} (${input.startTime}-${input.endTime}). Paid fees remain unchanged.`,
          href: "/centres/my-enrollments",
          email: false,
        });
      }
    }
  }
  const sessionCode = await ensureBatchSessionCode(
    { id: saved.id, program: { centreId: centre.id } },
    input.sessionCode,
  );
  await audit({ actorId: ownerId, action: existing ? "BATCH_UPDATED" : "BATCH_CREATED", resourceType: "Batch", resourceId: saved.id });
  return { ...serializeBatch(saved), sessionCode };
}

export async function deleteBatch(ownerId: string, batchId: string) {
  await assertCentreOperational(ownerId);
  const batch = await ownedBatch(ownerId, batchId);
  const committed = await prisma.enrollment.count({
    where: {
      batchId: batch.id,
      OR: [
        { status: { in: [...ACTIVE_ENROLLMENT] } },
        { applicationStatus: "APPROVED", status: "PENDING_PAYMENT" },
        { paidAt: { not: null } },
      ],
    },
  });
  if (committed > 0) {
    throw new AppError(
      "Cannot delete a batch with active, paid, or payment-pending students. Close the batch instead.",
      409,
      "HAS_ENROLLMENTS",
    );
  }
  await prisma.$transaction(async (tx) => {
    const marks = await tx.martialAttendanceMark.findMany({ where: { batchId: batch.id }, select: { id: true } });
    if (marks.length > 0) {
      await tx.martialAttendanceAudit.deleteMany({ where: { markId: { in: marks.map((m) => m.id) } } });
      await tx.martialAttendanceMark.deleteMany({ where: { batchId: batch.id } });
    }
    await tx.martialQrSession.deleteMany({ where: { batchId: batch.id } });
    await tx.martialExam.deleteMany({ where: { enrollment: { batchId: batch.id } } });
    await tx.martialCertificate.deleteMany({ where: { enrollment: { batchId: batch.id } } });
    await tx.beltProgress.deleteMany({ where: { enrollment: { batchId: batch.id } } });
    await tx.paymentOrder.deleteMany({ where: { enrollment: { batchId: batch.id } } });
    await tx.enrollment.deleteMany({ where: { batchId: batch.id } });
    await tx.batch.delete({ where: { id: batch.id } });
  });
  await audit({ actorId: ownerId, action: "BATCH_DELETED", resourceType: "Batch", resourceId: batch.id, metadata: { name: batch.name } });
  return { deleted: true, id: batch.id };
}

export async function setBatchStatus(ownerId: string, batchId: string, status: string) {
  await assertCentreOperational(ownerId);
  const batch = await ownedBatch(ownerId, batchId);
  if (!["ACTIVE", "UPCOMING", "FULL", "CLOSED"].includes(status)) throw new AppError("Choose a valid batch status.", 400, "VALIDATION_ERROR");
  const held = batch.enrollments.filter((item) => ACTIVE_ENROLLMENT.includes(item.status as (typeof ACTIVE_ENROLLMENT)[number]) || (item.applicationStatus === "APPROVED" && item.status === "PENDING_PAYMENT")).length;
  if (status === "ACTIVE" && held >= batch.capacity) throw new AppError("This batch is full. Increase capacity before reopening.", 409, "SOLD_OUT");
  const updated = await prisma.batch.update({
    where: { id: batch.id },
    data: { status, active: status !== "CLOSED", closedAt: status === "CLOSED" ? new Date() : null },
    include: { program: true, instructor: true, enrollments: true },
  });
  if (status === "CLOSED") {
    const members = batch.enrollments.filter((item) => ACTIVE_ENROLLMENT.includes(item.status as (typeof ACTIVE_ENROLLMENT)[number]));
    for (const enrollment of members) {
      await notify({ userId: enrollment.memberId, type: "EVENT_UPDATE", title: "Batch closed", body: `${batch.name} was closed. Existing paid training is retained and is not cancelled automatically.`, href: "/centres/my-enrollments" });
    }
  }
  await audit({ actorId: ownerId, action: "BATCH_STATUS", resourceType: "Batch", resourceId: batch.id, metadata: { status } });
  return serializeBatch(updated);
}

export async function listInstructors(ownerId: string) {
  const centre = await ownerCentre(ownerId);
  return prisma.instructor.findMany({
    where: { centreId: centre.id, archivedAt: null },
    include: { batches: { where: { active: true }, select: { id: true, name: true } } },
    orderBy: { name: "asc" },
  });
}

export async function saveInstructor(ownerId: string, input: {
  id?: string;
  name: string;
  designation?: string;
  experience?: string;
  specialization?: string;
  phone: string;
  email: string;
}) {
  await assertCentreOperational(ownerId);
  const centre = await ownerCentre(ownerId);
  if (input.name.trim().length < 2) throw new AppError("Please enter the instructor name.", 400, "VALIDATION_ERROR");
  if (!indianMobile(input.phone)) throw new AppError("Please enter a valid 10-digit mobile number.", 400, "VALIDATION_ERROR");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email)) throw new AppError("Please enter a valid email address.", 400, "VALIDATION_ERROR");
  const phone = normalizeIndianMobile(input.phone);
  const email = input.email.toLowerCase().trim();
  const duplicate = await prisma.instructor.findFirst({
    where: { centreId: centre.id, archivedAt: null, id: input.id ? { not: input.id } : undefined, OR: [{ email }, { phone }] },
  });
  if (duplicate) throw new AppError("An instructor with this email or phone already exists at the centre.", 409, "DUPLICATE");
  const data = {
    name: input.name.trim(),
    designation: input.designation?.trim() || "Instructor",
    experience: input.experience?.trim() || null,
    specialization: input.specialization?.trim() || "General Martial Arts",
    phone,
    email,
    credentials: input.specialization?.trim() || "General Martial Arts",
    bio: input.experience?.trim() || "Instructor",
  };
  const existingInstructor = input.id
    ? await prisma.instructor.findFirst({ where: { id: input.id, centreId: centre.id } })
    : null;
  if (input.id && !existingInstructor) throw new AppError("Instructor not found.", 404, "NOT_FOUND");
  const saved = existingInstructor
    ? await prisma.instructor.update({ where: { id: existingInstructor.id }, data })
    : await prisma.instructor.create({ data: { ...data, centreId: centre.id } });
  await audit({ actorId: ownerId, action: input.id ? "INSTRUCTOR_UPDATED" : "INSTRUCTOR_CREATED", resourceType: "Instructor", resourceId: saved.id });
  return saved;
}

export async function archiveInstructor(ownerId: string, instructorId: string) {
  await assertCentreOperational(ownerId);
  const centre = await ownerCentre(ownerId);
  const assigned = await prisma.batch.count({ where: { instructorId, active: true, status: { not: "CLOSED" }, program: { centreId: centre.id } } });
  if (assigned) throw new AppError("Reassign future batches before removing this instructor.", 409, "ASSIGNED");
  const instructor = await prisma.instructor.findFirst({ where: { id: instructorId, centreId: centre.id } });
  if (!instructor) throw new AppError("Instructor not found.", 404, "NOT_FOUND");
  return prisma.instructor.update({ where: { id: instructor.id }, data: { active: false, archivedAt: new Date() } });
}

async function ratingFor(ownerIds: string[]) {
  if (!ownerIds.length) return new Map<string, { rating: number | null; count: number }>();
  const grouped = await prisma.review.groupBy({
    by: ["subjectUserId"],
    where: { module: "MARTIAL_ARTS", subjectUserId: { in: ownerIds } },
    _avg: { rating: true },
    _count: { rating: true },
  });
  return new Map(grouped.map((row) => [row.subjectUserId, { rating: row._avg.rating ? Math.round(row._avg.rating * 10) / 10 : null, count: row._count.rating }]));
}

export async function listPublicCentres(search: URLSearchParams) {
  const page = Math.max(1, Number(search.get("page") || 1));
  const pageSize = 12;
  const q = search.get("q")?.trim();
  const discipline = search.get("discipline");
  const mode = search.get("mode");
  const age = search.get("age");
  const centres = await prisma.martialCentre.findMany({
    where: {
      owner: { status: "ACTIVE", verificationRequests: { some: { module: "MARTIAL_ARTS", status: "APPROVED" } } },
      ...(search.get("city") ? { city: { contains: search.get("city")!, mode: "insensitive" } } : {}),
      ...(search.get("womenOnly") === "1" ? { womenOnly: true } : {}),
      ...(search.get("femaleInstructor") === "1" ? { femaleInstructor: true } : {}),
      ...(q ? { OR: [{ name: { contains: q, mode: "insensitive" } }, { city: { contains: q, mode: "insensitive" } }] } : {}),
      ...(discipline ? { programs: { some: { discipline: { contains: discipline, mode: "insensitive" }, active: true } } } : {}),
    },
    include: {
      programs: { where: { active: true }, include: { batches: { where: { active: true, status: { not: "CLOSED" } } } } },
      owner: { select: { id: true, isDemo: true } },
    },
  });
  const ratings = await ratingFor(centres.map((item) => item.ownerId));
  let items = centres.map((centre) => {
    const profile = asProfileData(centre.profileData);
    const batches = centre.programs.flatMap((program) => program.batches.map((batch) => ({ ...batch, discipline: program.discipline, feeMinor: batch.monthlyFeeMinor ?? program.feeMinor })));
    const filtered = batches.filter((batch) => {
      if (mode && batch.trainingMode !== mode) return false;
      if (age && batch.ageGroup !== age) return false;
      if (search.get("skill") && batch.skillLevel !== search.get("skill")) return false;
      return true;
    });
    const fees = filtered.map((batch) => batch.feeMinor);
    return {
      id: centre.id,
      name: centre.name,
      city: centre.city,
      state: centre.state,
      logoFileId: centre.logoFileId,
      coverFileId: centre.coverFileId,
      disciplines: profile.disciplines,
      facilities: profile.amenities.filter((item) => item !== "Other"),
      womenOnly: centre.womenOnly,
      femaleInstructor: centre.femaleInstructor,
      modes: [...new Set(filtered.map((batch) => batch.trainingMode))],
      startingFeeMinor: fees.length ? Math.min(...fees) : null,
      rating: ratings.get(centre.ownerId)?.rating ?? null,
      reviewCount: ratings.get(centre.ownerId)?.count ?? 0,
      isDemo: centre.owner.isDemo,
      batchCount: filtered.length,
    };
  }).filter((item) => item.batchCount > 0 || !discipline);
  const minFee = Number(search.get("minFee") || 0);
  const maxFee = Number(search.get("maxFee") || 0);
  if (minFee) items = items.filter((item) => (item.startingFeeMinor || 0) >= minFee * 100);
  if (maxFee) items = items.filter((item) => item.startingFeeMinor !== null && item.startingFeeMinor <= maxFee * 100);
  const sort = search.get("sort");
  if (sort === "fee") items.sort((a, b) => (a.startingFeeMinor || 0) - (b.startingFeeMinor || 0));
  else if (sort === "rating") items.sort((a, b) => (b.rating || 0) - (a.rating || 0));
  else items.sort((a, b) => a.name.localeCompare(b.name));
  const total = items.length;
  return { items: items.slice((page - 1) * pageSize, page * pageSize), page, pageSize, total, pageCount: Math.max(1, Math.ceil(total / pageSize)) };
}

export async function listMemberAvailableMartialCentres() {
  const centres = await prisma.martialCentre.findMany({
    where: {
      owner: {
        status: "ACTIVE",
        isDemo: false,
        verificationRequests: { some: { module: "MARTIAL_ARTS", status: "APPROVED" } },
      },
    },
    include: {
      programs: {
        where: { active: true },
        include: {
          batches: {
            include: { instructor: true, enrollments: true },
          },
        },
      },
      blockedDates: true,
      owner: { select: { id: true, name: true, isDemo: true } },
    },
  });
  const ratings = await ratingFor(centres.map((item) => item.ownerId));

  const serializeForMember = (
    centre: (typeof centres)[number],
    batch: (typeof centres)[number]["programs"][number]["batches"][number],
    program: (typeof centres)[number]["programs"][number],
  ) => {
    const blockedDates = centre.blockedDates.map((item) => item.date);
    const ratingInfo = ratings.get(centre.ownerId);
    const serialized = serializeBatch({ ...batch, program });
    const upcomingSlots = computeBatchUpcomingSlots({
      days: serialized.days,
      startTime: serialized.startTime,
      endTime: serialized.endTime,
      startDate: serialized.startDate,
      blockedDates,
      timeZone: centre.timezone,
      maxDays: 14,
      maxSlots: 8,
    });
    return {
      ...serialized,
      meetingLink: undefined,
      qrUnlocked: false,
      centreId: centre.id,
      centreName: centre.name,
      centreCity: centre.city,
      womenOnly: centre.womenOnly,
      femaleInstructor: centre.femaleInstructor,
      isDemo: centre.owner.isDemo,
      timezone: centre.timezone,
      rating: ratingInfo?.rating ?? null,
      reviewCount: ratingInfo?.count ?? 0,
      blockedDates,
      isMinorRestricted: isMinorAgeGroup(batch.ageGroup),
      upcomingSlots,
    };
  };

  const all = centres.flatMap((centre) =>
    centre.programs.flatMap((program) => program.batches.map((batch) => serializeForMember(centre, batch, program))),
  );

  const batches = all.filter((b) => b.active && ["ACTIVE", "UPCOMING", "FULL"].includes(b.status));
  const closedBatches = all.filter((b) => !b.active || b.status === "CLOSED");

  batches.sort((a, b) => {
    if (a.status !== b.status) return a.status === "ACTIVE" ? -1 : 1;
    return a.name.localeCompare(b.name);
  });
  closedBatches.sort((a, b) => a.name.localeCompare(b.name));

  return { batches, closedBatches };
}

export async function getPublicCentre(id: string) {
  const centre = await prisma.martialCentre.findFirst({
    where: { id, owner: { status: "ACTIVE", verificationRequests: { some: { module: "MARTIAL_ARTS", status: "APPROVED" } } } },
    include: {
      programs: { where: { active: true }, include: { batches: { where: { active: true }, include: { instructor: true, enrollments: true } } } },
      instructors: { where: { active: true, archivedAt: null } },
      owner: { select: { id: true, name: true, isDemo: true } },
      blockedDates: true,
    },
  });
  if (!centre) throw new AppError("Centre not found.", 404, "NOT_FOUND");
  const ratings = await ratingFor([centre.ownerId]);
  const reviews = await prisma.review.findMany({
    where: { module: "MARTIAL_ARTS", subjectUserId: centre.ownerId },
    include: { author: { select: { name: true } } },
    orderBy: { createdAt: "desc" },
    take: 12,
  });
  const profile = asProfileData(centre.profileData);
  return {
    id: centre.id,
    name: centre.name,
    ownerName: centre.owner.name,
    centreType: centre.centreType || "",
    designation: centre.designation || "",
    yearStarted: centre.yearStarted,
    affiliation: centre.affiliation || "",
    phone: centre.phone || "",
    whatsapp: centre.whatsapp || "",
    facilities: centre.facilities || "",
    country: centre.country || "India",
    district: centre.district || "",
    city: centre.city,
    state: centre.state,
    address: centre.address,
    pincode: centre.pincode,
    latitude: centre.latitude,
    longitude: centre.longitude,
    mapAddress: profile.mapAddress || "",
    googleMapsUrl:
      centre.latitude !== null && centre.longitude !== null
        ? `https://www.google.com/maps?q=${centre.latitude},${centre.longitude}`
        : null,
    philosophy: centre.philosophy,
    methodology: centre.methodology,
    bio: centre.bio,
    logoFileId: centre.logoFileId,
    coverFileId: centre.coverFileId,
    galleryFileIds: profile.galleryFileIds,
    disciplines: profile.disciplines.filter((d) => d !== "Other").concat(profile.customDiscipline ? [profile.customDiscipline] : []),
    audience: profile.audience,
    ageGroups: profile.ageGroups,
    amenities: profile.amenities.filter((item) => item !== "Other").concat(profile.customAmenity ? [profile.customAmenity] : []),
    offerings: profile.offerings,
    openDays: profile.openDays,
    openTime: profile.openTime,
    closeTime: profile.closeTime,
    womenOnly: centre.womenOnly,
    femaleInstructor: centre.femaleInstructor,
    isDemo: centre.owner.isDemo,
    rating: ratings.get(centre.ownerId)?.rating ?? null,
    reviewCount: ratings.get(centre.ownerId)?.count ?? 0,
    instructors: centre.instructors.map((item) => ({ id: item.id, name: item.name, designation: item.designation, specialization: item.specialization, experience: item.experience })),
    batches: centre.programs.flatMap((program) => program.batches.map((batch) => {
      const card = serializeBatch({ ...batch, program });
      const upcomingSlots = computeBatchUpcomingSlots({
        days: card.days,
        startTime: card.startTime,
        endTime: card.endTime,
        startDate: card.startDate,
        blockedDates: centre.blockedDates.map((item) => item.date),
        timeZone: centre.timezone,
        maxDays: 14,
        maxSlots: 8,
      });
      return { ...card, meetingLink: undefined, upcomingSlots };
    })),
    reviews: reviews.map((review) => ({ id: review.id, rating: review.rating, comment: review.comment, author: review.author.name, createdAt: review.createdAt, reply: review.doctorReply })),
  };
}

function memberAge(dateOfBirth: Date | null, today: string) {
  if (!dateOfBirth) return null;
  const dob = dateOfBirth.toISOString().slice(0, 10);
  let age = Number(today.slice(0, 4)) - Number(dob.slice(0, 4));
  if (today.slice(5) < dob.slice(5)) age -= 1;
  return age;
}

export async function submitApplication(memberId: string, input: {
  batchId: string;
  proposedStart: string;
  experience?: string;
  skillLevel?: string;
  goal?: string;
  motivation?: string;
  medical?: string;
  allergies?: string;
  injuryNotes?: string;
  emergencyName?: string;
  emergencyPhone?: string;
  declarations: boolean;
  trial?: boolean;
}) {
  if (!input.declarations) throw new AppError("Please confirm the declarations.", 400, "VALIDATION_ERROR");
  const member = await prisma.user.findUnique({ where: { id: memberId }, include: { memberProfile: true } });
  if (!member || member.role !== "MEMBER") throw new AppError("Sign in as a member to apply.", 403, "FORBIDDEN");
  const batch = await prisma.batch.findFirst({
    where: { id: input.batchId, active: true, status: { in: ["ACTIVE", "UPCOMING"] } },
    include: { program: { include: { centre: { include: { blockedDates: true, owner: true } } } }, instructor: true, enrollments: true },
  });
  if (!batch) throw new AppError("This batch is not open for applications.", 404, "NOT_FOUND");
  await assertCentreOperational(batch.program.centre.ownerId);
  if (isMinorAgeGroup(batch.ageGroup)) throw new AppError("Under-18 enrollment is unavailable until guardian consent is approved.", 400, "MINOR_ENROLLMENT_UNAVAILABLE");
  const today = zonedToday(batch.program.centre.timezone);
  const age = memberAge(member.memberProfile?.dateOfBirth || null, today);
  if (age !== null && age < 18) throw new AppError("Under-18 enrollment is unavailable until guardian consent is approved.", 400, "MINOR_ENROLLMENT_UNAVAILABLE");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.proposedStart) || input.proposedStart < today) {
    throw new AppError("Choose a future start date from the calendar.", 400, "VALIDATION_ERROR");
  }
  const batchStartStr = batch.startDate ? batch.startDate.toISOString().slice(0, 10) : null;
  if (batchStartStr && batchStartStr > today && input.proposedStart < batchStartStr) {
    throw new AppError(`This batch starts on ${batchStartStr}. Choose a slot on or after that date.`, 400, "VALIDATION_ERROR");
  }
  if (batch.program.centre.blockedDates.some((item) => item.date === input.proposedStart)) {
    throw new AppError("The centre is not training on that date.", 400, "BLOCKED_DATE");
  }
  if (!batch.days.split(",").includes(weekdayOf(input.proposedStart))) {
    throw new AppError("Choose a start date that matches the batch operating days.", 400, "VALIDATION_ERROR");
  }
  const existing = await prisma.enrollment.findUnique({ where: { batchId_memberId: { batchId: batch.id, memberId } } });
  if (existing && !["REJECTED", "CANCELLED"].includes(existing.status) && existing.applicationStatus !== "REJECTED") {
    throw new AppError("You already have an application for this batch.", 409, "DUPLICATE");
  }
  const held = batch.enrollments.filter((item) => ACTIVE_ENROLLMENT.includes(item.status as (typeof ACTIVE_ENROLLMENT)[number]) || (item.applicationStatus === "APPROVED" && item.status === "PENDING_PAYMENT")).length;
  if (held >= batch.capacity) throw new AppError("This batch is full.", 409, "SOLD_OUT");
  const fees = batchMoney(batch);
  const slotTime = `${formatClock(batch.startMinute)}–${formatClock(batch.endMinute)}`;
  const snapshot = {
    experience: input.experience || "",
    skillLevel: input.skillLevel || batch.skillLevel,
    goal: input.goal || "",
    motivation: input.motivation || "",
    medical: input.medical || "",
    allergies: input.allergies || "",
    injuryNotes: input.injuryNotes || "",
    emergencyName: input.emergencyName || member.memberProfile?.emergencyName || "",
    emergencyPhone: input.emergencyPhone || member.memberProfile?.emergencyPhone || "",
    monthlyFeeMinor: fees.monthly,
    admissionFeeMinor: input.trial && batch.freeTrial ? 0 : fees.admission,
    trial: Boolean(input.trial && batch.freeTrial),
    slotTime,
  };
  const amount = snapshot.trial ? 0 : fees.total;
  const saved = existing
    ? await prisma.enrollment.update({
        where: { id: existing.id },
        data: {
          status: "PENDING",
          applicationStatus: "PENDING_REVIEW",
          amountMinor: amount,
          proposedStart: new Date(`${input.proposedStart}T00:00:00.000Z`),
          rejectionReason: null,
          snapshot,
          trial: snapshot.trial,
          reference: existing.reference || reference("MA"),
        },
      })
    : await prisma.enrollment.create({
        data: {
          batchId: batch.id,
          memberId,
          status: "PENDING",
          applicationStatus: "PENDING_REVIEW",
          amountMinor: amount,
          proposedStart: new Date(`${input.proposedStart}T00:00:00.000Z`),
          snapshot,
          trial: snapshot.trial,
          reference: reference("MA"),
        },
      });
  await notify({ userId: batch.program.centre.ownerId, type: "BOOKING_CREATED", title: "New slot & enrollment request", body: `${member.name} requested a slot (${input.proposedStart}, ${slotTime}) for ${batch.name}.`, href: "/centres/students" });
  await notify({ userId: memberId, type: "BOOKING_CREATED", title: "Slot request sent", body: `Your request ${saved.reference} for ${batch.name} (${input.proposedStart}, ${slotTime}) was sent to ${batch.program.centre.name}. Payment unlocks after trainer approval.`, href: "/centres/my-enrollments" });
  await publishUserEvent(batch.program.centre.ownerId, {
    kind: "booking",
    module: "MARTIAL_ARTS",
    id: saved.id,
    status: "PENDING_REVIEW",
    payload: { batchId: batch.id },
  }).catch(() => {});
  await audit({ actorId: memberId, action: "ENROLLMENT_APPLIED", resourceType: "Enrollment", resourceId: saved.id });
  return { id: saved.id, reference: saved.reference, status: saved.applicationStatus };
}

export async function myMartialEnrollments(memberId: string) {
  const rows = await prisma.enrollment.findMany({
    where: { memberId },
    include: {
      batch: { include: { program: { include: { centre: true } }, instructor: true } },
      beltProgress: { orderBy: { awardedAt: "desc" } },
      certificates: true,
      exams: { orderBy: { examDate: "desc" } },
      attendanceMarks: { orderBy: { occurrenceDate: "desc" } },
      paymentOrder: true,
    },
    orderBy: { createdAt: "desc" },
  });
  const mapped = [];
  for (const row of rows) {
    const isActiveEnrollment = ACTIVE_ENROLLMENT.includes(row.status as (typeof ACTIVE_ENROLLMENT)[number]);
    const serializedBatch = serializeBatch({ ...row.batch, program: row.batch.program, enrollments: [] });
    if (!isActiveEnrollment) serializedBatch.meetingLink = null;
    const sessionCode = isActiveEnrollment
      ? await ensureBatchSessionCode({ id: row.batch.id, program: { centreId: row.batch.program.centreId } })
      : null;
    const totalMarks = row.attendanceMarks.length;
    const presentCount = row.attendanceMarks.filter((m) => m.status === "PRESENT").length;
    const lateCount = row.attendanceMarks.filter((m) => m.status === "LATE").length;
    const absentCount = row.attendanceMarks.filter((m) => m.status === "ABSENT").length;
    const excusedCount = row.attendanceMarks.filter((m) => m.status === "EXCUSED").length;
    const rate = totalMarks ? Math.round(((presentCount + lateCount) / totalMarks) * 100) : null;
    const snap = (row.snapshot && typeof row.snapshot === "object" ? row.snapshot : {}) as {
      slotTime?: string;
      monthlyFeeMinor?: number;
      admissionFeeMinor?: number;
      invoice?: { invoiceFileId?: string; invoiceNumber?: string };
    };
    mapped.push({
      id: row.id,
      reference: row.reference,
      applicationStatus: row.applicationStatus,
      enrollmentStatus: row.status,
      paymentStatus: row.paymentOrder?.status || (row.trial ? "TRIAL" : row.paidAt ? "PAID" : "UNPAID"),
      paymentOrderId: row.paymentOrder?.id ?? null,
      paymentProvider: row.paymentOrder?.provider ?? null,
      providerPaymentId: row.paymentOrder?.providerPaymentId ?? null,
      monthlyFeeMinor: snap.monthlyFeeMinor ?? serializedBatch.monthlyFeeMinor,
      admissionFeeMinor: snap.admissionFeeMinor ?? serializedBatch.admissionFeeMinor,
      amountMinor: row.amountMinor,
      paidAt: row.paidAt,
      trial: row.trial,
      proposedStart: row.proposedStart,
      slotTime: snap.slotTime || `${serializedBatch.startTime}–${serializedBatch.endTime}`,
      currentRank: row.currentRank,
      rejectionReason: row.rejectionReason,
      qrUnlocked: isActiveEnrollment,
      sessionCode,
      batch: serializedBatch,
      centre: { id: row.batch.program.centre.id, name: row.batch.program.centre.name, logoFileId: row.batch.program.centre.logoFileId, city: row.batch.program.centre.city },
      attendanceCount: totalMarks,
      attendanceSummary: {
        recordedCount: totalMarks,
        presentCount,
        lateCount,
        absentCount,
        excusedCount,
        rate,
        recentMarks: row.attendanceMarks.slice(0, 20).map((m) => ({
          id: m.id,
          occurrenceDate: m.occurrenceDate,
          status: m.status,
          method: m.method,
          notes: m.notes,
        })),
      },
      exams: row.exams.map((exam) => ({
        id: exam.id,
        discipline: exam.discipline,
        currentRank: exam.currentRank,
        targetRank: exam.targetRank,
        examDate: exam.examDate,
        examinerName: exam.examinerName,
        status: exam.status,
        overallScore: exam.overallScore,
        feedback: exam.feedback,
        promoted: exam.promoted,
      })),
      certificates: row.certificates.map((item) => ({ id: item.id, reference: item.reference, rank: item.rank, discipline: item.discipline, fileId: item.fileId, issuedAt: item.issuedAt })),
      beltProgress: row.beltProgress,
      canPay: row.applicationStatus === "APPROVED" && row.status === "PENDING_PAYMENT" && !row.trial,
      canReview: row.attendanceMarks.some((mark) => mark.status === "PRESENT" || mark.status === "LATE"),
      invoiceFileId: snap.invoice?.invoiceFileId || null,
      invoiceNumber: snap.invoice?.invoiceNumber || null,
    });
  }
  return mapped;
}

function invoiceFile(snapshot: Prisma.JsonValue) {
  if (!snapshot || typeof snapshot !== "object") return null;
  const invoice = (snapshot as { invoice?: { invoiceFileId?: string } }).invoice;
  return invoice?.invoiceFileId || null;
}

export async function listCentreStudents(ownerId: string, search: URLSearchParams) {
  const centre = await ownerCentre(ownerId);
  const tab = search.get("tab") || "pending";
  const where: Prisma.EnrollmentWhereInput = { batch: { program: { centreId: centre.id } } };
  if (tab === "pending") where.applicationStatus = "PENDING_REVIEW";
  if (tab === "awaiting") { where.applicationStatus = "APPROVED"; where.status = "PENDING_PAYMENT"; }
  if (tab === "active") where.status = { in: [...ACTIVE_ENROLLMENT] };
  if (tab === "rejected") where.applicationStatus = "REJECTED";
  if (search.get("batchId")) where.batchId = search.get("batchId")!;
  if (search.get("q")) {
    where.member = { OR: [{ name: { contains: search.get("q")!, mode: "insensitive" } }, { email: { contains: search.get("q")!, mode: "insensitive" } }] };
  }
  const rows = await prisma.enrollment.findMany({
    where,
    include: { member: { select: { id: true, name: true, email: true, phone: true } }, batch: { include: { program: true } }, paymentOrder: true },
    orderBy: { createdAt: "desc" },
    take: 100,
  });
  return rows.map((row) => {
    const snap = (row.snapshot && typeof row.snapshot === "object" ? row.snapshot : {}) as {
      slotTime?: string;
      goal?: string;
    };
    return {
      id: row.id,
      reference: row.reference,
      member: row.member,
      batchName: row.batch.name,
      discipline: row.batch.program.discipline,
      proposedStart: row.proposedStart ? row.proposedStart.toISOString().slice(0, 10) : null,
      slotTime: snap.slotTime || `${formatClock(row.batch.startMinute)}–${formatClock(row.batch.endMinute)}`,
      amountMinor: row.amountMinor,
      trial: row.trial,
      goal: snap.goal || "",
      applicationStatus: row.applicationStatus,
      enrollmentStatus: row.status,
      paymentStatus: row.paymentOrder?.status || (row.paidAt ? "PAID" : "UNPAID"),
      createdAt: row.createdAt,
    };
  });
}

export async function getCentreStudent(ownerId: string, enrollmentId: string) {
  const row = await prisma.enrollment.findFirst({
    where: { id: enrollmentId, batch: { program: { centre: { ownerId } } } },
    include: {
      member: { include: { memberProfile: true } },
      batch: { include: { program: { include: { centre: true } }, instructor: true, enrollments: true } },
      paymentOrder: true,
      beltProgress: { orderBy: { awardedAt: "desc" } },
      attendanceMarks: { select: { status: true } },
    },
  });
  if (!row) throw new AppError("Application not found.", 404, "NOT_FOUND");
  const snap = (row.snapshot && typeof row.snapshot === "object" ? row.snapshot : {}) as Record<string, string>;
  const held = row.batch.enrollments.filter((item) => ACTIVE_ENROLLMENT.includes(item.status as (typeof ACTIVE_ENROLLMENT)[number]) || (item.applicationStatus === "APPROVED" && item.status === "PENDING_PAYMENT")).length;
  const mp = row.member.memberProfile;
  const recordedMarks = row.attendanceMarks.length;
  const presentMarks = row.attendanceMarks.filter((m) => m.status === "PRESENT" || m.status === "LATE").length;
  return {
    id: row.id,
    reference: row.reference,
    applicationStatus: row.applicationStatus,
    enrollmentStatus: row.status,
    paymentStatus: row.paymentOrder?.status || (row.trial ? "TRIAL" : row.paidAt ? "PAID" : "UNPAID"),
    amountMinor: row.amountMinor,
    paidAt: row.paidAt,
    createdAt: row.createdAt,
    rejectionReason: row.rejectionReason,
    proposedStart: row.proposedStart,
    slotTime: snap.slotTime || `${formatClock(row.batch.startMinute)}–${formatClock(row.batch.endMinute)}`,
    trial: row.trial,
    currentRank: row.currentRank,
    student: {
      id: row.member.id,
      name: row.member.name,
      email: row.member.email,
      phone: row.member.phone,
      emailVerified: row.member.emailVerified,
      phoneVerified: row.member.phoneVerified,
      accountStatus: row.member.status,
      memberSince: row.member.createdAt,
      dateOfBirth: mp?.dateOfBirth ?? null,
      gender: mp?.gender ?? null,
      city: mp?.city ?? null,
      address: mp?.mapAddress ?? null,
      bio: mp?.bio ?? null,
      avatarKey: mp?.avatarKey ?? null,
      profileCompleted: mp?.profileCompleted ?? false,
      emergencyName: snap.emergencyName || mp?.emergencyName || null,
      emergencyPhone: snap.emergencyPhone || mp?.emergencyPhone || null,
      emergencyRelationship: mp?.emergencyRelationship ?? null,
      emergencyLocation: mp?.emergencyLocation ?? null,
    },
    batch: serializeBatch(row.batch),
    seatsRemaining: Math.max(0, row.batch.capacity - held),
    goals: { experience: snap.experience, skillLevel: snap.skillLevel, goal: snap.goal, motivation: snap.motivation },
    health: { medical: snap.medical, allergies: snap.allergies, injuryNotes: snap.injuryNotes },
    fees: batchMoney(row.batch),
    beltProgress: row.beltProgress.map((bp) => ({
      id: bp.id,
      belt: bp.belt,
      notes: bp.notes,
      awardedAt: bp.awardedAt,
    })),
    attendance: {
      recorded: recordedMarks,
      present: presentMarks,
      rate: recordedMarks ? Math.round((presentMarks / recordedMarks) * 100) : null,
    },
  };
}

async function seatAvailable(tx: Prisma.TransactionClient, batchId: string, capacity: number, ignoreId?: string) {
  const held = await tx.enrollment.count({
    where: {
      batchId,
      ...(ignoreId ? { id: { not: ignoreId } } : {}),
      OR: [
        { status: { in: ["CONFIRMED", "IN_PROGRESS", "COMPLETED"] } },
        { applicationStatus: "APPROVED", status: "PENDING_PAYMENT" },
      ],
    },
  });
  return held < capacity;
}

export async function decideApplication(ownerId: string, enrollmentId: string, decision: "approve" | "reject", reason?: string) {
  await assertCentreOperational(ownerId);
  const result = await prisma.$transaction(async (tx) => {
    const row = await tx.enrollment.findFirst({
      where: { id: enrollmentId, batch: { program: { centre: { ownerId } } } },
      include: { batch: true, member: true },
    });
    if (!row) throw new AppError("Application not found.", 404, "NOT_FOUND");
    if (decision === "reject") {
      if (!reason || reason.trim().length < 3) throw new AppError("Please enter a rejection reason.", 400, "VALIDATION_ERROR");
      return tx.enrollment.update({ where: { id: row.id }, data: { applicationStatus: "REJECTED", status: "REJECTED", rejectionReason: reason.trim() } });
    }
    if (!["PENDING_REVIEW", "REJECTED"].includes(row.applicationStatus) && row.status !== "REJECTED") {
      throw new AppError("This application cannot be approved from its current state.", 409, "INVALID_STATE");
    }
    if (row.batch.status === "CLOSED" || !row.batch.active) throw new AppError("This batch is closed.", 409, "INVALID_STATE");
    const open = await seatAvailable(tx, row.batchId, row.batch.capacity, row.id);
    if (!open) throw new AppError("This batch has no remaining seats.", 409, "SOLD_OUT");
    const free = row.trial || row.amountMinor === 0;
    return tx.enrollment.update({
      where: { id: row.id },
      data: {
        applicationStatus: "APPROVED",
        status: free ? "CONFIRMED" : "PENDING_PAYMENT",
        approvedAt: new Date(),
        paidAt: free ? new Date() : null,
        rejectionReason: null,
      },
    });
  });
  const full = await prisma.enrollment.findUnique({ where: { id: result.id }, include: { member: true, batch: { include: { program: { include: { centre: true } } } } } });
  const origin = resolveAppOrigin();
  if (full && result.status === "REJECTED") {
    const email = renderBrandedEmail({
      subject: `Martial Arts Application Update — ${full.batch.name}`,
      moduleName: "Martial Arts",
      heading: "Application Not Approved",
      subHeading: `${full.batch.program.centre.name} reviewed your application`,
      greeting: `Hello ${full.member.name},`,
      statusLabel: "REJECTED",
      statusTone: "danger",
      paragraphs: [
        `Your enrollment application (${full.reference}) for ${full.batch.name} was not approved at this time.`,
        `Reason: ${full.rejectionReason || "Contact the centre or browse other training programs."}`,
      ],
      ctaLabel: "Explore Centres",
      ctaUrl: `${origin}/centres/allcentres`,
    });
    await sendEmail({ to: full.member.email, subject: email.subject, body: email.text, html: email.html, attachments: [email.attachment] }).catch(() => {});
    await notify({ userId: full.memberId, type: "REJECTED", title: "Application not approved", body: full.rejectionReason || "The centre did not approve this application.", href: "/centres/my-enrollments", email: false });
    await publishUserEvent(full.memberId, { kind: "booking", module: "MARTIAL_ARTS", id: full.id, status: result.status, payload: { applicationStatus: result.applicationStatus } }).catch(() => {});
  }
  if (full && result.applicationStatus === "APPROVED" && result.status === "PENDING_PAYMENT") {
    const email = renderBrandedEmail({
      subject: `Application Approved — Complete Payment for ${full.batch.name}`,
      moduleName: "Martial Arts",
      heading: "Application Approved!",
      subHeading: `${full.batch.program.centre.name} accepted your application`,
      greeting: `Hello ${full.member.name},`,
      statusLabel: "APPROVED · PAYMENT PENDING",
      statusTone: "success",
      paragraphs: [
        `Great news! Your application (${full.reference}) for ${full.batch.name} has been approved by ${full.batch.program.centre.name}.`,
        "Complete checkout from My Enrollments to activate your seat and generate your receipt.",
      ],
      ctaLabel: "Complete Payment",
      ctaUrl: `${origin}/centres/my-enrollments`,
    });
    await sendEmail({ to: full.member.email, subject: email.subject, body: email.text, html: email.html, attachments: [email.attachment] }).catch(() => {});
    await notify({ userId: full.memberId, type: "APPROVED", title: "Application approved — pay to confirm slot", body: `${full.batch.program.centre.name} approved ${full.batch.name}. Complete payment to confirm your slot.`, href: "/centres/my-enrollments", email: false });
    await publishUserEvent(full.memberId, { kind: "booking", module: "MARTIAL_ARTS", id: full.id, status: result.status, payload: { applicationStatus: result.applicationStatus } }).catch(() => {});
  }
  if (full && result.status === "CONFIRMED" && (full.trial || full.amountMinor === 0)) {
    const email = renderBrandedEmail({
      subject: `Enrollment Confirmed — ${full.batch.name}`,
      moduleName: "Martial Arts",
      heading: full.trial ? "Trial Session Confirmed" : "Enrollment Confirmed",
      subHeading: `${full.batch.program.centre.name} · ${full.reference}`,
      greeting: `Hello ${full.member.name},`,
      statusLabel: "CONFIRMED",
      statusTone: "success",
      paragraphs: [
        full.trial
          ? `Your free trial demonstration (${full.reference}) for ${full.batch.name} has been confirmed. It does not start a paid membership.`
          : `Your zero-fee enrollment (${full.reference}) for ${full.batch.name} is now active.`,
      ],
      ctaLabel: "Open My Training",
      ctaUrl: `${origin}/centres/my-enrollments`,
    });
    await sendEmail({ to: full.member.email, subject: email.subject, body: email.text, html: email.html, attachments: [email.attachment] }).catch(() => {});
    await notify({ userId: full.memberId, type: "BOOKING_CONFIRMED", title: "Enrollment confirmed", body: full.trial ? "Your free trial session was approved. It does not start a paid membership." : "Your zero-fee enrollment is active.", href: "/centres/my-enrollments", email: false });
    await publishUserEvent(full.memberId, { kind: "booking", module: "MARTIAL_ARTS", id: full.id, status: result.status, payload: { applicationStatus: result.applicationStatus } }).catch(() => {});
  }
  await audit({ actorId: ownerId, action: decision === "approve" ? "ENROLLMENT_APPROVED" : "ENROLLMENT_REJECTED", resourceType: "Enrollment", resourceId: enrollmentId, reason });
  return result;
}

export async function createEnrollmentPayment(memberId: string, enrollmentId: string) {
  const created = await prisma.$transaction(async (tx) => {
    const row = await tx.enrollment.findFirst({
      where: { id: enrollmentId, memberId, applicationStatus: "APPROVED", status: "PENDING_PAYMENT" },
      include: { batch: { include: { program: true } }, paymentOrder: true },
    });
    if (!row) throw new AppError("Payment is available only after the centre approves your application.", 409, "INVALID_STATE");
    if (row.paymentOrder && ["CREATED", "PENDING", "PAID"].includes(row.paymentOrder.status)) return row.paymentOrder;
    const snap = (row.snapshot && typeof row.snapshot === "object" ? row.snapshot : {}) as { monthlyFeeMinor?: number; admissionFeeMinor?: number };
    const amount = (snap.monthlyFeeMinor ?? row.batch.monthlyFeeMinor ?? row.batch.program.feeMinor) + (snap.admissionFeeMinor ?? row.batch.admissionFeeMinor);
    if (amount !== row.amountMinor) {
      await tx.enrollment.update({ where: { id: row.id }, data: { amountMinor: amount } });
    }
    return createPaymentOrder(tx, {
      userId: memberId,
      module: "MARTIAL_ARTS",
      referenceType: "ENROLLMENT",
      amountMinor: amount,
      enrollmentId: row.id,
      idempotencyKey: `martial-enroll-${row.id}`,
    });
  });
  const readyOrder =
    created.status !== "PAID" &&
    created.status !== "REFUNDED" &&
    activePaymentProvider() === "RAZORPAY" &&
    created.provider !== "RAZORPAY"
      ? await prisma.paymentOrder.update({ where: { id: created.id }, data: { provider: "RAZORPAY" } })
      : created;
  return attachProviderOrder(readyOrder);
}

export async function withdrawApplication(memberId: string, enrollmentId: string) {
  const row = await prisma.enrollment.findFirst({ where: { id: enrollmentId, memberId } });
  if (!row) throw new AppError("Application not found.", 404, "NOT_FOUND");
  if (row.status === "CONFIRMED" && row.paidAt && row.amountMinor > 0) {
    throw new AppError("Paid enrollments must use the existing refund request flow. This action does not refund a payment.", 409, "REFUND_REQUIRED");
  }
  const updated = await prisma.enrollment.update({ where: { id: row.id }, data: { status: "CANCELLED", applicationStatus: "WITHDRAWN" } });
  await audit({ actorId: memberId, action: "ENROLLMENT_WITHDRAWN", resourceType: "Enrollment", resourceId: row.id });
  return updated;
}

export async function centreSummary(ownerId: string) {
  const centre = await prisma.martialCentre.findUnique({ where: { ownerId }, include: { owner: true } });
  if (!centre) return { ready: false };
  const today = zonedToday(centre.timezone);
  const day = weekdayOf(today);
  const profile = asProfileData(centre.profileData);
  const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
  const thirtyDaysAgo = new Date(Date.now() - 30 * 86_400_000).toISOString().slice(0, 10);

  const [
    batches,
    enrollments,
    recentEnrollmentRows,
    paidOrders,
    monthlyPayments,
    refundAgg,
    verification,
    documentsCount,
    blockedDatesRows,
    attendanceMarks,
    recentCertificates,
    recentReviews,
  ] = await Promise.all([
    prisma.batch.findMany({ where: { program: { centreId: centre.id } }, include: { program: true, enrollments: true, instructor: true } }),
    prisma.enrollment.count({ where: { status: { in: [...ACTIVE_ENROLLMENT] }, batch: { program: { centreId: centre.id } } } }),
    prisma.enrollment.findMany({
      where: { batch: { program: { centreId: centre.id } } },
      include: { member: { select: { name: true } }, batch: { include: { program: { select: { title: true, discipline: true } } } } },
      orderBy: { createdAt: "desc" },
      take: 6,
    }),
    prisma.paymentOrder.findMany({
      where: { module: "MARTIAL_ARTS", status: "PAID", enrollment: { batch: { program: { centreId: centre.id } } } },
      select: { id: true, amountMinor: true, appliedCommissionMinor: true, appliedProviderShareMinor: true, paidAt: true, enrollment: { select: { member: { select: { name: true } }, batch: { select: { name: true } } } } },
      orderBy: { paidAt: "desc" },
    }),
    prisma.paymentOrder.aggregate({
      where: { module: "MARTIAL_ARTS", status: "PAID", enrollment: { batch: { program: { centreId: centre.id } } }, paidAt: { gte: monthStart } },
      _sum: { amountMinor: true },
    }),
    prisma.refund.aggregate({
      where: { status: { in: ["PAID", "REFUNDED", "CONFIRMED", "COMPLETED"] as never[] }, order: { module: "MARTIAL_ARTS", enrollment: { batch: { program: { centreId: centre.id } } } } },
      _sum: { amountMinor: true },
    }).catch(() => ({ _sum: { amountMinor: 0 } })),
    verificationFor(ownerId),
    prisma.verificationDocument.count({ where: { request: { userId: ownerId, module: "MARTIAL_ARTS" } } }),
    prisma.martialBlockedDate.findMany({ where: { centreId: centre.id, date: { gte: today } }, select: { date: true } }),
    prisma.martialAttendanceMark.findMany({
      where: { centreId: centre.id, occurrenceDate: { gte: thirtyDaysAgo } },
      select: { id: true, status: true, occurrenceDate: true, createdAt: true, member: { select: { name: true } }, batch: { select: { name: true } } },
      orderBy: { createdAt: "desc" },
    }),
    prisma.martialCertificate.findMany({
      where: { centreId: centre.id },
      select: { id: true, rank: true, discipline: true, studentName: true, issuedAt: true },
      orderBy: { issuedAt: "desc" },
      take: 4,
    }),
    prisma.review.findMany({
      where: { module: "MARTIAL_ARTS", subjectUserId: ownerId, isDemo: false },
      select: { id: true, rating: true, title: true, comment: true, doctorReply: true, createdAt: true, author: { select: { name: true } } },
      orderBy: { createdAt: "desc" },
      take: 8,
    }),
  ]);

  const hasDocument = documentsCount > 0 || Boolean(profile.documents.registrationProofFileId);
  const assessment = assessCentre({
    name: centre.name || "",
    centreType: centre.centreType,
    phone: centre.phone,
    address: centre.address || "",
    city: centre.city || "",
    pincode: centre.pincode,
    philosophy: centre.philosophy || "",
    methodology: centre.methodology || "",
    bio: centre.bio || "",
    profile,
    hasDocument,
    yearStarted: centre.yearStarted,
  });

  const blocked = new Set(blockedDatesRows.map((item) => item.date));
  const todays = batches
    .filter((batch) => batch.active && batch.status !== "CLOSED" && batch.days.split(",").includes(day) && !blocked.has(today))
    .map((batch) => serializeBatch(batch));

  // Build upcoming sessions for next 7 days (tomorrow + 6 days)
  const upcomingSessions: Array<{
    date: string;
    dayName: string;
    batchId: string;
    batchName: string;
    discipline: string;
    instructorName: string;
    startTime: string;
    endTime: string;
    held: number;
    capacity: number;
    status: string;
  }> = [];
  const baseDate = new Date(`${today}T12:00:00Z`);
  for (let offset = 1; offset <= 7; offset += 1) {
    const d = new Date(baseDate.getTime() + offset * 86_400_000);
    const iso = d.toISOString().slice(0, 10);
    if (blocked.has(iso)) continue;
    const dName = weekdayOf(iso);
    for (const batch of batches) {
      if (!batch.active || batch.status === "CLOSED") continue;
      if (!batch.days.split(",").includes(dName)) continue;
      const serialized = serializeBatch(batch);
      upcomingSessions.push({
        date: iso,
        dayName: dName,
        batchId: batch.id,
        batchName: batch.name,
        discipline: batch.program.discipline,
        instructorName: batch.instructor?.name || "Unassigned",
        startTime: serialized.startTime,
        endTime: serialized.endTime,
        held: serialized.held,
        capacity: batch.capacity,
        status: batch.status,
      });
    }
  }

  const ratings = await ratingFor([ownerId]);

  const allEnrollments = batches.flatMap((b) => b.enrollments);
  const pendingApplications = allEnrollments.filter((e) => e.applicationStatus === "PENDING_REVIEW").length;
  const awaitingPayment = allEnrollments.filter((e) => e.applicationStatus === "APPROVED" && e.status === "PENDING_PAYMENT").length;

  const totalAtt = attendanceMarks.length;
  const presentAtt = attendanceMarks.filter((m) => m.status === "PRESENT").length;
  const lateAtt = attendanceMarks.filter((m) => m.status === "LATE").length;
  const absentAtt = attendanceMarks.filter((m) => m.status === "ABSENT").length;
  const excusedAtt = attendanceMarks.filter((m) => m.status === "EXCUSED").length;
  const attRate = totalAtt > 0 ? Math.round(((presentAtt + lateAtt) / totalAtt) * 100) : null;

  const totalGrossMinor = paidOrders.reduce((s, o) => s + o.amountMinor, 0);
  const platformCommissionMinor = paidOrders.reduce((s, o) => s + (o.appliedCommissionMinor || 0), 0);
  const centreShareMinor = paidOrders.reduce((s, o) => s + (o.appliedProviderShareMinor ?? Math.max(0, o.amountMinor - (o.appliedCommissionMinor || 0))), 0);
  const refundedMinor = refundAgg._sum.amountMinor || 0;

  const batchOccupancy = batches
    .filter((b) => b.active && b.status !== "CLOSED")
    .map((b) => {
      const s = serializeBatch(b);
      const remaining = Math.max(0, b.capacity - s.held);
      const occupancyPct = b.capacity > 0 ? Math.min(100, Math.round((s.held / b.capacity) * 100)) : 0;
      return {
        id: b.id,
        name: b.name,
        discipline: b.program.discipline,
        held: s.held,
        capacity: b.capacity,
        remaining,
        occupancyPct,
        status: b.status,
      };
    })
    .slice(0, 6);

  const activityItems: Array<{ id: string; kind: string; title: string; detail: string; at: string }> = [
    ...recentEnrollmentRows.slice(0, 4).map((e) => ({
      id: `enr-${e.id}`,
      kind: e.applicationStatus === "APPROVED" ? "ENROLLMENT_ACCEPTED" : "ENROLLMENT_APPLIED",
      title: e.applicationStatus === "APPROVED" ? "Enrollment approved" : "New student application",
      detail: `${e.member.name} · ${e.batch.name}`,
      at: e.createdAt.toISOString(),
    })),
    ...paidOrders.slice(0, 3).map((o) => ({
      id: `pay-${o.id}`,
      kind: "PAYMENT_CONFIRMED",
      title: "Sandbox payment confirmed",
      detail: `${o.enrollment?.member.name || "Student"} · ${o.enrollment?.batch.name || "Batch"}`,
      at: (o.paidAt || new Date()).toISOString(),
    })),
    ...recentCertificates.map((c) => ({
      id: `cert-${c.id}`,
      kind: "CERTIFICATE_ISSUED",
      title: "Belt certificate issued",
      detail: `${c.studentName} · ${c.rank} (${c.discipline})`,
      at: c.issuedAt.toISOString(),
    })),
    ...recentReviews.map((r) => ({
      id: `rev-${r.id}`,
      kind: "REVIEW_RECEIVED",
      title: `New ${r.rating}★ student review`,
      detail: `${r.author.name}${r.title ? ` · ${r.title}` : ""}`,
      at: r.createdAt.toISOString(),
    })),
  ]
    .sort((a, b) => b.at.localeCompare(a.at))
    .slice(0, 8);

  return {
    ready: true,
    userStatus: centre.owner.status,
    centre: {
      id: centre.id,
      name: centre.name,
      city: centre.city,
      state: centre.state,
      pincode: centre.pincode,
      phone: centre.phone,
      centreType: centre.centreType,
      timezone: centre.timezone,
      logoFileId: centre.logoFileId,
      coverFileId: centre.coverFileId,
      ownerName: centre.owner.name,
      disciplines: profile.disciplines,
      openDays: profile.openDays,
      openTime: profile.openTime,
      closeTime: profile.closeTime,
    },
    verificationStatus: verification?.status || "DRAFT",
    verification: verification
      ? {
          status: verification.status,
          reviewNote: verification.reviewNote,
          submittedAt: verification.submittedAt?.toISOString() || null,
          reviewedAt: verification.reviewedAt?.toISOString() || null,
        }
      : { status: "DRAFT", reviewNote: null, submittedAt: null, reviewedAt: null },
    assessment: { ...assessment, hasDocument },
    rating: ratings.get(ownerId)?.rating ?? null,
    reviewCount: ratings.get(ownerId)?.count ?? 0,
    enrolledStudents: enrollments,
    pendingApplications,
    awaitingPayment,
    activeBatches: batches.filter((batch) => batch.active && batch.status === "ACTIVE").length,
    todaysClasses: todays,
    upcomingSessionsCount: upcomingSessions.length,
    upcomingSessions: upcomingSessions.slice(0, 5),
    recentEnrollments: recentEnrollmentRows.map((e) => ({
      id: e.id,
      studentName: e.member.name,
      programName: e.batch.program.title,
      discipline: e.batch.program.discipline,
      batchName: e.batch.name,
      createdAt: e.createdAt.toISOString(),
      applicationStatus: e.applicationStatus,
      status: e.status,
      amountMinor: e.amountMinor,
    })),
    batchOccupancy,
    attendance: {
      total: totalAtt,
      present: presentAtt,
      absent: absentAtt,
      late: lateAtt,
      excused: excusedAtt,
      rate: attRate,
      periodLabel: "Last 30 days",
    },
    monthlyGrossMinor: monthlyPayments._sum.amountMinor || 0,
    finance: {
      monthlyGrossMinor: monthlyPayments._sum.amountMinor || 0,
      totalGrossMinor,
      platformCommissionMinor,
      centreShareMinor,
      refundedMinor,
    },
    recentActivity: activityItems,
    recentReviews: recentReviews.map((r) => ({
      id: r.id,
      rating: r.rating,
      title: r.title,
      comment: r.comment,
      reply: r.doctorReply || null,
      authorName: r.author.name,
      createdAt: r.createdAt.toISOString(),
    })),
    counts: {
      total: batches.length,
      active: batches.filter((batch) => batch.status === "ACTIVE").length,
      upcoming: batches.filter((batch) => batch.status === "UPCOMING").length,
      full: batches.filter((batch) => batch.status === "FULL").length,
      closed: batches.filter((batch) => batch.status === "CLOSED").length,
    },
  };
}

export async function listBatchAttendanceOverview(ownerId: string, batchId: string) {
  await assertCentreOperational(ownerId);
  const batch = await ownedBatch(ownerId, batchId);
  const today = zonedToday(batch.program.centre.timezone);
  const blocked = new Set(batch.program.centre.blockedDates.map((item) => item.date));
  const batchDays = batch.days.split(",").filter(Boolean);

  const [enrollments, batchPassToken] = await Promise.all([
    prisma.enrollment.findMany({
      where: {
        batchId: batch.id,
        applicationStatus: { notIn: ["WITHDRAWN", "REJECTED"] },
        status: { notIn: ["CANCELLED", "REJECTED"] },
      },
      include: {
        member: { select: { id: true, name: true, email: true, phone: true } },
        attendanceMarks: { orderBy: { occurrenceDate: "desc" } },
        paymentOrder: { select: { status: true } },
      },
      orderBy: { createdAt: "desc" },
    }),
    ensureBatchSessionCode({ id: batch.id, program: { centreId: batch.program.centreId } }),
  ]);

  const markDates = new Set<string>();
  for (const enr of enrollments) {
    for (const mark of enr.attendanceMarks) {
      if (mark.occurrenceDate <= today) markDates.add(mark.occurrenceDate);
    }
  }

  // Suggest dates with existing check-ins or the latest valid operating days
  const suggestedDates = new Set<string>(markDates);
  const [yr, mo, dy] = today.split("-").map(Number);
  for (let offset = 0; offset <= 14 && suggestedDates.size < 5; offset += 1) {
    const d = new Date(Date.UTC(yr, mo - 1, dy - offset, 12)).toISOString().slice(0, 10);
    if (blocked.has(d)) continue;
    if (batchDays.includes(weekdayOf(d))) suggestedDates.add(d);
  }

  return {
    today,
    batchPassToken,
    batch: serializeBatch(batch),
    suggestedDates: Array.from(suggestedDates).sort((a, b) => b.localeCompare(a)).slice(0, 6),
    bookedStudents: enrollments.map((row) => {
      const snap = (row.snapshot && typeof row.snapshot === "object" ? row.snapshot : {}) as { slotTime?: string };
      const recorded = row.attendanceMarks.filter((m) => m.status);
      const present = recorded.filter((m) => m.status === "PRESENT" || m.status === "LATE").length;
      const eligibleForAttendance =
        ACTIVE_ENROLLMENT.includes(row.status as (typeof ACTIVE_ENROLLMENT)[number]) ||
        (row.trial && row.status === "CONFIRMED");
      return {
        enrollmentId: row.id,
        memberId: row.memberId,
        name: row.member.name,
        email: row.member.email,
        phone: row.member.phone,
        reference: row.reference,
        applicationStatus: row.applicationStatus,
        enrollmentStatus: row.status,
        paymentStatus: row.paymentOrder?.status || (row.trial ? "TRIAL" : row.paidAt ? "PAID" : "UNPAID"),
        trial: row.trial,
        proposedStart: row.proposedStart ? row.proposedStart.toISOString().slice(0, 10) : null,
        slotTime: snap.slotTime || `${formatClock(batch.startMinute)}–${formatClock(batch.endMinute)}`,
        eligibleForAttendance,
        totalMarks: recorded.length,
        presentCount: present,
        rate: recorded.length ? Math.round((present / recorded.length) * 100) : null,
        todayMark: row.attendanceMarks.find((m) => m.occurrenceDate === today) || null,
        recentMarks: row.attendanceMarks.slice(0, 5).map((m) => ({
          id: m.id,
          occurrenceDate: m.occurrenceDate,
          status: m.status,
          method: m.method,
          notes: m.notes,
        })),
      };
    }),
  };
}

export async function roster(ownerId: string, batchId: string, date: string) {
  await assertCentreOperational(ownerId);
  const batch = await ownedBatch(ownerId, batchId);
  const today = zonedToday(batch.program.centre.timezone);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date > today) throw new AppError("Attendance cannot be marked for a future date.", 400, "VALIDATION_ERROR");
  const [marksForDateCount, qrForDateCount] = await Promise.all([
    prisma.martialAttendanceMark.count({ where: { batchId: batch.id, occurrenceDate: date } }),
    prisma.martialQrSession.count({ where: { batchId: batch.id, occurrenceDate: date } }),
  ]);
  const isTrainingDay = batch.days.split(",").includes(weekdayOf(date));
  if (!isTrainingDay && marksForDateCount === 0 && qrForDateCount === 0) {
    throw new AppError("This batch does not train on that day.", 400, "VALIDATION_ERROR");
  }
  if (batch.program.centre.blockedDates.some((item) => item.date === date)) throw new AppError("The centre blocked this date.", 400, "BLOCKED_DATE");
  const enrollments = await prisma.enrollment.findMany({
    where: { batchId, OR: [{ status: { in: [...ACTIVE_ENROLLMENT] } }, { trial: true, status: "CONFIRMED" }] },
    include: { member: { select: { id: true, name: true, email: true } }, attendanceMarks: true },
  });
  const activeBatchPass = await prisma.martialQrSession.findFirst({
    where: {
      batchId: batch.id,
      revokedAt: null,
      expiresAt: { gt: new Date() },
      OR: [{ occurrenceDate: date }, { occurrenceDate: "BATCH" }],
    },
    orderBy: [{ occurrenceDate: "desc" }, { createdAt: "desc" }],
  });
  return {
    batch: { id: batch.id, name: batch.name, discipline: batch.program.discipline },
    date,
    batchPassToken: activeBatchPass?.token || null,
    trainees: enrollments.map((enrollment) => {
      const recorded = enrollment.attendanceMarks.filter((mark) => mark.status);
      const present = recorded.filter((mark) => mark.status === "PRESENT" || mark.status === "LATE").length;
      const todayMark = enrollment.attendanceMarks.find((mark) => mark.occurrenceDate === date);
      return {
        enrollmentId: enrollment.id,
        memberId: enrollment.memberId,
        name: enrollment.member.name,
        email: enrollment.member.email,
        rate: recorded.length ? Math.round((present / recorded.length) * 100) : null,
        status: todayMark?.status || "",
        method: todayMark?.method || null,
        notes: todayMark?.notes || "",
      };
    }),
  };
}

export async function saveRoster(ownerId: string, input: { batchId: string; date: string; marks: { enrollmentId: string; status: string; notes?: string }[] }) {
  await assertCentreOperational(ownerId);
  const batch = await ownedBatch(ownerId, input.batchId);
  const today = zonedToday(batch.program.centre.timezone);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date) || input.date > today) {
    throw new AppError("Attendance cannot be marked for a future date.", 400, "VALIDATION_ERROR");
  }
  if (batch.program.centre.blockedDates.some((item) => item.date === input.date)) {
    throw new AppError("The centre blocked this date.", 400, "BLOCKED_DATE");
  }
  const enrollments = await prisma.enrollment.findMany({
    where: {
      batchId: batch.id,
      OR: [{ status: { in: [...ACTIVE_ENROLLMENT] } }, { trial: true, status: "CONFIRMED" }],
    },
    select: { id: true, memberId: true },
  });
  const allowed = new Set(enrollments.map((item) => item.id));
  const centre = await ownerCentre(ownerId);
  await prisma.$transaction(async (tx) => {
    for (const mark of input.marks) {
      if (!allowed.has(mark.enrollmentId)) throw new AppError("A trainee on this roster is not eligible.", 400, "VALIDATION_ERROR");
      if (!["PRESENT", "ABSENT", "LATE", "EXCUSED"].includes(mark.status)) throw new AppError("Choose a valid attendance status.", 400, "VALIDATION_ERROR");
      const enrollment = await tx.enrollment.findUnique({ where: { id: mark.enrollmentId } });
      if (!enrollment) continue;
      const existing = await tx.martialAttendanceMark.findUnique({ where: { enrollmentId_occurrenceDate: { enrollmentId: mark.enrollmentId, occurrenceDate: input.date } } });
      if (existing) {
        if (existing.status !== mark.status) {
          await tx.martialAttendanceAudit.create({ data: { markId: existing.id, actorId: ownerId, fromStatus: existing.status, toStatus: mark.status } });
        }
        await tx.martialAttendanceMark.update({
          where: { id: existing.id },
          data: {
            status: mark.status,
            notes: mark.notes || null,
            method: existing.status === mark.status ? existing.method : "MANUAL",
            recordedBy: ownerId,
          },
        });
      } else {
        await tx.martialAttendanceMark.create({
          data: {
            centreId: centre.id,
            batchId: input.batchId,
            enrollmentId: mark.enrollmentId,
            memberId: enrollment.memberId,
            occurrenceDate: input.date,
            status: mark.status,
            notes: mark.notes || null,
            method: "MANUAL",
            recordedBy: ownerId,
          },
        });
      }
    }
  });
  await audit({ actorId: ownerId, action: "ATTENDANCE_SAVED", resourceType: "Batch", resourceId: input.batchId, metadata: { date: input.date, count: input.marks.length } });
  const affectedMembers = [...new Set(enrollments.map((t) => t.memberId))];
  for (const mId of affectedMembers) {
    await publishUserEvent(mId, { kind: "attendance", module: "MARTIAL_ARTS", id: input.batchId }).catch(() => {});
  }
  return roster(ownerId, input.batchId, input.date);
}

export async function openQr(ownerId: string, batchId: string, minutes: number) {
  await assertCentreOperational(ownerId);
  if (![15, 30, 60].includes(minutes)) throw new AppError("Choose a 15, 30, or 60 minute window.", 400, "VALIDATION_ERROR");
  const batch = await ownedBatch(ownerId, batchId);
  const today = zonedToday(batch.program.centre.timezone);
  if (!batch.days.split(",").includes(weekdayOf(today)) || batch.status === "CLOSED") throw new AppError("This batch has no session today.", 400, "VALIDATION_ERROR");
  if (batch.program.centre.blockedDates.some((item) => item.date === today)) throw new AppError("The centre is closed today.", 400, "BLOCKED_DATE");
  const token = randomBytes(24).toString("base64url");
  await prisma.martialQrSession.updateMany({ where: { batchId, occurrenceDate: today, revokedAt: null }, data: { revokedAt: new Date() } });
  const session = await prisma.martialQrSession.create({
    data: {
      centreId: batch.program.centreId,
      batchId,
      occurrenceDate: today,
      tokenHash: hashToken(token),
      token,
      expiresAt: new Date(Date.now() + minutes * 60 * 1000),
    },
  });
  const dataUrl = await QRCode.toDataURL(`fdf-ma:${token}`, { margin: 1, width: 320 });
  await audit({ actorId: ownerId, action: "QR_OPENED", resourceType: "MartialQrSession", resourceId: session.id, metadata: { batchId, minutes } });
  return { id: session.id, token, dataUrl, expiresAt: session.expiresAt, batchName: batch.name, occurrenceDate: today };
}

export async function endQr(ownerId: string, sessionId: string) {
  const centre = await ownerCentre(ownerId);
  const session = await prisma.martialQrSession.findFirst({ where: { id: sessionId, centreId: centre.id } });
  if (!session) throw new AppError("QR session not found.", 404, "NOT_FOUND");
  await prisma.martialQrSession.update({ where: { id: session.id }, data: { revokedAt: new Date() } });
  await audit({ actorId: ownerId, action: "QR_CLOSED", resourceType: "MartialQrSession", resourceId: session.id });
  return { closed: true };
}

export async function checkInWithToken(memberId: string, token: string) {
  const clean = token.replace(/^fdf-ma:/, "").trim();
  const session = await prisma.martialQrSession.findUnique({
    where: { tokenHash: hashToken(clean) },
    include: { batch: { include: { program: { include: { centre: true } } } } },
  });
  if (!session || session.revokedAt || session.expiresAt.getTime() < Date.now()) {
    throw new AppError("This attendance code is invalid or expired.", 400, "INVALID_TOKEN");
  }
  const effectiveDate =
    session.occurrenceDate === "BATCH"
      ? zonedToday(session.batch.program.centre.timezone)
      : session.occurrenceDate;
  if (session.occurrenceDate === "BATCH") {
    if (!session.batch.active || session.batch.status === "CLOSED") {
      throw new AppError("This batch is closed and not accepting attendance check-ins.", 400, "INVALID_TOKEN");
    }
    const blocked = await prisma.martialBlockedDate.findFirst({
      where: { centreId: session.centreId, date: effectiveDate },
    });
    if (blocked) {
      throw new AppError("The centre is closed today.", 400, "BLOCKED_DATE");
    }
  }
  const enrollment = await prisma.enrollment.findFirst({
    where: { memberId, batchId: session.batchId, status: { in: [...ACTIVE_ENROLLMENT] } },
  });
  if (!enrollment) throw new AppError("Only a paid or approved trial enrollment can check in to this session.", 403, "NOT_ENROLLED");
  const existing = await prisma.martialAttendanceMark.findUnique({
    where: { enrollmentId_occurrenceDate: { enrollmentId: enrollment.id, occurrenceDate: effectiveDate } },
  });
  if (existing) throw new AppError("Attendance has already been recorded for this session.", 409, "ALREADY_CHECKED_IN");
  const mark = await prisma.martialAttendanceMark.create({
    data: {
      centreId: session.centreId,
      batchId: session.batchId,
      enrollmentId: enrollment.id,
      memberId,
      occurrenceDate: effectiveDate,
      status: "PRESENT",
      method: "QR",
      recordedBy: memberId,
    },
  });
  const centre = session.batch.program.centre;
  if (centre) {
    await notify({ userId: centre.ownerId, type: "GENERAL", title: "Trainee checked in", body: "A trainee checked in with the session code.", href: "/centres/attendance", email: false });
    await publishUserEvent(centre.ownerId, { kind: "attendance", module: "MARTIAL_ARTS", id: mark.id });
  }
  await publishUserEvent(memberId, { kind: "attendance", module: "MARTIAL_ARTS", id: mark.id });
  return { recorded: true, date: effectiveDate, batch: session.batch.name };
}

export async function scheduleExam(ownerId: string, input: { enrollmentId: string; discipline: string; targetRank: string; examDate: string; examinerName?: string }) {
  await assertCentreOperational(ownerId);
  const enrollment = await prisma.enrollment.findFirst({
    where: { id: input.enrollmentId, status: { in: [...ACTIVE_ENROLLMENT] }, batch: { program: { centre: { ownerId } } } },
    include: { batch: { include: { program: { include: { centre: true } } } } },
  });
  if (!enrollment) throw new AppError("Choose an eligible trainee.", 404, "NOT_FOUND");
  const today = zonedToday(enrollment.batch.program.centre.timezone);
  if (input.examDate < today) throw new AppError("Examination date cannot be in the past.", 400, "VALIDATION_ERROR");
  const blocked = await prisma.martialBlockedDate.findFirst({ where: { centreId: enrollment.batch.program.centre.id, date: input.examDate } });
  if (blocked) throw new AppError("The centre is unavailable on that date.", 400, "BLOCKED_DATE");
  const ranks = ranksFor(input.discipline);
  if (!ranks.includes(input.targetRank)) throw new AppError("Choose a rank that belongs to this discipline.", 400, "VALIDATION_ERROR");
  const duplicate = await prisma.martialExam.findFirst({ where: { enrollmentId: enrollment.id, discipline: input.discipline, targetRank: input.targetRank, status: { in: ["SCHEDULED", "SCORED", "PASSED"] } } });
  if (duplicate) throw new AppError("An examination for this rank is already open.", 409, "DUPLICATE");
  const exam = await prisma.martialExam.create({
    data: {
      centreId: enrollment.batch.program.centre.id,
      enrollmentId: enrollment.id,
      memberId: enrollment.memberId,
      discipline: input.discipline,
      currentRank: enrollment.currentRank,
      targetRank: input.targetRank,
      examDate: new Date(`${input.examDate}T00:00:00.000Z`),
      examinerName: input.examinerName || null,
    },
  });
  await notify({ userId: enrollment.memberId, type: "EVENT_UPDATE", title: "Belt examination scheduled", body: `${input.discipline} examination for ${input.targetRank} is scheduled.`, href: "/centres/my-enrollments" });
  await audit({ actorId: ownerId, action: "EXAM_SCHEDULED", resourceType: "MartialExam", resourceId: exam.id });
  return exam;
}

export async function scoreExam(ownerId: string, examId: string, input: { scores: Record<string, number>; feedback?: string; promote: boolean }) {
  await assertCentreOperational(ownerId);
  const exam = await prisma.martialExam.findFirst({ where: { id: examId, centre: { ownerId } }, include: { enrollment: { include: { member: true } }, centre: true } });
  if (!exam || exam.promoted) throw new AppError("This examination cannot be scored again.", 409, "INVALID_STATE");
  for (const value of Object.values(input.scores)) {
    if (!Number.isInteger(value) || value < 0 || value > 10) throw new AppError("Each score must be between 0 and 10.", 400, "VALIDATION_ERROR");
  }
  const score = overallScore(input.scores);
  if (input.promote && score < PROMOTION_THRESHOLD) throw new AppError("Promotion requires an overall score of at least 60 percent.", 400, "BELOW_THRESHOLD");
  const nextStatus = input.promote ? "PROMOTED" : score < PROMOTION_THRESHOLD ? "FAILED" : "SCORED";
  const updated = await prisma.martialExam.update({
    where: { id: exam.id },
    data: { scores: input.scores, overallScore: score, feedback: input.feedback || null, status: nextStatus, instantPromotion: input.promote },
  });
  await notify({ userId: exam.memberId, type: "GENERAL", title: "Assessment scored", body: `Your ${exam.discipline} assessment score is ${score} percent.`, href: "/centres/my-enrollments" });
  if (input.promote) await promoteExam(ownerId, exam.id);
  await audit({ actorId: ownerId, action: "EXAM_SCORED", resourceType: "MartialExam", resourceId: exam.id, metadata: { score } });
  return updated;
}

export async function promoteExam(ownerId: string, examId: string) {
  await assertCentreOperational(ownerId);
  const precheck = await prisma.martialExam.findFirst({
    where: { id: examId, centre: { ownerId } },
    include: { enrollment: { include: { member: true } }, centre: true, certificate: true },
  });
  if (!precheck) throw new AppError("Examination not found.", 404, "NOT_FOUND");
  if (precheck.certificate || precheck.promoted) throw new AppError("This examination has already been promoted.", 409, "DUPLICATE");
  if ((precheck.overallScore || 0) < PROMOTION_THRESHOLD) {
    throw new AppError("Promotion requires an overall score of at least 60 percent.", 400, "BELOW_THRESHOLD");
  }

  const certRef = reference("CERT");
  const pdf = generateCertificatePdf({
    reference: certRef,
    studentName: precheck.enrollment.member.name,
    centreName: precheck.centre.name,
    discipline: precheck.discipline,
    rank: precheck.targetRank,
    examDate: precheck.examDate.toISOString().slice(0, 10),
    examiner: precheck.examinerName || precheck.centre.name,
    issuedOn: zonedToday(precheck.centre.timezone),
  });
  const file = await savePrivateFile({
    ownerId: precheck.memberId,
    bytes: pdf,
    mimeType: "application/pdf",
    fileName: `${certRef}.pdf`,
    purpose: "certificate",
    visibility: "PRIVATE",
  });

  const certificate = await prisma.$transaction(
    async (tx) => {
      const exam = await tx.martialExam.findFirst({
        where: { id: examId, centre: { ownerId } },
        include: { certificate: true },
      });
      if (!exam) throw new AppError("Examination not found.", 404, "NOT_FOUND");
      if (exam.certificate || exam.promoted) {
        throw new AppError("This examination has already been promoted.", 409, "DUPLICATE");
      }
      await tx.enrollment.update({ where: { id: exam.enrollmentId }, data: { currentRank: exam.targetRank } });
      await tx.beltProgress.create({
        data: { enrollmentId: exam.enrollmentId, belt: exam.targetRank, notes: exam.feedback },
      });
      const createdCert = await tx.martialCertificate.create({
        data: {
          examId: exam.id,
          enrollmentId: exam.enrollmentId,
          memberId: exam.memberId,
          centreId: exam.centreId,
          reference: certRef,
          discipline: exam.discipline,
          rank: exam.targetRank,
          studentName: precheck.enrollment.member.name,
          centreName: precheck.centre.name,
          examinerName: exam.examinerName,
          fileId: file.id,
        },
      });
      await tx.martialExam.update({ where: { id: exam.id }, data: { promoted: true, status: "PROMOTED" } });
      return createdCert;
    },
    { timeout: 10000 },
  );

  await notify({
    userId: precheck.memberId,
    type: "APPROVED",
    title: "Rank updated",
    body: `${precheck.centre.name} recorded ${precheck.targetRank} in ${precheck.discipline}.`,
    href: "/centres/my-enrollments",
  }).catch((err) => console.error("[martial] promoteExam notify failed:", err));
  await audit({ actorId: ownerId, action: "BELT_PROMOTED", resourceType: "MartialCertificate", resourceId: certificate.id }).catch((err) =>
    console.error("[martial] promoteExam audit failed:", err),
  );
  return certificate;
}

export async function assignBelt(
  ownerId: string,
  input: { enrollmentId: string; discipline: string; targetRank: string; notes?: string; examinerName?: string },
) {
  await assertCentreOperational(ownerId);
  const enrollment = await prisma.enrollment.findFirst({
    where: {
      id: input.enrollmentId,
      status: { in: [...ACTIVE_ENROLLMENT] },
      batch: { program: { centre: { ownerId } } },
    },
    include: {
      member: { select: { id: true, name: true } },
      batch: { include: { program: { include: { centre: true } } } },
    },
  });
  if (!enrollment) throw new AppError("Choose an eligible trainee.", 404, "NOT_FOUND");
  const ranks = ranksFor(input.discipline);
  if (!ranks.includes(input.targetRank)) {
    throw new AppError("Choose a rank that belongs to this discipline.", 400, "VALIDATION_ERROR");
  }
  const centre = enrollment.batch.program.centre;
  const noteParts = [
    input.notes?.trim() || "",
    input.examinerName?.trim() ? `Assigned by ${input.examinerName.trim()}` : "",
  ].filter(Boolean);
  const noteText = noteParts.join(" · ") || `Assigned by ${centre.name}`;

  const progress = await prisma.$transaction(async (tx) => {
    await tx.enrollment.update({
      where: { id: enrollment.id },
      data: { currentRank: input.targetRank },
    });
    return tx.beltProgress.create({
      data: {
        enrollmentId: enrollment.id,
        belt: input.targetRank,
        notes: noteText,
      },
    });
  });

  await notify({
    userId: enrollment.memberId,
    type: "APPROVED",
    title: "Belt assigned",
    body: `${centre.name} assigned ${input.targetRank} (${input.discipline}) to your profile.`,
    href: "/centres/my-enrollments?tab=grading",
  }).catch((err) => console.error("[martial] assignBelt notify failed:", err));
  await audit({
    actorId: ownerId,
    action: "BELT_ASSIGNED",
    resourceType: "BeltProgress",
    resourceId: progress.id,
    metadata: { enrollmentId: enrollment.id, belt: input.targetRank, discipline: input.discipline },
  }).catch((err) => console.error("[martial] assignBelt audit failed:", err));

  return { enrollmentId: enrollment.id, currentRank: input.targetRank, progress };
}

export async function listExams(ownerId: string) {
  const centre = await ownerCentre(ownerId);
  return prisma.martialExam.findMany({
    where: { centreId: centre.id },
    include: { enrollment: { include: { member: { select: { name: true } } } }, certificate: true },
    orderBy: [{ examDate: "desc" }, { id: "desc" }],
  });
}

export async function centreFinance(ownerId: string) {
  const centre = await ownerCentre(ownerId);
  const orders = await prisma.paymentOrder.findMany({
    where: { module: "MARTIAL_ARTS", enrollment: { batch: { program: { centreId: centre.id } } } },
    include: { user: { select: { name: true, email: true, phone: true } }, enrollment: { include: { batch: { include: { program: true } } } }, refunds: true },
    orderBy: { createdAt: "desc" },
    take: 100,
  });
  const paid = orders.filter((order) => order.status === "PAID" || order.status === "PARTIALLY_REFUNDED");
  const gross = paid.reduce((sum, order) => sum + order.amountMinor, 0);
  const commission = paid.reduce((sum, order) => sum + (order.appliedCommissionMinor || 0), 0);
  const refunds = orders.flatMap((order) => order.refunds).reduce((sum, refund) => sum + (refund.status === "REFUNDED" ? refund.amountMinor : 0), 0);
  return {
    grossMinor: gross,
    commissionMinor: commission,
    centreShareMinor: Math.max(0, gross - commission),
    refundMinor: refunds,
    payout: asProfileData(centre.profileData).payout,
    sandbox: activePaymentProvider() !== "RAZORPAY",
    centreName: centre.name,
    rows: orders.map((order) => ({
      id: order.id,
      student: order.user.name,
      email: order.user.email,
      phone: order.user.phone,
      batch: order.enrollment?.batch.name,
      discipline: order.enrollment?.batch.program.discipline || "Martial Arts",
      trainingMode: order.enrollment?.batch.trainingMode || "OFFLINE",
      monthlyFeeMinor: order.enrollment?.batch.monthlyFeeMinor ?? order.enrollment?.batch.program.feeMinor,
      admissionFeeMinor: order.enrollment?.batch.admissionFeeMinor,
      totalMinor: order.amountMinor,
      rateBps: order.appliedCommissionRateBps ?? 0,
      commissionMinor: order.appliedCommissionMinor ?? 0,
      centreShareMinor: order.appliedProviderShareMinor ?? 0,
      status: order.status,
      provider: order.provider,
      providerOrderId: order.providerOrderId,
      providerPaymentId: order.providerPaymentId,
      paidAt: order.paidAt,
      reference: order.enrollment?.reference,
      invoiceFileId: invoiceFile(order.enrollment?.snapshot ?? null),
      createdAt: order.createdAt,
    })),
  };
}

export async function pastSessions(ownerId: string) {
  const centre = await ownerCentre(ownerId);
  const today = zonedToday(centre.timezone);
  const todayDay = weekdayOf(today);
  const blockedSet = new Set(centre.blockedDates.map((d) => d.date));

  const [batches, marks, qrSessions] = await Promise.all([
    prisma.batch.findMany({
      where: { program: { centreId: centre.id } },
      include: { program: true, instructor: true, enrollments: true },
      orderBy: [{ status: "asc" }, { name: "asc" }],
    }),
    prisma.martialAttendanceMark.findMany({
      where: { centreId: centre.id },
      include: { batch: { include: { program: true, instructor: true } } },
      orderBy: [{ occurrenceDate: "desc" }, { createdAt: "desc" }],
      take: 300,
    }),
    prisma.martialQrSession.findMany({
      where: { centreId: centre.id },
      include: { batch: { include: { program: true } } },
      orderBy: { createdAt: "desc" },
      take: 100,
    }),
  ]);

  const activeBatches = batches.filter((b) => b.active && b.status !== "CLOSED");
  const todayBatches = activeBatches
    .filter((b) => b.days.split(",").includes(todayDay) && !blockedSet.has(today))
    .map((batch) => {
      const base = serializeBatch(batch);
      const todayMarks = marks.filter((m) => m.batchId === batch.id && m.occurrenceDate === today);
      const openQrSession = qrSessions.find(
        (q) => q.batchId === batch.id && q.occurrenceDate === today && !q.revokedAt && q.expiresAt.getTime() > Date.now(),
      );
      return {
        ...base,
        occurrenceDate: today,
        recordedCount: todayMarks.length,
        presentCount: todayMarks.filter((m) => m.status === "PRESENT" || m.status === "LATE").length,
        qrActive: Boolean(openQrSession),
        qrExpiresAt: openQrSession?.expiresAt || null,
      };
    });

  // Next 7 days scheduled upcoming occurrences (excluding today)
  const upcomingOccurrences: Array<{
    key: string;
    occurrenceDate: string;
    weekday: string;
    batchId: string;
    batchName: string;
    discipline: string;
    instructorName: string;
    timeRange: string;
    trainingMode: string;
    heldSeats: number;
    capacity: number;
    status: string;
  }> = [];
  const baseDate = new Date(`${today}T00:00:00.000Z`);
  for (let offset = 1; offset <= 7; offset += 1) {
    const dt = new Date(baseDate.getTime() + offset * 86_400_000);
    const dateStr = dt.toISOString().slice(0, 10);
    if (blockedSet.has(dateStr)) continue;
    const dayName = weekdayOf(dateStr);
    for (const batch of activeBatches) {
      if (!batch.days.split(",").includes(dayName)) continue;
      if (batch.startDate && batch.startDate.toISOString().slice(0, 10) > dateStr) continue;
      const serialized = serializeBatch(batch);
      upcomingOccurrences.push({
        key: `${batch.id}_${dateStr}`,
        occurrenceDate: dateStr,
        weekday: dayName,
        batchId: batch.id,
        batchName: batch.name,
        discipline: batch.program.discipline,
        instructorName: batch.instructor?.name || "Head coach",
        timeRange: `${serialized.startTime}-${serialized.endTime}`,
        trainingMode: batch.trainingMode,
        heldSeats: serialized.held,
        capacity: batch.capacity,
        status: batch.status,
      });
    }
  }

  // Completed sessions strictly derived from recorded attendance marks or closed/expired QR sessions
  const completedMap = new Map<string, {
    key: string;
    occurrenceDate: string;
    batchId: string;
    batchName: string;
    discipline: string;
    instructorName: string;
    timeRange: string;
    presentCount: number;
    lateCount: number;
    absentCount: number;
    excusedCount: number;
    recordedCount: number;
    qrUsed: boolean;
    manualUsed: boolean;
    qrClosedCount: number;
  }>();

  for (const mark of marks) {
    const key = `${mark.batchId}_${mark.occurrenceDate}`;
    const existing = completedMap.get(key) || {
      key,
      occurrenceDate: mark.occurrenceDate,
      batchId: mark.batchId,
      batchName: mark.batch.name,
      discipline: mark.batch.program.discipline,
      instructorName: mark.batch.instructor?.name || "Head coach",
      timeRange: `${formatClock(mark.batch.startMinute)}-${formatClock(mark.batch.endMinute)}`,
      presentCount: 0,
      lateCount: 0,
      absentCount: 0,
      excusedCount: 0,
      recordedCount: 0,
      qrUsed: false,
      manualUsed: false,
      qrClosedCount: 0,
    };
    existing.recordedCount += 1;
    if (mark.status === "PRESENT") existing.presentCount += 1;
    else if (mark.status === "LATE") existing.lateCount += 1;
    else if (mark.status === "ABSENT") existing.absentCount += 1;
    else if (mark.status === "EXCUSED") existing.excusedCount += 1;
    if (mark.method === "QR") existing.qrUsed = true;
    else existing.manualUsed = true;
    completedMap.set(key, existing);
  }

  const nowMs = Date.now();
  for (const qr of qrSessions) {
    if (!qr.revokedAt && qr.expiresAt.getTime() > nowMs) continue;
    const key = `${qr.batchId}_${qr.occurrenceDate}`;
    const batchObj = batches.find((b) => b.id === qr.batchId);
    const existing = completedMap.get(key) || {
      key,
      occurrenceDate: qr.occurrenceDate,
      batchId: qr.batchId,
      batchName: qr.batch.name,
      discipline: qr.batch.program.discipline,
      instructorName: batchObj?.instructor?.name || "Head coach",
      timeRange: batchObj ? `${formatClock(batchObj.startMinute)}-${formatClock(batchObj.endMinute)}` : "—",
      presentCount: 0,
      lateCount: 0,
      absentCount: 0,
      excusedCount: 0,
      recordedCount: 0,
      qrUsed: true,
      manualUsed: false,
      qrClosedCount: 0,
    };
    existing.qrClosedCount += 1;
    completedMap.set(key, existing);
  }

  const completed = [...completedMap.values()].sort((a, b) => b.occurrenceDate.localeCompare(a.occurrenceDate));
  const closed = batches.filter((batch) => batch.status === "CLOSED").map((batch) => serializeBatch(batch));
  const cancelledDates = centre.blockedDates
    .slice()
    .sort((a, b) => b.date.localeCompare(a.date))
    .map((d) => ({
      date: d.date,
      weekday: weekdayOf(d.date),
      reason: d.reason || "Centre blocked / holiday date",
      affectedBatches: activeBatches.filter((b) => b.days.split(",").includes(weekdayOf(d.date))).map((b) => b.name),
    }));

  return {
    todayDate: today,
    today: todayBatches,
    upcoming: upcomingOccurrences,
    completed,
    cancelledDates,
    closed,
    online: [] as unknown[],
  };
}

export async function createMartialReview(memberId: string, centreId: string, rating: number, comment: string) {
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) throw new AppError("Choose a rating from 1 to 5.", 400, "VALIDATION_ERROR");
  if (comment.trim().length < 10) throw new AppError("Please write at least 10 characters.", 400, "VALIDATION_ERROR");
  const centre = await prisma.martialCentre.findUnique({ where: { id: centreId } });
  if (!centre) throw new AppError("Centre not found.", 404, "NOT_FOUND");
  const eligible = await prisma.martialAttendanceMark.findFirst({
    where: { memberId, centreId, status: { in: ["PRESENT", "LATE"] }, enrollment: { status: { in: [...ACTIVE_ENROLLMENT] } } },
  });
  if (!eligible) throw new AppError("Reviews are available after you attend a session at this centre.", 403, "NOT_ELIGIBLE");
  const existing = await prisma.review.findFirst({ where: { authorId: memberId, subjectUserId: centre.ownerId, module: "MARTIAL_ARTS" } });
  if (existing) throw new AppError("You have already reviewed this centre.", 409, "DUPLICATE");
  const review = await prisma.review.create({
    data: { module: "MARTIAL_ARTS", authorId: memberId, subjectUserId: centre.ownerId, rating, comment: comment.trim() },
  });
  await notify({ userId: centre.ownerId, type: "GENERAL", title: "New centre review", body: `A trainee left a ${rating}/5 review.`, href: "/centres/dashboard" });
  await publishUserEvent(centre.ownerId, { kind: "notification", module: "MARTIAL_ARTS", id: review.id }).catch(() => {});
  await audit({ actorId: memberId, action: "REVIEW_CREATED", resourceType: "Review", resourceId: review.id });
  return review;
}

export async function myMartialMemberReviewsData(memberId: string) {
  const [reviews, attendedMarks] = await Promise.all([
    prisma.review.findMany({
      where: { module: "MARTIAL_ARTS", authorId: memberId },
      orderBy: { createdAt: "desc" },
    }),
    prisma.martialAttendanceMark.findMany({
      where: {
        memberId,
        status: { in: ["PRESENT", "LATE"] },
        enrollment: { status: { in: [...ACTIVE_ENROLLMENT] } },
      },
      include: {
        centre: { select: { id: true, name: true, ownerId: true } },
        batch: { select: { name: true } },
      },
    }),
  ]);
  const ownerIds = [...new Set(reviews.map((r) => r.subjectUserId))];
  const centresByOwner = ownerIds.length
    ? await prisma.martialCentre.findMany({
        where: { ownerId: { in: ownerIds } },
        select: { id: true, name: true, ownerId: true },
      })
    : [];
  const centreMap = new Map(centresByOwner.map((c) => [c.ownerId, c]));
  const reviewedOwners = new Set(ownerIds);

  const eligibleMap = new Map<string, { centreId: string; centreName: string; batches: string[] }>();
  for (const mark of attendedMarks) {
    if (reviewedOwners.has(mark.centre.ownerId)) continue;
    const entry = eligibleMap.get(mark.centre.id) || {
      centreId: mark.centre.id,
      centreName: mark.centre.name,
      batches: [],
    };
    if (!entry.batches.includes(mark.batch.name)) entry.batches.push(mark.batch.name);
    eligibleMap.set(mark.centre.id, entry);
  }

  return {
    eligibleCentres: Array.from(eligibleMap.values()),
    reviews: reviews.map((r) => {
      const c = centreMap.get(r.subjectUserId);
      return {
        id: r.id,
        centreId: c?.id || null,
        centreName: c?.name || "Martial Arts Centre",
        rating: r.rating,
        comment: r.comment,
        reply: r.doctorReply || null,
        createdAt: r.createdAt.toISOString(),
        updatedAt: r.updatedAt.toISOString(),
      };
    }),
  };
}

export async function listCentreReviewsAndRequests(ownerId: string) {
  const centre = await ownerCentre(ownerId);
  const [reviews, ratings, requests] = await Promise.all([
    prisma.review.findMany({
      where: { module: "MARTIAL_ARTS", subjectUserId: ownerId, isDemo: false },
      select: {
        id: true,
        rating: true,
        title: true,
        comment: true,
        doctorReply: true,
        createdAt: true,
        author: { select: { name: true, email: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 50,
    }),
    ratingFor([ownerId]),
    prisma.enrollment.findMany({
      where: {
        batch: { program: { centreId: centre.id } },
        applicationStatus: "PENDING_REVIEW",
      },
      include: {
        member: { select: { name: true, email: true } },
        batch: { include: { program: { select: { discipline: true } } } },
      },
      orderBy: { createdAt: "desc" },
      take: 30,
    }),
  ]);
  const ratingInfo = ratings.get(ownerId);
  return {
    rating: ratingInfo?.rating ?? null,
    reviewCount: ratingInfo?.count ?? reviews.length,
    reviews: reviews.map((r) => ({
      id: r.id,
      rating: r.rating,
      title: r.title,
      comment: r.comment,
      reply: r.doctorReply || null,
      authorName: r.author.name,
      authorEmail: r.author.email,
      createdAt: r.createdAt.toISOString(),
    })),
    pendingRequests: requests.map((row) => {
      const snap = (row.snapshot && typeof row.snapshot === "object" ? row.snapshot : {}) as {
        slotTime?: string;
        goal?: string;
      };
      return {
        id: row.id,
        reference: row.reference,
        studentName: row.member.name,
        studentEmail: row.member.email,
        batchName: row.batch.name,
        discipline: row.batch.program.discipline,
        proposedStart: row.proposedStart ? row.proposedStart.toISOString().slice(0, 10) : null,
        slotTime: snap.slotTime || `${formatClock(row.batch.startMinute)}–${formatClock(row.batch.endMinute)}`,
        trial: row.trial,
        amountMinor: row.amountMinor,
        goal: snap.goal || "",
        createdAt: row.createdAt.toISOString(),
      };
    }),
  };
}

export async function replyMartialReview(ownerId: string, reviewId: string, response: string) {
  await assertCentreOperational(ownerId);
  const text = response.trim();
  if (text.length < 2) throw new AppError("Please enter at least 2 characters in your reply.", 400, "VALIDATION_ERROR");
  const review = await prisma.review.findFirst({
    where: { id: reviewId, module: "MARTIAL_ARTS", subjectUserId: ownerId },
  });
  if (!review) throw new AppError("Review not found.", 404, "NOT_FOUND");
  const updated = await prisma.review.update({
    where: { id: review.id },
    data: { doctorReply: text },
  });
  await notify({
    userId: review.authorId,
    type: "GENERAL",
    title: "Trainer replied to your review",
    body: text.slice(0, 140),
    href: "/centres/my-enrollments",
    email: false,
  });
  await publishUserEvent(review.authorId, { kind: "notification", module: "MARTIAL_ARTS", id: review.id }).catch(() => {});
  await audit({ actorId: ownerId, action: "REVIEW_REPLIED", resourceType: "Review", resourceId: review.id });
  return { id: updated.id, reply: updated.doctorReply };
}

export async function attendanceHistory(memberId: string, enrollmentId: string) {
  const enrollment = await prisma.enrollment.findFirst({
    where: { id: enrollmentId, memberId },
    include: { attendanceMarks: { orderBy: { occurrenceDate: "desc" } }, batch: { include: { program: true } } },
  });
  if (!enrollment) throw new AppError("Enrollment not found.", 404, "NOT_FOUND");
  const recorded = enrollment.attendanceMarks;
  const present = recorded.filter((mark) => mark.status === "PRESENT" || mark.status === "LATE").length;
  return {
    batch: enrollment.batch.name,
    discipline: enrollment.batch.program.discipline,
    rate: recorded.length ? Math.round((present / recorded.length) * 100) : null,
    marks: recorded,
  };
}

export async function adminOverview() {
  const [centres, pending, approved, changesRequested, rejected, suspended, batches, closedBatches, applications, active, attendance, exams, certificates, qrSessions, openComplaints, reviews, payments, recentAudits] = await Promise.all([
    prisma.martialCentre.count(),
    prisma.verificationRequest.count({ where: { module: "MARTIAL_ARTS", status: "PENDING_REVIEW" } }),
    prisma.verificationRequest.count({ where: { module: "MARTIAL_ARTS", status: "APPROVED" } }),
    prisma.verificationRequest.count({ where: { module: "MARTIAL_ARTS", status: "CHANGES_REQUESTED" } }),
    prisma.verificationRequest.count({ where: { module: "MARTIAL_ARTS", status: "REJECTED" } }),
    prisma.verificationRequest.count({ where: { module: "MARTIAL_ARTS", status: "SUSPENDED" } }),
    prisma.batch.count({ where: { active: true, status: "ACTIVE" } }),
    prisma.batch.count({ where: { status: "CLOSED" } }),
    prisma.enrollment.count({ where: { applicationStatus: "PENDING_REVIEW" } }),
    prisma.enrollment.count({ where: { status: { in: [...ACTIVE_ENROLLMENT] } } }),
    prisma.martialAttendanceMark.count(),
    prisma.martialExam.count(),
    prisma.martialCertificate.count(),
    prisma.martialQrSession.count(),
    prisma.supportTicket.count({ where: { subject: { startsWith: "[Martial Arts]" }, status: { in: ["OPEN", "IN_PROGRESS"] } } }),
    prisma.review.count({ where: { module: "MARTIAL_ARTS" } }),
    prisma.paymentOrder.aggregate({ where: { module: "MARTIAL_ARTS", status: "PAID" }, _sum: { amountMinor: true, appliedCommissionMinor: true, appliedProviderShareMinor: true } }),
    prisma.auditLog.findMany({
      where: {
        OR: [
          { action: { startsWith: "CENTRE_" } },
          { action: { startsWith: "BATCH_" } },
          { action: { startsWith: "ENROLLMENT_" } },
          { action: { startsWith: "EXAM_" } },
          { action: { startsWith: "BELT_" } },
          { action: { startsWith: "MARTIAL_" } },
          { action: { startsWith: "ADMIN_MARTIAL_" } },
        ],
      },
      orderBy: { createdAt: "desc" },
      take: 10,
    }),
  ]);
  const actorIds = [...new Set(recentAudits.map((l) => l.actorId).filter((v): v is string => Boolean(v)))];
  const actorRows = actorIds.length
    ? await prisma.user.findMany({ where: { id: { in: actorIds } }, select: { id: true, name: true } })
    : [];
  const actorMap = new Map(actorRows.map((a) => [a.id, a.name]));
  const refunds = await prisma.refund.aggregate({ where: { order: { module: "MARTIAL_ARTS" }, status: "REFUNDED" }, _sum: { amountMinor: true } });
  const rule = await prisma.commissionRule.findFirst({ where: { module: "MARTIAL_ARTS", status: "ACTIVE" }, orderBy: { version: "desc" } });
  return {
    centres,
    pending,
    approved,
    changesRequested,
    rejected,
    suspended,
    activeBatches: batches,
    closedBatches,
    pendingApplications: applications,
    activeEnrollments: active,
    attendance,
    exams,
    certificates,
    qrSessions,
    openComplaints,
    reviews,
    commissionRateBps: rule?.commissionRateBps ?? 1000,
    grossMinor: payments._sum.amountMinor || 0,
    commissionMinor: payments._sum.appliedCommissionMinor || 0,
    centreShareMinor: payments._sum.appliedProviderShareMinor || 0,
    refundMinor: refunds._sum.amountMinor || 0,
    recentAudits: recentAudits.map((log) => ({
      id: log.id,
      action: log.action,
      resourceType: log.resourceType,
      reason: log.reason,
      actorName: (log.actorId ? actorMap.get(log.actorId) : undefined) || "System",
      createdAt: log.createdAt,
    })),
    sandbox: true,
  };
}

export async function adminEnrollments() {
  return prisma.enrollment.findMany({
    include: { member: { select: { name: true, email: true } }, batch: { include: { program: { include: { centre: { select: { name: true } } } } } }, paymentOrder: { select: { status: true, amountMinor: true } } },
    orderBy: { createdAt: "desc" },
    take: 100,
  });
}
