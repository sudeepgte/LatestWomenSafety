import type { ReactNode } from "react";
import { ROLE_LABELS } from "@/config/status";
import { prisma } from "@/server/database/prisma";
import { isLawyerProfileComplete } from "@/lib/lawyer-profile";
import { getLawyerOnlineStatus } from "@/server/services/lawyer-service";
import { LAWYER_LOCKED_WHEN_NOT_APPROVED, lawyerNav, lawyerNavGroups } from "@/features/lawyers/nav";
import { LawyerPortalShell } from "@/components/lawyers/lawyer-portal-shell";
import { LawyerAvailabilityToggle } from "@/components/lawyers/lawyer-availability-toggle";

type LawyerServerShellProps = {
  user: {
    id: string;
    name: string;
    status?: string;
  };
  breadcrumbs?: { label: string; href?: string }[];
  headerTitle?: string;
  lockedHrefs?: string[];
  headerExtra?: ReactNode;
  sidebarExtra?: ReactNode;
  children: ReactNode;
};

export async function LawyerServerShell({
  user,
  breadcrumbs,
  headerTitle,
  lockedHrefs,
  headerExtra,
  sidebarExtra,
  children,
}: LawyerServerShellProps) {
  const [profile, verification, onlineState] = await Promise.all([
    prisma.lawyerProfile.findUnique({ where: { userId: user.id } }),
    prisma.verificationRequest.findUnique({
      where: { userId_module: { userId: user.id, module: "LAWYERS" } },
    }),
    getLawyerOnlineStatus(user.id),
  ]);

  const pd = (profile?.professionalData as Record<string, unknown> | null) || {};
  const personal = (pd.personal as Record<string, unknown> | undefined) || {};
  const avatarFileId = typeof personal.avatarFileId === "string" ? personal.avatarFileId : null;
  const avatarUrl = avatarFileId ? `/api/files/${avatarFileId}` : null;
  const specialization =
    (profile?.practiceAreas || "").split(",")[0]?.trim() || "Legal Practice";

  const profileCheck = isLawyerProfileComplete(
    profile as Parameters<typeof isLawyerProfileComplete>[0],
  );
  const isApproved =
    verification?.status === "APPROVED" && (user.status ? user.status === "ACTIVE" : true);
  const effectiveComplete = profileCheck.complete || isApproved;
  const completionPct = effectiveComplete
    ? 100
    : Math.max(10, Math.round(((9 - Math.min(8, profileCheck.missing.length)) / 9) * 100));
  const unlocked = isApproved && effectiveComplete;

  const resolvedLockedHrefs =
    lockedHrefs !== undefined ? lockedHrefs : unlocked ? [] : LAWYER_LOCKED_WHEN_NOT_APPROVED;

  return (
    <LawyerPortalShell
      homeHref="/lawyer/dashboard"
      name={user.name}
      roleLabel={ROLE_LABELS.LAWYER || "Lawyer Partner"}
      sidebarRoleLabel={specialization}
      brandSubtitle="LAWYER PORTAL"
      avatarUrl={avatarUrl}
      links={lawyerNav}
      groups={lawyerNavGroups}
      lockedHrefs={resolvedLockedHrefs}
      breadcrumbs={breadcrumbs || [{ label: "Lawyer Portal", href: "/lawyer/dashboard" }]}
      autoBreadcrumb
      headerTitle={headerTitle}
      profileHref="/lawyer/profile-completion"
      logoutRedirect="/lawyer/login?signedOut=1"
      sidebarExtra={sidebarExtra}
      statusSummary={{
        isApproved,
        verificationStatus: verification?.status || "DRAFT",
        completionPct,
        online: onlineState.manualOnline,
      }}
      headerExtra={
        headerExtra !== undefined
          ? headerExtra
          : unlocked
            ? <LawyerAvailabilityToggle initialOnline={onlineState.manualOnline} />
            : undefined
      }
    >
      {children}
    </LawyerPortalShell>
  );
}
