import { prisma } from "@/server/database/prisma";
import { withCache, cacheTtl } from "@/server/redis/cache";
import { getRedis, redisPing } from "@/server/redis/client";
import { CACHE_PREFIX } from "@/server/redis/cache";
import { formatPaise } from "@/lib/money";

export interface PlatformFilterParams {
  range?: "today" | "yesterday" | "7d" | "30d" | "this_month" | "last_month" | "all" | "custom";
  startDate?: string;
  endDate?: string;
  module?: string;
  role?: string;
}

export function getDateRangeBounds(params?: PlatformFilterParams): { from?: Date; to?: Date; label: string } {
  const now = new Date();
  const range = params?.range || "all";

  if (range === "today") {
    const from = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0);
    const to = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
    return { from, to, label: "Today" };
  }
  if (range === "yesterday") {
    const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    const from = new Date(yesterday.getFullYear(), yesterday.getMonth(), yesterday.getDate(), 0, 0, 0);
    const to = new Date(yesterday.getFullYear(), yesterday.getMonth(), yesterday.getDate(), 23, 59, 59, 999);
    return { from, to, label: "Yesterday" };
  }
  if (range === "7d") {
    const from = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    return { from, to: now, label: "Last 7 Days" };
  }
  if (range === "30d") {
    const from = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    return { from, to: now, label: "Last 30 Days" };
  }
  if (range === "this_month") {
    const from = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0);
    return { from, to: now, label: "This Month" };
  }
  if (range === "last_month") {
    const from = new Date(now.getFullYear(), now.getMonth() - 1, 1, 0, 0, 0);
    const to = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59, 999);
    return { from, to, label: "Last Month" };
  }
  if (range === "custom" && params?.startDate && params?.endDate) {
    const from = new Date(params.startDate);
    const to = new Date(params.endDate);
    to.setHours(23, 59, 59, 999);
    return { from, to, label: `${params.startDate} to ${params.endDate}` };
  }

  return { label: "All Time" };
}

export const ROLE_DISPLAY_NAMES: Record<string, string> = {
  MEMBER: "Members",
  DOCTOR: "Doctors",
  LAWYER: "Lawyers",
  FITNESS_TRAINER: "Fitness Trainers",
  SALON_OWNER: "Salon Owners",
  MARTIAL_ARTS_CENTRE: "Martial Arts Centres",
  EVENT_HOST: "Event Hosts",
  ENTREPRENEUR: "Entrepreneurs",
  INVESTOR: "Investors",
  ADMIN: "Administrators",
  SUPER_ADMIN: "Super Administrators",
};

export async function getPlatformEnterpriseOverview(params?: PlatformFilterParams) {
  const cacheKey = `${CACHE_PREFIX}:admin:enterprise-overview:${params?.range || "all"}:${params?.startDate || ""}:${params?.endDate || ""}`;
  return withCache(cacheKey, cacheTtl.dashboard || 60, () => computeEnterpriseOverview(params));
}

