import type { BookingStatus, PaymentProvider, PaymentStatus, Prisma, VerificationStatus } from "@prisma/client";
import { AppError } from "@/lib/errors";
import { bpsToPercentLabel, calculateCommissionBreakdown } from "@/lib/commission";
import type { DoctorProfessionalData } from "@/lib/doctor-profile";
import {
  assessDoctorVerificationReadiness,
  CONSULTATION_MODE_LABELS,
  DOCTOR_APPOINTMENT_STATUS_META,
  DOCTOR_VERIFICATION_STATUS_META,
  describeAppointmentStatus,
  describeConsultationMode,
  describeDoctorVerificationStatus,
  type DoctorApplicationDetailPayload,
  type DoctorAppointmentDetailPayload,
  type DoctorAppointmentsPayload,
  type DoctorCommissionsPayload,
  type DoctorOverviewPayload,
  type DoctorQueuePayload,
  type DoctorReviewsPayload,
} from "@/lib/doctor-admin";
import { maskPhone } from "@/lib/admin-ops";
import { prisma } from "@/server/database/prisma";
import { audit } from "@/server/services/audit-service";
import { resolveCommissionForOrder } from "@/server/services/commission-service";
import { reviewVerification } from "@/server/services/verification-service";
import { sendEmail } from "@/server/services/email-service";
import { notify } from "@/server/services/notification-service";
import { renderBrandedEmail, resolveAppOrigin } from "@/server/email/branded-template";

const VALID_PAGE_SIZES = new Set([10, 25, 50, 100]);

function normalizePaging(search: URLSearchParams, defaultSize = 25) {
  const rawPage = Number(search.get("page") || "1");
  const rawSize = Number(search.get("pageSize") || String(defaultSize));
  const pageSize = VALID_PAGE_SIZES.has(rawSize) ? rawSize : defaultSize;
  const requestedPage = Number.isInteger(rawPage) && rawPage > 0 ? rawPage : 1;
  return { requestedPage, pageSize };
}

function clampPage(total: number, requestedPage: number, pageSize: number) {
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const page = Math.min(Math.max(1, requestedPage), pageCount);
  return { page, pageCount, skip: (page - 1) * pageSize, take: pageSize };
}

function parseDateBounds(fromStr?: string | null, toStr?: string | null): { gte?: Date; lte?: Date } | undefined {
  const out: { gte?: Date; lte?: Date } = {};
  if (fromStr && /^\d{4}-\d{2}-\d{2}$/.test(fromStr)) {
    const d = new Date(`${fromStr}T00:00:00.000Z`);
    if (!Number.isNaN(d.getTime())) out.gte = d;
  }
  if (toStr && /^\d{4}-\d{2}-\d{2}$/.test(toStr)) {
    const d = new Date(`${toStr}T23:59:59.999Z`);
    if (!Number.isNaN(d.getTime())) out.lte = d;
  }
  return out.gte || out.lte ? out : undefined;
}

function escapeCsvCell(value: unknown): string {
  const raw = value === null || value === undefined ? "" : String(value);
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replaceAll('"', '""')}"`;
}

function sanitizeDoctorPd(raw: unknown): DoctorProfessionalData | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const copy = { ...(raw as DoctorProfessionalData) };
  if (copy.payout) {
    const { accountNumberEncrypted: _omit, ...safePayout } = copy.payout;
    void _omit;
    copy.payout = safePayout;
  }
  return copy;
}

function resolveRangeDates(range: string, startDate?: string, endDate?: string) {
  const now = new Date();
  let start: Date | undefined;
  let end: Date | undefined;
  let label = "All Time";

  if (range === "today") {
    start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    label = "Today";
  } else if (range === "7d") {
    start = new Date(now.getTime() - 7 * 86_400_000);
    label = "Last 7 Days";
  } else if (range === "30d") {
    start = new Date(now.getTime() - 30 * 86_400_000);
    label = "Last 30 Days";
  } else if (range === "month") {
    start = new Date(now.getFullYear(), now.getMonth(), 1);
    label = "This Month";
  } else if (range === "custom" && (startDate || endDate)) {
    const bounds = parseDateBounds(startDate, endDate);
    start = bounds?.gte;
    end = bounds?.lte;
    label = `${startDate || "Start"} → ${endDate || "Now"}`;
  }

  const createdFilter: { gte?: Date; lte?: Date } | undefined = start || end ? { ...(start ? { gte: start } : {}), ...(end ? { lte: end } : {}) } : undefined;
  return { now, createdFilter, label };
}

