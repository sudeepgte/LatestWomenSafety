import { requirePageUser } from "@/server/auth/page-guard";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { ROLE_LABELS } from "@/config/status";
import { lawyerNav, lawyerNavGroups } from "@/features/lawyers/nav";
import { lawyerPracticeSummary } from "@/server/services/lawyer-service";
import { formatPaise } from "@/lib/money";
import { formatWhen } from "@/lib/time";
export const metadata = {
  title: "Lawyer Earnings & Transactions | Fight D Fear",
};

export default async function LawyerEarningsPage() {
  const user = await requirePageUser(["LAWYER"]);
  const summary = await lawyerPracticeSummary(user.id);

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
          <p className="text-xs font-bold tracking-[0.16em] text-[var(--primary-button)] uppercase">Financial Oversight</p>
          <h1 className="mt-1 text-3xl font-black text-[var(--navy)]">Earnings & Settlement Bookkeeping</h1>
          <p className="mt-2 text-sm text-muted">
            Track gross consultation receivables, approved platform settlement schedules, and sandbox transaction records.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div className="surface rounded-2xl p-5 border border-line">
            <span className="text-xs font-bold uppercase tracking-wider text-muted block">Gross Receivables</span>
            <p className="mt-2 text-2xl font-black text-[var(--navy)]">{formatPaise(summary.grossMinor)}</p>
            <p className="mt-1 text-xs text-muted">Consultation fees booked</p>
          </div>
          <div className="surface rounded-2xl p-5 border border-line">
            <span className="text-xs font-bold uppercase tracking-wider text-muted block">Platform Fees (Sandbox)</span>
            <p className="mt-2 text-2xl font-black text-rose-600">{formatPaise(summary.commissionMinor)}</p>
            <p className="mt-1 text-xs text-muted">Platform administration</p>
          </div>
          <div className="surface rounded-2xl p-5 border border-line">
            <span className="text-xs font-bold uppercase tracking-wider text-muted block">Net Settlement</span>
            <p className="mt-2 text-2xl font-black text-emerald-700">{formatPaise(summary.netMinor)}</p>
            <p className="mt-1 text-xs text-muted">Estimated advocate payout</p>
          </div>
        </div>

        <div className="surface rounded-2xl border border-line overflow-hidden">
          <div className="p-4 border-b border-line bg-slate-50/50">
            <h2 className="text-sm font-bold text-[var(--navy)]">Consultation Transaction Records</h2>
          </div>
          {summary.commissions.length === 0 ? (
            <div className="p-12 text-center text-xs text-muted">
              No financial transaction records recorded yet.
            </div>
          ) : (
            <div className="divide-y divide-line text-xs">
              {summary.commissions.map((comm) => (
                <div key={comm.id} className="p-4 flex items-center justify-between">
                  <div>
                    <p className="font-bold text-[var(--navy)]">Consultation Order #{comm.order.id.slice(0, 10)}</p>
                    <p className="text-muted text-[11px] mt-0.5">{formatWhen(comm.createdAt)} · Order Status: {comm.order.status}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-bold text-emerald-700">{formatPaise(comm.order.amountMinor)}</p>
                    <p className="text-muted text-[10px]">Net: {formatPaise(comm.order.amountMinor - comm.amountMinor)}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </DashboardShell>
  );
}
