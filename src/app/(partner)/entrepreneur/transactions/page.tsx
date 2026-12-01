import { redirect } from "next/navigation";
import { EntrepreneurShell } from "@/components/entrepreneur/entrepreneur-shell";
import { StatusBadge } from "@/components/common/status-badge";
import { formatPaise } from "@/lib/money";
import { formatWhen } from "@/lib/time";
import { requirePageUser } from "@/server/auth/page-guard";
import { getEntrepreneurWorkspace } from "@/server/services/entrepreneur-service";
import { getEntrepreneurDashboardData } from "@/server/services/funding-service";

export const dynamic = "force-dynamic";

export default async function EntrepreneurTransactionsPage() {
  const user = await requirePageUser(["ENTREPRENEUR"]);
  const workspace = await getEntrepreneurWorkspace(user.id);
  if (workspace.verification.status !== "APPROVED") redirect("/entrepreneur/profile-completion");

  const { transactions } = await getEntrepreneurDashboardData(user.id);

  return (
    <EntrepreneurShell>
      <div className="space-y-5">
        <div className="rounded-2xl border border-[#E8EAF0] bg-white p-5 shadow-[var(--shadow-card)]">
          <h1 className="text-xl font-bold text-[#172033]">Funding Transactions</h1>
          <p className="mt-1 text-xs text-[#64748B]">
            Audit-ready history of authorized funding, escrow status, and bank settlements.
          </p>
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
                    <th className="py-2 pr-4">Agreement</th>
                    <th className="py-2 pr-4">Amount</th>
                    <th className="py-2 pr-4">Escrow</th>
                    <th className="py-2 pr-4">Status</th>
                    <th className="py-2 pr-4">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E8EAF0]">
                  {transactions.map((t) => (
                    <tr key={t.id}>
                      <td className="py-3 pr-4 font-semibold text-[#172033]">{t.transactionRef}</td>
                      <td className="py-3 pr-4">{t.proposal.title}</td>
                      <td className="py-3 pr-4">{t.agreement.referenceCode}</td>
                      <td className="py-3 pr-4 font-semibold">{formatPaise(t.amountMinor)}</td>
                      <td className="py-3 pr-4">{t.escrowStatus || "—"}</td>
                      <td className="py-3 pr-4"><StatusBadge status={t.status} /></td>
                      <td className="py-3 pr-4 text-[#64748B]">{formatWhen(t.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </EntrepreneurShell>
  );
}
