import { redirect } from "next/navigation";
import { requirePageUser } from "@/server/auth/page-guard";
import { getGlowWorkspace } from "@/server/services/glow-service";
import { GlowProfileWizard } from "@/components/glow/glow-profile-wizard";
import { GLOW_SECTIONS, type GlowSectionId } from "@/lib/glow-profile";

export const dynamic = "force-dynamic";
export const metadata = { title: "Complete Glow Space Profile | Fight D Fear" };

export default async function Page({ searchParams }: { searchParams: Promise<{ section?: string }> }) {
  const user = await requirePageUser(["SALON_OWNER"]);
  const workspace = await getGlowWorkspace(user.id);
  const status = workspace.verification?.status || "DRAFT";
  if (status === "PENDING_REVIEW" || status === "REJECTED" || status === "SUSPENDED") redirect("/salons/verification-status");
  const query = await searchParams;
  const requested = query.section as GlowSectionId | undefined;
  const section = GLOW_SECTIONS.some((item) => item.id === requested) ? requested : "identity";
  return (
    <div className="space-y-4">
      <div>
        <p className="text-xs font-bold tracking-[0.14em] text-[#e11d48]">GLOW SPACE ONBOARDING</p>
        <h1 className="text-2xl font-black text-[#0f172a]">Complete Your Professional Profile</h1>
        <p className="text-sm text-[#64748b]">Save a draft at any time. Submission stays pending until an administrator reviews it.</p>
      </div>
      <GlowProfileWizard
        email={workspace.user.email}
        phone={workspace.user.phone || ""}
        initialProfile={workspace.profile}
        status={status}
        reviewNote={workspace.verification?.reviewNote}
        gallery={(workspace.salon?.gallery || []).map((image) => ({ id: image.id, fileId: image.fileId, caption: image.caption, isCover: image.isCover, category: image.category }))}
        initialMedia={{
          photoFileId: workspace.salon?.photoFileId,
          logoFileId: workspace.salon?.logoFileId,
          coverFileId: workspace.salon?.coverFileId,
        }}
        initialSection={section}
        mode={status === "APPROVED" ? "edit" : "wizard"}
      />
    </div>
  );
}
