import { redirect } from "next/navigation";
import { InvestorShell } from "@/components/investor/investor-shell";
import { StatusBadge } from "@/components/common/status-badge";
import { formatPaise } from "@/lib/money";
import { formatWhen } from "@/lib/time";
import { requirePageUser } from "@/server/auth/page-guard";
import { getInvestorWorkspace } from "@/server/services/investor-service";
import { getInvestorDashboardData } from "@/server/services/funding-service";

export const dynamic = "force-dynamic";

export default async function InvestorTransactionsPage() {
  const user = await requirePageUser(["INVESTOR"]);
  const workspace = await getInvestorWorkspace(user.id);
  if (workspace.verification.status !== "APPROVED") redirect("/investor/complete-profile");

  const { transactions } = await getInvestorDashboardData(user.id);

  return (
    <InvestorShell>
      <div className="space-y-5">
        <div className="rounded-2xl border border-[#E8EAF0] bg-white p-5 shadow-[var(--shadow-card)]">
          <h1 className="text-xl font-bold text-[#172033]">Investment Transactions</h1>
          <p className="mt-1 text-xs text-[#64748B]">Private ledger of your verified investment payments and refunds.</p>
        </div>

        <div className="rounded-2xl border border-[#E8EAF0] bg-white p-5 shadow-[var(--shadow-card)]">
          {transactions.length === 0 ? (
            <p className="text-sm text-[#64748B]">No transactions yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#E8EAF0] text-[#64748B]">
                    <th className="py-2 pr-4">Txn Ref</th>
                    <th className="py-2 pr-4">Proposal</th>
                    <th className="py-2 pr-4">Amount</th>
                    <th className="py-2 pr-4">Provider</th>
                    <th className="py-2 pr-4">Status</th>
                    <th className="py-2 pr-4">Settlement</th>
                    <th className="py-2 pr-4">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E8EAF0]">
                  {transactions.map((t) => (
                    <tr key={t.id}>
                      <td className="py-3 pr-4 font-semibold">{t.transactionRef}</td>
                      <td className="py-3 pr-4">{t.proposal.title}</td>
                      <td className="py-3 pr-4 font-semibold">{formatPaise(t.totalPayableMinor)}</td>
                      <td className="py-3 pr-4">{t.paymentProvider}</td>
                      <td className="py-3 pr-4"><StatusBadge status={t.status} /></td>
                      <td className="py-3 pr-4">{t.settlementRef || "—"}</td>
                      <td className="py-3 pr-4 text-[#64748B]">{formatWhen(t.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </InvestorShell>
  );
}
