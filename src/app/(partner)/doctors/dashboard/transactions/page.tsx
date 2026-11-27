import { formatPaise } from "@/lib/money";
import { requirePageUser } from "@/server/auth/page-guard";
import { doctorPracticeSummary } from "@/server/services/doctor-service";
import { EmptyState, PageHeader } from "@/components/doctors/ui";

export const dynamic = "force-dynamic";

export default async function TransactionsPage() {
  const user = await requirePageUser(["DOCTOR"]);
  const summary = await doctorPracticeSummary(user.id);
  return (
    <section>
      <PageHeader eyebrow="Finance" title="Transactions" description="Each row is one recorded commission. Duplicate payment confirmation does not create a second row." />
      {summary.commissions.length === 0 ? <EmptyState title="No doctor transactions yet" body="A transaction is written when a consultation payment succeeds." /> : (
        <div className="surface mt-4 overflow-x-auto">
          <table className="data-table min-w-[720px]">
            <thead><tr><th>Date</th><th>Order</th><th>Gross</th><th>Commission</th><th>Net</th><th>Rate</th></tr></thead>
            <tbody>
              {summary.commissions.map((row) => (
                <tr key={row.id}>
                  <td>{row.createdAt.toLocaleDateString("en-IN")}</td>
                  <td>{row.orderId.slice(0, 10)}</td>
                  <td>{formatPaise(row.order.amountMinor)}</td>
                  <td>{formatPaise(row.amountMinor)}</td>
                  <td>{formatPaise(row.order.amountMinor - row.amountMinor)}</td>
                  <td>{(row.rateBps / 100).toFixed(2)}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
