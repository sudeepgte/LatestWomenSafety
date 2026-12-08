import type { PaymentProvider, PaymentStatus, Prisma } from "@prisma/client";
import { AppError } from "@/lib/errors";
import {
  assessLawyerVerificationReadiness,
  type LawyerCommissionRow,
  type LawyerCommissionsPayload,
  type LawyerConsultationRow,
  type LawyerConsultationsPayload,
  type LawyerMatterRow,
  type LawyerMattersPayload,
  type LawyerOverviewPayload,
  type LawyerProfessionalData,
  type LawyerQueuePayload,
  type LawyerQueueRow,
  type LawyerReviewRow,
  type LawyerReviewsPayload,
  type LawyerApplicationDetail,
} from "@/lib/lawyer-admin";
import { bpsToPercentLabel, calculateCommissionBreakdown } from "@/lib/commission";
import { pageMeta, pageParams } from "@/lib/pagination";
import { prisma } from "@/server/database/prisma";
import { renderBrandedEmail, resolveAppOrigin } from "@/server/email/branded-template";
import { invalidateModuleRecord } from "@/server/redis/invalidate";
import { audit } from "@/server/services/audit-service";
import { resolveCommissionForOrder } from "@/server/services/commission-service";
import { sendEmail } from "@/server/services/email-service";
import { notify } from "@/server/services/notification-service";
import { reviewVerification } from "@/server/services/verification-service";

const MATTER_PRIVACY_NOTICE =
  "Privileged legal records restricted: case descriptions, opposing party names, client allegations, legal notes, and matter documents are inaccessible to platform administrators.";

function clampPageSize(raw: string | null): number {
  const n = Number(raw || "10");
  if ([10, 25, 50, 100].includes(n)) return n;
  return 10;
}

function resolveRangeBounds(range: string, startDate?: string, endDate?: string) {
  const now = new Date();
  let start: Date | null = null;
  let end: Date | null = null;

  if (range === "today") {
    start = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
    end = now;
  } else if (range === "7d") {
    start = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    end = now;
  } else if (range === "30d") {
    start = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    end = now;
  } else if (range === "month") {
    start = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
    end = now;
  } else if (range === "custom" && (startDate || endDate)) {
    if (startDate) {
      const parsed = new Date(`${startDate}T00:00:00`);
      if (!Number.isNaN(parsed.getTime())) start = parsed;
    }
    if (endDate) {
      const parsed = new Date(`${endDate}T23:59:59.999`);
      if (!Number.isNaN(parsed.getTime())) end = parsed;
    }
  }
  return { start, end };
}

function sanitizeProfessionalData(raw: unknown): LawyerProfessionalData | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const copy = { ...(raw as Record<string, unknown>) };
  if (copy.payout && typeof copy.payout === "object" && !Array.isArray(copy.payout)) {
    const payoutCopy = { ...(copy.payout as Record<string, unknown>) };
    delete payoutCopy.accountNumberEncrypted;
    copy.payout = payoutCopy;
  }
  return copy as LawyerProfessionalData;
}

function extractLawyerSummaryFields(
  profile: {
    barCouncilId: string;
    city: string;
    practiceAreas: string;
    experienceYears: number;
    modes: string;
    feeMinor: number;
    feeOnlineMinor: number;
    feeInPersonMinor: number;
    isDemo: boolean;
    professionalData: Prisma.JsonValue | null;
  } | null | undefined,
) {
  const pd = sanitizeProfessionalData(profile?.professionalData);
  const stateBarCouncil = pd?.enrollment?.stateBarCouncil?.trim() || "Not Specified";
  const barCouncilId = pd?.enrollment?.enrollmentNumber?.trim() || profile?.barCouncilId || "Pending";
  const city = pd?.office?.city?.trim() || pd?.personal?.city?.trim() || profile?.city || "Not Specified";
  const primaryPracticeArea =
    pd?.practice?.primary?.trim() ||
    profile?.practiceAreas?.split(",")[0]?.trim() ||
    profile?.practiceAreas ||
    "General Practice";
  const practiceAreasList =
    pd?.practice?.areas && pd.practice.areas.length > 0
      ? pd.practice.areas
      : (profile?.practiceAreas || "")
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean);
  const primaryCourts = Array.isArray(pd?.courts?.primaryCourts) ? pd.courts.primaryCourts.filter(Boolean) : [];
  const feeOnlineMinor =
    (profile?.feeOnlineMinor ?? 0) > 0 ? profile!.feeOnlineMinor : profile?.feeMinor ?? 0;
  const feeInPersonMinor =
    (profile?.feeInPersonMinor ?? 0) > 0 ? profile!.feeInPersonMinor : profile?.feeMinor ?? 0;

  return {
    pd,
    stateBarCouncil,
    barCouncilId,
    city,
    primaryPracticeArea,
    practiceAreasList,
    primaryCourts,
    experienceYears: pd?.experience?.totalYears ?? profile?.experienceYears ?? 0,
    modes: pd?.consultation?.modes || profile?.modes || "BOTH",
    feeOnlineMinor,
    feeInPersonMinor,
  };
}

function clientInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "CL";
  if (parts.length === 1) return `${parts[0].slice(0, 2).toUpperCase()}`;
  return `${parts[0][0] ?? ""}${parts[parts.length - 1][0] ?? ""}`.toUpperCase();
}

