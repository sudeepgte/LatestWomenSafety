import { redirect } from "next/navigation";
import { AdminDashboardShell } from "@/components/layout/admin-dashboard-shell";
import { ROLE_LABELS } from "@/config/status";
import { isAdmin } from "@/lib/rbac";
import { requirePageUser } from "@/server/auth/page-guard";
import { prisma } from "@/server/database/prisma";

export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await requirePageUser(["ADMIN", "SUPER_ADMIN"]);
  if (!isAdmin(user.role)) redirect("/");

  const [
    pendingDoctors,
    pendingLawyers,
    pendingTrainers,
    pendingSalons,
    pendingCentres,
    pendingEventHosts,
    pendingEvents,
    pendingEntrepreneurs,
    pendingProposals,
    pendingInvestors,
  ] = await Promise.all([
    prisma.verificationRequest.count({ where: { module: "DOCTORS", status: "PENDING_REVIEW" } }),
    prisma.verificationRequest.count({ where: { module: "LAWYERS", status: "PENDING_REVIEW" } }),
    prisma.verificationRequest.count({ where: { module: "FITNESS", status: "PENDING_REVIEW" } }),
    prisma.verificationRequest.count({ where: { module: "GLOW_SPACE", status: "PENDING_REVIEW" } }),
    prisma.verificationRequest.count({ where: { module: "MARTIAL_ARTS", status: "PENDING_REVIEW" } }),
    prisma.verificationRequest.count({ where: { module: "EVENTS", status: "PENDING_REVIEW" } }),
    prisma.event.count({ where: { status: "PENDING_REVIEW" } }),
    prisma.verificationRequest.count({ where: { module: "ENTREPRENEURS", status: "PENDING_REVIEW" } }),
    prisma.proposal.count({ where: { status: { in: ["SUBMITTED", "UNDER_REVIEW"] } } }),
    prisma.verificationRequest.count({ where: { module: "INVESTORS", status: "PENDING_REVIEW" } }),
  ]);

  const badges: Record<string, number> = {
    pendingDoctors,
    pendingLawyers,
    pendingTrainers,
    pendingSalons,
    pendingCentres,
    pendingEventHosts,
    pendingEvents,
    pendingEntrepreneurs,
    pendingProposals,
    pendingInvestors,
  };

  return (
    <AdminDashboardShell
      name={user.name}
      roleLabel={ROLE_LABELS[user.role] || "Administrator"}
      badges={badges}
    >
      {children}
    </AdminDashboardShell>
  );
}
