import Link from "next/link";
import { redirect } from "next/navigation";
import { FileText, Pencil } from "lucide-react";
import { EntrepreneurShell } from "@/components/entrepreneur/entrepreneur-shell";
import { StatusBadge } from "@/components/common/status-badge";
import { requirePageUser } from "@/server/auth/page-guard";
import { getEntrepreneurWorkspace } from "@/server/services/entrepreneur-service";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Entrepreneur Profile | Fight D Fear",
};

export default async function EntrepreneurProfilePage() {
  const user = await requirePageUser(["ENTREPRENEUR"]);
  const workspace = await getEntrepreneurWorkspace(user.id);

  if (workspace.verification.status !== "APPROVED") {
    redirect("/entrepreneur/profile-completion");
  }

  const { profile, verification } = workspace;

  return (
    <EntrepreneurShell>
      <div className="space-y-5">
        <div className="flex flex-col gap-4 rounded-2xl border border-[#E8EAF0] bg-white p-5 shadow-[var(--shadow-card)] sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div className="flex items-center gap-4">
            {profile.personal.portraitFileId ? (
              <img
                src={`/api/files/${profile.personal.portraitFileId}`}
                alt={profile.personal.fullName}
                className="h-14 w-14 rounded-2xl border border-[#E8EAF0] object-cover"
              />
            ) : null}
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl font-bold text-[#172033] sm:text-2xl">
                  {profile.business.businessName || profile.personal.fullName}
                </h1>
                <StatusBadge status={verification.status} />
              </div>
              <p className="mt-1 text-xs text-[#64748B]">
                {profile.personal.fullName} · {profile.personal.designation || "Founder"} · {profile.business.category}
              </p>
            </div>
          </div>

          <Link
            href="/entrepreneur/profile-completion?edit=1"
            className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[#E91E63] px-4 py-2 text-xs font-semibold text-white hover:bg-[#d81b60]"
          >
            <Pencil className="h-3.5 w-3.5" /> Edit Profile
          </Link>
        </div>

        <div className="grid items-start gap-5 md:grid-cols-2">
          <SectionCard
            title="1. Personal Information"
            rows={[
              ["Full Name", profile.personal.fullName || "—"],
              ["Date of Birth", profile.personal.dob || "—"],
              ["Designation", profile.personal.designation || "—"],
              ["Gender", profile.personal.gender],
            ]}
          />
          <SectionCard
            title="2. Business Information"
            rows={[
              ["Business / Venture Name", profile.business.businessName || "—"],
              ["Category", profile.business.category || "—"],
              ["Experience", profile.business.experienceYears !== null ? `${profile.business.experienceYears} years` : "—"],
              ["Pitch Vision", profile.business.description || "—"],
            ]}
          />
          <SectionCard
            title="3. Contact Information"
            rows={[
              ["Official Email", profile.contact.email || "—"],
              ["Primary Mobile", profile.contact.phone || "—"],
              ["WhatsApp", profile.contact.whatsapp || "—"],
            ]}
          />
          <SectionCard
            title="4. Business Location"
            rows={[
              ["Country", profile.location.country || "—"],
              ["State / UT", profile.location.state || "—"],
              ["City / District", (profile.location.city === "Other" ? profile.location.customCity : profile.location.city) || "—"],
              ["Postal Pincode", profile.location.pincode || "—"],
              ["Street Address", profile.location.streetAddress || "—"],
              [
                "Map Coordinates",
                profile.location.latitude !== null &&
                profile.location.longitude !== null &&
                !(profile.location.latitude === 0 && profile.location.longitude === 0)
                  ? `${profile.location.latitude}, ${profile.location.longitude}`
                  : "Location not selected",
              ],
            ]}
          />
          <SectionCard
            title="5. Financial & Disbursement Information"
            rows={[
              ["Capital Required", profile.financial.capitalRequiredInr ? `₹${profile.financial.capitalRequiredInr}` : "—"],
              [
                "Expected Monthly Revenue",
                profile.financial.expectedMonthlyRevenueInr ? `₹${profile.financial.expectedMonthlyRevenueInr}` : "—",
              ],
              ["UPI ID", profile.financial.upiId || "—"],
              ["Bank Name", profile.financial.bankName || "—"],
              ["Account Holder", profile.financial.accountHolderName || "—"],
              ["Account Number", profile.financial.accountNumberMasked || "—"],
              ["IFSC / Branch", profile.financial.ifscCode ? `${profile.financial.ifscCode} · ${profile.financial.branchName}` : "—"],
            ]}
          />

          <div className="rounded-2xl border border-[#E8EAF0] bg-white p-5 shadow-[var(--shadow-card)] space-y-3">
            <h2 className="border-b border-slate-100 pb-2.5 text-sm font-bold text-[#172033]">
              6. Verification Documents &amp; Showcase
            </h2>
            <dl className="space-y-2 text-xs">
              <div className="flex justify-between gap-2">
                <dt className="text-[#64748B]">Aadhaar Number</dt>
                <dd className="font-semibold text-[#172033]">{profile.documents.aadhaarMasked || "—"}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-[#64748B]">PAN / Tax Credential</dt>
                <dd className="font-semibold text-[#172033]">{profile.documents.panNumber || "—"}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-[#64748B]">Pitch Deck</dt>
                <dd>
                  {profile.documents.pitchDeckFileId ? (
                    <a
                      href={`/api/files/${profile.documents.pitchDeckFileId}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 font-semibold text-[#E91E63] hover:underline"
                    >
                      <FileText className="h-3.5 w-3.5" />
                      {profile.documents.pitchDeckFileName || "View Pitch Deck"}
                    </a>
                  ) : (
                    "—"
                  )}
                </dd>
              </div>
            </dl>
            {profile.documents.showcaseFileIds.length > 0 ? (
              <div className="grid grid-cols-3 gap-2 pt-2 sm:grid-cols-5">
                {profile.documents.showcaseFileIds.map((fileId, idx) => (
                  <img
                    key={fileId}
                    src={`/api/files/${fileId}`}
                    alt={`Showcase ${idx + 1}`}
                    className="h-16 w-full rounded-lg border border-[#E8EAF0] object-cover"
                  />
                ))}
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </EntrepreneurShell>
  );
}

function SectionCard({ title, rows }: { title: string; rows: Array<[string, string]> }) {
  return (
    <div className="rounded-2xl border border-[#E8EAF0] bg-white p-5 shadow-[var(--shadow-card)] space-y-3">
      <h2 className="border-b border-slate-100 pb-2.5 text-sm font-bold text-[#172033]">{title}</h2>
      <dl className="space-y-2 text-xs">
        {rows.map(([label, value]) => {
          const isLong = value.length > 45 || value.includes("\n") || label === "Pitch Vision" || label === "Street Address";
          return isLong ? (
            <div key={label} className="space-y-1 pt-1 border-t border-slate-100 first:border-t-0 first:pt-0">
              <dt className="text-[#64748B] font-semibold">{label}</dt>
              <dd className="min-w-0 max-w-full font-medium text-[#172033] text-left leading-relaxed whitespace-pre-wrap [overflow-wrap:anywhere]">
                {value}
              </dd>
            </div>
          ) : (
            <div key={label} className="flex items-start justify-between gap-3">
              <dt className="shrink-0 text-[#64748B]">{label}</dt>
              <dd className="min-w-0 text-right font-medium text-[#172033] [overflow-wrap:anywhere]">{value}</dd>
            </div>
          );
        })}
      </dl>
    </div>
  );
}