export async function getLawyerOverview(
  range = "all",
  startDate?: string,
  endDate?: string,
): Promise<LawyerOverviewPayload> {
  const { start, end } = resolveRangeBounds(range, startDate, endDate);
  const bookingRangeFilter: Prisma.DateTimeFilter | undefined =
    start || end ? { ...(start ? { gte: start } : {}), ...(end ? { lte: end } : {}) } : undefined;
  const now = new Date();

  const [
    verificationGroups,
    totalProfiles,
    allBookings,
    inRangeBookingsCount,
    mattersGroups,
    conflictGroups,
    recentMattersRaw,
    paidOrders,
    commissionsAgg,
    reviewsAgg,
    pendingReqs,
    recentHistory,
    commissionRule,
  ] = await Promise.all([
    prisma.verificationRequest.groupBy({
      by: ["status"],
      where: { module: "LAWYERS" },
      _count: { _all: true },
    }),
    prisma.lawyerProfile.count(),
    prisma.booking.findMany({
      where: { module: "LAWYERS" },
      select: { status: true, mode: true, startsAt: true },
    }),
    bookingRangeFilter
      ? prisma.booking.count({ where: { module: "LAWYERS", startsAt: bookingRangeFilter } })
      : prisma.booking.count({ where: { module: "LAWYERS" } }),
    prisma.legalMatter.groupBy({
      by: ["status"],
      _count: { _all: true },
    }),
    prisma.legalMatter.groupBy({
      by: ["conflictStatus"],
      _count: { _all: true },
    }),
    prisma.legalMatter.findMany({
      select: {
        id: true,
        matterNumber: true,
        title: true,
        category: true,
        status: true,
        conflictStatus: true,
        urgency: true,
        jurisdiction: true,
        updatedAt: true,
        lawyerUser: { select: { name: true } },
        clientUser: { select: { name: true } },
      },
      orderBy: { updatedAt: "desc" },
      take: 6,
    }),
    prisma.paymentOrder.findMany({
      where: {
        module: "LAWYERS",
        status: "PAID",
        ...(bookingRangeFilter ? { paidAt: bookingRangeFilter } : {}),
      },
      select: {
        amountMinor: true,
        appliedCommissionMinor: true,
        appliedProviderShareMinor: true,
        provider: true,
      },
    }),
    prisma.commission.aggregate({
      where: {
        module: "LAWYERS",
        ...(bookingRangeFilter ? { createdAt: bookingRangeFilter } : {}),
      },
      _sum: { amountMinor: true },
    }),
    prisma.review.aggregate({
      where: { module: "LAWYERS" },
      _count: { _all: true },
      _avg: { rating: true },
    }),
    prisma.verificationRequest.findMany({
      where: { module: "LAWYERS", status: "PENDING_REVIEW" },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
            lawyerProfile: true,
          },
        },
        documents: { select: { kind: true } },
      },
      orderBy: [{ submittedAt: "asc" }, { createdAt: "asc" }],
      take: 5,
    }),
    prisma.verificationHistory.findMany({
      where: { request: { module: "LAWYERS" } },
      select: {
        id: true,
        requestId: true,
        fromStatus: true,
        toStatus: true,
        note: true,
        createdAt: true,
        request: {
          select: {
            userId: true,
            user: { select: { name: true } },
          },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 8,
    }),
    resolveCommissionForOrder(prisma, {
      module: "LAWYERS",
      amountMinor: 10000,
    }),
  ]);

  const statusMap: Record<string, number> = {};
  for (const row of verificationGroups) statusMap[row.status] = row._count._all;

  const consultationsTotal = allBookings.length;
  const consultationsUpcoming = allBookings.filter(
    (b) => ["PENDING", "CONFIRMED", "RESCHEDULED"].includes(b.status) && b.startsAt >= now,
  ).length;
  const consultationsCompleted = allBookings.filter((b) => b.status === "COMPLETED").length;
  const consultationsCancelled = allBookings.filter((b) =>
    ["CANCELLED", "REJECTED", "NO_SHOW"].includes(b.status),
  ).length;
  const onlineCount = allBookings.filter((b) => b.mode === "ONLINE").length;
  const inPersonCount = allBookings.filter((b) => b.mode === "IN_PERSON").length;

  let mattersTotal = 0;
  let activeMatters = 0;
  for (const g of mattersGroups) {
    mattersTotal += g._count._all;
    if (["INTAKE", "CONFLICT_REVIEW", "ACTIVE", "AWAITING_CLIENT"].includes(g.status)) {
      activeMatters += g._count._all;
    }
  }
  const conflictMap: Record<string, number> = {};
  for (const g of conflictGroups) conflictMap[g.conflictStatus] = g._count._all;

  const grossPaidMinor = paidOrders.reduce((acc, o) => acc + o.amountMinor, 0);
  const snapshotCommMinor = paidOrders.reduce((acc, o) => acc + (o.appliedCommissionMinor ?? 0), 0);
  const platformCommissionMinor =
    snapshotCommMinor > 0 ? snapshotCommMinor : commissionsAgg._sum.amountMinor ?? 0;
  const advocateNetMinor = paidOrders.reduce(
    (acc, o) => acc + (o.appliedProviderShareMinor ?? Math.max(0, o.amountMinor - (o.appliedCommissionMinor ?? 0))),
    0,
  );
  const sandboxCount = paidOrders.filter((o) => o.provider === "SANDBOX").length;
  const liveCount = paidOrders.filter((o) => o.provider !== "SANDBOX").length;

  const pendingHighlight = pendingReqs.map((req) => {
    const profile = req.user.lawyerProfile;
    const summary = extractLawyerSummaryFields(profile);
    const readiness = assessLawyerVerificationReadiness(
      profile
        ? {
            ...profile,
            professionalData: summary.pd as Parameters<typeof assessLawyerVerificationReadiness>[0] extends infer T
              ? T extends { professionalData?: infer P }
                ? P
                : never
              : never,
          }
        : null,
      req.documents,
      req.status,
      req.user.phone,
    );
    return {
      requestId: req.id,
      userId: req.userId,
      name: req.user.name,
      email: req.user.email,
      city: summary.city,
      barCouncilId: summary.barCouncilId,
      stateBarCouncil: summary.stateBarCouncil,
      primaryPracticeArea: summary.primaryPracticeArea,
      experienceYears: summary.experienceYears,
      documentsCount: req.documents.length,
      submittedAt: (req.submittedAt ?? req.createdAt).toISOString(),
      completenessPercent: readiness.completenessPercent,
    };
  });

  return {
    range,
    statusCounts: {
      pendingReview: statusMap.PENDING_REVIEW ?? 0,
      approved: statusMap.APPROVED ?? 0,
      changesRequested: statusMap.CHANGES_REQUESTED ?? 0,
      rejected: statusMap.REJECTED ?? 0,
      suspended: statusMap.SUSPENDED ?? 0,
      incomplete: (statusMap.INCOMPLETE ?? 0) + (statusMap.DRAFT ?? 0),
      totalProfiles,
    },
    operations: {
      consultationsTotal,
      consultationsInRange: inRangeBookingsCount,
      consultationsUpcoming,
      consultationsCompleted,
      consultationsCancelled,
      onlineCount,
      inPersonCount,
      mattersTotal,
      activeMatters,
      conflictFlaggedMatters: conflictMap.FLAGGED ?? 0,
      conflictPotentialMatters: conflictMap.POTENTIAL_CONFLICT ?? 0,
      reviewsTotal: reviewsAgg._count._all,
      averageRating: Number((reviewsAgg._avg.rating ?? 0).toFixed(2)),
    },
    finance: {
      commissionRateBps: commissionRule.rateBps,
      grossPaidMinor,
      platformCommissionMinor,
      advocateNetMinor,
      paidCount: paidOrders.length,
      sandboxCount,
      liveCount,
    },
    pendingHighlight,
    recentActivity: recentHistory.map((item) => ({
      id: item.id,
      requestId: item.requestId,
      userId: item.request.userId,
      lawyerName: item.request.user.name,
      fromStatus: item.fromStatus || "DRAFT",
      toStatus: item.toStatus,
      note: item.note,
      createdAt: item.createdAt.toISOString(),
    })),
    recentMattersHighlight: recentMattersRaw.map((m) => ({
      id: m.id,
      matterNumber: m.matterNumber,
      title: m.title,
      category: m.category,
      status: m.status,
      conflictStatus: m.conflictStatus,
      urgency: m.urgency,
      jurisdiction: m.jurisdiction,
      lawyerName: m.lawyerUser.name,
      clientInitials: clientInitials(m.clientUser.name),
      updatedAt: m.updatedAt.toISOString(),
    })),
    lastSyncedAt: new Date().toISOString(),
  };
}

