import { prisma } from "@/server/database/prisma";
import { formatPaise } from "@/lib/money";

export interface FitnessAnalyticsParams {
  range?: "today" | "7d" | "30d" | "month" | "all";
}

export async function getFitnessAdminDashboardData(range: string = "all") {
  const now = new Date();
  let startDate: Date | undefined;

  if (range === "today") {
    startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  } else if (range === "7d") {
    startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  } else if (range === "30d") {
    startDate = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
  } else if (range === "month") {
    startDate = new Date(now.getFullYear(), now.getMonth(), 1);
  }

  const dateFilter = startDate ? { gte: startDate } : undefined;

  // 1. Core KPIs
  const [
    trainersTotal,
    pendingTotal,
    approvedTotal,
    changesTotal,
    rejectedTotal,
    suspendedTotal,
    draftTotal,
    activePackages,
    activeBookings,
    activeMemberships,
    upcomingSessionsCount,
    scheduledClassesCount,
    attendanceCount,
  ] = await Promise.all([
    prisma.user.count({ where: { role: "FITNESS_TRAINER" } }),
    prisma.verificationRequest.count({ where: { module: "FITNESS", status: "PENDING_REVIEW" } }),
    prisma.verificationRequest.count({ where: { module: "FITNESS", status: "APPROVED" } }),
    prisma.verificationRequest.count({ where: { module: "FITNESS", status: "CHANGES_REQUESTED" } }),
    prisma.verificationRequest.count({ where: { module: "FITNESS", status: "REJECTED" } }),
    prisma.verificationRequest.count({ where: { module: "FITNESS", status: "SUSPENDED" } }),
    prisma.verificationRequest.count({ where: { module: "FITNESS", status: { in: ["DRAFT", "INCOMPLETE"] } } }),
    prisma.fitnessPackage.count({ where: { active: true, archivedAt: null } }),
    prisma.booking.count({ where: { module: "FITNESS", status: { in: ["PENDING", "CONFIRMED", "IN_PROGRESS"] } } }),
    prisma.packagePurchase.count({ where: { status: { in: ["ACTIVE", "CONFIRMED"] } } }),
    prisma.coachingSession.count({ where: { status: "SCHEDULED", startsAt: { gt: now } } }),
    prisma.fitnessClass.count({ where: { active: true, status: "SCHEDULED", startsAt: { gt: now } } }),
    prisma.fitnessAttendanceMark.count(),
  ]);

  // 2. Financial Metrics
  const [paidOrders, commissionAgg, refundAgg] = await Promise.all([
    prisma.paymentOrder.aggregate({
      where: {
        module: "FITNESS",
        status: "PAID",
        ...(dateFilter ? { createdAt: dateFilter } : {}),
      },
      _sum: { amountMinor: true },
      _count: true,
    }),
    prisma.commission.aggregate({
      where: {
        module: "FITNESS",
        ...(dateFilter ? { createdAt: dateFilter } : {}),
      },
      _sum: { amountMinor: true },
    }),
    prisma.refund.aggregate({
      where: {
        order: { module: "FITNESS" },
        status: "REFUNDED",
        ...(dateFilter ? { createdAt: dateFilter } : {}),
      },
      _sum: { amountMinor: true },
      _count: true,
    }),
  ]);

  const grossMinor = paidOrders._sum?.amountMinor || 0;
  const commissionMinor = commissionAgg._sum?.amountMinor || 0;
  const refundMinor = refundAgg._sum?.amountMinor || 0;
  const netTrainerMinor = Math.max(0, grossMinor - commissionMinor - refundMinor);

  // 3. Attention Items
  const attentionItems: Array<{
    id: string;
    type: "PENDING_VERIFICATION" | "CHANGES_REQUESTED" | "ATTENDANCE_ANOMALY" | "BOOKING_PENDING";
    title: string;
    description: string;
    href: string;
    createdAt: Date;
    severity: "warning" | "danger" | "info";
  }> = [];

  const pendingRequests = await prisma.verificationRequest.findMany({
    where: { module: "FITNESS", status: "PENDING_REVIEW" },
    include: { user: true, documents: true },
    orderBy: { updatedAt: "desc" },
    take: 5,
  });

  for (const pr of pendingRequests) {
    attentionItems.push({
      id: pr.id,
      type: "PENDING_VERIFICATION",
      title: `Trainer Application: ${pr.user.name}`,
      description: `Submitted with ${pr.documents.length} verification document(s) awaiting review.`,
      href: `/admin/trainer-application/${pr.userId}`,
      createdAt: pr.submittedAt || pr.updatedAt,
      severity: "warning",
    });
  }

  // 4. Recent Trainer Applications Table
  const recentApplications = await prisma.verificationRequest.findMany({
    where: { module: "FITNESS" },
    include: {
      user: {
        include: {
          trainerProfile: true,
        },
      },
      documents: {
        include: { file: true },
      },
    },
    orderBy: { updatedAt: "desc" },
    take: 8,
  });

  // 5. Upcoming Sessions & Classes
  const [upcomingSessions, upcomingClasses] = await Promise.all([
    prisma.coachingSession.findMany({
      where: { startsAt: { gt: now } },
      include: {
        trainer: {
          include: { user: { select: { name: true, email: true } } },
        },
      },
      orderBy: { startsAt: "asc" },
      take: 4,
    }),
    prisma.fitnessClass.findMany({
      where: { startsAt: { gt: now }, active: true },
      include: {
        trainer: {
          include: { user: { select: { name: true, email: true } } },
        },
      },
      orderBy: { startsAt: "asc" },
      take: 4,
    }),
  ]);

  // 6. Recent Audit Activity with Human-Readable Labels
  const rawAudit = await prisma.auditLog.findMany({
    where: {
      action: { startsWith: "FITNESS" },
      ...(dateFilter ? { createdAt: dateFilter } : {}),
    },
    orderBy: { createdAt: "desc" },
    take: 8,
  });

  const actorIds = rawAudit.map((a) => a.actorId).filter(Boolean) as string[];
  const actors = actorIds.length > 0
    ? await prisma.user.findMany({
        where: { id: { in: actorIds } },
        select: { id: true, name: true, role: true, email: true },
      })
    : [];
  const actorMap = new Map(actors.map((u) => [u.id, u]));

  const formattedAudit = rawAudit.map((a) => {
    let readableAction = a.action.replace("FITNESS_", "").replace(/_/g, " ").toLowerCase();
    readableAction = readableAction.charAt(0).toUpperCase() + readableAction.slice(1);

    if (a.action === "FITNESS_PROFILE_SUBMITTED") readableAction = "Profile Submitted for Verification";
    else if (a.action === "FITNESS_VERIFICATION_APPROVED") readableAction = "Trainer Application Approved";
    else if (a.action === "FITNESS_VERIFICATION_REJECTED") readableAction = "Trainer Application Rejected";
    else if (a.action === "FITNESS_VERIFICATION_CHANGES_REQUESTED") readableAction = "Changes Requested on Profile";
    else if (a.action === "FITNESS_CLASS_CREATED") readableAction = "New Group Fitness Class Scheduled";
    else if (a.action === "FITNESS_SESSION_BOOKED") readableAction = "1-on-1 Coaching Session Booked";
    else if (a.action === "FITNESS_PACKAGE_PURCHASED") readableAction = "Fitness Package Enrolled";
    else if (a.action === "FITNESS_ATTENDANCE_MARKED") readableAction = "Session Attendance Verified";

    const actor = a.actorId ? actorMap.get(a.actorId) : null;

    return {
      id: a.id,
      action: readableAction,
      rawAction: a.action,
      resourceType: a.resourceType,
      resourceId: a.resourceId,
      actorName: actor?.name || "System",
      actorRole: actor?.role || "SYSTEM",
      createdAt: a.createdAt,
    };
  });

  return {
    kpis: {
      trainersTotal,
      pendingTotal,
      approvedTotal,
      changesTotal,
      rejectedTotal,
      suspendedTotal,
      draftTotal,
      activePackages,
      activeBookings,
      activeMemberships,
      upcomingSessionsCount,
      scheduledClassesCount,
      attendanceCount,
    },
    financials: {
      grossMinor,
      grossFormatted: formatPaise(grossMinor),
      commissionMinor,
      commissionFormatted: formatPaise(commissionMinor),
      netTrainerMinor,
      netTrainerFormatted: formatPaise(netTrainerMinor),
      refundMinor,
      refundFormatted: formatPaise(refundMinor),
      paidCount: paidOrders._count,
      refundCount: refundAgg._count,
    },
    distribution: [
      { status: "Pending Review", count: pendingTotal, color: "#F59E0B" },
      { status: "Approved", count: approvedTotal, color: "#10B981" },
      { status: "Changes Requested", count: changesTotal, color: "#3B82F6" },
      { status: "Rejected", count: rejectedTotal, color: "#EF4444" },
      { status: "Suspended", count: suspendedTotal, color: "#64748B" },
      { status: "Incomplete/Draft", count: draftTotal, color: "#CBD5E1" },
    ],
    attentionItems,
    recentApplications,
    upcomingSchedule: {
      sessions: upcomingSessions,
      classes: upcomingClasses,
    },
    activity: formattedAudit,
  };
}
