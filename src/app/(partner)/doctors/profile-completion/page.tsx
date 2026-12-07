import { requirePageUser } from "@/server/auth/page-guard";
import { ROLE_LABELS } from "@/config/status";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { DoctorOnboardingForm } from "@/components/forms/doctor-onboarding-form";
import { DoctorProfileManager } from "@/components/doctors/doctor-profile-manager";
import { DOCTOR_LOCKED_WHEN_NOT_APPROVED, doctorNav, doctorNavGroups } from "@/features/doctors/nav";
import { prisma } from "@/server/database/prisma";
import { isDoctorProfileComplete, type DoctorProfessionalData } from "@/lib/doctor-profile";

export const dynamic = "force-dynamic";

export default async function DoctorProfilePage() {
  const user = await requirePageUser(["DOCTOR"]);
  const [profile, verification] = await Promise.all([
    prisma.doctorProfile.findUnique({ where: { userId: user.id } }),
    prisma.verificationRequest.findUnique({ where: { userId_module: { userId: user.id, module: "DOCTORS" } } }),
  ]);
  const profileComplete = isDoctorProfileComplete(profile);
  const unlocked = profileComplete && verification?.status === "APPROVED";
  const pData = profile?.professionalData as DoctorProfessionalData | null;
  const avatarUrl = pData?.personal?.avatarFileId ? `/api/files/${pData.personal.avatarFileId}` : null;

  const completedChecks = [
    Boolean(pData?.personal?.doctorName || user.name),
    Boolean(profile?.specialization && profile?.registrationNumber),
    Boolean(profile?.clinicName && profile?.clinicAddress),
    Boolean(pData?.consultation?.selectedModes?.length),
    Boolean(pData?.consultation?.schedule?.some((d) => d.enabled)),
    Boolean(pData?.payout?.upiId && pData?.payout?.accountHolderName),
    Boolean(pData?.documents?.governmentIdFileId && pData?.documents?.registrationCertFileId && pData?.documents?.medicalLicenseFileId),
  ];
  const readinessPct = Math.round((completedChecks.filter(Boolean).length / completedChecks.length) * 100);
  const statusLabel =
    verification?.status === "PENDING_REVIEW"
      ? "Under Verification"
      : verification?.status === "CHANGES_REQUESTED"
        ? "Changes Requested"
        : profile
          ? "Draft Saved"
          : "Profile Incomplete";

  const sidebarExtra = !profileComplete ? (
    <div className="rounded-xl border border-[var(--rose-border)] bg-[var(--rose-soft)]/55 p-3 space-y-2">
      <div className="flex items-center justify-between text-[11px] font-bold text-[var(--navy)]">
        <span>Profile Readiness</span>
        <span className="text-[var(--primary-button)]">{readinessPct}%</span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-white">
        <div
          className="h-full rounded-full bg-[var(--primary-button)]"
          style={{ width: `${readinessPct}%` }}
        />
      </div>
      <p className="text-[11px] font-medium text-[var(--text-gray)]">Status: {statusLabel}</p>
    </div>
  ) : undefined;

  return (
    <DashboardShell
      homeHref="/doctors/dashboard"
      name={user.name}
      roleLabel={ROLE_LABELS.DOCTOR}
      brandSubtitle="Doctor Portal"
      avatarUrl={avatarUrl}
      links={doctorNav}
      groups={doctorNavGroups}
      lockedHrefs={unlocked ? [] : DOCTOR_LOCKED_WHEN_NOT_APPROVED}
      sidebarExtra={sidebarExtra}
    >
      <section className="w-full min-w-0 space-y-5">
        <div>
          {profileComplete ? (
            <nav aria-label="Breadcrumb" className="mb-1.5 flex items-center gap-1.5 text-xs text-muted">
              <a href="/doctors/dashboard" className="hover:text-[var(--primary-button)] hover:underline">
                Doctor Portal
              </a>
              <span aria-hidden="true">/</span>
              <span className="font-semibold text-[var(--navy)]">Professional Profile Review</span>
            </nav>
          ) : (
            <p className="text-xs font-bold tracking-[0.14em] text-[var(--primary-button)]">
              DOCTOR PORTAL ONBOARDING
            </p>
          )}
          <h1 className="page-title mt-1">
            {profileComplete ? "Professional Profile Review" : "Complete Your Professional Doctor Profile"}
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-muted">
            {profileComplete
              ? "Review your professional credentials, practice details and verification information from one secure workspace."
              : "Complete your professional credentials, clinic information and consultation preferences to submit your application for verification."}
          </p>
        </div>
        {profileComplete ? <DoctorProfileManager /> : <DoctorOnboardingForm />}
      </section>
    </DashboardShell>
  );
}
