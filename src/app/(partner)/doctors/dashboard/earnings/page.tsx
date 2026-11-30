import Link from "next/link";
import { formatPaise } from "@/lib/money";
import { formatWhen } from "@/lib/time";
import { requireCompletedDoctorProfile } from "@/server/auth/page-guard";
import { doctorPracticeSummary } from "@/server/services/doctor-service";
import { prisma } from "@/server/database/prisma";
import { EmptyState, MetricCard, PageHeader, modeLabel } from "@/components/doctors/ui";
import type { DoctorProfessionalData } from "@/lib/doctor-profile";

export const dynamic = "force-dynamic";

function payoutLabel(orderStatus: string, bookingStatus?: string | null) {
  if (orderStatus === "REFUNDED" || bookingStatus === "REFUNDED") return "Reversed";
  if (orderStatus === "PAID") return "Pending Settlement";
  if (orderStatus === "PENDING" || orderStatus === "CREATED") return "Awaiting Payment";
  return "Not Eligible";
}

export default async function EarningsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; from?: string; to?: string }>;
}) {
  const user = await requireCompletedDoctorProfile();
  const params = await searchParams;
  const statusFilter = params.status || "ALL";
  const fromDate = params.from ? new Date(`${params.from}T00:00:00`) : null;
  const toDate = params.to ? new Date(`${params.to}T23:59:59`) : null;

  const [summary, filteredOrders, payouts] = await Promise.all([
    doctorPracticeSummary(user.id),
    prisma.paymentOrder.findMany({
      where: {
        module: "DOCTORS",
        booking: { providerId: user.id, module: "DOCTORS" },
        ...(statusFilter !== "ALL"
          ? { status: statusFilter as "PAID" | "PENDING" | "FAILED" | "REFUNDED" | "CREATED" }
          : {}),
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
        booking: {
          include: {
            member: { select: { name: true } },
          },
        },
        commission: true,
        refunds: true,
      },
      orderBy: { createdAt: "desc" },
      take: 100,
    }),
    prisma.payout.findMany({
      where: { providerId: user.id },
      orderBy: { createdAt: "desc" },
      take: 50,
    }),
  ]);

  const pData = summary.profile?.professionalData as DoctorProfessionalData | null;
  const feeInPerson = summary.profile?.feeInPersonMinor ?? 0;
  const feeOnline = summary.profile?.feeOnlineMinor ?? 0;
  const feeLabel =
    feeInPerson > 0 || feeOnline > 0
      ? `${formatPaise(feeInPerson)} Clinic · ${formatPaise(feeOnline)} Online`
      : "Not configured";

  const paidOutMinor = payouts
    .filter((p) => p.status === "PAID")
    .reduce((sum, p) => sum + p.amountMinor, 0);
  const pendingPayoutMinor = Math.max(0, summary.netMinor - paidOutMinor);

  const pendingPaymentCount = summary.pendingOrders.length;
  const pendingValue = formatPaise(summary.pendingAmountMinor);
  const pendingHint =
    pendingPaymentCount > 0
      ? `${pendingPaymentCount} payment(s) awaiting completion`
      : `Pending payout: ${formatPaise(pendingPayoutMinor)}`;

  const freeRemaining =
    summary.freeConsultationsLimit !== null
      ? Math.max(0, summary.freeConsultationsLimit - summary.freeConsultationsUsed)
      : "No cap";

  const consultationFeeExtra = pData?.consultation?.feeChat
    ? `Chat fee: ₹${pData.consultation.feeChat}`
    : "From saved doctor profile fees";

  return (
    <section className="space-y-6">
      <PageHeader
        eyebrow="Finance"
        title="Earnings"
        description="Calculated from verified consultation payments, platform commission rules, refunds, and payouts."
      />

      {/* 6 Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <MetricCard
          label="Total Earnings"
          value={formatPaise(summary.netMinor)}
          hint={`Gross ${formatPaise(summary.grossMinor)} minus ${formatPaise(summary.commissionMinor)} platform fee`}
        />
        <MetricCard
          label="Paid Bookings"
          value={summary.paidBookingsCount}
          hint="Successfully paid consultations"
        />
        <MetricCard
          label="Consultation Fee"
          value={<span className="text-lg sm:text-xl">{feeLabel}</span>}
          hint={consultationFeeExtra}
        />
        <MetricCard label="Pending" value={pendingValue} hint={pendingHint} />
        <MetricCard
          label="Free Consultations Used"
          value={summary.freeConsultationsUsed}
          hint="Confirmed or completed zero-fee visits"
        />
        <MetricCard
          label="Free Consultations Remaining"
          value={freeRemaining}
          hint={
            summary.freeConsultationsLimit !== null
              ? `Allowance limit: ${summary.freeConsultationsLimit}`
              : "No free consultation allowance limit configured"
          }
        />
      </div>

      {/* Payout Summary */}
      <div className="surface p-5 space-y-4">
        <h2 className="text-base font-bold text-[var(--navy)]">Payout Information</h2>
        <div className="grid gap-4 sm:grid-cols-3 text-sm">
          <div className="rounded-xl border border-line bg-[#f8fafc] p-3.5">
            <p className="text-xs text-muted">Eligible Net Earnings</p>
            <p className="mt-1 text-lg font-bold text-[var(--navy)]">{formatPaise(summary.netMinor)}</p>
          </div>
          <div className="rounded-xl border border-line bg-[#f8fafc] p-3.5">
            <p className="text-xs text-muted">Pending Payout</p>
            <p className="mt-1 text-lg font-bold text-amber-700">{formatPaise(pendingPayoutMinor)}</p>
          </div>
          <div className="rounded-xl border border-line bg-[#f8fafc] p-3.5">
            <p className="text-xs text-muted">Paid Out Amount</p>
            <p className="mt-1 text-lg font-bold text-emerald-700">{formatPaise(paidOutMinor)}</p>
          </div>
        </div>
        {payouts.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="data-table min-w-[600px]">
              <thead>
                <tr>
                  <th>Transaction Reference</th>
                  <th>Amount</th>
                  <th>Payout Status</th>
                  <th>Payout Date</th>
                </tr>
              </thead>
              <tbody>
                {payouts.map((p) => (
                  <tr key={p.id}>
                    <td className="font-mono text-xs">{p.id.slice(0, 14)}</td>
                    <td className="font-semibold">{formatPaise(p.amountMinor)}</td>
                    <td>{p.status}</td>
                    <td>{p.createdAt.toLocaleDateString("en-IN")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-xs text-muted">No completed bank/UPI payouts recorded yet.</p>
        )}
      </div>

      {/* Filters */}
      <form className="surface flex flex-wrap items-end gap-3 p-4 text-xs" method="get">
        <div>
          <label htmlFor="earnings-status" className="block font-semibold text-[var(--navy)]">
            Payment Status
          </label>
          <select
            id="earnings-status"
            name="status"
            defaultValue={statusFilter}
            className="mt-1 rounded-xl border border-line px-3 py-2"
          >
            <option value="ALL">All</option>
            <option value="PAID">Paid</option>
            <option value="PENDING">Pending</option>
            <option value="FAILED">Failed</option>
            <option value="REFUNDED">Refunded</option>
          </select>
        </div>
        <div>
          <label htmlFor="earnings-from" className="block font-semibold text-[var(--navy)]">
            From
          </label>
          <input
            id="earnings-from"
            type="date"
            name="from"
            defaultValue={params.from || ""}
            className="mt-1 rounded-xl border border-line px-3 py-2"
          />
        </div>
        <div>
          <label htmlFor="earnings-to" className="block font-semibold text-[var(--navy)]">
            To
          </label>
          <input
            id="earnings-to"
            type="date"
            name="to"
            defaultValue={params.to || ""}
            className="mt-1 rounded-xl border border-line px-3 py-2"
          />
        </div>
        <button type="submit" className="bg-brand px-4 py-2 font-bold">
          Apply Filters
        </button>
        <Link href="/doctors/dashboard/earnings" className="btn-secondary px-4 py-2 font-semibold">
          Reset
        </Link>
      </form>

      {/* Paid Consultations Table */}
      <div className="space-y-3">
        <h2 className="text-lg font-bold text-[var(--navy)]">Paid Consultations</h2>
        {filteredOrders.length === 0 ? (
          <EmptyState
            title="No consultation payment records found"
            body="Paid consultations appear here once a patient completes payment. Failed or cancelled payments are excluded from earnings."
          />
        ) : (
          <div className="surface overflow-x-auto">
            <table className="data-table min-w-[1040px]">
              <thead>
                <tr>
                  <th>Appointment ID</th>
                  <th>Patient</th>
                  <th>Mode</th>
                  <th>Appt Date &amp; Time</th>
                  <th>Consultation Fee</th>
                  <th>Payment Status</th>
                  <th>Transaction ID</th>
                  <th>Platform Charge</th>
                  <th>Net Earnings</th>
                  <th>Payout Status</th>
                </tr>
              </thead>
              <tbody>
                {filteredOrders.map((row) => {
                  const comm = row.commission?.amountMinor || 0;
                  const refundedMinor = row.refunds
                    .filter((r) => r.status === "PAID" || r.status === "REFUNDED")
                    .reduce((s, r) => s + r.amountMinor, 0);
                  const net =
                    row.status === "PAID" ? Math.max(0, row.amountMinor - comm - refundedMinor) : 0;
                  const txnId = row.providerPaymentId || row.id;

                  return (
                    <tr key={row.id}>
                      <td className="font-mono text-xs">{row.bookingId?.slice(0, 10) || "—"}</td>
                      <td className="font-medium">{row.booking?.member.name || "Patient"}</td>
                      <td>{modeLabel(row.booking?.mode)}</td>
                      <td>
                        {row.booking?.startsAt
                          ? formatWhen(row.booking.startsAt)
                          : formatWhen(row.createdAt)}
                      </td>
                      <td>{formatPaise(row.amountMinor)}</td>
                      <td>
                        <span className="font-semibold">{row.status}</span>
                      </td>
                      <td className="font-mono text-xs">{txnId.slice(0, 14)}</td>
                      <td>{formatPaise(comm)}</td>
                      <td className="font-semibold text-emerald-700">{formatPaise(net)}</td>
                      <td>{payoutLabel(row.status, row.booking?.status)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
