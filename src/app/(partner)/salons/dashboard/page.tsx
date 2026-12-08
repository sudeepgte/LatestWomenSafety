import Link from "next/link";
import { redirect } from "next/navigation";
import { requirePageUser } from "@/server/auth/page-guard";
import { prisma } from "@/server/database/prisma";
import { getGlowDashboard } from "@/server/services/glow-dashboard-service";
import { assessGlowProfile, mergeGlowProfile } from "@/lib/glow-profile";
import { GlowCommandCentre } from "@/components/glow/glow-command-centre";

export const dynamic = "force-dynamic";
export const metadata = { title: "Glow Space Dashboard | Fight D Fear" };

export default async function Page() {
  const user = await requirePageUser(["SALON_OWNER"]);
  const verification = await prisma.verificationRequest.findUnique({ where: { userId_module: { userId: user.id, module: "GLOW_SPACE" } } });
  const status = verification?.status;
  if (!status || status === "DRAFT" || status === "INCOMPLETE" || status === "CHANGES_REQUESTED") redirect("/salons/profile-completion");
  if (status === "PENDING_REVIEW" || status === "REJECTED" || status === "SUSPENDED" || user.status === "SUSPENDED") redirect("/salons/verification-status");
  const salon = await prisma.salon.findUnique({ where: { ownerId: user.id } });
  const data = await getGlowDashboard(user.id, "30D");
  const percent = assessGlowProfile(mergeGlowProfile(salon?.profileData, { name: user.name, phone: user.phone || "" })).percent;
  return (
    <div>
      <GlowCommandCentre data={{ ...JSON.parse(JSON.stringify(data)), ownerName: user.name, percent }} />
      <p className="mt-4 text-xs text-[#64748b]">Recorded earnings are payment records. Bank payout is <Link href="/salons/earnings">deferred</Link> until a settlement exists.</p>
    </div>
  );
}
