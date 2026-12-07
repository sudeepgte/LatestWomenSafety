"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  BellRing,
  Building2,
  Calendar,
  CheckCircle2,
  CheckSquare,
  Clock,
  Download,
  ExternalLink,
  Eye,
  FileBadge2,
  FileText,
  GraduationCap,
  History,
  Landmark,
  Mail,
  MapPin,
  Phone,
  RotateCw,
  ShieldAlert,
  ShieldCheck,
  Square,
  Stethoscope,
  User,
  XCircle,
} from "lucide-react";
import { api } from "@/lib/api-client";
import {
  DOCTOR_DOC_SLOTS,
  describeConsultationMode,
  type DoctorApplicationDetailPayload,
} from "@/lib/doctor-admin";
import { formatPaise } from "@/lib/money";
import { formatWhen } from "@/lib/time";
import { TonePill } from "@/components/admin/admin-ops-shared";
import {
  DoctorDecisionModal,
  DoctorDocumentPreviewModal,
  DoctorVerificationBadge,
  type DoctorDecisionTarget,
  type PreviewDocPayload,
} from "@/components/admin/doctors/doctor-shared-ui";
import { useToasts } from "@/components/ui/toast";

type AppTabKey = "overview" | "credentials" | "practice" | "documents" | "compliance" | "history";

function backQueueForStatus(status: string): { label: string; href: string } {
  if (status === "APPROVED") return { label: "Verified Doctors", href: "/admin/verified-doctors" };
  if (status === "CHANGES_REQUESTED") return { label: "Changes Requested", href: "/admin/changes-requested-doctors" };
  if (status === "REJECTED") return { label: "Rejected Applications", href: "/admin/rejected-doctors" };
  if (status === "SUSPENDED") return { label: "Suspended Doctors", href: "/admin/suspended-doctors" };
  return { label: "Pending Applications", href: "/admin/pending-doctors" };
}

