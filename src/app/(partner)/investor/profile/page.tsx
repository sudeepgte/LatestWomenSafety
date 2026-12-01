import { redirect } from "next/navigation";
import { InvestorShell } from "@/components/investor/investor-shell";
import { InvestorProfileWizard } from "@/components/forms/investor-profile-wizard";
import { requirePageUser } from "@/server/auth/page-guard";
import { getInvestorWorkspace } from "@/server/services/investor-service";

export const dynamic = "force-dynamic";

export default async function InvestorProfilePage() {
  const user = await requirePageUser(["INVESTOR"]);
  const workspace = await getInvestorWorkspace(user.id);
  if (workspace.verification.status !== "APPROVED") {
    redirect("/investor/complete-profile");
  }

  return (
    <InvestorShell>
      <InvestorProfileWizard initial={workspace} />
    </InvestorShell>
  );
}