export async function queryLawyerVerificationQueue(search: URLSearchParams): Promise<LawyerQueuePayload> {
  const status = search.get("status")?.trim() || "PENDING_REVIEW";
  const q = search.get("q")?.trim().toLowerCase() || "";
  const practiceArea = search.get("practiceArea")?.trim() || "";
  const stateBarCouncilFilter = search.get("stateBarCouncil")?.trim() || "";
  const cityFilter = search.get("city")?.trim() || "";
  const courtFilter = search.get("court")?.trim() || "";
  const experienceBand = search.get("experienceBand")?.trim() || "";
  const docStatus = search.get("docStatus")?.trim() || "";
  const dateFrom = search.get("dateFrom")?.trim() || "";
  const dateTo = search.get("dateTo")?.trim() || "";
  const sort = search.get("sort")?.trim() || "submitted_desc";
  const pageSize = clampPageSize(search.get("pageSize"));
  const { page } = pageParams(search.get("page"), pageSize);

  const [statusCountsRaw, rows, bookingCountsRaw, matterCountsRaw, reviewAggsRaw] = await Promise.all([
    prisma.verificationRequest.groupBy({
      by: ["status"],
      where: { module: "LAWYERS" },
      _count: { _all: true },
    }),
    prisma.verificationRequest.findMany({
      where: {
        module: "LAWYERS",
        ...(status === "ALL" ? {} : { status: status as Prisma.EnumVerificationStatusFilter["equals"] }),
      },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
            status: true,
            isDemo: true,
            lawyerProfile: true,
          },
        },
        documents: { select: { id: true, kind: true } },
      },
    }),
    prisma.booking.groupBy({
      by: ["providerId"],
      where: { module: "LAWYERS" },
      _count: { _all: true },
    }),
    prisma.legalMatter.groupBy({
      by: ["lawyerUserId"],
      _count: { _all: true },
    }),
    prisma.review.groupBy({
      by: ["subjectUserId"],
      where: { module: "LAWYERS" },
      _count: { _all: true },
      _avg: { rating: true },
    }),
  ]);

  const summary: Record<string, number> = {
    PENDING_REVIEW: 0,
    APPROVED: 0,
    CHANGES_REQUESTED: 0,
    REJECTED: 0,
    SUSPENDED: 0,
  };
  for (const row of statusCountsRaw) {
    summary[row.status] = row._count._all;
  }

  const bookingCountByUser = new Map<string, number>(
    bookingCountsRaw.map((b) => [b.providerId, b._count._all]),
  );
  const matterCountByUser = new Map<string, number>(
    matterCountsRaw.map((m) => [m.lawyerUserId, m._count._all]),
  );
  const reviewByUser = new Map<string, { count: number; avg: number }>(
    reviewAggsRaw
      .filter((r): r is typeof r & { subjectUserId: string } => Boolean(r.subjectUserId))
      .map((r) => [r.subjectUserId, { count: r._count?._all ?? 0, avg: Number((r._avg?.rating ?? 0).toFixed(2)) }]),
  );

  const practiceAreasSet = new Set<string>();
  const citiesSet = new Set<string>();
  const stateBarSet = new Set<string>();
  const courtsSet = new Set<string>();

  const enrichedAll: LawyerQueueRow[] = rows.map((req) => {
    const profile = req.user.lawyerProfile;
    const summaryFields = extractLawyerSummaryFields(profile);
    const readiness = assessLawyerVerificationReadiness(
      profile
        ? {
            ...profile,
            professionalData: summaryFields.pd as LawyerProfessionalData,
          }
        : null,
      req.documents,
      req.status,
      req.user.phone,
    );

    for (const pa of summaryFields.practiceAreasList) practiceAreasSet.add(pa);
    if (summaryFields.primaryPracticeArea) practiceAreasSet.add(summaryFields.primaryPracticeArea);
    if (summaryFields.city && summaryFields.city !== "Not Specified") citiesSet.add(summaryFields.city);
    if (summaryFields.stateBarCouncil && summaryFields.stateBarCouncil !== "Not Specified") {
      stateBarSet.add(summaryFields.stateBarCouncil);
    }
    for (const ct of summaryFields.primaryCourts) courtsSet.add(ct);

    const rev = reviewByUser.get(req.userId) ?? { count: 0, avg: 0 };

    return {
      requestId: req.id,
      userId: req.userId,
      name: req.user.name,
      email: req.user.email,
      phone: summaryFields.pd?.personal?.phone || req.user.phone || null,
      accountStatus: req.user.status,
      verificationStatus: req.status,
      city: summaryFields.city,
      stateBarCouncil: summaryFields.stateBarCouncil,
      barCouncilId: summaryFields.barCouncilId,
      primaryPracticeArea: summaryFields.primaryPracticeArea,
      practiceAreasList: summaryFields.practiceAreasList,
      primaryCourts: summaryFields.primaryCourts,
      experienceYears: summaryFields.experienceYears,
      modes: summaryFields.modes,
      feeOnlineMinor: summaryFields.feeOnlineMinor,
      feeInPersonMinor: summaryFields.feeInPersonMinor,
      documentsCount: req.documents.length,
      documentKinds: req.documents.map((d) => d.kind),
      submittedAt: req.submittedAt ? req.submittedAt.toISOString() : null,
      reviewedAt: req.reviewedAt ? req.reviewedAt.toISOString() : null,
      updatedAt: req.updatedAt.toISOString(),
      reviewNote: req.reviewNote,
      isDemo: req.user.isDemo || Boolean(profile?.isDemo),
      readiness,
      consultationCount: bookingCountByUser.get(req.userId) ?? 0,
      matterCount: matterCountByUser.get(req.userId) ?? 0,
      averageRating: rev.avg,
      reviewCount: rev.count,
    };
  });

  const fromMs = dateFrom ? new Date(`${dateFrom}T00:00:00`).getTime() : null;
  const toMs = dateTo ? new Date(`${dateTo}T23:59:59.999`).getTime() : null;

  const filtered = enrichedAll.filter((item) => {
    if (q) {
      const hay = [
        item.name,
        item.email,
        item.barCouncilId,
        item.city,
        item.stateBarCouncil,
        item.primaryPracticeArea,
        item.practiceAreasList.join(" "),
      ]
        .join(" ")
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }
    if (practiceArea) {
      const matches =
        item.primaryPracticeArea.toLowerCase() === practiceArea.toLowerCase() ||
        item.practiceAreasList.some((pa) => pa.toLowerCase() === practiceArea.toLowerCase());
      if (!matches) return false;
    }
    if (stateBarCouncilFilter && item.stateBarCouncil.toLowerCase() !== stateBarCouncilFilter.toLowerCase()) {
      return false;
    }
    if (cityFilter && item.city.toLowerCase() !== cityFilter.toLowerCase()) {
      return false;
    }
    if (courtFilter && !item.primaryCourts.some((ct) => ct.toLowerCase() === courtFilter.toLowerCase())) {
      return false;
    }
    if (experienceBand) {
      const exp = item.experienceYears;
      if (experienceBand === "0-3" && (exp < 0 || exp > 3)) return false;
      if (experienceBand === "4-7" && (exp < 4 || exp > 7)) return false;
      if (experienceBand === "8-15" && (exp < 8 || exp > 15)) return false;
      if (experienceBand === "15+" && exp < 15) return false;
    }
    if (docStatus === "HAS_DOCS" && item.documentsCount === 0) return false;
    if (docStatus === "NO_DOCS" && item.documentsCount > 0) return false;
    if (docStatus === "COMPLETE_PROFILE" && !item.readiness.complete) return false;
    if (docStatus === "INCOMPLETE_PROFILE" && item.readiness.complete) return false;

    const cmpDate = new Date(item.submittedAt || item.updatedAt).getTime();
    if (fromMs && !Number.isNaN(fromMs) && cmpDate < fromMs) return false;
    if (toMs && !Number.isNaN(toMs) && cmpDate > toMs) return false;

    return true;
  });

  filtered.sort((a, b) => {
    switch (sort) {
      case "submitted_asc":
        return new Date(a.submittedAt || a.updatedAt).getTime() - new Date(b.submittedAt || b.updatedAt).getTime();
      case "name_asc":
        return a.name.localeCompare(b.name);
      case "name_desc":
        return b.name.localeCompare(a.name);
      case "exp_desc":
        return b.experienceYears - a.experienceYears;
      case "fee_asc":
        return (a.feeOnlineMinor || a.feeInPersonMinor) - (b.feeOnlineMinor || b.feeInPersonMinor);
      case "fee_desc":
        return (b.feeOnlineMinor || b.feeInPersonMinor) - (a.feeOnlineMinor || a.feeInPersonMinor);
      case "submitted_desc":
      default:
        return new Date(b.submittedAt || b.updatedAt).getTime() - new Date(a.submittedAt || a.updatedAt).getTime();
    }
  });

  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(page, totalPages);
  const startIdx = (safePage - 1) * pageSize;

  return {
    status,
    summary,
    filterOptions: {
      practiceAreas: Array.from(practiceAreasSet).sort(),
      cities: Array.from(citiesSet).sort(),
      stateBarCouncils: Array.from(stateBarSet).sort(),
      courts: Array.from(courtsSet).sort(),
    },
    items: filtered.slice(startIdx, startIdx + pageSize),
    meta: pageMeta(total, safePage, pageSize),
    lastSyncedAt: new Date().toISOString(),
  };
}

