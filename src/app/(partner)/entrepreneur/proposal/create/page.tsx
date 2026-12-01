import { redirect } from "next/navigation";
import { FilePlus2 } from "lucide-react";
import { EntrepreneurShell } from "@/components/entrepreneur/entrepreneur-shell";
import { ProposalForm, type ProposalInitial } from "@/components/forms/proposal-form";
import { requirePageUser } from "@/server/auth/page-guard";
import { prisma } from "@/server/database/prisma";
import { getEntrepreneurWorkspace } from "@/server/services/entrepreneur-service";

export const dynamic = "force-dynamic";

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ edit?: string }>;
}) {
  const user = await requirePageUser(["ENTREPRENEUR"]);
  const workspace = await getEntrepreneurWorkspace(user.id);
  if (workspace.verification.status !== "APPROVED") {
    redirect("/entrepreneur/profile-completion");
  }

  const { edit } = await searchParams;
  let initial: ProposalInitial | undefined;
  if (edit) {
    const ep = await prisma.entrepreneurProfile.findUnique({ where: { userId: user.id } });
    const row = ep
      ? await prisma.proposal.findFirst({ where: { id: edit, entrepreneurId: ep.id } })
      : null;
    if (row && ["DRAFT", "CHANGES_REQUESTED"].includes(row.status)) {
      initial = {
        id: row.id,
        title: row.title,
        businessName: row.businessName || undefined,
        category: row.category || undefined,
        summary: row.summary,
        overview: row.overview || undefined,
        problem: row.problem,
        solution: row.solution,
        productService: row.productService || undefined,
        targetMarket: row.targetMarket,
        businessModel: row.businessModel,
        stage: row.stage,
        fundingMinor: row.fundingMinor,
        currentRevenueMinor: row.currentRevenueMinor,
        expectedMonthlyRevenueMinor: row.expectedMonthlyRevenueMinor,
        useOfFunds: row.useOfFunds,
        projections: row.projections,
        revenueModel: row.revenueModel,
        investmentApproach: row.investmentApproach,
        allowMultipleInvestors: row.allowMultipleInvestors,
        team: row.team,
        pitchDeckFileId: row.pitchDeckFileId || undefined,
        supportingDocIds: Array.isArray(row.supportingDocIds) ? (row.supportingDocIds as string[]) : [],
        imageFileIds: Array.isArray(row.imageFileIds) ? (row.imageFileIds as string[]) : [],
        videoUrl: row.videoUrl || undefined,
        visibility: row.visibility === "RESTRICTED" ? "RESTRICTED" : "PUBLIC",
      };
    }
  }

  return (
    <EntrepreneurShell>
      <div className="space-y-4">
        <div className="flex items-center gap-3.5 rounded-2xl border border-[#EAEAEA] bg-white px-5 py-4 shadow-[0_2px_10px_rgba(15,23,42,0.03)]">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FFF1F5] text-[#E91E63]">
            <FilePlus2 className="h-5 w-5" />
          </span>
          <div>
            <h2 className="text-lg font-bold text-[#1F2937]">{initial ? "Edit Proposal" : "Create Proposal"}</h2>
            <p className="text-xs text-[#6B7280]">
              Share your business idea and get funding support from verified investors.
            </p>
          </div>
        </div>
        <ProposalForm
          initial={initial}
          defaultBusinessName={workspace.profile.business.businessName}
          defaultCategory={workspace.profile.business.category}
        />
      </div>
    </EntrepreneurShell>
  );
}
