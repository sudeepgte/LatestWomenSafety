import Link from "next/link";
import { redirect } from "next/navigation";
import { Plus } from "lucide-react";
import { EntrepreneurShell } from "@/components/entrepreneur/entrepreneur-shell";
import { StatusBadge } from "@/components/common/status-badge";
import { formatPaise } from "@/lib/money";
import { formatWhen } from "@/lib/time";
import { requirePageUser } from "@/server/auth/page-guard";
import { getEntrepreneurWorkspace } from "@/server/services/entrepreneur-service";
import { getEntrepreneurDashboardData } from "@/server/services/funding-service";

export const dynamic = "force-dynamic";

export default async function EntrepreneurProposalsPage() {
  const user = await requirePageUser(["ENTREPRENEUR"]);
  const workspace = await getEntrepreneurWorkspace(user.id);
  if (workspace.verification.status !== "APPROVED") redirect("/entrepreneur/profile-completion");

  const { proposals } = await getEntrepreneurDashboardData(user.id);

  return (
    <EntrepreneurShell>
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E8EAF0] bg-white p-5 shadow-[var(--shadow-card)]">
          <div>
            <h1 className="text-xl font-bold text-[#172033]">My Proposals</h1>
            <p className="text-xs text-[#64748B]">Manage drafts, admin review feedback, and published funding pitches.</p>
          </div>
          <Link
            href="/entrepreneur/proposal/create"
            className="inline-flex items-center gap-1.5 rounded-full bg-[#E91E63] px-4 py-2 text-xs font-semibold text-white hover:bg-[#d81b60]"
          >
            <Plus className="h-3.5 w-3.5" />
            New Proposal
          </Link>
        </div>

        <div className="space-y-4">
          {proposals.length === 0 ? (
            <div className="rounded-2xl border border-[#E8EAF0] bg-white p-6 text-sm text-[#64748B]">
              You have not created any proposals yet.
            </div>
          ) : (
            proposals.map((p) => {
              const canEdit = p.status === "DRAFT" || p.status === "CHANGES_REQUESTED";
              const pct = p.fundingMinor > 0 ? Math.min(100, Math.round((p.fundedMinor / p.fundingMinor) * 100)) : 0;
              return (
                <article key={p.id} className="rounded-2xl border border-[#E8EAF0] bg-white p-5 shadow-[var(--shadow-card)]">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <h2 className="text-base font-bold text-[#172033]">{p.title}</h2>
                        <StatusBadge status={p.status} />
                      </div>
                      <p className="mt-1 text-xs text-[#64748B]">
                        {p.businessName || workspace.profile.business.businessName} · {p.category || workspace.profile.business.category} · {p.stage} · {p.investmentApproach}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-bold text-[#172033]">{formatPaise(p.fundingMinor)}</p>
                      <p className="text-[11px] text-[#64748B]">Updated {formatWhen(p.updatedAt)}</p>
                    </div>
                  </div>

                  {p.reviewNote && (
                    <div className="mt-3 rounded-xl border border-[#fde68a] bg-[#fffbeb] p-3 text-xs text-[#92400e]">
                      <strong>Admin Note:</strong> {p.reviewNote}
                    </div>
                  )}

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#E8EAF0] pt-3 text-xs">
                    <div className="flex items-center gap-4 text-[#64748B]">
                      <span>Interests: <strong className="text-[#172033]">{p._count.interests}</strong></span>
                      <span>Verified Funded: <strong className="text-[#16A36A]">{formatPaise(p.fundedMinor)} ({pct}%)</strong></span>
                    </div>
                    {canEdit && (
                      <Link
                        href={`/entrepreneur/proposal/create?edit=${p.id}`}
                        className="rounded-full border border-[#fecdd3] bg-[#FFF1F5] px-4 py-1.5 font-semibold text-[#E91E63] hover:bg-[#ffe4e6]"
                      >
                        Edit &amp; Resubmit
                      </Link>
                    )}
                  </div>
                </article>
              );
            })
          )}
        </div>
      </div>
    </EntrepreneurShell>
  );
}