export async function getLawyerApplicationDetail(userId: string): Promise<LawyerApplicationDetail | null> {
  const row = await prisma.verificationRequest.findUnique({
    where: { userId_module: { userId, module: "LAWYERS" } },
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
          lawyerProfile: true,
        },
      },
      documents: {
        include: {
          file: {
            select: {
              id: true,
              fileName: true,
              mimeType: true,
              sizeBytes: true,
              createdAt: true,
            },
          },
        },
        orderBy: { createdAt: "desc" },
      },
      history: {
        orderBy: { createdAt: "desc" },
      },
    },
  });
  if (!row) return null;

  const actorIds = Array.from(
    new Set(row.history.map((h) => h.actorId).filter((id): id is string => Boolean(id))),
  );
  const actors =
    actorIds.length > 0
      ? await prisma.user.findMany({
          where: { id: { in: actorIds } },
          select: { id: true, name: true },
        })
      : [];
  const actorNameById = new Map(actors.map((a) => [a.id, a.name]));

  const [consultationsCount, mattersCount, conflictFlaggedCount, revAgg] = await Promise.all([
    prisma.booking.count({ where: { module: "LAWYERS", providerId: row.userId } }),
    prisma.legalMatter.count({ where: { lawyerUserId: row.userId } }),
    prisma.legalMatter.count({
      where: { lawyerUserId: row.userId, conflictStatus: { in: ["FLAGGED", "POTENTIAL_CONFLICT"] } },
    }),
    prisma.review.aggregate({
      where: { module: "LAWYERS", subjectUserId: row.userId },
      _count: { _all: true },
      _avg: { rating: true },
    }),
  ]);

  const sanitizedPd = sanitizeProfessionalData(row.user.lawyerProfile?.professionalData);
  const readiness = assessLawyerVerificationReadiness(
    row.user.lawyerProfile
      ? {
          ...row.user.lawyerProfile,
          professionalData: sanitizedPd,
        }
      : null,
    row.documents,
    row.status,
    row.user.phone,
  );

  return {
    requestId: row.id,
    userId: row.userId,
    verificationStatus: row.status,
    reviewNote: row.reviewNote,
    submittedAt: row.submittedAt ? row.submittedAt.toISOString() : null,
    reviewedAt: row.reviewedAt ? row.reviewedAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    user: {
      id: row.user.id,
      name: row.user.name,
      email: row.user.email,
      phone: sanitizedPd?.personal?.phone || row.user.phone || null,
      status: row.user.status,
      emailVerified: row.user.emailVerified,
      isDemo: row.user.isDemo || Boolean(row.user.lawyerProfile?.isDemo),
      createdAt: row.user.createdAt.toISOString(),
    },
    profile: row.user.lawyerProfile
      ? {
          id: row.user.lawyerProfile.id,
          practiceAreas: row.user.lawyerProfile.practiceAreas,
          barCouncilId: row.user.lawyerProfile.barCouncilId,
          qualifications: row.user.lawyerProfile.qualifications,
          experienceYears: row.user.lawyerProfile.experienceYears,
          officeAddress: row.user.lawyerProfile.officeAddress,
          city: row.user.lawyerProfile.city,
          bio: row.user.lawyerProfile.bio,
          feeMinor: row.user.lawyerProfile.feeMinor,
          feeOnlineMinor: row.user.lawyerProfile.feeOnlineMinor,
          feeInPersonMinor: row.user.lawyerProfile.feeInPersonMinor,
          modes: row.user.lawyerProfile.modes,
          professionalData: sanitizedPd,
        }
      : null,
    documents: row.documents.map((d) => ({
      id: d.id,
      fileId: d.fileId,
      kind: d.kind,
      fileName: d.file.fileName,
      mimeType: d.file.mimeType,
      sizeBytes: d.file.sizeBytes,
      uploadedAt: d.file.createdAt.toISOString(),
      previewUrl: `/api/files/${d.fileId}`,
    })),
    history: row.history.map((h) => ({
      id: h.id,
      fromStatus: h.fromStatus,
      toStatus: h.toStatus,
      note: h.note,
      actorId: h.actorId,
      actorName: h.actorId ? actorNameById.get(h.actorId) || "Administrator" : "System",
      createdAt: h.createdAt.toISOString(),
    })),
    metrics: {
      consultationsCount,
      mattersCount,
      conflictFlaggedCount,
      reviewsCount: revAgg._count?._all ?? 0,
      averageRating: Number((revAgg._avg?.rating ?? 0).toFixed(2)),
    },
    readiness,
    lastSyncedAt: new Date().toISOString(),
  };
}

export async function reviewLawyerVerificationDecision(input: {
  actorId: string;
  requestId: string;
  decision: "APPROVED" | "CHANGES_REQUESTED" | "REJECTED" | "SUSPENDED" | "REOPEN_REVIEW" | "REACTIVATE";
  reason?: string;
  sections?: string[];
}) {
  const existing = await prisma.verificationRequest.findUnique({
    where: { id: input.requestId },
    include: { user: { select: { id: true, name: true, email: true } } },
  });
  if (!existing || existing.module !== "LAWYERS") {
    throw new AppError("Advocate verification request not found.", 404, "NOT_FOUND");
  }

  const trimmedReason = input.reason?.trim() || "";

  if (input.decision === "REOPEN_REVIEW") {
    if (!["REJECTED", "INCOMPLETE", "DRAFT"].includes(existing.status)) {
      throw new AppError("Only rejected or incomplete advocate applications can be reopened.", 409, "INVALID_STATE");
    }
    if (trimmedReason.length < 5) {
      throw new AppError("Provide an administrative explanation (at least 5 characters) before reopening.", 400, "NOTE_REQUIRED");
    }
    const reopened = await prisma.$transaction(async (tx) => {
      const row = await tx.verificationRequest.update({
        where: { id: existing.id },
        data: {
          status: "CHANGES_REQUESTED",
          reviewNote: trimmedReason,
          reviewedAt: new Date(),
          reviewerId: input.actorId,
        },
      });
      await tx.verificationHistory.create({
        data: {
          requestId: existing.id,
          actorId: input.actorId,
          fromStatus: existing.status,
          toStatus: "CHANGES_REQUESTED",
          note: `Reopened for resubmission: ${trimmedReason}`,
        },
      });
      await tx.user.update({ where: { id: existing.userId }, data: { status: "ACTIVE" } });
      return row;
    });

    const reopenEmail = renderBrandedEmail({
      subject: "Fight D Fear — Advocate Application Reopened for Resubmission",
      moduleName: "Women Lawyers",
      heading: "Application Reopened for Review",
      subHeading: "You may now update your Bar Council credentials and resubmit",
      greeting: `Dear Advocate ${existing.user.name},`,
      statusLabel: "REOPENED",
      statusTone: "info",
      paragraphs: [
        "Our legal administration team has reopened your advocate verification application so you can submit updated credentials.",
        `Administrator Note: ${trimmedReason}`,
      ],
      ctaLabel: "Update Advocate Profile",
      ctaUrl: `${resolveAppOrigin()}/lawyer/profile-completion`,
    });
    await sendEmail({
      to: existing.user.email,
      subject: reopenEmail.subject,
      body: reopenEmail.text,
      html: reopenEmail.html,
      attachments: [reopenEmail.attachment],
    }).catch((err) => console.error("Failed to send lawyer reopen email:", err));

    await notify({
      userId: existing.userId,
      type: "CHANGES_REQUESTED",
      title: "Advocate application reopened",
      body: trimmedReason.slice(0, 180),
      href: "/lawyer/verification-status",
      email: false,
    });
    await audit({
      actorId: input.actorId,
      action: "LAWYER_VERIFICATION_REOPENED",
      resourceType: "VerificationRequest",
      resourceId: existing.id,
      reason: trimmedReason,
    });
    await invalidateModuleRecord("LAWYERS", existing.userId);
    return reopened;
  }

  if (input.decision === "REACTIVATE") {
    if (existing.status !== "SUSPENDED") {
      throw new AppError("Only suspended advocates can be reactivated through this action.", 409, "INVALID_STATE");
    }
    if (trimmedReason.length < 5) {
      throw new AppError("Provide an administrative explanation (at least 5 characters) before reactivating.", 400, "NOTE_REQUIRED");
    }
    return reviewVerification({
      actorId: input.actorId,
      requestId: existing.id,
      decision: "APPROVED",
      note: `Reactivated from suspension: ${trimmedReason}`,
    });
  }

  if (["CHANGES_REQUESTED", "REJECTED", "SUSPENDED"].includes(input.decision) && trimmedReason.length < 5) {
    throw new AppError("Enter a clear administrative explanation (at least 5 non-whitespace characters).", 400, "NOTE_REQUIRED");
  }

  let composedNote = trimmedReason;
  if (input.decision === "CHANGES_REQUESTED" && input.sections && input.sections.length > 0) {
    composedNote = `[Sections requiring update: ${input.sections.join(", ")}] ${trimmedReason}`;
  }

  return reviewVerification({
    actorId: input.actorId,
    requestId: existing.id,
    decision: input.decision,
    note: composedNote || undefined,
  });
}

