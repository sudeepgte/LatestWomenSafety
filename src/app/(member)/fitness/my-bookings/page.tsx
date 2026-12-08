import { requirePageUser } from "@/server/auth/page-guard";
import { memberFitnessHome } from "@/server/services/fitness-ops-service";
import { listTrainers } from "@/server/services/fitness-service";
import { prisma } from "@/server/database/prisma";
import { isValidTab, type FitnessTabKey, type MemberFitnessDashboardPayload } from "@/lib/fitness-member-dashboard";
import { MemberDashboardShell } from "@/components/fitness/member-dashboard/member-dashboard-shell";

export const dynamic = "force-dynamic";

export default async function MemberFitnessPage({
  searchParams,
}: {
  searchParams?: Promise<Record<string, string | undefined>>;
}) {
  const user = await requirePageUser(["MEMBER"]);
  const [home, query, trainersRes, allPackages, allSessions] = await Promise.all([
    memberFitnessHome(user.id),
    searchParams ? searchParams : Promise.resolve({} as Record<string, string | undefined>),
    listTrainers(new URLSearchParams()),
    prisma.fitnessPackage.findMany({
      where: { active: true, archivedAt: null },
      select: { id: true, trainerId: true, name: true, description: true, category: true, deliveryMode: true, validityDays: true, priceMinor: true, reference: true },
    }),
    prisma.coachingSession.findMany({
      where: { status: "SCHEDULED", startsAt: { gte: new Date() } },
      orderBy: { startsAt: "asc" },
      select: { id: true, trainerId: true, title: true, description: true, category: true, deliveryMode: true, startsAt: true, endsAt: true, capacity: true, bookedCount: true, priceMinor: true },
    }),
  ]);

  const trainers = trainersRes.items
    .filter((t) => !t.user.name.toLowerCase().includes("demo"))
    .map((t) => ({
      userId: t.userId,
      name: t.publicProfile.location?.studioName || t.user.name,
      designation: t.publicProfile.designation || "Certified Fitness Coach",
      experienceYears: t.publicProfile.experienceYears || 0,
      bioShort: t.publicProfile.bio?.short || "",
      photoUrl: t.publicProfile.photoFileId ? `/api/media/${t.publicProfile.photoFileId}` : null,
      location: t.publicProfile.location
        ? [t.publicProfile.location.locality, t.publicProfile.location.city, t.publicProfile.location.state]
            .filter(Boolean)
            .join(", ")
        : "",
      categories: t.publicProfile.categories || [],
      timings: Object.entries(t.publicProfile.availability?.days || {})
        .filter(([, d]) => d?.enabled && d.shifts?.[0])
        .map(([day, d]) => `${day.slice(0, 3)}: ${d.shifts[0].start}-${d.shifts[0].end}`),
      certificateNames: (t.publicProfile.certifications || []).map((c) => c.name).filter(Boolean),
      galleryUrls: (t.publicProfile.gallery || []).map((g) => `/api/media/${g.fileId}`),
      packages: allPackages.filter((p) => p.trainerId === t.id),
      upcomingSessions: allSessions
        .filter((s) => s.trainerId === t.id)
        .map((s) => ({
          id: s.id,
          title: s.title,
          description: s.description,
          category: s.category,
          deliveryMode: s.deliveryMode,
          startsAt: s.startsAt.toISOString(),
          endsAt: s.endsAt.toISOString(),
          capacity: s.capacity,
          bookedCount: s.bookedCount,
          priceMinor: s.priceMinor,
        })),
    }));

  const initialTab: FitnessTabKey = isValidTab(query?.tab) ? query.tab : "overview";

  const payload: MemberFitnessDashboardPayload = {
    memberName: user.name,
    memberships: home.packages.map((purchase) => ({
      id: purchase.id,
      packageId: purchase.package.id,
      packageName: purchase.package.name,
      category: purchase.package.category,
      deliveryMode: purchase.package.deliveryMode,
      validityDays: purchase.package.validityDays,
      trainerName: purchase.package.trainer.user.name,
      trainerUserId: purchase.package.trainer.user.id,
      trainerPhotoUrl: purchase.trainerPhotoUrl,
      sessionsTotal: purchase.sessionsTotal,
      sessionsUsed: purchase.sessionsUsed,
      status: purchase.status,
      startsAt: purchase.startsAt?.toISOString() ?? null,
      expiresAt: purchase.expiresAt?.toISOString() ?? null,
      createdAt: purchase.createdAt.toISOString(),
      reference: purchase.package.reference || `PKG-${purchase.package.id.slice(0, 8).toUpperCase()}`,
      qrEnabled: purchase.package.qrEnabled,
      priceMinor: purchase.package.priceMinor,
      linkedBookingId: purchase.linkedBookingId,
      linkedBookingStatus: purchase.linkedBookingStatus,
      paymentOrder: purchase.paymentOrder
        ? {
            id: purchase.paymentOrder.id,
            status: purchase.paymentOrder.status,
            amountMinor: purchase.paymentOrder.amountMinor,
            provider: purchase.paymentOrder.provider,
            providerPaymentId: purchase.paymentOrder.providerPaymentId,
            paidAt: purchase.paymentOrder.paidAt?.toISOString() ?? null,
          }
        : null,
      invoice: purchase.invoice,
    })),
    bookings: home.bookings.map((booking) => ({
      id: booking.id,
      title: booking.title,
      resourceType: booking.resourceType,
      resourceId: booking.resourceId,
      providerId: booking.provider.id,
      providerName: booking.provider.name,
      providerPhotoUrl: booking.providerPhotoUrl,
      status: booking.status,
      mode: booking.mode,
      amountMinor: booking.amountMinor,
      startsAt: booking.startsAt.toISOString(),
      endsAt: booking.endsAt.toISOString(),
      meetingLink: booking.meetingLink,
      notes: booking.notes,
      proposedStartsAt: booking.proposedStartsAt?.toISOString() ?? null,
      proposedEndsAt: booking.proposedEndsAt?.toISOString() ?? null,
      paymentOrder: booking.paymentOrder
        ? {
            id: booking.paymentOrder.id,
            status: booking.paymentOrder.status,
            amountMinor: booking.paymentOrder.amountMinor,
            provider: booking.paymentOrder.provider,
            paidAt: booking.paymentOrder.paidAt?.toISOString() ?? null,
          }
        : null,
      hasReviewed: Boolean(booking.review),
    })),
    attendance: home.attendance.map((mark) => ({
      id: mark.id,
      occurrenceKey: mark.occurrenceKey,
      resourceType: mark.resourceType,
      resourceId: mark.resourceId,
      resourceTitle: mark.resourceTitle,
      trainerUserId: mark.trainerUserId,
      trainerName: mark.trainerName,
      packagePurchaseId: mark.packagePurchaseId,
      status: mark.status,
      method: mark.method,
      checkInAt: mark.checkInAt?.toISOString() ?? null,
      createdAt: mark.createdAt.toISOString(),
      remarks: mark.remarks,
      creditApplied: mark.creditApplied,
    })),
    metrics: home.metrics.map((metric) => ({
      id: metric.id,
      trainerUserId: metric.trainerUserId,
      trainerName: metric.trainerName,
      assessedAt: metric.assessedAt.toISOString(),
      weightKg: metric.weightGrams !== null ? Math.round((metric.weightGrams / 1000) * 10) / 10 : null,
      bodyFatPercent: metric.bodyFatBps !== null ? Math.round((metric.bodyFatBps / 100) * 10) / 10 : null,
      muscleMassKg: metric.muscleMassGrams !== null ? Math.round((metric.muscleMassGrams / 1000) * 10) / 10 : null,
      chestCm: metric.chestMm !== null ? Math.round((metric.chestMm / 10) * 10) / 10 : null,
      waistCm: metric.waistMm !== null ? Math.round((metric.waistMm / 10) * 10) / 10 : null,
      hipCm: metric.hipMm !== null ? Math.round((metric.hipMm / 10) * 10) / 10 : null,
      notes: metric.notes,
    })),
    legacyProgress: home.legacyProgress.map((lp) => ({
      id: lp.id,
      trainerId: lp.trainerId,
      trainerName: lp.trainerName,
      metric: lp.metric,
      value: lp.value,
      note: lp.note,
      recordedAt: lp.recordedAt.toISOString(),
    })),
    reviews: home.reviews.map((rev) => ({
      id: rev.id,
      bookingId: rev.bookingId,
      subjectUserId: rev.subjectUserId,
      trainerName: rev.subject.name,
      rating: rev.rating,
      comment: rev.comment,
      title: rev.title,
      createdAt: rev.createdAt.toISOString(),
      doctorReply: rev.doctorReply,
      doctorRepliedAt: rev.doctorRepliedAt?.toISOString() ?? null,
      bookingResourceType: rev.booking?.resourceType ?? "FITNESS",
      bookingStartsAt: rev.booking?.startsAt.toISOString() ?? null,
    })),
  };

  return <MemberDashboardShell initialData={payload} initialTab={initialTab} trainers={trainers} />;
}
