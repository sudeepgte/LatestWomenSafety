import { DashboardShell } from "@/components/layout/dashboard-shell";
import {
  INVESTOR_LOCKED_WHEN_NOT_APPROVED,
  investorApprovedNavGroups,
  investorOnboardingNavGroups,
} from "@/features/investor/nav";
import { mergeInvestorProfile } from "@/lib/investor-profile";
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

  const avatarUrl = data.personal.portraitFileId ? `/api/files/${data.personal.portraitFileId}` : null;
  const isApproved = verification?.status === "APPROVED";
  const groups = isApproved ? investorApprovedNavGroups : investorOnboardingNavGroups;
  const allLinks = groups.flatMap((g) => g.items);
  const lockedHrefs = isApproved ? [] : INVESTOR_LOCKED_WHEN_NOT_APPROVED;

  return (
    <DashboardShell
      homeHref={isApproved ? "/investor/dashboard" : "/investor/complete-profile"}
      name={user.name}
      roleLabel={`Welcome, ${user.name}`}
      sidebarRoleLabel={data.organization.organizationName || data.organization.investorType || "Investor"}
      brandSubtitle="INVESTOR"
      avatarUrl={avatarUrl}
      links={allLinks}
      groups={groups}
      lockedHrefs={lockedHrefs}
      logoutRedirect="/investor/login?signedOut=1"
    >
      {children}
    </DashboardShell>
  );
}