export async function sendLawyerResubmissionReminder(actorId: string, userId: string) {
  const row = await prisma.verificationRequest.findUnique({
    where: { userId_module: { userId, module: "LAWYERS" } },
    include: { user: { select: { id: true, name: true, email: true } } },
  });
  if (!row) throw new AppError("Advocate verification record not found.", 404, "NOT_FOUND");
  if (!["CHANGES_REQUESTED", "INCOMPLETE", "DRAFT", "PENDING_REVIEW"].includes(row.status)) {
    throw new AppError("Reminder is only applicable to pending, draft, or change-requested advocate applications.", 409, "INVALID_STATE");
  }

  const profileUrl = `${resolveAppOrigin()}/lawyer/profile-completion`;
  const emailPayload = renderBrandedEmail({
    subject: "Fight D Fear — Action Reminder: Complete Your Advocate Verification",
    moduleName: "Women Lawyers",
    heading: "Credential Update Reminder",
    subHeading: "Your legal verification profile requires your attention",
    greeting: `Dear Advocate ${row.user.name},`,
    statusLabel: row.status.replaceAll("_", " "),
    statusTone: "warning",
    paragraphs: [
      "This is a gentle reminder from the Fight D Fear Legal Administration Team regarding your advocate verification application.",
      row.reviewNote
        ? `Previous Review Feedback: ${row.reviewNote}`
        : "Please confirm all Bar Council details, statutory declarations, and supporting documents in your Advocate Portal.",
    ],
    ctaLabel: "Open Profile Completion",
    ctaUrl: profileUrl,
  });

  await sendEmail({
    to: row.user.email,
    subject: emailPayload.subject,
    body: emailPayload.text,
    html: emailPayload.html,
    attachments: [emailPayload.attachment],
  }).catch((err) => console.error("Failed to send lawyer reminder email:", err));

  await notify({
    userId: row.userId,
    type: "CHANGES_REQUESTED",
    title: "Reminder: Complete your advocate profile",
    body: row.reviewNote?.slice(0, 160) || "Please update and submit your Bar Council credentials.",
    href: "/lawyer/profile-completion",
    email: false,
  });

  await audit({
    actorId,
    action: "LAWYER_REMINDER_SENT",
    resourceType: "VerificationRequest",
    resourceId: row.id,
    reason: `Sent resubmission reminder to ${row.user.email}`,
  });

  return { reminded: true, sentTo: row.user.email, sentAt: new Date().toISOString() };
}

export async function queryLawyerConsultations(search: URLSearchParams): Promise<LawyerConsultationsPayload> {
  const q = search.get("q")?.trim().toLowerCase() || "";
  const statusFilter = search.get("status")?.trim() || "";
  const modeFilter = search.get("mode")?.trim() || "";
  const paymentFilter = search.get("paymentStatus")?.trim() || "";
  const envFilter = search.get("environment")?.trim() || "";
  const dateFrom = search.get("dateFrom")?.trim() || "";
  const dateTo = search.get("dateTo")?.trim() || "";
  const sort = search.get("sort")?.trim() || "starts_desc";
  const pageSize = clampPageSize(search.get("pageSize"));
  const { page } = pageParams(search.get("page"), pageSize);

  // Strictly privacy-filtered query: DO NOT select Booking.notes, Booking.meetingLink, LegalMatter.description/notes/opposingParty
  const rows = await prisma.booking.findMany({
    where: { module: "LAWYERS" },
    select: {
      id: true,
      mode: true,
      status: true,
      startsAt: true,
      endsAt: true,
      amountMinor: true,
      createdAt: true,
      providerId: true,
      memberId: true,
      provider: {
        select: {
          id: true,
          name: true,
          email: true,
          lawyerProfile: {
            select: { barCouncilId: true, city: true },
          },
        },
      },
      member: {
        select: { id: true, name: true, email: true },
      },
      paymentOrder: {
        select: {
          status: true,
          provider: true,
          amountMinor: true,
          appliedCommissionRateBps: true,
          appliedCommissionMinor: true,
          appliedProviderShareMinor: true,
          commission: {
            select: { rateBps: true, amountMinor: true },
          },
        },
      },
      legalMatter: {
        select: {
          id: true,
          matterNumber: true,
          title: true,
          category: true,
          status: true,
          conflictStatus: true,
        },
      },
    },
    orderBy: { startsAt: "desc" },
  });

  const now = new Date();
  const mappedAll: LawyerConsultationRow[] = rows.map((row) => {
    const pay = row.paymentOrder;
    const isSandbox = !pay || pay.provider === "SANDBOX";
    const rateBps = pay?.appliedCommissionRateBps ?? pay?.commission?.rateBps ?? 1000;
    const commMinor = pay?.appliedCommissionMinor ?? pay?.commission?.amountMinor ?? 0;
    const shareMinor =
      pay?.appliedProviderShareMinor ?? Math.max(0, (pay?.amountMinor ?? row.amountMinor) - commMinor);

    return {
      id: row.id,
      bookingReference: `LAW-${row.id.slice(-8).toUpperCase()}`,
      lawyerUserId: row.providerId,
      lawyerName: row.provider.name,
      lawyerEmail: row.provider.email,
      barCouncilId: row.provider.lawyerProfile?.barCouncilId || "Pending",
      city: row.provider.lawyerProfile?.city || "Not Specified",
      clientUserId: row.memberId,
      clientName: row.member.name,
      clientEmail: row.member.email,
      mode: row.mode || "ONLINE",
      status: row.status,
      startsAt: row.startsAt.toISOString(),
      endsAt: row.endsAt.toISOString(),
      amountMinor: row.amountMinor,
      paymentStatus: pay?.status || "PENDING",
      paymentProvider: pay?.provider || "SANDBOX",
      isSandbox,
      commissionRateBps: rateBps,
      platformCommissionMinor: commMinor,
      advocateShareMinor: shareMinor,
      matterSummary: row.legalMatter
        ? {
            id: row.legalMatter.id,
            matterNumber: row.legalMatter.matterNumber,
            title: row.legalMatter.title,
            category: row.legalMatter.category,
            status: row.legalMatter.status,
            conflictStatus: row.legalMatter.conflictStatus,
          }
        : null,
      createdAt: row.createdAt.toISOString(),
    };
  });

  const summary = {
    total: mappedAll.length,
    upcomingConfirmed: mappedAll.filter(
      (b) => ["PENDING", "CONFIRMED", "RESCHEDULED"].includes(b.status) && new Date(b.startsAt) >= now,
    ).length,
    completed: mappedAll.filter((b) => b.status === "COMPLETED").length,
    cancelled: mappedAll.filter((b) => ["CANCELLED", "REJECTED", "NO_SHOW"].includes(b.status)).length,
    paidCount: mappedAll.filter((b) => b.paymentStatus === "PAID").length,
    sandboxCount: mappedAll.filter((b) => b.paymentStatus === "PAID" && b.isSandbox).length,
    liveCount: mappedAll.filter((b) => b.paymentStatus === "PAID" && !b.isSandbox).length,
    grossPaidMinor: mappedAll.filter((b) => b.paymentStatus === "PAID").reduce((s, r) => s + r.amountMinor, 0),
    platformCommissionMinor: mappedAll
      .filter((b) => b.paymentStatus === "PAID")
      .reduce((s, r) => s + r.platformCommissionMinor, 0),
  };

  const fromMs = dateFrom ? new Date(`${dateFrom}T00:00:00`).getTime() : null;
  const toMs = dateTo ? new Date(`${dateTo}T23:59:59.999`).getTime() : null;

  const filtered = mappedAll.filter((item) => {
    if (q) {
      const hay = [
        item.id,
        item.bookingReference,
        item.lawyerName,
        item.lawyerEmail,
        item.barCouncilId,
        item.clientName,
        item.clientEmail,
        item.matterSummary?.matterNumber || "",
        item.matterSummary?.title || "",
      ]
        .join(" ")
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }
    if (statusFilter && item.status !== statusFilter) return false;
    if (modeFilter && item.mode !== modeFilter) return false;
    if (paymentFilter && item.paymentStatus !== paymentFilter) return false;
    if (envFilter === "SANDBOX" && !item.isSandbox) return false;
    if (envFilter === "LIVE" && item.isSandbox) return false;
    const ms = new Date(item.startsAt).getTime();
    if (fromMs && !Number.isNaN(fromMs) && ms < fromMs) return false;
    if (toMs && !Number.isNaN(toMs) && ms > toMs) return false;
    return true;
  });

  filtered.sort((a, b) => {
    if (sort === "starts_asc") return new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime();
    if (sort === "amount_desc") return b.amountMinor - a.amountMinor;
    if (sort === "amount_asc") return a.amountMinor - b.amountMinor;
    return new Date(b.startsAt).getTime() - new Date(a.startsAt).getTime();
  });

  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(page, totalPages);
  const startIdx = (safePage - 1) * pageSize;

  return {
    summary,
    items: filtered.slice(startIdx, startIdx + pageSize),
    meta: pageMeta(total, safePage, pageSize),
    lastSyncedAt: new Date().toISOString(),
  };
}

