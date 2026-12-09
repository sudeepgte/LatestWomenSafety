"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  Award,
  Building2,
  CalendarClock,
  Check,
  CheckCircle2,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  Download,
  ExternalLink,
  Eye,
  FileText,
  History,
  Image as ImageIcon,
  Landmark,
  Mail,
  MapPin,
  Phone,
  ShieldAlert,
  ShieldCheck,
  Square,
  UserCheck,
  X,
  XCircle,
} from "lucide-react";
import { api, ApiClientError } from "@/lib/api-client";
import { maskAccountNumber, type GlowProfileData } from "@/lib/glow-profile";
import { assessGlowProfile } from "@/lib/glow-profile";
import { formatWhen } from "@/lib/time";
import { TonePill } from "@/components/admin/admin-ops-shared";
import { GlowConfirmDialog, GlowVerificationBadge } from "@/components/admin/glow/glow-admin-shared";
import { useToasts } from "@/components/ui/toast";

const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
function fmtMin(m: number) {
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
}
function fmtBytes(bytes: number) {
  if (!bytes || bytes <= 0) return "—";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

type DocItem = {
  id: string;
  kind: string;
  fileId: string;
  createdAt: string | Date;
  fileExists?: boolean;
  file: { id: string; fileName: string; mimeType: string; sizeBytes: number };
};

type HistoryItem = {
  id: string;
  actorId: string | null;
  fromStatus: string | null;
  toStatus: string;
  note: string | null;
  createdAt: string | Date;
};

type GalleryItem = { id: string; fileId: string; caption: string; isCover: boolean };

type Props = {
  request: {
    id: string;
    userId: string;
    status: string;
    reviewNote: string | null;
    submittedAt: string | Date | null;
    reviewedAt: string | Date | null;
    updatedAt: string | Date;
    user: { id: string; name: string; email: string; emailVerified?: boolean; phone: string | null };
    documents: DocItem[];
    history: HistoryItem[];
  };
  salon: {
    id: string;
    name: string;
    city: string;
    providerType: string;
    photoFileId: string | null;
    isDemo: boolean;
    gallery: GalleryItem[];
    blockedDates?: { id: string; date: string | Date; reason?: string | null }[];
  } | null;
  profile: GlowProfileData;
  assessment: ReturnType<typeof assessGlowProfile>;
  actorMap: Record<string, { id: string; name: string; role: string }>;
  stats: {
    servicesCount: number;
    appointmentsCount: number;
    reviewsCount: number;
    avgRating: number | null;
  };
};

type DecisionKind = "APPROVED" | "CHANGES_REQUESTED" | "REJECTED" | "SUSPENDED";
type TabId =
  | "identity"
  | "credentials"
  | "location"
  | "preferences"
  | "about"
  | "payout"
  | "documents"
  | "declarations"
  | "history";

const DECISION_META: Record<
  DecisionKind,
  { title: string; description: string; confirmLabel: string; tone: "emerald" | "amber" | "rose"; requireNote: boolean }
> = {
  APPROVED: {
    title: "Approve Glow Space Provider",
    description: "Approving publishes this provider to the Glow Space marketplace, unlocks studio operations, and notifies the owner.",
    confirmLabel: "Confirm Approval",
    tone: "emerald",
    requireNote: false,
  },
  CHANGES_REQUESTED: {
    title: "Request Profile Changes",
    description: "Move this application to Changes Requested and deliver clear correction instructions to the provider.",
    confirmLabel: "Send Change Request",
    tone: "amber",
    requireNote: true,
  },
  REJECTED: {
    title: "Reject Application",
    description: "Reject this provider application and record the official administrative reason in the audit log.",
    confirmLabel: "Confirm Rejection",
    tone: "rose",
    requireNote: true,
  },
  SUSPENDED: {
    title: "Suspend Verified Provider",
    description: "Suspending immediately hides the provider from public marketplace discovery and blocks new bookings while preserving historical records.",
    confirmLabel: "Confirm Suspension",
    tone: "rose",
    requireNote: true,
  },
};

export function GlowApplicationClient({ request, salon, profile, assessment, actorMap, stats }: Props) {
  const router = useRouter();
  const pushToast = useToasts((s) => s.push);
  const [status, setStatus] = useState(request.status);
  const [tab, setTab] = useState<TabId>("identity");
  const [dialogKind, setDialogKind] = useState<DecisionKind | null>(null);
  const [note, setNote] = useState("");
  const [dialogError, setDialogError] = useState("");
  const [busy, setBusy] = useState(false);
  const [previewDoc, setPreviewDoc] = useState<DocItem | null>(null);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);
  const [copiedRef, setCopiedRef] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);

  const salonName = salon?.name || profile.identity.businessName || request.user.name;
  const providerType = salon?.providerType || profile.identity.providerType || "SALON";
  const isIndependent = providerType === "INDEPENDENT";
  const isSuspended = status === "SUSPENDED";
  const isApproved = status === "APPROVED";
  const shortRef = `APP-${request.id.slice(-8).toUpperCase()}`;

  const initials = salonName
    .split(/\s+/)
    .filter(Boolean)
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  // Provider-type-specific verification checklist
  const checklistItems = [
    { key: "identity", label: "Provider identity verified" },
    ...(!isIndependent ? [{ key: "registration", label: "Business registration verified" }] : []),
    { key: "credentials", label: "Qualifications & certifications reviewed" },
    { key: "location", label: "Salon / service location verified" },
    { key: "hours", label: "Preferences & working hours reviewed" },
    { key: "documents", label: "Uploaded documents inspected" },
    { key: "hygiene", label: "Hygiene & safety declarations reviewed" },
    { key: "terms", label: "Terms & compliance declarations reviewed" },
  ] as const;

  const [checks, setChecks] = useState<Record<string, boolean>>({});
  const checkedCount = checklistItems.filter((c) => Boolean(checks[c.key])).length;

  const requiredDocsCount = isIndependent ? 1 : 2;
  const completedSectionsCount = assessment.sections.filter((s) => s.complete).length;

  const backHref =
    status === "APPROVED"
      ? "/admin/verified-salons"
      : status === "CHANGES_REQUESTED"
        ? "/admin/changes-requested-salons"
        : status === "REJECTED"
          ? "/admin/rejected-salons"
          : status === "SUSPENDED"
            ? "/admin/suspended-salons"
            : "/admin/pending-providers";

  const tabs: Array<{ id: TabId; label: string }> = [
    { id: "identity", label: "1. Identity" },
    { id: "credentials", label: "2. Credentials" },
    { id: "location", label: "3. Location & Services" },
    { id: "preferences", label: "4. Preferences & Hours" },
    { id: "about", label: "5. About & Portfolio" },
    { id: "payout", label: "6. Payout" },
    { id: "documents", label: `7. Docs & Gallery (${request.documents.length})` },
    { id: "declarations", label: "8. Declarations" },
    { id: "history", label: `9. History (${request.history.length})` },
  ];

  async function copyRef() {
    try {
      await navigator.clipboard.writeText(request.id);
      setCopiedRef(true);
      setTimeout(() => setCopiedRef(false), 1800);
    } catch {
      // Clipboard fallback ignored
    }
  }

  async function submitDecision() {
    if (!dialogKind) return;
    const meta = DECISION_META[dialogKind];
    if (meta.requireNote && note.trim().length < 5) {
      setDialogError("Please enter a clear administrative reason (at least 5 characters).");
      return;
    }
    setBusy(true);
    setDialogError("");
    try {
      await api(`/api/admin/verifications/${request.id}`, {
        method: "POST",
        body: JSON.stringify({ decision: dialogKind, note: note.trim() || undefined }),
      });
      setStatus(dialogKind);
      setDialogKind(null);
      setNote("");
      pushToast(`${salonName} moved to ${dialogKind.replaceAll("_", " ")}. Provider notified.`, "ok");
      router.refresh();
    } catch (err) {
      setDialogError(err instanceof ApiClientError ? err.message : "Could not complete decision.");
    } finally {
      setBusy(false);
    }
  }

  const gallery = salon?.gallery || [];

  return (
    <div className="space-y-5 pb-12">
      {/* 1. Compact Application Header + Readiness Summary */}
      <div className="rounded-2xl border border-[#e2e8f0] bg-white p-5 shadow-xs">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="flex min-w-0 items-start gap-4">
            {salon?.photoFileId && !imgFailed ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={`/api/files/${salon.photoFileId}`}
                alt={salonName}
                onError={() => setImgFailed(true)}
                className="h-16 w-16 shrink-0 rounded-2xl border border-[#e2e8f0] object-cover shadow-xs"
              />
            ) : (
              <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border border-[#fecdd3] bg-[#fff1f2] text-lg font-black text-[#e11d48]">
                {initials || "GS"}
              </span>
            )}

            <div className="min-w-0 space-y-1.5">
              <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold text-[#64748b]">
                <Link href="/admin/glow-overview" className="hover:text-[#0f172a]">
                  Glow Space
                </Link>
                <ChevronRight className="h-3 w-3 text-[#94a3b8]" />
                <Link href={backHref} className="hover:text-[#0f172a]">
                  Queue
                </Link>
                <ChevronRight className="h-3 w-3 text-[#94a3b8]" />
                <span className="font-mono text-[#0f172a]">{shortRef}</span>
                <button
                  type="button"
                  onClick={() => void copyRef()}
                  className="inline-flex items-center gap-1 rounded-md border border-[#e2e8f0] bg-[#f8fafc] px-1.5 py-0.5 text-[10px] font-bold text-[#475569] hover:bg-slate-100"
                  title="Copy full application ID"
                >
                  {copiedRef ? <Check className="h-2.5 w-2.5 text-emerald-600" /> : <Copy className="h-2.5 w-2.5" />}
                  <span>{copiedRef ? "Copied" : "Copy ID"}</span>
                </button>
              </nav>

              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl font-black tracking-tight text-[#0f172a] sm:text-2xl [overflow-wrap:anywhere]">
                  {salonName}
                </h1>
                <GlowVerificationBadge status={status} />
                <TonePill label={isIndependent ? "Independent Stylist" : "Salon Studio"} tone="neutral" />
                {salon?.isDemo ? <TonePill label="Demo Seed" tone="neutral" /> : null}
              </div>

              <p className="text-xs text-[#64748b]">
                Lead: <strong className="text-[#334155]">{profile.identity.ownerName || request.user.name}</strong> · Submitted{" "}
                {request.submittedAt ? formatWhen(request.submittedAt) : "Not submitted"} · Updated {formatWhen(request.updatedAt)}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Link
              href={backHref}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#e2e8f0] bg-white px-3.5 py-2 text-xs font-bold text-[#334155] hover:bg-slate-50"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Back to Queue</span>
            </Link>
          </div>
        </div>

        {/* Readiness Summary Strip */}
        <div className="mt-4 grid grid-cols-2 gap-2.5 border-t border-[#f1f5f9] pt-4 sm:grid-cols-3 lg:grid-cols-5">
          <ReadinessCell
            label="Profile Completion"
            value={`${assessment.percent}%`}
            sub={`${completedSectionsCount} of 10 sections`}
            tone={assessment.percent >= 100 ? "emerald" : "amber"}
          />
          <ReadinessCell
            label="Documents Submitted"
            value={`${request.documents.length} / ${requiredDocsCount}`}
            sub={request.documents.length >= requiredDocsCount ? "Files uploaded (unverified)" : "Missing required docs"}
            tone={request.documents.length >= requiredDocsCount ? "emerald" : "rose"}
          />
          <ReadinessCell
            label="Admin Checklist"
            value={`${checkedCount} / ${checklistItems.length}`}
            sub="Manual review progress"
            tone={checkedCount === checklistItems.length ? "emerald" : "slate"}
          />
          <ReadinessCell
            label="Email Verification"
            value={request.user.emailVerified ? "Verified" : "Pending"}
            sub={request.user.email}
            tone={request.user.emailVerified ? "emerald" : "amber"}
          />
          <ReadinessCell
            label="Operations"
            value={`${stats.servicesCount} svc · ${stats.appointmentsCount} bkg`}
            sub={stats.avgRating ? `★ ${stats.avgRating} (${stats.reviewsCount})` : "No reviews yet"}
            tone="slate"
          />
        </div>
      </div>

      {/* 2. Two-Column Desktop Verification Workspace (65-70% Left / 30-35% Sticky Right) */}
      <div className="grid min-w-0 items-start gap-6 lg:grid-cols-[minmax(0,1.65fr)_minmax(0,0.85fr)]">
        {/* LEFT COLUMN: Structured 9 Review Tabs */}
        <div className="min-w-0 space-y-4">
          {/* Scrollable Tab Bar */}
          <div className="overflow-x-auto rounded-2xl border border-[#e2e8f0] bg-white p-1.5 shadow-xs">
            <nav aria-label="Application review sections" className="flex min-w-max gap-1">
              {tabs.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  className={`rounded-xl px-3 py-2 text-xs font-bold whitespace-nowrap transition ${
                    tab === t.id
                      ? "bg-[#f43f5e] text-white shadow-xs"
                      : "text-[#475569] hover:bg-[#fff1f2] hover:text-[#e11d48]"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </nav>
          </div>

          {/* Active Tab Panel */}
          <div className="rounded-2xl border border-[#e2e8f0] bg-white p-5 shadow-xs min-w-0">
            {tab === "identity" ? (
              <div className="space-y-5">
                <SectionTitle icon={<Building2 className="h-4 w-4" />} title="Personal & Business Identity" />
                <div className="grid gap-4 sm:grid-cols-2">
                  <InfoCell label="Provider Type" value={isIndependent ? "Independent Stylist" : "Salon / Beauty Studio"} />
                  <InfoCell label="Business / Brand Name" value={profile.identity.businessName || salonName} />
                  <InfoCell label="Owner / Lead Professional" value={profile.identity.ownerName || request.user.name} />
                  <InfoCell label="Designation" value={profile.identity.designation || "Not provided"} />
                  <InfoCell
                    label="Registered Email"
                    value={request.user.email}
                    icon={<Mail className="h-3.5 w-3.5 text-[#64748b]" />}
                    badge={request.user.emailVerified ? <TonePill label="Verified" tone="success" /> : undefined}
                  />
                  <InfoCell
                    label="Official Mobile"
                    value={request.user.phone || "Not provided"}
                    icon={<Phone className="h-3.5 w-3.5 text-[#64748b]" />}
                  />
                  <InfoCell label="WhatsApp Number" value={profile.identity.whatsapp || "Not provided"} />
                  <InfoCell label="Year Established" value={profile.identity.yearEstablished || "Not provided"} />
                  <InfoCell label="Business Registration Ref" value={profile.identity.registrationDetails || "Not provided"} />
                  <InfoCell label="Website / Social" value={profile.identity.website || profile.identity.instagram || profile.identity.facebook || "Not provided"} />
                </div>
              </div>
            ) : null}

            {tab === "credentials" ? (
              <div className="space-y-5">
                <SectionTitle icon={<Award className="h-4 w-4" />} title="Credentials & Experience" />
                <div className="grid gap-4 sm:grid-cols-2">
                  <InfoCell label="Primary Qualification" value={profile.credentials.primary || "Not provided"} />
                  <InfoCell
                    label="Professional Experience"
                    value={profile.credentials.experienceYears ? `${profile.credentials.experienceYears} years` : "Not provided"}
                  />
                </div>

                <div>
                  <p className="mb-2 text-[11px] font-bold tracking-wider text-[#64748b] uppercase">Spoken Languages</p>
                  {profile.credentials.languages.length ? (
                    <div className="flex flex-wrap gap-1.5">
                      {profile.credentials.languages.map((lang) => (
                        <span key={lang} className="rounded-full border border-[#e2e8f0] bg-[#f8fafc] px-2.5 py-1 text-xs font-semibold text-[#0f172a]">
                          {lang}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-[#64748b]">Not provided</p>
                  )}
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="rounded-xl border border-[#e2e8f0] bg-[#f8fafc] p-3.5 space-y-2">
                    <p className="text-[11px] font-bold tracking-wider text-[#64748b] uppercase">Educational Qualifications</p>
                    {profile.credentials.qualifications.length ? (
                      profile.credentials.qualifications.map((q, idx) => (
                        <div key={idx} className="rounded-lg bg-white p-2.5 text-xs border border-[#e2e8f0]">
                          <p className="font-bold text-[#0f172a]">{q.title || "Qualification"}</p>
                          <p className="text-[#64748b]">
                            {q.institution || "Institution not specified"} · {q.year || "Year N/A"}
                          </p>
                        </div>
                      ))
                    ) : (
                      <p className="text-xs text-[#64748b]">No qualifications added.</p>
                    )}
                  </div>

                  <div className="rounded-xl border border-[#e2e8f0] bg-[#f8fafc] p-3.5 space-y-2">
                    <p className="text-[11px] font-bold tracking-wider text-[#64748b] uppercase">Certifications</p>
                    {profile.credentials.certifications.length ? (
                      profile.credentials.certifications.map((c, idx) => (
                        <div key={idx} className="rounded-lg bg-white p-2.5 text-xs border border-[#e2e8f0]">
                          <p className="font-bold text-[#0f172a]">{c.title || "Certification"}</p>
                          <p className="text-[#64748b]">
                            {c.institution || "Academy not specified"} · {c.year || "Year N/A"}
                          </p>
                        </div>
                      ))
                    ) : (
                      <p className="text-xs text-[#64748b]">Optional · None provided.</p>
                    )}
                  </div>
                </div>

                <InfoCell label="Training History" value={profile.credentials.training || "Not provided"} />
              </div>
            ) : null}

            {tab === "location" ? (
              <div className="space-y-5">
                <SectionTitle icon={<MapPin className="h-4 w-4" />} title="Service Location & Specializations" />
                <div className="rounded-xl border border-[#e2e8f0] bg-[#f8fafc] p-4 space-y-2 text-xs">
                  <p className="text-[11px] font-bold tracking-wider text-[#64748b] uppercase">Studio Address</p>
                  <p className="text-sm font-bold text-[#0f172a]">{profile.location.studioName || salonName}</p>
                  <p className="text-[#334155] [overflow-wrap:anywhere]">
                    {[profile.location.premises, profile.location.street, profile.location.landmark].filter(Boolean).join(", ") || "Street address not provided"}
                  </p>
                  <p className="text-[#475569]">
                    {[profile.location.city, profile.location.district, profile.location.state, profile.location.pincode].filter(Boolean).join(", ") || "City / State not provided"}
                  </p>
                  {profile.location.latitude && profile.location.longitude ? (
                    <a
                      href={`https://www.google.com/maps?q=${profile.location.latitude},${profile.location.longitude}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 pt-1 font-bold text-[#e11d48] hover:underline"
                    >
                      <MapPin className="h-3.5 w-3.5" />
                      <span>
                        Open Verified Map Pin ({profile.location.latitude.toFixed(4)}, {profile.location.longitude.toFixed(4)})
                      </span>
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  ) : (
                    <p className="text-amber-700 font-semibold">Map pin not confirmed yet.</p>
                  )}
                </div>

                {profile.location.serviceLocations ? (
                  <InfoCell label="At-Home Service Coverage" value={profile.location.serviceLocations} />
                ) : null}

                <div>
                  <p className="mb-2 text-[11px] font-bold tracking-wider text-[#64748b] uppercase">Specializations &amp; Service Categories</p>
                  {profile.specializations.length ? (
                    <div className="flex flex-wrap gap-1.5">
                      {profile.specializations.map((s) => (
                        <span key={s} className="rounded-full border border-[#fecdd3] bg-[#fff1f2] px-3 py-1 text-xs font-bold text-[#e11d48]">
                          {s}
                        </span>
                      ))}
                      {profile.customSpecialization ? (
                        <span className="rounded-full border border-[#e2e8f0] bg-[#f8fafc] px-3 py-1 text-xs font-bold text-[#0f172a]">
                          {profile.customSpecialization}
                        </span>
                      ) : null}
                    </div>
                  ) : (
                    <p className="text-xs text-[#64748b]">No specializations selected.</p>
                  )}
                </div>
              </div>
            ) : null}

            {tab === "preferences" ? (
              <div className="space-y-5">
                <SectionTitle icon={<CalendarClock className="h-4 w-4" />} title="Preferences & Weekly Availability" />
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  <InfoCell label="Women-Only Space" value={profile.preferences.womenOnly ? "Yes (Women-Safe)" : "Standard"} />
                  <InfoCell label="Delivery Modes" value={profile.preferences.modes.join(", ") || "Not specified"} />
                  <InfoCell
                    label="Booking Style"
                    value={
                      [profile.preferences.appointmentOnly ? "Appointment Only" : null, profile.preferences.walkIn ? "Walk-in" : null, profile.preferences.bridal ? "Bridal" : null]
                        .filter(Boolean)
                        .join(", ") || "Standard"
                    }
                  />
                  <InfoCell label="Slot Duration" value={`${profile.hours.interval} mins`} />
                  <InfoCell label="Buffer Between Slots" value={`${profile.hours.buffer} mins`} />
                  <InfoCell label="Booking Notice & Confirm" value={`Min ${profile.hours.noticeHours}h · ${profile.hours.autoConfirm ? "Auto-confirm" : "Manual"}`} />
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <p className="mb-1.5 text-[11px] font-bold tracking-wider text-[#64748b] uppercase">Studio Amenities</p>
                    <div className="flex flex-wrap gap-1.5">
                      {profile.preferences.amenities.length ? (
                        profile.preferences.amenities.map((a) => (
                          <span key={a} className="rounded-lg border border-[#e2e8f0] bg-[#f8fafc] px-2.5 py-1 text-xs font-semibold text-[#334155]">
                            {a}
                          </span>
                        ))
                      ) : (
                        <span className="text-xs text-[#64748b]">None listed</span>
                      )}
                    </div>
                  </div>
                  <div>
                    <p className="mb-1.5 text-[11px] font-bold tracking-wider text-[#64748b] uppercase">Accepted Payments</p>
                    <div className="flex flex-wrap gap-1.5">
                      {profile.preferences.payments.length ? (
                        profile.preferences.payments.map((p) => (
                          <span key={p} className="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-700">
                            {p}
                          </span>
                        ))
                      ) : (
                        <span className="text-xs text-[#64748b]">None selected</span>
                      )}
                    </div>
                  </div>
                </div>

                <div>
                  <p className="mb-2 text-[11px] font-bold tracking-wider text-[#64748b] uppercase">Weekly Operating Schedule</p>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {profile.hours.days.map((d) => (
                      <div key={d.day} className="flex items-center justify-between rounded-xl border border-[#e2e8f0] bg-[#f8fafc] px-3 py-2 text-xs">
                        <span className="font-bold text-[#0f172a]">{DAY_NAMES[d.day]}</span>
                        <span className={d.enabled && d.shifts.length ? "font-semibold text-[#334155]" : "text-[#94a3b8]"}>
                          {d.enabled && d.shifts.length ? d.shifts.map((s) => `${fmtMin(s.open)}–${fmtMin(s.close)}`).join(", ") : "Closed"}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ) : null}

            {tab === "about" ? (
              <div className="space-y-4">
                <SectionTitle icon={<FileText className="h-4 w-4" />} title="About & Studio Story" />
                <ExpandableTextBlock title="About the Studio" text={profile.about.about} empty="No studio introduction provided." />
                <ExpandableTextBlock title="Hygiene & Safety Practices" text={profile.about.hygiene} empty="No hygiene details provided." />
                <ExpandableTextBlock title="Professional Philosophy" text={profile.about.philosophy} empty="Not provided." />
                <ExpandableTextBlock title="Service Approach" text={profile.about.approach} empty="Not provided." />
                <ExpandableTextBlock title="Experience Highlights" text={profile.about.highlights} empty="Not provided." />
              </div>
            ) : null}

            {tab === "payout" ? (
              <div className="space-y-4">
                <SectionTitle icon={<Landmark className="h-4 w-4" />} title="Payout Information (Masked)" />
                <div className="grid gap-4 sm:grid-cols-2">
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
                <div className="rounded-xl border border-[#e2e8f0] bg-[#f8fafc] p-3.5 text-xs text-[#475569]">
                  <strong>Settlement Status:</strong> Deferred. Full bank account numbers are never stored or exposed, and live bank payouts are not active from this interface.
                </div>
              </div>
            ) : null}

            {tab === "documents" ? (
              <div className="space-y-6">
                <div className="space-y-3">
                  <SectionTitle icon={<FileText className="h-4 w-4" />} title="Verification Document Centre" />
                  {request.documents.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-[#cbd5e1] bg-[#f8fafc] p-6 text-center text-xs text-[#64748b]">
                      Zero private verification documents uploaded.
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {request.documents.map((doc) => (
                        <div key={doc.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#e2e8f0] bg-[#f8fafc] p-3.5">
                          <div className="min-w-0 flex-1 space-y-0.5">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-xs font-black text-[#0f172a]">{doc.kind.replaceAll("_", " ")}</span>
                              <TonePill
                                label={doc.fileExists === false ? "File Missing" : "Submitted"}
                                tone={doc.fileExists === false ? "error" : "warning"}
                              />
                            </div>
                            <p className="truncate text-xs text-[#475569] [overflow-wrap:anywhere]">
                              {doc.file.fileName} · {doc.file.mimeType} · {fmtBytes(doc.file.sizeBytes)}
                            </p>
                            <p className="text-[11px] text-[#64748b]">Uploaded {formatWhen(doc.createdAt)}</p>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => setPreviewDoc(doc)}
                              className="inline-flex items-center gap-1 rounded-lg border border-[#e2e8f0] bg-white px-3 py-1.5 text-xs font-bold text-[#0f172a] hover:bg-slate-50"
                            >
                              <Eye className="h-3.5 w-3.5" />
                              <span>Preview</span>
                            </button>
                            {doc.fileExists === false ? (
                              <span className="inline-flex cursor-not-allowed items-center gap-1 rounded-lg bg-slate-200 px-3 py-1.5 text-xs font-bold text-slate-500">
                                <Download className="h-3.5 w-3.5" />
                                <span>Missing</span>
                              </span>
                            ) : (
                              <a
                                href={`/api/files/${doc.fileId}`}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 rounded-lg bg-[#0f172a] px-3 py-1.5 text-xs font-bold text-white hover:bg-slate-800"
                              >
                                <Download className="h-3.5 w-3.5" />
                                <span>Open</span>
                              </a>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="space-y-3 border-t border-[#f1f5f9] pt-5">
                  <div className="flex items-center justify-between">
                    <SectionTitle icon={<ImageIcon className="h-4 w-4" />} title={`Portfolio Gallery (${gallery.length})`} />
                  </div>
                  {gallery.length === 0 ? (
                    <p className="text-xs text-[#64748b]">No portfolio gallery images submitted.</p>
                  ) : (
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                      {gallery.map((g, idx) => (
                        <button
                          key={g.id}
                          type="button"
                          onClick={() => setLightboxIdx(idx)}
                          className="group relative aspect-[4/3] overflow-hidden rounded-xl border border-[#e2e8f0] bg-slate-100 text-left"
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          {failedImages[g.id] ? (
                            <div className="flex h-full w-full flex-col items-center justify-center gap-1 bg-slate-100 p-2 text-center text-[11px] font-medium text-[#64748b]">
                              <ImageIcon className="h-5 w-5 text-[#94a3b8]" />
                              <span>File missing on disk</span>
                            </div>
                          ) : (
                            <img
                              src={`/api/files/${g.fileId}`}
                              alt={g.caption || `Gallery image ${idx + 1}`}
                              onError={() => setFailedImages((prev) => ({ ...prev, [g.id]: true }))}
                              className="h-full w-full object-cover transition group-hover:scale-105"
                            />
                          )}
                          {g.isCover ? (
                            <span className="absolute top-2 left-2 rounded-full bg-[#f43f5e] px-2 py-0.5 text-[10px] font-bold text-white shadow-xs">
                              Cover
                            </span>
                          ) : null}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ) : null}

            {tab === "declarations" ? (
              <div className="space-y-4">
                <SectionTitle icon={<ShieldCheck className="h-4 w-4" />} title="Declarations & Compliance" />
                <div className="space-y-2">
                  <DeclRow label="Accuracy Confirmation" accepted={profile.declarations.accuracy} />
                  <DeclRow label="Authorization Confirmation" accepted={profile.declarations.authorization} />
                  <DeclRow label="Terms & Standards Acceptance" accepted={profile.declarations.terms} />
                  <DeclRow label="Hygiene & Safety Policy" accepted={profile.declarations.hygiene} />
                  <DeclRow label="Privacy & Consent" accepted={profile.declarations.privacy} />
                </div>
                <div className="grid gap-3 border-t border-[#f1f5f9] pt-3 sm:grid-cols-2">
                  <InfoCell label="Policy Version" value={profile.declarations.policyVersion || "v1.0"} />
                  <InfoCell label="Accepted Timestamp" value={profile.declarations.acceptedAt ? formatWhen(profile.declarations.acceptedAt) : "Not accepted"} />
                </div>
              </div>
            ) : null}

            {tab === "history" ? (
              <div className="space-y-4">
                <SectionTitle icon={<History className="h-4 w-4" />} title="Verification History" />
                {request.history.length === 0 ? (
                  <p className="text-xs text-[#64748b]">No verification transitions logged yet.</p>
                ) : (
                  <div className="space-y-2.5">
                    {request.history.map((item) => {
                      const actor = item.actorId ? actorMap[item.actorId] : null;
                      return (
                        <div key={item.id} className="rounded-xl border border-[#e2e8f0] bg-[#f8fafc] p-3.5 text-xs">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-black text-[#0f172a]">
                              {item.fromStatus || "START"} → {item.toStatus}
                            </span>
                            <span className="text-[#64748b]">{formatWhen(item.createdAt)}</span>
                          </div>
                          {actor ? <p className="mt-0.5 text-[11px] font-semibold text-[#475569]">Actor: {actor.name}</p> : null}
                          {item.note ? <p className="mt-1.5 text-[#334155] [overflow-wrap:anywhere]">{item.note}</p> : null}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            ) : null}
          </div>
        </div>

        {/* RIGHT COLUMN (30-35%): Sticky Verification Checklist & Decisions */}
        <aside className="min-w-0 space-y-4 lg:sticky lg:top-20 lg:max-h-[calc(100vh-6rem)] lg:overflow-y-auto">
          {/* Interactive Verification Checklist */}
          <div className="rounded-2xl border border-[#e2e8f0] bg-white p-5 shadow-xs space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-[11px] font-extrabold tracking-wider text-[#64748b] uppercase">Review Progress</p>
                <h2 className="text-sm font-black text-[#0f172a]">Verification Checklist</h2>
              </div>
              <span className="rounded-full border border-[#fecdd3] bg-[#fff1f2] px-2.5 py-0.5 text-xs font-black text-[#e11d48]">
                {checkedCount} / {checklistItems.length}
              </span>
            </div>

            <div className="h-1.5 overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-[#f43f5e] transition-all"
                style={{ width: `${Math.round((checkedCount / checklistItems.length) * 100)}%` }}
              />
            </div>

            <div className="space-y-1.5 pt-1">
              {checklistItems.map((item) => {
                const checked = Boolean(checks[item.key]);
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => setChecks((prev) => ({ ...prev, [item.key]: !prev[item.key] }))}
                    className={`flex w-full items-center gap-2.5 rounded-xl border px-3 py-2 text-left text-xs font-semibold transition ${
                      checked
                        ? "border-emerald-200 bg-emerald-50/70 text-emerald-900"
                        : "border-[#e2e8f0] bg-[#f8fafc] text-[#334155] hover:bg-slate-100"
                    }`}
                  >
                    {checked ? (
                      <CheckSquare className="h-4 w-4 shrink-0 text-emerald-600" />
                    ) : (
                      <Square className="h-4 w-4 shrink-0 text-[#94a3b8]" />
                    )}
                    <span className="min-w-0 flex-1">{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Administrative Decisions Panel */}
          <div className="rounded-2xl border border-[#e2e8f0] bg-white p-5 shadow-xs space-y-3">
            <div>
              <p className="text-[11px] font-extrabold tracking-wider text-[#64748b] uppercase">Verification Governance</p>
              <h2 className="text-sm font-black text-[#0f172a]">Administrative Actions</h2>
              <p className="mt-0.5 text-xs text-[#64748b]">Permitted actions for {status.replaceAll("_", " ")}.</p>
            </div>

            {request.documents.length === 0 && !isApproved ? (
              <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                <span>No verification documents uploaded yet.</span>
              </div>
            ) : null}

            <div className="space-y-2">
              {!isApproved && !isSuspended ? (
                <button
                  type="button"
                  onClick={() => {
                    setNote("");
                    setDialogError("");
                    setDialogKind("APPROVED");
                  }}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-emerald-700"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  <span>Approve Profile</span>
                </button>
              ) : null}

              {isSuspended ? (
                <button
                  type="button"
                  onClick={() => {
                    setNote("");
                    setDialogError("");
                    setDialogKind("APPROVED");
                  }}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-emerald-700"
                >
                  <UserCheck className="h-4 w-4" />
                  <span>Reactivate Provider</span>
                </button>
              ) : null}

              {status !== "CHANGES_REQUESTED" && !isSuspended ? (
                <button
                  type="button"
                  onClick={() => {
                    setNote("");
                    setDialogError("");
                    setDialogKind("CHANGES_REQUESTED");
                  }}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs font-bold text-amber-800 transition hover:bg-amber-100"
                >
                  <Clock className="h-4 w-4" />
                  <span>Request Changes</span>
                </button>
              ) : null}

              {status !== "REJECTED" && !isApproved ? (
                <button
                  type="button"
                  onClick={() => {
                    setNote("");
                    setDialogError("");
                    setDialogKind("REJECTED");
                  }}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-bold text-rose-700 transition hover:bg-rose-100"
                >
                  <XCircle className="h-4 w-4" />
                  <span>Reject Application</span>
                </button>
              ) : null}

              {isApproved ? (
                <button
                  type="button"
                  onClick={() => {
                    setNote("");
                    setDialogError("");
                    setDialogKind("SUSPENDED");
                  }}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-rose-600 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-rose-700"
                >
                  <ShieldAlert className="h-4 w-4" />
                  <span>Suspend Provider</span>
                </button>
              ) : null}
            </div>

            {request.reviewNote ? (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                <p className="text-[10px] font-bold tracking-wider uppercase">Latest Reviewer Note</p>
                <p className="mt-1 [overflow-wrap:anywhere]">{request.reviewNote}</p>
              </div>
            ) : null}
          </div>
        </aside>
      </div>

      {/* Private Document Preview Modal */}
      {previewDoc ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4" role="dialog" aria-modal="true">
          <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-[#e2e8f0] bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#f1f5f9] px-5 py-3.5">
              <div className="min-w-0">
                <p className="text-sm font-black text-[#0f172a]">{previewDoc.kind.replaceAll("_", " ")}</p>
                <p className="truncate text-xs text-[#64748b]">{previewDoc.file.fileName}</p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewDoc(null)}
                className="rounded-lg p-1.5 text-[#64748b] hover:bg-slate-100"
                aria-label="Close document preview"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
                            <div className="flex-1 overflow-auto bg-slate-50 p-4">
              {previewDoc.fileExists === false ? (
                <div className="flex h-56 flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-[#fecdd3] bg-white p-6 text-center">
                  <FileText className="h-8 w-8 text-[#e11d48]" />
                  <p className="text-sm font-bold text-[#0f172a]">File missing on disk</p>
                  <p className="max-w-md text-xs text-[#64748b]">
                    This document&apos;s physical file is not present in <code>storage/private</code> (likely lost before the storage path fix). Ask the partner to re-upload it on <strong>/salons/profile</strong>.
                  </p>
                </div>
              ) : previewDoc.file.mimeType.startsWith("image/") ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={`/api/files/${previewDoc.fileId}`} alt={previewDoc.file.fileName} className="mx-auto max-h-[70vh] rounded-xl object-contain" />
              ) : (
                <iframe title={previewDoc.file.fileName} src={`/api/files/${previewDoc.fileId}`} className="h-[68vh] w-full rounded-xl border border-[#e2e8f0] bg-white" />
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
                Gallery Image {lightboxIdx + 1} of {gallery.length}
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

      {/* Confirmation Dialog */}
      {dialogKind ? (
        <GlowConfirmDialog
          open={Boolean(dialogKind)}
          title={DECISION_META[dialogKind].title}
          description={DECISION_META[dialogKind].description}
          tone={DECISION_META[dialogKind].tone}
          confirmLabel={DECISION_META[dialogKind].confirmLabel}
          requireNote={DECISION_META[dialogKind].requireNote}
          note={note}
          onNoteChange={setNote}
          busy={busy}
          error={dialogError}
          onConfirm={() => void submitDecision()}
          onClose={() => setDialogKind(null)}
        />
      ) : null}
    </div>
  );
}

function ReadinessCell({
  label,
  value,
  sub,
  tone,
}: {
  label: string;
  value: string;
  sub: string;
  tone: "emerald" | "amber" | "rose" | "slate";
}) {
  const color =
    tone === "emerald"
      ? "text-emerald-700"
      : tone === "amber"
        ? "text-amber-700"
        : tone === "rose"
          ? "text-rose-700"
          : "text-[#0f172a]";
  return (
    <div className="min-w-0 rounded-xl border border-[#e2e8f0] bg-[#f8fafc] px-3 py-2">
      <p className="truncate text-[10px] font-bold tracking-wider text-[#64748b] uppercase">{label}</p>
      <p className={`mt-0.5 truncate text-sm font-black ${color}`}>{value}</p>
      <p className="truncate text-[11px] text-[#64748b]">{sub}</p>
    </div>
  );
}

function SectionTitle({ icon, title }: { icon: ReactNode; title: string }) {
  return (
    <div className="flex items-center gap-2 border-b border-[#f1f5f9] pb-2.5">
      <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-[#fff1f2] text-[#e11d48]">{icon}</span>
      <h2 className="text-sm font-black text-[#0f172a]">{title}</h2>
    </div>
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
    <div className="min-w-0 rounded-xl border border-[#f1f5f9] bg-[#f8fafc] px-3.5 py-2.5">
      <p className="text-[10px] font-bold tracking-wider text-[#64748b] uppercase">{label}</p>
      <div className="mt-1 flex flex-wrap items-center gap-1.5">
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
    <div className="min-w-0 rounded-xl border border-[#e2e8f0] bg-[#f8fafc] p-4 space-y-1.5">
      <p className="text-xs font-extrabold text-[#0f172a]">{title}</p>
      <p className="text-xs leading-relaxed text-[#334155] [overflow-wrap:anywhere]">
        {!content ? empty : isLong && !expanded ? `${content.slice(0, 260)}…` : content}
      </p>
      {isLong ? (
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          className="text-xs font-bold text-[#e11d48] hover:underline"
        >
          {expanded ? "Show Less" : "Read More"}
        </button>
      ) : null}
    </div>
  );
}

function DeclRow({ label, accepted }: { label: string; accepted: boolean }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl border border-[#e2e8f0] bg-[#f8fafc] px-3.5 py-2.5 text-xs">
      <span className="font-semibold text-[#0f172a]">{label}</span>
      {accepted ? (
        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
          <CheckCircle2 className="h-3.5 w-3.5" />
          <span>Accepted</span>
        </span>
      ) : (
        <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold text-amber-700">
          <Clock className="h-3.5 w-3.5" />
          <span>Pending</span>
        </span>
      )}
    </div>
  );
}
