import type { BookingStatus, Prisma, VerificationStatus } from "@prisma/client";
import { AppError } from "@/lib/errors";
import { asProfileData, formatClock, labelAgeGroup, labelMode, labelSkill } from "@/lib/martial-arts";
import { prisma } from "@/server/database/prisma";
import { renderBrandedEmail, resolveAppOrigin } from "@/server/email/branded-template";
import { audit } from "@/server/services/audit-service";
import { sendEmail } from "@/server/services/email-service";
import { notify, notifyAdmins } from "@/server/services/notification-service";
import { reviewVerification } from "@/server/services/verification-service";

const ACTIVE_ENROLLMENT = ["CONFIRMED", "IN_PROGRESS", "COMPLETED"] as const;
const COMPLAINT_PREFIX = "[Martial Arts]";
const COMPLAINT_META_REGEX = /\n*<!--MA_META:(\{.*\})-->\s*$/;

export type MartialComplaintMeta = {
  module: "MARTIAL_ARTS";
  centreId?: string | null;
  centreName?: string | null;
  enrollmentId?: string | null;
  reference?: string | null;
  resolutionNote?: string | null;
};

export function encodeComplaintBody(body: string, meta: MartialComplaintMeta) {
  return `${body.trim()}\n\n<!--MA_META:${JSON.stringify(meta)}-->`;
}

export function decodeComplaint(ticket: {
  id: string;
  userId: string;
  subject: string;
  body: string;
  status: string;
  createdAt: Date;
  updatedAt: Date;
  user?: { name: string; email: string; phone?: string | null } | null;
}) {
  const match = ticket.body.match(COMPLAINT_META_REGEX);
  let meta: MartialComplaintMeta = { module: "MARTIAL_ARTS" };
  let cleanBody = ticket.body;
  if (match?.[1]) {
    try {
      meta = { ...meta, ...(JSON.parse(match[1]) as Partial<MartialComplaintMeta>) };
      cleanBody = ticket.body.replace(COMPLAINT_META_REGEX, "").trim();
    } catch {
      // Keep original body if metadata JSON is malformed
    }
  }
  const cleanSubject = ticket.subject.startsWith(COMPLAINT_PREFIX)
    ? ticket.subject.slice(COMPLAINT_PREFIX.length).trim()
    : ticket.subject;
  return {
    id: ticket.id,
    userId: ticket.userId,
    memberName: ticket.user?.name || "Member",
    memberEmail: ticket.user?.email || "",
    subject: cleanSubject,
    description: cleanBody,
    status: ticket.status,
    centreId: meta.centreId || null,
    centreName: meta.centreName || null,
    enrollmentId: meta.enrollmentId || null,
    reference: meta.reference || null,
    resolutionNote: meta.resolutionNote || null,
    createdAt: ticket.createdAt,
    updatedAt: ticket.updatedAt,
  };
}

export async function createMartialComplaint(
  memberId: string,
  input: { enrollmentId?: string; centreId?: string; subject: string; description: string },
) {
  const subjectText = input.subject.trim();
  const descriptionText = input.description.trim();
  if (subjectText.length < 4 || subjectText.length > 100) {
    throw new AppError("Please enter a concise subject (4 to 100 characters).", 400, "VALIDATION_ERROR");
  }
  if (descriptionText.length < 10 || descriptionText.length > 3000) {
    throw new AppError("Please describe your issue in at least 10 characters.", 400, "VALIDATION_ERROR");
  }
  let resolvedCentreId = input.centreId || null;
  let resolvedCentreName: string | null = null;
  let resolvedReference: string | null = null;
  let resolvedEnrollmentId: string | null = null;

  if (input.enrollmentId) {
    const enrollment = await prisma.enrollment.findFirst({
      where: { id: input.enrollmentId, memberId },
      include: { batch: { include: { program: { include: { centre: true } } } } },
    });
    if (!enrollment) throw new AppError("Selected enrollment was not found on your account.", 404, "NOT_FOUND");
    resolvedEnrollmentId = enrollment.id;
    resolvedReference = enrollment.reference || enrollment.id;
    resolvedCentreId = enrollment.batch.program.centreId;
    resolvedCentreName = enrollment.batch.program.centre.name;
  } else if (resolvedCentreId) {
    const centre = await prisma.martialCentre.findUnique({ where: { id: resolvedCentreId }, select: { id: true, name: true } });
    if (!centre) throw new AppError("Selected centre was not found.", 404, "NOT_FOUND");
    resolvedCentreName = centre.name;
  }

  const created = await prisma.supportTicket.create({
    data: {
      userId: memberId,
      subject: `${COMPLAINT_PREFIX} ${subjectText}`,
      body: encodeComplaintBody(descriptionText, {
        module: "MARTIAL_ARTS",
        centreId: resolvedCentreId,
        centreName: resolvedCentreName,
        enrollmentId: resolvedEnrollmentId,
        reference: resolvedReference,
      }),
      status: "OPEN",
    },
    include: { user: { select: { name: true, email: true } } },
  });

  await notifyAdmins({
    type: "GENERAL",
    title: "New Martial Arts complaint",
    body: `${created.user?.name || "A member"} submitted a complaint: ${subjectText}`,
    href: "/admin/martial-complaints",
  });
  await audit({
    actorId: memberId,
    action: "MARTIAL_COMPLAINT_CREATED",
    resourceType: "SupportTicket",
    resourceId: created.id,
    metadata: { centreId: resolvedCentreId, enrollmentId: resolvedEnrollmentId },
  });
  return decodeComplaint(created);
}

