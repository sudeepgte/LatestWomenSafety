import Link from "next/link";
import { formatPaise } from "@/lib/money";
import { formatWhen } from "@/lib/time";
import { requireCompletedLawyerProfile } from "@/server/auth/page-guard";
import { prisma } from "@/server/database/prisma";
import { EmptyState, PageHeader } from "@/components/doctors/ui";
import { LawyerDashboardShell } from "@/components/lawyers/lawyer-dashboard-shell";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Lawyer Transactions | Fight D Fear",
};

export default async function LawyerTransactionsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; from?: string; to?: string }>;
}) {
  const user = await requireCompletedLawyerProfile();
  const params = await searchParams;
  const statusFilter = params.status || "ALL";
  const fromDate = params.from ? new Date(`${params.from}T00:00:00`) : null;
  const toDate = params.to ? new Date(`${params.to}T23:59:59`) : null;

  const orders = await prisma.paymentOrder.findMany({
    where: {
      module: "LAWYERS",
      booking: { providerId: user.id, module: "LAWYERS" },
      ...(statusFilter !== "ALL"
        ? { status: statusFilter as "PAID" | "FAILED" | "REFUNDED" | "PENDING" | "CREATED" }
        : {}),
      ...(fromDate || toDate
        ? {
            createdAt: {
              ...(fromDate && !Number.isNaN(fromDate.getTime()) ? { gte: fromDate } : {}),
              ...(toDate && !Number.isNaN(toDate.getTime()) ? { lte: toDate } : {}),
            },
          }
        : {}),
    },
    include: {
      booking: { include: { member: { select: { name: true } } } },
      commission: true,
    },
    orderBy: { createdAt: "desc" },
    take: 100,
  });

  const paidOrders = orders.filter((o) => o.status === "PAID");
  const totalGross = paidOrders.reduce((sum, o) => sum + o.amountMinor, 0);
  const totalCommission = paidOrders.reduce((sum, o) => sum + (o.commission?.amountMinor || 0), 0);
  const totalNet = totalGross - totalCommission;

  return (
    <LawyerDashboardShell
      user={user}
      headerTitle="Transactions"
      breadcrumbs={[{ label: "Lawyer Portal", href: "/lawyer/dashboard" }, { label: "Transactions" }]}
    >
      <section className="space-y-6">
        <PageHeader
          eyebrow="Finance"
          title="Transactions"
          description="Verified client consultation payments, platform commissions, and net advocate earnings."
        />

        <div className="grid gap-3 sm:grid-cols-3">
          <article className="surface p-4">
            <p className="text-xs text-muted">Total Gross Earnings (Paid)</p>
            <p className="mt-1 text-2xl font-bold text-[var(--navy)]">{formatPaise(totalGross)}</p>
          </article>
          <article className="surface p-4">
            <p className="text-xs text-muted">Platform Commission</p>
            <p className="mt-1 text-2xl font-bold text-rose-700">{formatPaise(totalCommission)}</p>
          </article>
          <article className="surface p-4">
            <p className="text-xs text-muted">Net Advocate Earnings</p>
            <p className="mt-1 text-2xl font-bold text-emerald-700">{formatPaise(totalNet)}</p>
          </article>
        </div>

        <form className="surface flex flex-wrap items-end gap-3 p-4" method="get">
          <div>
            <label className="block text-[11px] font-semibold text-muted" htmlFor="tx-status">
              Payment Status
            </label>
            <select
              id="tx-status"
              name="status"
              defaultValue={statusFilter}
              className="mt-1 rounded-lg border border-line px-3 py-1.5 text-sm"
            >
              <option value="ALL">All</option>
              <option value="PAID">Paid</option>
              <option value="FAILED">Failed</option>
              <option value="REFUNDED">Refunded</option>
              <option value="PENDING">Pending</option>
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-muted" htmlFor="tx-from">
              From Date
            </label>
            <input
              id="tx-from"
              type="date"
              name="from"
              defaultValue={params.from || ""}
              className="mt-1 rounded-lg border border-line px-3 py-1.5 text-sm"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-muted" htmlFor="tx-to">
              To Date
            </label>
            <input
              id="tx-to"
              type="date"
              name="to"
              defaultValue={params.to || ""}
              className="mt-1 rounded-lg border border-line px-3 py-1.5 text-sm"
            />
          </div>
          <button type="submit" className="btn-primary text-xs">
            Apply Filters
          </button>
          <Link href="/lawyer/dashboard/transactions" className="btn-outline text-xs">
            Reset
          </Link>
        </form>

        <div className="surface overflow-x-auto p-5">
          <h2 className="text-base font-bold text-[var(--navy)]">Payment Ledger ({orders.length})</h2>
          {orders.length === 0 ? (
            <div className="mt-4">
              <EmptyState
                title="No transactions match these filters"
                body="Verified client payments and settlement details appear here."
              />
            </div>
          ) : (
            <table className="mt-4 w-full text-left text-xs">
              <thead className="border-b border-line text-muted">
                <tr>
                  <th className="py-2 pr-3 font-semibold">Date</th>
                  <th className="py-2 pr-3 font-semibold">Client</th>
                  <th className="py-2 pr-3 font-semibold">Consultation</th>
                  <th className="py-2 pr-3 font-semibold">Method</th>
                  <th className="py-2 pr-3 font-semibold">Gross</th>
                  <th className="py-2 pr-3 font-semibold">Commission</th>
                  <th className="py-2 pr-3 font-semibold">Net</th>
                  <th className="py-2 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {orders.map((order) => {
                  const comm = order.commission?.amountMinor || 0;
                  const net = order.amountMinor - comm;
                  return (
                    <tr key={order.id}>
                      <td className="py-2.5 pr-3 whitespace-nowrap">{formatWhen(order.createdAt)}</td>
                      <td className="py-2.5 pr-3 font-medium text-[var(--navy)]">
                        {order.booking?.member?.name || "Client"}
                      </td>
                      <td className="py-2.5 pr-3">
                        {order.booking ? `${order.booking.mode} · ${formatWhen(order.booking.startsAt)}` : "—"}
                      </td>
                      <td className="py-2.5 pr-3">{order.provider}</td>
                      <td className="py-2.5 pr-3 font-semibold">{formatPaise(order.amountMinor)}</td>
                      <td className="py-2.5 pr-3 text-rose-700">{formatPaise(comm)}</td>
                      <td className="py-2.5 pr-3 font-bold text-emerald-700">{formatPaise(net)}</td>
                      <td className="py-2.5">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            order.status === "PAID"
                              ? "bg-emerald-50 text-emerald-700"
                              : order.status === "REFUNDED"
                                ? "bg-amber-50 text-amber-800"
                                : order.status === "FAILED"
                                  ? "bg-rose-50 text-rose-700"
                                  : "bg-slate-100 text-slate-700"
                          }`}
                        >
                          {order.status}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </section>
    </LawyerDashboardShell>
  );
}
