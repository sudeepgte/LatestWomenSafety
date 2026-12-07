import { requirePageUser } from "@/server/auth/page-guard";
import { doctorPracticeSummary, doctorVerification } from "@/server/services/doctor-service";
import { VerificationBanner } from "@/components/common/status-badge";
import { CompleteProfileModal } from "@/components/doctors/complete-profile-modal";
import { ApprovalPopup } from "@/components/doctors/approval-popup";
import { DoctorDashboardView } from "@/components/doctors/doctor-dashboard-view";
import { prisma } from "@/server/database/prisma";
import { isDoctorProfileComplete, type DoctorProfessionalData } from "@/lib/doctor-profile";

export const dynamic = "force-dynamic";

export default async function DoctorDashboard() {
  const user = await requirePageUser(["DOCTOR"]);
  const [summary, verification, profile] = await Promise.all([
    doctorPracticeSummary(user.id),
    doctorVerification(user.id),
    prisma.doctorProfile.findUnique({ where: { userId: user.id } }),
  ]);

  const profileComplete = isDoctorProfileComplete(profile);
  const pData = profile?.professionalData as DoctorProfessionalData | null;
  const avatarUrl = pData?.personal?.avatarFileId ? `/api/files/${pData.personal.avatarFileId}` : null;
  const showApprovalPopup =
    profileComplete && verification?.status === "APPROVED" && pData?.approvalPopupSeen === false;
  const isApproved = verification?.status === "APPROVED";

  const selectedModes =
    Array.isArray(pData?.consultation?.selectedModes) && pData.consultation.selectedModes.length > 0
      ? pData.consultation.selectedModes
      : profile?.modes === "ONLINE"
        ? ["VIDEO"]
        : profile?.modes === "IN_PERSON"
          ? ["IN_PERSON"]
          : ["IN_PERSON", "VIDEO"];

  const completionChecks = [
    Boolean(pData?.personal?.doctorName || user.name),
    Boolean(profile?.specialization && profile?.registrationNumber),
    Boolean(profile?.clinicName && profile?.clinicAddress),
    Boolean(selectedModes.length > 0),
    Boolean(pData?.consultation?.schedule?.some((d) => d.enabled)),
    Boolean(pData?.payout?.upiId && pData?.payout?.accountHolderName),
    Boolean(
      pData?.documents?.governmentIdFileId &&
        pData?.documents?.registrationCertFileId &&
        pData?.documents?.medicalLicenseFileId,
    ),
  ];
  const profileCompletionPct = Math.round(
    (completionChecks.filter(Boolean).length / completionChecks.length) * 100,
  );

  const refundedMinor = summary.paidOrders.reduce(
    (sum, order) =>
      sum +
      order.refunds
        .filter((r) => r.status === "PAID" || r.status === "REFUNDED")
        .reduce((rs, r) => rs + r.amountMinor, 0),
    0,
  );

  const isSandbox = !process.env.RAZORPAY_KEY_ID || !process.env.RAZORPAY_KEY_SECRET;

  return (
    <div className="min-w-0 max-w-full space-y-5">
      {!profileComplete ? <CompleteProfileModal /> : null}
      {showApprovalPopup ? <ApprovalPopup /> : null}

      {!isApproved ? (
        <VerificationBanner status={verification?.status} note={verification?.reviewNote} />
      ) : null}

      <DoctorDashboardView
        doctor={{
          name: user.name,
          avatarUrl,
          specialization: profile?.specialization || "General Medicine",
          experienceYears: profile?.experienceYears ?? 0,
          verificationStatus: verification?.status || "DRAFT",
          verificationNote: verification?.reviewNote || null,
          profileCompletionPct,
          isApproved,
        }}
        availability={{
          durationMinutes: Number(pData?.consultation?.durationMinutes || 30),
          bufferMinutes: Number(pData?.consultation?.bufferMinutes || 0),
          breakStart: pData?.consultation?.breakStart || "",
          breakEnd: pData?.consultation?.breakEnd || "",
          autoConfirm: Boolean(pData?.consultation?.autoConfirm),
          selectedModes,
          blockedDates: pData?.consultation?.blockedDates || [],
          schedule: pData?.consultation?.schedule || [],
        }}
        metrics={{
          totalAppointments: summary.appointments.length,
          pendingCount: summary.pending.length,
          confirmedCount: summary.confirmed.length,
          completedCount: summary.completed.length,
          paidBookingsCount: summary.paidBookingsCount,
          grossMinor: summary.grossMinor,
          commissionMinor: summary.commissionMinor,
          refundedMinor,
          netMinor: summary.netMinor,
          pendingAmountMinor: summary.pendingAmountMinor,
          averageRating: summary.averageRating,
          reviewCount: summary.reviews.length,
          patientsCount: summary.patients.length,
          isSandbox,
        }}
        appointments={summary.appointments.map((appt) => ({
          id: appt.id,
          startsAt: appt.startsAt.toISOString(),
          endsAt: appt.endsAt.toISOString(),
          status: appt.status,
          mode: appt.mode || "IN_PERSON",
          amountMinor: appt.amountMinor,
          paymentStatus: appt.paymentOrder?.status || null,
          memberName: appt.member.name,
        }))}
      />
    </div>
  );
}
