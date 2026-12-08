"use client";

import { useState } from "react";
import {
  Building2,
  Calendar,
  CheckCircle2,
  Clock3,
  Download,
  Edit3,
  ExternalLink,
  FileText,
  GraduationCap,
  IndianRupee,
  MapPin,
  Scale,
  ShieldCheck,
  UserCheck,
  Wallet,
} from "lucide-react";
import { WEEKDAYS } from "@/lib/locations";
import { ALL_LAWYER_DOC_SLOTS } from "@/lib/lawyer-profile";

export type LawyerReviewDraftData = {
  profile: {
    id: string;
    practiceAreas: string;
    barCouncilId: string;
    qualifications: string;
    experienceYears: number;
    officeAddress: string;
    city: string;
    bio: string;
    feeOnlineMinor: number;
    feeInPersonMinor: number;
    modes: string;
    professionalData: Record<string, unknown> | null;
  } | null;
  verification: {
    id: string;
    status: string;
    reviewNote: string | null;
    submittedAt: string | null;
    reviewedAt: string | null;
    documents: Array<{
      id: string;
      kind?: string;
      category?: string;
      file: { id: string; fileName?: string; originalName?: string; mimeType: string; createdAt: string };
    }>;
    history: Array<{
      id: string;
      fromStatus: string | null;
      toStatus: string;
      note: string | null;
      createdAt: string;
    }>;
  } | null;
  user: { name: string; email: string; phone: string | null } | null;
};

function statusBadge(status?: string | null) {
  if (status === "APPROVED") return { label: "Verified Advocate", cls: "border-emerald-200 bg-emerald-50 text-emerald-700" };
  if (status === "PENDING_REVIEW") return { label: "Pending Verification", cls: "border-amber-200 bg-amber-50 text-amber-800" };
  if (status === "CHANGES_REQUESTED") return { label: "Changes Requested", cls: "border-amber-200 bg-amber-50 text-amber-800" };
  if (status === "REJECTED") return { label: "Rejected", cls: "border-red-200 bg-red-50 text-red-700" };
  return { label: "Draft", cls: "border-slate-200 bg-slate-100 text-slate-700" };
}

