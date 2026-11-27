import { requirePageUser } from "@/server/auth/page-guard";
import { ROLE_LABELS } from "@/config/status";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { LawyerOnboardingForm } from "@/components/forms/lawyer-onboarding-form";
import { lawyerNav, lawyerNavGroups } from "@/features/lawyers/nav";

export const metadata = {
  title: "Complete Lawyer Profile | Fight D Fear",
};

export default async function LawyerProfileCompletionPage() {
  const user = await requirePageUser(["LAWYER"]);
  return (
    <DashboardShell
      homeHref="/lawyer/dashboard"
      name={user.name}
      roleLabel={ROLE_LABELS.LAWYER || "Lawyer Partner"}
      links={lawyerNav}
      groups={lawyerNavGroups}
    >
      <section className="w-full">
        <div className="mb-6">
          <p className="text-xs font-bold tracking-[0.16em] text-[var(--primary-button)] uppercase">Advocate Onboarding</p>
          <h1 className="mt-1 text-3xl font-black text-[var(--navy)]">Complete Your Professional Legal Profile</h1>
          <p className="mt-2 max-w-3xl text-sm leading-relaxed text-muted">
            Registration alone does not list you publicly. Enter your State Bar Council enrollment, legal degrees, practice disciplines, and chamber details, then submit for administrator review.
          </p>
        </div>
        <LawyerOnboardingForm />
      </section>
    </DashboardShell>
  );
}
