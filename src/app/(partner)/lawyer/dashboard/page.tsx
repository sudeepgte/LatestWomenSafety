import { requirePageUser } from "@/server/auth/page-guard";
import { lawyerPracticeSummary, lawyerVerification, getLawyerOnlineStatus } from "@/server/services/lawyer-service";
import { LawyerPortalShell } from "@/components/lawyers/lawyer-portal-shell";
import { ROLE_LABELS } from "@/config/status";
import { LAWYER_LOCKED_WHEN_NOT_APPROVED, lawyerNav, lawyerNavGroups } from "@/features/lawyers/nav";
import { VerificationBanner } from "@/components/common/status-badge";
import { LawyerStatusPopups } from "@/components/lawyers/lawyer-status-popups";
import { LawyerAvailabilityToggle } from "@/components/lawyers/lawyer-availability-toggle";
import { LawyerDashboardView } from "@/components/lawyers/lawyer-dashboard-view";
import { prisma } from "@/server/database/prisma";
import { isLawyerProfileComplete } from "@/lib/lawyer-profile";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Legal Practice Command Centre | Fight D Fear",
};

export default async function LawyerDashboard() {
  const user = await requirePageUser(["LAWYER"]);
  const [summary, verification, profile, onlineState, notifications] = await Promise.all([
    lawyerPracticeSummary(user.id),
    lawyerVerification(user.id),
    prisma.lawyerProfile.findUnique({ where: { userId: user.id } }),
    getLawyerOnlineStatus(user.id),
    prisma.notification.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      take: 6,
    }),
  ]);

  const check = isLawyerProfileComplete(profile as Parameters<typeof isLawyerProfileComplete>[0]);
  const pd = (profile?.professionalData as Record<string, unknown> | null) || {};
  const personal = (pd.personal as Record<string, unknown> | undefined) || {};
  const avatarUrl =
    typeof personal.avatarFileId === "string" && personal.avatarFileId
      ? `/api/files/${personal.avatarFileId}`
      : null;
  const approvalPopupSeen = Boolean(pd.approvalPopupSeen);
  const specialization =
    (profile?.practiceAreas || "").split(",")[0]?.trim() || "Legal Practice";

  const todayLabel = new Intl.DateTimeFormat("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  }).format(new Date());

  const isApproved = verification?.status === "APPROVED" && user.status === "ACTIVE";
  const unlocked = isApproved;
  const effectiveProfileComplete = check.complete || isApproved;
  const completionPct = effectiveProfileComplete
    ? 100
    : Math.max(
        10,
        Math.round(((9 - Math.min(8, check.missing.length)) / 9) * 100),
      );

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
      lockedHrefs={unlocked ? [] : LAWYER_LOCKED_WHEN_NOT_APPROVED}
      breadcrumbs={[{ label: "Lawyer Portal", href: "/lawyer/dashboard" }]}
      autoBreadcrumb
      headerTitle="Legal Practice Command Centre"
      profileHref="/lawyer/profile-completion"
      logoutRedirect="/lawyer/login?signedOut=1"
      statusSummary={{
        isApproved,
        verificationStatus: verification?.status || "DRAFT",
        completionPct,
        online: onlineState.manualOnline,
      }}
      headerExtra={
        unlocked ? (
          <LawyerAvailabilityToggle initialOnline={onlineState.manualOnline} />
        ) : undefined
      }
    >
      <LawyerStatusPopups
        profileComplete={effectiveProfileComplete}
        verificationStatus={user.status === "SUSPENDED" ? "SUSPENDED" : verification?.status}
        reviewNote={verification?.reviewNote}
        approvalPopupSeen={approvalPopupSeen}
      />

      {!isApproved ? (
        <div className="mb-5">
          <VerificationBanner
            status={user.status === "SUSPENDED" ? "SUSPENDED" : verification?.status}
            note={verification?.reviewNote}
          />
        </div>
      ) : null}

      <LawyerDashboardView
        lawyer={{
          name: user.name,
          specialization,
          avatarUrl,
          verificationStatus: user.status === "SUSPENDED" ? "SUSPENDED" : verification?.status || "DRAFT",
          isApproved,
          profileComplete: effectiveProfileComplete,
          completionPct,
          online: onlineState.manualOnline,
        }}
        todayLabel={todayLabel}
        metrics={{
          todayCount: summary.today.length,
          upcomingCount: summary.upcoming.length,
          pendingCount: summary.pending.length,
          completedCount: summary.completed.length,
          activeMattersCount: summary.matters.filter((m) => m.status === "ACTIVE").length,
          totalClientsCount: summary.clients.length,
          grossPaidMinor: summary.grossMinor,
          commissionMinor: summary.commissionMinor,
          netMinor: summary.netMinor,
          pendingPayoutMinor: summary.pendingPayoutMinor,
          creditedPayoutMinor: summary.creditedPayoutMinor,
          averageRating: summary.averageRating,
          reviewCount: summary.reviews.length,
        }}
        consultations={summary.consultations.map((c) => ({
          id: c.id,
          startsAt: c.startsAt.toISOString(),
          endsAt: c.endsAt.toISOString(),
          status: c.status,
          mode: c.mode,
          amountMinor: c.amountMinor,
          paymentStatus: c.paymentOrder?.status || null,
          memberName: c.member.name,
          memberAvatarKey: null,
        }))}
        matters={summary.matters.map((m) => ({
          id: m.id,
          matterNumber: m.matterNumber,
          title: m.title,
          category: m.category,
          status: m.status,
          clientName: m.clientUser.name,
          updatedAt: m.updatedAt.toISOString(),
        }))}
        reviews={summary.reviews.map((r) => ({
          id: r.id,
          rating: r.rating,
          comment: r.comment,
          authorName: r.author.name,
          createdAt: r.createdAt.toISOString(),
        }))}
        notifications={notifications.map((n) => ({
          id: n.id,
          title: n.title,
          body: n.body,
          createdAt: n.createdAt.toISOString(),
          readAt: n.readAt ? n.readAt.toISOString() : null,
        }))}
      />
    </LawyerPortalShell>
  );
}
