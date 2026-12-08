"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  BellRing,
  Building2,
  CheckCircle2,
  Download,
  ExternalLink,
  Eye,
  FileText,
  History,
  Landmark,
  MailCheck,
  RotateCcw,
  Scale,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  XCircle,
} from "lucide-react";
import { api, ApiClientError } from "@/lib/api-client";
import { formatPaise } from "@/lib/money";
import {
  ALL_LAWYER_DOC_SLOTS,
  LAWYER_MANDATORY_DOC_SLOTS,
} from "@/lib/lawyer-profile";
import {
  assertLawyerApplicationPayload,
  describeLawyerMode,
  type LawyerApplicationDetail,
} from "@/lib/lawyer-admin";
import {
  AdminOpsHeader,
  RefreshActionButton,
  StaleDataAlert,
} from "@/components/admin/admin-ops-shared";
import {
  DoctorDocumentPreviewModal,
  type PreviewDocPayload,
} from "@/components/admin/doctors/doctor-shared-ui";
import {
  LawyerDecisionModal,
  LawyerEmptyState,
  LawyerVerificationBadge,
  type LawyerDecisionTarget,
} from "@/components/admin/lawyers/lawyer-shared-ui";
import { useToasts } from "@/components/ui/toast";

const SECTION_TABS = [
  { key: "personal", label: "1. Personal & Bar Council", icon: UserCheck },
  { key: "practice", label: "2. Practice & Experience", icon: Scale },
  { key: "chambers", label: "3. Chambers & Availability", icon: Building2 },
  { key: "documents", label: "4. Document Verification", icon: FileText },
  { key: "payout", label: "5. Payout & Declarations", icon: Landmark },
  { key: "history", label: "6. Verification History", icon: History },
] as const;

type TabKey = (typeof SECTION_TABS)[number]["key"];

