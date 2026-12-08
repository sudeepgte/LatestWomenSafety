import { DashboardShell } from "@/components/layout/dashboard-shell";
import { RealtimeCallProvider } from "@/components/chat/realtime-call-provider";
import { LawyerAvailabilityToggle } from "@/components/lawyers/lawyer-availability-toggle";
import { LawyerVerificationSync } from "@/components/lawyers/lawyer-verification-sync";
import { ROLE_LABELS } from "@/config/status";
import { LAWYER_LOCKED_WHEN_NOT_APPROVED, lawyerNav, lawyerNavGroups } from "@/features/lawyers/nav";
import { isLawyerWorkspaceUnlocked, type LawyerProfileInput } from "@/lib/lawyer-profile";
import { prisma } from "@/server/database/prisma";
import { getLawyerOnlineStatus } from "@/server/services/lawyer-service";

export async function LawyerDashboardShell({
  user,
  headerTitle,
  breadcrumbs,
  sidebarExtra,
  children,
}: {
  user: { id: string; name: string; status?: string };
  headerTitle?: string;
  breadcrumbs?: Array<{ label: string; href?: string }>;
  sidebarExtra?: React.ReactNode;
  children: React.ReactNode;
}) {
  const [profile, verification, onlineState, pendingCount] = await Promise.all([
    prisma.lawyerProfile.findUnique({ where: { userId: user.id } }),
    prisma.verificationRequest.findUnique({ where: { userId_module: { userId: user.id, module: "LAWYERS" } } }),
    getLawyerOnlineStatus(user.id),
    prisma.booking.count({
      where: { providerId: user.id, module: "LAWYERS", status: { in: ["PENDING", "PENDING_PAYMENT"] } },
    }),
  ]);

  const unlocked = isLawyerWorkspaceUnlocked({
    profile: profile as LawyerProfileInput | null,
    verificationStatus: verification?.status,
    userStatus: user.status,
  });
  const pd = (profile?.professionalData as Record<string, unknown> | null) || {};
  const personal = (pd.personal as Record<string, unknown> | undefined) || {};
  const avatarUrl =
    typeof personal.avatarFileId === "string" && personal.avatarFileId
      ? `/api/files/${personal.avatarFileId}`
      : null;
  const specialization =
    (profile?.practiceAreas || "").split(",")[0]?.trim() || "Legal Practice";

  return (
    <DashboardShell
      homeHref="/lawyer/dashboard"
      name={user.name}
      roleLabel={ROLE_LABELS.LAWYER || "Lawyer Partner"}
      sidebarRoleLabel={specialization}
      brandSubtitle="Lawyer Portal"
      avatarUrl={avatarUrl}
      links={lawyerNav}
      groups={lawyerNavGroups}
      lockedHrefs={unlocked ? [] : LAWYER_LOCKED_WHEN_NOT_APPROVED}
      breadcrumbs={breadcrumbs ?? [{ label: "Lawyer Portal", href: "/lawyer/dashboard" }]}
      autoBreadcrumb
      headerTitle={headerTitle ?? "Legal Practice Command Centre"}
      profileHref="/lawyer/profile-completion"
      badgeMap={pendingCount > 0 ? { "/lawyer/dashboard/appointments": pendingCount } : undefined}
      sidebarExtra={sidebarExtra}
      headerExtra={
        unlocked ? (
          <LawyerAvailabilityToggle initialOnline={onlineState.manualOnline} />
        ) : undefined
      }
    >
      <LawyerVerificationSync unlocked={unlocked} />
      <RealtimeCallProvider currentUserId={user.id}>{children}</RealtimeCallProvider>
    </DashboardShell>
  );
}
