import type { ReactNode } from "react";
import Link from "next/link";
import { requirePageUser } from "@/server/auth/page-guard";
import { getGlowWorkspace } from "@/server/services/glow-service";
import { GLOW_SECTIONS } from "@/lib/glow-profile";

export const dynamic = "force-dynamic";
export const metadata = { title: "Glow Space Profile | Fight D Fear" };

export default async function Page() {
  const user = await requirePageUser(["SALON_OWNER"]);
  const workspace = await getGlowWorkspace(user.id);
  const profile = workspace.profile;
  const salon = workspace.salon;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-bold tracking-[0.14em] text-[#e11d48]">PROFILE PREVIEW</p>
          <h1 className="text-2xl font-black text-[#0f172a]">{salon?.name || profile.identity.ownerName}</h1>
          <p className="text-sm text-[#64748b]">{workspace.assessment.percent}% complete · {(workspace.verification?.status || "DRAFT").replaceAll("_", " ")}</p>
        </div>
        <Link className="rounded-xl bg-[#f43f5e] px-4 py-2 text-sm font-bold text-white" href="/salons/profile-completion">Edit Profile</Link>
      </div>
      {salon?.coverFileId ? <img src={`/api/files/${salon.coverFileId}`} alt="" className="h-40 w-full rounded-3xl object-cover" /> : null}
      <div className="grid gap-3 md:grid-cols-2">
        <Card title="Identity">
          <p>{profile.identity.ownerName} · {profile.identity.designation}</p>
          <p className="break-all">{user.email} · {user.phone}</p>
          <p>{profile.identity.providerType === "INDEPENDENT" ? "Independent stylist" : profile.identity.businessName}</p>
        </Card>
        <Card title="Credentials">
          <p>{profile.credentials.primary || "Primary specialization pending"} · {profile.credentials.experienceYears || "0"} years</p>
          <p>{profile.credentials.languages.join(", ")}</p>
        </Card>
        <Card title="Location">
          <p className="break-words">{[profile.location.premises, profile.location.street, profile.location.city, profile.location.pincode].filter(Boolean).join(", ") || "Location pending"}</p>
        </Card>
        <Card title="Specializations">
          <p>{profile.specializations.join(", ") || "None selected"}</p>
        </Card>
        <Card title="Preferences">
          <p>Modes: {profile.preferences.modes.join(", ") || "None"}</p>
          <p>Amenities: {profile.preferences.amenities.join(", ") || "None selected"}</p>
        </Card>
        <Card title="About">
          <p className="whitespace-pre-wrap break-words">{profile.about.about || "Biography pending"}</p>
        </Card>
        <Card title="Payout">
          <p>{profile.payout.bank || "Bank not added"} · {profile.payout.accountMasked || "No masked account"} · {profile.payout.upi || "No UPI"}</p>
          <p className="text-xs text-[#64748b]">Settlement status: Deferred. This is not a completed payout.</p>
        </Card>
        <Card title="Documents">
          {profile.documents.length ? profile.documents.map((doc) => <p key={doc.fileId} className="break-all">{doc.kind}: {doc.fileName}</p>) : <p>No documents uploaded.</p>}
        </Card>
      </div>
      <div className="flex flex-wrap gap-2">
        {GLOW_SECTIONS.map((section) => <Link key={section.id} className="rounded-full border border-[#fecdd3] px-3 py-1 text-xs font-bold text-[#e11d48]" href={`/salons/profile-completion?section=${section.id}`}>Edit {section.label}</Link>)}
      </div>
    </div>
  );
}

function Card({ title, children }: { title: string; children: ReactNode }) {
  return <article className="min-w-0 rounded-2xl border border-[#e2e8f0] bg-white p-4 text-sm"><h2 className="font-bold text-[#0f172a]">{title}</h2><div className="mt-2 space-y-1 text-[#334155]">{children}</div></article>;
}
