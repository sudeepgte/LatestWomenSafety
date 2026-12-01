import { redirect } from "next/navigation";
import { EntrepreneurShell } from "@/components/entrepreneur/entrepreneur-shell";
import { EntrepreneurProfileWizard } from "@/components/forms/entrepreneur-profile-wizard";
import { requirePageUser } from "@/server/auth/page-guard";
import { getEntrepreneurWorkspace } from "@/server/services/entrepreneur-service";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Entrepreneur Profile Completion | Fight D Fear",
};

export default async function EntrepreneurProfileCompletionPage({
  searchParams,
}: {
  searchParams: Promise<{ edit?: string }>;
}) {
  const user = await requirePageUser(["ENTREPRENEUR"]);
  const params = await searchParams;
  const workspace = await getEntrepreneurWorkspace(user.id);
  const isApproved = workspace.verification.status === "APPROVED";
  const isEditApprovedMode = isApproved && params.edit === "1";

  if (isApproved && !isEditApprovedMode) {
    redirect("/entrepreneur/profile");
  }

  return (
    <EntrepreneurShell>
      <EntrepreneurProfileWizard
        initialProfile={workspace.profile}
        initialAssessment={workspace.assessment}
        verification={workspace.verification}
        isEditApprovedMode={isEditApprovedMode}
      />
    </EntrepreneurShell>
  );
}
