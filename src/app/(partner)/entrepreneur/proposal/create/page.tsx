import { ProposalForm } from "@/components/forms/proposal-form";
import { PartnerFrame } from "@/components/layout/partner-frame";
import { requirePageUser } from "@/server/auth/page-guard";

export default async function Page() {
  await requirePageUser(["ENTREPRENEUR"]);
  return (
    <PartnerFrame title="Create proposal" links={[["/entrepreneur/dashboard", "Dashboard"]]}>
      <p className="text-sm text-muted">Your founder profile must be approved before a proposal can be saved. Submitting a proposal does not publish it.</p>
      <ProposalForm />
    </PartnerFrame>
  );
}
