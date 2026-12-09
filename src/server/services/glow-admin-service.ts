import type { Prisma, VerificationStatus } from "@prisma/client";
import { AppError } from "@/lib/errors";
import { pageMeta } from "@/lib/pagination";
import { assessGlowProfile, mergeGlowProfile } from "@/lib/glow-profile";
import { prisma } from "@/server/database/prisma";
import { storedFileExists } from "@/server/services/file-service";

function paging(search: URLSearchParams) {
  const allowed = [10, 25, 50, 100];
  const raw = Number(search.get("pageSize") || 10);
  const pageSize = allowed.includes(raw) ? raw : 10;
  const page = Math.max(1, Number.parseInt(search.get("page") || "1", 10) || 1);
  return { page, pageSize, skip: (page - 1) * pageSize, take: pageSize };
}

function resolveDateRange(search?: URLSearchParams): { range: string; start?: Date; end?: Date } {
  const range = search?.get("range") || "all";
  const now = new Date();
  if (range === "today") {
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    return { range, start };
  }
  if (range === "7d") {
    return { range, start: new Date(now.getTime() - 7 * 86_400_000) };
  }
  if (range === "30d") {
    return { range, start: new Date(now.getTime() - 30 * 86_400_000) };
  }
  if (range === "month") {
    return { range, start: new Date(now.getFullYear(), now.getMonth(), 1) };
  }
  if (range === "custom") {
    const s = search?.get("startDate");
    const e = search?.get("endDate");
    const start = s ? new Date(s) : undefined;
    const end = e ? new Date(`${e}T23:59:59.999Z`) : undefined;
    return {
      range,
      start: start && !Number.isNaN(start.getTime()) ? start : undefined,
      end: end && !Number.isNaN(end.getTime()) ? end : undefined,
    };
  }
  return { range: "all" };
}

function dateFilter(start?: Date, end?: Date): Prisma.DateTimeFilter | undefined {
  if (!start && !end) return undefined;
  return {
    ...(start ? { gte: start } : {}),
    ...(end ? { lte: end } : {}),
  };
}