export async function listMyMartialComplaints(memberId: string) {
  const rows = await prisma.supportTicket.findMany({
    where: { userId: memberId, subject: { startsWith: COMPLAINT_PREFIX } },
    orderBy: { createdAt: "desc" },
    take: 50,
  });
  return rows.map((row) => decodeComplaint(row));
}

export async function listAdminMartialQueues(search: URLSearchParams) {
  const status = search.get("status") || "PENDING_REVIEW";
  const q = search.get("q")?.trim();
  const city = search.get("city")?.trim();
  const discipline = search.get("discipline")?.trim();
  const sort = search.get("sort") || "recent";
  const page = Math.max(1, Number(search.get("page") || 1));
  const pageSize = Math.min(50, Math.max(5, Number(search.get("pageSize") || 12)));

  const where: Prisma.VerificationRequestWhereInput = {
    module: "MARTIAL_ARTS",
    ...(status !== "ALL" ? { status: status as VerificationStatus } : {}),
  };
  const requests = await prisma.verificationRequest.findMany({
    where,
    include: {
      user: {
        select: {
          id: true,
          name: true,
          email: true,
          phone: true,
          status: true,
          emailVerified: true,
          createdAt: true,
          centreProfile: {
            include: {
              instructors: { where: { active: true, archivedAt: null }, select: { id: true } },
              programs: {
                where: { active: true },
                include: {
                  batches: {
                    include: {
                      enrollments: { select: { id: true, status: true, applicationStatus: true } },
                    },
                  },
                },
              },
            },
          },
        },
      },
      documents: { include: { file: { select: { id: true, fileName: true, mimeType: true } } } },
    },
    orderBy: [{ submittedAt: "desc" }, { updatedAt: "desc" }],
  });

  const ownerIds = requests.map((item) => item.userId);
  const ratingsRaw = ownerIds.length
    ? await prisma.review.groupBy({
        by: ["subjectUserId"],
        where: { module: "MARTIAL_ARTS", subjectUserId: { in: ownerIds } },
        _avg: { rating: true },
        _count: { rating: true },
      })
    : [];
  const ratingMap = new Map(
    ratingsRaw.map((row) => [
      row.subjectUserId,
      { rating: row._avg.rating ? Math.round(row._avg.rating * 10) / 10 : null, reviewCount: row._count.rating },
    ]),
  );

  let items = requests.map((req) => {
    const centre = req.user.centreProfile;
    const profile = asProfileData(centre?.profileData);
    const batches = centre?.programs.flatMap((program) => program.batches) || [];
    const activeEnrollments = batches.flatMap((batch) => batch.enrollments).filter((en) =>
      ACTIVE_ENROLLMENT.includes(en.status as (typeof ACTIVE_ENROLLMENT)[number]),
    ).length;
    return {
      requestId: req.id,
      userId: req.userId,
      centreId: centre?.id || null,
      centreName: centre?.name || `${req.user.name}'s Centre`,
      ownerName: req.user.name,
      email: req.user.email,
      phone: centre?.phone || req.user.phone || "—",
      centreType: centre?.centreType || "Not set",
      city: centre?.city || "",
      state: centre?.state || "",
      disciplines: profile.disciplines,
      womenOnly: Boolean(centre?.womenOnly),
      femaleInstructor: Boolean(centre?.femaleInstructor),
      logoFileId: centre?.logoFileId || null,
      coverFileId: centre?.coverFileId || null,
      status: req.status,
      userStatus: req.user.status,
      emailVerified: req.user.emailVerified,
      reviewNote: req.reviewNote,
      submittedAt: req.submittedAt,
      reviewedAt: req.reviewedAt,
      createdAt: req.user.createdAt,
      documentCount: req.documents.length,
      instructorCount: centre?.instructors.length || 0,
      batchCount: batches.length,
      activeEnrollments,
      rating: ratingMap.get(req.userId)?.rating ?? null,
      reviewCount: ratingMap.get(req.userId)?.reviewCount ?? 0,
    };
  });

  if (q) {
    const needle = q.toLowerCase();
    items = items.filter(
      (item) =>
        item.centreName.toLowerCase().includes(needle) ||
        item.ownerName.toLowerCase().includes(needle) ||
        item.email.toLowerCase().includes(needle) ||
        item.city.toLowerCase().includes(needle) ||
        item.disciplines.some((d) => d.toLowerCase().includes(needle)),
    );
  }
  if (city) {
    const cityNeedle = city.toLowerCase();
    items = items.filter((item) => item.city.toLowerCase().includes(cityNeedle));
  }
  if (discipline) {
    items = items.filter((item) => item.disciplines.includes(discipline));
  }

  if (sort === "name") items.sort((a, b) => a.centreName.localeCompare(b.centreName));
  else if (sort === "city") items.sort((a, b) => a.city.localeCompare(b.city));
  else if (sort === "batches") items.sort((a, b) => b.batchCount - a.batchCount);

  const total = items.length;
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(page, pageCount);
  const sliced = items.slice((safePage - 1) * pageSize, safePage * pageSize);

  const countsRaw = await prisma.verificationRequest.groupBy({
    by: ["status"],
    where: { module: "MARTIAL_ARTS" },
    _count: { status: true },
  });
  const counts = Object.fromEntries(countsRaw.map((row) => [row.status, row._count.status]));

  return {
    items: sliced,
    total,
    page: safePage,
    pageSize,
    pageCount,
    counts: {
      PENDING_REVIEW: counts.PENDING_REVIEW || 0,
      APPROVED: counts.APPROVED || 0,
      CHANGES_REQUESTED: counts.CHANGES_REQUESTED || 0,
      REJECTED: counts.REJECTED || 0,
      SUSPENDED: counts.SUSPENDED || 0,
      DRAFT: counts.DRAFT || 0,
    },
  };
}