export async function getLawyerConsultationDetail(bookingId: string) {
  const row = await prisma.booking.findFirst({
    where: { id: bookingId, module: "LAWYERS" },
    select: {
      id: true,
      mode: true,
      status: true,
      startsAt: true,
      endsAt: true,
      amountMinor: true,
      createdAt: true,
      providerId: true,
      memberId: true,
      provider: {
        select: {
          id: true,
          name: true,
          email: true,
          lawyerProfile: { select: { barCouncilId: true, city: true, practiceAreas: true } },
        },
      },
      member: { select: { id: true, name: true, email: true } },
      paymentOrder: {
        select: {
          id: true,
          status: true,
          provider: true,
          amountMinor: true,
          paidAt: true,
          appliedCommissionRateBps: true,
          appliedCommissionMinor: true,
          appliedProviderShareMinor: true,
          commission: { select: { rateBps: true, amountMinor: true } },
        },
      },
      legalMatter: {
        select: {
          id: true,
          matterNumber: true,
          title: true,
          category: true,
          status: true,
          conflictStatus: true,
        },
      },
    },
  });
  if (!row) throw new AppError("Consultation record not found.", 404, "NOT_FOUND");
  const pay = row.paymentOrder;
  const rateBps = pay?.appliedCommissionRateBps ?? pay?.commission?.rateBps ?? 1000;
  const commMinor = pay?.appliedCommissionMinor ?? pay?.commission?.amountMinor ?? 0;
  const shareMinor = pay?.appliedProviderShareMinor ?? Math.max(0, (pay?.amountMinor ?? row.amountMinor) - commMinor);

  return {
    id: row.id,
    bookingReference: `LAW-${row.id.slice(-8).toUpperCase()}`,
    mode: row.mode,
    status: row.status,
    startsAt: row.startsAt.toISOString(),
    endsAt: row.endsAt.toISOString(),
    amountMinor: row.amountMinor,
    createdAt: row.createdAt.toISOString(),
    advocate: {
      userId: row.providerId,
      name: row.provider.name,
      email: row.provider.email,
      barCouncilId: row.provider.lawyerProfile?.barCouncilId || "Pending",
      city: row.provider.lawyerProfile?.city || "Not Specified",
      practiceAreas: row.provider.lawyerProfile?.practiceAreas || "General Practice",
    },
    client: {
      userId: row.memberId,
      name: row.member.name,
      email: row.member.email,
    },
    payment: pay
      ? {
          id: pay.id,
          status: pay.status,
          provider: pay.provider,
          isSandbox: pay.provider === "SANDBOX",
          amountMinor: pay.amountMinor,
          paidAt: pay.paidAt ? pay.paidAt.toISOString() : null,
          commissionRateBps: rateBps,
          platformCommissionMinor: commMinor,
          advocateShareMinor: shareMinor,
        }
      : null,
    matterSummary: row.legalMatter,
    privacyNotice:
      "Confidential client intake details, private legal advice, video meeting links, and advocate notes are isolated from admin inspection.",
  };
}

