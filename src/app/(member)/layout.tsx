import { requirePageUser } from "@/server/auth/page-guard";
import { ROLE_LABELS } from "@/config/status";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { MemberShell } from "@/components/layout/member-shell";
import { DOCTOR_LOCKED_WHEN_NOT_APPROVED, doctorNav, doctorNavGroups } from "@/features/doctors/nav";
import { prisma } from "@/server/database/prisma";
import { isDoctorProfileComplete, type DoctorProfessionalData } from "@/lib/doctor-profile";
import { RealtimeCallProvider } from "@/components/chat/realtime-call-provider";

export const dynamic = "force-dynamic";

export default async function MemberLayout({ children }: { children: React.ReactNode }) {
  const user = await requirePageUser();

  // If a Doctor lands in this layout
  if (user.role === "DOCTOR") {
    const [profile, verification] = await Promise.all([
      prisma.doctorProfile.findUnique({ where: { userId: user.id } }),
      prisma.verificationRequest.findUnique({ where: { userId_module: { userId: user.id, module: "DOCTORS" } } }),
    ]);
    const unlocked = isDoctorProfileComplete(profile) && verification?.status === "APPROVED";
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
        {children}
      </DashboardShell>
    );
  }

  // Member Workspace
  const isMember = user.role === "MEMBER";
  let memberAvatarUrl: string | null = null;
  let completionPct = 100;
  let unreadNotifications = 0;
  let unreadMessages = 0;

  if (isMember) {
    const [mp, notes, msgs] = await Promise.all([
      prisma.memberProfile.findUnique({ where: { userId: user.id } }),
      prisma.notification.count({ where: { userId: user.id, readAt: null } }),
      prisma.message.count({
        where: {
          conversation: { participants: { some: { userId: user.id } } },
          senderId: { not: user.id },
          readAt: null,
        },
      }),
    ]);

    if (mp?.avatarKey) {
      memberAvatarUrl = `/api/files/${mp.avatarKey}`;
    }

    unreadNotifications = notes;
    unreadMessages = msgs;

    const checks = [
      Boolean(user.name?.trim()),
      Boolean(user.phone?.trim()),
      Boolean(mp?.city?.trim()),
      Boolean(mp?.gender),
      Boolean(mp?.emergencyName?.trim()),
      Boolean(mp?.emergencyPhone?.trim()),
      Boolean(mp?.emergencyLocation?.trim()),
      Boolean(mp?.emergencyRelationship),
    ];
    completionPct = Math.round((checks.filter(Boolean).length / checks.length) * 100);
  }

  if (isMember) {
    return (
      <MemberShell
        name={user.name}
        email={user.email}
        avatarUrl={memberAvatarUrl}
        profileCompletion={completionPct}
        unreadMessages={unreadMessages}
        unreadNotifications={unreadNotifications}
      >
        <RealtimeCallProvider currentUserId={user.id}>{children}</RealtimeCallProvider>
      </MemberShell>
    );
  }

  // Fallback for partner/admin users in this layout
  return (
    <DashboardShell
      homeHref="/partner"
      name={user.name}
      roleLabel={ROLE_LABELS[user.role] || user.role}
      links={[
        { href: "/partner", label: "Partner home" },
        { href: "/messages", label: "Messages" },
        { href: "/notifications", label: "Notifications" },
      ]}
    >
      <RealtimeCallProvider currentUserId={user.id}>{children}</RealtimeCallProvider>
    </DashboardShell>
  );
}
