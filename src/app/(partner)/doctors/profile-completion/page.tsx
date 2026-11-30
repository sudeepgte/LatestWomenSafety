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
    >
      <section className="w-full">
        <h1 className="text-2xl font-bold text-[var(--navy)]">
          {profileComplete ? "My Profile" : "Complete your professional profile"}
        </h1>
        <p className="mt-1 text-xs text-muted">
          {profileComplete
            ? "View and update your personal, professional, clinic, consultation, schedule, and payout details."
            : "Complete all seven steps, save a draft anytime, and submit for administrator verification."}
        </p>
        <div className="surface mt-4 p-4 sm:p-6">
          {profileComplete ? <DoctorProfileManager /> : <DoctorOnboardingForm />}
        </div>
      </section>
    </DashboardShell>
  );
}