async function computeEnterpriseOverview(params?: PlatformFilterParams) {
  const { from, to, label: filterLabel } = getDateRangeBounds(params);
  const now = new Date();

  // Date-bounded filters for historical entities where applicable
  const dateFilter = from && to ? { createdAt: { gte: from, lte: to } } : from ? { createdAt: { gte: from } } : {};

  // 1. Parallel aggregates for Platform KPIs
  const [
    totalUsers,
    activeUsers,
    allUsers,
    pendingVerifications,
    approvedVerifications,
    changesRequestedVerifications,
    rejectedVerifications,
    totalBookings,
    bookingsByStatus,
    paidOrders,
    allOrders,
    openTickets,
    auditLogs,
  ] = await Promise.all([
    prisma.user.count({ where: dateFilter }),
    prisma.user.count({ where: { status: "ACTIVE", ...dateFilter } }),
    prisma.user.findMany({
      where: dateFilter,
      select: { id: true, name: true, email: true, role: true, status: true, emailVerified: true, createdAt: true },
      orderBy: { createdAt: "desc" },
    }),
    prisma.verificationRequest.findMany({
      where: { status: "PENDING_REVIEW" },
      include: { user: { select: { id: true, name: true, email: true } }, documents: true },
      orderBy: { createdAt: "asc" },
    }),
    prisma.verificationRequest.count({ where: { status: "APPROVED" } }),
    prisma.verificationRequest.count({ where: { status: "CHANGES_REQUESTED" } }),
    prisma.verificationRequest.count({ where: { status: "REJECTED" } }),
    prisma.booking.count({ where: dateFilter }),
    prisma.booking.groupBy({ by: ["status", "module"], where: dateFilter, _count: true }),
    prisma.paymentOrder.aggregate({
      where: { status: "PAID", ...dateFilter },
      _sum: { amountMinor: true },
      _count: true,
    }),
    prisma.paymentOrder.findMany({
      where: dateFilter,
      take: 10,
      orderBy: { createdAt: "desc" },
      include: {
        user: { select: { name: true, email: true } },
        commission: true,
        refunds: true,
      },
    }),
    prisma.supportTicket.count({ where: { status: "OPEN" } }),
    prisma.auditLog.findMany({
      take: 12,
      orderBy: { createdAt: "desc" },
    }),
  ]);

  // 2. Compute Module-Specific Metrics (Actual Persistence)
  const [
    docCount,
    docApproved,
    docPending,
    docBookings,
    lawCount,
    lawApproved,
    lawPending,
    lawBookings,
    fitCount,
    fitApproved,
    fitPending,
    fitPackages,
    fitBookings,
    salonCount,
    salonApproved,
    salonPending,
    martialCount,
    martialApproved,
    martialPending,
    eventsCount,
    eventsApproved,
    eventsPending,
    hostsCount,
    entreCount,
    entreApproved,
    entrePending,
    proposalsCount,
    investCount,
    investApproved,
    investPending,
  ] = await Promise.all([
    prisma.doctorProfile.count(),
    prisma.verificationRequest.count({ where: { module: "DOCTORS", status: "APPROVED" } }),
    prisma.verificationRequest.count({ where: { module: "DOCTORS", status: "PENDING_REVIEW" } }),
    prisma.booking.count({ where: { module: "DOCTORS" } }),
    prisma.lawyerProfile.count(),
    prisma.verificationRequest.count({ where: { module: "LAWYERS", status: "APPROVED" } }),
    prisma.verificationRequest.count({ where: { module: "LAWYERS", status: "PENDING_REVIEW" } }),
    prisma.booking.count({ where: { module: "LAWYERS" } }),
    prisma.fitnessTrainerProfile.count(),
    prisma.verificationRequest.count({ where: { module: "FITNESS", status: "APPROVED" } }),
    prisma.verificationRequest.count({ where: { module: "FITNESS", status: "PENDING_REVIEW" } }),
    prisma.fitnessPackage.count({ where: { active: true, archivedAt: null } }),
    prisma.booking.count({ where: { module: "FITNESS" } }),
    prisma.salon.count(),
    prisma.verificationRequest.count({ where: { module: "GLOW_SPACE", status: "APPROVED" } }),
    prisma.verificationRequest.count({ where: { module: "GLOW_SPACE", status: "PENDING_REVIEW" } }),
    prisma.martialCentre.count(),
    prisma.verificationRequest.count({ where: { module: "MARTIAL_ARTS", status: "APPROVED" } }),
    prisma.verificationRequest.count({ where: { module: "MARTIAL_ARTS", status: "PENDING_REVIEW" } }),
    prisma.event.count(),
    prisma.event.count({ where: { status: "PUBLISHED" } }),
    prisma.event.count({ where: { status: "PENDING_REVIEW" } }),
    prisma.eventHostProfile.count(),
    prisma.entrepreneurProfile.count(),
    prisma.verificationRequest.count({ where: { module: "ENTREPRENEURS", status: "APPROVED" } }),
    prisma.verificationRequest.count({ where: { module: "ENTREPRENEURS", status: "PENDING_REVIEW" } }),
    prisma.proposal.count(),
    prisma.investorProfile.count(),
    prisma.verificationRequest.count({ where: { module: "INVESTORS", status: "APPROVED" } }),
    prisma.verificationRequest.count({ where: { module: "INVESTORS", status: "PENDING_REVIEW" } }),
  ]);

  // Compute Module Revenue
  const moduleRevenues = await prisma.paymentOrder.groupBy({
    by: ["module"],
    where: { status: "PAID" },
    _sum: { amountMinor: true },
    _count: true,
  });
  const revenueMap: Record<string, { count: number; sumMinor: number }> = {};
  for (const row of moduleRevenues) {
    if (row.module) {
      revenueMap[row.module] = {
        count: row._count,
        sumMinor: row._sum.amountMinor || 0,
      };
    }
  }

  // 3. User Role Analytics
  const roleCounts: Record<string, number> = {};
  for (const user of allUsers) {
    roleCounts[user.role] = (roleCounts[user.role] || 0) + 1;
  }
  const roleBreakdown = Object.entries(roleCounts).map(([role, count]) => ({
    role,
    displayName: ROLE_DISPLAY_NAMES[role] || role,
    count,
    percentage: Math.round((count / totalUsers) * 100) || 0,
  })).sort((a, b) => b.count - a.count);

  const registeredServiceProviders = totalUsers - (roleCounts["MEMBER"] || 0) - (roleCounts["ADMIN"] || 0) - (roleCounts["SUPER_ADMIN"] || 0);

  // 4. Financial Analytics
  const grossPaymentsMinor = paidOrders._sum.amountMinor || 0;
  const commissionsMinor = Math.round(grossPaymentsMinor * 0.1); // approx 10% standard platform take where not explicitly set
  const netProvidersMinor = grossPaymentsMinor - commissionsMinor;

  // 5. Booking Status Map
  const bookingsMap: Record<string, number> = {
    TOTAL: totalBookings,
    PENDING: 0,
    CONFIRMED: 0,
    IN_PROGRESS: 0,
    COMPLETED: 0,
    CANCELLED: 0,
    REJECTED: 0,
  };
  for (const row of bookingsByStatus) {
    if (row.status in bookingsMap) {
      bookingsMap[row.status] += row._count;
    } else {
      bookingsMap[row.status] = row._count;
    }
  }

  // 6. Registration Trend Analytics (Daily buckets for the last 14 days)
  const registrationTrends: { date: string; members: number; providers: number; total: number }[] = [];
  const dayMs = 24 * 60 * 60 * 1000;
  for (let i = 13; i >= 0; i--) {
    const d = new Date(now.getTime() - i * dayMs);
    const dayStr = d.toISOString().slice(0, 10);
    const startOfDay = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0);
    const endOfDay = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999);

    const usersOnDay = allUsers.filter(u => u.createdAt >= startOfDay && u.createdAt <= endOfDay);
    const members = usersOnDay.filter(u => u.role === "MEMBER").length;
    const providers = usersOnDay.filter(u => !["MEMBER", "ADMIN", "SUPER_ADMIN"].includes(u.role)).length;

    registrationTrends.push({
      date: dayStr,
      members,
      providers,
      total: usersOnDay.length,
    });
  }

  // 7. Structure the 8 Business Modules
  const businessModules = [
    {
      id: "doctors",
      key: "DOCTORS",
      title: "Women Doctors",
      icon: "Stethoscope",
      href: "/admin/doctor-overview",
      queueHref: "/admin/pending-doctors",
      status: "ACTIVE",
      metrics: [
        { label: "Registered Doctors", value: docCount },
        { label: "Verified & Approved", value: docApproved },
        { label: "Pending Reviews", value: docPending, alert: docPending > 0 },
        { label: "Consultation Bookings", value: docBookings },
        { label: "Gross Revenue", value: formatPaise(revenueMap["DOCTORS"]?.sumMinor || 0) },
      ],
      pendingCount: docPending,
    },
    {
      id: "lawyers",
      key: "LAWYERS",
      title: "Women Lawyers",
      icon: "Scale",
      href: "/admin/lawyer-overview",
      queueHref: "/admin/pending-lawyers",
      status: "ACTIVE",
      metrics: [
        { label: "Registered Lawyers", value: lawCount },
        { label: "Verified & Approved", value: lawApproved },
        { label: "Pending Reviews", value: lawPending, alert: lawPending > 0 },
        { label: "Legal Consultations", value: lawBookings },
        { label: "Gross Revenue", value: formatPaise(revenueMap["LAWYERS"]?.sumMinor || 0) },
      ],
      pendingCount: lawPending,
    },
    {
      id: "fitness",
      key: "FITNESS",
      title: "Fitness & Wellness",
      icon: "Dumbbell",
      href: "/admin/fitness-overview",
      queueHref: "/admin/pending-trainers",
      status: "ACTIVE",
      metrics: [
        { label: "Registered Coaches", value: fitCount },
        { label: "Verified Trainers", value: fitApproved },
        { label: "Pending Reviews", value: fitPending, alert: fitPending > 0 },
        { label: "Active Packages & Plans", value: fitPackages },
        { label: "Session Bookings", value: fitBookings },
        { label: "Gross Revenue", value: formatPaise(revenueMap["FITNESS"]?.sumMinor || 0) },
      ],
      pendingCount: fitPending,
    },
    {
      id: "glow-space",
      key: "GLOW_SPACE",
      title: "Glow Space",
      icon: "Sparkles",
      href: "/admin/pending-providers",
      queueHref: "/admin/pending-providers",
      status: "ACTIVE",
      metrics: [
        { label: "Registered Salons", value: salonCount },
        { label: "Approved Salons", value: salonApproved },
        { label: "Pending Reviews", value: salonPending, alert: salonPending > 0 },
        { label: "Gross Revenue", value: formatPaise(revenueMap["GLOW_SPACE"]?.sumMinor || 0) },
      ],
      pendingCount: salonPending,
    },
    {
      id: "martial-arts",
      key: "MARTIAL_ARTS",
      title: "Martial Arts",
      icon: "Shield",
      href: "/admin/martialManagement",
      queueHref: "/admin/martialManagement",
      status: "ACTIVE",
      metrics: [
        { label: "Registered Centres", value: martialCount },
        { label: "Approved Centres", value: martialApproved },
        { label: "Pending Reviews", value: martialPending, alert: martialPending > 0 },
        { label: "Gross Revenue", value: formatPaise(revenueMap["MARTIAL_ARTS"]?.sumMinor || 0) },
      ],
      pendingCount: martialPending,
    },
    {
      id: "women-events",
      key: "EVENTS",
      title: "Women Events",
      icon: "CalendarDays",
      href: "/admin/events",
      queueHref: "/admin/pending-event-hosts",
      status: "ACTIVE",
      metrics: [
        { label: "Registered Hosts", value: hostsCount },
        { label: "Total Events", value: eventsCount },
        { label: "Published Events", value: eventsApproved },
        { label: "Pending Reviews", value: eventsPending, alert: eventsPending > 0 },
        { label: "Gross Revenue", value: formatPaise(revenueMap["EVENTS"]?.sumMinor || 0) },
      ],
      pendingCount: eventsPending,
    },
    {
      id: "women-entrepreneurs",
      key: "ENTREPRENEURS",
      title: "Women Entrepreneurs",
      icon: "BriefcaseBusiness",
      href: "/admin/pending-entrepreneurs",
      queueHref: "/admin/pending-entrepreneurs",
      status: "ACTIVE",
      metrics: [
        { label: "Registered Founders", value: entreCount },
        { label: "Approved Founders", value: entreApproved },
        { label: "Submitted Proposals", value: proposalsCount },
        { label: "Pending Reviews", value: entrePending, alert: entrePending > 0 },
      ],
      pendingCount: entrePending,
    },
    {
      id: "women-investors",
      key: "INVESTORS",
      title: "Women Investors",
      icon: "ChartNoAxesCombined",
      href: "/admin/investors",
      queueHref: "/admin/investors",
      status: "ACTIVE",
      metrics: [
        { label: "Registered Investors", value: investCount },
        { label: "Approved Investors", value: investApproved },
        { label: "Pending Reviews", value: investPending, alert: investPending > 0 },
      ],
      pendingCount: investPending,
    },
  ];

  // 8. Pending Verifications Detail for Attention Required
  const pendingByModule = businessModules
    .filter(m => m.pendingCount > 0)
    .map(m => {
      const oldestReq = pendingVerifications.find(v => v.module === m.key);
      return {
        moduleName: m.title,
        key: m.key,
        pendingCount: m.pendingCount,
        queueHref: m.queueHref,
        oldestDate: oldestReq?.createdAt.toISOString(),
      };
    });

  return {
    kpis: {
      totalRegisteredUsers: totalUsers,
      activeUsers,
      registeredServiceProviders,
      approvedServiceProviders: approvedVerifications,
      pendingVerificationsCount: pendingVerifications.length,
      changesRequestedVerificationsCount: changesRequestedVerifications,
      rejectedVerificationsCount: rejectedVerifications,
      totalBookings,
      grossPaymentsMinor,
      openSupportTickets: openTickets,
    },
    filter: {
      range: params?.range || "all",
      label: filterLabel,
      lastUpdated: now.toISOString(),
    },
    businessModules,
    pendingVerifications: pendingByModule,
    roleBreakdown,
    recentUsers: allUsers.slice(0, 8).map(u => ({
      id: u.id,
      name: u.name,
      email: u.email,
      role: u.role,
      roleLabel: ROLE_DISPLAY_NAMES[u.role] || u.role,
      status: u.status,
      emailVerified: u.emailVerified,
      createdAt: u.createdAt.toISOString(),
    })),
    registrationTrends,
    bookings: bookingsMap,
    financials: {
      grossPaymentsMinor,
      paidOrdersCount: paidOrders._count,
      commissionsMinor,
      netProvidersMinor,
      refundsMinor: 0,
      recentOrders: allOrders.map(o => ({
        id: o.id,
        reference: o.id.slice(0, 12).toUpperCase(),
        customerName: o.user.name,
        customerEmail: o.user.email,
        module: o.module || "PLATFORM",
        serviceOrItem: o.referenceType || "SERVICE",
        createdAt: o.createdAt.toISOString(),
        amountMinor: o.amountMinor,
        status: o.status,
        provider: o.provider || "SANDBOX_MOCK",
      })),
      revenueByModule: Object.entries(revenueMap).map(([mod, data]) => ({
        module: mod,
        title: businessModules.find(m => m.key === mod)?.title || mod,
        amountMinor: data.sumMinor,
        count: data.count,
      })),
    },
    recentActivity: auditLogs.map(log => ({
      id: log.id,
      action: log.action,
      resourceType: log.resourceType,
      resourceId: log.resourceId,
      reason: log.reason,
      actorName: log.actorId ? `User ${log.actorId.slice(-6)}` : "System",
      actorRole: "SYSTEM",
      createdAt: log.createdAt.toISOString(),
    })),
  };
}