export function LawyerApplicationClient({ initialData }: { initialData: LawyerApplicationDetail }) {
  const { push } = useToasts();
  const [data, setData] = useState<LawyerApplicationDetail>(initialData);
  const [activeTab, setActiveTab] = useState<TabKey>("personal");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [decisionTarget, setDecisionTarget] = useState<LawyerDecisionTarget | null>(null);
  const [previewDoc, setPreviewDoc] = useState<PreviewDocPayload | null>(null);
  const [reminding, setReminding] = useState(false);

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const raw = await api<unknown>(`/api/admin/lawyers/applications/${data.userId}`);
      setData(assertLawyerApplicationPayload(raw));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not refresh advocate application.");
    } finally {
      setLoading(false);
    }
  }, [data.userId]);

  useEffect(() => {
    setData(initialData);
  }, [initialData]);

  async function handleReminder() {
    setReminding(true);
    try {
      await api(`/api/admin/lawyers/applications/${data.userId}/remind`, { method: "POST" });
      push(`Verification update reminder sent to ${data.user.email}.`, "ok");
    } catch (err) {
      push(err instanceof ApiClientError ? err.message : "Could not send reminder.", "err");
    } finally {
      setReminding(false);
    }
  }

  const profile = data.profile;
  const pd = profile?.professionalData ?? null;
  const readiness = data.readiness;
  const displayName = data.user.name.startsWith("Adv.") ? data.user.name : `Adv. ${data.user.name}`;
  const avatarFileId = pd?.personal?.avatarFileId;
  const chamberPhotoIds = Array.isArray(pd?.personal?.chamberPhotoIds) ? pd.personal.chamberPhotoIds : [];
  const weeklySchedule = Array.isArray(pd?.consultation?.weeklySchedule) ? pd.consultation.weeklySchedule : [];

  const backHref =
    data.verificationStatus === "APPROVED"
      ? "/admin/verified-lawyers"
      : data.verificationStatus === "CHANGES_REQUESTED"
        ? "/admin/changes-requested-lawyers"
        : data.verificationStatus === "REJECTED"
          ? "/admin/rejected-lawyers"
          : data.verificationStatus === "SUSPENDED"
            ? "/admin/suspended-lawyers"
            : "/admin/pending-lawyers";

  return (
    <div className="space-y-5">
      <AdminOpsHeader
        section="Women Lawyers"
        pageTitle="Advocate Dossier"
        title={displayName}
        subtitle={`${data.user.email} · Phone: ${data.user.phone || "Not provided"} · Bar Council ID: ${profile?.barCouncilId || "Pending"}`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href={backHref}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-[var(--navy)] hover:bg-slate-50"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Queue
            </Link>
            <RefreshActionButton loading={loading} onClick={() => void reload()} />
          </div>
        }
      />

      <StaleDataAlert error={error ? { message: error } : null} onRetry={() => void reload()} onDismiss={() => setError(null)} />

      {/* Top Identity + Completeness Strip */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-start gap-4">
            {avatarFileId ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={`/api/files/${avatarFileId}`}
                alt={displayName}
                className="h-16 w-16 rounded-2xl border border-slate-200 object-cover shrink-0"
              />
            ) : (
              <div className="grid h-16 w-16 place-items-center rounded-2xl border border-[var(--rose-border)] bg-[var(--rose-soft)] text-lg font-black text-[var(--primary-button)] shrink-0">
                {data.user.name.replace(/^adv\.?\s+/i, "").slice(0, 2).toUpperCase()}
              </div>
            )}
            <div className="space-y-1.5 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <LawyerVerificationBadge status={data.verificationStatus} />
                <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-bold text-slate-700">
                  {profile?.barCouncilId || "Bar ID Pending"}
                </span>
                {data.user.emailVerified ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                    <MailCheck className="h-3 w-3" /> Email Verified
                  </span>
                ) : null}
                {data.user.isDemo ? (
                  <span className="rounded-md border border-slate-200 bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold uppercase text-slate-600">
                    Demo Account
                  </span>
                ) : null}
              </div>
              <p className="text-slate-600">
                Bar Council ID: {profile?.barCouncilId || "Pending"}
                {pd?.enrollment?.stateBarCouncil ? ` · ${pd.enrollment.stateBarCouncil}` : ""} ·{" "}
                {profile?.experienceYears ?? 0} years experience · {profile?.city || "City Not Set"}
              </p>
              <p className="text-[11px] text-slate-400">
                Submitted: {data.submittedAt ? new Date(data.submittedAt).toLocaleString("en-IN") : "Unsubmitted Draft"} · Last Reviewed:{" "}
                {data.reviewedAt ? new Date(data.reviewedAt).toLocaleString("en-IN") : "Not yet reviewed"}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2.5 sm:min-w-[320px] text-xs">
            <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-center">
              <span className="text-[10px] font-bold uppercase text-slate-500">Completeness</span>
              <p className="mt-0.5 text-lg font-black text-[var(--navy)] tabular-nums">
                {readiness.completenessPercent}%
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-center">
              <span className="text-[10px] font-bold uppercase text-slate-500">Declarations</span>
              <p className={`mt-0.5 text-lg font-black tabular-nums ${readiness.declarationSummary.affirmedCount === 5 ? "text-emerald-700" : "text-amber-700"}`}>
                {readiness.declarationSummary.affirmedCount}/{readiness.declarationSummary.totalCount}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-center">
              <span className="text-[10px] font-bold uppercase text-slate-500">Attached Docs</span>
              <p className={`mt-0.5 text-lg font-black tabular-nums ${readiness.documentsCount > 0 ? "text-emerald-700" : "text-amber-700"}`}>
                {readiness.documentsCount}
              </p>
            </div>
          </div>
        </div>

        {(readiness.approvalBlockedReason || readiness.advisoryNotice) ? (
          <div
            className={`mt-4 rounded-xl border p-3.5 text-xs flex items-start gap-2.5 ${
              readiness.approvalBlockedReason
                ? "border-rose-200 bg-rose-50 text-rose-900"
                : "border-amber-200 bg-amber-50 text-amber-950"
            }`}
          >
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="font-bold">
                {readiness.approvalBlockedReason ? "Verification Readiness Block" : "Document Verification Advisory"}
              </p>
              <p>{readiness.approvalBlockedReason || readiness.advisoryNotice}</p>
            </div>
          </div>
        ) : null}
      </section>

      {/* Main Split Workspace */}
      <div className="grid gap-5 lg:grid-cols-[1.55fr_0.95fr]">
        {/* Left: Structured Tabs */}
        <section className="space-y-4">
          <div className="flex flex-wrap gap-1.5 rounded-2xl border border-slate-200 bg-white p-2 shadow-xs">
            {SECTION_TABS.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setActiveTab(tab.key)}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition-colors ${
                    active
                      ? "bg-[var(--navy)] text-white"
                      : "text-slate-600 hover:bg-slate-100 hover:text-[var(--navy)]"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-5 text-xs">
            {activeTab === "personal" ? (
              <div className="space-y-5">
                <div>
                  <h2 className="text-sm font-black text-[var(--navy)] border-b border-slate-100 pb-2">
                    Identity &amp; Contact Directory
                  </h2>
                  <dl className="mt-3 grid gap-3 sm:grid-cols-2">
                    <div>
                      <dt className="text-slate-500 font-semibold">Official Advocate Name</dt>
                      <dd className="font-bold text-[var(--navy)] mt-0.5">{displayName}</dd>
                    </div>
                    <div>
                      <dt className="text-slate-500 font-semibold">Designation</dt>
                      <dd className="font-bold text-[var(--navy)] mt-0.5">
                        {pd?.personal?.designation || pd?.experience?.currentDesignation || "Advocate"}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-500 font-semibold">Official Phone</dt>
                      <dd className="font-bold text-[var(--navy)] mt-0.5">{data.user.phone || "Not provided"}</dd>
                    </div>
                    <div>
                      <dt className="text-slate-500 font-semibold">WhatsApp Contact</dt>
                      <dd className="font-bold text-[var(--navy)] mt-0.5">{pd?.personal?.whatsapp || "Same as phone / Not set"}</dd>
                    </div>
                    <div className="sm:col-span-2">
                      <dt className="text-slate-500 font-semibold">Consultation Languages</dt>
                      <dd className="font-semibold text-[var(--navy)] mt-1 flex flex-wrap gap-1.5">
                        {pd?.personal?.languages && pd.personal.languages.length > 0 ? (
                          pd.personal.languages.map((lang) => (
                            <span key={lang} className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11px]">
                              {lang}
                            </span>
                          ))
                        ) : (
                          <span className="text-slate-500">Not specified</span>
                        )}
                      </dd>
                    </div>
                  </dl>
                </div>

                <div>
                  <h2 className="text-sm font-black text-[var(--navy)] border-b border-slate-100 pb-2">
                    Bar Council Licensure &amp; Enrollment
                  </h2>
                  <dl className="mt-3 grid gap-3 sm:grid-cols-2">
                    <div>
                      <dt className="text-slate-500 font-semibold">State Bar Council</dt>
                      <dd className="font-bold text-[var(--navy)] mt-0.5">{pd?.enrollment?.stateBarCouncil || "Not specified"}</dd>
                    </div>
                    <div>
                      <dt className="text-slate-500 font-semibold">Bar Council Enrollment ID</dt>
                      <dd className="font-mono font-black text-[var(--primary-button)] mt-0.5">
                        {profile?.barCouncilId || pd?.enrollment?.enrollmentNumber || "Pending"}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-500 font-semibold">Enrollment Year</dt>
                      <dd className="font-bold text-[var(--navy)] mt-0.5">{pd?.enrollment?.enrollmentYear || "Not specified"}</dd>
                    </div>
                    <div>
                      <dt className="text-slate-500 font-semibold">AIBE / COP Status</dt>
                      <dd className="font-bold text-[var(--navy)] mt-0.5">
                        {[pd?.enrollment?.aibeStatus, pd?.enrollment?.copNumber].filter(Boolean).join(" · ") || "Not specified"}
                      </dd>
                    </div>
                  </dl>
                </div>

                <div>
                  <h2 className="text-sm font-black text-[var(--navy)] border-b border-slate-100 pb-2">
                    Academic &amp; Legal Qualifications
                  </h2>
                  <p className="mt-2 font-semibold text-[var(--navy)]">
                    Summary: {profile?.qualifications || "Not listed"}
                  </p>
                  {pd?.education?.qualificationsList && pd.education.qualificationsList.length > 0 ? (
                    <div className="mt-2 grid gap-2">
                      {pd.education.qualificationsList.map((qual, idx) => (
                        <div key={idx} className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                          <p className="font-bold text-[var(--navy)]">
                            {qual.degreeName || "Law Degree"} {qual.stream ? `(${qual.stream})` : ""}
                          </p>
                          <p className="text-[11px] text-slate-600 mt-0.5">
                            {qual.university || "University not listed"} {qual.college ? `· ${qual.college}` : ""}{" "}
                            {qual.completionYear ? `· Class of ${qual.completionYear}` : ""}
                          </p>
                        </div>
                      ))}
                    </div>
                  ) : null}
                </div>
              </div>
            ) : null}

            {activeTab === "practice" ? (
              <div className="space-y-5">
                <div>
                  <h2 className="text-sm font-black text-[var(--navy)] border-b border-slate-100 pb-2">
                    Legal Practice Areas, Courts &amp; Experience
                  </h2>
                  <dl className="mt-3 grid gap-3 sm:grid-cols-2">
                    <div>
                      <dt className="text-slate-500 font-semibold">Primary Practice Area</dt>
                      <dd className="font-bold text-[var(--navy)] mt-0.5">
                        {pd?.practice?.primary || profile?.practiceAreas || "Not specified"}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-500 font-semibold">Cumulative Experience</dt>
                      <dd className="font-bold text-[var(--navy)] mt-0.5">
                        {profile?.experienceYears ?? 0} Years at the Bar
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-500 font-semibold">Current Chambers / Firm</dt>
                      <dd className="font-bold text-[var(--navy)] mt-0.5">{pd?.experience?.currentChambers || "Independent Practice"}</dd>
                    </div>
                    <div>
                      <dt className="text-slate-500 font-semibold">Client Focus Groups</dt>
                      <dd className="font-semibold text-[var(--navy)] mt-0.5">
                        {pd?.practice?.clientFocus?.join(", ") || "General"}
                      </dd>
                    </div>
                    <div className="sm:col-span-2">
                      <dt className="text-slate-500 font-semibold">Primary Courts &amp; Jurisdictions</dt>
                      <dd className="font-semibold text-[var(--navy)] mt-0.5">
                        {[
                          ...(pd?.courts?.primaryCourts ?? []),
                          ...(pd?.courts?.jurisdictionStates ?? []),
                        ].join(", ") || profile?.city || "Not specified"}
                      </dd>
                    </div>
                    <div className="sm:col-span-2">
                      <dt className="text-slate-500 font-semibold">Official Advocate Biography</dt>
                      <dd className="mt-1 rounded-xl border border-slate-200 bg-slate-50 p-3 leading-relaxed text-slate-700">
                        {pd?.practice?.bio || profile?.bio || "No biography provided."}
                      </dd>
                    </div>
                  </dl>
                </div>

                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">Platform Activity Metrics</h3>
                  <div className="mt-2 grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                      <span className="text-slate-500">Consultations</span>
                      <p className="mt-0.5 text-lg font-black text-[var(--navy)] tabular-nums">{data.metrics.consultationsCount}</p>
                    </div>
                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                      <span className="text-slate-500">Legal Matters</span>
                      <p className="mt-0.5 text-lg font-black text-[var(--navy)] tabular-nums">{data.metrics.mattersCount}</p>
                    </div>
                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                      <span className="text-slate-500">Conflict Flags</span>
                      <p className="mt-0.5 text-lg font-black text-amber-700 tabular-nums">{data.metrics.conflictFlaggedCount}</p>
                    </div>
                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                      <span className="text-slate-500">Client Rating</span>
                      <p className="mt-0.5 text-lg font-black text-[var(--navy)] tabular-nums">
                        {data.metrics.reviewsCount > 0 ? `${data.metrics.averageRating.toFixed(1)} (${data.metrics.reviewsCount})` : "—"}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            ) : null}

            {activeTab === "chambers" ? (
              <div className="space-y-5">
                <div>
                  <h2 className="text-sm font-black text-[var(--navy)] border-b border-slate-100 pb-2">
                    Chambers, Consultation Tariffs &amp; Availability
                  </h2>
                  <dl className="mt-3 grid gap-3 sm:grid-cols-2">
                    <div className="sm:col-span-2">
                      <dt className="text-slate-500 font-semibold">Chamber / Office Address</dt>
                      <dd className="font-bold text-[var(--navy)] mt-0.5">
                        {[
                          pd?.office?.name,
                          profile?.officeAddress,
                          profile?.city,
                          pd?.office?.state,
                          pd?.office?.pinCode ? `- ${pd.office.pinCode}` : "",
                        ]
                          .filter(Boolean)
                          .join(", ") || "Online Video Only"}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-500 font-semibold">Consultation Modes</dt>
                      <dd className="font-bold text-[var(--navy)] mt-0.5">{describeLawyerMode(profile?.modes)}</dd>
                    </div>
                    <div>
                      <dt className="text-slate-500 font-semibold">Session Duration &amp; Buffer</dt>
                      <dd className="font-bold text-[var(--navy)] mt-0.5">
                        {pd?.consultation?.durationMinutes || 45} mins
                        {typeof pd?.consultation?.bufferMinutes === "number" ? ` (+${pd.consultation.bufferMinutes} min buffer)` : ""}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-500 font-semibold">Online Video Fee</dt>
                      <dd className="font-black text-[var(--navy)] mt-0.5">
                        {formatPaise((profile?.feeOnlineMinor ?? 0) > 0 ? profile!.feeOnlineMinor : profile?.feeMinor ?? 0)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-500 font-semibold">In-Person Chamber Fee</dt>
                      <dd className="font-black text-[var(--navy)] mt-0.5">
                        {formatPaise((profile?.feeInPersonMinor ?? 0) > 0 ? profile!.feeInPersonMinor : profile?.feeMinor ?? 0)}
                      </dd>
                    </div>
                  </dl>

                  {pd?.office?.facilities && pd.office.facilities.length > 0 ? (
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {pd.office.facilities.map((fac) => (
                        <span key={fac} className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-700">
                          {fac}
                        </span>
                      ))}
                    </div>
                  ) : null}
                </div>

                {weeklySchedule.length > 0 ? (
                  <div>
                    <h3 className="font-bold text-[var(--navy)] mb-2">Weekly Consultation Hours</h3>
                    <div className="grid gap-1.5 sm:grid-cols-2">
                      {weeklySchedule.map((day) => (
                        <div key={day.day} className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
                          <span className="font-bold text-[var(--navy)]">{day.day}</span>
                          <span className="text-slate-600">
                            {day.enabled && day.slots && day.slots.length > 0
                              ? day.slots.map((s) => `${s.startTime}-${s.endTime}`).join(", ")
                              : "Unavailable"}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : null}

                {chamberPhotoIds.length > 0 ? (
                  <div>
                    <h3 className="font-bold text-[var(--navy)] mb-2">Chamber Photos ({chamberPhotoIds.length})</h3>
                    <div className="flex flex-wrap gap-2.5">
                      {chamberPhotoIds.map((fid, idx) => (
                        <button
                          key={fid}
                          type="button"
                          onClick={() =>
                            setPreviewDoc({
                              fileId: fid,
                              fileName: `Chamber Photo ${idx + 1}`,
                              mimeType: "image/jpeg",
                              isPdf: false,
                              isImage: true,
                              kind: "CHAMBER_PHOTO",
                            })
                          }
                          className="group relative overflow-hidden rounded-xl border border-slate-200"
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={`/api/files/${fid}`} alt={`Chamber photo ${idx + 1}`} className="h-20 w-28 object-cover group-hover:opacity-85" />
                        </button>
                      ))}
                    </div>
                  </div>
                ) : null}
              </div>
            ) : null}

            {activeTab === "documents" ? (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2">
                  <div>
                    <h2 className="text-sm font-black text-[var(--navy)]">Bar Council Document Verification Centre</h2>
                    <p className="text-[11px] text-slate-500">
                      Private files are served exclusively via authorized RBAC stream (`/api/files/[id]`).
                    </p>
                  </div>
                  <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-bold text-slate-700">
                    {data.documents.length} uploaded file{data.documents.length === 1 ? "" : "s"}
                  </span>
                </div>

                {(() => {
                  const uploadedKinds = new Set(data.documents.map((d) => d.kind));
                  const missingMandatory = LAWYER_MANDATORY_DOC_SLOTS.filter((s) => !uploadedKinds.has(s.kind)).map((s) => s.label);
                  if (
                    (profile?.modes === "IN_PERSON" || profile?.modes === "BOTH") &&
                    !uploadedKinds.has("chamber_address_proof")
                  ) {
                    missingMandatory.push("Chamber / Office Address Proof");
                  }
                  return missingMandatory.length > 0 ? (
                    <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
                      <span className="font-bold">Missing Mandatory Documents: </span>
                      <span>{missingMandatory.join(", ")}</span>
                    </div>
                  ) : null;
                })()}
                {data.documents.length === 0 ? (
                  <LawyerEmptyState
                    title="No Bar Council Certificate Files Attached"
                    description="This applicant currently has 0 certificate files in the private document store. Verify their State Bar Council Enrollment ID manually or request credential uploads via Request Changes."
                    icon="shield"
                  />
                ) : (
                  <div className="grid gap-3">
                    {data.documents.map((doc) => {
                      const isPdf = doc.mimeType.includes("pdf") || doc.fileName.toLowerCase().endsWith(".pdf");
                      const isImage = doc.mimeType.startsWith("image/");
                      const rawDocsMeta = (pd as Record<string, unknown> | null)?.documents as
                        | { customLabels?: Record<string, string> }
                        | undefined;
                      const docLabel =
                        rawDocsMeta?.customLabels?.[doc.kind] ||
                        ALL_LAWYER_DOC_SLOTS.find((s) => s.kind === doc.kind)?.label ||
                        doc.kind.replaceAll("_", " ");
                      return (
                        <div
                          key={doc.id}
                          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5"
                        >
                          <div className="min-w-0 space-y-0.5">
                            <p className="font-bold text-[var(--navy)] truncate">{doc.fileName}</p>
                            <p className="text-[11px] text-slate-500">
                              Type: {docLabel} · {(doc.sizeBytes / 1024).toFixed(1)} KB · Uploaded{" "}
                              {new Date(doc.uploadedAt).toLocaleDateString("en-IN")}
                            </p>
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                setPreviewDoc({
                                  fileId: doc.fileId,
                                  fileName: doc.fileName,
                                  mimeType: doc.mimeType,
                                  isPdf,
                                  isImage,
                                  kind: doc.kind,
                                })
                              }
                              className="inline-flex items-center gap-1 rounded-xl bg-[var(--navy)] px-3 py-1.5 text-[11px] font-bold text-white hover:bg-slate-800"
                            >
                              <Eye className="h-3.5 w-3.5" />
                              Preview
                            </button>
                            <a
                              href={doc.previewUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                            >
                              <ExternalLink className="h-3.5 w-3.5" />
                              Open
                            </a>
                            <a
                              href={`${doc.previewUrl}?download=1`}
                              download={doc.fileName}
                              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                            >
                              <Download className="h-3.5 w-3.5" />
                              Save
                            </a>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            ) : null}

            {activeTab === "payout" ? (
              <div className="space-y-5">
                <div>
                  <h2 className="text-sm font-black text-[var(--navy)] border-b border-slate-100 pb-2">
                    Payout &amp; Masked Banking Metadata
                  </h2>
                  {pd?.payout && (pd.payout.bankName || pd.payout.upiId) ? (
                    <dl className="mt-3 grid gap-3 sm:grid-cols-2">
                      <div>
                        <dt className="text-slate-500 font-semibold">Account Holder Name</dt>
                        <dd className="font-bold text-[var(--navy)] mt-0.5">{pd.payout.accountHolderName || "Not set"}</dd>
                      </div>
                      <div>
                        <dt className="text-slate-500 font-semibold">Bank &amp; Branch</dt>
                        <dd className="font-bold text-[var(--navy)] mt-0.5">
                          {pd.payout.bankName || "Not set"} {pd.payout.branchName ? `(${pd.payout.branchName})` : ""}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-slate-500 font-semibold">Masked Account No.</dt>
                        <dd className="font-mono font-bold text-[var(--navy)] mt-0.5">
                          {pd.payout.accountNumberMasked || (pd.payout.accountLast4 ? `****${pd.payout.accountLast4}` : "Masked / Unavailable")}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-slate-500 font-semibold">IFSC / UPI</dt>
                        <dd className="font-mono font-bold text-[var(--navy)] mt-0.5">
                          {[pd.payout.ifscCode, pd.payout.upiId].filter(Boolean).join(" · ") || "Not set"}
                        </dd>
                      </div>
                    </dl>
                  ) : (
                    <p className="mt-3 text-slate-500">Bank / UPI payout metadata has not been saved yet.</p>
                  )}
                </div>

                <div>
                  <h2 className="text-sm font-black text-[var(--navy)] border-b border-slate-100 pb-2">
                    Statutory Advocate Declarations ({readiness.declarationSummary.affirmedCount}/{readiness.declarationSummary.totalCount} Affirmed)
                  </h2>
                  <div className="mt-3 space-y-2">
                    {readiness.declarationSummary.items.map((item) => (
                      <div
                        key={item.key}
                        className={`flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 ${
                          item.affirmed ? "border-emerald-200 bg-emerald-50/50" : "border-rose-200 bg-rose-50/60"
                        }`}
                      >
                        <span className="font-medium text-[var(--navy)]">{item.label}</span>
                        <span className={`font-bold ${item.affirmed ? "text-emerald-700" : "text-rose-700"}`}>
                          {item.affirmed ? "Affirmed" : "Missing"}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ) : null}

            {activeTab === "history" ? (
              <div className="space-y-4">
                <h2 className="text-sm font-black text-[var(--navy)] border-b border-slate-100 pb-2">
                  Immutable Verification Audit History ({data.history.length})
                </h2>
                {data.history.length === 0 ? (
                  <p className="text-slate-500">No verification transitions recorded yet.</p>
                ) : (
                  <div className="space-y-2.5">
                    {data.history.map((item) => (
                      <div key={item.id} className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-1">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <LawyerVerificationBadge status={item.toStatus} />
                            <span className="text-[11px] font-semibold text-slate-500">
                              from {item.fromStatus} · by {item.actorName || "System"}
                            </span>
                          </div>
                          <span className="text-[11px] text-slate-400 tabular-nums">
                            {new Date(item.createdAt).toLocaleString("en-IN")}
                          </span>
                        </div>
                        {item.note ? <p className="text-xs text-slate-700 pt-1">{item.note}</p> : null}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : null}
          </article>
        </section>

        {/* Right: Derived Checklist + Decision Actions */}
        <aside className="space-y-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4 lg:sticky lg:top-24">
            <div>
              <h2 className="text-sm font-black text-[var(--navy)]">Verification Checklist &amp; Decision</h2>
              <p className="mt-0.5 text-xs text-slate-500">Derived strictly from stored credentials &amp; declarations</p>
            </div>

            <div className="space-y-2 text-xs">
              {readiness.checklist.map((item) => (
                <div
                  key={item.key}
                  className="flex items-start gap-2 rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2"
                >
                  {item.passed ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                  ) : item.advisoryOnly ? (
                    <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
                  ) : (
                    <XCircle className="h-4 w-4 text-rose-600 shrink-0 mt-0.5" />
                  )}
                  <div className="min-w-0">
                    <p className="font-bold text-[var(--navy)]">{item.label}</p>
                    <p className="text-[11px] text-slate-500">{item.detail}</p>
                  </div>
                </div>
              ))}
            </div>

            <div className="border-t border-slate-100 pt-4 space-y-2">
              {data.verificationStatus !== "APPROVED" && data.verificationStatus !== "REJECTED" && data.verificationStatus !== "SUSPENDED" ? (
                <button
                  type="button"
                  disabled={!readiness.canApprove}
                  onClick={() =>
                    setDecisionTarget({
                      kind: "APPROVE",
                      requestId: data.requestId,
                      userId: data.userId,
                      name: displayName,
                      barCouncilId: profile?.barCouncilId,
                      readiness,
                    })
                  }
                  className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-45"
                >
                  <ShieldCheck className="h-4 w-4" />
                  Approve Advocate Profile
                </button>
              ) : null}

              {(data.verificationStatus === "PENDING_REVIEW" || data.verificationStatus === "APPROVED") ? (
                <button
                  type="button"
                  onClick={() =>
                    setDecisionTarget({
                      kind: "CHANGES",
                      requestId: data.requestId,
                      userId: data.userId,
                      name: displayName,
                      barCouncilId: profile?.barCouncilId,
                      readiness,
                    })
                  }
                  className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 px-4 py-2.5 text-xs font-bold text-blue-700 hover:bg-blue-100"
                >
                  Request Changes
                </button>
              ) : null}

              {(data.verificationStatus === "PENDING_REVIEW" || data.verificationStatus === "CHANGES_REQUESTED") ? (
                <button
                  type="button"
                  onClick={() =>
                    setDecisionTarget({
                      kind: "REJECT",
                      requestId: data.requestId,
                      userId: data.userId,
                      name: displayName,
                      barCouncilId: profile?.barCouncilId,
                    })
                  }
                  className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-bold text-rose-700 hover:bg-rose-100"
                >
                  <XCircle className="h-4 w-4" />
                  Reject Application
                </button>
              ) : null}

              {data.verificationStatus === "APPROVED" ? (
                <button
                  type="button"
                  onClick={() =>
                    setDecisionTarget({
                      kind: "SUSPEND",
                      requestId: data.requestId,
                      userId: data.userId,
                      name: displayName,
                      barCouncilId: profile?.barCouncilId,
                    })
                  }
                  className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-bold text-rose-700 hover:bg-rose-100"
                >
                  <ShieldAlert className="h-4 w-4" />
                  Suspend Advocate
                </button>
              ) : null}

              {(data.verificationStatus === "REJECTED" || data.verificationStatus === "INCOMPLETE" || data.verificationStatus === "DRAFT") ? (
                <button
                  type="button"
                  onClick={() =>
                    setDecisionTarget({
                      kind: "REOPEN_REVIEW",
                      requestId: data.requestId,
                      userId: data.userId,
                      name: displayName,
                      barCouncilId: profile?.barCouncilId,
                    })
                  }
                  className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-blue-700"
                >
                  <RotateCcw className="h-4 w-4" />
                  Reopen for Resubmission
                </button>
              ) : null}

              {data.verificationStatus === "SUSPENDED" ? (
                <button
                  type="button"
                  onClick={() =>
                    setDecisionTarget({
                      kind: "REACTIVATE",
                      requestId: data.requestId,
                      userId: data.userId,
                      name: displayName,
                      barCouncilId: profile?.barCouncilId,
                      readiness,
                    })
                  }
                  className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-emerald-700"
                >
                  <ShieldCheck className="h-4 w-4" />
                  Reactivate Advocate
                </button>
              ) : null}

              {["PENDING_REVIEW", "CHANGES_REQUESTED", "INCOMPLETE", "DRAFT"].includes(data.verificationStatus) ? (
                <button
                  type="button"
                  disabled={reminding}
                  onClick={() => void handleReminder()}
                  className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                >
                  <BellRing className="h-3.5 w-3.5" />
                  {reminding ? "Sending Reminder..." : "Send Update Reminder"}
                </button>
              ) : null}
            </div>
          </div>
        </aside>
      </div>

      <LawyerDecisionModal
        target={decisionTarget}
        onClose={() => setDecisionTarget(null)}
        onSuccess={() => void reload()}
      />

      <DoctorDocumentPreviewModal doc={previewDoc} onClose={() => setPreviewDoc(null)} />
    </div>
  );
}
