import { redirect } from "next/navigation";
import { EntrepreneurShell } from "@/components/entrepreneur/entrepreneur-shell";
import { EntrepreneurInterestActions } from "@/components/entrepreneur/entrepreneur-interest-actions";
import { StatusBadge } from "@/components/common/status-badge";
import { formatPaise } from "@/lib/money";
import { formatWhen } from "@/lib/time";
import { requirePageUser } from "@/server/auth/page-guard";
import { getEntrepreneurWorkspace } from "@/server/services/entrepreneur-service";
import { getEntrepreneurDashboardData } from "@/server/services/funding-service";

export const dynamic = "force-dynamic";

export default async function EntrepreneurInterestsPage() {
  const user = await requirePageUser(["ENTREPRENEUR"]);
  const workspace = await getEntrepreneurWorkspace(user.id);
  if (workspace.verification.status !== "APPROVED") redirect("/entrepreneur/profile-completion");

  const { interests } = await getEntrepreneurDashboardData(user.id);

  return (
    <EntrepreneurShell>
      <div className="space-y-5">
        <div className="rounded-2xl border border-[#E8EAF0] bg-white p-5 shadow-[var(--shadow-card)]">
          <h1 className="text-xl font-bold text-[#172033]">Investor Interests &amp; Introductions</h1>
          <p className="mt-1 text-xs text-[#64748B]">
            All investor introductions and agreements are coordinated by Admin. Investor identity is disclosed only after
            mutual consent and Admin approval.
          </p>
        </div>

        <div className="space-y-4">
          {interests.length === 0 ? (
            <div className="rounded-2xl border border-[#E8EAF0] bg-white p-6 text-sm text-[#64748B]">
              No investor interests received yet.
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
                    <h2 className="mt-2 text-base font-bold text-[#0F172A]">{item.proposal.title}</h2>
                    <p className="text-xs text-[#64748B]">
                      Investor: <strong>Verified Investor (Admin-Mediated)</strong> · Approach:{" "}
                      {item.investmentApproach || "Equity"} · Method:{" "}
                      {item.preferredDiscussionMethod || "Admin Mediated"}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-base font-bold text-[#172033]">
                      {item.proposedAmountMinor ? formatPaise(item.proposedAmountMinor) : "Amount TBD"}
                    </p>
                    <p className="text-[11px] text-[#64748B]">{formatWhen(item.updatedAt)}</p>
                  </div>
                </div>

                <p className="mt-3 rounded-xl bg-[#F8FAFC] p-3 text-xs text-[#172033]">{item.message}</p>

                {item.adminNote && (
                  <p className="mt-2 text-xs text-[#2563EB]">
                    <strong>Admin Coordination Note:</strong> {item.adminNote}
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
                  <EntrepreneurInterestActions
                    interestId={item.id}
                    consentEntrepreneur={item.consentEntrepreneur}
                    agreementId={item.agreement?.id}
                    agreementStatus={item.agreement?.status}
                    entrepreneurSignedAt={item.agreement?.entrepreneurSignedAt}
                  />
                </div>
              </article>
            ))
          )}
        </div>
      </div>
    </EntrepreneurShell>
  );
}
