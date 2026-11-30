import { prisma } from "@/server/database/prisma";
import { AppError } from "@/lib/errors";
import { formatPaise } from "@/lib/money";
import { mergeTrainerProfile } from "@/lib/fitness-profile";

export async function getTrainerStudioDashboard(userId: string) {
  const profile = await prisma.fitnessTrainerProfile.findUnique({
    where: { userId },
    include: {
      user: {
        select: {
          id: true,
          name: true,
          email: true,
          phone: true,
          status: true,
        },
      },
    },
  });

  if (!profile) {
    throw new AppError("Fitness Trainer Profile not found.", 404, "NOT_FOUND");
  }

  const verification = await prisma.verificationRequest.findUnique({
    where: { userId_module: { userId, module: "FITNESS" } },
  });

  const now = new Date();
  const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const endOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
  const sevenDaysFromNow = new Date(now.getTime() + 7 * 86400000);
  const thirtyDaysAgo = new Date(now.getTime() - 30 * 86400000);

  // Parallel database lookups for high performance
  const [
    bookings,
    allPaymentOrders,
    packages,
    packagePurchases,
    upcomingCoachingSessions,
    scheduledClasses,
    attendanceMarks,
    reviews,
    metrics,
    unreadNotificationsCount,
  ] = await Promise.all([
    // All trainer bookings with member info and payment orders
    prisma.booking.findMany({
      where: { providerId: userId, module: "FITNESS" },
      include: {
        member: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
            memberProfile: { select: { avatarKey: true } },
          },
        },
        paymentOrder: {
          select: {
            id: true,
            status: true,
            amountMinor: true,
            provider: true,
            createdAt: true,
          },
        },
      },
      orderBy: { startsAt: "desc" },
    }),

    // Financial orders linked to this trainer
    prisma.paymentOrder.findMany({
      where: {
        module: "FITNESS",
        status: { in: ["PAID", "PARTIALLY_REFUNDED", "REFUNDED"] },
        OR: [{ booking: { providerId: userId } }, { packagePurchase: { trainerUserId: userId } }],
      },
      include: {
        commission: true,
        refunds: true,
        booking: { select: { id: true, resourceType: true, memberId: true } },
        packagePurchase: { select: { id: true, packageId: true, memberId: true } },
      },
      orderBy: { createdAt: "desc" },
    }),

    // Trainer packages
    prisma.fitnessPackage.findMany({
      where: { trainerId: profile.id },
      include: {
        purchases: { select: { id: true } },
      },
      orderBy: { name: "asc" },
    }),

    // Package purchases/memberships
    prisma.packagePurchase.findMany({
      where: { trainerUserId: userId },
      include: {
        package: true,
        member: {
          select: {
            id: true,
            name: true,
            email: true,
            memberProfile: { select: { avatarKey: true } },
          },
        },
        paymentOrder: {
          select: {
            id: true,
            status: true,
            amountMinor: true,
            provider: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
    }),

    // Scheduled sessions
    prisma.coachingSession.findMany({
      where: { trainerId: profile.id, status: { in: ["SCHEDULED", "IN_PROGRESS"] }, startsAt: { gt: now } },
      orderBy: { startsAt: "asc" },
      take: 10,
    }),

    // Scheduled group classes
    prisma.fitnessClass.findMany({
      where: { trainerId: profile.id, active: true, startsAt: { gt: now } },
      orderBy: { startsAt: "asc" },
      take: 10,
    }),

    // Attendance records
    prisma.fitnessAttendanceMark.findMany({
      where: { trainerUserId: userId },
      include: {
        member: { select: { id: true, name: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 50,
    }),

    // Client reviews
    prisma.review.findMany({
      where: { subjectUserId: userId, module: "FITNESS" },
      include: {
        author: { select: { id: true, name: true } },
      },
      orderBy: { createdAt: "desc" },
    }),

    // Client metrics (progress assessments)
    prisma.fitnessMetric.findMany({
      where: {
        member: {
          OR: [
            { memberBookings: { some: { providerId: userId, module: "FITNESS" } } },
            { packagePurchases: { some: { trainerUserId: userId } } },
          ],
        },
      },
      include: {
        member: { select: { id: true, name: true } },
      },
      orderBy: { assessedAt: "desc" },
      take: 15,
    }),

    // Unread notifications count
    prisma.notification.count({
      where: { userId, readAt: null },
    }),
  ]);

  // Professional profile data
  const data = mergeTrainerProfile(profile.professionalData, {
    name: profile.user.name,
    phone: profile.user.phone || "",
  });

  // Calculate earnings breakdown
  const grossPaise = allPaymentOrders.reduce((sum, o) => sum + o.amountMinor, 0);
  const commissionPaise = allPaymentOrders.reduce((sum, o) => sum + (o.commission?.amountMinor || 0), 0);
  const refundsPaise = allPaymentOrders.reduce(
    (sum, o) =>
      sum +
      o.refunds
        .filter((r) => r.status === "REFUNDED")
        .reduce((inner, r) => inner + r.amountMinor, 0),
    0
  );
  const netEarningsPaise = Math.max(0, grossPaise - commissionPaise - refundsPaise);

  // Booking status breakdowns
  const bookingStatusCounts = {
    PENDING: bookings.filter((b) => b.status === "PENDING").length,
    CONFIRMED: bookings.filter((b) => b.status === "CONFIRMED").length,
    IN_PROGRESS: bookings.filter((b) => b.status === "IN_PROGRESS").length,
    COMPLETED: bookings.filter((b) => b.status === "COMPLETED").length,
    CANCELLED: bookings.filter((b) => b.status === "CANCELLED").length,
    REJECTED: bookings.filter((b) => b.status === "REJECTED").length,
    NO_SHOW: bookings.filter((b) => b.status === "NO_SHOW").length,
  };
  const activeBookingsCount =
    bookingStatusCounts.PENDING + bookingStatusCounts.CONFIRMED + bookingStatusCounts.IN_PROGRESS;

  // Membership status breakdowns
  const activeMemberships = packagePurchases.filter(
    (p) =>
      (p.status === "ACTIVE" || p.status === "CONFIRMED") &&
      (!p.expiresAt || p.expiresAt.getTime() >= now.getTime()) &&
      (p.sessionsTotal === 0 || p.sessionsUsed < p.sessionsTotal)
  );
  const pendingMemberships = packagePurchases.filter(
    (p) => p.status === "PAID_PENDING_ACCEPTANCE" || p.status === "PENDING_PAYMENT"
  );
  const expiredMemberships = packagePurchases.filter(
    (p) =>
      p.status === "EXHAUSTED" ||
      (p.expiresAt && p.expiresAt.getTime() < now.getTime())
  );
  const expiringSoonMemberships = activeMemberships.filter(
    (p) => p.expiresAt && p.expiresAt.getTime() <= sevenDaysFromNow.getTime()
  );

  const totalSessionsConsumed = packagePurchases.reduce((sum, p) => sum + p.sessionsUsed, 0);

  // Pending booking requests (including package bookings awaiting acceptance)
  const pendingRequests = bookings
    .filter((b) => b.status === "PENDING" || (b.status === "PENDING_PAYMENT" && b.paymentOrder?.status === "PAID"))
    .map((b) => ({
      id: b.id,
      memberId: b.member.id,
      memberName: b.member.name,
      memberEmail: b.member.email,
      memberAvatarKey: b.member.memberProfile?.avatarKey || null,
      resourceType: b.resourceType,
      resourceId: b.resourceId,
      startsAt: b.startsAt.toISOString(),
      amountMinor: b.amountMinor,
      mode: b.mode,
      status: b.status,
      paymentStatus: b.paymentOrder?.status || "UNPAID",
      createdAt: b.createdAt.toISOString(),
      notes: b.notes,
    }));

  // Today's schedule & Weekly schedule items
  const weekStart = new Date(startOfDay.getTime() - startOfDay.getDay() * 86400000);
  const weekEnd = new Date(weekStart.getTime() + 7 * 86400000);

  const weeklyBookings = bookings.filter(
    (b) =>
      ["CONFIRMED", "IN_PROGRESS", "COMPLETED"].includes(b.status) &&
      b.startsAt >= weekStart &&
      b.startsAt <= weekEnd
  );

  const weeklySessions = upcomingCoachingSessions.filter(
    (s) => s.startsAt >= weekStart && s.startsAt <= weekEnd
  );

  const weeklyClasses = scheduledClasses.filter(
    (c) => c.startsAt >= weekStart && c.startsAt <= weekEnd
  );

  // Attendance stats
  const totalAttendanceRecords = attendanceMarks.length;
  const presentCount = attendanceMarks.filter((a) => a.status === "PRESENT").length;
  const lateCount = attendanceMarks.filter((a) => a.status === "LATE").length;
  const absentCount = attendanceMarks.filter((a) => a.status === "ABSENT").length;
  const excusedCount = attendanceMarks.filter((a) => a.status === "EXCUSED").length;
  const attendanceRate =
    totalAttendanceRecords > 0
      ? Math.round(((presentCount + lateCount) / totalAttendanceRecords) * 100)
      : 0;

  // Review stats
  const totalReviews = reviews.length;
  const averageRating = totalReviews
    ? Math.round((reviews.reduce((sum, r) => sum + r.rating, 0) / totalReviews) * 10) / 10
    : null;

  const ratingCounts = {
    5: reviews.filter((r) => r.rating === 5).length,
    4: reviews.filter((r) => r.rating === 4).length,
    3: reviews.filter((r) => r.rating === 3).length,
    2: reviews.filter((r) => r.rating === 2).length,
    1: reviews.filter((r) => r.rating === 1).length,
  };

  // Client Progress count
  const uniqueEnrolledMembers = new Set([
    ...bookings.map((b) => b.member.id),
    ...packagePurchases.map((p) => p.member.id),
  ]);
  const clientsWithProgress = new Set(metrics.map((m) => m.member.id));

  // Readiness checklist
  const readinessAlerts = [];
  if (!profile.onlineActive) {
    readinessAlerts.push({
      id: "availability_offline",
      title: "Coach Studio is currently Offline",
      description: "You are marked offline. Toggle to Active when you are ready to receive new session requests.",
      severity: "info",
      actionLabel: "Set Active",
      actionType: "toggle_online",
    });
  }
  if (packages.filter((p) => p.active && !p.archivedAt).length === 0) {
    readinessAlerts.push({
      id: "no_packages",
      title: "No Active Packages Published",
      description: "Create your first fitness or membership pass so prospective clients can purchase packages.",
      severity: "warning",
      actionLabel: "Create Package",
      actionHref: "/fitness/trainer/packages",
    });
  }
  if (pendingRequests.length > 0) {
    readinessAlerts.push({
      id: "pending_requests",
      title: `${pendingRequests.length} Pending Booking Request${pendingRequests.length > 1 ? "s" : ""}`,
      description: "Clients are waiting for you to accept their session or package booking.",
      severity: "warning",
      actionLabel: "Review Requests",
      actionHref: "/fitness/trainer/bookings?status=PENDING",
    });
  }
  if (expiringSoonMemberships.length > 0) {
    readinessAlerts.push({
      id: "expiring_memberships",
      title: `${expiringSoonMemberships.length} Membership${expiringSoonMemberships.length > 1 ? "s" : ""} Expiring This Week`,
      description: "Follow up with clients to renew their passes before expiration.",
      severity: "info",
      actionLabel: "View Memberships",
      actionHref: "/fitness/trainer/packages",
    });
  }

  return {
    trainer: {
      id: profile.user.id,
      name: profile.user.name,
      email: profile.user.email,
      designation: data.identity.designation || "Certified Fitness Coach",
      photoUrl: data.identity.photoFileId ? `/api/media/${data.identity.photoFileId}` : null,
      onlineActive: Boolean(profile.onlineActive),
      isVerified: verification?.status === "APPROVED" && profile.user.status === "ACTIVE",
      verificationStatus: verification?.status || "NONE",
      reviewNote: verification?.reviewNote || null,
      experienceYears: data.identity.experienceYears || 0,
      unreadNotificationsCount,
    },
    metrics: {
      calculatedEarningsMinor: netEarningsPaise,
      grossPaymentsMinor: grossPaise,
      commissionMinor: commissionPaise,
      refundsMinor: refundsPaise,
      activeBookings: activeBookingsCount,
      pendingRequests: pendingRequests.length,
      activeMemberships: activeMemberships.length,
      totalPackages: packages.length,
      activePackages: packages.filter((p) => p.active && !p.archivedAt).length,
      upcomingSessionsCount: upcomingCoachingSessions.length + scheduledClasses.length,
      averageRating,
      totalReviews,
      totalEnrolledMembers: uniqueEnrolledMembers.size,
      completedSessionsCount: bookingStatusCounts.COMPLETED,
      attendanceRate,
      sessionsConsumed: totalSessionsConsumed,
      membershipsExpiringSoon: expiringSoonMemberships.length,
    },
    bookingDistribution: bookingStatusCounts,
    pendingRequests,
    todaySchedule: {
      bookings: weeklyBookings.map((b) => ({
        id: b.id,
        title: `${b.resourceType === "FITNESS_PACKAGE" ? "Package Session" : b.resourceType}`,
        memberName: b.member.name,
        time: b.startsAt.toISOString(),
        mode: b.mode,
        status: b.status,
      })),
      coachingSessions: weeklySessions.map((s) => ({
        id: s.id,
        title: s.title,
        time: s.startsAt.toISOString(),
        mode: s.deliveryMode,
        status: s.status,
        bookedCount: s.bookedCount,
        capacity: s.capacity,
      })),
      classes: weeklyClasses.map((c) => ({
        id: c.id,
        title: c.title,
        time: c.startsAt.toISOString(),
        mode: c.mode,
        status: c.status,
        bookedCount: c.bookedCount,
        capacity: c.capacity,
      })),
    },
    upcomingSessions: upcomingCoachingSessions.map((s) => ({
      id: s.id,
      title: s.title,
      category: s.category,
      startsAt: s.startsAt.toISOString(),
      deliveryMode: s.deliveryMode,
      bookedCount: s.bookedCount,
      capacity: s.capacity,
      status: s.status,
    })),
    packages: packages.map((p) => ({
      id: p.id,
      name: p.name,
      category: p.category,
      priceMinor: p.priceMinor,
      sessions: p.sessions,
      validityDays: p.validityDays,
      active: p.active,
      reference: p.reference,
      subscribersCount: p.purchases.length,
    })),
    recentPurchases: packagePurchases.slice(0, 5).map((p) => ({
      id: p.id,
      packageName: p.package.name,
      memberName: p.member.name,
      status: p.status,
      sessionsUsed: p.sessionsUsed,
      sessionsTotal: p.sessionsTotal,
      startsAt: p.startsAt?.toISOString() || null,
      expiresAt: p.expiresAt?.toISOString() || null,
      priceMinor: p.package.priceMinor,
      createdAt: p.createdAt.toISOString(),
    })),
    attendance: {
      total: totalAttendanceRecords,
      present: presentCount,
      late: lateCount,
      absent: absentCount,
      excused: excusedCount,
      rate: attendanceRate,
      recent: attendanceMarks.slice(0, 6).map((a) => ({
        id: a.id,
        memberName: a.member.name,
        status: a.status,
        method: a.method,
        date: a.createdAt.toISOString(),
        creditApplied: a.creditApplied,
      })),
    },
    clientProgress: {
      totalClients: uniqueEnrolledMembers.size,
      clientsWithRecords: clientsWithProgress.size,
      recentAssessments: metrics.slice(0, 5).map((m) => ({
        id: m.id,
        memberName: m.member.name,
        assessedAt: m.assessedAt.toISOString(),
        notes: m.notes,
      })),
    },
    reviews: {
      average: averageRating,
      total: totalReviews,
      ratingCounts,
      recent: reviews.slice(0, 4).map((r) => ({
        id: r.id,
        authorName: r.author.name,
        rating: r.rating,
        comment: r.comment,
        doctorReply: r.doctorReply,
        createdAt: r.createdAt.toISOString(),
      })),
    },
    recentBookings: bookings.slice(0, 8).map((b) => ({
      id: b.id,
      memberName: b.member.name,
      memberEmail: b.member.email,
      resourceType: b.resourceType,
      startsAt: b.startsAt.toISOString(),
      amountMinor: b.amountMinor,
      status: b.status,
      paymentStatus: b.paymentOrder?.status || "NONE",
      mode: b.mode,
    })),
    readinessAlerts,
  };
}
