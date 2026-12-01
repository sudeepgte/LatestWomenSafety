import { redirect } from "next/navigation";
import { InvestorShell } from "@/components/investor/investor-shell";
import { InvestorInterestRowActions } from "@/components/investor/investor-funding-actions";
import { StatusBadge } from "@/components/common/status-badge";
import { formatPaise } from "@/lib/money";
import { formatWhen } from "@/lib/time";
import { requirePageUser } from "@/server/auth/page-guard";
import { getInvestorWorkspace } from "@/server/services/investor-service";
import { getInvestorDashboardData } from "@/server/services/funding-service";

export const dynamic = "force-dynamic";

export default async function InvestorInterestsPage() {
  const user = await requirePageUser(["INVESTOR"]);
  const workspace = await getInvestorWorkspace(user.id);
  if (workspace.verification.status !== "APPROVED") redirect("/investor/complete-profile");

  const { interests } = await getInvestorDashboardData(user.id);

  return (
    <InvestorShell>
      <div className="space-y-5">
        <div className="rounded-2xl border border-[#E8EAF0] bg-white p-5 shadow-[var(--shadow-card)]">
          <h1 className="text-xl font-bold text-[#172033]">My Interests &amp; Agreements</h1>
          <p className="mt-1 text-xs text-[#64748B]">
            Track Admin review, introductions, due diligence, and investment agreement signatures.
          </p>
        </div>

        <div className="space-y-4">
          {interests.length === 0 ? (
            <div className="rounded-2xl border border-[#E8EAF0] bg-white p-6 text-sm text-[#64748B]">
              You have not expressed interest in any proposals yet.
            </div>
          ) : (
            interests.map((item) => (
              <article key={item.id} className="rounded-2xl border border-[#E8EAF0] bg-white p-5 shadow-[var(--shadow-card)]">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="rounded-full bg-[#FFF1F5] px-2.5 py-0.5 text-[11px] font-bold text-[#E91E63]">
                        {item.referenceCode || "INT"}
                      </span>
                      <StatusBadge status={item.status} />
                    </div>
                    <h2 className="mt-2 text-base font-bold text-[#172033]">{item.proposal.title}</h2>
                    <p className="text-xs text-[#64748B]">
                      {item.proposal.entrepreneur.businessName} · Approach: {item.investmentApproach || "Equity"}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-base font-bold text-[#172033]">
                      {item.proposedAmountMinor ? formatPaise(item.proposedAmountMinor) : "—"}
                    </p>
                    <p className="text-[11px] text-[#64748B]">{formatWhen(item.updatedAt)}</p>
                  </div>
                </div>

                {item.adminNote && (
                  <p className="mt-3 rounded-xl bg-[#eff6ff] p-3 text-xs text-[#1e40af]">
                    <strong>Admin Note:</strong> {item.adminNote}
                  </p>
                )}

                {item.agreement && (
                  <div className="mt-3 rounded-xl border border-[#E8EAF0] bg-[#FFF1F5]/40 p-3 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span>
                        Agreement <strong>{item.agreement.referenceCode}</strong> · Agreed:{" "}
                        <strong>{formatPaise(item.agreement.agreedAmountMinor)}</strong>
                      </span>
                      <StatusBadge status={item.agreement.status} />
                    </div>
                    <p className="mt-1 text-[#64748B]">{item.agreement.termsSummary}</p>
                  </div>
                )}

                <div className="mt-4">
                  <InvestorInterestRowActions
                    interestId={item.id}
                    consentInvestor={item.consentInvestor}
                    agreementId={item.agreement?.id}
                    agreementStatus={item.agreement?.status}
                    investorSignedAt={item.agreement?.investorSignedAt}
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
