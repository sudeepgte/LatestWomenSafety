import { requirePageUser } from "@/server/auth/page-guard";
import { ROLE_LABELS } from "@/config/status";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { DoctorOnboardingForm } from "@/components/forms/doctor-onboarding-form";
import { doctorNav, doctorNavGroups } from "@/features/doctors/nav";

export default async function DoctorProfilePage() {
  const user = await requirePageUser(["DOCTOR"]);
  return (
    <DashboardShell homeHref="/doctors/dashboard" name={user.name} roleLabel={ROLE_LABELS.DOCTOR} links={doctorNav} groups={doctorNavGroups}>
      <section className="w-full">
        <p className="text-sm font-semibold text-[var(--primary-button)]">Doctor onboarding</p>
        <h1 className="mt-1 text-3xl font-bold">Complete your professional profile</h1>
        <p className="mt-2 max-w-2xl text-sm text-muted">Registration does not verify you. Save each section, attach a credential, and submit the application for administrator review.</p>
        <div className="surface mt-6 p-5"><DoctorOnboardingForm /></div>
      </section>
    </DashboardShell>
  );
}
