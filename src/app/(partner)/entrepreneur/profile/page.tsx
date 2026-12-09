import Link from "next/link";
import { redirect } from "next/navigation";
import {
  Briefcase,
  CheckCircle2,
  ExternalLink,
  FileText,
  GraduationCap,
  MapPin,
  Pencil,
  Phone,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import { EntrepreneurShell } from "@/components/entrepreneur/entrepreneur-shell";
import { StatusBadge } from "@/components/common/status-badge";
import { formatWhen } from "@/lib/time";
import { requirePageUser } from "@/server/auth/page-guard";
import { getEntrepreneurWorkspace } from "@/server/services/entrepreneur-service";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "My Profile",
};

function InfoField({ label, value }: { label: string; value: string | null | undefined }) {
  return (
    <div>
      <p className="text-[11px] font-medium text-[#64748B]">{label}</p>
      <p className="mt-0.5 text-xs font-semibold text-[#0F172A] break-words">
        {value?.trim() ? value : "Not Provided"}
      </p>
    </div>
  );
}

export default async function EntrepreneurProfilePage() {
  const user = await requirePageUser(["ENTREPRENEUR"]);
  const workspace = await getEntrepreneurWorkspace(user.id);

  if (workspace.verification.status !== "APPROVED") {
    redirect("/entrepreneur/profile-completion");
  }

  const { profile, assessment, verification } = workspace;
  const initials = (profile.personal.fullName || user.name || "E").slice(0, 2).toUpperCase();
  const qualification =
    profile.background.highestQualification === "Other"
      ? profile.background.customQualification || "Other"
      : profile.background.highestQualification;
  const expYears = profile.background.experienceYears ?? profile.business.experienceYears;
  const resolvedCity =
    profile.location.city === "Other" ? profile.location.customCity : profile.location.city;

  const docItems = [
    profile.documents.identityProofFileId
      ? {
          label: `Government Identity Proof (${profile.documents.identityProofType || "ID"})`,
          fileId: profile.documents.identityProofFileId,
        }
      : null,
    profile.documents.educationCertFileId
      ? { label: "Educational Qualification Certificate", fileId: profile.documents.educationCertFileId }
      : null,
    profile.documents.experienceCertFileId
      ? { label: "Professional Experience Certificate", fileId: profile.documents.experienceCertFileId }
      : null,
    profile.documents.certificationFileId
      ? { label: "Relevant Professional Certification", fileId: profile.documents.certificationFileId }
      : null,
  ].filter((d): d is { label: string; fileId: string } => Boolean(d));

  return (
    <EntrepreneurShell>
      <div className="space-y-6">
        {/* Professional Identity Header */}
        <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs sm:p-6">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-4">
              {profile.personal.portraitFileId ? (
                <img
                  src={`/api/files/${profile.personal.portraitFileId}`}
                  alt={profile.personal.fullName}
                  className="h-16 w-16 shrink-0 rounded-2xl border border-[#E2E8F0] object-cover"
                />
              ) : (
                <div className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl border border-[#FECDD3] bg-[#FFF1F2] text-lg font-bold text-[#F43F5E]">
                  {initials}
                </div>
              )}

              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-xl font-bold text-[#0F172A] sm:text-2xl">
                    {profile.personal.fullName || user.name}
                  </h1>
                  <StatusBadge status={verification.status} />
                  <span className="inline-flex items-center gap-1 rounded-full border border-[#FECDD3] bg-[#FFF1F2] px-2.5 py-0.5 text-[11px] font-semibold text-[#E11D48]">
                    {assessment.percentage}% Complete
                  </span>
                </div>
                <p className="mt-1 text-xs text-[#64748B]">
                  {[
                    profile.personal.designation || "Entrepreneur",
                    qualification || null,
                    expYears !== null ? `${expYears} yrs experience` : null,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              </div>
            </div>

            <Link
              href="/entrepreneur/profile-completion?edit=1"
              className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-[#F43F5E] px-4 text-xs font-semibold text-white hover:bg-[#E11D48] transition"
            >
              <Pencil className="h-3.5 w-3.5" /> Edit Profile
            </Link>
          </div>
        </section>

        {/* Main Profile Sections */}
        <div className="grid items-start gap-5 md:grid-cols-2">
          {/* Personal Information */}
          <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs space-y-4">
            <h2 className="flex items-center gap-2 border-b border-slate-100 pb-3 text-sm font-bold text-[#0F172A]">
              <UserRound className="h-4 w-4 text-[#F43F5E]" /> Personal Information
            </h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <InfoField label="Full Name" value={profile.personal.fullName} />
              <InfoField label="Professional Designation" value={profile.personal.designation} />
              <InfoField label="Date of Birth" value={profile.personal.dob} />
              <InfoField label="Gender" value={profile.personal.gender} />
            </div>
          </section>

          {/* Education & Qualifications */}
          <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs space-y-4">
            <h2 className="flex items-center gap-2 border-b border-slate-100 pb-3 text-sm font-bold text-[#0F172A]">
              <GraduationCap className="h-4 w-4 text-[#F43F5E]" /> Education &amp; Qualifications
            </h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <InfoField label="Highest Qualification" value={qualification} />
              <InfoField label="Degree / Course" value={profile.background.degreeOrCourse} />
              <InfoField label="College / Institution" value={profile.background.institutionName} />
              <InfoField label="Graduation Year" value={profile.background.graduationYear} />
            </div>
          </section>

          {/* Professional Experience & Skills */}
          <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs space-y-4">
            <h2 className="flex items-center gap-2 border-b border-slate-100 pb-3 text-sm font-bold text-[#0F172A]">
              <Briefcase className="h-4 w-4 text-[#F43F5E]" /> Professional Experience &amp; Skills
            </h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <InfoField
                label="Total Professional Experience"
                value={expYears !== null ? `${expYears} years` : null}
              />
              <InfoField label="Skills" value={profile.background.skills} />
              <div className="sm:col-span-2">
                <InfoField label="Industry Experience" value={profile.background.industryExperience} />
              </div>
              <div className="sm:col-span-2">
                <InfoField
                  label="Previous Entrepreneurial Experience"
                  value={profile.background.previousEntrepreneurialExperience}
                />
              </div>
            </div>
          </section>

          {/* Contact Information */}
          <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs space-y-4">
            <h2 className="flex items-center gap-2 border-b border-slate-100 pb-3 text-sm font-bold text-[#0F172A]">
              <Phone className="h-4 w-4 text-[#F43F5E]" /> Contact Information
            </h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <p className="text-[11px] font-medium text-[#64748B]">Registered Email</p>
                <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                  <p className="text-xs font-semibold text-[#0F172A] break-all">
                    {profile.contact.email || "Not Provided"}
                  </p>
                  <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                    <CheckCircle2 className="h-2.5 w-2.5" /> Verified
                  </span>
                </div>
              </div>
              <InfoField label="Primary Mobile" value={profile.contact.phone} />
              <InfoField label="Alternate Mobile" value={profile.contact.alternatePhone} />
              <InfoField label="WhatsApp Number" value={profile.contact.whatsapp} />
            </div>
          </section>

          {/* About the Entrepreneur */}
          <section className="md:col-span-2 rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs space-y-3">
            <h2 className="text-sm font-bold text-[#0F172A] border-b border-slate-100 pb-2.5">
              About the Entrepreneur
            </h2>
            <p className="text-xs leading-relaxed text-[#334155] whitespace-pre-line">
              {profile.personal.introduction || "Not Provided"}
            </p>
          </section>

          {/* Location Information */}
          <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs space-y-4">
            <h2 className="flex items-center gap-2 border-b border-slate-100 pb-3 text-sm font-bold text-[#0F172A]">
              <MapPin className="h-4 w-4 text-[#F43F5E]" /> Location Information
            </h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <InfoField label="Country" value={profile.location.country} />
              <InfoField label="State / Union Territory" value={profile.location.state} />
              <InfoField label="City / District" value={resolvedCity} />
              <InfoField label="Postal PIN Code" value={profile.location.pincode} />
              <div className="sm:col-span-2">
                <InfoField label="Address" value={profile.location.streetAddress} />
              </div>
            </div>
          </section>

          {/* Verification Documents */}
          <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs space-y-4">
            <h2 className="flex items-center gap-2 border-b border-slate-100 pb-3 text-sm font-bold text-[#0F172A]">
              <FileText className="h-4 w-4 text-[#F43F5E]" /> Verification Documents
            </h2>
            {docItems.length === 0 && !profile.documents.aadhaarMasked ? (
              <p className="text-xs text-[#64748B]">No documents uploaded.</p>
            ) : (
              <div className="space-y-2.5">
                {docItems.map((doc) => (
                  <div
                    key={doc.fileId}
                    className="flex items-center justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5"
                  >
                    <span className="text-xs font-semibold text-[#0F172A]">{doc.label}</span>
                    <a
                      href={`/api/files/${doc.fileId}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 rounded-lg border border-[#FECDD3] bg-[#FFF1F2] px-2.5 py-1 text-[11px] font-semibold text-[#E11D48] hover:bg-[#FFE4E6]"
                    >
                      <ExternalLink className="h-3 w-3" /> View
                    </a>
                  </div>
                ))}
                {profile.documents.aadhaarMasked ? (
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-700">
                    Legacy Identity Record Verified ({profile.documents.aadhaarMasked})
                  </div>
                ) : null}
              </div>
            )}
          </section>

          {/* Declarations & Verification History */}
          <section className="md:col-span-2 rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs space-y-4">
            <h2 className="flex items-center gap-2 border-b border-slate-100 pb-3 text-sm font-bold text-[#0F172A]">
              <ShieldCheck className="h-4 w-4 text-[#F43F5E]" /> Declarations &amp; Verification History
            </h2>
            {verification.history.length === 0 ? (
              <p className="text-xs text-[#64748B]">No verification events recorded.</p>
            ) : (
              <div className="space-y-2.5">
                {verification.history.map((h) => (
                  <div
                    key={h.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5 text-xs"
                  >
                    <div>
                      <span className="font-semibold text-[#0F172A]">
                        {(h.fromStatus || "START").replaceAll("_", " ")} → {h.toStatus.replaceAll("_", " ")}
                      </span>
                      {h.note ? <p className="mt-0.5 text-[11px] text-[#64748B]">{h.note}</p> : null}
                    </div>
                    <span className="text-[11px] text-[#64748B]">{formatWhen(h.createdAt)}</span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </EntrepreneurShell>
  );
}