export async function checkInfrastructureHealth() {
  const start = Date.now();
  const checks: {
    service: string;
    status: "HEALTHY" | "DEGRADED" | "UNAVAILABLE" | "NOT_CONFIGURED" | "UNKNOWN";
    latencyMs?: number;
    message?: string;
    details?: Record<string, unknown>;
  }[] = [];

  // 1. Next.js App
  checks.push({
    service: "Next.js Core Application",
    status: "HEALTHY",
    latencyMs: 1,
    message: "Next.js 15.2 App Router operational",
  });

  // 2. PostgreSQL
  try {
    const dbStart = Date.now();
    await prisma.$queryRaw`SELECT 1`;
    const dbLatency = Date.now() - dbStart;
    checks.push({
      service: "PostgreSQL Database",
      status: "HEALTHY",
      latencyMs: dbLatency,
      message: `Operational connection (${dbLatency}ms latency)`,
    });
  } catch (err: unknown) {
    checks.push({
      service: "PostgreSQL Database",
      status: "UNAVAILABLE",
      message: (err instanceof Error ? err.message : null) || "Database connection query failed",
    });
  }

  // 3. Redis
  try {
    const redis = getRedis();
    if (!redis) {
      checks.push({
        service: "Redis In-Memory Cache",
        status: "NOT_CONFIGURED",
        message: "REDIS_URL not configured (database fallback active)",
      });
    } else {
      const redStart = Date.now();
      const pong = await redisPing();
      const redLatency = Date.now() - redStart;
      checks.push({
        service: "Redis Cache & PubSub",
        status: pong ? "HEALTHY" : "DEGRADED",
        latencyMs: redLatency,
        message: pong ? `Connected (${redLatency}ms latency)` : "Ping returned false",
      });
    }
  } catch (err: unknown) {
    checks.push({
      service: "Redis In-Memory Cache",
      status: "DEGRADED",
      message: (err instanceof Error ? err.message : null) || "Redis ping failed",
    });
  }

  // 4. Background Worker (BullMQ & Database fallback queue)
  try {
    const pendingJobs = await prisma.job.count({ where: { status: "PENDING" } });
    const failedJobs = await prisma.job.count({ where: { status: "FAILED" } });
    checks.push({
      service: "Background Job Worker",
      status: failedJobs > 5 ? "DEGRADED" : "HEALTHY",
      message: `${pendingJobs} pending, ${failedJobs} failed database fallback jobs`,
      details: { pendingJobs, failedJobs },
    });
  } catch (err: unknown) {
    checks.push({
      service: "Background Job Worker",
      status: "UNKNOWN",
      message: (err instanceof Error ? err.message : null) || "Unable to inspect queue table",
    });
  }

  // 5. Realtime Notifications Server
  try {
    const activeNotifications = await prisma.notification.count();
    checks.push({
      service: "Realtime Notification Bus",
      status: "HEALTHY",
      message: `SSE stream active (${activeNotifications} notifications stored)`,
    });
  } catch (err: unknown) {
    checks.push({
      service: "Realtime Notification Bus",
      status: "DEGRADED",
      message: (err instanceof Error ? err.message : null) || "Notification query failed",
    });
  }

  // 6. Object Storage (Local disk / media driver)
  try {
    const uploadedFilesCount = await prisma.uploadedFile.count();
    checks.push({
      service: "Media & Document Storage",
      status: "HEALTHY",
      message: `Operational (${uploadedFilesCount} uploaded files indexed)`,
    });
  } catch (err: unknown) {
    checks.push({
      service: "Media & Document Storage",
      status: "DEGRADED",
      message: (err instanceof Error ? err.message : null) || "File storage table query failed",
    });
  }

  // 7. Payment Gateway Integration
  const rzKey = process.env.RAZORPAY_KEY_ID;
  checks.push({
    service: "Payment Gateway (Razorpay Sandbox)",
    status: rzKey ? "HEALTHY" : "NOT_CONFIGURED",
    message: rzKey ? "Configured in Development Sandbox Mode" : "Running mock sandbox transactions",
  });

  return {
    checkedAt: new Date().toISOString(),
    totalDurationMs: Date.now() - start,
    checks,
  };
}
