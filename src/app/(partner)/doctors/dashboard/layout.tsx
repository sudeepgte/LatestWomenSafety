import { requirePageUser } from "@/server/auth/page-guard";
import { ROLE_LABELS } from "@/config/status";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { doctorNav, doctorNavGroups } from "@/features/doctors/nav";

export const dynamic = "force-dynamic";

export default async function DoctorDashboardLayout({ children }: { children: React.ReactNode }) {
  const user = await requirePageUser(["DOCTOR"]);
  return (
    <DashboardShell homeHref="/doctors/dashboard" name={user.name} roleLabel={ROLE_LABELS.DOCTOR} links={doctorNav} groups={doctorNavGroups}>
      {children}
    </DashboardShell>
  );
}
