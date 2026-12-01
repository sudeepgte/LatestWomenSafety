import { InvestorShell } from "@/components/investor/investor-shell";
import { InvestorProfileWizard } from "@/components/forms/investor-profile-wizard";
import { requirePageUser } from "@/server/auth/page-guard";
import { getInvestorWorkspace } from "@/server/services/investor-service";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Investor Profile Completion | Fight D Fear",
};

export default async function InvestorCompleteProfilePage() {
  const user = await requirePageUser(["INVESTOR"]);
  const workspace = await getInvestorWorkspace(user.id);

  return (
    <InvestorShell>
      <InvestorProfileWizard initial={workspace} />
    </InvestorShell>
  );
}