export async function queryLawyerMatters(search: URLSearchParams): Promise<LawyerMattersPayload> {
  const q = search.get("q")?.trim().toLowerCase() || "";
  const statusFilter = search.get("status")?.trim() || "";
  const conflictFilter = search.get("conflictStatus")?.trim() || "";
  const categoryFilter = search.get("category")?.trim() || "";
  const urgencyFilter = search.get("urgency")?.trim() || "";
  const jurisdictionFilter = search.get("jurisdiction")?.trim() || "";
  const dateFrom = search.get("dateFrom")?.trim() || "";
  const dateTo = search.get("dateTo")?.trim() || "";
  const sort = search.get("sort")?.trim() || "updated_desc";
  const pageSize = clampPageSize(search.get("pageSize"));
  const { page } = pageParams(search.get("page"), pageSize);

  // STRICT LEGAL PRIVILEGE FILTER:
  // Deliberately EXCLUDES description, opposingParty, conflictNotes, notes, sharedUpdates, and LegalMatterDocument details!
  const rows = await prisma.legalMatter.findMany({
    select: {
      id: true,
      matterNumber: true,
      title: true,
      category: true,
      status: true,
      urgency: true,
      jurisdiction: true,
      conflictStatus: true,
      lawyerUserId: true,
      clientUserId: true,
      bookingId: true,
      createdAt: true,
      updatedAt: true,
      lawyerUser: {
        select: {
          name: true,
          lawyerProfile: { select: { barCouncilId: true } },
        },
      },
      clientUser: { select: { name: true } },
      booking: { select: { status: true, mode: true } },
      _count: { select: { documents: true } },
    },
    orderBy: { updatedAt: "desc" },
  });

  const categoriesSet = new Set<string>();
  const jurisdictionsSet = new Set<string>();

  const mappedAll: LawyerMatterRow[] = rows.map((row) => {
    if (row.category) categoriesSet.add(row.category);
    if (row.jurisdiction) jurisdictionsSet.add(row.jurisdiction);
    return {
      id: row.id,
      matterNumber: row.matterNumber,
      title: row.title,
      category: row.category,
      status: row.status,
      urgency: row.urgency,
      jurisdiction: row.jurisdiction,
      conflictStatus: row.conflictStatus,
      hasConflictFlag: row.conflictStatus !== "CLEARED",
      lawyerUserId: row.lawyerUserId,
      lawyerName: row.lawyerUser.name,
      barCouncilId: row.lawyerUser.lawyerProfile?.barCouncilId || "Pending",
      clientUserId: row.clientUserId,
      clientName: row.clientUser.name,
      bookingId: row.bookingId,
      bookingStatus: row.booking?.status ?? null,
      bookingMode: row.booking?.mode ?? null,
      documentCount: row._count.documents,
      privacyNotice: MATTER_PRIVACY_NOTICE,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    };
  });

  const summary = {
    total: mappedAll.length,
    active: mappedAll.filter((m) => ["INTAKE", "CONFLICT_REVIEW", "ACTIVE", "AWAITING_CLIENT"].includes(m.status)).length,
    conflictFlagged: mappedAll.filter((m) => m.conflictStatus === "FLAGGED").length,
    potentialConflict: mappedAll.filter((m) => m.conflictStatus === "POTENTIAL_CONFLICT").length,
    cleared: mappedAll.filter((m) => m.conflictStatus === "CLEARED").length,
    concluded: mappedAll.filter((m) => ["COMPLETED", "CLOSED"].includes(m.status)).length,
  };

  const fromMs = dateFrom ? new Date(`${dateFrom}T00:00:00`).getTime() : null;
  const toMs = dateTo ? new Date(`${dateTo}T23:59:59.999`).getTime() : null;

  const filtered = mappedAll.filter((item) => {
    if (q) {
      const hay = [
        item.matterNumber,
        item.title,
        item.category,
        item.lawyerName,
        item.barCouncilId,
        item.clientName,
        item.jurisdiction || "",
      ]
        .join(" ")
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }
    if (statusFilter && item.status !== statusFilter) return false;
    if (conflictFilter && item.conflictStatus !== conflictFilter) return false;
    if (categoryFilter && item.category.toLowerCase() !== categoryFilter.toLowerCase()) return false;
    if (urgencyFilter && item.urgency !== urgencyFilter) return false;
    if (jurisdictionFilter && (item.jurisdiction || "").toLowerCase() !== jurisdictionFilter.toLowerCase()) return false;
    const ms = new Date(item.updatedAt).getTime();
    if (fromMs && !Number.isNaN(fromMs) && ms < fromMs) return false;
    if (toMs && !Number.isNaN(toMs) && ms > toMs) return false;
    return true;
  });

  filtered.sort((a, b) => {
    if (sort === "updated_asc") return new Date(a.updatedAt).getTime() - new Date(b.updatedAt).getTime();
    if (sort === "created_desc") return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    if (sort === "conflict_first") {
      const weight = (c: string) => (c === "FLAGGED" ? 0 : c === "POTENTIAL_CONFLICT" ? 1 : 2);
      return weight(a.conflictStatus) - weight(b.conflictStatus);
    }
    return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
  });

  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(page, totalPages);
  const startIdx = (safePage - 1) * pageSize;

  return {
    summary,
    filterOptions: {
      categories: Array.from(categoriesSet).sort(),
      jurisdictions: Array.from(jurisdictionsSet).sort(),
    },
    items: filtered.slice(startIdx, startIdx + pageSize),
    meta: pageMeta(total, safePage, pageSize),
    lastSyncedAt: new Date().toISOString(),
  };
}

