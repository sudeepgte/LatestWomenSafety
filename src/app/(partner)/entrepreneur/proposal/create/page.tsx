import { redirect } from "next/navigation";
import { FilePlus2 } from "lucide-react";
import { EntrepreneurShell } from "@/components/entrepreneur/entrepreneur-shell";
import { ProposalForm, type ProposalInitial } from "@/components/forms/proposal-form";
import { requirePageUser } from "@/server/auth/page-guard";
import { prisma } from "@/server/database/prisma";
import { getEntrepreneurWorkspace } from "@/server/services/entrepreneur-service";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Create Proposal",
};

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

  const { profile } = workspace;
  const resolvedCity =
    profile.location.city === "Other" ? profile.location.customCity : profile.location.city;
  const defaultLocation = [resolvedCity, profile.location.state, profile.location.country]
    .filter(Boolean)
    .join(", ");
  const qualification =
    profile.background.highestQualification === "Other"
      ? profile.background.customQualification || "Other"
      : profile.background.highestQualification;
  const expYears = profile.background.experienceYears ?? profile.business.experienceYears;

  return (
    <EntrepreneurShell>
      <div className="space-y-5">
        <div className="flex items-center gap-3.5 rounded-2xl border border-[#E2E8F0] bg-white px-5 py-4 shadow-xs">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FFF1F2] text-[#F43F5E]">
            <FilePlus2 className="h-5 w-5" />
          </span>
          <div>
            <h1 className="text-lg font-bold text-[#0F172A]">
              {initial ? "Edit Business Proposal" : "Create Business Proposal"}
            </h1>
            <p className="text-xs text-[#64748B]">
              Complete the 4-step proposal wizard to submit your venture for administrator review.
            </p>
          </div>
        </div>
        <ProposalForm
          initial={initial}
          entrepreneurSummary={{
            fullName: profile.personal.fullName || user.name,
            email: profile.contact.email || user.email,
            portraitFileId: profile.personal.portraitFileId || null,
            designation: profile.personal.designation || "Verified Entrepreneur",
            qualification: qualification || "Not Provided",
            experienceYears: expYears,
          }}
          defaultBusinessName={profile.business.businessName}
          defaultCategory={profile.business.category}
          defaultDescription={profile.business.description}
          defaultPitchDeckFileId={profile.documents.pitchDeckFileId}
          defaultLocation={defaultLocation}
        />
      </div>
    </EntrepreneurShell>
  );
}