export async function getAdminMartialCentreDetail(userId: string) {
  const [user, request, history, centre, reviews, auditLogs] = await Promise.all([
    prisma.user.findUnique({ where: { id: userId }, select: { id: true, name: true, email: true, phone: true, role: true, status: true, emailVerified: true, createdAt: true } }),
    prisma.verificationRequest.findUnique({
      where: { userId_module: { userId, module: "MARTIAL_ARTS" } },
      include: { documents: { include: { file: true } }, reviewer: { select: { name: true, email: true } } },
    }),
    prisma.verificationHistory.findMany({
      where: { request: { userId, module: "MARTIAL_ARTS" } },
      orderBy: { createdAt: "desc" },
      take: 25,
    }),
    prisma.martialCentre.findUnique({
      where: { ownerId: userId },
      include: {
        blockedDates: { orderBy: { date: "asc" } },
        instructors: { where: { archivedAt: null }, orderBy: { name: "asc" } },
        programs: {
          include: {
            batches: {
              include: {
                instructor: { select: { name: true } },
                enrollments: { include: { member: { select: { name: true, email: true } }, paymentOrder: { select: { status: true, amountMinor: true } } } },
              },
              orderBy: { name: "asc" },
            },
          },
        },
      },
    }),
    prisma.review.findMany({
      where: { module: "MARTIAL_ARTS", subjectUserId: userId },
      include: { author: { select: { name: true } } },
      orderBy: { createdAt: "desc" },
      take: 20,
    }),
    prisma.auditLog.findMany({
      where: { actorId: userId },
      orderBy: { createdAt: "desc" },
      take: 15,
    }),
  ]);
  if (!user || user.role !== "MARTIAL_ARTS_CENTRE") throw new AppError("Martial Arts centre account not found.", 404, "NOT_FOUND");
  const historyActorIds = [...new Set(history.map((item) => item.actorId))];
  const historyActors = historyActorIds.length
    ? await prisma.user.findMany({ where: { id: { in: historyActorIds } }, select: { id: true, name: true, role: true } })
    : [];
  const historyActorMap = new Map(historyActors.map((a) => [a.id, a]));
  const profile = asProfileData(centre?.profileData);
  const batches = centre?.programs.flatMap((program) =>
    program.batches.map((batch) => ({
      id: batch.id,
      name: batch.name,
      discipline: program.discipline,
      instructorName: batch.instructor?.name || "Head coach",
      days: batch.days.split(",").filter(Boolean),
      timeRange: `${formatClock(batch.startMinute)} - ${formatClock(batch.endMinute)}`,
      skillLevel: labelSkill(batch.skillLevel),
      ageGroup: labelAgeGroup(batch.ageGroup),
      trainingMode: labelMode(batch.trainingMode),
      monthlyFeeMinor: batch.monthlyFeeMinor ?? program.feeMinor,
      admissionFeeMinor: batch.admissionFeeMinor,
      capacity: batch.capacity,
      enrolledCount: batch.enrollments.filter((en) => ACTIVE_ENROLLMENT.includes(en.status as (typeof ACTIVE_ENROLLMENT)[number])).length,
      status: batch.status,
      active: batch.active,
    })),
  ) || [];
  const enrollments = centre?.programs.flatMap((program) =>
    program.batches.flatMap((batch) =>
      batch.enrollments.map((en) => ({
        id: en.id,
        reference: en.reference,
        memberName: en.member.name,
        memberEmail: en.member.email,
        batchName: batch.name,
        applicationStatus: en.applicationStatus,
        enrollmentStatus: en.status,
        paymentStatus: en.paymentOrder?.status || (en.trial ? "TRIAL" : en.paidAt ? "PAID" : "UNPAID"),
        amountMinor: en.amountMinor,
        createdAt: en.createdAt,
      })),
    ),
  ) || [];

  return {
    user,
    verification: request
      ? {
          id: request.id,
          status: request.status,
          reviewNote: request.reviewNote,
          submittedAt: request.submittedAt,
          reviewedAt: request.reviewedAt,
          reviewer: request.reviewer,
          documents: request.documents.map((doc) => ({
            id: doc.id,
            fileId: doc.fileId,
            kind: doc.kind,
            fileName: doc.file.fileName,
            mimeType: doc.file.mimeType,
            sizeBytes: doc.file.sizeBytes,
          })),
        }
      : null,
    history: history.map((item) => {
      const actor = historyActorMap.get(item.actorId);
      return {
        id: item.id,
        fromStatus: item.fromStatus,
        toStatus: item.toStatus,
        note: item.note,
        actorName: actor?.name || "System",
        actorRole: actor?.role || "ADMIN",
        createdAt: item.createdAt,
      };
    }),
    centre: centre
      ? {
          id: centre.id,
          name: centre.name,
          centreType: centre.centreType,
          designation: centre.designation,
          phone: centre.phone,
          whatsapp: centre.whatsapp,
          yearStarted: centre.yearStarted,
          affiliation: centre.affiliation,
          address: centre.address,
          city: centre.city,
          state: centre.state,
          district: centre.district,
          country: centre.country,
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
          womenOnly: centre.womenOnly,
          femaleInstructor: centre.femaleInstructor,
          logoFileId: centre.logoFileId,
          coverFileId: centre.coverFileId,
          galleryFileIds: profile.galleryFileIds,
          disciplines: profile.disciplines,
          customDiscipline: profile.customDiscipline,
          ageGroups: profile.ageGroups.map((id) => labelAgeGroup(id)),
          amenities: profile.amenities.filter((item) => item !== "Other").concat(profile.customAmenity ? [profile.customAmenity] : []),
          offerings: profile.offerings,
          openDays: profile.openDays,
          openTime: profile.openTime,
          closeTime: profile.closeTime,
          declarations: profile.declarations,
          payout: profile.payout,
          blockedDates: centre.blockedDates.map((d) => d.date),
          instructors: centre.instructors,
        }
      : null,
    batches,
    enrollments: enrollments.slice(0, 50),
    reviews: reviews.map((review) => ({
      id: review.id,
      rating: review.rating,
      comment: review.comment,
      authorName: review.author.name,
      reply: review.doctorReply,
      createdAt: review.createdAt,
    })),
    auditLogs,
  };
}

