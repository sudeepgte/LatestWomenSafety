import { redirect } from "next/navigation";
import { InvestorShell } from "@/components/investor/investor-shell";
import { InvestorFundingPayButton } from "@/components/investor/investor-funding-actions";
import { StatusBadge } from "@/components/common/status-badge";
import { formatPaise } from "@/lib/money";
import { formatWhen } from "@/lib/time";
import { requirePageUser } from "@/server/auth/page-guard";
import { getInvestorWorkspace } from "@/server/services/investor-service";
import { getInvestorDashboardData } from "@/server/services/funding-service";

export const dynamic = "force-dynamic";

export default async function InvestorInvestmentsPage() {
  const user = await requirePageUser(["INVESTOR"]);
  const workspace = await getInvestorWorkspace(user.id);
  if (workspace.verification.status !== "APPROVED") redirect("/investor/complete-profile");

  const { transactions } = await getInvestorDashboardData(user.id);

  return (
    <InvestorShell>
      <div className="space-y-5">
        <div className="rounded-2xl border border-[#E8EAF0] bg-white p-5 shadow-[var(--shadow-card)]">
          <h1 className="text-xl font-bold text-[#172033]">My Investments</h1>
          <p className="mt-1 text-xs text-[#64748B]">
            Complete authorized escrow payments and track settlement milestones.
          </p>
        </div>

        <div className="space-y-4">
          {transactions.length === 0 ? (
            <div className="rounded-2xl border border-[#E8EAF0] bg-white p-6 text-sm text-[#64748B]">
              No authorized funding transactions yet. Once an agreement is signed and Admin authorizes funding, it will
              appear here.
            </div>
          ) : (
            transactions.map((t) => (
              <article key={t.id} className="rounded-2xl border border-[#E8EAF0] bg-white p-5 shadow-[var(--shadow-card)]">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="rounded-full bg-[#FFF1F5] px-2.5 py-0.5 text-[11px] font-bold text-[#E91E63]">
                        {t.transactionRef}
                      </span>
                      <StatusBadge status={t.status} />
                    </div>
                    <h2 className="mt-2 text-base font-bold text-[#172033]">{t.proposal.title}</h2>
                    <p className="text-xs text-[#64748B]">
                      {t.proposal.entrepreneur.businessName} · Agreement {t.agreement.referenceCode} ({t.agreement.investmentType})
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-lg font-bold text-[#172033]">{formatPaise(t.totalPayableMinor)}</p>
                    <p className="text-[11px] text-[#64748B]">{formatWhen(t.createdAt)}</p>
                  </div>
                </div>

                <div className="mt-3 grid gap-2 rounded-xl bg-[#F8FAFC] p-3 text-xs sm:grid-cols-3">
                  <div>
                    <span className="text-[#64748B]">Escrow Status: </span>
                    <strong>{t.escrowStatus || "—"}</strong>
                  </div>
                  <div>
                    <span className="text-[#64748B]">Provider: </span>
                    <strong>{t.paymentProvider}</strong>
                  </div>
                  <div>
                    <span className="text-[#64748B]">Settlement Ref: </span>
                    <strong>{t.settlementRef || "Pending"}</strong>
                  </div>
                </div>

                <div className="mt-4">
                  <InvestorFundingPayButton
                    transactionId={t.id}
                    transactionRef={t.transactionRef}
                    status={t.status}
                    amountFormatted={formatPaise(t.totalPayableMinor)}
                    proposalTitle={t.proposal.title}
                  />
                </div>
              </article>
            ))
          )}
        </div>
      </div>
    </InvestorShell>
  );
}
