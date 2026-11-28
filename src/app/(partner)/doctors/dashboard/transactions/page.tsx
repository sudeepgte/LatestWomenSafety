import Link from "next/link";
import { formatPaise } from "@/lib/money";
import { formatWhen } from "@/lib/time";
import { requireCompletedDoctorProfile } from "@/server/auth/page-guard";
import { prisma } from "@/server/database/prisma";
import { EmptyState, PageHeader } from "@/components/doctors/ui";

export const dynamic = "force-dynamic";

export default async function TransactionsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; from?: string; to?: string }>;
}) {
  const user = await requireCompletedDoctorProfile();
  const params = await searchParams;
  const statusFilter = params.status || "ALL";
  const fromDate = params.from ? new Date(`${params.from}T00:00:00`) : null;
  const toDate = params.to ? new Date(`${params.to}T23:59:59`) : null;

  const orders = await prisma.paymentOrder.findMany({
    where: {
      module: "DOCTORS",
      booking: { providerId: user.id, module: "DOCTORS" },
      ...(statusFilter !== "ALL" ? { status: statusFilter as "PAID" | "FAILED" | "REFUNDED" | "PENDING" | "CREATED" } : {}),
      ...((fromDate || toDate)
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
    <section className="space-y-6">
      <PageHeader
        eyebrow="Finance"
        title="Transactions"
        description="Verified patient consultation payments, platform commissions, and net doctor earnings."
      />

      <div className="grid gap-3 sm:grid-cols-3">
        <article className="surface p-4">
          <p className="text-xs text-muted">Total Gross Earnings (Paid)</p>
          <p className="mt-1 text-2xl font-bold text-[var(--navy)]">{formatPaise(totalGross)}</p>
        </article>
        <article className="surface p-4">
          <p className="text-xs text-muted">Platform Commission</p>
          <p className="mt-1 text-2xl font-bold text-[var(--navy)]">{formatPaise(totalCommission)}</p>
        </article>
        <article className="surface p-4">
          <p className="text-xs text-muted">Pending Payout / Net Earnings</p>
          <p className="mt-1 text-2xl font-bold text-emerald-700">{formatPaise(totalNet)}</p>
        </article>
      </div>

      <form className="surface flex flex-wrap items-end gap-3 p-4 text-xs" method="get">
        <div>
          <label className="block font-semibold text-[var(--navy)]">Payment Status</label>
          <select name="status" defaultValue={statusFilter} className="mt-1 rounded-xl border border-line px-3 py-2">
            <option value="ALL">All</option>
            <option value="PAID">Paid</option>
            <option value="PENDING">Pending</option>
            <option value="FAILED">Failed</option>
            <option value="REFUNDED">Refunded</option>
          </select>
        </div>
        <div>
          <label className="block font-semibold text-[var(--navy)]">From</label>
          <input type="date" name="from" defaultValue={params.from || ""} className="mt-1 rounded-xl border border-line px-3 py-2" />
        </div>
        <div>
          <label className="block font-semibold text-[var(--navy)]">To</label>
          <input type="date" name="to" defaultValue={params.to || ""} className="mt-1 rounded-xl border border-line px-3 py-2" />
        </div>
        <button type="submit" className="bg-brand px-4 py-2 font-bold">Filter</button>
        <Link href="/doctors/dashboard/transactions" className="btn-secondary px-4 py-2 font-semibold">Reset</Link>
      </form>

      {orders.length === 0 ? (
        <EmptyState
          title="No doctor transactions yet"
          body="A transaction is recorded when a patient initiates or completes a consultation payment."
        />
      ) : (
        <div className="surface overflow-x-auto">
          <table className="data-table min-w-[960px]">
            <thead>
              <tr>
                <th>Transaction ID</th>
                <th>Appointment</th>
                <th>Patient</th>
                <th>Mode</th>
                <th>Appt Date</th>
                <th>Gross</th>
                <th>Commission</th>
                <th>Net</th>
                <th>Payment Status</th>
                <th>Payout Status</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((row) => {
                const comm = row.commission?.amountMinor || 0;
                const net = row.status === "PAID" ? row.amountMinor - comm : 0;
                const payoutStatus =
                  row.status === "PAID" ? "In Settlement" : row.status === "REFUNDED" ? "Reversed" : "Not Eligible";
                return (
                  <tr key={row.id}>
                    <td className="font-mono text-xs">{row.id.slice(0, 12)}</td>
                    <td className="font-mono text-xs">{row.bookingId?.slice(0, 10) || "—"}</td>
                    <td>{row.booking?.member.name || "Patient"}</td>
                    <td>{row.booking?.mode || "—"}</td>
                    <td>{row.booking?.startsAt ? formatWhen(row.booking.startsAt) : row.createdAt.toLocaleDateString("en-IN")}</td>
                    <td>{formatPaise(row.amountMinor)}</td>
                    <td>{formatPaise(comm)}</td>
                    <td className="font-semibold text-emerald-700">{formatPaise(net)}</td>
                    <td>{row.status}</td>
                    <td>{payoutStatus}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
