import { requirePageUser } from "@/server/auth/page-guard";
import { ROLE_LABELS } from "@/config/status";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { DOCTOR_LOCKED_WHEN_NOT_APPROVED, doctorNav, doctorNavGroups } from "@/features/doctors/nav";
import { prisma } from "@/server/database/prisma";
import { isDoctorProfileComplete, type DoctorProfessionalData } from "@/lib/doctor-profile";

const links = [
  { href: "/dashboard", label: "Overview", icon: "overview" },
  { href: "/profile", label: "My Profile", icon: "profile" },
  { href: "/doctors", label: "Explore services", icon: "consultations" },
  { href: "/doctors/myAppointments", label: "My appointments", icon: "appointments" },
  { href: "/lawyers/consultations", label: "Legal consultations" },
  { href: "/fitness/my-bookings", label: "Fitness bookings" },
  { href: "/user/bookings", label: "Glow Space bookings" },
  { href: "/centres/my-enrollments", label: "Martial arts enrollments" },
  { href: "/women-events/my-registrations", label: "Event registrations" },
  { href: "/messages", label: "Messages", icon: "messages" },
  { href: "/notifications", label: "Notifications", icon: "notifications" },
  { href: "/payments", label: "Payment history", icon: "transactions" },
  { href: "/reviews", label: "Reviews", icon: "reviews" },
  { href: "/settings", label: "Settings" },
  { href: "/support", label: "Help and support", icon: "support" },
];

export const dynamic = "force-dynamic";

export default async function MemberLayout({ children }: { children: React.ReactNode }) {
  const user = await requirePageUser();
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

  const member = user.role === "MEMBER";
  let memberAvatarUrl: string | null = null;
  if (member) {
    const mp = await prisma.memberProfile.findUnique({ where: { userId: user.id }, select: { avatarKey: true } });
    if (mp?.avatarKey) memberAvatarUrl = `/api/files/${mp.avatarKey}`;
  }

  const nav = member
    ? links
    : [
        { href: "/partner", label: "Partner home" },
        { href: "/messages", label: "Messages" },
        { href: "/notifications", label: "Notifications" },
      ];
  return (
    <DashboardShell
      homeHref={member ? "/dashboard" : "/partner"}
      name={user.name}
      roleLabel={member ? "User" : ROLE_LABELS[user.role] || user.role}
      brandSubtitle={member ? "User Portal" : undefined}
      avatarUrl={memberAvatarUrl}
      links={nav}
    >
      {children}
    </DashboardShell>
  );
}