function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return "—";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function DoctorApplicationClient({
  initialDetail,
}: {
  initialDetail: DoctorApplicationDetailPayload;
}) {
  const router = useRouter();
  const pushToast = useToasts((s) => s.push);
  const [detail, setDetail] = useState<DoctorApplicationDetailPayload>(initialDetail);
  const [activeTab, setActiveTab] = useState<AppTabKey>("overview");
  const [previewDoc, setPreviewDoc] = useState<PreviewDocPayload | null>(null);
  const [decisionTarget, setDecisionTarget] = useState<DoctorDecisionTarget | null>(null);
  const [imgFailed, setImgFailed] = useState(false);
  const [reminding, setReminding] = useState(false);
  const [bioExpanded, setBioExpanded] = useState(false);

  const [checklist, setChecklist] = useState({
    identity: false,
    registration: false,
    qualifications: false,
    clinic: false,
    documents: false,
    declarations: false,
  });

  async function reloadApplication() {
    try {
      const fresh = await api<DoctorApplicationDetailPayload>(
        `/api/admin/doctors/applications/${detail.user.id}`,
        { cache: "no-store" },
      );
      setDetail(fresh);
    } catch {
      // Fallback to router refresh
    }
    router.refresh();
  }

  async function handleSendReminder() {
    if (reminding) return;
    setReminding(true);
    try {
      await api(`/api/admin/doctors/applications/${detail.user.id}/remind`, { method: "POST" });
      pushToast("Resubmission reminder sent to practitioner.", "ok");
    } catch (err) {
      pushToast(err instanceof Error ? err.message : "Failed to send reminder.", "err");
    } finally {
      setReminding(false);
    }
  }

  const pData = detail.profile?.professionalData ?? null;
  const avatarId = pData?.personal?.avatarFileId || null;
  const backLink = backQueueForStatus(detail.status);
  const cleanName = detail.user.name.replace(/^dr\.?\s+/i, "").trim() || detail.user.name;
  const initials = cleanName
    .split(/\s+/)
    .filter(Boolean)
    .map((n) => n[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  const checkedCount = Object.values(checklist).filter(Boolean).length;

  const tabs: Array<{ key: AppTabKey; label: string }> = [
    { key: "overview", label: "1. Personal & Summary" },
    { key: "credentials", label: "2. Credentials & Reg." },
    { key: "practice", label: "3. Clinic & Schedule" },
    { key: "documents", label: `4. Verification Docs (${detail.documents.length})` },
    { key: "compliance", label: "5. Payout & Declarations" },
    { key: "history", label: `6. Verification History (${detail.history.length})` },
  ];

  return (
    <div className="space-y-6 pb-16">
      {/* 1. Header Banner */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-[0_1px_3px_rgba(0,0,0,0.05)]">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-slate-500">
              <Link href="/admin/doctor-overview" className="hover:text-[var(--primary-button)]">
                Women Doctors
              </Link>
              <span>/</span>
              <Link href={backLink.href} className="inline-flex items-center gap-1 hover:text-[var(--primary-button)]">
                <ArrowLeft className="h-3 w-3" /> {backLink.label}
              </Link>
              <span>/</span>
              <span className="font-mono text-slate-700">APP-{detail.requestId.slice(-8).toUpperCase()}</span>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-2xl font-black tracking-tight text-[var(--navy)] sm:text-3xl">
                {detail.user.name}
              </h1>
              <DoctorVerificationBadge status={detail.status} />
              {detail.user.isDemo ? <TonePill label="Demo Practitioner" tone="neutral" /> : null}
            </div>

            <p className="text-xs text-slate-500">
              Submitted {formatWhen(detail.submittedAt || detail.createdAt)} · Last Updated {formatWhen(detail.updatedAt)}
              {detail.reviewer ? ` · Reviewed by ${detail.reviewer.name}` : ""}
            </p>
          </div>

          {/* Dual Readiness Indicators */}
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs">
              <span className="text-slate-500 block text-[10px] font-bold uppercase tracking-wider">Profile Completeness</span>
              <span className={`font-black text-base tabular-nums ${detail.readiness.profileComplete ? "text-emerald-700" : "text-amber-700"}`}>
                {detail.readiness.percent}%
              </span>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs">
              <span className="text-slate-500 block text-[10px] font-bold uppercase tracking-wider">Document Completion</span>
              <span className={`font-black text-base tabular-nums ${detail.readiness.hasAllRequiredDocs ? "text-emerald-700" : "text-rose-700"}`}>
                {detail.readiness.uploadedDocCount} / {detail.readiness.requiredDocCount} Files
              </span>
            </div>
          </div>
        </div>

        {/* Missing Requirements Alert Banner */}
        {(detail.readiness.missingFields.length > 0 || !detail.readiness.hasAllRequiredDocs) ? (
          <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-950 flex items-start gap-2.5">
            <AlertTriangle className="h-4 w-4 text-amber-700 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="font-bold">Verification Readiness Warning</p>
              {!detail.readiness.hasUploadedDocuments ? (
                <p>Zero verification documents have been uploaded (0 of {detail.readiness.requiredDocCount} required). Approval is blocked until mandatory documents are uploaded and verified.</p>
              ) : !detail.readiness.hasAllRequiredDocs ? (
                <p>
                  Missing document slots:{" "}
                  <strong>{detail.readiness.missingDocKinds.join(", ").replaceAll("_", " ")}</strong>.
                </p>
              ) : null}
              {detail.readiness.missingFields.length > 0 ? (
                <p>
                  Incomplete profile items: <strong>{detail.readiness.missingFields.join(", ")}</strong>.
                </p>
              ) : null}
            </div>
          </div>
        ) : null}
      </div>

      {/* 2. Main Split Workspace */}
      <div className="grid min-w-0 max-w-full gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,0.9fr)] items-start">
        {/* Left Column: 11 Sections in Structured Tabs */}
        <div className="min-w-0 max-w-full space-y-5">
          {/* Top Practitioner Profile Identity Card */}
          <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_1px_3px_rgba(0,0,0,0.04)] flex flex-col sm:flex-row items-start gap-5">
            {avatarId && !imgFailed ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={`/api/files/${avatarId}`}
                alt={detail.user.name}
                onError={() => setImgFailed(true)}
                className="h-20 w-20 rounded-2xl border border-slate-200 object-cover shrink-0 shadow-xs"
              />
            ) : (
              <span className="flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl border border-[var(--rose-border)] bg-[var(--rose-soft)] text-2xl font-black text-[var(--primary-button)]">
                {initials || "DR"}
              </span>
            )}

            <div className="flex-1 min-w-0 space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-black text-[var(--navy)] [overflow-wrap:anywhere]">
                  {detail.profile?.specialization || "Medical Specialization Not Provided"}
                </h2>
                {detail.profile ? (
                  <span className="rounded-lg bg-slate-100 px-2 py-0.5 text-xs font-bold text-slate-700 font-mono [overflow-wrap:anywhere]">
                    {detail.profile.registrationNumber}
                  </span>
                ) : null}
              </div>

              <div className="grid gap-2 text-xs text-slate-600 sm:grid-cols-2">
                <div className="flex min-w-0 items-center gap-2">
                  <Mail className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                  <span className="min-w-0 truncate">{detail.user.email}</span>
                  {detail.user.emailVerified ? <TonePill label="Email Verified" tone="success" /> : null}
                </div>
                <div className="flex min-w-0 items-center gap-2">
                  <Phone className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                  <span className="font-mono [overflow-wrap:anywhere]">{detail.user.maskedPhone || "Not provided"}</span>
                </div>
                <div className="flex min-w-0 items-center gap-2">
                  <MapPin className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                  <span className="min-w-0 truncate">
                    {detail.profile ? `${detail.profile.clinicName}, ${detail.profile.city}` : "Clinic location missing"}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <Stethoscope className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                  <span>
                    {detail.practiceMetrics.totalAppointments} appointment(s) ·{" "}
                    {detail.practiceMetrics.averageRating !== null
                      ? `★ ${detail.practiceMetrics.averageRating} (${detail.practiceMetrics.reviewCount})`
                      : "No reviews yet"}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Section Navigation Tabs */}
          <div className="flex flex-wrap gap-1.5 border-b border-slate-200 pb-2.5">
            {tabs.map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveTab(tab.key)}
                className={`rounded-xl px-3 py-2 text-xs font-bold transition-all ${
                  activeTab === tab.key
                    ? "bg-[var(--navy)] text-white shadow-xs"
                    : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* TAB 1: Section 1 Personal Information + Overview */}
          {activeTab === "overview" ? (() => {
            const rawGender = pData?.personal?.gender;
            const formattedGender =
              rawGender === "FEMALE"
                ? "Female"
                : rawGender === "MALE"
                  ? "Male"
                  : rawGender === "OTHER"
                    ? "Other"
                    : rawGender === "PREFER_NOT_TO_SAY"
                      ? "Prefer not to say"
                      : "Not specified";
            const bioText = (detail.profile?.bio || pData?.specialization?.bio || "").trim();
            const isLongBio = bioText.length > 320 || bioText.split("\n").length > 5;
            const languages = (pData?.personal?.languages || []).filter(
              (l) => l && !/^other(\s*\/\s*add custom language)?$/i.test(l.trim()),
            );
            const selectedModes =
              Array.isArray(pData?.consultation?.selectedModes) && pData.consultation.selectedModes.length > 0
                ? pData.consultation.selectedModes
                : detail.profile?.modes === "ONLINE"
                  ? ["VIDEO"]
                  : detail.profile?.modes === "IN_PERSON"
                    ? ["IN_PERSON"]
                    : detail.profile?.modes === "BOTH"
                      ? ["IN_PERSON", "VIDEO"]
                      : [];
            const workingDays = (pData?.consultation?.schedule || []).filter((d) => d.enabled).length;
            const chatFeeMinor =
              pData?.consultation?.feeChat !== undefined
                ? Math.round(Number(pData.consultation.feeChat) * 100)
                : 0;

            return (
              <div className="min-w-0 max-w-full rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-[0_1px_3px_rgba(0,0,0,0.04)] space-y-6">
                {/* 1A. Personal Information */}
                <div className="min-w-0">
                  <h3 className="text-xs font-black uppercase tracking-wider text-[var(--primary-button)] flex items-center gap-1.5">
                    <User className="h-4 w-4 shrink-0" /> Section 1 · Personal Information
                  </h3>
                  <dl className="mt-4 grid gap-4 sm:grid-cols-2 text-xs">
                    <div className="min-w-0">
                      <dt className="text-slate-400 font-semibold">Practitioner Name</dt>
                      <dd className="mt-0.5 text-sm font-bold text-[var(--navy)] [overflow-wrap:anywhere]">
                        {pData?.personal?.displayName || pData?.personal?.doctorName || detail.user.name}
                      </dd>
                    </div>
                    <div className="min-w-0">
                      <dt className="text-slate-400 font-semibold">Gender</dt>
                      <dd className="mt-0.5 font-semibold text-slate-700">{formattedGender}</dd>
                    </div>
                    <div className="min-w-0">
                      <dt className="text-slate-400 font-semibold">Registered Email</dt>
                      <dd className="mt-0.5 flex flex-wrap items-center gap-2 font-semibold text-slate-700 [overflow-wrap:anywhere]">
                        <span className="[overflow-wrap:anywhere]">{detail.user.email}</span>
                        {detail.user.emailVerified ? <TonePill label="Verified" tone="success" /> : null}
                      </dd>
                    </div>
                    <div className="min-w-0">
                      <dt className="text-slate-400 font-semibold">Phone Number</dt>
                      <dd className="mt-0.5 font-mono font-semibold text-slate-700 [overflow-wrap:anywhere]">
                        {detail.user.maskedPhone || "Not provided"}
                      </dd>
                    </div>
                    <div className="min-w-0">
                      <dt className="text-slate-400 font-semibold">Primary Specialization</dt>
                      <dd className="mt-0.5 font-semibold text-slate-700 [overflow-wrap:anywhere]">
                        {detail.profile?.specialization || "Not specified"}
                      </dd>
                    </div>
                    <div className="min-w-0">
                      <dt className="text-slate-400 font-semibold">Years of Experience</dt>
                      <dd className="mt-0.5 font-semibold text-slate-700">
                        {detail.profile?.experienceYears ?? 0} years
                      </dd>
                    </div>
                    <div className="min-w-0 sm:col-span-2">
                      <dt className="text-slate-400 font-semibold">Languages Spoken</dt>
                      <dd className="mt-1.5 flex flex-wrap gap-1.5">
                        {languages.length ? (
                          languages.map((lang) => <TonePill key={lang} label={lang} tone="neutral" />)
                        ) : (
                          <span className="text-slate-500">Not specified in onboarding record</span>
                        )}
                      </dd>
                    </div>
                  </dl>
                </div>

                {/* 1B. Professional Biography */}
                <div className="min-w-0 border-t border-slate-100 pt-5">
                  <h3 className="text-xs font-black uppercase tracking-wider text-[var(--primary-button)] flex items-center gap-1.5">
                    <FileText className="h-4 w-4 shrink-0" /> Professional Biography
                  </h3>
                  {bioText ? (
                    <div className="mt-2.5 min-w-0">
                      <p
                        className={`text-sm leading-relaxed text-slate-700 whitespace-pre-wrap [overflow-wrap:anywhere] ${
                          isLongBio && !bioExpanded ? "line-clamp-5" : ""
                        }`}
                      >
                        {bioText}
                      </p>
                      {isLongBio ? (
                        <button
                          type="button"
                          onClick={() => setBioExpanded((prev) => !prev)}
                          className="mt-2 text-xs font-bold text-[var(--primary-button)] hover:underline"
                        >
                          {bioExpanded ? "Show Less" : "Read More"}
                        </button>
                      ) : null}
                    </div>
                  ) : (
                    <p className="mt-2 text-xs text-slate-500">No professional biography provided yet.</p>
                  )}
                </div>

                {/* 1C. Clinic, Consultation & Settlement Summary */}
                <div className="min-w-0 border-t border-slate-100 pt-5 space-y-3">
                  <div className="grid min-w-0 items-start gap-3 sm:grid-cols-2 text-xs">
                    <div className="min-w-0 rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                          Clinic &amp; Location Summary
                        </p>
                        <button
                          type="button"
                          onClick={() => setActiveTab("practice")}
                          className="shrink-0 text-[11px] font-bold text-[var(--primary-button)] hover:underline"
                        >
                          View Clinic &amp; Schedule →
                        </button>
                      </div>
                      <p className="font-bold text-[var(--navy)] [overflow-wrap:anywhere]">
                        {detail.profile?.clinicName || "Not provided"}
                      </p>
                      <p className="text-slate-600 [overflow-wrap:anywhere]">
                        {[detail.profile?.clinicAddress, detail.profile?.city].filter(Boolean).join(", ") || "—"}
                      </p>
                      <p className="text-slate-500">
                        {workingDays} working day{workingDays === 1 ? "" : "s"} ·{" "}
                        {pData?.consultation?.durationMinutes || 30} min slots · Auto-confirm:{" "}
                        {pData?.consultation?.autoConfirm ? "Enabled" : "Manual"}
                      </p>
                    </div>

                    <div className="min-w-0 rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 space-y-2">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Enabled Consultation Modes &amp; Fees
                      </p>
                      {selectedModes.length > 0 ? (
                        <div className="space-y-1.5">
                          {selectedModes.includes("IN_PERSON") ? (
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-semibold text-slate-700">In-Person Consultation</span>
                              <span className="font-bold text-[var(--navy)]">
                                {(detail.profile?.feeInPersonMinor ?? 0) === 0
                                  ? "Free Consultation"
                                  : formatPaise(detail.profile?.feeInPersonMinor ?? 0)}
                              </span>
                            </div>
                          ) : null}
                          {selectedModes.includes("VIDEO") ? (
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-semibold text-slate-700">Video Consultation</span>
                              <span className="font-bold text-[var(--navy)]">
                                {(detail.profile?.feeOnlineMinor ?? 0) === 0
                                  ? "Free Consultation"
                                  : formatPaise(detail.profile?.feeOnlineMinor ?? 0)}
                              </span>
                            </div>
                          ) : null}
                          {selectedModes.includes("CHAT") ? (
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-semibold text-slate-700">Chat Consultation</span>
                              <span className="font-bold text-[var(--navy)]">
                                {chatFeeMinor === 0 ? "Free Consultation" : formatPaise(chatFeeMinor)}
                              </span>
                            </div>
                          ) : null}
                        </div>
                      ) : (
                        <p className="text-slate-500">
                          {describeConsultationMode(detail.profile?.modes)}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="min-w-0 rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 text-xs">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Masked Settlement Account
                    </p>
                    <p className="mt-1 font-mono font-bold text-[var(--navy)] [overflow-wrap:anywhere]">
                      {pData?.payout?.accountNumberMasked || "Account not configured"}
                    </p>
                    <p className="text-slate-600 [overflow-wrap:anywhere]">
                      {pData?.payout?.bankName ? `${pData.payout.bankName} · ` : ""}
                      {pData?.payout?.upiId || "UPI not set"}
                    </p>
                  </div>
                </div>
              </div>
            );
          })() : null}

          {/* TAB 2: Sections 2, 3, 4, 5 (Credentials, Education, Experience, Medical Registration) */}
          {activeTab === "credentials" ? (
            <div className="rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-[0_1px_3px_rgba(0,0,0,0.04)] space-y-6 text-xs">
              <div>
                <h3 className="text-xs font-black uppercase tracking-wider text-[var(--primary-button)] flex items-center gap-1.5">
                  <Stethoscope className="h-4 w-4" /> Section 2 · Professional Credentials
                </h3>
                <dl className="mt-3 grid gap-3 sm:grid-cols-2">
                  <div>
                    <dt className="text-slate-400 font-semibold">Primary Specialization</dt>
                    <dd className="mt-0.5 text-sm font-bold text-[var(--navy)]">
                      {pData?.specialization?.primary || detail.profile?.specialization || "Not provided"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-400 font-semibold">Additional Specializations</dt>
                    <dd className="mt-0.5 font-semibold text-slate-700">
                      {pData?.specialization?.additional?.length ? pData.specialization.additional.join(", ") : "None listed"}
                    </dd>
                  </div>
                  <div className="sm:col-span-2">
                    <dt className="text-slate-400 font-semibold">Clinical Services Offered</dt>
                    <dd className="mt-1 flex flex-wrap gap-1.5">
                      {pData?.specialization?.services?.length ? (
                        pData.specialization.services.map((srv) => <TonePill key={srv} label={srv} tone="info" />)
                      ) : (
                        <span className="text-slate-500">Not listed</span>
                      )}
                    </dd>
                  </div>
                </dl>
              </div>

              <div className="border-t border-slate-100 pt-5">
                <h3 className="text-xs font-black uppercase tracking-wider text-[var(--primary-button)] flex items-center gap-1.5">
                  <GraduationCap className="h-4 w-4" /> Section 3 · Education & Qualifications
                </h3>
                <p className="mt-2 font-bold text-[var(--navy)]">
                  Summary Degrees: {detail.profile?.qualifications || pData?.education?.primaryDegree || "Not provided"}
                </p>
                {pData?.education?.qualificationsList?.length ? (
                  <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
                    {pData.education.qualificationsList.map((q, idx) => (
                      <div key={idx} className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-0.5">
                        <p className="font-bold text-[var(--navy)]">
                          {q.degreeName} {q.stream ? `(${q.stream})` : ""}
                        </p>
                        <p className="text-slate-600">{q.college || q.university || "Institution not recorded"}</p>
                        <p className="text-[11px] text-slate-500">
                          {q.university || "—"} · Year {q.completionYear || "—"} {q.country ? `· ${q.country}` : ""}
                        </p>
                      </div>
                    ))}
                  </div>
                ) : null}
              </div>

              <div className="border-t border-slate-100 pt-5">
                <h3 className="text-xs font-black uppercase tracking-wider text-[var(--primary-button)]">
                  Section 4 · Clinical Experience
                </h3>
                <dl className="mt-3 grid gap-3 sm:grid-cols-3">
                  <div>
                    <dt className="text-slate-400 font-semibold">Years of Experience</dt>
                    <dd className="mt-0.5 text-sm font-black text-[var(--navy)]">
                      {detail.profile ? `${detail.profile.experienceYears} Years` : "—"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-400 font-semibold">Current Designation</dt>
                    <dd className="mt-0.5 font-semibold text-slate-700">
                      {pData?.experience?.currentDesignation || "Not specified"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-400 font-semibold">Current Hospital / Affiliation</dt>
                    <dd className="mt-0.5 font-semibold text-slate-700">
                      {pData?.experience?.currentHospital || "Not specified"}
                    </dd>
                  </div>
                </dl>
              </div>

              <div className="border-t border-slate-100 pt-5">
                <h3 className="text-xs font-black uppercase tracking-wider text-[var(--primary-button)] flex items-center gap-1.5">
                  <FileBadge2 className="h-4 w-4" /> Section 5 · Medical Registration
                </h3>
                <dl className="mt-3 grid gap-3 sm:grid-cols-3">
                  <div>
                    <dt className="text-slate-400 font-semibold">Registration Number</dt>
                    <dd className="mt-0.5 font-mono text-sm font-black text-[var(--navy)]">
                      {pData?.registration?.registrationNumber || detail.profile?.registrationNumber || "Not provided"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-400 font-semibold">Issuing Council / Authority</dt>
                    <dd className="mt-0.5 font-semibold text-slate-700">
                      {pData?.registration?.authority || pData?.registration?.councilState || "Not specified"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-400 font-semibold">Registration Year & Type</dt>
                    <dd className="mt-0.5 font-semibold text-slate-700">
                      {pData?.registration?.registrationYear || "—"} · {pData?.registration?.registrationType || "Standard"}
                    </dd>
                  </div>
                </dl>
              </div>
            </div>
          ) : null}

          {/* TAB 3: Sections 6, 7, 8 (Clinic, Consultation Settings, Availability) */}
          {activeTab === "practice" ? (
            <div className="rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-[0_1px_3px_rgba(0,0,0,0.04)] space-y-6 text-xs">
              <div>
                <h3 className="text-xs font-black uppercase tracking-wider text-[var(--primary-button)] flex items-center gap-1.5">
                  <Building2 className="h-4 w-4" /> Section 6 · Clinic & Practice Details
                </h3>
                <dl className="mt-3 grid gap-3 sm:grid-cols-2">
                  <div>
                    <dt className="text-slate-400 font-semibold">Clinic / Hospital Name</dt>
                    <dd className="mt-0.5 text-sm font-bold text-[var(--navy)]">
                      {pData?.clinic?.name || detail.profile?.clinicName || "Not provided"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-400 font-semibold">Practice Location</dt>
                    <dd className="mt-0.5 font-semibold text-slate-700">
                      {[pData?.clinic?.district || detail.profile?.city, pData?.clinic?.state, pData?.clinic?.country, pData?.clinic?.pinCode]
                        .filter(Boolean)
                        .join(", ") || "Not provided"}
                    </dd>
                  </div>
                  <div className="sm:col-span-2">
                    <dt className="text-slate-400 font-semibold">Full Clinic Address</dt>
                    <dd className="mt-0.5 font-semibold text-slate-700">
                      {pData?.clinic?.address || detail.profile?.clinicAddress || "Not provided"}
                    </dd>
                  </div>
                  {pData?.clinic?.googleMapsUrl ? (
                    <div className="sm:col-span-2">
                      <a
                        href={pData.clinic.googleMapsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 font-bold text-[var(--primary-button)] hover:underline"
                      >
                        <MapPin className="h-3.5 w-3.5" />
                        Open Verified Map Pin ({pData.clinic.mapAddress || "View Coordinates"})
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    </div>
                  ) : null}
                </dl>
              </div>

              <div className="border-t border-slate-100 pt-5">
                <h3 className="text-xs font-black uppercase tracking-wider text-[var(--primary-button)]">
                  Section 7 · Consultation Modes & Fee Schedule
                </h3>
                <div className="mt-3 grid gap-3 sm:grid-cols-3">
                  <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3">
                    <p className="text-slate-400 font-semibold">Consultation Mode</p>
                    <p className="mt-0.5 font-bold text-[var(--navy)]">
                      {describeConsultationMode(detail.profile?.modes)}
                    </p>
                    {pData?.consultation?.selectedModes?.length ? (
                      <p className="text-[11px] text-slate-500 mt-0.5">{pData.consultation.selectedModes.join(", ")}</p>
                    ) : null}
                  </div>
                  <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3">
                    <p className="text-slate-400 font-semibold">Online Fee</p>
                    <p className="mt-0.5 text-base font-black text-[var(--navy)] tabular-nums">
                      {detail.profile ? formatPaise(detail.profile.feeOnlineMinor) : "—"}
                    </p>
                  </div>
                  <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3">
                    <p className="text-slate-400 font-semibold">In-Person Fee</p>
                    <p className="mt-0.5 text-base font-black text-[var(--navy)] tabular-nums">
                      {detail.profile ? formatPaise(detail.profile.feeInPersonMinor) : "—"}
                    </p>
                  </div>
                </div>
                <p className="mt-3 text-slate-600">
                  Slot Duration: <strong>{pData?.consultation?.durationMinutes ?? 30} min</strong> · Buffer:{" "}
                  <strong>{pData?.consultation?.bufferMinutes ?? 0} min</strong> · Auto-Confirm:{" "}
                  <strong>{pData?.consultation?.autoConfirm ? "Yes" : "No"}</strong> · Emergency Available:{" "}
                  <strong>{pData?.consultation?.emergencyAvailable ? "Yes" : "No"}</strong>
                </p>
              </div>

              <div className="border-t border-slate-100 pt-5">
                <h3 className="text-xs font-black uppercase tracking-wider text-[var(--primary-button)] flex items-center gap-1.5">
                  <Calendar className="h-4 w-4" /> Section 8 · Availability Schedule & Blocked Dates
                </h3>
                {pData?.consultation?.schedule?.some((d) => d.enabled) ? (
                  <div className="mt-3 grid gap-2 sm:grid-cols-2">
                    {pData.consultation.schedule
                      .filter((d) => d.enabled)
                      .map((day) => (
                        <div key={day.day} className="rounded-xl border border-slate-200 bg-slate-50 p-2.5">
                          <p className="font-bold text-[var(--navy)]">{day.day}</p>
                          <p className="text-slate-600 mt-0.5">
                            {day.slots.map((s) => `${s.startTime}–${s.endTime}`).join(", ") || "Open"}
                          </p>
                        </div>
                      ))}
                  </div>
                ) : (
                  <p className="mt-2 text-slate-500">Weekly schedule rules managed via Doctor Availability settings.</p>
                )}
                {pData?.consultation?.blockedDates?.length ? (
                  <p className="mt-3 text-slate-600">
                    <strong>Blocked Dates:</strong> {pData.consultation.blockedDates.join(", ")}
                  </p>
                ) : null}
              </div>
            </div>
          ) : null}

          {/* TAB 4: Section 9 Document Verification Centre */}
          {activeTab === "documents" ? (
            <div className="rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-[0_1px_3px_rgba(0,0,0,0.04)] space-y-5 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <div>
                  <h3 className="text-xs font-black uppercase tracking-wider text-[var(--primary-button)] flex items-center gap-1.5">
                    <FileText className="h-4 w-4" /> Section 9 · Document Verification Centre
                  </h3>
                  <p className="mt-1 text-slate-500">
                    All files are served exclusively through authenticated Admin file authorization (`/api/files/[id]`). Uploading a document does not mark it verified automatically.
                  </p>
                </div>
                <TonePill
                  label={`${detail.readiness.uploadedDocCount} / ${detail.readiness.requiredDocCount} Required`}
                  tone={detail.readiness.hasAllRequiredDocs ? "success" : "error"}
                />
              </div>

              {/* Mandatory Document Slots Matrix */}
              <div className="space-y-2.5">
                <p className="font-bold text-[var(--navy)]">Mandatory Document Requirements Checklist</p>
                <div className="grid gap-3">
                  {DOCTOR_DOC_SLOTS.map((slot) => {
                    const matched = detail.documents.find((d) => d.kind === slot.kind);
                    return (
                      <div
                        key={slot.kind}
                        className={`flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-xl border p-3.5 ${
                          matched ? "border-slate-200 bg-slate-50/70" : "border-rose-200 bg-rose-50/60"
                        }`}
                      >
                        <div className="space-y-0.5 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-bold text-[var(--navy)]">{slot.label}</span>
                            {matched ? (
                              <TonePill
                                label={detail.status === "APPROVED" ? "Reviewed" : "Pending Admin Review"}
                                tone={detail.status === "APPROVED" ? "success" : "warning"}
                              />
                            ) : (
                              <TonePill label="Missing Document" tone="error" />
                            )}
                          </div>
                          <p className="text-[11px] text-slate-500">{slot.description}</p>
                          {matched ? (
                            <p className="font-mono text-[11px] text-slate-600 truncate">
                              {matched.fileName} · {matched.mimeType} · {formatBytes(matched.sizeBytes)} · Uploaded{" "}
                              {formatWhen(matched.createdAt)}
                            </p>
                          ) : null}
                        </div>

                        {matched ? (
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() =>
                                setPreviewDoc({
                                  fileId: matched.fileId,
                                  fileName: matched.fileName,
                                  mimeType: matched.mimeType,
                                  isPdf: matched.isPdf,
                                  isImage: matched.isImage,
                                  kind: matched.kind,
                                })
                              }
                              className="inline-flex items-center gap-1 rounded-lg bg-[var(--navy)] px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
                            >
                              <Eye className="h-3.5 w-3.5" /> Preview
                            </button>
                            <a
                              href={`/api/files/${matched.fileId}`}
                              target="_blank"
                              rel="noreferrer"
                              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                            >
                              Open
                            </a>
                            <a
                              href={`/api/files/${matched.fileId}`}
                              download={matched.fileName}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                            >
                              <Download className="h-3.5 w-3.5" />
                            </a>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() =>
                              setDecisionTarget({
                                requestId: detail.requestId,
                                doctorName: detail.user.name,
                                specialization: detail.profile?.specialization,
                                readiness: detail.readiness,
                                kind: "REQUEST_CHANGES",
                              })
                            }
                            className="shrink-0 rounded-lg border border-rose-300 bg-white px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50"
                          >
                            Request Upload
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Additional Uploaded Documents (if any beyond the 3 core kinds) */}
              {detail.documents.filter((d) => !DOCTOR_DOC_SLOTS.some((s) => s.kind === d.kind)).length > 0 ? (
                <div className="border-t border-slate-100 pt-4 space-y-2">
                  <p className="font-bold text-[var(--navy)]">Additional Uploaded Credential Files</p>
                  {detail.documents
                    .filter((d) => !DOCTOR_DOC_SLOTS.some((s) => s.kind === d.kind))
                    .map((doc) => (
                      <div key={doc.id} className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 p-3">
                        <div className="min-w-0">
                          <p className="font-bold text-[var(--navy)] truncate">{doc.fileName}</p>
                          <p className="text-[11px] text-slate-500">
                            {doc.kind} · {doc.mimeType} · {formatBytes(doc.sizeBytes)}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setPreviewDoc({
                              fileId: doc.fileId,
                              fileName: doc.fileName,
                              mimeType: doc.mimeType,
                              isPdf: doc.isPdf,
                              isImage: doc.isImage,
                              kind: doc.kind,
                            })
                          }
                          className="rounded-lg bg-[var(--navy)] px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 shrink-0"
                        >
                          Preview
                        </button>
                      </div>
                    ))}
                </div>
              ) : null}
            </div>
          ) : null}

          {/* TAB 5: Section 10 Declarations + Payout Details (Masked) */}
          {activeTab === "compliance" ? (
            <div className="rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-[0_1px_3px_rgba(0,0,0,0.04)] space-y-6 text-xs">
              <div>
                <h3 className="text-xs font-black uppercase tracking-wider text-[var(--primary-button)] flex items-center gap-1.5">
                  <ShieldCheck className="h-4 w-4" /> Section 10 · Legal & Credential Declarations
                </h3>
                <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
                  {[
                    { key: "accurateInfo", label: "Accurate professional & identity details confirmed", val: pData?.declarations?.accurateInfo },
                    { key: "ownership", label: "Ownership of medical licenses declared", val: pData?.declarations?.ownershipOfCredentials },
                    { key: "terms", label: "Platform clinical partner terms agreed", val: pData?.declarations?.agreeToPartnerTerms },
                    { key: "policy", label: "Verification & compliance policy acknowledged", val: pData?.declarations?.understandVerificationPolicy },
                  ].map((item) => (
                    <div key={item.key} className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
                      {item.val ? (
                        <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                      ) : (
                        <Clock className="h-4 w-4 text-amber-600 shrink-0" />
                      )}
                      <span className="font-medium text-slate-700">{item.label}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="border-t border-slate-100 pt-5">
                <h3 className="text-xs font-black uppercase tracking-wider text-[var(--primary-button)] flex items-center gap-1.5">
                  <Landmark className="h-4 w-4" /> Masked Payout Settlement Account
                </h3>
                <p className="mt-1 text-[11px] text-slate-500">
                  Raw account numbers remain AES-encrypted at rest and are never decrypted or returned to administrative screens.
                </p>
                <dl className="mt-3 grid gap-3 sm:grid-cols-2 rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <div>
                    <dt className="text-slate-400 font-semibold">UPI Handle</dt>
                    <dd className="mt-0.5 font-semibold text-[var(--navy)]">{pData?.payout?.upiId || "Not provided"}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-400 font-semibold">Account Type & Holder</dt>
                    <dd className="mt-0.5 font-semibold text-[var(--navy)]">
                      {pData?.payout?.accountType || "—"} · {pData?.payout?.accountHolderName || "—"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-400 font-semibold">Bank & Branch</dt>
                    <dd className="mt-0.5 font-semibold text-[var(--navy)]">
                      {pData?.payout?.bankName || "—"} / {pData?.payout?.branchName || "—"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-400 font-semibold">Account Number (Masked) & IFSC</dt>
                    <dd className="mt-0.5 font-mono font-bold text-[var(--navy)]">
                      {pData?.payout?.accountNumberMasked || "Not provided"} · {pData?.payout?.ifscCode || "—"}
                    </dd>
                  </div>
                </dl>
              </div>
            </div>
          ) : null}

          {/* TAB 6: Section 11 Verification History */}
          {activeTab === "history" ? (
            <div className="rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-[0_1px_3px_rgba(0,0,0,0.04)] space-y-4 text-xs">
              <h3 className="text-xs font-black uppercase tracking-wider text-[var(--primary-button)] flex items-center gap-1.5">
                <History className="h-4 w-4" /> Section 11 · Chronological Verification Audit History
              </h3>
              {detail.history.length === 0 ? (
                <p className="text-slate-500 py-4">No recorded status transitions yet.</p>
              ) : (
                <div className="space-y-3">
                  {detail.history.map((item) => (
                    <div key={item.id} className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-[var(--navy)]">
                            {item.fromStatus ? item.fromStatus.replaceAll("_", " ") : "NEW"} → {item.toStatus.replaceAll("_", " ")}
                          </span>
                          <DoctorVerificationBadge status={item.toStatus} />
                        </div>
                        <span className="text-[11px] text-slate-500">{formatWhen(item.createdAt)}</span>
                      </div>
                      <p className="text-[11px] text-slate-500">
                        Actor: <strong className="text-slate-700">{item.actorName}</strong> ({item.actorRole})
                      </p>
                      {item.note ? (
                        <p className="rounded-lg bg-white border border-slate-100 px-3 py-2 text-slate-700">
                          &ldquo;{item.note}&rdquo;
                        </p>
                      ) : null}
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : null}
        </div>

        {/* Right Sticky Column: Admin Inspection Checklist + Status-Aware Decision Panel */}
        <div className="min-w-0 max-w-full space-y-5 lg:sticky lg:top-20">
          {/* Interactive Inspection Checklist */}
          <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_1px_3px_rgba(0,0,0,0.04)] space-y-3.5">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-xs font-black uppercase tracking-wider text-[var(--navy)] flex items-center gap-1.5">
                <CheckSquare className="h-4 w-4 text-[var(--primary-button)]" />
                Verification Checklist
              </h3>
              <span className="text-[11px] font-bold text-slate-500">{checkedCount}/6 Verified</span>
            </div>
            <div className="space-y-2 text-xs">
              {(
                [
                  { key: "identity", label: "Doctor identity & photo ID verified" },
                  { key: "registration", label: "Medical registration number checked" },
                  { key: "qualifications", label: "Degrees & specialization confirmed" },
                  { key: "clinic", label: "Clinic address & mode validated" },
                  { key: "documents", label: "Uploaded credential files inspected" },
                  { key: "declarations", label: "Declarations & compliance reviewed" },
                ] as const
              ).map((item) => {
                const active = checklist[item.key];
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => setChecklist((prev) => ({ ...prev, [item.key]: !prev[item.key] }))}
                    className={`w-full flex items-center justify-between rounded-xl border p-2.5 text-left transition-colors ${
                      active
                        ? "border-emerald-200 bg-emerald-50/70 text-emerald-950 font-semibold"
                        : "border-slate-200/80 bg-slate-50/60 text-slate-600 hover:bg-slate-100"
                    }`}
                  >
                    <span>{item.label}</span>
                    {active ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                    ) : (
                      <Square className="h-4 w-4 text-slate-300 shrink-0" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Status-Appropriate Decision Panel */}
          <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_1px_3px_rgba(0,0,0,0.04)] space-y-4">
            <div className="border-b border-slate-100 pb-3">
              <h3 className="text-xs font-black uppercase tracking-wider text-[var(--navy)]">
                Administrative Decisions
              </h3>
              <p className="mt-1 text-xs text-slate-500">
                Available actions reflect valid transitions for current verification state.
              </p>
            </div>

            {detail.reviewNote ? (
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs space-y-1">
                <p className="font-bold text-[var(--navy)]">Latest Review Note</p>
                <p className="text-slate-600">&ldquo;{detail.reviewNote}&rdquo;</p>
              </div>
            ) : null}

            <div className="space-y-2.5">
              {detail.status === "PENDING_REVIEW" || detail.status === "DRAFT" || detail.status === "INCOMPLETE" ? (
                <>
                  <button
                    type="button"
                    disabled={!detail.readiness.canApprove}
                    onClick={() =>
                      setDecisionTarget({
                        requestId: detail.requestId,
                        doctorName: detail.user.name,
                        specialization: detail.profile?.specialization,
                        readiness: detail.readiness,
                        kind: "APPROVE",
                      })
                    }
                    className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 py-2.5 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    Approve Profile
                  </button>
                  {!detail.readiness.canApprove && detail.readiness.approvalBlockedReason ? (
                    <p className="text-[11px] font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-xl p-2.5">
                      {detail.readiness.approvalBlockedReason}
                    </p>
                  ) : null}

                  <button
                    type="button"
                    onClick={() =>
                      setDecisionTarget({
                        requestId: detail.requestId,
                        doctorName: detail.user.name,
                        specialization: detail.profile?.specialization,
                        readiness: detail.readiness,
                        kind: "REQUEST_CHANGES",
                      })
                    }
                    className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-blue-200 bg-blue-50 py-2.5 text-xs font-bold text-blue-700 hover:bg-blue-100"
                  >
                    <AlertTriangle className="h-4 w-4" />
                    Request Changes
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      setDecisionTarget({
                        requestId: detail.requestId,
                        doctorName: detail.user.name,
                        specialization: detail.profile?.specialization,
                        readiness: detail.readiness,
                        kind: "REJECT",
                      })
                    }
                    className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-rose-200 bg-rose-50 py-2.5 text-xs font-bold text-rose-700 hover:bg-rose-100"
                  >
                    <XCircle className="h-4 w-4" />
                    Reject Application
                  </button>
                </>
              ) : null}

              {detail.status === "APPROVED" ? (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      setDecisionTarget({
                        requestId: detail.requestId,
                        doctorName: detail.user.name,
                        specialization: detail.profile?.specialization,
                        readiness: detail.readiness,
                        kind: "REQUEST_CHANGES",
                      })
                    }
                    className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-blue-200 bg-blue-50 py-2.5 text-xs font-bold text-blue-700 hover:bg-blue-100"
                  >
                    <AlertTriangle className="h-4 w-4" />
                    Request Reverification / Changes
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setDecisionTarget({
                        requestId: detail.requestId,
                        doctorName: detail.user.name,
                        specialization: detail.profile?.specialization,
                        readiness: detail.readiness,
                        kind: "SUSPEND",
                      })
                    }
                    className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-rose-200 bg-rose-50 py-2.5 text-xs font-bold text-rose-700 hover:bg-rose-100"
                  >
                    <ShieldAlert className="h-4 w-4" />
                    Suspend Doctor
                  </button>
                </>
              ) : null}

              {detail.status === "CHANGES_REQUESTED" ? (
                <>
                  <div className="rounded-xl border border-blue-200 bg-blue-50 p-3 text-[11px] text-blue-900">
                    Waiting for practitioner to address requested changes and resubmit. Direct approval stays disabled while corrections remain pending.
                  </div>
                  <button
                    type="button"
                    disabled={reminding}
                    onClick={() => void handleSendReminder()}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-blue-200 bg-white py-2.5 text-xs font-bold text-blue-700 hover:bg-blue-50 disabled:opacity-50"
                  >
                    <BellRing className="h-4 w-4" />
                    {reminding ? "Sending Reminder..." : "Send Resubmission Reminder"}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setDecisionTarget({
                        requestId: detail.requestId,
                        doctorName: detail.user.name,
                        specialization: detail.profile?.specialization,
                        readiness: detail.readiness,
                        kind: "REJECT",
                      })
                    }
                    className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-rose-200 bg-rose-50 py-2.5 text-xs font-bold text-rose-700 hover:bg-rose-100"
                  >
                    <XCircle className="h-4 w-4" />
                    Reject Application
                  </button>
                </>
              ) : null}

              {detail.status === "REJECTED" ? (
                <>
                  <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-[11px] text-rose-900">
                    Rejected applications cannot bypass credential verification. Reopen for resubmission so the practitioner updates records and documents.
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setDecisionTarget({
                        requestId: detail.requestId,
                        doctorName: detail.user.name,
                        specialization: detail.profile?.specialization,
                        readiness: detail.readiness,
                        kind: "REOPEN",
                      })
                    }
                    className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--navy)] py-2.5 text-xs font-bold text-white hover:bg-slate-800"
                  >
                    <RotateCw className="h-4 w-4" />
                    Reopen for Resubmission
                  </button>
                </>
              ) : null}

              {detail.status === "SUSPENDED" ? (
                <>
                  <button
                    type="button"
                    disabled={!detail.readiness.canReactivate}
                    onClick={() =>
                      setDecisionTarget({
                        requestId: detail.requestId,
                        doctorName: detail.user.name,
                        specialization: detail.profile?.specialization,
                        readiness: detail.readiness,
                        kind: "REACTIVATE",
                      })
                    }
                    className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 py-2.5 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    Reactivate Doctor Account
                  </button>
                  {!detail.readiness.canReactivate && detail.readiness.reactivateBlockedReason ? (
                    <p className="text-[11px] font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-xl p-2.5">
                      {detail.readiness.reactivateBlockedReason}
                    </p>
                  ) : null}
                </>
              ) : null}
            </div>
          </div>
        </div>
      </div>

      {/* Secure Document Preview & Decision Confirmation Modals */}
      <DoctorDocumentPreviewModal doc={previewDoc} onClose={() => setPreviewDoc(null)} />
      <DoctorDecisionModal
        target={decisionTarget}
        onClose={() => setDecisionTarget(null)}
        onSuccess={() => void reloadApplication()}
      />
    </div>
  );
}
