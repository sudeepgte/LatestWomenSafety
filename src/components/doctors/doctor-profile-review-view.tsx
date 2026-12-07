"use client";

import Link from "next/link";
import { useState } from "react";
import {
  AlertCircle,
  Award,
  Building2,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Edit3,
  ExternalLink,
  FileCheck2,
  FileText,
  GraduationCap,
  History,
  ImagePlus,
  Lock,
  Mail,
  MapPin,
  MessageSquare,
  Phone,
  ShieldCheck,
  Stethoscope,
  User as UserIcon,
  Video,
} from "lucide-react";
import type { DoctorDaySchedule, DoctorProfessionalData } from "@/lib/doctor-profile";
import { WEEKDAYS } from "@/lib/locations";
import { DoctorGalleryViewer } from "@/components/doctors/doctor-gallery-viewer";

export type ReviewDraftData = {
  profile?: {
    specialization: string;
    qualifications: string;
    registrationNumber: string;
    experienceYears: number;
    clinicName: string;
    clinicAddress: string;
    city: string;
    bio: string;
    feeInPersonMinor: number;
    feeOnlineMinor: number;
    modes: string;
    updatedAt?: string | null;
    professionalData?: DoctorProfessionalData;
  } | null;
  verification?: {
    status: string;
    reviewNote?: string | null;
    submittedAt?: string | null;
    reviewedAt?: string | null;
    updatedAt?: string | null;
    documents?: { file: { id: string; fileName: string; createdAt?: string }; kind: string }[];
    history?: Array<{
      id: string;
      fromStatus: string | null;
      toStatus: string;
      note?: string | null;
      createdAt: string;
    }>;
  } | null;
  user?: {
    name: string;
    email: string;
    phone?: string | null;
    emailVerified?: boolean;
    createdAt?: string;
  } | null;
};

function formatGender(raw?: string): string {
  switch (raw) {
    case "FEMALE":
      return "Female";
    case "MALE":
      return "Male";
    case "OTHER":
      return "Other";
    case "PREFER_NOT_TO_SAY":
      return "Prefer not to say";
    default:
      return "Not specified";
  }
}

