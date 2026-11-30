import { requirePageUser } from "@/server/auth/page-guard";
import { ROLE_LABELS } from "@/config/status";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { LawyerOnboardingForm } from "@/components/forms/lawyer-onboarding-form";
import { LAWYER_LOCKED_WHEN_NOT_APPROVED, lawyerNav, lawyerNavGroups } from "@/features/lawyers/nav";
import { prisma } from "@/server/database/prisma";
import { isLawyerProfileComplete } from "@/lib/lawyer-profile";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Complete Lawyer Profile | Fight D Fear",
};

export default async function LawyerProfileCompletionPage() {
  const user = await requirePageUser(["LAWYER"]);
  const [profile, verification] = await Promise.all([
    prisma.lawyerProfile.findUnique({ where: { userId: user.id } }),
    prisma.verificationRequest.findUnique({ where: { userId_module: { userId: user.id, module: "LAWYERS" } } }),
  ]);
  const check = isLawyerProfileComplete(profile as Parameters<typeof isLawyerProfileComplete>[0]);
  const unlocked = check.complete && verification?.status === "APPROVED";
  const pd = (profile?.professionalData as Record<string, unknown> | null) || {};
  const personal = (pd.personal as Record<string, unknown> | undefined) || {};
  const avatarUrl = typeof personal.avatarFileId === "string" && personal.avatarFileId ? `/api/files/${personal.avatarFileId}` : null;

  return (
    <DashboardShell
      homeHref="/lawyer/dashboard"
      name={user.name}
      roleLabel={ROLE_LABELS.LAWYER || "Lawyer Partner"}
      brandSubtitle="Lawyer Portal"
      avatarUrl={avatarUrl}
      links={lawyerNav}
      groups={lawyerNavGroups}
      lockedHrefs={unlocked ? [] : LAWYER_LOCKED_WHEN_NOT_APPROVED}
    >
      <section className="w-full space-y-5">
        <div>
          <p className="text-xs font-bold tracking-[0.16em] text-[var(--primary-button)] uppercase">Advocate Onboarding</p>
          <h1 className="mt-1 text-2xl font-black text-[var(--navy)] sm:text-3xl">Complete Your Professional Legal Profile</h1>
          <p className="mt-1.5 max-w-3xl text-sm leading-relaxed text-muted">
            Complete all seven steps, save a draft anytime, and submit your credentials for administrator verification.
          </p>
        </div>
        <LawyerOnboardingForm />
      </section>
    </DashboardShell>
  );
}
