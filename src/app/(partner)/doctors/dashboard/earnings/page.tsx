import { formatPaise } from "@/lib/money";
import { requireCompletedDoctorProfile } from "@/server/auth/page-guard";
import { doctorPracticeSummary } from "@/server/services/doctor-service";
import { EmptyState, MetricCard, PageHeader } from "@/components/doctors/ui";

export const dynamic = "force-dynamic";

export default async function EarningsPage() {
  const user = await requireCompletedDoctorProfile();
  const summary = await doctorPracticeSummary(user.id);
  const months = new Map<string, { gross: number; commission: number }>();
  for (const row of summary.commissions) {
    const key = row.createdAt.toLocaleDateString("en-IN", { month: "short", year: "numeric" });
    const current = months.get(key) || { gross: 0, commission: 0 };
    current.gross += row.order.amountMinor;
    current.commission += row.amountMinor;
    months.set(key, current);
  }
  const max = Math.max(1, ...[...months.values()].map((value) => value.gross));
  return (
    <section>
      <PageHeader eyebrow="Finance" title="Earnings" description="These figures are calculated from recorded consultation payments and the commission rate captured at payment time. They are not completed bank payouts." />
      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        <MetricCard label="Gross revenue" value={formatPaise(summary.grossMinor)} hint="Paid consultation orders" />
        <MetricCard label="Platform commission" value={formatPaise(summary.commissionMinor)} hint="Snapshotted when payment succeeded" />
        <MetricCard label="Net recorded" value={formatPaise(summary.netMinor)} hint="Gross minus commission" />
      </div>
      {months.size === 0 ? <EmptyState title="No settled consultation payments" body="Earnings appear after a member payment is confirmed. An estimated balance is not a payout." /> : (
        <div className="mt-4 grid gap-3">
          {[...months.entries()].map(([month, value]) => (
            <article key={month} className="surface p-4">
              <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                <p className="font-semibold">{month}</p>
                <p>Gross {formatPaise(value.gross)} · Commission {formatPaise(value.commission)} · Net {formatPaise(value.gross - value.commission)}</p>
              </div>
              <div className="mt-3 h-2 overflow-hidden rounded-full bg-[var(--bg-page)]"><div className="h-full bg-[var(--primary-button)]" style={{ width: `${(value.gross / max) * 100}%` }} /></div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