export async function getDoctorOverview(
  range = "all",
  startDate?: string,
  endDate?: string,
): Promise<DoctorOverviewPayload> {
  const { now, createdFilter, label } = resolveRangeDates(range, startDate, endDate);
  const bookingDateFilter = createdFilter ? { startsAt: createdFilter } : {};
  const paymentDateFilter = createdFilter ? { createdAt: createdFilter } : {};

  const [
    registeredTotal,
    verificationGroups,
    recentPendingRows,
    rangeBookings,
    upcomingAppointmentsCount,
    upcomingList,
    paidOrders,
    refundAgg,
    settledPayoutAgg,
    recentHistoryRows,
    recentOrders,
    recentReviews,
    activeRule,
  ] = await Promise.all([
    prisma.user.count({ where: { role: "DOCTOR" } }),
    prisma.verificationRequest.groupBy({
      by: ["status"],
      where: { module: "DOCTORS" },
      _count: true,
    }),
    prisma.verificationRequest.findMany({
      where: { module: "DOCTORS", status: "PENDING_REVIEW" },
      include: {
        user: { include: { doctorProfile: true } },
        documents: { select: { id: true, kind: true } },
      },
      orderBy: { updatedAt: "desc" },
      take: 5,
    }),
    prisma.booking.findMany({
      where: { module: "DOCTORS", ...bookingDateFilter },
      select: { id: true, status: true, mode: true, startsAt: true, amountMinor: true },
      orderBy: { startsAt: "asc" },
    }),
    prisma.booking.count({
      where: {
        module: "DOCTORS",
        status: { in: ["PENDING", "PENDING_PAYMENT", "CONFIRMED", "IN_PROGRESS"] },
        startsAt: { gte: now },
      },
    }),
    prisma.booking.findMany({
      where: {
        module: "DOCTORS",
        status: { in: ["PENDING", "PENDING_PAYMENT", "CONFIRMED", "IN_PROGRESS"] },
        startsAt: { gte: now },
      },
      include: {
        provider: { select: { name: true, doctorProfile: { select: { specialization: true } } } },
        member: { select: { name: true } },
      },
      orderBy: { startsAt: "asc" },
      take: 5,
    }),
    prisma.paymentOrder.findMany({
      where: { module: "DOCTORS", status: "PAID", ...paymentDateFilter },
      include: { commission: true },
    }),
    prisma.refund.aggregate({
      where: {
        order: { module: "DOCTORS", ...paymentDateFilter },
        status: { in: ["PAID", "REFUNDED"] },
      },
      _sum: { amountMinor: true },
    }),
    prisma.payout.aggregate({
      where: {
        status: { in: ["PAID"] },
        providerId: {
          in: (await prisma.user.findMany({ where: { role: "DOCTOR" }, select: { id: true } })).map((u) => u.id),
        },
      },
      _sum: { amountMinor: true },
    }),
    prisma.verificationHistory.findMany({
      where: { request: { module: "DOCTORS" } },
      include: {
        request: { include: { user: { select: { id: true, name: true } } } },
      },
      orderBy: { createdAt: "desc" },
      take: 6,
    }),
    prisma.paymentOrder.findMany({
      where: { module: "DOCTORS", ...paymentDateFilter },
      include: {
        commission: true,
        booking: { include: { provider: { select: { name: true } } } },
      },
      orderBy: { createdAt: "desc" },
      take: 5,
    }),
    prisma.review.findMany({
      where: { module: "DOCTORS" },
      include: {
        subject: { select: { name: true } },
        author: { select: { name: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 5,
    }),
    resolveCommissionForOrder(prisma, { module: "DOCTORS", amountMinor: 100000 }),
  ]);

  const statusCountMap = Object.fromEntries(verificationGroups.map((g) => [g.status, g._count]));
  const verified = statusCountMap.APPROVED || 0;
  const pending = statusCountMap.PENDING_REVIEW || 0;
  const changesRequested = statusCountMap.CHANGES_REQUESTED || 0;
  const rejected = statusCountMap.REJECTED || 0;
  const suspended = statusCountMap.SUSPENDED || 0;
  const draftOrIncomplete = (statusCountMap.DRAFT || 0) + (statusCountMap.INCOMPLETE || 0);

  const distTotal = Math.max(1, pending + verified + changesRequested + rejected + suspended);
  const verificationDistribution = [
    {
      status: "APPROVED",
      label: "Verified",
      count: verified,
      percent: Math.round((verified / distTotal) * 100),
      color: "#16A34A",
      href: "/admin/verified-doctors",
    },
    {
      status: "PENDING_REVIEW",
      label: "Pending Review",
      count: pending,
      percent: Math.round((pending / distTotal) * 100),
      color: "#D97706",
      href: "/admin/pending-doctors",
    },
    {
      status: "CHANGES_REQUESTED",
      label: "Changes Requested",
      count: changesRequested,
      percent: Math.round((changesRequested / distTotal) * 100),
      color: "#2563EB",
      href: "/admin/changes-requested-doctors",
    },
    {
      status: "REJECTED",
      label: "Rejected",
      count: rejected,
      percent: Math.round((rejected / distTotal) * 100),
      color: "#E11D48",
      href: "/admin/rejected-doctors",
    },
    {
      status: "SUSPENDED",
      label: "Suspended",
      count: suspended,
      percent: Math.round((suspended / distTotal) * 100),
      color: "#475569",
      href: "/admin/suspended-doctors",
    },
  ];

  let pendingCount = 0;
  let confirmedCount = 0;
  let inProgressCount = 0;
  let completedCount = 0;
  let cancelledCount = 0;
  const modeCounter = new Map<string, number>();
  const statusCounter = new Map<string, number>();
  const dayMap = new Map<string, { total: number; completed: number }>();

  for (const b of rangeBookings) {
    if (b.status === "PENDING" || b.status === "PENDING_PAYMENT") pendingCount += 1;
    else if (b.status === "CONFIRMED") confirmedCount += 1;
    else if (b.status === "IN_PROGRESS") inProgressCount += 1;
    else if (b.status === "COMPLETED") completedCount += 1;
    else if (["CANCELLED", "REJECTED", "NO_SHOW", "REFUNDED"].includes(b.status)) cancelledCount += 1;

    const modeKey = b.mode || "ONLINE";
    modeCounter.set(modeKey, (modeCounter.get(modeKey) || 0) + 1);
    statusCounter.set(b.status, (statusCounter.get(b.status) || 0) + 1);

    const dateKey = b.startsAt.toISOString().slice(0, 10);
    const prev = dayMap.get(dateKey) || { total: 0, completed: 0 };
    prev.total += 1;
    if (b.status === "COMPLETED") prev.completed += 1;
    dayMap.set(dateKey, prev);
  }

  const totalRange = Math.max(1, rangeBookings.length);
  const modeDistribution = Array.from(modeCounter.entries()).map(([mode, count]) => ({
    mode,
    label: CONSULTATION_MODE_LABELS[mode] || mode.replaceAll("_", " "),
    count,
    percent: Math.round((count / totalRange) * 100),
  }));

  const statusDistribution = Array.from(statusCounter.entries()).map(([status, count]) => ({
    status,
    label: DOCTOR_APPOINTMENT_STATUS_META[status]?.label || status,
    count,
  }));

  const activitySeries = Array.from(dayMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-14)
    .map(([date, val]) => ({
      date,
      label: new Date(`${date}T00:00:00Z`).toLocaleDateString("en-IN", { day: "2-digit", month: "short" }),
      total: val.total,
      completed: val.completed,
    }));

  let grossPaidMinor = 0;
  let platformCommissionMinor = 0;
  let doctorShareMinor = 0;
  let sandboxGrossMinor = 0;
  let liveGrossMinor = 0;

  for (const ord of paidOrders) {
    grossPaidMinor += ord.amountMinor;
    if (ord.provider === "RAZORPAY") liveGrossMinor += ord.amountMinor;
    else sandboxGrossMinor += ord.amountMinor;

    const fee = ord.appliedCommissionMinor ?? ord.commission?.amountMinor ?? 0;
    const share = ord.appliedProviderShareMinor ?? Math.max(0, ord.amountMinor - fee);
    platformCommissionMinor += fee;
    doctorShareMinor += share;
  }

  // Enrich actor names cleanly
  const actorIds = Array.from(new Set(recentHistoryRows.map((h) => h.actorId)));
  const actors = actorIds.length
    ? await prisma.user.findMany({ where: { id: { in: actorIds } }, select: { id: true, name: true } })
    : [];
  const actorMap = new Map(actors.map((a) => [a.id, a.name]));

  return {
    generatedAt: new Date().toISOString(),
    range,
    rangeLabel: label,
    verificationCounts: {
      registeredTotal,
      verified,
      pending,
      changesRequested,
      rejected,
      suspended,
      draftOrIncomplete,
    },
    verificationDistribution,
    consultationStats: {
      totalInRange: rangeBookings.length,
      upcomingTotal: upcomingAppointmentsCount,
      pendingCount,
      confirmedCount,
      inProgressCount,
      completedCount,
      cancelledCount,
    },
    modeDistribution,
    statusDistribution,
    activitySeries,
    financialSummary: {
      grossPaidMinor,
      platformCommissionMinor,
      doctorShareMinor,
      refundedMinor: refundAgg._sum?.amountMinor || 0,
      sandboxGrossMinor,
      liveGrossMinor,
      paidOrdersCount: paidOrders.length,
      settledPayoutsMinor: settledPayoutAgg._sum?.amountMinor || 0,
    },
    activeCommissionRule: {
      rateBps: activeRule.rateBps,
      percentLabel: bpsToPercentLabel(activeRule.rateBps),
      version: activeRule.version ?? 1,
      effectiveFrom: new Date().toISOString(),
    },
    recentPending: recentPendingRows.map((row) => {
      const readiness = assessDoctorVerificationReadiness(row.user.doctorProfile, row.documents, row.status);
      return {
        requestId: row.id,
        userId: row.userId,
        name: row.user.name,
        email: row.user.email,
        isDemo: row.user.isDemo,
        specialization: row.user.doctorProfile?.specialization || "Not specified",
        city: row.user.doctorProfile?.city || "Not specified",
        docCount: row.documents.length,
        submittedAt: (row.submittedAt || row.updatedAt).toISOString(),
        canApprove: readiness.canApprove,
      };
    }),
    upcomingAppointments: upcomingList.map((b) => ({
      id: b.id,
      doctorName: b.provider.name,
      specialization: b.provider.doctorProfile?.specialization || "Consultation",
      memberName: b.member.name,
      startsAt: b.startsAt.toISOString(),
      mode: b.mode || "ONLINE",
      status: b.status,
      amountMinor: b.amountMinor,
    })),
    recentDecisions: recentHistoryRows.map((h) => ({
      id: h.id,
      requestId: h.requestId,
      doctorUserId: h.request.user.id,
      doctorName: h.request.user.name,
      fromStatus: h.fromStatus,
      toStatus: h.toStatus,
      actorName: actorMap.get(h.actorId) || "Administrator",
      note: h.note,
      createdAt: h.createdAt.toISOString(),
    })),
    recentTransactions: recentOrders.map((o) => ({
      id: o.id,
      doctorName: o.booking?.provider.name || "Doctor Consultation",
      amountMinor: o.amountMinor,
      commissionMinor: o.appliedCommissionMinor ?? o.commission?.amountMinor ?? 0,
      status: o.status,
      provider: o.provider,
      createdAt: o.createdAt.toISOString(),
    })),
    recentReviews: recentReviews.map((r) => ({
      id: r.id,
      doctorName: r.subject.name,
      authorName: r.author.name,
      rating: r.rating,
      comment: r.comment,
      isDemo: r.isDemo,
      createdAt: r.createdAt.toISOString(),
    })),
  };
}

export async function queryDoctorVerificationQueue(
  search: URLSearchParams,
  forcedStatus?: VerificationStatus,
): Promise<DoctorQueuePayload> {
  const { requestedPage, pageSize } = normalizePaging(search, 25);
  const statusFilter = forcedStatus || ((search.get("status") || "PENDING_REVIEW") as VerificationStatus);
  const q = search.get("q")?.trim() || "";
  const specialization = search.get("specialization")?.trim() || "ALL";
  const city = search.get("city")?.trim() || "ALL";
  const documentStatus = search.get("documentStatus") || "ALL";
  const practitionerType = search.get("practitionerType") || "ALL";
  const dateFrom = search.get("dateFrom");
  const dateTo = search.get("dateTo");
  const sort = search.get("sort") || "updated_desc";

  const [
    pendingCount,
    approvedCount,
    changesCount,
    rejectedCount,
    suspendedCount,
    totalCount,
    allDoctorProfiles,
  ] = await Promise.all([
    prisma.verificationRequest.count({ where: { module: "DOCTORS", status: "PENDING_REVIEW" } }),
    prisma.verificationRequest.count({ where: { module: "DOCTORS", status: "APPROVED" } }),
    prisma.verificationRequest.count({ where: { module: "DOCTORS", status: "CHANGES_REQUESTED" } }),
    prisma.verificationRequest.count({ where: { module: "DOCTORS", status: "REJECTED" } }),
    prisma.verificationRequest.count({ where: { module: "DOCTORS", status: "SUSPENDED" } }),
    prisma.verificationRequest.count({ where: { module: "DOCTORS" } }),
    prisma.doctorProfile.findMany({
      select: { specialization: true, city: true },
    }),
  ]);

  const specializations = Array.from(
    new Set(allDoctorProfiles.map((d) => d.specialization.trim()).filter(Boolean)),
  ).sort((a, b) => a.localeCompare(b));
  const cities = Array.from(
    new Set(allDoctorProfiles.map((d) => d.city.trim()).filter(Boolean)),
  ).sort((a, b) => a.localeCompare(b));

  const dateBounds = parseDateBounds(dateFrom, dateTo);
  const where: Prisma.VerificationRequestWhereInput = {
    module: "DOCTORS",
    ...(statusFilter !== ("ALL" as string) ? { status: statusFilter } : {}),
    ...(dateBounds ? { updatedAt: dateBounds } : {}),
    ...(documentStatus === "MISSING" ? { documents: { none: {} } } : {}),
    ...(documentStatus === "HAS_DOCS" ? { documents: { some: {} } } : {}),
    user: {
      ...(practitionerType === "DEMO" ? { isDemo: true } : {}),
      ...(practitionerType === "REAL" ? { isDemo: false } : {}),
      ...(specialization !== "ALL" || city !== "ALL"
        ? {
            doctorProfile: {
              ...(specialization !== "ALL" ? { specialization: { equals: specialization, mode: "insensitive" } } : {}),
              ...(city !== "ALL" ? { city: { equals: city, mode: "insensitive" } } : {}),
            },
          }
        : {}),
      ...(q
        ? {
            OR: [
              { name: { contains: q, mode: "insensitive" } },
              { email: { contains: q, mode: "insensitive" } },
              { doctorProfile: { registrationNumber: { contains: q, mode: "insensitive" } } },
              { doctorProfile: { specialization: { contains: q, mode: "insensitive" } } },
              { doctorProfile: { city: { contains: q, mode: "insensitive" } } },
              { doctorProfile: { clinicName: { contains: q, mode: "insensitive" } } },
            ],
          }
        : {}),
    },
  };

  let orderBy: Prisma.VerificationRequestOrderByWithRelationInput = { updatedAt: "desc" };
  if (sort === "submitted_desc") orderBy = { submittedAt: "desc" };
  else if (sort === "oldest") orderBy = { updatedAt: "asc" };
  else if (sort === "name_asc") orderBy = { user: { name: "asc" } };
  else if (sort === "name_desc") orderBy = { user: { name: "desc" } };

  const allMatching = await prisma.verificationRequest.findMany({
    where,
    include: {
      user: {
        select: {
          id: true,
          name: true,
          email: true,
          status: true,
          isDemo: true,
          createdAt: true,
          doctorProfile: true,
        },
      },
      reviewer: { select: { id: true, name: true, email: true } },
      documents: { select: { id: true, kind: true } },
      history: { orderBy: { createdAt: "desc" }, take: 1 },
    },
    orderBy,
  });

  // Post-filter document readiness COMPLETE / PARTIAL when needed and sort by experience_desc
  const withReadiness = allMatching.map((row) => ({
    row,
    readiness: assessDoctorVerificationReadiness(row.user.doctorProfile, row.documents, row.status),
  }));

  const docFiltered = withReadiness.filter(({ readiness }) => {
    if (documentStatus === "COMPLETE") return readiness.hasAllRequiredDocs;
    if (documentStatus === "PARTIAL") return readiness.hasUploadedDocuments && !readiness.hasAllRequiredDocs;
    return true;
  });

  if (sort === "experience_desc") {
    docFiltered.sort(
      (a, b) => (b.row.user.doctorProfile?.experienceYears ?? -1) - (a.row.user.doctorProfile?.experienceYears ?? -1),
    );
  }

  const total = docFiltered.length;
  const { page, pageCount, skip, take } = clampPage(total, requestedPage, pageSize);
  const sliced = docFiltered.slice(skip, skip + take);

  const doctorIds = sliced.map(({ row }) => row.userId);
  const historyActorIds = Array.from(
    new Set(sliced.flatMap(({ row }) => (row.history[0]?.actorId ? [row.history[0].actorId] : []))),
  );

  const [bookingGroups, upcomingGroups, reviewGroups, actors] = await Promise.all([
    doctorIds.length
      ? prisma.booking.groupBy({
          by: ["providerId"],
          where: { module: "DOCTORS", providerId: { in: doctorIds } },
          _count: true,
        })
      : Promise.resolve([]),
    doctorIds.length
      ? prisma.booking.groupBy({
          by: ["providerId"],
          where: {
            module: "DOCTORS",
            providerId: { in: doctorIds },
            status: { in: ["PENDING", "PENDING_PAYMENT", "CONFIRMED", "IN_PROGRESS"] },
            startsAt: { gte: new Date() },
          },
          _count: true,
        })
      : Promise.resolve([]),
    doctorIds.length
      ? prisma.review.groupBy({
          by: ["subjectUserId"],
          where: { module: "DOCTORS", subjectUserId: { in: doctorIds } },
          _count: true,
          _avg: { rating: true },
        })
      : Promise.resolve([]),
    historyActorIds.length
      ? prisma.user.findMany({ where: { id: { in: historyActorIds } }, select: { id: true, name: true } })
      : Promise.resolve([]),
  ]);

  const consultCountMap = new Map(bookingGroups.map((b) => [b.providerId, b._count]));
  const upcomingCountMap = new Map(upcomingGroups.map((b) => [b.providerId, b._count]));
  const reviewMap = new Map(
    reviewGroups.map((r) => [r.subjectUserId, { count: r._count, avg: r._avg.rating ? Number(r._avg.rating.toFixed(1)) : null }]),
  );
  const actorMap = new Map(actors.map((a) => [a.id, a.name]));

  return {
    generatedAt: new Date().toISOString(),
    statusFilter,
    summaryCounts: {
      pending: pendingCount,
      approved: approvedCount,
      changesRequested: changesCount,
      rejected: rejectedCount,
      suspended: suspendedCount,
      total: totalCount,
    },
    facets: {
      specializations,
      cities,
    },
    items: sliced.map(({ row, readiness }) => {
      const pd = sanitizeDoctorPd(row.user.doctorProfile?.professionalData);
      const revStats = reviewMap.get(row.userId);
      const lastH = row.history[0] || null;
      return {
        requestId: row.id,
        userId: row.userId,
        status: row.status,
        submittedAt: row.submittedAt?.toISOString() ?? null,
        reviewedAt: row.reviewedAt?.toISOString() ?? null,
        updatedAt: row.updatedAt.toISOString(),
        reviewNote: row.reviewNote,
        reviewer: row.reviewer,
        user: {
          id: row.user.id,
          name: row.user.name,
          email: row.user.email,
          status: row.user.status,
          isDemo: row.user.isDemo,
          createdAt: row.user.createdAt.toISOString(),
        },
        profile: row.user.doctorProfile
          ? {
              specialization: row.user.doctorProfile.specialization,
              qualifications: row.user.doctorProfile.qualifications,
              registrationNumber: row.user.doctorProfile.registrationNumber,
              experienceYears: row.user.doctorProfile.experienceYears,
              clinicName: row.user.doctorProfile.clinicName,
              city: row.user.doctorProfile.city,
              modes: row.user.doctorProfile.modes,
              feeInPersonMinor: row.user.doctorProfile.feeInPersonMinor,
              feeOnlineMinor: row.user.doctorProfile.feeOnlineMinor,
              avatarFileId: pd?.personal?.avatarFileId || null,
            }
          : null,
        docCount: row.documents.length,
        readiness,
        metrics: {
          consultationCount: consultCountMap.get(row.userId) || 0,
          upcomingCount: upcomingCountMap.get(row.userId) || 0,
          averageRating: revStats?.avg ?? null,
          reviewCount: revStats?.count ?? 0,
        },
        lastTransition: lastH
          ? {
              fromStatus: lastH.fromStatus,
              toStatus: lastH.toStatus,
              actorName: actorMap.get(lastH.actorId) || row.reviewer?.name || "System / Applicant",
              note: lastH.note,
              createdAt: lastH.createdAt.toISOString(),
            }
          : null,
      };
    }),
    pagination: { page, pageSize, total, pageCount },
  };
}

export async function getDoctorApplicationDetail(userId: string): Promise<DoctorApplicationDetailPayload | null> {
  const row = await prisma.verificationRequest.findUnique({
    where: { userId_module: { userId, module: "DOCTORS" } },
    include: {
      user: {
        select: {
          id: true,
          name: true,
          email: true,
          phone: true,
          status: true,
          emailVerified: true,
          isDemo: true,
          createdAt: true,
          doctorProfile: true,
        },
      },
      reviewer: { select: { id: true, name: true, email: true } },
      documents: { include: { file: true }, orderBy: { createdAt: "desc" } },
      history: { orderBy: { createdAt: "desc" } },
    },
  });

  if (!row) return null;

  const [actorUsers, totalAppts, upcomingAppts, completedAppts, reviewAgg] = await Promise.all([
    row.history.length
      ? prisma.user.findMany({
          where: { id: { in: Array.from(new Set(row.history.map((h) => h.actorId))) } },
          select: { id: true, name: true, role: true },
        })
      : Promise.resolve([]),
    prisma.booking.count({ where: { module: "DOCTORS", providerId: userId } }),
    prisma.booking.count({
      where: {
        module: "DOCTORS",
        providerId: userId,
        status: { in: ["PENDING", "PENDING_PAYMENT", "CONFIRMED", "IN_PROGRESS"] },
        startsAt: { gte: new Date() },
      },
    }),
    prisma.booking.count({ where: { module: "DOCTORS", providerId: userId, status: "COMPLETED" } }),
    prisma.review.aggregate({
      where: { module: "DOCTORS", subjectUserId: userId },
      _count: true,
      _avg: { rating: true },
    }),
  ]);

  const actorMap = new Map(actorUsers.map((a) => [a.id, a]));
  const profile = row.user.doctorProfile;
  const pd = sanitizeDoctorPd(profile?.professionalData);
  const readiness = assessDoctorVerificationReadiness(profile, row.documents, row.status);

  return {
    generatedAt: new Date().toISOString(),
    requestId: row.id,
    status: row.status,
    submittedAt: row.submittedAt?.toISOString() ?? null,
    reviewedAt: row.reviewedAt?.toISOString() ?? null,
    updatedAt: row.updatedAt.toISOString(),
    createdAt: row.createdAt.toISOString(),
    reviewNote: row.reviewNote,
    reviewer: row.reviewer,
    user: {
      id: row.user.id,
      name: row.user.name,
      email: row.user.email,
      maskedPhone: maskPhone(row.user.phone),
      status: row.user.status,
      emailVerified: row.user.emailVerified,
      isDemo: row.user.isDemo,
      createdAt: row.user.createdAt.toISOString(),
    },
    profile: profile
      ? {
          id: profile.id,
          specialization: profile.specialization,
          qualifications: profile.qualifications,
          registrationNumber: profile.registrationNumber,
          experienceYears: profile.experienceYears,
          clinicName: profile.clinicName,
          clinicAddress: profile.clinicAddress,
          city: profile.city,
          bio: profile.bio,
          feeInPersonMinor: profile.feeInPersonMinor,
          feeOnlineMinor: profile.feeOnlineMinor,
          modes: profile.modes,
          isDemo: profile.isDemo,
          professionalData: pd,
        }
      : null,
    documents: row.documents.map((doc) => ({
      id: doc.id,
      kind: doc.kind,
      createdAt: doc.createdAt.toISOString(),
      fileId: doc.fileId,
      fileName: doc.file.fileName,
      mimeType: doc.file.mimeType,
      sizeBytes: doc.file.sizeBytes,
      isPdf: doc.file.mimeType === "application/pdf",
      isImage: doc.file.mimeType.startsWith("image/"),
    })),
    history: row.history.map((h) => {
      const actor = actorMap.get(h.actorId);
      return {
        id: h.id,
        fromStatus: h.fromStatus,
        toStatus: h.toStatus,
        actorId: h.actorId,
        actorName: actor?.name || "System",
        actorRole: actor?.role || "SYSTEM",
        note: h.note,
        createdAt: h.createdAt.toISOString(),
      };
    }),
    readiness,
    practiceMetrics: {
      totalAppointments: totalAppts,
      upcomingAppointments: upcomingAppts,
      completedAppointments: completedAppts,
      reviewCount: reviewAgg._count,
      averageRating: reviewAgg._avg.rating ? Number(reviewAgg._avg.rating.toFixed(1)) : null,
    },
  };
}

export async function reviewDoctorVerificationDecision(input: {
  actorId: string;
  requestId: string;
  decision: "APPROVED" | "CHANGES_REQUESTED" | "REJECTED" | "SUSPENDED";
  reason?: string;
  sections?: string[];
}) {
  const existing = await prisma.verificationRequest.findUnique({
    where: { id: input.requestId },
    select: { id: true, module: true, userId: true },
  });
  if (!existing || existing.module !== "DOCTORS") {
    throw new AppError("Doctor verification request not found.", 404, "NOT_FOUND");
  }

  const trimmedReason = input.reason?.trim() || "";
  if (input.decision !== "APPROVED" && trimmedReason.length < 5) {
    throw new AppError("Enter a clear administrative reason (minimum 5 characters).", 400, "REASON_REQUIRED");
  }

  const sectionPrefix =
    input.decision === "CHANGES_REQUESTED" && input.sections && input.sections.length > 0
      ? `[Sections: ${input.sections.join(", ")}] `
      : "";
  const fullNote = `${sectionPrefix}${trimmedReason || "Verified medical credentials and approved for clinical practice."}`;

  await reviewVerification({
    actorId: input.actorId,
    requestId: input.requestId,
    decision: input.decision,
    note: fullNote,
  });

  const detail = await getDoctorApplicationDetail(existing.userId);
  const pendingDoctors = await prisma.verificationRequest.count({
    where: { module: "DOCTORS", status: "PENDING_REVIEW" },
  });

  return { detail, pendingDoctors };
}

export async function sendDoctorResubmissionReminder(actorId: string, userId: string) {
  const req = await prisma.verificationRequest.findUnique({
    where: { userId_module: { userId, module: "DOCTORS" } },
    include: { user: true },
  });
  if (!req || req.status !== "CHANGES_REQUESTED") {
    throw new AppError(
      "Reminders are only available for doctors with pending requested corrections.",
      409,
      "INVALID_STATE",
    );
  }

  const displayName = req.user.name.replace(/^dr\.?\s+/i, "").trim() || req.user.name;
  const emailContent = renderBrandedEmail({
    subject: "Reminder — Complete Requested Corrections on Your Doctor Application",
    moduleName: "Women Doctors",
    heading: "Resubmission Reminder",
    subHeading: "Your medical verification review awaits your updates",
    greeting: `Dear Dr. ${displayName},`,
    statusLabel: "CHANGES REQUESTED",
    statusTone: "warning",
    paragraphs: [
      "This is a reminder that our verification team requested updates to your doctor onboarding application.",
      req.reviewNote
        ? `Previous Review Feedback: ${req.reviewNote}`
        : "Please inspect the flagged profile items in your Doctor Portal and resubmit for final review.",
    ],
    ctaLabel: "Complete Profile Updates",
    ctaUrl: `${resolveAppOrigin()}/doctors/profile-completion`,
  });

  await sendEmail({
    to: req.user.email,
    subject: emailContent.subject,
    body: emailContent.text,
    html: emailContent.html,
    attachments: [emailContent.attachment],
  }).catch((err) => console.error("Doctor reminder email failed:", err));

  await notify({
    userId: req.userId,
    type: "CHANGES_REQUESTED",
    title: "Reminder: Update & resubmit doctor profile",
    body: req.reviewNote?.slice(0, 180) || "Requested corrections remain pending on your application.",
    href: "/doctors/profile-completion",
    email: false,
  });

  await audit({
    actorId,
    action: "DOCTOR_RESUBMISSION_REMINDER",
    resourceType: "VerificationRequest",
    resourceId: req.id,
    reason: "Administrator sent resubmission reminder.",
  });

  return { reminded: true, sentTo: req.user.email };
}

export async function queryDoctorAppointments(search: URLSearchParams): Promise<DoctorAppointmentsPayload> {
  const { requestedPage, pageSize } = normalizePaging(search, 25);
  const q = search.get("q")?.trim() || "";
  const specialization = search.get("specialization") || "ALL";
  const status = search.get("status") || "ALL";
  const mode = search.get("mode") || "ALL";
  const paymentStatus = search.get("paymentStatus") || "ALL";
  const dateFrom = search.get("dateFrom");
  const dateTo = search.get("dateTo");
  const sort = search.get("sort") || "starts_desc";

  const now = new Date();
  const [totalAll, upcomingCount, statusGroups, specs] = await Promise.all([
    prisma.booking.count({ where: { module: "DOCTORS" } }),
    prisma.booking.count({
      where: {
        module: "DOCTORS",
        status: { in: ["PENDING", "PENDING_PAYMENT", "CONFIRMED", "IN_PROGRESS"] },
        startsAt: { gte: now },
      },
    }),
    prisma.booking.groupBy({
      by: ["status"],
      where: { module: "DOCTORS" },
      _count: true,
    }),
    prisma.doctorProfile.findMany({ select: { specialization: true } }),
  ]);

  const countMap = Object.fromEntries(statusGroups.map((s) => [s.status, s._count]));
  const dateBounds = parseDateBounds(dateFrom, dateTo);

  const where: Prisma.BookingWhereInput = {
    module: "DOCTORS",
    ...(status !== "ALL" ? { status: status as BookingStatus } : {}),
    ...(mode !== "ALL" ? { mode } : {}),
    ...(dateBounds ? { startsAt: dateBounds } : {}),
    ...(paymentStatus === "NONE"
      ? { paymentOrder: { is: null } }
      : paymentStatus !== "ALL"
        ? { paymentOrder: { is: { status: paymentStatus as PaymentStatus } } }
        : {}),
    ...(specialization !== "ALL"
      ? { provider: { doctorProfile: { specialization: { equals: specialization, mode: "insensitive" } } } }
      : {}),
    ...(q
      ? {
          OR: [
            { id: { contains: q, mode: "insensitive" } },
            { provider: { name: { contains: q, mode: "insensitive" } } },
            { provider: { email: { contains: q, mode: "insensitive" } } },
            { member: { name: { contains: q, mode: "insensitive" } } },
            { provider: { doctorProfile: { specialization: { contains: q, mode: "insensitive" } } } },
          ],
        }
      : {}),
  };

  let orderBy: Prisma.BookingOrderByWithRelationInput = { startsAt: "desc" };
  if (sort === "starts_asc") orderBy = { startsAt: "asc" };
  else if (sort === "created_desc") orderBy = { createdAt: "desc" };
  else if (sort === "amount_desc") orderBy = { amountMinor: "desc" };

  const total = await prisma.booking.count({ where });
  const { page, pageCount, skip, take } = clampPage(total, requestedPage, pageSize);

  const rows = await prisma.booking.findMany({
    where,
    select: {
      id: true,
      startsAt: true,
      endsAt: true,
      mode: true,
      status: true,
      amountMinor: true,
      cancelReason: true,
      createdAt: true,
      provider: {
        select: {
          id: true,
          name: true,
          email: true,
          isDemo: true,
          doctorProfile: { select: { specialization: true, city: true } },
        },
      },
      member: { select: { id: true, name: true, isDemo: true } },
      paymentOrder: {
        select: { id: true, status: true, provider: true, amountMinor: true, paidAt: true },
      },
    },
    orderBy,
    skip,
    take,
  });

  return {
    generatedAt: new Date().toISOString(),
    stats: {
      total: totalAll,
      upcoming: upcomingCount,
      pending: (countMap.PENDING || 0) + (countMap.PENDING_PAYMENT || 0),
      confirmed: countMap.CONFIRMED || 0,
      inProgress: countMap.IN_PROGRESS || 0,
      completed: countMap.COMPLETED || 0,
      cancelled: (countMap.CANCELLED || 0) + (countMap.REJECTED || 0) + (countMap.NO_SHOW || 0) + (countMap.REFUNDED || 0),
    },
    facets: {
      specializations: Array.from(new Set(specs.map((s) => s.specialization.trim()).filter(Boolean))).sort((a, b) =>
        a.localeCompare(b),
      ),
    },
    items: rows.map((row) => ({
      id: row.id,
      referenceCode: `APT-${row.id.slice(-8).toUpperCase()}`,
      doctorId: row.provider.id,
      doctorName: row.provider.name,
      doctorEmail: row.provider.email,
      specialization: row.provider.doctorProfile?.specialization || "Consultation",
      doctorCity: row.provider.doctorProfile?.city || "—",
      doctorIsDemo: row.provider.isDemo,
      memberId: row.member.id,
      memberName: row.member.name,
      memberIsDemo: row.member.isDemo,
      startsAt: row.startsAt.toISOString(),
      endsAt: row.endsAt.toISOString(),
      mode: row.mode || "ONLINE",
      status: row.status,
      amountMinor: row.amountMinor,
      cancelReason: row.cancelReason,
      createdAt: row.createdAt.toISOString(),
      paymentOrder: row.paymentOrder
        ? {
            id: row.paymentOrder.id,
            status: row.paymentOrder.status,
            provider: row.paymentOrder.provider,
            amountMinor: row.paymentOrder.amountMinor,
            paidAt: row.paymentOrder.paidAt?.toISOString() ?? null,
          }
        : null,
    })),
    pagination: { page, pageSize, total, pageCount },
  };
}

export async function getDoctorAppointmentDetail(bookingId: string): Promise<DoctorAppointmentDetailPayload> {
  const row = await prisma.booking.findFirst({
    where: { id: bookingId, module: "DOCTORS" },
    select: {
      id: true,
      status: true,
      mode: true,
      startsAt: true,
      endsAt: true,
      createdAt: true,
      cancelReason: true,
      proposedStartsAt: true,
      proposedEndsAt: true,
      provider: {
        select: {
          id: true,
          name: true,
          email: true,
          isDemo: true,
          doctorProfile: {
            select: {
              specialization: true,
              registrationNumber: true,
              clinicName: true,
              city: true,
            },
          },
        },
      },
      member: { select: { id: true, name: true, isDemo: true } },
      paymentOrder: {
        include: {
          commission: true,
          refunds: true,
        },
      },
    },
  });

  if (!row) throw new AppError("Doctor appointment not found.", 404, "NOT_FOUND");

  let paymentSummary: DoctorAppointmentDetailPayload["payment"] = null;
  if (row.paymentOrder) {
    const ord = row.paymentOrder;
    const rateBps = ord.appliedCommissionRateBps ?? ord.commission?.rateBps ?? 1000;
    const commissionMinor = ord.appliedCommissionMinor ?? ord.commission?.amountMinor ?? 0;
    const providerShareMinor = ord.appliedProviderShareMinor ?? Math.max(0, ord.amountMinor - commissionMinor);
    const refundedMinor = ord.refunds
      .filter((r) => r.status === "PAID" || r.status === "REFUNDED")
      .reduce((acc, r) => acc + r.amountMinor, 0);

    paymentSummary = {
      id: ord.id,
      status: ord.status,
      provider: ord.provider,
      providerOrderId: ord.providerOrderId,
      providerPaymentId: ord.providerPaymentId,
      amountMinor: ord.amountMinor,
      rateBps,
      commissionMinor,
      providerShareMinor,
      refundedMinor,
      paidAt: ord.paidAt?.toISOString() ?? null,
      commissionSnapshotAt: ord.commissionSnapshotAt?.toISOString() ?? null,
    };
  }

  return {
    id: row.id,
    referenceCode: `APT-${row.id.slice(-8).toUpperCase()}`,
    status: row.status,
    mode: row.mode || "ONLINE",
    startsAt: row.startsAt.toISOString(),
    endsAt: row.endsAt.toISOString(),
    createdAt: row.createdAt.toISOString(),
    cancelReason: row.cancelReason,
    proposedStartsAt: row.proposedStartsAt?.toISOString() ?? null,
    proposedEndsAt: row.proposedEndsAt?.toISOString() ?? null,
    doctor: {
      id: row.provider.id,
      name: row.provider.name,
      email: row.provider.email,
      specialization: row.provider.doctorProfile?.specialization || "Consultation",
      registrationNumber: row.provider.doctorProfile?.registrationNumber || "Not recorded",
      clinicName: row.provider.doctorProfile?.clinicName || "—",
      city: row.provider.doctorProfile?.city || "—",
      isDemo: row.provider.isDemo,
    },
    member: {
      id: row.member.id,
      name: row.member.name,
      isDemo: row.member.isDemo,
    },
    payment: paymentSummary,
    privacyNotice:
      "Patient clinical notes, written prescriptions, and doctor-patient chat transcripts are end-to-end confidential and withheld from administrative views.",
  };
}

export async function queryDoctorCommissions(search: URLSearchParams): Promise<DoctorCommissionsPayload> {
  const { requestedPage, pageSize } = normalizePaging(search, 25);
  const q = search.get("q")?.trim() || "";
  const paymentStatus = search.get("paymentStatus") || "ALL";
  const environment = search.get("environment") || "ALL";
  const dateFrom = search.get("dateFrom");
  const dateTo = search.get("dateTo");
  const sort = search.get("sort") || "created_desc";

  const dateBounds = parseDateBounds(dateFrom, dateTo);
  const isFiltered = Boolean(
    q || paymentStatus !== "ALL" || environment !== "ALL" || dateFrom || dateTo,
  );

  const where: Prisma.PaymentOrderWhereInput = {
    module: "DOCTORS",
    ...(paymentStatus !== "ALL" ? { status: paymentStatus as PaymentStatus } : {}),
    ...(environment === "SANDBOX" || environment === "RAZORPAY"
      ? { provider: environment as PaymentProvider }
      : {}),
    ...(dateBounds ? { createdAt: dateBounds } : {}),
    ...(q
      ? {
          OR: [
            { id: { contains: q, mode: "insensitive" } },
            { providerPaymentId: { contains: q, mode: "insensitive" } },
            { providerOrderId: { contains: q, mode: "insensitive" } },
            { user: { name: { contains: q, mode: "insensitive" } } },
            { booking: { provider: { name: { contains: q, mode: "insensitive" } } } },
          ],
        }
      : {}),
  };

  let orderBy: Prisma.PaymentOrderOrderByWithRelationInput = { createdAt: "desc" };
  if (sort === "created_asc") orderBy = { createdAt: "asc" };
  else if (sort === "amount_desc") orderBy = { amountMinor: "desc" };
  else if (sort === "amount_asc") orderBy = { amountMinor: "asc" };

  const [allMatchingOrders, doctorUsers, activeRule] = await Promise.all([
    prisma.paymentOrder.findMany({
      where,
      include: {
        user: { select: { name: true } },
        booking: {
          select: {
            id: true,
            provider: {
              select: {
                id: true,
                name: true,
                doctorProfile: { select: { specialization: true } },
              },
            },
          },
        },
        commission: true,
        appliedCommissionRule: { select: { version: true } },
        refunds: true,
      },
      orderBy,
    }),
    prisma.user.findMany({ where: { role: "DOCTOR" }, select: { id: true } }),
    resolveCommissionForOrder(prisma, { module: "DOCTORS", amountMinor: 100000 }),
  ]);

  const settledPayoutAgg = await prisma.payout.aggregate({
    where: {
      status: "PAID",
      providerId: { in: doctorUsers.map((u) => u.id) },
    },
    _sum: { amountMinor: true },
  });

  let grossRecordedMinor = 0;
  let platformCommissionMinor = 0;
  let doctorShareMinor = 0;
  let refundedMinor = 0;
  let paidCount = 0;
  let sandboxGrossMinor = 0;
  let sandboxCommissionMinor = 0;
  let liveGrossMinor = 0;
  let liveCommissionMinor = 0;

  const normalizedRows = allMatchingOrders.map((ord) => {
    const rateBps = ord.appliedCommissionRateBps ?? ord.commission?.rateBps ?? 1000;
    const isSettledOrRefunded = ["PAID", "PARTIALLY_REFUNDED", "REFUNDED"].includes(ord.status);
    const breakdown = calculateCommissionBreakdown(ord.amountMinor, rateBps, true);
    const commissionMinor =
      ord.appliedCommissionMinor ?? ord.commission?.amountMinor ?? (isSettledOrRefunded ? breakdown.commissionMinor : 0);
    const doctorShare =
      ord.appliedProviderShareMinor ?? (isSettledOrRefunded ? Math.max(0, ord.amountMinor - commissionMinor) : 0);
    const ordRefundMinor = ord.refunds
      .filter((r) => r.status === "PAID" || r.status === "REFUNDED")
      .reduce((acc, r) => acc + r.amountMinor, 0);

    if (isSettledOrRefunded) {
      grossRecordedMinor += ord.amountMinor;
      platformCommissionMinor += commissionMinor;
      doctorShareMinor += doctorShare;
      paidCount += 1;
      if (ord.provider === "RAZORPAY") {
        liveGrossMinor += ord.amountMinor;
        liveCommissionMinor += commissionMinor;
      } else {
        sandboxGrossMinor += ord.amountMinor;
        sandboxCommissionMinor += commissionMinor;
      }
    }
    refundedMinor += ordRefundMinor;

    return {
      orderId: ord.id,
      referenceCode: `TXN-${ord.id.slice(-8).toUpperCase()}`,
      bookingId: ord.booking?.id ?? null,
      bookingRef: ord.booking?.id ? `APT-${ord.booking.id.slice(-8).toUpperCase()}` : null,
      doctorId: ord.booking?.provider.id || "",
      doctorName: ord.booking?.provider.name || "Doctor Practitioner",
      doctorSpecialization: ord.booking?.provider.doctorProfile?.specialization || "Medical Consultation",
      memberName: ord.user.name,
      createdAt: ord.createdAt.toISOString(),
      paidAt: ord.paidAt?.toISOString() ?? null,
      grossMinor: ord.amountMinor,
      appliedRateBps: rateBps,
      appliedPercentLabel: bpsToPercentLabel(rateBps),
      commissionMinor,
      doctorShareMinor: doctorShare,
      refundedMinor: ordRefundMinor,
      paymentStatus: ord.status,
      provider: ord.provider,
      snapshotVersion: ord.appliedCommissionRule?.version ?? null,
      commissionSnapshotAt: ord.commissionSnapshotAt?.toISOString() ?? null,
    };
  });

  const total = normalizedRows.length;
  const { page, pageCount, skip, take } = clampPage(total, requestedPage, pageSize);

  return {
    generatedAt: new Date().toISOString(),
    isFiltered,
    summary: {
      grossRecordedMinor,
      platformCommissionMinor,
      doctorShareMinor,
      refundedMinor,
      paidCount,
      settledPayoutsMinor: settledPayoutAgg._sum?.amountMinor || 0,
      sandboxGrossMinor,
      sandboxCommissionMinor,
      liveGrossMinor,
      liveCommissionMinor,
    },
    activeRule: {
      rateBps: activeRule.rateBps,
      percentLabel: bpsToPercentLabel(activeRule.rateBps),
      version: activeRule.version ?? 1,
      effectiveFrom: new Date().toISOString(),
    },
    items: normalizedRows.slice(skip, skip + take),
    pagination: { page, pageSize, total, pageCount },
  };
}

export async function exportDoctorCommissionsCsv(adminId: string, search: URLSearchParams): Promise<string> {
  const sp = new URLSearchParams(search);
  sp.set("page", "1");
  sp.set("pageSize", "100");
  const payload = await queryDoctorCommissions(sp);

  const header = [
    "Order ID",
    "Appointment Ref",
    "Doctor",
    "Specialization",
    "Member",
    "Environment",
    "Status",
    "Gross (INR)",
    "Applied Rate (%)",
    "Platform Commission (INR)",
    "Doctor Share (INR)",
    "Refunded (INR)",
    "Created At",
  ];
  const lines = [header.map(escapeCsvCell).join(",")];
  for (const row of payload.items) {
    lines.push(
      [
        row.orderId,
        row.bookingRef || "",
        row.doctorName,
        row.doctorSpecialization,
        row.memberName,
        row.provider,
        row.paymentStatus,
        (row.grossMinor / 100).toFixed(2),
        row.appliedPercentLabel,
        (row.commissionMinor / 100).toFixed(2),
        (row.doctorShareMinor / 100).toFixed(2),
        (row.refundedMinor / 100).toFixed(2),
        row.createdAt,
      ]
        .map(escapeCsvCell)
        .join(","),
    );
  }

  await audit({
    actorId: adminId,
    action: "DOCTOR_COMMISSIONS_EXPORT_CSV",
    resourceType: "PaymentOrder",
    reason: `Exported ${payload.items.length} Doctor commission transaction rows.`,
  });

  return lines.join("\r\n");
}

export async function queryDoctorReviews(search: URLSearchParams): Promise<DoctorReviewsPayload> {
  const { requestedPage, pageSize } = normalizePaging(search, 25);
  const q = search.get("q")?.trim() || "";
  const ratingFilter = search.get("rating") || "ALL";
  const dateFrom = search.get("dateFrom");
  const dateTo = search.get("dateTo");
  const sort = search.get("sort") || "newest";

  const [allModuleReviews, starGroups] = await Promise.all([
    prisma.review.findMany({
      where: { module: "DOCTORS" },
      select: { rating: true, isDemo: true },
    }),
    prisma.review.groupBy({
      by: ["rating"],
      where: { module: "DOCTORS" },
      _count: true,
    }),
  ]);

  const totalReviews = allModuleReviews.length;
  const fiveStarCount = allModuleReviews.filter((r) => r.rating === 5).length;
  const lowRatedCount = allModuleReviews.filter((r) => r.rating <= 2).length;
  const demoCount = allModuleReviews.filter((r) => r.isDemo).length;
  const averageRating =
    totalReviews > 0
      ? Number((allModuleReviews.reduce((s, r) => s + r.rating, 0) / totalReviews).toFixed(2))
      : null;

  const starCountMap = new Map(starGroups.map((g) => [g.rating, g._count]));
  const denom = Math.max(1, totalReviews);
  const distribution = [5, 4, 3, 2, 1].map((stars) => {
    const count = starCountMap.get(stars) || 0;
    return { stars, count, percent: Math.round((count / denom) * 100) };
  });

  const dateBounds = parseDateBounds(dateFrom, dateTo);
  const where: Prisma.ReviewWhereInput = {
    module: "DOCTORS",
    ...(dateBounds ? { createdAt: dateBounds } : {}),
    ...(ratingFilter === "LOW"
      ? { rating: { lte: 2 } }
      : ["5", "4", "3", "2", "1"].includes(ratingFilter)
        ? { rating: Number(ratingFilter) }
        : {}),
    ...(q
      ? {
          OR: [
            { subject: { name: { contains: q, mode: "insensitive" } } },
            { author: { name: { contains: q, mode: "insensitive" } } },
            { comment: { contains: q, mode: "insensitive" } },
            { title: { contains: q, mode: "insensitive" } },
          ],
        }
      : {}),
  };

  let orderBy: Prisma.ReviewOrderByWithRelationInput[] = [{ createdAt: "desc" }];
  if (sort === "oldest") orderBy = [{ createdAt: "asc" }];
  else if (sort === "highest") orderBy = [{ rating: "desc" }, { createdAt: "desc" }];
  else if (sort === "lowest") orderBy = [{ rating: "asc" }, { createdAt: "desc" }];

  const total = await prisma.review.count({ where });
  const { page, pageCount, skip, take } = clampPage(total, requestedPage, pageSize);

  const rows = await prisma.review.findMany({
    where,
    include: {
      subject: {
        select: {
          id: true,
          name: true,
          doctorProfile: { select: { specialization: true } },
        },
      },
      author: { select: { name: true } },
      booking: { select: { id: true, startsAt: true, mode: true, status: true } },
    },
    orderBy,
    skip,
    take,
  });

  return {
    generatedAt: new Date().toISOString(),
    summary: {
      totalReviews,
      averageRating,
      fiveStarCount,
      lowRatedCount,
      demoCount,
      realCount: totalReviews - demoCount,
    },
    distribution,
    items: rows.map((r) => ({
      id: r.id,
      doctorId: r.subject.id,
      doctorName: r.subject.name,
      specialization: r.subject.doctorProfile?.specialization || "Medical Consultation",
      authorId: r.authorId,
      authorName: r.author.name,
      rating: r.rating,
      communicationRating: r.communicationRating,
      professionalismRating: r.professionalismRating,
      listeningRating: r.listeningRating,
      experienceRating: r.experienceRating,
      title: r.title,
      comment: r.comment,
      wouldRecommend: r.wouldRecommend,
      doctorReply: r.doctorReply,
      doctorRepliedAt: r.doctorRepliedAt?.toISOString() ?? null,
      isDemo: r.isDemo,
      createdAt: r.createdAt.toISOString(),
      booking: r.booking
        ? {
            id: r.booking.id,
            referenceCode: `APT-${r.booking.id.slice(-8).toUpperCase()}`,
            startsAt: r.booking.startsAt.toISOString(),
            mode: r.booking.mode,
            status: r.booking.status,
          }
        : null,
    })),
    pagination: { page, pageSize, total, pageCount },
  };
}

export { describeAppointmentStatus, describeConsultationMode, describeDoctorVerificationStatus, DOCTOR_APPOINTMENT_STATUS_META, DOCTOR_VERIFICATION_STATUS_META };
