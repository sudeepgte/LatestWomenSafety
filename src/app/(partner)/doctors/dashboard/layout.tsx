import { requirePageUser } from "@/server/auth/page-guard";
import { ROLE_LABELS } from "@/config/status";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { DOCTOR_LOCKED_WHEN_NOT_APPROVED, doctorNav, doctorNavGroups } from "@/features/doctors/nav";
import { prisma } from "@/server/database/prisma";
import { isDoctorProfileComplete, type DoctorProfessionalData } from "@/lib/doctor-profile";
import { RealtimeCallProvider } from "@/components/chat/realtime-call-provider";
import { DoctorAvailabilityToggle } from "@/components/doctors/doctor-availability-toggle";
import { getDoctorAvailabilitySnapshot } from "@/server/services/doctor-availability-service";

export const dynamic = "force-dynamic";

export default async function DoctorDashboardLayout({ children }: { children: React.ReactNode }) {
  const user = await requirePageUser(["DOCTOR"]);
  const [profile, verification, pendingCount, initialAvailability] = await Promise.all([
    prisma.doctorProfile.findUnique({ where: { userId: user.id } }),
    prisma.verificationRequest.findUnique({ where: { userId_module: { userId: user.id, module: "DOCTORS" } } }),
    prisma.booking.count({
      where: { providerId: user.id, module: "DOCTORS", status: { in: ["PENDING", "PENDING_PAYMENT"] } },
    }),
    getDoctorAvailabilitySnapshot(user.id),
  ]);
  const unlocked = isDoctorProfileComplete(profile) && verification?.status === "APPROVED";
  const pData = profile?.professionalData as DoctorProfessionalData | null;
  const avatarUrl = pData?.personal?.avatarFileId ? `/api/files/${pData.personal.avatarFileId}` : null;

  const availabilityBadge = unlocked ? (
    <DoctorAvailabilityToggle initialSnapshot={initialAvailability} />
  ) : undefined;

  return (
    <DashboardShell
      homeHref="/doctors/dashboard"
      name={user.name}
      roleLabel={ROLE_LABELS.DOCTOR}
      sidebarRoleLabel={profile?.specialization || ROLE_LABELS.DOCTOR}
      brandSubtitle="Doctor Portal"
      avatarUrl={avatarUrl}
      links={doctorNav}
      groups={doctorNavGroups}
      lockedHrefs={unlocked ? [] : DOCTOR_LOCKED_WHEN_NOT_APPROVED}
      breadcrumbs={[{ label: "Doctor Portal", href: "/doctors/dashboard" }]}
      autoBreadcrumb
      headerTitle="Clinical Command Centre"
      profileHref="/doctors/profile-completion"
      badgeMap={pendingCount > 0 ? { "/doctors/dashboard/appointments": pendingCount } : undefined}
      headerExtra={availabilityBadge}
    >
      <RealtimeCallProvider currentUserId={user.id}>{children}</RealtimeCallProvider>
    </DashboardShell>
  );
}
