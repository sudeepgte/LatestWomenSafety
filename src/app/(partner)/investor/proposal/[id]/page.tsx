import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, BriefcaseBusiness, GraduationCap, MapPin, ShieldCheck } from "lucide-react";
import { InvestorShell } from "@/components/investor/investor-shell";
import { InvestorProposalActions } from "@/components/investor/investor-proposal-actions";
import { StatusBadge } from "@/components/common/status-badge";
import { formatPaise } from "@/lib/money";
import { requirePageUser } from "@/server/auth/page-guard";
import { getInvestorWorkspace } from "@/server/services/investor-service";
import { getProposalForInvestor } from "@/server/services/funding-service";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Business Proposal Details",
};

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
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#F43F5E] hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Explore Opportunities
        </Link>

        {/* Entrepreneur Professional Summary */}
        <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              {proposal.entrepreneurSummary.portraitFileId ? (
                <img
                  src={`/api/files/${proposal.entrepreneurSummary.portraitFileId}`}
                  alt={proposal.entrepreneurSummary.fullName}
                  className="h-14 w-14 rounded-2xl border border-[#E2E8F0] object-cover"
                />
              ) : (
                <div className="grid h-14 w-14 place-items-center rounded-2xl bg-[#FFF1F2] text-base font-bold text-[#F43F5E]">
                  {proposal.entrepreneurSummary.fullName.slice(0, 2).toUpperCase()}
                </div>
              )}
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-sm font-bold text-[#0F172A]">{proposal.entrepreneurSummary.fullName}</p>
                  <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700">
                    <ShieldCheck className="h-3 w-3" /> Verified Entrepreneur
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-[#64748B]">
                  {proposal.entrepreneurSummary.designation}
                  {proposal.entrepreneurSummary.qualification ? (
                    <span className="inline-flex items-center gap-1 ml-2">
                      <GraduationCap className="h-3 w-3" /> {proposal.entrepreneurSummary.qualification}
                    </span>
                  ) : null}
                  {proposal.entrepreneurSummary.experienceYears !== null
                    ? ` · ${proposal.entrepreneurSummary.experienceYears} yrs experience`
                    : ""}
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Proposal Details */}
        <section className="rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-xs space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-5">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full border border-[#FECDD3] bg-[#FFF1F2] px-3 py-0.5 text-[11px] font-bold text-[#E11D48]">
                  {proposal.category}
                </span>
                <StatusBadge status={proposal.status} />
                <span className="text-xs font-medium text-[#64748B]">{proposal.stage}</span>
              </div>
              <h1 className="mt-2.5 text-2xl font-bold text-[#0F172A]">{proposal.title}</h1>
              <p className="mt-1 flex flex-wrap items-center gap-3 text-xs text-[#64748B]">
                <span className="inline-flex items-center gap-1">
                  <BriefcaseBusiness className="h-3.5 w-3.5" /> {proposal.businessName}
                </span>
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5" /> {proposal.location}
                </span>
                <span>Approach: {proposal.investmentApproach}</span>
              </p>
            </div>
            <div className="rounded-2xl border border-[#FECDD3] bg-[#FFF1F2] p-4 text-right">
              <p className="text-[11px] font-semibold uppercase text-[#64748B]">Funding Required</p>
              <p className="text-xl font-bold text-[#F43F5E]">{formatPaise(proposal.fundingMinor)}</p>
              <p className="text-xs text-[#64748B]">Remaining: {formatPaise(proposal.remainingMinor)}</p>
            </div>
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <h2 className="text-sm font-bold text-[#0F172A]">Business Overview</h2>
              <p className="mt-1 text-xs leading-relaxed text-[#334155] whitespace-pre-line">{proposal.summary}</p>
            </div>
            <div>
              <h2 className="text-sm font-bold text-[#0F172A]">Problem Statement</h2>
              <p className="mt-1 text-xs leading-relaxed text-[#334155] whitespace-pre-line">{proposal.problem}</p>
            </div>
            <div>
              <h2 className="text-sm font-bold text-[#0F172A]">Proposed Solution</h2>
              <p className="mt-1 text-xs leading-relaxed text-[#334155] whitespace-pre-line">{proposal.solution}</p>
            </div>
            <div>
              <h2 className="text-sm font-bold text-[#0F172A]">Target Customers</h2>
              <p className="mt-1 text-xs leading-relaxed text-[#334155] whitespace-pre-line">{proposal.targetMarket}</p>
            </div>
            <div>
              <h2 className="text-sm font-bold text-[#0F172A]">Business Model &amp; Growth Plans</h2>
              <p className="mt-1 text-xs leading-relaxed text-[#334155] whitespace-pre-line">
                {proposal.businessModel}
                {proposal.projections ? `\n\nGrowth Plans: ${proposal.projections}` : ""}
              </p>
            </div>
            <div className="sm:col-span-2">
              <h2 className="text-sm font-bold text-[#0F172A]">Proposed Fund Utilization</h2>
              <p className="mt-1 text-xs leading-relaxed text-[#334155] whitespace-pre-line">{proposal.useOfFunds}</p>
            </div>
          </div>

          {/* Showcase Photos */}
          {Array.isArray(proposal.imageFileIds) && proposal.imageFileIds.length > 0 ? (
            <div>
              <h2 className="text-sm font-bold text-[#0F172A] mb-3">Business Showcase</h2>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {proposal.imageFileIds.map((fid, idx) => (
                  <a
                    key={String(fid)}
                    href={`/api/files/${fid}`}
                    target="_blank"
                    rel="noreferrer"
                    className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-[#F8FAFC]"
                  >
                    <img
                      src={`/api/files/${fid}`}
                      alt={`Business showcase ${idx + 1}`}
                      className="h-28 w-full object-cover"
                    />
                  </a>
                ))}
              </div>
            </div>
          ) : null}

          <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 text-xs text-[#64748B]">
            <strong>Privacy &amp; Mediation Notice:</strong> Expressing interest is non-binding. Personal identity documents and direct contact details are protected and coordinated through the Fight D Fear administration team.
          </div>

          <InvestorProposalActions
            proposalId={proposal.id}
            businessName={proposal.businessName}
            proposalTitle={proposal.title}
            fundingMinor={proposal.fundingMinor}
            pitchDeckFileId={proposal.pitchDeckFileId}
            initialShortlisted={proposal.isShortlisted}
            defaultApproach={proposal.investmentApproach}
            hasActiveInterest={hasActiveInterest}
          />
        </section>
      </div>
    </InvestorShell>
  );
}