export async function reopenOrReactivateMartialCentre(
  actorId: string,
  userId: string,
  action: "REOPEN_REVIEW" | "REACTIVATE",
  note: string,
) {
  const cleanNote = note.trim();
  if (cleanNote.length < 3) {
    throw new AppError("Please provide an administrative reason.", 400, "NOTE_REQUIRED");
  }
  const request = await prisma.verificationRequest.findUnique({
    where: { userId_module: { userId, module: "MARTIAL_ARTS" } },
    include: { user: true },
  });
  if (!request) throw new AppError("Verification request not found.", 404, "NOT_FOUND");

  if (action === "REACTIVATE") {
    if (request.status !== "SUSPENDED") {
      throw new AppError("Only suspended centres can be reactivated directly.", 409, "INVALID_STATE");
    }
    return reviewVerification({
      actorId,
      requestId: request.id,
      decision: "APPROVED",
      note: cleanNote,
    });
  }

  if (request.status !== "REJECTED") {
    throw new AppError("Only rejected centres can be reopened for resubmission.", 409, "INVALID_STATE");
  }
  const updated = await prisma.$transaction(async (tx) => {
    const row = await tx.verificationRequest.update({
      where: { id: request.id },
      data: {
        status: "CHANGES_REQUESTED",
        reviewNote: cleanNote,
        reviewedAt: new Date(),
        reviewerId: actorId,
      },
    });
    await tx.verificationHistory.create({
      data: {
        requestId: request.id,
        actorId,
        fromStatus: request.status,
        toStatus: "CHANGES_REQUESTED",
        note: cleanNote,
      },
    });
    return row;
  });

  const email = renderBrandedEmail({
    subject: "Fight D Fear — Martial Arts Application Reopened for Resubmission",
    moduleName: "Martial Arts",
    heading: "Application Reopened",
    subHeading: "You can now update your profile and resubmit for verification",
    greeting: `Hello ${request.user.name},`,
    statusLabel: "CHANGES REQUESTED",
    statusTone: "warning",
    paragraphs: [
      "An administrator has reopened your Martial Arts centre verification application so you can submit updated credentials.",
      `Administrator Note: ${cleanNote}`,
    ],
    ctaLabel: "Update Centre Profile",
    ctaUrl: `${resolveAppOrigin()}/centres/profile-completion`,
  });
  await sendEmail({
    to: request.user.email,
    subject: email.subject,
    body: email.text,
    html: email.html,
    attachments: [email.attachment],
  }).catch(() => {});
  await notify({
    userId: request.userId,
    type: "CHANGES_REQUESTED",
    title: "Application reopened for updates",
    body: cleanNote.slice(0, 180),
    href: "/centres/verification-status",
    email: false,
  });
  await audit({
    actorId,
    action: "MARTIAL_CENTRE_REOPENED",
    resourceType: "VerificationRequest",
    resourceId: request.id,
    reason: cleanNote,
  });
  return updated;
}

