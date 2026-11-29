import { requireCompletedLawyerProfile } from "@/server/auth/page-guard";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { ROLE_LABELS } from "@/config/status";
import { lawyerNav, lawyerNavGroups } from "@/features/lawyers/nav";
import { AvailabilityForm } from "@/components/forms/availability-form";

export const metadata = {
  title: "Practice Availability | Fight D Fear",
};

export default async function LawyerAvailabilityPage() {
  const user = await requireCompletedLawyerProfile();
  return (
    <DashboardShell
      homeHref="/lawyer/dashboard"
      name={user.name}
      roleLabel={ROLE_LABELS.LAWYER || "Lawyer Partner"}
      links={lawyerNav}
      groups={lawyerNavGroups}
    >
      <div className="space-y-6">
        <div>
          <p className="text-xs font-bold tracking-[0.16em] text-[var(--primary-button)] uppercase">Calendar Rules</p>
          <h1 className="mt-1 text-3xl font-black text-[var(--navy)]">Consultation Availability</h1>
          <p className="mt-2 text-sm text-muted">
            Configure your weekly schedule, consultation slot intervals, and available consultation hours for online video and in-person chamber meetings.
          </p>
        </div>

        <div className="surface rounded-2xl p-6 border border-line">
          <AvailabilityForm endpoint="/api/lawyer/provider/availability" />
        </div>
      </div>
    </DashboardShell>
  );
}
