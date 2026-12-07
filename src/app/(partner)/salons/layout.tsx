import { requirePageUser } from "@/server/auth/page-guard";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { GlowOnlineToggle } from "@/components/glow/glow-online-toggle";
import { GlowNavProfile, GlowSidebarStudioCard } from "@/components/glow/glow-studio-chrome";
import { prisma } from "@/server/database/prisma";
import { assessGlowProfile, mergeGlowProfile } from "@/lib/glow-profile";

const OPERATIONAL = [
  "/salons/services",
  "/salons/packages",
  "/salons/staff",
  "/salons/availability",
  "/salons/calendar",
  "/salons/appointments",
  "/salons/customers",
  "/salons/messages",
  "/salons/earnings",
  "/salons/transactions",
  "/salons/reviews",
];

export default async function GlowStudioLayout({ children }: { children: React.ReactNode }) {
  const user = await requirePageUser(["SALON_OWNER"]);
  const [verification, salon, unread, pendingAppointments] = await Promise.all([
    prisma.verificationRequest.findUnique({ where: { userId_module: { userId: user.id, module: "GLOW_SPACE" } } }),
    prisma.salon.findUnique({ where: { ownerId: user.id } }),
    prisma.notification.count({ where: { userId: user.id, readAt: null, archivedAt: null } }),
    prisma.booking.count({ where: { providerId: user.id, module: "GLOW_SPACE", status: "PENDING" } }),
  ]);

  const approved = verification?.status === "APPROVED" && user.status === "ACTIVE";
  const profile = mergeGlowProfile(salon?.profileData, { name: user.name, phone: user.phone || "" });
  const assessment = assessGlowProfile(profile);
  const independent = (salon?.providerType || profile.identity.providerType) === "INDEPENDENT";
  const photoId = salon?.photoFileId || salon?.logoFileId || null;
  const photo = photoId ? `/api/files/${photoId}` : null;

  const groups = [
    {
      label: "WORKSPACE",
      items: [
        { href: "/salons/dashboard", label: "Dashboard", icon: "overview" },
        { href: "/salons/profile", label: "My Profile", icon: "profile" },
      ],
    },
    {
      label: "BUSINESS",
      items: [
        { href: "/salons/services", label: "Services", icon: "sparkles" },
        { href: "/salons/packages", label: "Packages & Offers", icon: "packages" },
        ...(independent ? [] : [{ href: "/salons/staff", label: "Staff & Stylists", icon: "students" }]),
        { href: "/salons/availability", label: "Availability", icon: "availability" },
        { href: "/salons/calendar", label: "Calendar", icon: "calendar" },
      ],
    },
    {
      label: "CUSTOMERS",
      items: [
        { href: "/salons/appointments", label: "Appointments", icon: "appointments", badge: pendingAppointments },
        { href: "/salons/customers", label: "My Customers", icon: "patients" },
        { href: "/salons/messages", label: "Messages", icon: "messages" },
      ],
    },
    {
      label: "FINANCE",
      items: [
        { href: "/salons/earnings", label: "Earnings", icon: "earnings" },
        { href: "/salons/transactions", label: "Transactions", icon: "transactions" },
      ],
    },
    {
      label: "ACCOUNT",
      items: [
        { href: "/salons/reviews", label: "Reviews", icon: "reviews" },
        { href: "/salons/notifications", label: "Notifications", icon: "notifications", badge: unread },
        { href: "/salons/verification-status", label: "Verification Status", icon: "verification" },
        { href: "/salons/help", label: "Help & Support", icon: "support" },
      ],
    },
  ];

  return (
    <DashboardShell
      homeHref="/salons/dashboard"
      name={user.name}
      roleLabel={independent ? "Independent Stylist" : "Salon Owner"}
      brandSubtitle="Glow Space"
      avatarUrl={photo}
      links={[]}
      groups={groups}
      lockedHrefs={approved ? [] : OPERATIONAL}
      logoutRedirect="/salons/login"
      sidebarExtra={
        <GlowSidebarStudioCard
          isVerified={approved}
          isIndependent={independent}
          completionPercent={assessment.percent}
          verificationStatus={verification?.status || "DRAFT"}
          acceptingBookings={Boolean(salon?.acceptingBookings)}
        />
      }
      headerExtra={
        <div className="flex items-center gap-3">
          {approved ? (
            <GlowOnlineToggle initial={Boolean(salon?.acceptingBookings)} />
          ) : (
            <span className="hidden rounded-full border border-[#fecdd3] bg-[#fff1f2] px-2.5 py-1 text-[11px] font-bold text-[#e11d48] sm:inline-flex">
              Locked until approval
            </span>
          )}
          <div className="hidden h-5 w-px bg-[#e2e8f0] sm:block" />
          <GlowNavProfile
            name={user.name}
            roleLabel={salon?.designation || profile.identity.designation || (independent ? "Independent Stylist" : "Salon Owner")}
            avatarUrl={photo}
            email={user.email}
            isVerified={approved}
            completionPercent={assessment.percent}
          />
        </div>
      }
    >
      {children}
    </DashboardShell>
  );
}
