"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import {
  AlertCircle,
  Award,
  Building2,
  CalendarClock,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Edit3,
  ExternalLink,
  Eye,
  FileText,
  Image as ImageIcon,
  Landmark,
  Lock,
  Mail,
  MapPin,
  Phone,
  Scissors,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Star,
  UserCheck,
  X,
} from "lucide-react";
import {
  assessGlowProfile,
  maskAccountNumber,
  type GlowProfileData,
  type GlowSectionId,
} from "@/lib/glow-profile";
import { formatWhen } from "@/lib/time";

const MONDAY_FIRST_DAYS = [
  { day: 1, name: "Monday" },
  { day: 2, name: "Tuesday" },
  { day: 3, name: "Wednesday" },
  { day: 4, name: "Thursday" },
  { day: 5, name: "Friday" },
  { day: 6, name: "Saturday" },
  { day: 0, name: "Sunday" },
];

function fmtMin(m: number) {
  const h = Math.floor(m / 60);
  const min = m % 60;
  const period = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${String(h12).padStart(2, "0")}:${String(min).padStart(2, "0")} ${period}`;
}

function fmtBytes(bytes?: number) {
  if (!bytes || bytes <= 0) return "Size unknown";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatModeLabel(mode: string) {
  if (mode === "IN_SALON") return "In-Salon Services";
  if (mode === "AT_HOME") return "At-Home Services";
  return mode.replaceAll("_", " ");
}

function getStatusMeta(status: string, percent: number) {
  switch (status) {
    case "APPROVED":
      return {
        label: "Verified Provider",
        cls: "border-emerald-200 bg-emerald-50 text-emerald-700",
        desc: "Your credentials are verified and your Glow Space profile is active for bookings.",
      };
    case "PENDING_REVIEW":
      return {
        label: "Awaiting Verification",
        cls: "border-amber-200 bg-amber-50 text-amber-800",
        desc: "Your application is currently in the administrative verification queue.",
      };
    case "CHANGES_REQUESTED":
      return {
        label: "Changes Requested",
        cls: "border-amber-200 bg-amber-50 text-amber-800",
        desc: "An administrator requested updates before your profile can be approved.",
      };
    case "REJECTED":
      return {
        label: "Application Rejected",
        cls: "border-rose-200 bg-rose-50 text-rose-700",
        desc: "Your application did not pass verification. Review the administrator note below.",
      };
    case "SUSPENDED":
      return {
        label: "Account Suspended",
        cls: "border-rose-200 bg-rose-50 text-rose-700",
        desc: "Marketplace visibility and new bookings are currently paused.",
      };
    default:
      return {
        label: percent >= 100 ? "Ready for Submission" : "Profile Incomplete",
        cls: "border-[#fecdd3] bg-[#fff1f2] text-[#e11d48]",
        desc:
          percent >= 100
            ? "All onboarding sections are filled. Submit your profile for verification review."
            : "Complete all required sections and submit your profile for administrator verification.",
      };
  }
}

export type GlowProfileViewProps = {
  user: {
    name: string;
    email: string;
    phone: string | null;
    emailVerified?: boolean;
  };
  profile: GlowProfileData;
  verification: {
    status: string;
    reviewNote?: string | null;
    submittedAt?: string | Date | null;
    reviewedAt?: string | Date | null;
    updatedAt?: string | Date | null;
    documents?: Array<{
      id: string;
      kind: string;
      fileId: string;
      createdAt: string | Date;
      file: { id: string; fileName: string; mimeType: string; sizeBytes: number };
    }>;
  } | null;
  salon: {
    id: string;
    name: string;
    city: string;
    providerType: string;
    acceptingBookings?: boolean;
    photoFileId?: string | null;
    logoFileId?: string | null;
    coverFileId?: string | null;
    services?: Array<{ id: string; name: string; active: boolean }>;
    gallery?: Array<{ id: string; fileId: string; caption: string; isCover: boolean; category: string }>;
    blockedDates?: Array<{ id: string; date: string | Date; reason?: string | null }>;
  } | null;
  reviewStats?: {
    avgRating: number | null;
    count: number;
  };
  onEdit: (section?: GlowSectionId) => void;
};

export function GlowProfileView({
  user,
  profile,
  verification,
  salon,
  reviewStats,
  onEdit,
}: GlowProfileViewProps) {
  const assessment = assessGlowProfile(profile);
  const status = verification?.status || "DRAFT";
  const statusMeta = getStatusMeta(status, assessment.percent);
  const completedSections = assessment.sections.filter((s) => s.complete).length;

  const isIndependent = (salon?.providerType || profile.identity.providerType) === "INDEPENDENT";
  const businessName =
    (isIndependent ? profile.identity.ownerName : salon?.name || profile.identity.businessName) ||
    profile.identity.ownerName ||
    user.name;

  const gallery = salon?.gallery || [];
  const coverGalleryFileId = gallery.find((g) => g.isCover)?.fileId || null;
  const coverFileId = salon?.coverFileId || coverGalleryFileId;
  const avatarFileId = salon?.logoFileId || salon?.photoFileId || null;

  const [avatarFailed, setAvatarFailed] = useState(false);
  const [coverFailed, setCoverFailed] = useState(false);
  const [previewDoc, setPreviewDoc] = useState<{
    kind: string;
    fileId: string;
    fileName: string;
    mimeType: string;
  } | null>(null);
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);

  const initials = businessName
    .split(/\s+/)
    .filter(Boolean)
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  // Merge verification documents with profile.documents metadata
  const docRows = (verification?.documents?.length
    ? verification.documents.map((d) => ({
        kind: d.kind,
        fileId: d.fileId,
        fileName: d.file.fileName,
        mimeType: d.file.mimeType,
        sizeBytes: d.file.sizeBytes,
        createdAt: d.createdAt,
      }))
    : profile.documents.map((d) => ({
        kind: d.kind,
        fileId: d.fileId,
        fileName: d.fileName,
        mimeType: d.fileName.toLowerCase().endsWith(".pdf") ? "application/pdf" : "image/*",
        sizeBytes: d.sizeBytes,
        createdAt: null as string | Date | null,
      })));

  const activeServicesCount = (salon?.services || []).filter((s) => s.active).length;

  return (
    <div className="min-w-0 space-y-5 pb-8">
      {/* 1. Compact Professional Profile Hero */}
      <section className="overflow-hidden rounded-3xl border border-[#e2e8f0] bg-white shadow-xs">
        <div className="relative h-32 w-full sm:h-40">
          {coverFileId && !coverFailed ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={`/api/files/${coverFileId}`}
              alt={`${businessName} cover`}
              onError={() => setCoverFailed(true)}
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="h-full w-full bg-gradient-to-r from-[#fff1f2] via-[#ffe4e6]/70 to-[#fff1f2]" />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/35 via-transparent to-transparent" />
        </div>

        <div className="relative px-5 pt-0 pb-5 sm:px-6">
          <div className="-mt-10 flex flex-col gap-4 sm:-mt-12 sm:flex-row sm:items-end sm:justify-between">
            <div className="flex min-w-0 items-end gap-4">
              {avatarFileId && !avatarFailed ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={`/api/files/${avatarFileId}`}
                  alt={businessName}
                  onError={() => setAvatarFailed(true)}
                  className="h-20 w-20 shrink-0 rounded-2xl border-4 border-white bg-white object-cover shadow-md sm:h-24 sm:w-24"
                />
              ) : (
                <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl border-4 border-white bg-[#fff1f2] text-2xl font-black text-[#e11d48] shadow-md sm:h-24 sm:w-24">
                  {initials || "GS"}
                </div>
              )}

              <div className="min-w-0 pb-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-xl font-black tracking-tight text-[#0f172a] sm:text-2xl [overflow-wrap:anywhere]">
                    {businessName}
                  </h1>
                  <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${statusMeta.cls}`}>
                    {status === "APPROVED" ? <CheckCircle2 className="h-3 w-3" /> : <Clock className="h-3 w-3" />}
                    {statusMeta.label}
                  </span>
                </div>
                <p className="mt-0.5 text-xs font-semibold text-[#475569] sm:text-sm">
                  {profile.identity.ownerName || user.name} · {profile.identity.designation || (isIndependent ? "Independent Stylist" : "Salon Owner")} ·{" "}
                  <span className="text-[#e11d48]">{isIndependent ? "Independent Stylist" : "Salon Studio"}</span>
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => onEdit("identity")}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#f43f5e] px-4 py-2.5 text-xs font-bold text-white shadow-xs transition hover:bg-[#e11d48]"
              >
                <Edit3 className="h-3.5 w-3.5" />
                <span>Edit Profile</span>
              </button>
            </div>
          </div>

          {/* Hero Metadata Strip */}
          <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-[#f1f5f9] pt-3.5 text-xs text-[#475569]">
            <span className="inline-flex items-center gap-1.5 font-semibold">
              <Award className="h-3.5 w-3.5 text-[#e11d48]" />
              {profile.credentials.experienceYears ? `${profile.credentials.experienceYears} years experience` : "Experience pending"}
            </span>
            <span className="inline-flex items-center gap-1.5 font-semibold">
              <Sparkles className="h-3.5 w-3.5 text-[#e11d48]" />
              {profile.credentials.primary || profile.specializations[0] || "Beauty & Wellness"}
            </span>
            <span className="inline-flex items-center gap-1.5 font-semibold">
              <MapPin className="h-3.5 w-3.5 text-[#e11d48]" />
              {[profile.location.city || salon?.city, profile.location.state].filter((v) => v && v !== "Pending").join(", ") || "Location pending"}
            </span>
            <span className="inline-flex items-center gap-1.5 font-semibold">
              <span className={`h-2 w-2 rounded-full ${salon?.acceptingBookings ? "bg-emerald-500" : "bg-slate-400"}`} />
              {salon?.acceptingBookings ? "Accepting Bookings" : "Booking Status: Offline"}
            </span>
            <span className="inline-flex items-center gap-1.5 font-semibold">
              <Star className="h-3.5 w-3.5 text-amber-500" />
              {reviewStats && reviewStats.count > 0 && reviewStats.avgRating !== null
                ? `${reviewStats.avgRating} (${reviewStats.count} reviews)`
                : "No customer reviews yet"}
            </span>
          </div>
        </div>
      </section>

      {/* 2. Profile Completion & Verification Readiness Card */}
      <section className="rounded-2xl border border-[#e2e8f0] bg-white p-5 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-black text-[#0f172a]">Profile Readiness &amp; Verification</h2>
              <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${statusMeta.cls}`}>
                {statusMeta.label}
              </span>
            </div>
            <p className="text-xs text-[#64748b]">{statusMeta.desc}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/salons/verification-status"
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#fecdd3] bg-[#fff1f2] px-3.5 py-2 text-xs font-bold text-[#e11d48] hover:bg-[#ffe4e6]"
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>View Verification Status</span>
            </Link>
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs font-bold">
            <span className="text-[#334155]">{completedSections} of 10 profile sections completed</span>
            <span className={assessment.percent >= 100 ? "text-emerald-700" : "text-[#e11d48]"}>{assessment.percent}%</span>
          </div>
          <div className="h-2.5 overflow-hidden rounded-full bg-[#ffe4e6]">
            <div
              className={`h-full rounded-full transition-all duration-500 ${assessment.percent >= 100 ? "bg-emerald-500" : "bg-[#f43f5e]"}`}
              style={{ width: `${assessment.percent}%` }}
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 border-t border-[#f1f5f9] pt-3 text-xs sm:grid-cols-4">
          <div>
            <span className="block text-[10px] font-bold tracking-wider text-[#64748b] uppercase">Verification State</span>
            <span className="font-bold text-[#0f172a]">{statusMeta.label}</span>
          </div>
          <div>
            <span className="block text-[10px] font-bold tracking-wider text-[#64748b] uppercase">Submitted Date</span>
            <span className="font-bold text-[#0f172a]">{verification?.submittedAt ? formatWhen(verification.submittedAt) : "Not submitted"}</span>
          </div>
          <div>
            <span className="block text-[10px] font-bold tracking-wider text-[#64748b] uppercase">Approval Date</span>
            <span className="font-bold text-[#0f172a]">
              {status === "APPROVED" && verification?.reviewedAt ? formatWhen(verification.reviewedAt) : "Pending approval"}
            </span>
          </div>
          <div>
            <span className="block text-[10px] font-bold tracking-wider text-[#64748b] uppercase">Last Updated</span>
            <span className="font-bold text-[#0f172a]">{verification?.updatedAt ? formatWhen(verification.updatedAt) : "Recently"}</span>
          </div>
        </div>

        {verification?.reviewNote ? (
          <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
            <div>
              <p className="font-bold uppercase tracking-wider text-[10px]">Administrator Note</p>
              <p className="mt-0.5 [overflow-wrap:anywhere]">{verification.reviewNote}</p>
            </div>
          </div>
        ) : null}
      </section>

      {/* 3. Sections 1 & 2: Identity + Credentials */}
      <div className="grid items-start gap-5 lg:grid-cols-2">
        <SectionCard
          number={1}
          title="Business & Personal Identity"
          icon={<Building2 className="h-4 w-4" />}
          editLabel="Edit Details"
          onEdit={() => onEdit("identity")}
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <InfoCell label="Provider Type" value={isIndependent ? "Independent Stylist" : "Salon / Beauty Studio"} />
            <InfoCell label="Business Name" value={salon?.name || profile.identity.businessName || "Not provided"} />
            <InfoCell label="Owner / Lead Name" value={profile.identity.ownerName || user.name} />
            <InfoCell label="Professional Designation" value={profile.identity.designation || "Not provided"} />
            <InfoCell
              label="Registered Email"
              value={user.email}
              icon={<Mail className="h-3.5 w-3.5 text-[#64748b]" />}
              badge={
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                    user.emailVerified ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"
                  }`}
                >
                  {user.emailVerified ? "Verified" : "Unverified"}
                </span>
              }
            />
            <InfoCell label="Mobile Number" value={user.phone || "Not provided"} icon={<Phone className="h-3.5 w-3.5 text-[#64748b]" />} />
            <InfoCell label="WhatsApp Number" value={profile.identity.whatsapp || "Not provided"} />
            <InfoCell label="Year Established" value={profile.identity.yearEstablished || "Not provided"} />
            <InfoCell label="Business Registration Ref" value={profile.identity.registrationDetails || "Not provided"} />
            <InfoCell
              label="Website & Social"
              value={[profile.identity.website, profile.identity.instagram, profile.identity.facebook].filter(Boolean).join(" · ") || "Not provided"}
            />
          </div>
        </SectionCard>

        <SectionCard
          number={2}
          title="Credentials & Experience"
          icon={<Award className="h-4 w-4" />}
          editLabel="Edit Qualifications"
          onEdit={() => onEdit("credentials")}
        >
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <InfoCell label="Primary Qualification" value={profile.credentials.primary || "Not provided"} />
              <InfoCell
                label="Years of Experience"
                value={profile.credentials.experienceYears ? `${profile.credentials.experienceYears} years` : "Not provided"}
              />
            </div>

            <div>
              <p className="mb-1.5 text-[11px] font-bold tracking-wider text-[#64748b] uppercase">Spoken Languages</p>
              {profile.credentials.languages.length ? (
                <div className="flex flex-wrap gap-1.5">
                  {profile.credentials.languages.map((lang) => (
                    <span key={lang} className="rounded-full border border-[#e2e8f0] bg-[#f8fafc] px-2.5 py-1 text-xs font-semibold text-[#0f172a]">
                      {lang}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-[#64748b]">No languages selected.</p>
              )}
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-[#e2e8f0] bg-[#f8fafc] p-3 space-y-1.5">
                <p className="text-[10px] font-bold tracking-wider text-[#64748b] uppercase">Educational Qualifications</p>
                {profile.credentials.qualifications.length ? (
                  profile.credentials.qualifications.map((q, idx) => (
                    <div key={idx} className="rounded-lg border border-[#e2e8f0] bg-white p-2 text-xs">
                      <p className="font-bold text-[#0f172a] [overflow-wrap:anywhere]">{q.title}</p>
                      <p className="text-[#64748b]">
                        {q.institution || "Institution N/A"} · {q.year || "Year N/A"}
                      </p>
                    </div>
                  ))
                ) : (
                  <p className="text-xs text-[#64748b]">No qualifications added.</p>
                )}
              </div>

              <div className="rounded-xl border border-[#e2e8f0] bg-[#f8fafc] p-3 space-y-1.5">
                <p className="text-[10px] font-bold tracking-wider text-[#64748b] uppercase">Certifications</p>
                {profile.credentials.certifications.length ? (
                  profile.credentials.certifications.map((c, idx) => (
                    <div key={idx} className="rounded-lg border border-[#e2e8f0] bg-white p-2 text-xs">
                      <p className="font-bold text-[#0f172a] [overflow-wrap:anywhere]">{c.title}</p>
                      <p className="text-[#64748b]">
                        {c.institution || "Academy N/A"} · {c.year || "Year N/A"}
                      </p>
                    </div>
                  ))
                ) : (
                  <p className="text-xs text-[#64748b]">No optional certifications added.</p>
                )}
              </div>
            </div>

            <InfoCell label="Professional Training" value={profile.credentials.training || "Not provided"} />
          </div>
        </SectionCard>
      </div>

      {/* 4. Sections 3 & 4: Location + Specializations */}
      <div className="grid items-start gap-5 lg:grid-cols-2">
        <SectionCard
          number={3}
          title="Salon & Service Location"
          icon={<MapPin className="h-4 w-4" />}
          editLabel="Edit Location"
          onEdit={() => onEdit("location")}
        >
          <div className="space-y-3 text-xs">
            <div className="rounded-xl border border-[#e2e8f0] bg-[#f8fafc] p-3.5 space-y-1">
              <p className="text-[10px] font-bold tracking-wider text-[#64748b] uppercase">Complete Business Address</p>
              <p className="text-sm font-bold text-[#0f172a]">{profile.location.studioName || businessName}</p>
              <p className="text-[#334155] [overflow-wrap:anywhere]">
                {[profile.location.premises, profile.location.street, profile.location.landmark].filter(Boolean).join(", ") || "Address details pending"}
              </p>
              <p className="text-[#475569]">
                {[profile.location.city, profile.location.district, profile.location.state, profile.location.pincode, profile.location.country]
                  .filter(Boolean)
                  .join(", ") || "City / State pending"}
              </p>
              {profile.location.latitude && profile.location.longitude ? (
                <a
                  href={`https://www.google.com/maps?q=${profile.location.latitude},${profile.location.longitude}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 pt-1 font-bold text-[#e11d48] hover:underline"
                >
                  <MapPin className="h-3.5 w-3.5" />
                  <span>View Location ({profile.location.latitude.toFixed(4)}, {profile.location.longitude.toFixed(4)})</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              ) : (
                <p className="pt-1 font-semibold text-amber-700">Map pin not confirmed yet.</p>
              )}
            </div>
            {profile.location.serviceLocations ? (
              <InfoCell label="At-Home Service Coverage Areas" value={profile.location.serviceLocations} />
            ) : null}
          </div>
        </SectionCard>

        <SectionCard
          number={4}
          title="Specializations & Services"
          icon={<Scissors className="h-4 w-4" />}
          editLabel="Edit Specializations"
          onEdit={() => onEdit("specializations")}
        >
          <div className="space-y-4 text-xs">
            <div>
              <p className="mb-2 text-[11px] font-bold tracking-wider text-[#64748b] uppercase">Selected Profile Specializations</p>
              {profile.specializations.length ? (
                <div className="flex flex-wrap gap-1.5">
                  {profile.specializations.map((spec) => (
                    <span
                      key={spec}
                      className="inline-flex items-center gap-1 rounded-full border border-[#fecdd3] bg-[#fff1f2] px-3 py-1 text-xs font-bold text-[#e11d48]"
                    >
                      <Sparkles className="h-3 w-3" />
                      {spec}
                    </span>
                  ))}
                  {profile.customSpecialization ? (
                    <span className="rounded-full border border-[#e2e8f0] bg-[#f8fafc] px-3 py-1 text-xs font-bold text-[#0f172a]">
                      {profile.customSpecialization}
                    </span>
                  ) : null}
                </div>
              ) : (
                <p className="text-[#64748b]">No specializations selected yet.</p>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#e2e8f0] bg-[#f8fafc] p-3.5">
              <div>
                <p className="font-bold text-[#0f172a]">Published Bookable Services: {activeServicesCount}</p>
                <p className="text-[11px] text-[#64748b]">Profile specializations describe your expertise; actual bookable services are managed separately.</p>
              </div>
              <Link
                href="/salons/services"
                className="inline-flex items-center gap-1 rounded-xl border border-[#fecdd3] bg-white px-3 py-1.5 text-xs font-bold text-[#e11d48] hover:bg-[#fff1f2]"
              >
                Manage Services
              </Link>
            </div>
          </div>
        </SectionCard>
      </div>

      {/* 5. Sections 5 & 6: Client Preferences + Working Hours & Availability */}
      <div className="grid items-start gap-5 lg:grid-cols-2">
        <SectionCard
          number={5}
          title="Client Preferences & Amenities"
          icon={<SlidersHorizontal className="h-4 w-4" />}
          editLabel="Edit Preferences"
          onEdit={() => onEdit("preferences")}
        >
          <div className="space-y-4 text-xs">
            <div className="grid gap-3 sm:grid-cols-2">
              <InfoCell label="Women-Only Space" value={profile.preferences.womenOnly ? "Yes (Women-Only Safe Space)" : "Standard"} />
              <InfoCell
                label="Booking Style"
                value={
                  [
                    profile.preferences.appointmentOnly ? "Appointment Only" : null,
                    profile.preferences.walkIn ? "Walk-in Welcome" : null,
                    profile.preferences.bridal ? "Bridal Bookings" : null,
                  ]
                    .filter(Boolean)
                    .join(", ") || "Standard Appointments"
                }
              />
            </div>

            <div>
              <p className="mb-1.5 text-[11px] font-bold tracking-wider text-[#64748b] uppercase">Service Delivery Modes</p>
              <div className="flex flex-wrap gap-1.5">
                {profile.preferences.modes.length ? (
                  profile.preferences.modes.map((m) => (
                    <span key={m} className="rounded-lg border border-[#fecdd3] bg-[#fff1f2] px-2.5 py-1 font-bold text-[#e11d48]">
                      {formatModeLabel(m)}
                    </span>
                  ))
                ) : (
                  <span className="text-[#64748b]">None selected</span>
                )}
              </div>
            </div>

            <div>
              <p className="mb-1.5 text-[11px] font-bold tracking-wider text-[#64748b] uppercase">Available Amenities</p>
              <div className="flex flex-wrap gap-1.5">
                {profile.preferences.amenities.length ? (
                  profile.preferences.amenities.map((a) => (
                    <span key={a} className="rounded-lg border border-[#e2e8f0] bg-[#f8fafc] px-2.5 py-1 font-semibold text-[#334155]">
                      {a}
                    </span>
                  ))
                ) : (
                  <span className="text-[#64748b]">None selected</span>
                )}
              </div>
            </div>

            <div>
              <p className="mb-1.5 text-[11px] font-bold tracking-wider text-[#64748b] uppercase">Accepted Payment Methods</p>
              <div className="flex flex-wrap gap-1.5">
                {profile.preferences.payments.length ? (
                  profile.preferences.payments.map((p) => (
                    <span key={p} className="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 font-bold text-emerald-700">
                      {p}
                    </span>
                  ))
                ) : (
                  <span className="text-[#64748b]">None selected</span>
                )}
              </div>
            </div>
          </div>
        </SectionCard>

        <SectionCard
          number={6}
          title="Working Hours & Availability"
          icon={<CalendarClock className="h-4 w-4" />}
          editLabel="Edit Availability"
          onEdit={() => onEdit("hours")}
        >
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              <InfoCell label="Slot Interval" value={`${profile.hours.interval} min`} />
              <InfoCell label="Buffer" value={`${profile.hours.buffer} min`} />
              <InfoCell label="Min Notice" value={`${profile.hours.noticeHours}h`} />
              <InfoCell label="Confirmation" value={profile.hours.autoConfirm ? "Auto-confirm" : "Manual"} />
            </div>

            <div className="space-y-1.5">
              {MONDAY_FIRST_DAYS.map(({ day, name }) => {
                const row = profile.hours.days.find((d) => d.day === day);
                const enabled = Boolean(row?.enabled && row.shifts.length);
                return (
                  <div key={day} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#e2e8f0] bg-[#f8fafc] px-3 py-2">
                    <span className="font-bold text-[#0f172a]">{name}</span>
                    <div className="text-right">
                      {enabled && row ? (
                        <>
                          <span className="font-semibold text-[#334155]">
                            {row.shifts.map((s) => `${fmtMin(s.open)} – ${fmtMin(s.close)}`).join(" · ")}
                          </span>
                          {row.breaks?.length ? (
                            <p className="text-[10px] text-[#64748b]">
                              Break: {row.breaks.map((b) => `${fmtMin(b.start)}–${fmtMin(b.end)}`).join(", ")}
                            </p>
                          ) : null}
                        </>
                      ) : (
                        <span className="font-semibold text-[#94a3b8]">Closed</span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {salon?.blockedDates?.length ? (
              <div className="rounded-xl border border-[#e2e8f0] bg-[#f8fafc] p-3">
                <p className="text-[10px] font-bold tracking-wider text-[#64748b] uppercase">Blocked Holidays / Dates</p>
                <p className="mt-1 font-semibold text-[#334155]">
                  {salon.blockedDates.map((b) => new Date(b.date).toLocaleDateString("en-IN")).join(", ")}
                </p>
              </div>
            ) : null}
          </div>
        </SectionCard>
      </div>

      {/* 6. Section 7: Full-Width About & Portfolio */}
      <SectionCard
        number={7}
        title="About & Studio Portfolio"
        icon={<FileText className="h-4 w-4" />}
        editLabel="Edit Biography"
        onEdit={() => onEdit("about")}
      >
        <div className="grid gap-4 md:grid-cols-2">
          <ExpandableTextBlock title="About the Studio" text={profile.about.about} empty="Biography pending." />
          <ExpandableTextBlock title="Hygiene & Safety Practices" text={profile.about.hygiene} empty="Hygiene details pending." />
          <ExpandableTextBlock title="Professional Philosophy" text={profile.about.philosophy} empty="Not provided." />
          <ExpandableTextBlock title="Service Approach" text={profile.about.approach} empty="Not provided." />
          <ExpandableTextBlock title="Experience Highlights" text={profile.about.highlights} empty="Not provided." />
          <ExpandableTextBlock title="Achievements & Recognition" text={profile.about.achievements} empty="Not provided." />
        </div>
      </SectionCard>

      {/* 7. Sections 8 & 9: Private Payout + Verification Documents */}
      <div className="grid items-start gap-5 lg:grid-cols-2">
        <SectionCard
          number={8}
          title="Private Payout Information"
          icon={<Landmark className="h-4 w-4" />}
          editLabel="Edit Payout Details"
          onEdit={() => onEdit("payout")}
        >
          <div className="space-y-3 text-xs">
            <div className="flex items-center gap-2 rounded-xl border border-[#e2e8f0] bg-[#f8fafc] px-3 py-2 text-[#475569]">
              <Lock className="h-3.5 w-3.5 shrink-0 text-[#e11d48]" />
              <span>Private settlement details. Full account numbers are masked and live payouts remain deferred.</span>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <InfoCell label="Account Holder" value={profile.payout.holder || "Not provided"} />
              <InfoCell label="Bank Name" value={profile.payout.bank || "Not provided"} />
              <InfoCell label="Account Type" value={profile.payout.accountType || "Not provided"} />
              <InfoCell label="IFSC Code" value={profile.payout.ifsc || "Not provided"} />
              <InfoCell
                label="Account Reference"
                value={profile.payout.accountMasked ? maskAccountNumber(profile.payout.accountMasked) : "Not provided"}
              />
              <InfoCell label="UPI ID" value={profile.payout.upi || "Not provided"} />
            </div>
          </div>
        </SectionCard>

        <SectionCard
          number={9}
          title="Verification Documents"
          icon={<FileText className="h-4 w-4" />}
          editLabel="Manage Files"
          onEdit={() => onEdit("documents")}
        >
          {docRows.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#cbd5e1] bg-[#f8fafc] p-6 text-center text-xs text-[#64748b]">
              No private verification documents uploaded yet.
            </div>
          ) : (
            <div className="space-y-2.5 text-xs">
              {docRows.map((doc) => (
                <div key={doc.fileId} className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-[#e2e8f0] bg-[#f8fafc] p-3">
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-extrabold text-[#0f172a]">{doc.kind.replaceAll("_", " ")}</span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          status === "APPROVED" ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"
                        }`}
                      >
                        {status === "APPROVED" ? "Verified" : "Submitted"}
                      </span>
                    </div>
                    <p className="truncate text-[#475569] [overflow-wrap:anywhere]">
                      {doc.fileName} · {doc.mimeType} · {fmtBytes(doc.sizeBytes)}
                    </p>
                    {doc.createdAt ? <p className="text-[11px] text-[#64748b]">Uploaded {formatWhen(doc.createdAt)}</p> : null}
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => setPreviewDoc({ kind: doc.kind, fileId: doc.fileId, fileName: doc.fileName, mimeType: doc.mimeType })}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#e2e8f0] bg-white px-2.5 py-1.5 text-xs font-bold text-[#0f172a] hover:bg-slate-50"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      <span>Preview</span>
                    </button>
                    <a
                      href={`/api/files/${doc.fileId}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 rounded-lg bg-[#0f172a] px-2.5 py-1.5 text-xs font-bold text-white hover:bg-slate-800"
                    >
                      Open
                    </a>
                  </div>
                </div>
              ))}
            </div>
          )}
        </SectionCard>
      </div>

      {/* 8. Full-Width Portfolio Gallery */}
      <SectionCard
        number={9}
        title={`Portfolio Gallery (${gallery.length})`}
        icon={<ImageIcon className="h-4 w-4" />}
        editLabel="Manage Files"
        onEdit={() => onEdit("documents")}
      >
        {gallery.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#cbd5e1] bg-[#f8fafc] p-6 text-center text-xs text-[#64748b]">
            No portfolio photographs uploaded yet. Add images to showcase your studio on your public profile.
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {gallery.map((img, idx) => (
              <button
                key={img.id}
                type="button"
                onClick={() => setLightboxIdx(idx)}
                className="group relative aspect-[4/3] overflow-hidden rounded-xl border border-[#e2e8f0] bg-slate-100 text-left"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={`/api/files/${img.fileId}`}
                  alt={img.caption || `Studio photo ${idx + 1}`}
                  className="h-full w-full object-cover transition group-hover:scale-105"
                />
                {img.isCover ? (
                  <span className="absolute top-2 left-2 rounded-full bg-[#f43f5e] px-2 py-0.5 text-[10px] font-bold text-white shadow-xs">
                    Cover Image
                  </span>
                ) : null}
              </button>
            ))}
          </div>
        )}
      </SectionCard>

      {/* 9. Section 10: Declarations & Compliance */}
      <SectionCard
        number={10}
        title="Declarations & Compliance"
        icon={<UserCheck className="h-4 w-4" />}
        editLabel="Review Declarations"
        onEdit={() => onEdit("declarations")}
      >
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          <DeclRow label="Accuracy Confirmation" accepted={profile.declarations.accuracy} />
          <DeclRow label="Authorization Confirmation" accepted={profile.declarations.authorization} />
          <DeclRow label="Terms & Standards Acceptance" accepted={profile.declarations.terms} />
          <DeclRow label="Hygiene Policy Acceptance" accepted={profile.declarations.hygiene} />
          <DeclRow label="Privacy & Consent Acceptance" accepted={profile.declarations.privacy} />
        </div>
        <div className="mt-3 flex flex-wrap gap-6 border-t border-[#f1f5f9] pt-3 text-xs text-[#64748b]">
          <span>
            Policy Version: <strong className="text-[#0f172a]">{profile.declarations.policyVersion || "v1.0"}</strong>
          </span>
          <span>
            Accepted Timestamp:{" "}
            <strong className="text-[#0f172a]">
              {profile.declarations.acceptedAt ? formatWhen(profile.declarations.acceptedAt) : "Not accepted yet"}
            </strong>
          </span>
        </div>
      </SectionCard>

      {/* Document Preview Modal */}
      {previewDoc ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4" role="dialog" aria-modal="true">
          <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-[#e2e8f0] bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#f1f5f9] px-5 py-3.5">
              <div className="min-w-0">
                <p className="text-sm font-black text-[#0f172a]">{previewDoc.kind.replaceAll("_", " ")}</p>
                <p className="truncate text-xs text-[#64748b]">{previewDoc.fileName}</p>
              </div>
              <button type="button" onClick={() => setPreviewDoc(null)} className="rounded-lg p-1.5 text-[#64748b] hover:bg-slate-100" aria-label="Close document preview">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 overflow-auto bg-slate-50 p-4">
              {previewDoc.mimeType.startsWith("image/") ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={`/api/files/${previewDoc.fileId}`} alt={previewDoc.fileName} className="mx-auto max-h-[70vh] rounded-xl object-contain" />
              ) : (
                <iframe title={previewDoc.fileName} src={`/api/files/${previewDoc.fileId}`} className="h-[68vh] w-full rounded-xl border border-[#e2e8f0] bg-white" />
              )}
            </div>
          </div>
        </div>
      ) : null}

      {/* Full-Size Gallery Lightbox */}
      {lightboxIdx !== null && gallery[lightboxIdx] ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4" role="dialog" aria-modal="true">
          <div className="relative flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#f1f5f9] px-5 py-3">
              <p className="text-xs font-bold text-[#0f172a]">
                Photo {lightboxIdx + 1} of {gallery.length}
                {gallery[lightboxIdx].isCover ? " · Cover Image" : ""}
              </p>
              <button type="button" onClick={() => setLightboxIdx(null)} className="rounded-lg p-1.5 text-[#64748b] hover:bg-slate-100" aria-label="Close lightbox">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="relative flex flex-1 items-center justify-center bg-slate-900 p-4">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={`/api/files/${gallery[lightboxIdx].fileId}`}
                alt={gallery[lightboxIdx].caption || "Portfolio"}
                className="max-h-[68vh] rounded-xl object-contain"
              />
              {gallery.length > 1 ? (
                <>
                  <button
                    type="button"
                    onClick={() => setLightboxIdx((lightboxIdx - 1 + gallery.length) % gallery.length)}
                    className="absolute left-3 rounded-full bg-white/90 p-2 text-[#0f172a] shadow-md hover:bg-white"
                    aria-label="Previous image"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setLightboxIdx((lightboxIdx + 1) % gallery.length)}
                    className="absolute right-3 rounded-full bg-white/90 p-2 text-[#0f172a] shadow-md hover:bg-white"
                    aria-label="Next image"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function SectionCard({
  number,
  title,
  icon,
  editLabel,
  onEdit,
  children,
}: {
  number: number;
  title: string;
  icon: ReactNode;
  editLabel: string;
  onEdit: () => void;
  children: ReactNode;
}) {
  return (
    <article className="min-w-0 rounded-2xl border border-[#e2e8f0] bg-white p-5 shadow-xs space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#f1f5f9] pb-3">
        <div className="flex min-w-0 items-center gap-2">
          <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#fff1f2] text-[11px] font-black text-[#e11d48]">
            {number}
          </span>
          <span className="text-[#e11d48]">{icon}</span>
          <h2 className="truncate text-sm font-black text-[#0f172a]">{title}</h2>
        </div>
        <button
          type="button"
          onClick={onEdit}
          className="inline-flex items-center gap-1 rounded-xl border border-[#fecdd3] bg-[#fff1f2] px-3 py-1.5 text-xs font-bold text-[#e11d48] transition hover:bg-[#ffe4e6]"
        >
          <Edit3 className="h-3 w-3" />
          <span>{editLabel}</span>
        </button>
      </div>
      <div>{children}</div>
    </article>
  );
}

function InfoCell({
  label,
  value,
  icon,
  badge,
}: {
  label: string;
  value: string;
  icon?: ReactNode;
  badge?: ReactNode;
}) {
  return (
    <div className="min-w-0 rounded-xl border border-[#f1f5f9] bg-[#f8fafc] px-3 py-2">
      <p className="text-[10px] font-bold tracking-wider text-[#64748b] uppercase">{label}</p>
      <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
        {icon}
        <span className="min-w-0 text-xs font-bold text-[#0f172a] [overflow-wrap:anywhere]">{value}</span>
        {badge}
      </div>
    </div>
  );
}

function ExpandableTextBlock({ title, text, empty }: { title: string; text?: string; empty: string }) {
  const [expanded, setExpanded] = useState(false);
  const content = text?.trim() || "";
  const isLong = content.length > 260;
  return (
    <div className="min-w-0 rounded-xl border border-[#e2e8f0] bg-[#f8fafc] p-3.5 space-y-1">
      <p className="text-xs font-extrabold text-[#0f172a]">{title}</p>
      <p className="text-xs leading-relaxed text-[#334155] [overflow-wrap:anywhere]">
        {!content ? empty : isLong && !expanded ? `${content.slice(0, 260)}…` : content}
      </p>
      {isLong ? (
        <button type="button" onClick={() => setExpanded((prev) => !prev)} className="text-xs font-bold text-[#e11d48] hover:underline">
          {expanded ? "Show Less" : "Read More"}
        </button>
      ) : null}
    </div>
  );
}

function DeclRow({ label, accepted }: { label: string; accepted: boolean }) {
  return (
    <div className="flex items-center justify-between gap-2 rounded-xl border border-[#e2e8f0] bg-[#f8fafc] px-3 py-2 text-xs">
      <span className="font-semibold text-[#0f172a]">{label}</span>
      {accepted ? (
        <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-700">
          <CheckCircle2 className="h-3 w-3" />
          Accepted
        </span>
      ) : (
        <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-700">
          <Clock className="h-3 w-3" />
          Pending
        </span>
      )}
    </div>
  );
}
