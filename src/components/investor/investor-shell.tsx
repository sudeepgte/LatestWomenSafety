import { InvestorPortalShell } from "@/components/investor/investor-portal-shell";
import {
  INVESTOR_LOCKED_WHEN_NOT_APPROVED,
  investorApprovedNavGroups,
  investorOnboardingNavGroups,
} from "@/features/investor/nav";
import { assessInvestorProfile, mergeInvestorProfile } from "@/lib/investor-profile";
import { requirePageUser } from "@/server/auth/page-guard";
import { prisma } from "@/server/database/prisma";

export async function InvestorShell({ children }: { children: React.ReactNode }) {
  const user = await requirePageUser(["INVESTOR"]);

  const [profile, verification] = await Promise.all([
    prisma.investorProfile.findUnique({ where: { userId: user.id } }),
    prisma.verificationRequest.findUnique({
      where: { userId_module: { userId: user.id, module: "INVESTORS" } },
    }),
  ]);

  const data = mergeInvestorProfile(profile?.professionalData, {
    fullName: user.name,
    email: user.email,
    phone: user.phone || "",
  });

  const assessment = assessInvestorProfile(data);
  const avatarUrl = data.personal.portraitFileId ? `/api/files/${data.personal.portraitFileId}` : null;
  const verificationStatus = verification?.status || "INCOMPLETE";
  const isApproved = verificationStatus === "APPROVED" && user.status === "ACTIVE";
  const groups = isApproved ? investorApprovedNavGroups : investorOnboardingNavGroups;
  const lockedHrefs = isApproved ? [] : INVESTOR_LOCKED_WHEN_NOT_APPROVED;

  return (
    <InvestorPortalShell
      homeHref={isApproved ? "/investor/dashboard" : "/investor/complete-profile"}
      name={user.name}
      roleSubtitle={data.organization.organizationName || data.organization.investorType || "Private Investor"}
      avatarUrl={avatarUrl}
      verificationStatus={verificationStatus}
      userStatus={user.status}
      completionPercentage={assessment.percentage}
      groups={groups}
      lockedHrefs={lockedHrefs}
      logoutRedirect="/investor/login?signedOut=1"
    >
      {children}
    </InvestorPortalShell>
  );
}
