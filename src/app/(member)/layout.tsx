import { requirePageUser } from "@/server/auth/page-guard";
import { ROLE_LABELS } from "@/config/status";
import { DashboardShell } from "@/components/layout/dashboard-shell";

const links = [
  { href: "/dashboard", label: "Overview" },
  { href: "/doctors", label: "Explore services" },
  { href: "/doctors/myAppointments", label: "My appointments" },
  { href: "/lawyers/consultations", label: "Legal consultations" },
  { href: "/fitness/my-bookings", label: "Fitness bookings" },
  { href: "/user/bookings", label: "Glow Space bookings" },
  { href: "/centres/my-enrollments", label: "Martial arts enrollments" },
  { href: "/women-events/my-registrations", label: "Event registrations" },
  { href: "/messages", label: "Messages" },
  { href: "/notifications", label: "Notifications" },
  { href: "/payments", label: "Payment history" },
  { href: "/reviews", label: "Reviews" },
  { href: "/profile", label: "My profile" },
  { href: "/settings", label: "Settings" },
  { href: "/support", label: "Help and support" },
];

export const dynamic = "force-dynamic";

export default async function MemberLayout({ children }: { children: React.ReactNode }) {
  const user = await requirePageUser();
  const member = user.role === "MEMBER";
  const nav = member
    ? links
    : [
        { href: "/partner", label: "Partner home" },
        { href: "/messages", label: "Messages" },
        { href: "/notifications", label: "Notifications" },
      ];
  return (
    <DashboardShell homeHref={member ? "/dashboard" : "/partner"} name={user.name} roleLabel={ROLE_LABELS[user.role] || user.role} links={nav}>
      {children}
    </DashboardShell>
  );
}
