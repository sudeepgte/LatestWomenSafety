import { requirePageUser } from "@/server/auth/page-guard";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { OnlineToggle } from "@/components/fitness/online-toggle";
import { TrainerNavProfile } from "@/components/fitness/trainer-nav-profile";
import { TrainerSidebarStudioCard } from "@/components/fitness/trainer-sidebar-studio-card";
import { prisma } from "@/server/database/prisma";
import { trainerNavCounts } from "@/server/services/fitness-ops-service";
import { assessTrainerProfile, mergeTrainerProfile } from "@/lib/fitness-profile";

const OPERATIONAL = [
  "/fitness/trainer/bookings",
  "/fitness/trainer/sessions",
  "/fitness/trainer/classes",
  "/fitness/trainer/packages",
  "/fitness/trainer/attendance",
  "/fitness/trainer/progress",
  "/fitness/trainer/payments",
  "/fitness/trainer/reviews",
];

export default async function TrainerStudioLayout({ children }: { children: React.ReactNode }) {
  const user = await requirePageUser(["FITNESS_TRAINER"]);
  const [verification, profile, counts] = await Promise.all([
    prisma.verificationRequest.findUnique({ where: { userId_module: { userId: user.id, module: "FITNESS" } } }),
    prisma.fitnessTrainerProfile.findUnique({ where: { userId: user.id } }),
    trainerNavCounts(user.id),
  ]);
  const approved = verification?.status === "APPROVED" && user.status === "ACTIVE";
  const data = mergeTrainerProfile(profile?.professionalData, { name: user.name, phone: user.phone || "" });
  const assessment = assessTrainerProfile(data);
  const photo = data.identity.photoFileId ? `/api/media/${data.identity.photoFileId}` : null;

  const groups = [
    {
      label: "WORKSPACE",
      items: [{ href: "/fitness/trainer/dashboard", label: "Dashboard", icon: "overview" }],
    },
    {
      label: "COACHING OPERATIONS",
      items: [
        { href: "/fitness/trainer/bookings", label: "Booking Sessions", icon: "appointments", badge: counts.bookings },
        { href: "/fitness/trainer/sessions", label: "Upcoming Sessions", icon: "sessions", badge: counts.upcoming },
        { href: "/fitness/trainer/classes", label: "Manage Classes", icon: "classes" },
        { href: "/fitness/trainer/packages", label: "Packages & Plans", icon: "packages", badge: counts.packages },
        { href: "/fitness/trainer/attendance", label: "Attendance & Roster", icon: "attendance" },
      ],
    },
    {
      label: "CLIENT MANAGEMENT",
      items: [
        { href: "/fitness/trainer/progress", label: "Client Progress", icon: "progress" },
        { href: "/fitness/trainer/reviews", label: "Feedback & Ratings", icon: "reviews" },
      ],
    },
    {
      label: "BUSINESS & SETTINGS",
      items: [
        { href: "/fitness/trainer/payments", label: "Payment History", icon: "transactions", badge: counts.payments },
        { href: "/fitness/trainer/profile", label: "Edit Profile", icon: "profile" },
      ],
    },
  ];

  return (
    <DashboardShell
      homeHref="/fitness/trainer/dashboard"
      name={user.name}
      roleLabel="Fitness Trainer"
      brandSubtitle="Coach Studio"
      avatarUrl={photo}
      links={[]}
      groups={groups}
      lockedHrefs={approved ? [] : OPERATIONAL}
      logoutRedirect="/fitness/trainer/login"
      sidebarExtra={
        <TrainerSidebarStudioCard
          trainerId={user.id}
          isVerified={approved}
          completionPercent={assessment.percent}
          onlineActive={Boolean(profile?.onlineActive)}
        />
      }
      headerExtra={
        <div className="flex items-center gap-3">
          {approved ? (
            <OnlineToggle initial={Boolean(profile?.onlineActive)} />
          ) : (
            <span className="text-xs font-semibold text-muted">Active after approval</span>
          )}
          <div className="h-5 w-px bg-slate-200 hidden sm:block" />
          <TrainerNavProfile
            name={user.name}
            roleLabel={data.identity.designation || "Fitness Trainer"}
            avatarUrl={photo}
            email={user.email}
            isVerified={approved}
          />
        </div>
      }
    >
      {children}
    </DashboardShell>
  );
}