export async function getLawyerMatterDetail(matterId: string): Promise<LawyerMatterRow> {
  // STRICT LEGAL PRIVILEGE FILTER: no description, opposingParty, conflictNotes, notes, sharedUpdates, or files
  const row = await prisma.legalMatter.findUnique({
    where: { id: matterId },
    select: {
      id: true,
      matterNumber: true,
      title: true,
      category: true,
      status: true,
      urgency: true,
      jurisdiction: true,
      conflictStatus: true,
      lawyerUserId: true,
      clientUserId: true,
      bookingId: true,
      createdAt: true,
      updatedAt: true,
      lawyerUser: {
        select: {
          name: true,
          lawyerProfile: { select: { barCouncilId: true } },
        },
      },
      clientUser: { select: { name: true } },
      booking: { select: { status: true, mode: true } },
      _count: { select: { documents: true } },
    },
  });
  if (!row) throw new AppError("Legal matter metadata record not found.", 404, "NOT_FOUND");
  return {
    id: row.id,
    matterNumber: row.matterNumber,
    title: row.title,
    category: row.category,
    status: row.status,
    urgency: row.urgency,
    jurisdiction: row.jurisdiction,
    conflictStatus: row.conflictStatus,
    hasConflictFlag: row.conflictStatus !== "CLEARED",
    lawyerUserId: row.lawyerUserId,
    lawyerName: row.lawyerUser.name,
    barCouncilId: row.lawyerUser.lawyerProfile?.barCouncilId || "Pending",
    clientUserId: row.clientUserId,
    clientName: row.clientUser.name,
    bookingId: row.bookingId,
    bookingStatus: row.booking?.status ?? null,
    bookingMode: row.booking?.mode ?? null,
    documentCount: row._count.documents,
    privacyNotice: MATTER_PRIVACY_NOTICE,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function escapeCsvCell(value: string | number | null | undefined): string {
  const s = String(value ?? "");
  if (s.includes(",") || s.includes('"') || s.includes("\n") || s.includes("\r")) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

function parseDateBounds(dateFrom?: string | null, dateTo?: string | null): Prisma.DateTimeFilter | undefined {
  const gte = dateFrom ? new Date(`${dateFrom}T00:00:00`) : undefined;
  const lte = dateTo ? new Date(`${dateTo}T23:59:59.999`) : undefined;
  const filter: Prisma.DateTimeFilter = {};
  if (gte && !Number.isNaN(gte.getTime())) filter.gte = gte;
  if (lte && !Number.isNaN(lte.getTime())) filter.lte = lte;
  return filter.gte || filter.lte ? filter : undefined;
}

export async function queryLawyerCommissions(search: URLSearchParams): Promise<LawyerCommissionsPayload> {
  const { page: requestedPage, pageSize } = pageParams(search.get("page"), clampPageSize(search.get("pageSize")));
  const q = search.get("q")?.trim() || "";
  const paymentStatus = search.get("paymentStatus") || "ALL";
  const environment = search.get("environment") || "ALL";
  const dateFrom = search.get("dateFrom");
  const dateTo = search.get("dateTo");
  const sort = search.get("sort") || "created_desc";

  const dateBounds = parseDateBounds(dateFrom, dateTo);
  const isFiltered = Boolean(q || paymentStatus !== "ALL" || environment !== "ALL" || dateFrom || dateTo);

  const where: Prisma.PaymentOrderWhereInput = {
    module: "LAWYERS",
    ...(paymentStatus !== "ALL" ? { status: paymentStatus as PaymentStatus } : {}),
    ...(environment === "SANDBOX" || environment === "RAZORPAY" ? { provider: environment as PaymentProvider } : {}),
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

  const [allMatchingOrders, lawyerUsers, activeRule] = await Promise.all([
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
                lawyerProfile: { select: { practiceAreas: true } },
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
    prisma.user.findMany({ where: { role: "LAWYER" }, select: { id: true } }),
    resolveCommissionForOrder(prisma, { module: "LAWYERS", amountMinor: 100000 }),
  ]);

  const settledPayoutAgg = await prisma.payout.aggregate({
    where: {
      status: "PAID",
      providerId: { in: lawyerUsers.map((u) => u.id) },
    },
    _sum: { amountMinor: true },
  });

  let grossRecordedMinor = 0;
  let platformCommissionMinor = 0;
  let lawyerShareMinor = 0;
  let refundedMinor = 0;
  let paidCount = 0;
  let sandboxGrossMinor = 0;
  let sandboxCommissionMinor = 0;
  let liveGrossMinor = 0;
  let liveCommissionMinor = 0;

  const normalizedRows: LawyerCommissionRow[] = allMatchingOrders.map((ord) => {
    const rateBps = ord.appliedCommissionRateBps ?? ord.commission?.rateBps ?? 1000;
    const isSettledOrRefunded = ["PAID", "PARTIALLY_REFUNDED", "REFUNDED"].includes(ord.status);
    const breakdown = calculateCommissionBreakdown(ord.amountMinor, rateBps, true);
    const commissionMinor =
      ord.appliedCommissionMinor ?? ord.commission?.amountMinor ?? (isSettledOrRefunded ? breakdown.commissionMinor : 0);
    const lawyerShare =
      ord.appliedProviderShareMinor ?? (isSettledOrRefunded ? Math.max(0, ord.amountMinor - commissionMinor) : 0);
    const ordRefundMinor = ord.refunds
      .filter((r) => r.status === "PAID" || r.status === "REFUNDED")
      .reduce((acc, r) => acc + r.amountMinor, 0);

    if (isSettledOrRefunded) {
      grossRecordedMinor += ord.amountMinor;
      platformCommissionMinor += commissionMinor;
      lawyerShareMinor += lawyerShare;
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

    const primaryArea =
      ord.booking?.provider.lawyerProfile?.practiceAreas?.split(",")[0]?.trim() || "Legal Consultation";

    return {
      orderId: ord.id,
      referenceCode: `TXN-${ord.id.slice(-8).toUpperCase()}`,
      bookingId: ord.booking?.id ?? null,
      bookingRef: ord.booking?.id ? `LEG-${ord.booking.id.slice(-8).toUpperCase()}` : null,
      lawyerId: ord.booking?.provider.id || "",
      lawyerName: ord.booking?.provider.name || "Advocate",
      practiceArea: primaryArea,
      memberName: ord.user.name,
      createdAt: ord.createdAt.toISOString(),
      paidAt: ord.paidAt?.toISOString() ?? null,
      grossMinor: ord.amountMinor,
      appliedRateBps: rateBps,
      appliedPercentLabel: bpsToPercentLabel(rateBps),
      commissionMinor,
      lawyerShareMinor: lawyerShare,
      refundedMinor: ordRefundMinor,
      paymentStatus: ord.status,
      provider: ord.provider,
      snapshotVersion: ord.appliedCommissionRule?.version ?? null,
      commissionSnapshotAt: ord.commissionSnapshotAt?.toISOString() ?? null,
    };
  });

  const total = normalizedRows.length;
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(Math.max(1, requestedPage), pageCount);
  const skip = (safePage - 1) * pageSize;

  return {
    generatedAt: new Date().toISOString(),
    isFiltered,
    summary: {
      grossRecordedMinor,
      platformCommissionMinor,
      lawyerShareMinor,
      refundedMinor,
      paidCount,
      settledPayoutsMinor: settledPayoutAgg._sum?.amountMinor || 0,
      sandboxGrossMinor,
      sandboxCommissionMinor,
      liveGrossMinor,
      liveCommissionMinor,
    },
    currentRule: {
      rateBps: activeRule.rateBps,
      percentLabel: bpsToPercentLabel(activeRule.rateBps),
      version: activeRule.version ?? null,
    },
    items: normalizedRows.slice(skip, skip + pageSize),
    pagination: { page: safePage, pageSize, total, pageCount },
  };
}

export async function exportLawyerCommissionsCsv(adminId: string, search: URLSearchParams): Promise<string> {
  const sp = new URLSearchParams(search);
  sp.set("page", "1");
  sp.set("pageSize", "100");
  const payload = await queryLawyerCommissions(sp);

  const header = [
    "Order ID",
    "Consultation Ref",
    "Advocate",
    "Practice Area",
    "Client",
    "Environment",
    "Status",
    "Gross (INR)",
    "Applied Rate (%)",
    "Platform Commission (INR)",
    "Advocate Share (INR)",
    "Refunded (INR)",
    "Created At",
  ];
  const lines = [header.map(escapeCsvCell).join(",")];
  for (const row of payload.items) {
    lines.push(
      [
        row.orderId,
        row.bookingRef || "",
        row.lawyerName,
        row.practiceArea,
        row.memberName,
        row.provider,
        row.paymentStatus,
        (row.grossMinor / 100).toFixed(2),
        row.appliedPercentLabel,
        (row.commissionMinor / 100).toFixed(2),
        (row.lawyerShareMinor / 100).toFixed(2),
        (row.refundedMinor / 100).toFixed(2),
        row.createdAt,
      ]
        .map(escapeCsvCell)
        .join(","),
    );
  }

  await audit({
    actorId: adminId,
    action: "LAWYER_COMMISSIONS_EXPORT_CSV",
    resourceType: "PaymentOrder",
    reason: `Exported ${payload.items.length} Lawyer commission transaction rows.`,
  });

  return lines.join("\r\n");
}

export async function queryLawyerReviews(search: URLSearchParams): Promise<LawyerReviewsPayload> {
  const { page: requestedPage, pageSize } = pageParams(search.get("page"), clampPageSize(search.get("pageSize")));
  const q = search.get("q")?.trim() || "";
  const ratingFilter = search.get("rating") || "ALL";
  const dateFrom = search.get("dateFrom");
  const dateTo = search.get("dateTo");
  const sort = search.get("sort") || "newest";

  const [allModuleReviews, starGroups] = await Promise.all([
    prisma.review.findMany({
      where: { module: "LAWYERS" },
      select: { rating: true, isDemo: true },
    }),
    prisma.review.groupBy({
      by: ["rating"],
      where: { module: "LAWYERS" },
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
    module: "LAWYERS",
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
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(Math.max(1, requestedPage), pageCount);
  const skip = (safePage - 1) * pageSize;

  const rows = await prisma.review.findMany({
    where,
    include: {
      subject: {
        select: {
          id: true,
          name: true,
          lawyerProfile: { select: { practiceAreas: true } },
        },
      },
      author: { select: { name: true } },
      booking: { select: { id: true, startsAt: true, mode: true, status: true } },
    },
    orderBy,
    skip,
    take: pageSize,
  });

  const items: LawyerReviewRow[] = rows.map((r) => ({
    id: r.id,
    lawyerId: r.subject.id,
    lawyerName: r.subject.name,
    practiceArea: r.subject.lawyerProfile?.practiceAreas?.split(",")[0]?.trim() || "Legal Consultation",
    authorId: r.authorId,
    authorName: r.author.name,
    bookingId: r.bookingId || "",
    bookingStartsAt: r.booking?.startsAt.toISOString() ?? null,
    consultationMode: r.booking?.mode ?? null,
    rating: r.rating,
    title: r.title,
    comment: r.comment,
    providerReply: r.doctorReply ?? null,
    providerRepliedAt: r.doctorRepliedAt?.toISOString() ?? null,
    isDemo: r.isDemo,
    createdAt: r.createdAt.toISOString(),
  }));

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
    items,
    pagination: { page: safePage, pageSize, total, pageCount },
  };
}
