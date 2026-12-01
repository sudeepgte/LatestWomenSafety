import { EntrepreneurPortalShell } from "@/components/entrepreneur/entrepreneur-portal-shell";
import {
  ENTREPRENEUR_LOCKED_WHEN_NOT_APPROVED,
  entrepreneurApprovedNavGroups,
  entrepreneurOnboardingNavGroups,
} from "@/features/entrepreneur/nav";
import { mergeEntrepreneurProfile } from "@/lib/entrepreneur-profile";
import { requirePageUser } from "@/server/auth/page-guard";
import { prisma } from "@/server/database/prisma";

export async function EntrepreneurShell({ children }: { children: React.ReactNode }) {
  const user = await requirePageUser(["ENTREPRENEUR"]);

  const [profile, verification] = await Promise.all([
    prisma.entrepreneurProfile.findUnique({ where: { userId: user.id } }),
    prisma.verificationRequest.findUnique({
      where: { userId_module: { userId: user.id, module: "ENTREPRENEURS" } },
    }),
  ]);

  const data = mergeEntrepreneurProfile(profile?.professionalData, {
    fullName: user.name,
    email: user.email,
    phone: user.phone || "",
  });

  const avatarUrl = data.personal.portraitFileId ? `/api/files/${data.personal.portraitFileId}` : null;
  const isApproved = verification?.status === "APPROVED";
  const groups = isApproved ? entrepreneurApprovedNavGroups : entrepreneurOnboardingNavGroups;
  const lockedHrefs = isApproved ? [] : ENTREPRENEUR_LOCKED_WHEN_NOT_APPROVED;

  return (
    <EntrepreneurPortalShell
      homeHref={isApproved ? "/entrepreneur/dashboard" : "/entrepreneur/profile-completion"}
      name={user.name}
      businessName={data.business.businessName || "Entrepreneur"}
      avatarUrl={avatarUrl}
      groups={groups}
      lockedHrefs={lockedHrefs}
      logoutRedirect="/entrepreneur/login?signedOut=1"
    >
      {children}
    </EntrepreneurPortalShell>
  );
}