function formatTime12h(hhmm: string): string {
  const m = /^(\d{2}):(\d{2})$/.exec(hhmm.trim());
  if (!m) return hhmm;
  const h = Number(m[1]);
  const min = m[2];
  const period = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${String(h12).padStart(2, "0")}:${min} ${period}`;
}

function maskUpi(upi?: string): string {
  if (!upi) return "—";
  const parts = upi.split("@");
  if (parts.length !== 2) return upi;
  const [local, domain] = parts;
  if (local.length <= 2) return `${local[0] || "*"}***@${domain}`;
  return `${local.slice(0, 2)}${"*".repeat(Math.min(local.length - 2, 5))}@${domain}`;
}

function getStatusBadge(status?: string, isDraft?: boolean) {
  switch (status) {
    case "APPROVED":
      return {
        label: "Verified Doctor",
        tone: "border-emerald-200 bg-emerald-50 text-emerald-700",
        description: "Your credentials are verified and your profile is active.",
      };
    case "PENDING_REVIEW":
    case "SUBMITTED":
      return {
        label: "Awaiting Verification",
        tone: "border-amber-200 bg-amber-50 text-amber-800",
        description: "Our administrative team is currently reviewing your submitted application.",
      };
    case "CHANGES_REQUESTED":
      return {
        label: "Changes Requested",
        tone: "border-amber-300 bg-amber-50 text-amber-900",
        description: "Please review the administrative feedback below and update your profile.",
      };
    case "REJECTED":
      return {
        label: "Application Rejected",
        tone: "border-rose-200 bg-rose-50 text-rose-700",
        description: "Your application was not approved. Review the feedback or contact support.",
      };
    case "SUSPENDED":
      return {
        label: "Account Suspended",
        tone: "border-rose-300 bg-rose-50 text-rose-800",
        description: "This account is currently suspended.",
      };
    default:
      return isDraft
        ? {
            label: "Draft",
            tone: "border-[var(--rose-border)] bg-[var(--rose-soft)] text-[var(--primary-button)]",
            description: "Your profile is saved as a draft. Submit it when ready for verification.",
          }
        : {
            label: "Profile Incomplete",
            tone: "border-slate-200 bg-slate-100 text-slate-700",
            description: "Complete all required sections to submit for verification.",
          };
  }
}

function docStatusMeta(hasDoc: boolean, verificationStatus?: string) {
  if (!hasDoc) {
    return { label: "Missing", tone: "border-rose-200 bg-rose-50 text-rose-700" };
  }
  if (verificationStatus === "APPROVED") {
    return { label: "Verified", tone: "border-emerald-200 bg-emerald-50 text-emerald-700" };
  }
  if (verificationStatus === "CHANGES_REQUESTED") {
    return { label: "Changes Required", tone: "border-amber-200 bg-amber-50 text-amber-800" };
  }
  if (verificationStatus === "PENDING_REVIEW" || verificationStatus === "SUBMITTED") {
    return { label: "Pending Review", tone: "border-amber-200 bg-amber-50 text-amber-800" };
  }
  return { label: "Uploaded", tone: "border-slate-200 bg-slate-100 text-slate-700" };
}

function todayIso(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
}

export function DoctorProfileReviewView({
  data,
  onEditStep,
}: {
  data: ReviewDraftData;
  onEditStep: (stepIndex: number, focusField?: string) => void;
}) {
  const [bioExpanded, setBioExpanded] = useState(false);

  const p = data.profile;
  const pd = p?.professionalData;
  const u = data.user;
  const v = data.verification;

  const photoUrl = pd?.personal?.avatarFileId ? `/api/files/${pd.personal.avatarFileId}` : null;
  const initials = (u?.name || "DR")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");

  const statusMeta = getStatusBadge(v?.status, Boolean(pd?.isDraft));
  const selectedModes =
    Array.isArray(pd?.consultation?.selectedModes) && pd.consultation.selectedModes.length > 0
      ? pd.consultation.selectedModes
      : p?.modes === "ONLINE"
        ? ["VIDEO"]
        : p?.modes === "IN_PERSON"
          ? ["IN_PERSON"]
          : ["IN_PERSON", "VIDEO"];

  const feeInPerson = ((p?.feeInPersonMinor ?? 0) / 100).toFixed(0);
  const feeOnline = ((p?.feeOnlineMinor ?? 0) / 100).toFixed(0);
  const feeChat = String(pd?.consultation?.feeChat ?? "0");

  const languages = (pd?.personal?.languages || []).filter(
    (l) => l && !/^other(\s*\/\s*add custom language)?$/i.test(l.trim()),
  );
  const services = (pd?.specialization?.services || []).filter(Boolean);
  const qualificationsList = pd?.education?.qualificationsList || [];
  const schedule: DoctorDaySchedule[] = pd?.consultation?.schedule || [];
  const workingDaysCount = schedule.filter((d) => d.enabled).length;

  const todayKey = todayIso();
  const allBlockedDates = pd?.consultation?.blockedDates || [];
  const upcomingBlockedDates = allBlockedDates.filter((d) => d >= todayKey).sort();
  const pastBlockedCount = allBlockedDates.length - upcomingBlockedDates.length;

  const galleryImages = pd?.gallery?.images || [];
  const docs = v?.documents || [];
  const docSlots = [
    { kind: "GOVERNMENT_ID", label: "Government ID" },
    { kind: "MEDICAL_REGISTRATION_CERTIFICATE", label: "Medical Registration Certificate" },
    { kind: "MEDICAL_LICENSE", label: "Medical License" },
  ] as const;

  const sectionChecks = [
    Boolean((u?.name || pd?.personal?.doctorName) && u?.phone),
    Boolean(p?.specialization && p?.registrationNumber && p?.bio && languages.length > 0),
    Boolean(p?.clinicName && p?.clinicAddress && p?.city),
    Boolean(selectedModes.length > 0),
    Boolean(workingDaysCount > 0),
    Boolean(pd?.payout?.upiId && pd?.payout?.accountHolderName),
    Boolean(
      docSlots.every((slot) => docs.some((d) => d.kind === slot.kind)) &&
        pd?.declarations?.accurateInfo &&
        pd?.declarations?.agreeToPartnerTerms &&
        pd?.declarations?.understandVerificationPolicy,
    ),
  ];
  const completedSections = sectionChecks.filter(Boolean).length;
  const completionPct = Math.round((completedSections / sectionChecks.length) * 100);
  const lastUpdated = pd?.lastSavedAt || p?.updatedAt || v?.updatedAt;

  const bioText = p?.bio?.trim() || "";
  const isLongBio = bioText.length > 280 || bioText.split("\n").length > 4;

  // Build authentic timeline events from actual database records
  const timelineEvents: Array<{ id: string; title: string; detail?: string; at: string }> = [];
  if (u?.createdAt) {
    timelineEvents.push({ id: "reg", title: "Account registered", at: u.createdAt });
  }
  if (u?.emailVerified && u?.createdAt) {
    timelineEvents.push({ id: "email", title: "Email verified", at: u.createdAt });
  }
  if (v?.submittedAt) {
    timelineEvents.push({
      id: "sub",
      title: "Application submitted for verification",
      at: v.submittedAt,
    });
  }
  if (Array.isArray(v?.history)) {
    for (const h of v.history) {
      timelineEvents.push({
        id: h.id,
        title: `Status updated: ${h.toStatus.replaceAll("_", " ")}`,
        detail: h.note || undefined,
        at: h.createdAt,
      });
    }
  }
  timelineEvents.sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime());

  return (
    <div className="min-w-0 max-w-full space-y-5">
      {/* 1. Premium Doctor Profile Overview Header */}
      <article className="surface min-w-0 p-5 sm:p-7">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex min-w-0 flex-col gap-4 sm:flex-row sm:items-center">
            {photoUrl ? (
              <img
                src={photoUrl}
                alt={u?.name || "Doctor profile"}
                className="h-24 w-24 shrink-0 rounded-2xl border border-line object-cover shadow-sm sm:h-28 sm:w-28"
              />
            ) : (
              <div className="grid h-24 w-24 shrink-0 place-items-center rounded-2xl border border-[var(--rose-border)] bg-[var(--rose-soft)] text-2xl font-bold text-[var(--primary-button)] sm:h-28 sm:w-28">
                {initials}
              </div>
            )}

            <div className="min-w-0 space-y-2">
              <div className="flex flex-wrap items-center gap-2.5">
                <h2 className="text-2xl font-bold tracking-tight text-[var(--navy)] sm:text-[26px] [overflow-wrap:anywhere]">
                  {u?.name || "Doctor Profile"}
                </h2>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold ${statusMeta.tone}`}
                >
                  {v?.status === "APPROVED" ? (
                    <CheckCircle2 className="h-3.5 w-3.5" />
                  ) : (
                    <Clock className="h-3.5 w-3.5" />
                  )}
                  <span>{statusMeta.label}</span>
                </span>
              </div>

              <p className="text-sm font-semibold text-[var(--primary-button)] [overflow-wrap:anywhere]">
                {p?.specialization || "Specialization not set"}
                {p?.qualifications ? ` · ${p.qualifications}` : ""}
              </p>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-[var(--text-gray)]">
                <span className="inline-flex items-center gap-1.5">
                  <Award className="h-3.5 w-3.5 shrink-0 text-muted" />
                  <span>{p?.experienceYears ?? 0} years experience</span>
                </span>
                {p?.clinicName || p?.city ? (
                  <span className="inline-flex items-center gap-1.5 [overflow-wrap:anywhere]">
                    <MapPin className="h-3.5 w-3.5 shrink-0 text-muted" />
                    <span>{[p?.clinicName, p?.city].filter(Boolean).join(", ")}</span>
                  </span>
                ) : null}
                {lastUpdated ? (
                  <span className="inline-flex items-center gap-1.5 text-muted">
                    <Clock className="h-3.5 w-3.5 shrink-0" />
                    <span>Updated {new Date(lastUpdated).toLocaleDateString("en-IN")}</span>
                  </span>
                ) : null}
              </div>

              {/* Active Consultation Mode Chips */}
              <div className="flex flex-wrap gap-2 pt-1">
                {selectedModes.includes("IN_PERSON") ? (
                  <span className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-[#f8fafc] px-2.5 py-1 text-xs font-semibold text-[var(--navy)]">
                    <Building2 className="h-3.5 w-3.5 text-[var(--primary-button)]" />
                    <span>In-Person · {Number(feeInPerson) === 0 ? "Free" : `₹${feeInPerson}`}</span>
                  </span>
                ) : null}
                {selectedModes.includes("VIDEO") ? (
                  <span className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-[#f8fafc] px-2.5 py-1 text-xs font-semibold text-[var(--navy)]">
                    <Video className="h-3.5 w-3.5 text-[var(--primary-button)]" />
                    <span>Video · {Number(feeOnline) === 0 ? "Free" : `₹${feeOnline}`}</span>
                  </span>
                ) : null}
                {selectedModes.includes("CHAT") ? (
                  <span className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-[#f8fafc] px-2.5 py-1 text-xs font-semibold text-[var(--navy)]">
                    <MessageSquare className="h-3.5 w-3.5 text-[var(--primary-button)]" />
                    <span>Chat · {Number(feeChat) === 0 ? "Free" : `₹${feeChat}`}</span>
                  </span>
                ) : null}
              </div>
            </div>
          </div>

          <div className="flex shrink-0 flex-wrap gap-2">
            <button
              type="button"
              onClick={() => onEditStep(0)}
              className="bg-brand inline-flex items-center gap-2 text-xs font-bold"
            >
              <Edit3 className="h-3.5 w-3.5" />
              <span>Edit Profile</span>
            </button>
          </div>
        </div>
      </article>

      {/* 2. Profile Readiness & Verification Status */}
      <article className="surface min-w-0 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-bold text-[var(--navy)]">
                Profile Readiness &amp; Verification Status
              </h3>
              <span className="text-xs font-semibold text-muted">
                · {completedSections} of {sectionChecks.length} sections complete
              </span>
            </div>
            <p className="text-xs text-[var(--text-gray)]">{statusMeta.description}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-bold text-[var(--primary-button)]">{completionPct}%</span>
            {v?.status === "APPROVED" ? (
              <Link href="/doctors/dashboard" className="btn-secondary text-xs font-semibold">
                Go to Doctor Dashboard
              </Link>
            ) : (
              <Link href="/doctors/verification-status" className="btn-secondary text-xs font-semibold">
                View Application Status
              </Link>
            )}
          </div>
        </div>

        <div className="mt-3 h-2 overflow-hidden rounded-full bg-[var(--rose-soft)]">
          <div
            className="h-full rounded-full bg-[var(--primary-button)] transition-all duration-500 motion-reduce:transition-none"
            style={{ width: `${completionPct}%` }}
          />
        </div>

        {v?.submittedAt ? (
          <p className="mt-2.5 text-xs text-muted">
            Submitted for verification on {new Date(v.submittedAt).toLocaleString("en-IN")}
          </p>
        ) : null}

        {v?.reviewNote ? (
          <div className="mt-3 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <div className="min-w-0 [overflow-wrap:anywhere]">
              <span className="font-bold">Administrative Feedback: </span>
              <span className="whitespace-pre-wrap">{v.reviewNote}</span>
            </div>
          </div>
        ) : null}
      </article>

      {/* 3. Personal Information & Professional Credentials (items-start, no equal-height stretch) */}
      <div className="grid min-w-0 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)]">
        {/* Personal Information */}
        <article className="surface h-fit min-w-0 p-5 space-y-4">
          <div className="flex items-center justify-between gap-2 border-b border-line pb-3">
            <div className="flex items-center gap-2 min-w-0">
              <UserIcon className="h-4 w-4 shrink-0 text-[var(--primary-button)]" />
              <h3 className="text-base font-bold text-[var(--navy)]">Personal Information</h3>
            </div>
            <button
              type="button"
              onClick={() => onEditStep(0)}
              className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-[var(--primary-button)] hover:underline"
            >
              <Edit3 className="h-3.5 w-3.5" />
              <span>Edit Personal Information</span>
            </button>
          </div>

          <dl className="grid gap-3 text-sm">
            <div className="min-w-0">
              <dt className="text-xs font-semibold text-muted">Doctor Name</dt>
              <dd className="mt-0.5 font-semibold text-[var(--navy)] [overflow-wrap:anywhere]">
                {u?.name || "—"}
              </dd>
            </div>

            <div className="min-w-0">
              <dt className="text-xs font-semibold text-muted">Registered Email</dt>
              <dd className="mt-0.5 flex flex-wrap items-center gap-2 font-medium text-[var(--navy)] [overflow-wrap:anywhere]">
                <span className="inline-flex items-center gap-1.5 min-w-0">
                  <Mail className="h-3.5 w-3.5 shrink-0 text-muted" />
                  <span className="[overflow-wrap:anywhere]">{u?.email || "—"}</span>
                </span>
                {u?.emailVerified ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                    <Check className="h-3 w-3" /> Verified
                  </span>
                ) : null}
              </dd>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="min-w-0">
                <dt className="text-xs font-semibold text-muted">Phone Number</dt>
                <dd className="mt-0.5 inline-flex items-center gap-1.5 font-medium text-[var(--navy)] [overflow-wrap:anywhere]">
                  <Phone className="h-3.5 w-3.5 shrink-0 text-muted" />
                  <span>{u?.phone || "—"}</span>
                </dd>
              </div>
              <div className="min-w-0">
                <dt className="text-xs font-semibold text-muted">Gender</dt>
                <dd className="mt-0.5 font-medium text-[var(--navy)]">
                  {formatGender(pd?.personal?.gender)}
                </dd>
              </div>
            </div>
          </dl>
        </article>

        {/* Professional Credentials */}
        <article className="surface h-fit min-w-0 p-5 space-y-4">
          <div className="flex items-center justify-between gap-2 border-b border-line pb-3">
            <div className="flex items-center gap-2 min-w-0">
              <Stethoscope className="h-4 w-4 shrink-0 text-[var(--primary-button)]" />
              <h3 className="text-base font-bold text-[var(--navy)]">Professional Credentials</h3>
            </div>
            <button
              type="button"
              onClick={() => onEditStep(1)}
              className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-[var(--primary-button)] hover:underline"
            >
              <Edit3 className="h-3.5 w-3.5" />
              <span>Edit Professional Details</span>
            </button>
          </div>

          <dl className="grid gap-3 sm:grid-cols-3 text-sm">
            <div className="min-w-0">
              <dt className="text-xs font-semibold text-muted">Primary Specialization</dt>
              <dd className="mt-0.5 font-semibold text-[var(--navy)] [overflow-wrap:anywhere]">
                {p?.specialization || "—"}
              </dd>
            </div>
            <div className="min-w-0">
              <dt className="text-xs font-semibold text-muted">Medical Registration No.</dt>
              <dd className="mt-0.5 font-semibold text-[var(--navy)] [overflow-wrap:anywhere]">
                {p?.registrationNumber || "—"}
              </dd>
            </div>
            <div className="min-w-0">
              <dt className="text-xs font-semibold text-muted">Years of Experience</dt>
              <dd className="mt-0.5 font-semibold text-[var(--navy)]">
                {p?.experienceYears ?? 0} years
              </dd>
            </div>
          </dl>

          <div className="space-y-2 border-t border-line/70 pt-3">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-muted">
              <GraduationCap className="h-3.5 w-3.5 text-[var(--primary-button)]" />
              <span>Medical Qualifications</span>
            </div>
            {qualificationsList.length > 0 ? (
              <div className="grid gap-2.5 sm:grid-cols-2">
                {qualificationsList.map((q, idx) => (
                  <div
                    key={q.id || idx}
                    className="min-w-0 rounded-xl border border-line bg-[#f8fafc] p-3"
                  >
                    <p className="text-sm font-bold text-[var(--navy)] [overflow-wrap:anywhere]">
                      {q.degreeName || "Qualification"}
                    </p>
                    <p className="mt-0.5 text-xs text-[var(--text-gray)] [overflow-wrap:anywhere]">
                      {q.university || "Institution not specified"}
                    </p>
                    {q.completionYear ? (
                      <p className="mt-1 text-[11px] font-medium text-muted">
                        Graduation Year: {q.completionYear}
                      </p>
                    ) : null}
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm font-medium text-[var(--navy)] [overflow-wrap:anywhere]">
                {p?.qualifications || "—"}
              </p>
            )}
          </div>
        </article>
      </div>

      {/* 4. About the Doctor (Dedicated Biography Section with Read More / Read Less) */}
      <article className="surface min-w-0 p-5 space-y-3">
        <div className="flex items-center justify-between gap-2 border-b border-line pb-3">
          <h3 className="text-base font-bold text-[var(--navy)]">About the Doctor</h3>
          <button
            type="button"
            onClick={() => onEditStep(1, "bio")}
            className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-[var(--primary-button)] hover:underline"
          >
            <Edit3 className="h-3.5 w-3.5" />
            <span>Edit Biography</span>
          </button>
        </div>

        {bioText ? (
          <div className="min-w-0">
            <p
              className={`text-sm leading-relaxed text-[var(--text-dark)] whitespace-pre-wrap [overflow-wrap:anywhere] ${
                isLongBio && !bioExpanded ? "line-clamp-5" : ""
              }`}
            >
              {bioText}
            </p>
            {isLongBio ? (
              <button
                type="button"
                onClick={() => setBioExpanded((prev) => !prev)}
                className="mt-2 text-xs font-semibold text-[var(--primary-button)] hover:underline"
              >
                {bioExpanded ? "Read Less" : "Read More"}
              </button>
            ) : null}
          </div>
        ) : (
          <p className="text-xs text-muted">No professional biography added yet.</p>
        )}
      </article>

      {/* 5. Services Offered & Languages Spoken */}
      <div className="grid min-w-0 items-start gap-5 lg:grid-cols-2">
        <article className="surface h-fit min-w-0 p-5 space-y-3">
          <div className="flex items-center justify-between gap-2 border-b border-line pb-3">
            <h3 className="text-base font-bold text-[var(--navy)]">Languages Spoken</h3>
            <button
              type="button"
              onClick={() => onEditStep(1)}
              className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-[var(--primary-button)] hover:underline"
            >
              <Edit3 className="h-3.5 w-3.5" />
              <span>Edit</span>
            </button>
          </div>
          {languages.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {languages.map((lang) => (
                <span
                  key={lang}
                  className="inline-flex items-center rounded-full border border-[var(--rose-border)] bg-[var(--rose-soft)] px-3 py-1 text-xs font-semibold text-[var(--primary-button)] [overflow-wrap:anywhere]"
                >
                  {lang}
                </span>
              ))}
            </div>
          ) : (
            <p className="text-xs text-muted">No languages specified.</p>
          )}
        </article>

        <article className="surface h-fit min-w-0 p-5 space-y-3">
          <div className="flex items-center justify-between gap-2 border-b border-line pb-3">
            <h3 className="text-base font-bold text-[var(--navy)]">Services Offered</h3>
            <button
              type="button"
              onClick={() => onEditStep(1)}
              className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-[var(--primary-button)] hover:underline"
            >
              <Edit3 className="h-3.5 w-3.5" />
              <span>Edit</span>
            </button>
          </div>
          {services.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {services.map((svc) => (
                <span
                  key={svc}
                  className="inline-flex items-center rounded-full border border-line bg-[#f8fafc] px-3 py-1 text-xs font-medium text-[var(--navy)] [overflow-wrap:anywhere]"
                >
                  {svc}
                </span>
              ))}
            </div>
          ) : (
            <p className="text-xs text-muted">No services listed.</p>
          )}
        </article>
      </div>

      {/* 6. Clinic & Location + Consultation Modes & Fees */}
      <div className="grid min-w-0 items-start gap-5 lg:grid-cols-2">
        {/* Clinic & Location */}
        <article className="surface h-fit min-w-0 p-5 space-y-3">
          <div className="flex items-center justify-between gap-2 border-b border-line pb-3">
            <div className="flex items-center gap-2 min-w-0">
              <Building2 className="h-4 w-4 shrink-0 text-[var(--primary-button)]" />
              <h3 className="text-base font-bold text-[var(--navy)]">Clinic &amp; Location</h3>
            </div>
            <button
              type="button"
              onClick={() => onEditStep(2)}
              className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-[var(--primary-button)] hover:underline"
            >
              <Edit3 className="h-3.5 w-3.5" />
              <span>Edit Clinic Details</span>
            </button>
          </div>

          <div className="min-w-0 space-y-1.5 text-sm">
            <p className="font-bold text-[var(--navy)] [overflow-wrap:anywhere]">
              {p?.clinicName || "—"}
            </p>
            <p className="text-[var(--text-gray)] [overflow-wrap:anywhere]">
              {p?.clinicAddress || "—"}
            </p>
            <p className="text-xs text-[var(--text-gray)] [overflow-wrap:anywhere]">
              {[
                p?.city || pd?.clinic?.district,
                pd?.clinic?.state,
                pd?.clinic?.country,
                pd?.clinic?.pinCode,
              ]
                .filter(Boolean)
                .join(", ")}
            </p>
            {typeof pd?.clinic?.latitude === "number" && typeof pd?.clinic?.longitude === "number" ? (
              <p className="pt-1 text-[11px] text-muted">
                Map coordinates: {pd.clinic.latitude.toFixed(4)}, {pd.clinic.longitude.toFixed(4)}
              </p>
            ) : null}
          </div>

          {pd?.clinic?.googleMapsUrl ? (
            <a
              href={pd.clinic.googleMapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--primary-button)] hover:underline"
            >
              <MapPin className="h-3.5 w-3.5" />
              <span>View Location on Google Maps</span>
              <ExternalLink className="h-3 w-3" />
            </a>
          ) : null}
        </article>

        {/* Consultation Modes & Fees (Selected Modes Only) */}
        <article className="surface h-fit min-w-0 p-5 space-y-4">
          <div className="flex items-center justify-between gap-2 border-b border-line pb-3">
            <div className="flex items-center gap-2 min-w-0">
              <Video className="h-4 w-4 shrink-0 text-[var(--primary-button)]" />
              <h3 className="text-base font-bold text-[var(--navy)]">Consultation Modes &amp; Fees</h3>
            </div>
            <button
              type="button"
              onClick={() => onEditStep(3)}
              className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-[var(--primary-button)] hover:underline"
            >
              <Edit3 className="h-3.5 w-3.5" />
              <span>Edit Consultation &amp; Fees</span>
            </button>
          </div>

          <div className="grid gap-2.5 sm:grid-cols-2">
            {selectedModes.includes("IN_PERSON") ? (
              <div className="rounded-xl border border-line bg-[#f8fafc] p-3.5">
                <div className="flex items-center gap-2 text-xs font-bold text-[var(--navy)]">
                  <Building2 className="h-4 w-4 text-[var(--primary-button)]" />
                  <span>In-Person Consultation</span>
                </div>
                <p className="mt-1.5 text-lg font-bold text-[var(--navy)]">
                  {Number(feeInPerson) === 0 ? "Free Consultation" : `₹${feeInPerson}`}
                </p>
                <p className="text-[11px] text-muted">Per consultation</p>
              </div>
            ) : null}

            {selectedModes.includes("VIDEO") ? (
              <div className="rounded-xl border border-line bg-[#f8fafc] p-3.5">
                <div className="flex items-center gap-2 text-xs font-bold text-[var(--navy)]">
                  <Video className="h-4 w-4 text-[var(--primary-button)]" />
                  <span>Video Consultation</span>
                </div>
                <p className="mt-1.5 text-lg font-bold text-[var(--navy)]">
                  {Number(feeOnline) === 0 ? "Free Consultation" : `₹${feeOnline}`}
                </p>
                <p className="text-[11px] text-muted">Per consultation</p>
              </div>
            ) : null}

            {selectedModes.includes("CHAT") ? (
              <div className="rounded-xl border border-line bg-[#f8fafc] p-3.5">
                <div className="flex items-center gap-2 text-xs font-bold text-[var(--navy)]">
                  <MessageSquare className="h-4 w-4 text-[var(--primary-button)]" />
                  <span>Chat Consultation</span>
                </div>
                <p className="mt-1.5 text-lg font-bold text-[var(--navy)]">
                  {Number(feeChat) === 0 ? "Free Consultation" : `₹${feeChat}`}
                </p>
                <p className="text-[11px] text-muted">Per consultation</p>
              </div>
            ) : null}
          </div>

          <div className="flex flex-wrap gap-x-5 gap-y-1.5 border-t border-line/70 pt-3 text-xs text-[var(--text-gray)]">
            <span>
              <strong className="text-[var(--navy)]">Auto-Confirm:</strong>{" "}
              {pd?.consultation?.autoConfirm ? "Enabled" : "Manual"}
            </span>
            <span>
              <strong className="text-[var(--navy)]">Emergency Consultation:</strong>{" "}
              {pd?.consultation?.emergencyAvailable ? "Available" : "Not Available"}
            </span>
          </div>
        </article>
      </div>

      {/* 7. Hospital / Clinic Gallery */}
      {galleryImages.length > 0 ? (
        <div className="space-y-2">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => onEditStep(6, "gallery")}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--primary-button)] hover:underline"
            >
              <Edit3 className="h-3.5 w-3.5" />
              <span>Edit Gallery</span>
            </button>
          </div>
          <DoctorGalleryViewer images={galleryImages} clinicName={p?.clinicName || "Clinic"} />
        </div>
      ) : (
        <article className="surface min-w-0 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ImagePlus className="h-4 w-4 text-[var(--primary-button)]" />
              <div>
                <h3 className="text-base font-bold text-[var(--navy)]">Hospital / Clinic Gallery</h3>
                <p className="text-xs text-muted">
                  No clinic gallery photographs uploaded yet.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onEditStep(6, "gallery")}
              className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-[var(--primary-button)] hover:underline"
            >
              <Edit3 className="h-3.5 w-3.5" />
              <span>Edit Gallery</span>
            </button>
          </div>
        </article>
      )}

      {/* 8. Weekly Schedule & Availability (Full-width) */}
      <article className="surface min-w-0 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 text-[var(--primary-button)]" />
            <h3 className="text-base font-bold text-[var(--navy)]">
              Weekly Schedule &amp; Availability
            </h3>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            {v?.status === "APPROVED" ? (
              <Link
                href="/doctors/dashboard/availability"
                className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--primary-button)] hover:underline"
              >
                <Edit3 className="h-3.5 w-3.5" />
                <span>Edit Availability</span>
              </Link>
            ) : (
              <button
                type="button"
                onClick={() => onEditStep(4)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--primary-button)] hover:underline"
              >
                <Edit3 className="h-3.5 w-3.5" />
                <span>Edit Availability</span>
              </button>
            )}
          </div>
        </div>

        {/* Summary Strip */}
        <div className="flex flex-wrap gap-3 text-xs">
          <span className="rounded-lg border border-line bg-[#f8fafc] px-3 py-1.5 font-medium text-[var(--navy)]">
            Working Days: <strong>{workingDaysCount} of 7</strong>
          </span>
          <span className="rounded-lg border border-line bg-[#f8fafc] px-3 py-1.5 font-medium text-[var(--navy)]">
            Appointment Duration: <strong>{pd?.consultation?.durationMinutes || 30} min</strong>
          </span>
          <span className="rounded-lg border border-line bg-[#f8fafc] px-3 py-1.5 font-medium text-[var(--navy)]">
            Buffer Time: <strong>{pd?.consultation?.bufferMinutes || 0} min</strong>
          </span>
          {pd?.consultation?.breakStart && pd?.consultation?.breakEnd ? (
            <span className="rounded-lg border border-line bg-[#f8fafc] px-3 py-1.5 font-medium text-[var(--navy)]">
              Daily Break:{" "}
              <strong>
                {formatTime12h(pd.consultation.breakStart)} – {formatTime12h(pd.consultation.breakEnd)}
              </strong>
            </span>
          ) : null}
        </div>

        {/* Monday - Sunday Grid */}
        <div className="divide-y divide-line rounded-xl border border-line bg-white">
          {WEEKDAYS.map((w) => {
            const dayItem = schedule.find((s) => s.day === w.key);
            const isWorking = Boolean(dayItem?.enabled && dayItem.slots?.length);
            return (
              <div
                key={w.key}
                className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <span className="w-28 shrink-0 text-xs font-bold text-[var(--navy)]">{w.label}</span>
                {isWorking ? (
                  <div className="flex flex-1 flex-wrap gap-2">
                    {dayItem!.slots.map((sl, idx) => (
                      <span
                        key={idx}
                        className="inline-flex items-center rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800"
                      >
                        {formatTime12h(sl.startTime)} – {formatTime12h(sl.endTime)}
                      </span>
                    ))}
                  </div>
                ) : (
                  <span className="flex-1 text-xs font-medium text-muted">Unavailable</span>
                )}
              </div>
            );
          })}
        </div>

        {/* Upcoming Blocked Dates */}
        <div className="space-y-2 border-t border-line/70 pt-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold text-[var(--navy)]">Upcoming Blocked Dates</span>
            {pastBlockedCount > 0 ? (
              <span className="text-[11px] text-muted">
                {pastBlockedCount} past blocked date{pastBlockedCount > 1 ? "s" : ""} archived
              </span>
            ) : null}
          </div>
          {upcomingBlockedDates.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {upcomingBlockedDates.map((d) => (
                <span
                  key={d}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-900"
                >
                  <Calendar className="h-3.5 w-3.5 text-amber-700" />
                  <span>
                    {new Date(`${d}T00:00:00`).toLocaleDateString("en-IN", {
                      month: "short",
                      day: "numeric",
                      year: "numeric",
                    })}
                  </span>
                </span>
              ))}
            </div>
          ) : (
            <p className="text-xs text-muted">No upcoming blocked dates configured.</p>
          )}
        </div>
      </article>

      {/* 9. Private Payout Information & Verification Documents */}
      <div className="grid min-w-0 items-start gap-5 lg:grid-cols-2">
        {/* Private Payout Information */}
        <article className="surface h-fit min-w-0 p-5 space-y-4">
          <div className="flex items-center justify-between gap-2 border-b border-line pb-3">
            <div className="flex items-center gap-2 min-w-0">
              <Lock className="h-4 w-4 shrink-0 text-[var(--primary-button)]" />
              <h3 className="text-base font-bold text-[var(--navy)]">Private Payout Information</h3>
            </div>
            <button
              type="button"
              onClick={() => onEditStep(5)}
              className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-[var(--primary-button)] hover:underline"
            >
              <Edit3 className="h-3.5 w-3.5" />
              <span>Edit Payout Information</span>
            </button>
          </div>

          <dl className="grid gap-3 sm:grid-cols-2 text-sm">
            <div className="min-w-0">
              <dt className="text-xs font-semibold text-muted">Account Holder Name</dt>
              <dd className="mt-0.5 font-medium text-[var(--navy)] [overflow-wrap:anywhere]">
                {pd?.payout?.accountHolderName || "—"}
              </dd>
            </div>
            <div className="min-w-0">
              <dt className="text-xs font-semibold text-muted">Bank Name</dt>
              <dd className="mt-0.5 font-medium text-[var(--navy)] [overflow-wrap:anywhere]">
                {pd?.payout?.bankName || "—"}
              </dd>
            </div>
            <div className="min-w-0">
              <dt className="text-xs font-semibold text-muted">Masked Account Number</dt>
              <dd className="mt-0.5 font-mono text-xs font-semibold text-[var(--navy)]">
                {pd?.payout?.accountNumberMasked || "—"}
              </dd>
            </div>
            <div className="min-w-0">
              <dt className="text-xs font-semibold text-muted">IFSC Code</dt>
              <dd className="mt-0.5 font-mono text-xs font-semibold text-[var(--navy)]">
                {pd?.payout?.ifscCode || "—"}
              </dd>
            </div>
            <div className="min-w-0 sm:col-span-2">
              <dt className="text-xs font-semibold text-muted">Masked UPI ID</dt>
              <dd className="mt-0.5 font-mono text-xs font-semibold text-[var(--navy)] [overflow-wrap:anywhere]">
                {maskUpi(pd?.payout?.upiId)}
              </dd>
            </div>
          </dl>

          <p className="flex items-center gap-1.5 rounded-xl border border-line bg-[#f8fafc] px-3 py-2 text-[11px] text-muted">
            <Lock className="h-3.5 w-3.5 shrink-0" />
            <span>Your payout information is confidential and is not visible to patients.</span>
          </p>
        </article>

        {/* Verification Documents */}
        <article className="surface h-fit min-w-0 p-5 space-y-4">
          <div className="flex items-center justify-between gap-2 border-b border-line pb-3">
            <div className="flex items-center gap-2 min-w-0">
              <FileCheck2 className="h-4 w-4 shrink-0 text-[var(--primary-button)]" />
              <h3 className="text-base font-bold text-[var(--navy)]">Verification Documents</h3>
            </div>
            <button
              type="button"
              onClick={() => onEditStep(6)}
              className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-[var(--primary-button)] hover:underline"
            >
              <Edit3 className="h-3.5 w-3.5" />
              <span>Edit Documents</span>
            </button>
          </div>

          <div className="space-y-2.5">
            {docSlots.map((slot) => {
              const doc = docs.find((d) => d.kind === slot.kind);
              const badge = docStatusMeta(Boolean(doc), v?.status);
              return (
                <div
                  key={slot.kind}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-[#f8fafc] p-3"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <FileText className="h-4 w-4 shrink-0 text-[var(--primary-button)]" />
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[var(--navy)]">{slot.label}</p>
                      <p className="text-[11px] text-muted [overflow-wrap:anywhere]">
                        {doc ? doc.file.fileName : "Not uploaded"}
                      </p>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${badge.tone}`}
                    >
                      {badge.label}
                    </span>
                    {doc ? (
                      <a
                        href={`/api/files/${doc.file.id}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs font-semibold text-[var(--primary-button)] hover:underline"
                      >
                        View
                      </a>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>
        </article>
      </div>

      {/* 10. Verification Declarations & Application Review History */}
      <div className="grid min-w-0 items-start gap-5 lg:grid-cols-2">
        <article className="surface h-fit min-w-0 p-5 space-y-3">
          <div className="flex items-center gap-2 border-b border-line pb-3">
            <ShieldCheck className="h-4 w-4 text-[var(--primary-button)]" />
            <h3 className="text-base font-bold text-[var(--navy)]">Verification Declarations</h3>
          </div>
          <ul className="space-y-2.5 text-xs">
            {[
              {
                label: "Accuracy of Information",
                desc: "All submitted credentials and documents are accurate.",
                checked: Boolean(pd?.declarations?.accurateInfo),
              },
              {
                label: "Partner Terms & Clinical Guidelines",
                desc: "Agreed to Fight D Fear partner terms and clinical standards.",
                checked: Boolean(pd?.declarations?.agreeToPartnerTerms),
              },
              {
                label: "Verification Policy",
                desc: "Acknowledged that administrator approval is required before public listing.",
                checked: Boolean(pd?.declarations?.understandVerificationPolicy),
              },
            ].map((item) => (
              <li key={item.label} className="flex items-start gap-2.5">
                <span
                  className={`mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-full ${
                    item.checked ? "bg-emerald-100 text-emerald-700" : "bg-slate-200 text-slate-500"
                  }`}
                >
                  <Check className="h-3 w-3" />
                </span>
                <div className="min-w-0">
                  <p className="font-semibold text-[var(--navy)]">{item.label}</p>
                  <p className="text-[11px] text-muted">{item.desc}</p>
                </div>
              </li>
            ))}
          </ul>
        </article>

        {timelineEvents.length > 0 ? (
          <article className="surface h-fit min-w-0 p-5 space-y-3">
            <div className="flex items-center gap-2 border-b border-line pb-3">
              <History className="h-4 w-4 text-[var(--primary-button)]" />
              <h3 className="text-base font-bold text-[var(--navy)]">Application Review History</h3>
            </div>
            <ol className="space-y-3 border-l-2 border-[var(--rose-border)] pl-4">
              {timelineEvents.map((ev) => (
                <li key={ev.id} className="min-w-0 space-y-0.5">
                  <p className="text-xs font-bold text-[var(--navy)]">{ev.title}</p>
                  {ev.detail ? (
                    <p className="text-[11px] text-[var(--text-gray)] [overflow-wrap:anywhere]">
                      {ev.detail}
                    </p>
                  ) : null}
                  <p className="text-[10px] text-muted">
                    {new Date(ev.at).toLocaleString("en-IN")}
                  </p>
                </li>
              ))}
            </ol>
          </article>
        ) : null}
      </div>
    </div>
  );
}
