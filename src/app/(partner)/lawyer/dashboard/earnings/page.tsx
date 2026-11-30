import Link from "next/link";
import { requireCompletedLawyerProfile } from "@/server/auth/page-guard";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { ROLE_LABELS } from "@/config/status";
import { LAWYER_LOCKED_WHEN_NOT_APPROVED, lawyerNav, lawyerNavGroups } from "@/features/lawyers/nav";
import { lawyerPracticeSummary } from "@/server/services/lawyer-service";
import { formatPaise } from "@/lib/money";
import { formatWhen } from "@/lib/time";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Lawyer Earnings & Transactions | Fight D Fear",
};

function derivePayoutLabel(
  orderStatus: string,
  bookingStatus: string | undefined,
  creditedPayoutMinor: number,
) {
  if (orderStatus === "REFUNDED" || bookingStatus === "REFUNDED") return "Reversed / Refunded";
  if (orderStatus === "FAILED") return "Failed";
  if (orderStatus === "PENDING" || orderStatus === "CREATED") return "Awaiting Payment";
  if (orderStatus === "PAID") {
    if (bookingStatus !== "COMPLETED") return "Awaiting Completion";
    return creditedPayoutMinor > 0 ? "Credited" : "Pending Settlement";
  }
  return "Not Eligible";
}

export default async function LawyerEarningsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const user = await requireCompletedLawyerProfile();
  const params = await searchParams;
  const statusFilter = (params.status || "ALL").toUpperCase();
  const summary = await lawyerPracticeSummary(user.id);

  const visibleOrders = summary.orders.filter((o) =>
    statusFilter === "ALL" ? true : o.status === statusFilter,
  );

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
          <p className="text-xs font-bold tracking-[0.16em] text-[var(--primary-button)] uppercase">Financials</p>
          <h1 className="mt-1 text-3xl font-black text-[var(--navy)]">Earnings &amp; Settlement</h1>
          <p className="mt-2 text-sm text-muted">
            Calculated from verified consultation payments, platform commissions, refunds, and settlements.
          </p>
        </div>

        {/* 4 Summary Cards */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="surface rounded-2xl p-5 border border-line">
            <span className="text-xs font-bold uppercase tracking-wider text-muted block">Total Gross Earnings</span>
            <p className="mt-2 text-2xl font-black text-[var(--navy)]">{formatPaise(summary.grossMinor)}</p>
            <p className="mt-1 text-xs text-muted">Lifetime Generated (Verified Paid)</p>
          </div>
          <div className="surface rounded-2xl p-5 border border-line">
            <span className="text-xs font-bold uppercase tracking-wider text-muted block">Completed Revenue</span>
            <p className="mt-2 text-2xl font-black text-emerald-700">{formatPaise(summary.completedRevenueMinor)}</p>
            <p className="mt-1 text-xs text-muted">Fulfilled Consultations</p>
          </div>
          <div className="surface rounded-2xl p-5 border border-line">
            <span className="text-xs font-bold uppercase tracking-wider text-muted block">Withdrawable Balance</span>
            <p className="mt-2 text-2xl font-black text-[var(--primary-button)]">{formatPaise(summary.withdrawableBalanceMinor)}</p>
            <p className="mt-1 text-xs text-muted">Available to Transfer (Net of {formatPaise(summary.commissionMinor)} fee)</p>
          </div>
          <div className="surface rounded-2xl p-5 border border-line">
            <span className="text-xs font-bold uppercase tracking-wider text-muted block">Pending Payouts</span>
            <p className="mt-2 text-2xl font-black text-amber-600">{formatPaise(summary.pendingPayoutMinor)}</p>
            <p className="mt-1 text-xs text-muted">Under Processing</p>
          </div>
        </div>

        {/* Transaction Log & Consultation Revenue */}
        <div className="surface rounded-2xl border border-line overflow-hidden">
          <div className="p-5 border-b border-line bg-slate-50/50 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-[var(--navy)]">Transaction Log &amp; Consultation Revenue</h2>
              <p className="text-xs text-muted mt-0.5">
                Audit trail of all client consultations, earnings breakdown and settlement status.
              </p>
            </div>
            <form method="get" className="flex items-center gap-2 text-xs">
              <select name="status" defaultValue={statusFilter} className="rounded-xl border border-line bg-white px-3 py-1.5 font-semibold">
                <option value="ALL">All Statuses</option>
                <option value="PAID">Paid</option>
                <option value="PENDING">Pending</option>
                <option value="FAILED">Failed</option>
                <option value="REFUNDED">Refunded</option>
              </select>
              <button type="submit" className="bg-brand px-3 py-1.5 text-xs font-bold">Filter</button>
            </form>
          </div>

          {visibleOrders.length === 0 ? (
            <div className="p-12 text-center text-xs text-muted">
              No financial transaction records recorded yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="data-table min-w-[900px]">
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Client</th>
                    <th>Date &amp; Time</th>
                    <th>Consultation Mode</th>
                    <th>Fee</th>
                    <th>Status</th>
                    <th>Payout</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleOrders.map((order) => {
                    const payoutStatus = derivePayoutLabel(
                      order.status,
                      order.booking?.status,
                      summary.creditedPayoutMinor,
                    );
                    const comm = order.commission?.amountMinor || 0;
                    const net = order.status === "PAID" ? order.amountMinor - comm : 0;

                    return (
                      <tr key={order.id}>
                        <td className="font-mono text-xs text-muted">{order.id.slice(0, 10)}</td>
                        <td className="text-xs font-bold text-[var(--navy)]">
                          {order.booking?.member.name || "Client"}
                        </td>
                        <td className="text-xs text-muted whitespace-nowrap">
                          {order.booking ? formatWhen(order.booking.startsAt) : formatWhen(order.createdAt)}
                        </td>
                        <td className="text-xs text-[var(--navy)]">
                          {order.booking?.mode || "ONLINE"}
                        </td>
                        <td className="text-xs">
                          <span className="font-bold text-[var(--navy)]">{formatPaise(order.amountMinor)}</span>
                          {order.status === "PAID" && (
                            <span className="block text-[10px] text-emerald-700">Net: {formatPaise(net)}</span>
                          )}
                        </td>
                        <td className="text-xs">
                          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-bold text-slate-700">
                            {order.status} · {order.booking?.status || "N/A"}
                          </span>
                        </td>
                        <td className="text-xs font-semibold text-[var(--navy)]">{payoutStatus}</td>
                        <td className="text-xs whitespace-nowrap">
                          {order.booking ? (
                            <Link
                              href={`/lawyer/dashboard/appointments?q=${encodeURIComponent(order.booking.id)}`}
                              className="font-bold text-[var(--primary-button)] hover:underline"
                            >
                              View Details
                            </Link>
                          ) : (
                            "—"
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </DashboardShell>
  );
}
