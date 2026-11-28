import { requirePageUser } from "@/server/auth/page-guard";
import { ROLE_LABELS } from "@/config/status";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { DoctorOnboardingForm } from "@/components/forms/doctor-onboarding-form";
import { DOCTOR_LOCKED_WHEN_NOT_APPROVED, doctorNav, doctorNavGroups } from "@/features/doctors/nav";
import { prisma } from "@/server/database/prisma";
import { isDoctorProfileComplete } from "@/lib/doctor-profile";

export const dynamic = "force-dynamic";

export default async function DoctorProfilePage() {
  const user = await requirePageUser(["DOCTOR"]);
  const [profile, verification] = await Promise.all([
    prisma.doctorProfile.findUnique({ where: { userId: user.id } }),
    prisma.verificationRequest.findUnique({ where: { userId_module: { userId: user.id, module: "DOCTORS" } } }),
  ]);
  const unlocked = isDoctorProfileComplete(profile) && verification?.status === "APPROVED";

  return (
    <DashboardShell
      homeHref="/doctors/dashboard"
      name={user.name}
      roleLabel={ROLE_LABELS.DOCTOR}
      links={doctorNav}
      groups={doctorNavGroups}
      lockedHrefs={unlocked ? [] : DOCTOR_LOCKED_WHEN_NOT_APPROVED}
    >
      <section className="w-full">
        <h1 className="text-2xl font-bold text-[var(--navy)]">Complete your professional profile</h1>
        <p className="mt-1 text-xs text-muted">
          Complete all seven steps, save a draft anytime, and submit for administrator verification.
        </p>
        <div className="surface mt-4 p-4 sm:p-6">
          <DoctorOnboardingForm />
        </div>
      </section>
    </DashboardShell>
  );
}
