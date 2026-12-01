import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { InvestorShell } from "@/components/investor/investor-shell";
import { InvestorProposalActions } from "@/components/investor/investor-proposal-actions";
import { StatusBadge } from "@/components/common/status-badge";
import { formatPaise } from "@/lib/money";
import { requirePageUser } from "@/server/auth/page-guard";
import { getInvestorWorkspace } from "@/server/services/investor-service";
import { getProposalForInvestor } from "@/server/services/funding-service";

export const dynamic = "force-dynamic";

export default async function InvestorProposalDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requirePageUser(["INVESTOR"]);
  const workspace = await getInvestorWorkspace(user.id);
  if (workspace.verification.status !== "APPROVED") redirect("/investor/complete-profile");

  const { id } = await params;
  const proposal = await getProposalForInvestor(user.id, id);

  const hasActiveInterest = Boolean(
    proposal.myInterest && !["WITHDRAWN", "REJECTED", "CLOSED", "DECLINED"].includes(proposal.myInterest.status),
  );

  return (
    <InvestorShell>
      <div className="space-y-5">
        <Link
          href="/investor/marketplace"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#E91E63] hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Explore Opportunities
        </Link>

        <section className="rounded-2xl border border-[#E8EAF0] bg-white p-6 shadow-[var(--shadow-card)]">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-[#FFF1F5] px-3 py-0.5 text-[11px] font-bold text-[#E91E63]">
                  {proposal.category}
                </span>
                <StatusBadge status={proposal.status} />
                <span className="text-xs text-[#64748B]">{proposal.stage}</span>
              </div>
              <h1 className="mt-2 text-2xl font-bold text-[#172033]">{proposal.title}</h1>
              <p className="mt-1 text-sm text-[#64748B]">
                {proposal.businessName} · {proposal.location} · Approach: {proposal.investmentApproach}
              </p>
            </div>
            <div className="rounded-2xl border border-[#fecdd3] bg-[#FFF1F5] p-4 text-right">
              <p className="text-[11px] font-semibold uppercase text-[#64748B]">Funding Required</p>
              <p className="text-xl font-bold text-[#E91E63]">{formatPaise(proposal.fundingMinor)}</p>
              <p className="text-xs text-[#64748B]">Remaining: {formatPaise(proposal.remainingMinor)}</p>
            </div>
          </div>

          <div className="mt-6 grid gap-5 sm:grid-cols-2">
            <div>
              <h2 className="text-sm font-bold text-[#172033]">Business Description</h2>
              <p className="mt-1 text-xs leading-relaxed text-[#64748B]">{proposal.summary}</p>
            </div>
            {proposal.overview && (
              <div>
                <h2 className="text-sm font-bold text-[#172033]">Business Overview</h2>
                <p className="mt-1 text-xs leading-relaxed text-[#64748B]">{proposal.overview}</p>
              </div>
            )}
            <div>
              <h2 className="text-sm font-bold text-[#172033]">Problem Statement</h2>
              <p className="mt-1 text-xs leading-relaxed text-[#64748B]">{proposal.problem}</p>
            </div>
            <div>
              <h2 className="text-sm font-bold text-[#172033]">Proposed Solution</h2>
              <p className="mt-1 text-xs leading-relaxed text-[#64748B]">{proposal.solution}</p>
            </div>
            {proposal.productService && (
              <div>
                <h2 className="text-sm font-bold text-[#172033]">Product / Service Details</h2>
                <p className="mt-1 text-xs leading-relaxed text-[#64748B]">{proposal.productService}</p>
              </div>
            )}
            <div>
              <h2 className="text-sm font-bold text-[#172033]">Target Market</h2>
              <p className="mt-1 text-xs leading-relaxed text-[#64748B]">{proposal.targetMarket}</p>
            </div>
            <div>
              <h2 className="text-sm font-bold text-[#172033]">Business Model &amp; Investment Terms</h2>
              <p className="mt-1 text-xs leading-relaxed text-[#64748B]">
                {proposal.businessModel} — {proposal.revenueModel}
              </p>
            </div>
            <div>
              <h2 className="text-sm font-bold text-[#172033]">Use of Funds &amp; Growth Projections</h2>
              <p className="mt-1 text-xs leading-relaxed text-[#64748B]">
                {proposal.useOfFunds} · {proposal.projections}
              </p>
            </div>
          </div>

          <div className="mt-4 rounded-xl border border-[#E8EAF0] bg-[#F8FAFC] p-3 text-xs text-[#64748B]">
            <strong>Privacy Notice:</strong> Entrepreneur identity documents, Aadhaar/PAN, bank details, and direct
            contact details are protected and only coordinated through Admin-approved introductions.
          </div>
        </section>

        <InvestorProposalActions
          proposalId={proposal.id}
          initialShortlisted={proposal.isShortlisted}
          defaultApproach={proposal.investmentApproach}
          hasActiveInterest={hasActiveInterest}
        />
      </div>
    </InvestorShell>
  );
}
