import Link from "next/link";
import { requireCompletedLawyerProfile } from "@/server/auth/page-guard";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { ROLE_LABELS } from "@/config/status";
import { LAWYER_LOCKED_WHEN_NOT_APPROVED, lawyerNav, lawyerNavGroups } from "@/features/lawyers/nav";
import { lawyerPracticeSummary } from "@/server/services/lawyer-service";
import { Users } from "lucide-react";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "My Clients | Fight D Fear",
};

export default async function LawyerClientsPage() {
  const user = await requireCompletedLawyerProfile();
  const summary = await lawyerPracticeSummary(user.id);

  return (
    <DashboardShell
      homeHref="/lawyer/dashboard"
      brandSubtitle="Lawyer Portal"
      name={user.name}
      roleLabel={ROLE_LABELS.LAWYER || "Lawyer Partner"}
      links={lawyerNav}
      groups={lawyerNavGroups}
      lockedHrefs={LAWYER_LOCKED_WHEN_NOT_APPROVED}
    >
      <div className="space-y-6">
        <div>
          <p className="text-xs font-bold tracking-[0.16em] text-[var(--primary-button)] uppercase">Legal Practice</p>
          <h1 className="mt-1 text-3xl font-black text-[var(--navy)]">My Clients</h1>
          <p className="mt-2 text-sm text-muted">
            Directory of clients with authorized consultations and legal representation records.
          </p>
        </div>

        <div className="surface rounded-2xl border border-line overflow-x-auto">
          {summary.clients.length === 0 ? (
            <div className="p-12 text-center text-xs text-muted">
              <Users className="mx-auto h-8 w-8 text-slate-300 mb-2" />
              No authorized clients yet. Clients appear here once a consultation is booked.
            </div>
          ) : (
            <table className="data-table min-w-[760px]">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Client Name</th>
                  <th>Case Type</th>
                  <th>Date Requested</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {summary.clients.map((c) => (
                  <tr key={c.id}>
                    <td className="font-mono text-xs text-muted">{c.latestBookingId.slice(0, 10)}</td>
                    <td className="text-xs">
                      <p className="font-bold text-[var(--navy)]">{c.name}</p>
                      <p className="text-[11px] text-muted">
                        {c.email} · {c.totalConsultations} consultation{c.totalConsultations > 1 ? "s" : ""}
                      </p>
                    </td>
                    <td className="text-xs text-[var(--navy)] font-medium">{c.latestCaseType}</td>
                    <td className="text-xs text-muted whitespace-nowrap">
                      {c.latestRequestDate.toLocaleDateString("en-IN")}
                    </td>
                    <td>
                      <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-bold text-slate-700 whitespace-nowrap">
                        {c.latestStatus.replaceAll("_", " ")}
                      </span>
                    </td>
                    <td className="whitespace-nowrap">
                      <div className="flex items-center gap-2 text-xs">
                        <Link
                          href={`/lawyer/dashboard/appointments?q=${encodeURIComponent(c.name)}`}
                          className="rounded-lg bg-[var(--rose-soft)] px-3 py-1.5 font-bold text-[var(--primary-button)] hover:bg-rose-100"
                        >
                          View Details
                        </Link>
                        <Link
                          href={`/messages?with=${c.id}`}
                          className="rounded-lg border border-line bg-white px-3 py-1.5 font-semibold text-[var(--navy)] hover:bg-slate-50"
                        >
                          Message
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </DashboardShell>
  );
}
