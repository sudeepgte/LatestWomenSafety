import { requirePageUser } from "@/server/auth/page-guard";
import { memberFitnessHome } from "@/server/services/fitness-ops-service";
import { isValidTab, type FitnessTabKey, type MemberFitnessDashboardPayload } from "@/lib/fitness-member-dashboard";
import { MemberDashboardShell } from "@/components/fitness/member-dashboard/member-dashboard-shell";

export const dynamic = "force-dynamic";

export default async function MemberFitnessPage({
  searchParams,
}: {
  searchParams?: Promise<Record<string, string | undefined>>;
}) {
  const user = await requirePageUser(["MEMBER"]);
  const [home, query] = await Promise.all([
    memberFitnessHome(user.id),
    searchParams ? searchParams : Promise.resolve({} as Record<string, string | undefined>),
  ]);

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

  return <MemberDashboardShell initialData={payload} initialTab={initialTab} />;
}