export async function listAdminMartialBatches(search: URLSearchParams) {
  const q = search.get("q")?.trim();
  const status = search.get("status");
  const mode = search.get("mode");
  const discipline = search.get("discipline");
  const page = Math.max(1, Number(search.get("page") || 1));
  const pageSize = Math.min(50, Math.max(5, Number(search.get("pageSize") || 15)));

  const where: Prisma.BatchWhereInput = {
    ...(status && status !== "ALL" ? { status } : {}),
    ...(mode && mode !== "ALL" ? { trainingMode: mode } : {}),
    ...(discipline && discipline !== "ALL" ? { program: { discipline } } : {}),
    ...(q
      ? {
          OR: [
            { name: { contains: q, mode: "insensitive" } },
            { program: { discipline: { contains: q, mode: "insensitive" } } },
            { program: { centre: { name: { contains: q, mode: "insensitive" } } } },
            { program: { centre: { city: { contains: q, mode: "insensitive" } } } },
          ],
        }
      : {}),
  };

  const [total, rows] = await prisma.$transaction([
    prisma.batch.count({ where }),
    prisma.batch.findMany({
      where,
      include: {
        program: { include: { centre: { select: { id: true, name: true, city: true, ownerId: true } } } },
        instructor: { select: { name: true } },
        enrollments: { select: { status: true, applicationStatus: true } },
      },
      orderBy: [{ status: "asc" }, { name: "asc" }],
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
  ]);

  return {
    items: rows.map((batch) => {
      const held = batch.enrollments.filter(
        (en) =>
          ACTIVE_ENROLLMENT.includes(en.status as (typeof ACTIVE_ENROLLMENT)[number]) ||
          (en.applicationStatus === "APPROVED" && en.status === "PENDING_PAYMENT"),
      ).length;
      return {
        id: batch.id,
        name: batch.name,
        centreId: batch.program.centre.id,
        centreOwnerId: batch.program.centre.ownerId,
        centreName: batch.program.centre.name,
        city: batch.program.centre.city,
        discipline: batch.program.discipline,
        instructorName: batch.instructor?.name || "Head coach",
        days: batch.days.split(",").filter(Boolean),
        timeRange: `${formatClock(batch.startMinute)} - ${formatClock(batch.endMinute)}`,
        trainingMode: labelMode(batch.trainingMode),
        rawMode: batch.trainingMode,
        ageGroup: labelAgeGroup(batch.ageGroup),
        skillLevel: labelSkill(batch.skillLevel),
        monthlyFeeMinor: batch.monthlyFeeMinor ?? batch.program.feeMinor,
        admissionFeeMinor: batch.admissionFeeMinor,
        capacity: batch.capacity,
        heldSeats: held,
        seatsRemaining: Math.max(0, batch.capacity - held),
        freeTrial: batch.freeTrial,
        status: batch.status,
        active: batch.active,
        startDate: batch.startDate?.toISOString().slice(0, 10) || null,
      };
    }),
    total,
    page,
    pageSize,
    pageCount: Math.max(1, Math.ceil(total / pageSize)),
  };
}

export async function adminToggleBatchStatus(actorId: string, batchId: string, status: string, reason: string) {
  const cleanReason = reason.trim();
  if (cleanReason.length < 3) throw new AppError("Provide an administrative reason.", 400, "NOTE_REQUIRED");
  if (!["ACTIVE", "UPCOMING", "CLOSED"].includes(status)) {
    throw new AppError("Choose a valid batch status.", 400, "VALIDATION_ERROR");
  }
  const batch = await prisma.batch.findUnique({
    where: { id: batchId },
    include: { program: { include: { centre: { select: { name: true, ownerId: true } } } } },
  });
  if (!batch) throw new AppError("Batch not found.", 404, "NOT_FOUND");
  const updated = await prisma.batch.update({
    where: { id: batch.id },
    data: { status, active: status !== "CLOSED", closedAt: status === "CLOSED" ? new Date() : null },
  });
  await notify({
    userId: batch.program.centre.ownerId,
    type: "EVENT_UPDATE",
    title: "Admin updated batch status",
    body: `${batch.name} was marked ${status.toLowerCase()} by an administrator: ${cleanReason}`,
    href: "/centres/batches",
  });
  await audit({
    actorId,
    action: "ADMIN_MARTIAL_BATCH_STATUS",
    resourceType: "Batch",
    resourceId: batch.id,
    reason: cleanReason,
    metadata: { status },
  });
  return updated;
}

export async function listAdminMartialAttendance(search: URLSearchParams) {
  const q = search.get("q")?.trim();
  const status = search.get("status");
  const method = search.get("method");
  const date = search.get("date");
  const page = Math.max(1, Number(search.get("page") || 1));
  const pageSize = Math.min(50, Math.max(5, Number(search.get("pageSize") || 15)));

  const where: Prisma.MartialAttendanceMarkWhereInput = {
    ...(status && status !== "ALL" ? { status } : {}),
    ...(method && method !== "ALL" ? { method } : {}),
    ...(date ? { occurrenceDate: date } : {}),
    ...(q
      ? {
          OR: [
            { member: { name: { contains: q, mode: "insensitive" } } },
            { member: { email: { contains: q, mode: "insensitive" } } },
            { centre: { name: { contains: q, mode: "insensitive" } } },
            { batch: { name: { contains: q, mode: "insensitive" } } },
          ],
        }
      : {}),
  };

  const [total, marks, qrSessions, audits] = await prisma.$transaction([
    prisma.martialAttendanceMark.count({ where }),
    prisma.martialAttendanceMark.findMany({
      where,
      include: {
        member: { select: { name: true, email: true } },
        centre: { select: { id: true, name: true, city: true, ownerId: true } },
        batch: { select: { id: true, name: true, program: { select: { discipline: true } } } },
      },
      orderBy: [{ occurrenceDate: "desc" }, { createdAt: "desc" }],
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.martialQrSession.findMany({
      include: {
        centre: { select: { name: true } },
        batch: { select: { name: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 20,
    }),
    prisma.martialAttendanceAudit.findMany({
      include: {
        mark: { select: { occurrenceDate: true, member: { select: { name: true } }, batch: { select: { name: true } } } },
      },
      orderBy: { createdAt: "desc" },
      take: 15,
    }),
  ]);
  const auditActorIds = [...new Set(audits.map((a) => a.actorId))];
  const auditActors = auditActorIds.length
    ? await prisma.user.findMany({ where: { id: { in: auditActorIds } }, select: { id: true, name: true } })
    : [];
  const auditActorMap = new Map(auditActors.map((a) => [a.id, a.name]));

  return {
    marks: marks.map((m) => ({
      id: m.id,
      occurrenceDate: m.occurrenceDate,
      status: m.status,
      method: m.method,
      notes: m.notes,
      memberName: m.member.name,
      memberEmail: m.member.email,
      centreName: m.centre.name,
      centreOwnerId: m.centre.ownerId,
      city: m.centre.city,
      batchName: m.batch.name,
      discipline: m.batch.program.discipline,
      createdAt: m.createdAt,
    })),
    qrSessions: qrSessions.map((s) => ({
      id: s.id,
      centreName: s.centre.name,
      batchName: s.batch.name,
      occurrenceDate: s.occurrenceDate,
      expiresAt: s.expiresAt,
      revokedAt: s.revokedAt,
      active: !s.revokedAt && s.expiresAt.getTime() > Date.now(),
      createdAt: s.createdAt,
    })),
    audits: audits.map((a) => ({
      id: a.id,
      actorName: auditActorMap.get(a.actorId) || "Centre",
      fromStatus: a.fromStatus,
      toStatus: a.toStatus,
      occurrenceDate: a.mark.occurrenceDate,
      memberName: a.mark.member.name,
      batchName: a.mark.batch.name,
      createdAt: a.createdAt,
    })),
    total,
    page,
    pageSize,
    pageCount: Math.max(1, Math.ceil(total / pageSize)),
  };
}

export async function listAdminMartialGrading(search: URLSearchParams) {
  const q = search.get("q")?.trim();
  const status = search.get("status");
  const page = Math.max(1, Number(search.get("page") || 1));
  const pageSize = Math.min(50, Math.max(5, Number(search.get("pageSize") || 15)));

  const where: Prisma.MartialExamWhereInput = {
    ...(status && status !== "ALL" ? { status } : {}),
    ...(q
      ? {
          OR: [
            { discipline: { contains: q, mode: "insensitive" } },
            { targetRank: { contains: q, mode: "insensitive" } },
            { centre: { name: { contains: q, mode: "insensitive" } } },
            { enrollment: { member: { name: { contains: q, mode: "insensitive" } } } },
            { certificate: { reference: { contains: q, mode: "insensitive" } } },
          ],
        }
      : {}),
  };

  const [total, exams, totalCerts] = await prisma.$transaction([
    prisma.martialExam.count({ where }),
    prisma.martialExam.findMany({
      where,
      include: {
        centre: { select: { name: true, city: true, ownerId: true } },
        enrollment: { select: { reference: true, member: { select: { name: true, email: true } } } },
        certificate: true,
      },
      orderBy: { examDate: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.martialCertificate.count(),
  ]);

  return {
    items: exams.map((exam) => ({
      id: exam.id,
      centreName: exam.centre.name,
      centreOwnerId: exam.centre.ownerId,
      city: exam.centre.city,
      studentName: exam.enrollment.member.name,
      studentEmail: exam.enrollment.member.email,
      enrollmentRef: exam.enrollment.reference,
      discipline: exam.discipline,
      currentRank: exam.currentRank,
      targetRank: exam.targetRank,
      examDate: exam.examDate.toISOString().slice(0, 10),
      examinerName: exam.examinerName || exam.centre.name,
      overallScore: exam.overallScore,
      status: exam.status,
      promoted: exam.promoted,
      feedback: exam.feedback,
      certificate: exam.certificate
        ? {
            id: exam.certificate.id,
            reference: exam.certificate.reference,
            fileId: exam.certificate.fileId,
            issuedAt: exam.certificate.issuedAt,
          }
        : null,
    })),
    total,
    totalCertificates: totalCerts,
    page,
    pageSize,
    pageCount: Math.max(1, Math.ceil(total / pageSize)),
  };
}

export async function listAdminMartialEnrollments(search?: URLSearchParams) {
  const q = search?.get("q")?.trim();
  const appStatus = search?.get("applicationStatus");
  const enrStatus = search?.get("enrollmentStatus");
  const page = Math.max(1, Number(search?.get("page") || 1));
  const pageSize = Math.min(50, Math.max(5, Number(search?.get("pageSize") || 15)));

  const where: Prisma.EnrollmentWhereInput = {
    ...(appStatus && appStatus !== "ALL" ? { applicationStatus: appStatus } : {}),
    ...(enrStatus && enrStatus !== "ALL" ? { status: enrStatus as BookingStatus } : {}),
    ...(q
      ? {
          OR: [
            { reference: { contains: q, mode: "insensitive" } },
            { member: { name: { contains: q, mode: "insensitive" } } },
            { member: { email: { contains: q, mode: "insensitive" } } },
            { batch: { name: { contains: q, mode: "insensitive" } } },
            { batch: { program: { centre: { name: { contains: q, mode: "insensitive" } } } } },
          ],
        }
      : {}),
  };

  const [total, rows] = await prisma.$transaction([
    prisma.enrollment.count({ where }),
    prisma.enrollment.findMany({
      where,
      include: {
        member: { select: { name: true, email: true } },
        batch: { include: { program: { include: { centre: { select: { id: true, name: true, ownerId: true } } } } } },
        paymentOrder: { select: { status: true, amountMinor: true, appliedCommissionRateBps: true, appliedCommissionMinor: true, appliedProviderShareMinor: true } },
      },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
  ]);

  return {
    items: rows.map((row) => ({
      id: row.id,
      reference: row.reference,
      memberName: row.member.name,
      memberEmail: row.member.email,
      centreName: row.batch.program.centre.name,
      centreOwnerId: row.batch.program.centre.ownerId,
      batchName: row.batch.name,
      discipline: row.batch.program.discipline,
      applicationStatus: row.applicationStatus,
      enrollmentStatus: row.status,
      paymentStatus: row.paymentOrder?.status || (row.trial ? "TRIAL" : row.paidAt ? "PAID" : "UNPAID"),
      amountMinor: row.amountMinor,
      commissionRateBps: row.paymentOrder?.appliedCommissionRateBps ?? null,
      commissionMinor: row.paymentOrder?.appliedCommissionMinor ?? null,
      centreShareMinor: row.paymentOrder?.appliedProviderShareMinor ?? null,
      trial: row.trial,
      currentRank: row.currentRank,
      createdAt: row.createdAt,
    })),
    total,
    page,
    pageSize,
    pageCount: Math.max(1, Math.ceil(total / pageSize)),
  };
}

export async function listAdminMartialComplaints(search: URLSearchParams) {
  const q = search.get("q")?.trim();
  const status = search.get("status");
  const page = Math.max(1, Number(search.get("page") || 1));
  const pageSize = Math.min(50, Math.max(5, Number(search.get("pageSize") || 15)));

  const where: Prisma.SupportTicketWhereInput = {
    subject: { startsWith: COMPLAINT_PREFIX },
    ...(status && status !== "ALL" ? { status } : {}),
    ...(q
      ? {
          OR: [
            { subject: { contains: q, mode: "insensitive" } },
            { body: { contains: q, mode: "insensitive" } },
            { user: { name: { contains: q, mode: "insensitive" } } },
            { user: { email: { contains: q, mode: "insensitive" } } },
          ],
        }
      : {}),
  };

  const [total, rows, openCount] = await prisma.$transaction([
    prisma.supportTicket.count({ where }),
    prisma.supportTicket.findMany({
      where,
      include: { user: { select: { name: true, email: true, phone: true } } },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.supportTicket.count({ where: { subject: { startsWith: COMPLAINT_PREFIX }, status: { in: ["OPEN", "IN_PROGRESS"] } } }),
  ]);

  return {
    items: rows.map((row) => decodeComplaint(row)),
    openCount,
    total,
    page,
    pageSize,
    pageCount: Math.max(1, Math.ceil(total / pageSize)),
  };
}

export async function resolveAdminMartialComplaint(
  actorId: string,
  ticketId: string,
  input: { status: "OPEN" | "IN_PROGRESS" | "RESOLVED" | "CLOSED"; note?: string },
) {
  const ticket = await prisma.supportTicket.findFirst({
    where: { id: ticketId, subject: { startsWith: COMPLAINT_PREFIX } },
    include: { user: { select: { id: true, name: true, email: true } } },
  });
  if (!ticket) throw new AppError("Martial Arts complaint ticket not found.", 404, "NOT_FOUND");
  const decoded = decodeComplaint(ticket);
  const note = input.note?.trim() || decoded.resolutionNote || null;
  const updated = await prisma.supportTicket.update({
    where: { id: ticket.id },
    data: {
      status: input.status,
      body: encodeComplaintBody(decoded.description, {
        module: "MARTIAL_ARTS",
        centreId: decoded.centreId,
        centreName: decoded.centreName,
        enrollmentId: decoded.enrollmentId,
        reference: decoded.reference,
        resolutionNote: note,
      }),
    },
    include: { user: { select: { name: true, email: true } } },
  });

  await notify({
    userId: ticket.userId,
    type: "GENERAL",
    title: `Complaint status updated: ${input.status.replaceAll("_", " ")}`,
    body: note ? `${decoded.subject} — ${note.slice(0, 140)}` : `${decoded.subject} is now ${input.status.toLowerCase()}.`,
    href: "/centres/my-enrollments",
  });
  await audit({
    actorId,
    action: "MARTIAL_COMPLAINT_UPDATED",
    resourceType: "SupportTicket",
    resourceId: ticket.id,
    reason: note || undefined,
    metadata: { status: input.status },
  });
  return decodeComplaint(updated);
}
