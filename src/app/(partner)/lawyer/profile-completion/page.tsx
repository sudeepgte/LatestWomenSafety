import { requirePageUser } from "@/server/auth/page-guard";
import { ROLE_LABELS } from "@/config/status";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { LawyerOnboardingForm } from "@/components/forms/lawyer-onboarding-form";
import { LawyerProfileManager } from "@/components/lawyers/lawyer-profile-manager";
import { LAWYER_LOCKED_WHEN_NOT_APPROVED, lawyerNav, lawyerNavGroups } from "@/features/lawyers/nav";
import { prisma } from "@/server/database/prisma";
import { isLawyerProfileComplete, isLawyerWorkspaceUnlocked, type LawyerProfileInput } from "@/lib/lawyer-profile";
import { LawyerVerificationSync } from "@/components/lawyers/lawyer-verification-sync";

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
  const check = isLawyerProfileComplete(profile as LawyerProfileInput | null);
  const unlocked = isLawyerWorkspaceUnlocked({
    profile: profile as LawyerProfileInput | null,
    verificationStatus: verification?.status,
    userStatus: user.status,
  });
  const pd = (profile?.professionalData as Record<string, unknown> | null) || {};
  const personal = (pd.personal as Record<string, unknown> | undefined) || {};
  const avatarUrl = typeof personal.avatarFileId === "string" && personal.avatarFileId ? `/api/files/${personal.avatarFileId}` : null;

  const readinessPct = Math.max(
    10,
    Math.round(((9 - Math.min(8, check.missing.length)) / 9) * 100),
  );
  const statusLabel =
    verification?.status === "PENDING_REVIEW"
      ? "Under Verification"
      : verification?.status === "CHANGES_REQUESTED"
        ? "Changes Requested"
        : profile
          ? "Draft Saved"
          : "Profile Incomplete";

  const sidebarExtra = !check.complete ? (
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
      homeHref="/lawyer/dashboard"
      name={user.name}
      roleLabel={ROLE_LABELS.LAWYER || "Lawyer Partner"}
      brandSubtitle="Lawyer Portal"
      avatarUrl={avatarUrl}
      links={lawyerNav}
      groups={lawyerNavGroups}
      lockedHrefs={unlocked ? [] : LAWYER_LOCKED_WHEN_NOT_APPROVED}
      sidebarExtra={sidebarExtra}
    >
      <LawyerVerificationSync unlocked={unlocked} />
      <section className="w-full space-y-5">
        <div>
          <p className="text-xs font-bold tracking-[0.16em] text-[var(--primary-button)] uppercase">Advocate Onboarding</p>
          <h1 className="mt-1 text-2xl font-black text-[var(--navy)] sm:text-3xl">Complete Your Professional Profile</h1>
          <p className="mt-1.5 max-w-3xl text-sm leading-relaxed text-muted">
            Complete all sections, save a draft anytime, review your credentials, and submit for administrator verification.
          </p>
        </div>
        {check.complete ? <LawyerProfileManager /> : <LawyerOnboardingForm />}
      </section>
    </DashboardShell>
  );
}