export async function glowAdminOverview(search?: URLSearchParams) {
  const { range, start, end } = resolveDateRange(search);
  const createdFilter = dateFilter(start, end);
  const startsFilter = dateFilter(start, end);
  const now = new Date();

  const [
    providers,
    salonsCount,
    stylistsCount,
    pending,
    approved,
    changes,
    rejected,
    suspended,
    draft,
    totalServices,
    activeServices,
    totalPackages,
    totalOffers,
    appointments,
    upcoming,
    confirmed,
    completed,
    cancelled,
    pendingPayment,
    paidRevenue,
    paidTxCount,
    pendingTxCount,
    failedTxCount,
    reviewsCount,
    reviewAgg,
  ] = await Promise.all([
    prisma.verificationRequest.count({ where: { module: "GLOW_SPACE" } }),
    prisma.salon.count({ where: { providerType: "SALON" } }),
    prisma.salon.count({ where: { providerType: "INDEPENDENT" } }),
    prisma.verificationRequest.count({ where: { module: "GLOW_SPACE", status: "PENDING_REVIEW" } }),
    prisma.verificationRequest.count({ where: { module: "GLOW_SPACE", status: "APPROVED" } }),
    prisma.verificationRequest.count({ where: { module: "GLOW_SPACE", status: "CHANGES_REQUESTED" } }),
    prisma.verificationRequest.count({ where: { module: "GLOW_SPACE", status: "REJECTED" } }),
    prisma.verificationRequest.count({ where: { module: "GLOW_SPACE", status: "SUSPENDED" } }),
    prisma.verificationRequest.count({ where: { module: "GLOW_SPACE", status: { in: ["DRAFT", "INCOMPLETE"] } } }),
    prisma.salonService.count(),
    prisma.salonService.count({ where: { active: true, salon: { owner: { verificationRequests: { some: { module: "GLOW_SPACE", status: "APPROVED" } } } } } }),
    prisma.salonPackage.count(),
    prisma.salonOffer.count(),
    prisma.booking.count({ where: { module: "GLOW_SPACE", resourceType: "SALON_SERVICE", ...(startsFilter ? { createdAt: startsFilter } : {}) } }),
    prisma.booking.count({ where: { module: "GLOW_SPACE", resourceType: "SALON_SERVICE", startsAt: { gte: now }, status: { in: ["PENDING", "CONFIRMED"] } } }),
    prisma.booking.count({ where: { module: "GLOW_SPACE", resourceType: "SALON_SERVICE", status: "CONFIRMED", ...(startsFilter ? { createdAt: startsFilter } : {}) } }),
    prisma.booking.count({ where: { module: "GLOW_SPACE", resourceType: "SALON_SERVICE", status: "COMPLETED", ...(startsFilter ? { createdAt: startsFilter } : {}) } }),
    prisma.booking.count({ where: { module: "GLOW_SPACE", resourceType: "SALON_SERVICE", status: "CANCELLED", ...(startsFilter ? { createdAt: startsFilter } : {}) } }),
    prisma.booking.count({ where: { module: "GLOW_SPACE", resourceType: "SALON_SERVICE", paymentOrder: { status: { in: ["CREATED", "PENDING", "FAILED"] } }, ...(startsFilter ? { createdAt: startsFilter } : {}) } }),
    prisma.paymentOrder.aggregate({ where: { module: "GLOW_SPACE", status: "PAID", ...(createdFilter ? { createdAt: createdFilter } : {}) }, _sum: { amountMinor: true, appliedCommissionMinor: true } }),
    prisma.paymentOrder.count({ where: { module: "GLOW_SPACE", status: "PAID", ...(createdFilter ? { createdAt: createdFilter } : {}) } }),
    prisma.paymentOrder.count({ where: { module: "GLOW_SPACE", status: { in: ["CREATED", "PENDING"] }, ...(createdFilter ? { createdAt: createdFilter } : {}) } }),
    prisma.paymentOrder.count({ where: { module: "GLOW_SPACE", status: "FAILED", ...(createdFilter ? { createdAt: createdFilter } : {}) } }),
    prisma.review.count({ where: { module: "GLOW_SPACE", ...(createdFilter ? { createdAt: createdFilter } : {}) } }),
    prisma.review.aggregate({ where: { module: "GLOW_SPACE" }, _avg: { rating: true } }),
  ]);

  const [queue, recentBookings, recentProviders, recentDecisions, categories, recentReviews, paidOrders] = await Promise.all([
    prisma.verificationRequest.findMany({
      where: { module: "GLOW_SPACE", status: "PENDING_REVIEW" },
      include: { user: { select: { id: true, name: true, email: true } }, documents: { select: { id: true } } },
      orderBy: { submittedAt: "asc" },
      take: 6,
    }),
    prisma.booking.findMany({
      where: { module: "GLOW_SPACE", resourceType: "SALON_SERVICE", ...(startsFilter ? { createdAt: startsFilter } : {}) },
      include: {
        member: { select: { name: true } },
        provider: { select: { id: true, name: true } },
        paymentOrder: { select: { status: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 6,
    }),
    prisma.verificationRequest.findMany({
      where: { module: "GLOW_SPACE" },
      include: { user: { select: { id: true, name: true, email: true } } },
      orderBy: { createdAt: "desc" },
      take: 6,
    }),
    prisma.verificationHistory.findMany({
      where: { request: { module: "GLOW_SPACE" } },
      include: { request: { select: { id: true, userId: true, user: { select: { name: true } } } } },
      orderBy: { createdAt: "desc" },
      take: 6,
    }),
    prisma.salonService.groupBy({ by: ["category"], _count: { _all: true }, orderBy: { _count: { category: "desc" } }, take: 6 }),
    prisma.review.findMany({
      where: { module: "GLOW_SPACE" },
      include: { author: { select: { name: true } }, subject: { select: { id: true, name: true } } },
      orderBy: { createdAt: "desc" },
      take: 5,
    }),
    prisma.paymentOrder.findMany({
      where: { module: "GLOW_SPACE", status: "PAID", ...(createdFilter ? { createdAt: createdFilter } : {}) },
      select: { amountMinor: true, appliedCommissionMinor: true, createdAt: true },
      orderBy: { createdAt: "asc" },
      take: 100,
    }),
  ]);

  const ownerIds = Array.from(
    new Set([
      ...queue.map((r) => r.userId),
      ...recentBookings.map((b) => b.providerId),
      ...recentProviders.map((p) => p.userId),
      ...recentDecisions.map((d) => d.request.userId),
      ...recentReviews.map((r) => r.subjectUserId),
    ]),
  );
  const salons = ownerIds.length
    ? await prisma.salon.findMany({
        where: { ownerId: { in: ownerIds } },
        select: { ownerId: true, name: true, city: true, providerType: true, isDemo: true },
      })
    : [];
  const salonMap = new Map(salons.map((s) => [s.ownerId, s]));

  // Aggregate daily revenue trend from actual paid PaymentOrder rows
  const trendMap = new Map<string, { label: string; revenueMinor: number; commissionMinor: number; count: number }>();
  for (const order of paidOrders) {
    const dayKey = order.createdAt.toISOString().slice(0, 10);
    const label = order.createdAt.toLocaleDateString("en-IN", { day: "2-digit", month: "short" });
    const existing = trendMap.get(dayKey) || { label, revenueMinor: 0, commissionMinor: 0, count: 0 };
    existing.revenueMinor += order.amountMinor;
    existing.commissionMinor += order.appliedCommissionMinor || 0;
    existing.count += 1;
    trendMap.set(dayKey, existing);
  }

  const revenueMinor = paidRevenue._sum.amountMinor || 0;
  const commissionMinor = paidRevenue._sum.appliedCommissionMinor || 0;

  return {
    range,
    metrics: {
      providers,
      salons: salonsCount,
      stylists: stylistsCount,
      pending,
      approved,
      changes,
      rejected,
      suspended,
      draft,
      services: activeServices,
      totalServices,
      packages: totalPackages,
      offers: totalOffers,
      appointments,
      upcoming,
      confirmed,
      completed,
      cancelled,
      pendingPayment,
      revenueMinor,
      commissionMinor,
      netProviderMinor: Math.max(0, revenueMinor - commissionMinor),
      paidTxCount,
      pendingTxCount,
      failedTxCount,
      reviews: reviewsCount,
      avgRating: reviewAgg._avg.rating ? Number(reviewAgg._avg.rating.toFixed(1)) : null,
    },
    verificationDistribution: [
      { key: "APPROVED", label: "Verified", count: approved, color: "#10b981", href: "/admin/verified-salons" },
      { key: "PENDING_REVIEW", label: "Pending Review", count: pending, color: "#f59e0b", href: "/admin/pending-providers" },
      { key: "CHANGES_REQUESTED", label: "Changes Requested", count: changes, color: "#f97316", href: "/admin/changes-requested-salons" },
      { key: "REJECTED", label: "Rejected", count: rejected, color: "#ef4444", href: "/admin/rejected-salons" },
      { key: "SUSPENDED", label: "Suspended", count: suspended, color: "#64748b", href: "/admin/suspended-salons" },
      { key: "DRAFT", label: "Draft / Incomplete", count: draft, color: "#cbd5e1", href: "/admin/pending-providers" },
    ],
    appointmentDistribution: [
      { key: "CONFIRMED", label: "Confirmed", count: confirmed, color: "#10b981" },
      { key: "COMPLETED", label: "Completed", count: completed, color: "#3b82f6" },
      { key: "UPCOMING", label: "Upcoming", count: upcoming, color: "#0f172a" },
      { key: "CANCELLED", label: "Cancelled", count: cancelled, color: "#ef4444" },
      { key: "PAYMENT", label: "Payment Pending/Failed", count: pendingPayment, color: "#f59e0b" },
    ],
    revenueTrend: Array.from(trendMap.values()).slice(-10),
    queue: queue.map((row) => {
      const salon = salonMap.get(row.userId);
      return {
        id: row.id,
        name: salon?.name || row.user.name,
        ownerName: row.user.name,
        email: row.user.email,
        providerType: salon?.providerType || "SALON",
        city: salon?.city || "",
        documents: row.documents.length,
        submittedAt: row.submittedAt,
      };
    }),
    recentBookings: recentBookings.map((row) => {
      const salon = salonMap.get(row.providerId);
      return {
        id: row.id,
        member: row.member.name,
        provider: salon?.name || row.provider.name,
        ownerName: row.provider.name,
        service: row.notes || "Beauty Service",
        status: row.status,
        paymentStatus: row.paymentOrder?.status || null,
        startsAt: row.startsAt,
        amountMinor: row.amountMinor,
      };
    }),
    recentProviders: recentProviders.map((row) => {
      const salon = salonMap.get(row.userId);
      return {
        id: row.id,
        name: salon?.name || row.user.name,
        ownerName: row.user.name,
        email: row.user.email,
        providerType: salon?.providerType || "SALON",
        status: row.status,
        isDemo: salon?.isDemo || false,
        createdAt: row.createdAt,
      };
    }),
    recentDecisions: recentDecisions.map((row) => {
      const salon = salonMap.get(row.request.userId);
      return {
        id: row.id,
        requestId: row.request.id,
        name: salon?.name || row.request.user.name,
        fromStatus: row.fromStatus,
        toStatus: row.toStatus,
        note: row.note,
        createdAt: row.createdAt,
      };
    }),
    categories: categories.map((row) => ({ category: row.category, count: row._count._all })),
    recentReviews: recentReviews.map((row) => {
      const salon = salonMap.get(row.subjectUserId);
      return {
        id: row.id,
        member: row.author.name,
        provider: salon?.name || row.subject.name,
        rating: row.rating,
        comment: row.comment,
        createdAt: row.createdAt,
      };
    }),
  };
}

export async function glowAdminQueue(status: VerificationStatus, search: URLSearchParams) {
  const page = paging(search);
  const q = search.get("q")?.trim().toLowerCase() || "";
  const providerType = search.get("providerType")?.trim() || "ALL";
  const cityFilter = search.get("city")?.trim() || "ALL";
  const docStatus = search.get("docStatus")?.trim() || "ALL";
  const completion = search.get("completion")?.trim() || "ALL";
  const sort = search.get("sort") || "newest";

  const rows = await prisma.verificationRequest.findMany({
    where: { module: "GLOW_SPACE", status },
    include: {
      user: { select: { id: true, name: true, email: true, phone: true } },
      documents: { select: { id: true, kind: true, createdAt: true } },
      history: { orderBy: { createdAt: "desc" }, take: 3 },
    },
    orderBy: { updatedAt: "desc" },
  });

  const userIds = rows.map((row) => row.userId);
  const [salons, serviceCounts, bookingCounts, reviewAggs] = userIds.length
    ? await Promise.all([
        prisma.salon.findMany({
          where: { ownerId: { in: userIds } },
          select: { id: true, ownerId: true, name: true, city: true, providerType: true, photoFileId: true, profileData: true, isDemo: true },
        }),
        prisma.salonService.groupBy({ by: ["salonId"], where: { active: true, salon: { ownerId: { in: userIds } } }, _count: { _all: true } }),
        prisma.booking.groupBy({ by: ["providerId"], where: { module: "GLOW_SPACE", providerId: { in: userIds } }, _count: { _all: true } }),
        prisma.review.groupBy({ by: ["subjectUserId"], where: { module: "GLOW_SPACE", subjectUserId: { in: userIds } }, _avg: { rating: true }, _count: { _all: true } }),
      ])
    : [[], [], [], []];

  const salonMap = new Map(salons.map((s) => [s.ownerId, s]));
  const serviceMap = new Map(serviceCounts.map((s) => [s.salonId, s._count._all]));
  const bookingMap = new Map(bookingCounts.map((b) => [b.providerId, b._count._all]));
  const reviewMap = new Map(reviewAggs.map((r) => [r.subjectUserId, { avg: r._avg.rating, count: r._count._all }]));

  const mapped = rows.map((row) => {
    const salon = salonMap.get(row.userId);
    const profile = mergeGlowProfile(salon?.profileData, { name: row.user.name });
    const assessment = assessGlowProfile(profile);
    const salonName = salon?.name || profile.identity.businessName || row.user.name;
    const city = (salon?.city && salon.city !== "Pending" ? salon.city : profile.location.city) || "";
    const pType = salon?.providerType || profile.identity.providerType || "SALON";
    const rev = reviewMap.get(row.userId);
    return {
      id: row.id,
      userId: row.userId,
      name: row.user.name,
      email: row.user.email,
      phone: row.user.phone,
      salonName,
      city,
      providerType: pType,
      isDemo: salon?.isDemo || false,
      photoFileId: salon?.photoFileId || null,
      documents: row.documents.length,
      percent: assessment.percent,
      readyToSubmit: assessment.readyToSubmit,
      submittedAt: row.submittedAt,
      updatedAt: row.updatedAt,
      reviewNote: row.reviewNote,
      reviewedAt: row.reviewedAt,
      status: row.status,
      resubmitted: row.history.length > 1 && row.history[0]?.toStatus === "PENDING_REVIEW",
      activeServices: salon ? serviceMap.get(salon.id) || 0 : 0,
      appointmentCount: bookingMap.get(row.userId) || 0,
      avgRating: rev?.avg ? Number(rev.avg.toFixed(1)) : null,
      reviewCount: rev?.count || 0,
    };
  });

  const cities = Array.from(new Set(mapped.map((m) => m.city).filter(Boolean))).sort();
  const sevenDaysAgo = Date.now() - 7 * 86_400_000;
  const summary = {
    total: mapped.length,
    salons: mapped.filter((m) => m.providerType === "SALON").length,
    stylists: mapped.filter((m) => m.providerType === "INDEPENDENT").length,
    missingDocs: mapped.filter((m) => m.documents === 0).length,
    recentCount: mapped.filter((m) => (m.submittedAt ? m.submittedAt.getTime() >= sevenDaysAgo : false)).length,
  };

  let filtered = mapped.filter((item) => {
    if (q) {
      const hay = `${item.salonName} ${item.name} ${item.email} ${item.city}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    if (providerType !== "ALL" && item.providerType !== providerType) return false;
    if (cityFilter !== "ALL" && item.city !== cityFilter) return false;
    if (docStatus === "WITH_DOCS" && item.documents === 0) return false;
    if (docStatus === "MISSING_DOCS" && item.documents > 0) return false;
    if (completion === "READY" && item.percent < 100) return false;
    if (completion === "INCOMPLETE" && item.percent >= 100) return false;
    return true;
  });

  filtered = filtered.sort((a, b) => {
    if (sort === "oldest") return (a.submittedAt?.getTime() || a.updatedAt.getTime()) - (b.submittedAt?.getTime() || b.updatedAt.getTime());
    if (sort === "completion_desc") return b.percent - a.percent;
    if (sort === "name_asc") return a.salonName.localeCompare(b.salonName);
    return (b.submittedAt?.getTime() || b.updatedAt.getTime()) - (a.submittedAt?.getTime() || a.updatedAt.getTime());
  });

  const total = filtered.length;
  const items = filtered.slice(page.skip, page.skip + page.take);

  return {
    items,
    summary,
    cities,
    ...pageMeta(total, page.page, page.pageSize),
    status,
  };
}

export async function glowAdminApplication(requestId: string) {
  const row = await prisma.verificationRequest.findFirst({
    where: { id: requestId, module: "GLOW_SPACE" },
    include: {
      user: true,
      documents: { include: { file: true } },
      history: { orderBy: { createdAt: "desc" } },
    },
  });
  if (!row) throw new AppError("Application not found.", 404, "NOT_FOUND");
  const salon = await prisma.salon.findUnique({
    where: { ownerId: row.userId },
    include: { services: true, stylists: true, gallery: true, blockedDates: true, offers: true, packages: true },
  });
  const actorIds = Array.from(new Set(row.history.map((h) => h.actorId).filter((id): id is string => Boolean(id))));
  const actors = actorIds.length
    ? await prisma.user.findMany({ where: { id: { in: actorIds } }, select: { id: true, name: true, role: true } })
    : [];
  const actorMap = new Map(actors.map((a) => [a.id, a]));

  const [appointmentsCount, reviewsAgg] = await Promise.all([
    prisma.booking.count({ where: { module: "GLOW_SPACE", providerId: row.userId } }),
    prisma.review.aggregate({ where: { module: "GLOW_SPACE", subjectUserId: row.userId }, _avg: { rating: true }, _count: { _all: true } }),
  ]);

  const profile = mergeGlowProfile(salon?.profileData, { name: row.user.name, phone: row.user.phone || "" });
  const documentsWithStatus = await Promise.all(
    row.documents.map(async (doc) => ({
      ...doc,
      fileExists: await storedFileExists(doc.file.storageKey),
    })),
  );
  return {
    request: { ...row, documents: documentsWithStatus },
    salon,
    profile,
    assessment: assessGlowProfile(profile),
    actorMap: Object.fromEntries(actorMap),
    stats: {
      servicesCount: salon?.services.length || 0,
      appointmentsCount,
      reviewsCount: reviewsAgg._count._all,
      avgRating: reviewsAgg._avg.rating ? Number(reviewsAgg._avg.rating.toFixed(1)) : null,
    },
  };
}

export async function glowAdminServices(search: URLSearchParams) {
  const page = paging(search);
  const q = search.get("q")?.trim() || "";
  const category = search.get("category")?.trim() || "ALL";
  const providerId = search.get("providerId")?.trim() || "ALL";
  const status = search.get("status")?.trim() || "ALL";
  const mode = search.get("mode")?.trim() || "ALL";
  const sort = search.get("sort") || "name_asc";

  const where: Prisma.SalonServiceWhereInput = {
    ...(q ? { OR: [{ name: { contains: q, mode: "insensitive" } }, { category: { contains: q, mode: "insensitive" } }, { salon: { name: { contains: q, mode: "insensitive" } } }] } : {}),
    ...(category !== "ALL" ? { category } : {}),
    ...(providerId !== "ALL" ? { salonId: providerId } : {}),
    ...(status === "ACTIVE" ? { active: true } : status === "INACTIVE" ? { active: false } : {}),
    ...(mode !== "ALL" ? { mode } : {}),
  };

  const orderBy: Prisma.SalonServiceOrderByWithRelationInput =
    sort === "price_desc"
      ? { priceMinor: "desc" }
      : sort === "price_asc"
        ? { priceMinor: "asc" }
        : sort === "duration_desc"
          ? { durationMin: "desc" }
          : { name: "asc" };

  const [total, services, allStats, categoryGroups, salonsList] = await Promise.all([
    prisma.salonService.count({ where }),
    prisma.salonService.findMany({
      where,
      include: { salon: { select: { id: true, name: true, city: true, providerType: true, ownerId: true, isDemo: true } } },
      orderBy,
      skip: page.skip,
      take: page.take,
    }),
    prisma.salonService.groupBy({ by: ["active"], _count: { _all: true } }),
    prisma.salonService.groupBy({ by: ["category"], _count: { _all: true }, orderBy: { category: "asc" } }),
    prisma.salon.findMany({ where: { services: { some: {} } }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
  ]);

  const activeCount = allStats.find((s) => s.active)?._count._all || 0;
  const inactiveCount = allStats.find((s) => !s.active)?._count._all || 0;

  return {
    items: services,
    summary: {
      totalServices: activeCount + inactiveCount,
      activeServices: activeCount,
      inactiveServices: inactiveCount,
      categoriesCount: categoryGroups.length,
      providersCount: salonsList.length,
    },
    categories: categoryGroups.map((c) => c.category),
    providers: salonsList,
    ...pageMeta(total, page.page, page.pageSize),
  };
}

export async function glowAdminPackagesAndOffers(search: URLSearchParams) {
  const q = search.get("q")?.trim().toLowerCase() || "";
  const status = search.get("status")?.trim() || "ALL";
  const now = new Date();

  const [packages, offers] = await Promise.all([
    prisma.salonPackage.findMany({
      include: { salon: { select: { id: true, name: true, city: true, providerType: true, isDemo: true } } },
      orderBy: { name: "asc" },
    }),
    prisma.salonOffer.findMany({
      include: { salon: { select: { id: true, name: true, city: true, providerType: true, isDemo: true } } },
      orderBy: { title: "asc" },
    }),
  ]);

  const enrichedPackages = packages.map((pkg) => {
    const includedList = Array.isArray(pkg.included) ? pkg.included : [];
    return { ...pkg, includedCount: includedList.length };
  });

  const enrichedOffers = offers.map((offer) => {
    const isExpired = Boolean(offer.endsAt && offer.endsAt < now);
    return { ...offer, isExpired, effectiveStatus: isExpired ? "EXPIRED" : offer.active ? "ACTIVE" : "INACTIVE" };
  });

  const summary = {
    totalPackages: enrichedPackages.length,
    activePackages: enrichedPackages.filter((p) => p.active).length,
    totalOffers: enrichedOffers.length,
    activeOffers: enrichedOffers.filter((o) => o.effectiveStatus === "ACTIVE").length,
    expiredOffers: enrichedOffers.filter((o) => o.isExpired).length,
  };

  const filteredPackages = enrichedPackages.filter((p) => {
    if (q && !`${p.name} ${p.salon.name} ${p.description}`.toLowerCase().includes(q)) return false;
    if (status === "ACTIVE" && !p.active) return false;
    if (status === "INACTIVE" && p.active) return false;
    return true;
  });

  const filteredOffers = enrichedOffers.filter((o) => {
    if (q && !`${o.title} ${o.salon.name} ${o.description}`.toLowerCase().includes(q)) return false;
    if (status === "ACTIVE" && o.effectiveStatus !== "ACTIVE") return false;
    if (status === "EXPIRED" && !o.isExpired) return false;
    if (status === "INACTIVE" && o.active) return false;
    return true;
  });

  return { summary, packages: filteredPackages, offers: filteredOffers };
}

export async function glowAdminCatalog(search: URLSearchParams) {
  const [servicesRes, pkgRes] = await Promise.all([glowAdminServices(search), glowAdminPackagesAndOffers(search)]);
  return {
    services: servicesRes.items,
    packages: pkgRes.packages,
    offers: pkgRes.offers,
    page: servicesRes.page,
    pageSize: servicesRes.pageSize,
    total: servicesRes.total,
    pageCount: servicesRes.pageCount,
  };
}

export async function glowAdminAppointments(search: URLSearchParams) {
  const page = paging(search);
  const q = search.get("q")?.trim() || "";
  const status = search.get("status")?.trim() || "";
  const paymentStatus = search.get("paymentStatus")?.trim() || "";
  const startDate = search.get("startDate")?.trim() || "";
  const endDate = search.get("endDate")?.trim() || "";
  const now = new Date();

  const startsFilter = dateFilter(
    startDate ? new Date(startDate) : undefined,
    endDate ? new Date(`${endDate}T23:59:59.999Z`) : undefined,
  );

  const where: Prisma.BookingWhereInput = {
    module: "GLOW_SPACE",
    ...(status ? { status: status as Prisma.EnumBookingStatusFilter["equals"] } : {}),
    ...(paymentStatus ? { paymentOrder: { status: paymentStatus as Prisma.EnumPaymentStatusFilter["equals"] } } : {}),
    ...(startsFilter ? { startsAt: startsFilter } : {}),
    ...(q
      ? {
          OR: [
            { id: { contains: q, mode: "insensitive" } },
            { notes: { contains: q, mode: "insensitive" } },
            { member: { name: { contains: q, mode: "insensitive" } } },
            { provider: { name: { contains: q, mode: "insensitive" } } },
          ],
        }
      : {}),
  };

  const [
    total,
    allTotal,
    upcomingCount,
    confirmedCount,
    completedCount,
    cancelledCount,
    paymentIssueCount,
  ] = await Promise.all([
    prisma.booking.count({ where }),
    prisma.booking.count({ where: { module: "GLOW_SPACE" } }),
    prisma.booking.count({ where: { module: "GLOW_SPACE", startsAt: { gte: now }, status: { in: ["PENDING", "CONFIRMED"] } } }),
    prisma.booking.count({ where: { module: "GLOW_SPACE", status: "CONFIRMED" } }),
    prisma.booking.count({ where: { module: "GLOW_SPACE", status: "COMPLETED" } }),
    prisma.booking.count({ where: { module: "GLOW_SPACE", status: "CANCELLED" } }),
    prisma.booking.count({ where: { module: "GLOW_SPACE", paymentOrder: { status: { in: ["CREATED", "PENDING", "FAILED"] } } } }),
  ]);

  const items = await prisma.booking.findMany({
    where,
    include: {
      member: { select: { id: true, name: true, email: true, phone: true } },
      provider: { select: { id: true, name: true, email: true } },
      paymentOrder: {
        select: {
          id: true,
          status: true,
          amountMinor: true,
          appliedCommissionMinor: true,
          createdAt: true,
        },
      },
    },
    orderBy: { startsAt: "desc" },
    skip: page.skip,
    take: page.take,
  });

  const providerIds = Array.from(new Set(items.map((i) => i.providerId)));
  const salons = providerIds.length
    ? await prisma.salon.findMany({
        where: { ownerId: { in: providerIds } },
        select: { ownerId: true, name: true, city: true, providerType: true, isDemo: true },
      })
    : [];
  const salonMap = new Map(salons.map((s) => [s.ownerId, s]));

  return {
    summary: {
      total: allTotal,
      upcoming: upcomingCount,
      confirmed: confirmedCount,
      completed: completedCount,
      cancelled: cancelledCount,
      paymentIssue: paymentIssueCount,
    },
    items: items.map((item) => {
      const salon = salonMap.get(item.providerId);
      return {
        id: item.id,
        member: item.member.name,
        memberEmail: item.member.email,
        memberPhone: item.member.phone,
        provider: salon?.name || item.provider.name,
        ownerName: item.provider.name,
        providerType: salon?.providerType || "SALON",
        city: salon?.city || "",
        isDemo: salon?.isDemo || false,
        service: item.notes || "Beauty Service",
        startsAt: item.startsAt,
        endsAt: item.endsAt,
        status: item.status,
        amountMinor: item.amountMinor,
        paymentStatus: item.paymentOrder?.status || null,
        paymentId: item.paymentOrder?.id || null,
        gateway: "SANDBOX",
        gatewayRef: item.paymentOrder?.id || null,
        commissionMinor: item.paymentOrder?.appliedCommissionMinor || 0,
      };
    }),
    ...pageMeta(total, page.page, page.pageSize),
  };
}

export async function glowAdminReviews(search?: URLSearchParams) {
  const q = search?.get("q")?.trim().toLowerCase() || "";
  const ratingFilter = Number(search?.get("rating") || 0);

  const rows = await prisma.review.findMany({
    where: { module: "GLOW_SPACE" },
    include: {
      author: { select: { name: true, email: true } },
      subject: { select: { id: true, name: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 100,
  });

  const ownerIds = Array.from(new Set(rows.map((r) => r.subjectUserId)));
  const salons = ownerIds.length
    ? await prisma.salon.findMany({ where: { ownerId: { in: ownerIds } }, select: { ownerId: true, name: true, providerType: true } })
    : [];
  const salonMap = new Map(salons.map((s) => [s.ownerId, s]));

  const distribution = [5, 4, 3, 2, 1].map((stars) => ({
    stars,
    count: rows.filter((r) => r.rating === stars).length,
  }));

  const avgRating = rows.length ? Number((rows.reduce((sum, r) => sum + r.rating, 0) / rows.length).toFixed(1)) : null;

  const items = rows
    .map((r) => {
      const salon = salonMap.get(r.subjectUserId);
      return {
        id: r.id,
        member: r.author.name,
        provider: salon?.name || r.subject.name,
        ownerName: r.subject.name,
        providerType: salon?.providerType || "SALON",
        rating: r.rating,
        comment: r.comment,
        bookingId: r.bookingId,
        createdAt: r.createdAt,
      };
    })
    .filter((r) => {
      if (ratingFilter && r.rating !== ratingFilter) return false;
      if (q && !`${r.member} ${r.provider} ${r.comment || ""}`.toLowerCase().includes(q)) return false;
      return true;
    });

  return {
    summary: {
      total: rows.length,
      avgRating,
      verifiedCount: rows.filter((r) => Boolean(r.bookingId)).length,
      positiveCount: rows.filter((r) => r.rating >= 4).length,
    },
    distribution,
    items,
  };
}