export function LawyerProfileReviewView({
  data,
  onEditStep,
}: {
  data: LawyerReviewDraftData;
  onEditStep: (stepIdx: number) => void;
}) {
  const [bioExpanded, setBioExpanded] = useState(false);

  const p = data.profile;
  const pd = (p?.professionalData || {}) as Record<string, Record<string, unknown>>;
  const personal = pd.personal || {};
  const enrollment = pd.enrollment || {};
  const education = pd.education || {};
  const practice = pd.practice || {};
  const office = pd.office || {};
  const consultation = pd.consultation || {};
  const payout = pd.payout || {};
  const declarations = pd.declarations || {};

  const avatarFileId = typeof personal.avatarFileId === "string" ? personal.avatarFileId : null;
  const fullName =
    (typeof personal.firstName === "string" && personal.firstName) || data.user?.name || "Advocate";
  const designation =
    (typeof personal.designation === "string" && personal.designation) || "Advocate";
  const areas = Array.isArray(practice.areas)
    ? (practice.areas as string[])
    : p?.practiceAreas
      ? p.practiceAreas.split(",").map((s) => s.trim()).filter(Boolean)
      : [];
  const languages = Array.isArray(personal.languages) ? (personal.languages as string[]) : [];
  const qualificationsList = Array.isArray(education.qualificationsList)
    ? (education.qualificationsList as Array<{ degreeName?: string; university?: string; completionYear?: number }>)
    : [];

  const selectedModes = Array.isArray(consultation.selectedModes)
    ? (consultation.selectedModes as string[])
    : p?.modes === "BOTH"
      ? ["IN_PERSON", "ONLINE"]
      : [p?.modes || "BOTH"];

  const schedule = Array.isArray(consultation.schedule)
    ? (consultation.schedule as Array<{ day: string; enabled: boolean; slots: Array<{ startTime: string; endTime: string }> }>)
    : [];

  const blockedDates = Array.isArray(consultation.blockedDates)
    ? (consultation.blockedDates as string[])
    : [];
  const customLabels =
    pd.documents && typeof pd.documents.customLabels === "object" && pd.documents.customLabels
      ? (pd.documents.customLabels as Record<string, string>)
      : {};
  const chamberPhotoIds = Array.isArray(personal.chamberPhotoIds) ? (personal.chamberPhotoIds as string[]) : [];

  const bioText = (typeof practice.bio === "string" && practice.bio) || p?.bio || "";
  const isLongBio = bioText.length > 280;
  const displayedBio = isLongBio && !bioExpanded ? `${bioText.slice(0, 280).trimEnd()}…` : bioText;

  const badge = statusBadge(data.verification?.status);
  const lastSavedAt = typeof pd.lastSavedAt === "string" ? pd.lastSavedAt : null;

  const declarationRows = [
    { label: "Bar Council enrollment and credentials accuracy", accepted: Boolean(declarations.accurateInfo) },
    { label: "Sole ownership of uploaded certificates", accepted: Boolean(declarations.ownershipOfCredentials) },
    { label: "Fight D Fear Legal Partner Terms", accepted: Boolean(declarations.agreeToPartnerTerms) },
    { label: "Bar Council Professional Conduct & Etiquette", accepted: Boolean(declarations.advocateConductAgreement) },
    { label: "Client Privilege & Confidentiality", accepted: Boolean(declarations.clientConfidentialityAgreement) },
  ];

  return (
    <div className="space-y-6 pb-10">
      {/* Profile Introduction Card */}
      <article className="rounded-3xl border border-[#FECDD3] bg-gradient-to-br from-[#FFF1F2] via-white to-[#FFF1F2]/50 p-6 shadow-xs">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-4 min-w-0">
            {avatarFileId ? (
              <img
                src={`/api/files/${avatarFileId}`}
                alt={fullName}
                className="h-20 w-20 shrink-0 rounded-2xl border border-[#FECDD3] object-cover shadow-xs"
              />
            ) : (
              <span className="grid h-20 w-20 shrink-0 place-items-center rounded-2xl bg-[#0F172A] text-lg font-bold text-white">
                {fullName.slice(0, 2).toUpperCase()}
              </span>
            )}
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-xl font-extrabold text-[#0F172A] [overflow-wrap:anywhere]">{fullName}</h2>
                <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${badge.cls}`}>
                  <ShieldCheck className="h-3.5 w-3.5" />
                  {badge.label}
                </span>
              </div>
              <p className="text-xs font-bold uppercase tracking-wider text-[#E11D48]">
                {designation} · {areas[0] || "Legal Practice"}
              </p>
              <p className="text-xs text-[#64748B] [overflow-wrap:anywhere]">
                Bar Council ID: <span className="font-mono font-semibold text-[#0F172A]">{p?.barCouncilId || "Pending"}</span> ·{" "}
                {p?.experienceYears ?? 0} years experience · {p?.city || "Location pending"}
              </p>
              {lastSavedAt ? (
                <p className="text-[11px] text-[#64748B]">
                  Last updated {new Date(lastSavedAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
                </p>
              ) : null}
            </div>
          </div>

          <button
            type="button"
            onClick={() => onEditStep(0)}
            className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-[#F43F5E] px-4 py-2.5 text-xs font-bold text-white shadow-xs transition hover:bg-[#E11D48]"
          >
            <Edit3 className="h-3.5 w-3.5" />
            <span>Edit Profile</span>
          </button>
        </div>
      </article>

      {/* Main Details Grid */}
      <div className="grid gap-5 lg:grid-cols-2">
        {/* Personal & Credentials */}
        <article className="surface p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-line pb-3">
            <h3 className="inline-flex items-center gap-2 text-sm font-bold text-[#0F172A]">
              <UserCheck className="h-4 w-4 text-[#F43F5E]" />
              Personal &amp; Bar Council Credentials
            </h3>
            <button type="button" onClick={() => onEditStep(0)} className="text-xs font-semibold text-[#E11D48] hover:underline">
              Edit Section
            </button>
          </div>
          <dl className="grid grid-cols-1 gap-2.5 text-xs sm:grid-cols-2">
            <div>
              <dt className="text-[#64748B]">Registered Email</dt>
              <dd className="font-semibold text-[#0F172A] [overflow-wrap:anywhere]">{data.user?.email || "—"}</dd>
            </div>
            <div>
              <dt className="text-[#64748B]">Mobile Number</dt>
              <dd className="font-semibold text-[#0F172A]">{data.user?.phone || (typeof personal.phone === "string" ? personal.phone : "—")}</dd>
            </div>
            <div>
              <dt className="text-[#64748B]">State Bar Council</dt>
              <dd className="font-semibold text-[#0F172A] [overflow-wrap:anywhere]">
                {(typeof enrollment.stateBarCouncil === "string" && enrollment.stateBarCouncil) || "—"}
              </dd>
            </div>
            <div>
              <dt className="text-[#64748B]">Enrollment ID</dt>
              <dd className="font-mono font-semibold text-[#0F172A]">{p?.barCouncilId || "—"}</dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-[#64748B]">Languages Spoken</dt>
              <dd className="font-semibold text-[#0F172A]">{languages.join(", ") || "—"}</dd>
            </div>
          </dl>
        </article>

        {/* Expertise & Bio */}
        <article className="surface p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-line pb-3">
            <h3 className="inline-flex items-center gap-2 text-sm font-bold text-[#0F172A]">
              <Scale className="h-4 w-4 text-[#F43F5E]" />
              Legal Expertise &amp; Biography
            </h3>
            <button type="button" onClick={() => onEditStep(1)} className="text-xs font-semibold text-[#E11D48] hover:underline">
              Edit Section
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {areas.map((a) => (
              <span key={a} className="rounded-full border border-[#FECDD3] bg-[#FFF1F2] px-2.5 py-0.5 text-[11px] font-semibold text-[#E11D48]">
                {a}
              </span>
            ))}
          </div>
          <div className="text-xs leading-6 text-[#334155] [overflow-wrap:anywhere]">
            {displayedBio || "No biography provided."}
          </div>
          {isLongBio ? (
            <button
              type="button"
              onClick={() => setBioExpanded((v) => !v)}
              className="text-xs font-semibold text-[#F43F5E] hover:underline"
            >
              {bioExpanded ? "Read Less" : "Read More"}
            </button>
          ) : null}
          {qualificationsList.length > 0 ? (
            <div className="border-t border-line pt-3 space-y-1.5">
              <p className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0F172A]">
                <GraduationCap className="h-3.5 w-3.5 text-[#F43F5E]" />
                Qualifications
              </p>
              {qualificationsList.map((q, i) => (
                <p key={i} className="text-xs text-[#334155]">
                  {q.degreeName} {q.university ? `· ${q.university}` : ""} {q.completionYear ? `(${q.completionYear})` : ""}
                </p>
              ))}
            </div>
          ) : null}
        </article>

        {/* Office & Location */}
        <article className="surface p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-line pb-3">
            <h3 className="inline-flex items-center gap-2 text-sm font-bold text-[#0F172A]">
              <Building2 className="h-4 w-4 text-[#F43F5E]" />
              Chamber &amp; Location
            </h3>
            <button type="button" onClick={() => onEditStep(2)} className="text-xs font-semibold text-[#E11D48] hover:underline">
              Edit Section
            </button>
          </div>
          <div className="space-y-1.5 text-xs text-[#334155]">
            <p className="flex items-start gap-2 [overflow-wrap:anywhere]">
              <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#F43F5E]" />
              <span>
                {[p?.officeAddress, p?.city, typeof office.state === "string" ? office.state : "", typeof office.pinCode === "string" ? office.pinCode : ""]
                  .filter(Boolean)
                  .join(", ")}
              </span>
            </p>
          </div>
        </article>

        {/* Consultation Modes & Fees */}
        <article className="surface p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-line pb-3">
            <h3 className="inline-flex items-center gap-2 text-sm font-bold text-[#0F172A]">
              <IndianRupee className="h-4 w-4 text-[#F43F5E]" />
              Consultation Modes &amp; Fees
            </h3>
            <button type="button" onClick={() => onEditStep(3)} className="text-xs font-semibold text-[#E11D48] hover:underline">
              Edit Section
            </button>
          </div>
          <div className="grid gap-2 text-xs sm:grid-cols-2">
            {selectedModes.includes("IN_PERSON") ? (
              <div className="rounded-xl border border-line bg-[#F8FAFC] p-3">
                <p className="text-[#64748B]">In-Person Chamber Visit</p>
                <p className="mt-1 text-base font-bold text-[#0F172A]">
                  {Number(consultation.feeInPerson || 0) === 0 ? "Free / Pro Bono" : `₹${consultation.feeInPerson}`}
                </p>
              </div>
            ) : null}
            {selectedModes.includes("ONLINE") ? (
              <div className="rounded-xl border border-line bg-[#F8FAFC] p-3">
                <p className="text-[#64748B]">Online Video Consultation</p>
                <p className="mt-1 text-base font-bold text-[#0F172A]">
                  {Number(consultation.feeOnline || 0) === 0 ? "Free / Pro Bono" : `₹${consultation.feeOnline}`}
                </p>
              </div>
            ) : null}
          </div>
        </article>

        {/* Availability Schedule */}
        <article className="surface p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-line pb-3">
            <h3 className="inline-flex items-center gap-2 text-sm font-bold text-[#0F172A]">
              <Clock3 className="h-4 w-4 text-[#F43F5E]" />
              Weekly Working Schedule
            </h3>
            <button type="button" onClick={() => onEditStep(4)} className="text-xs font-semibold text-[#E11D48] hover:underline">
              Edit Section
            </button>
          </div>
          <div className="space-y-1.5 text-xs">
            {WEEKDAYS.map((w) => {
              const row = schedule.find((s) => s.day === w.key);
              const enabled = Boolean(row?.enabled && row.slots?.length);
              return (
                <div key={w.key} className="flex items-center justify-between rounded-lg bg-[#F8FAFC] px-3 py-1.5">
                  <span className="font-semibold text-[#0F172A]">{w.label}</span>
                  <span className={enabled ? "text-emerald-700 font-medium" : "text-[#64748B]"}>
                    {enabled ? row!.slots.map((s) => `${s.startTime}–${s.endTime}`).join(", ") : "Off"}
                  </span>
                </div>
              );
            })}
            {blockedDates.length > 0 ? (
              <p className="pt-1 text-[11px] text-[#64748B]">
                <Calendar className="mr-1 inline h-3 w-3" />
                Blocked Dates: {blockedDates.join(", ")}
              </p>
            ) : null}
          </div>
        </article>

        {/* Payout & Verification Documents */}
        <article className="surface p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-line pb-3">
            <h3 className="inline-flex items-center gap-2 text-sm font-bold text-[#0F172A]">
              <Wallet className="h-4 w-4 text-[#F43F5E]" />
              Payout &amp; Verification Documents
            </h3>
            <button type="button" onClick={() => onEditStep(5)} className="text-xs font-semibold text-[#E11D48] hover:underline">
              Edit Section
            </button>
          </div>
          <div className="rounded-xl border border-line bg-[#F8FAFC] p-3 text-xs space-y-1">
            <p className="font-semibold text-[#0F172A]">
              {(typeof payout.accountHolderName === "string" && payout.accountHolderName) || "—"} ·{" "}
              {(typeof payout.bankName === "string" && payout.bankName) || "—"}
            </p>
            <p className="text-[#64748B]">
              IFSC: {(typeof payout.ifscCode === "string" && payout.ifscCode) || "—"} · Account:{" "}
              {(typeof payout.accountNumberMasked === "string" && payout.accountNumberMasked) || "Masked"}
            </p>
          </div>

          <div className="space-y-2">
            {(data.verification?.documents || []).length > 0 ? (
              data.verification!.documents.map((doc) => {
                const rawKind = doc.kind || doc.category || "document";
                const slotLabel =
                  customLabels[rawKind] ||
                  ALL_LAWYER_DOC_SLOTS.find((s) => s.kind === rawKind)?.label ||
                  rawKind.replaceAll("_", " ");
                const fileName = doc.file.fileName || doc.file.originalName || "Document";
                return (
                  <div key={doc.id} className="flex items-center justify-between gap-2 rounded-xl border border-line px-3 py-2 text-xs">
                    <div className="min-w-0 flex items-center gap-2">
                      <FileText className="h-4 w-4 shrink-0 text-[#F43F5E]" />
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-[#0F172A]">{fileName}</p>
                        <p className="text-[11px] text-[#64748B]">{slotLabel}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <a
                        href={`/api/files/${doc.file.id}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0F172A] hover:text-[#F43F5E]"
                      >
                        <ExternalLink className="h-3 w-3" /> Preview
                      </a>
                      <a
                        href={`/api/files/${doc.file.id}?download=1`}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#E11D48] hover:underline"
                      >
                        <Download className="h-3 w-3" /> Download
                      </a>
                    </div>
                  </div>
                );
              })
            ) : (
              <p className="text-xs text-[#64748B]">No verification documents uploaded yet.</p>
            )}
          </div>
          {chamberPhotoIds.length > 0 ? (
            <div className="border-t border-line pt-3 space-y-2">
              <p className="text-xs font-bold text-[#0F172A]">Chamber / Office Gallery ({chamberPhotoIds.length})</p>
              <div className="flex flex-wrap gap-2">
                {chamberPhotoIds.map((pid) => (
                  <a key={pid} href={`/api/files/${pid}`} target="_blank" rel="noreferrer">
                    <img src={`/api/files/${pid}`} alt="Chamber gallery" className="h-14 w-14 rounded-lg border border-line object-cover" />
                  </a>
                ))}
              </div>
            </div>
          ) : null}
        </article>
      </div>

      {/* Professional Declarations */}
      <article className="surface p-5 space-y-3">
        <div className="flex items-center justify-between border-b border-line pb-3">
          <h3 className="inline-flex items-center gap-2 text-sm font-bold text-[#0F172A]">
            <ShieldCheck className="h-4 w-4 text-[#F43F5E]" />
            Professional Declarations
          </h3>
          <button type="button" onClick={() => onEditStep(5)} className="text-xs font-semibold text-[#E11D48] hover:underline">
            Edit Section
          </button>
        </div>
        <div className="grid gap-2 sm:grid-cols-2 text-xs">
          {declarationRows.map((d) => (
            <div
              key={d.label}
              className={`flex items-center gap-2 rounded-xl border px-3 py-2 ${
                d.accepted ? "border-emerald-200 bg-emerald-50/50 text-emerald-800" : "border-amber-200 bg-amber-50 text-amber-800"
              }`}
            >
              <CheckCircle2 className={`h-4 w-4 shrink-0 ${d.accepted ? "text-emerald-600" : "text-amber-500"}`} />
              <span className="font-medium">{d.label}</span>
            </div>
          ))}
        </div>
      </article>
    </div>
  );
}
