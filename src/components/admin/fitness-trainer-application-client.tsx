"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  CheckCircle2,
  AlertCircle,
  XCircle,
  ShieldAlert,
  Clock,
  User,
  Phone,
  Mail,
  MapPin,
  Calendar,
  Award,
  Layers,
  FileText,
  Eye,
  Download,
  CheckSquare,
  Square,
  ChevronRight,
  Sparkles,
  Building,
  Info,
  DollarSign,
  HeartHandshake,
  Dumbbell,
  ShieldCheck,
  Maximize2,
  X,
  ExternalLink,
} from "lucide-react";
import { formatWhen } from "@/lib/time";
import { formatPaise } from "@/lib/money";
import { useToasts } from "@/components/ui/toast";
import { api } from "@/lib/api-client";
import {
  assessTrainerProfile,
  mergeTrainerProfile,
} from "@/lib/fitness-profile";
import type { Prisma } from "@prisma/client";

type ApplicationUser = Prisma.UserGetPayload<Record<string, never>>;
type ApplicationProfile = Prisma.FitnessTrainerProfileGetPayload<{
  include: { packages: true; classes: true; sessions: true };
}>;
type ApplicationVerification = Prisma.VerificationRequestGetPayload<{
  include: {
    documents: { include: { file: true } };
    history: true;
  };
}>;

interface TrainerApplicationProps {
  user: ApplicationUser;
  profile: ApplicationProfile | null;
  verification: ApplicationVerification;
}

export function TrainerApplicationClient({
  user,
  profile,
  verification,
}: TrainerApplicationProps) {
  const router = useRouter();
  const push = useToasts((state) => state.push);

  const rawData = profile?.professionalData ? mergeTrainerProfile(profile.professionalData) : null;
  const assessment = assessTrainerProfile(rawData);

  // Review states
  const [decisionNote, setDecisionNote] = useState("");
  const [pending, setPending] = useState(false);
  const [activeTab, setActiveTab] = useState<
    "profile" | "location" | "services" | "schedule" | "documents" | "gallery" | "history"
  >("profile");

  // Document modal preview state
  const [previewDoc, setPreviewDoc] = useState<{
    fileId: string;
    fileName: string;
    mimeType: string;
    isPdf: boolean;
    isImage: boolean;
  } | null>(null);

  // Decision confirmation modal state
  const [modalAction, setModalAction] = useState<
    "APPROVE" | "REQUEST_CHANGES" | "REJECT" | "SUSPEND" | null
  >(null);

  // Verification Checklist State
  const [checklist, setChecklist] = useState({
    identityReviewed: false,
    credentialsVerified: false,
    experienceValid: false,
    studioLocationVerified: false,
    documentsChecked: false,
    declarationsAccepted: false,
  });

  const allChecklistItemsCompleted = Object.values(checklist).every(Boolean);

  function toggleChecklistItem(key: keyof typeof checklist) {
    setChecklist((prev) => ({ ...prev, [key]: !prev[key] }));
  }

  // Handle decisions
  async function submitDecision(action: "APPROVED" | "CHANGES_REQUESTED" | "REJECTED" | "SUSPENDED") {
    if (pending) return;

    const trimmedNote = decisionNote.trim();
    if ((action === "REJECTED" || action === "CHANGES_REQUESTED") && trimmedNote.length < 5) {
      push("Please enter a meaningful note or explanation of required changes (at least 5 characters).", "err");
      return;
    }

    setPending(true);
    try {
      await api(`/api/admin/verifications/${verification.id}`, {
        method: "POST",
        body: JSON.stringify({
          decision: action,
          note: trimmedNote || (action === "APPROVED" ? "Application verified and approved by admin." : ""),
        }),
      });

      push(`Decision saved: ${action.replace("_", " ")}.`, "ok");
      setModalAction(null);
      setDecisionNote("");
      router.refresh();
    } catch (err: unknown) {
      push((err instanceof Error ? err.message : null) || "Failed to submit verification decision.", "err");
    } finally {
      setPending(false);
    }
  }

  const pData = rawData;
  const initials = (user.name || "T")
    .split(" ")
    .map((n: string) => n[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
  const avatarId = pData?.identity?.photoFileId;

  return (
    <div className="space-y-6 pb-16">
      {/* 1. Header & Breadcrumbs */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-[0_1px_3px_rgba(0,0,0,0.05)]">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
              <Link href="/admin/pending-trainers" className="inline-flex items-center gap-1 hover:text-[var(--primary-button)] transition-colors">
                <ArrowLeft className="h-3 w-3" />
                Back to Pending Trainers
              </Link>
              <span>/</span>
              <span className="text-slate-400">Application</span>
              <span>/</span>
              <span className="font-mono text-slate-600">{verification.id.slice(-8)}</span>
            </div>

            <div className="mt-2 flex flex-wrap items-center gap-3">
              <h1 className="text-2xl font-black tracking-tight text-[var(--navy)] sm:text-3xl">
                {user.name}
              </h1>
              <span
                className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-bold border ${
                  verification.status === "APPROVED"
                    ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                    : verification.status === "PENDING_REVIEW"
                    ? "bg-amber-50 text-amber-700 border-amber-200"
                    : verification.status === "CHANGES_REQUESTED"
                    ? "bg-blue-50 text-blue-700 border-blue-200"
                    : verification.status === "REJECTED"
                    ? "bg-rose-50 text-rose-700 border-rose-200"
                    : "bg-slate-50 text-slate-700 border-slate-200"
                }`}
              >
                {verification.status.replace("_", " ")}
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Submitted on {formatWhen(verification.submittedAt || verification.updatedAt)} · Updated{" "}
              {formatWhen(verification.updatedAt)}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-slate-400">
              Completeness: <strong className={assessment.readyToSubmit ? "text-emerald-600" : "text-amber-600"}>{assessment.percent}%</strong>
            </span>
          </div>
        </div>
      </div>

      {/* 2. Main Two-Column Layout: Profile Workspace (Left) + Sticky Decision Panel (Right) */}
      <div className="grid gap-6 lg:grid-cols-[1.55fr_0.95fr] items-start">
        {/* Left Side: Onboarding Information Tabs & Content */}
        <div className="space-y-6">
          {/* Quick Profile Summary Banner */}
          <div className="rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-[0_1px_3px_rgba(0,0,0,0.05)]">
            <div className="flex flex-col sm:flex-row items-start gap-5">
              {avatarId ? (
                <img
                  src={`/api/files/${avatarId}`}
                  alt={user.name}
                  className="h-20 w-20 rounded-2xl border border-slate-200 object-cover shrink-0 shadow-sm"
                />
              ) : (
                <span className="flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl bg-rose-50 text-[var(--primary-button)] font-black text-2xl border border-rose-100">
                  {initials}
                </span>
              )}

              <div className="space-y-1.5 flex-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-lg font-bold text-[var(--navy)]">{user.name}</h2>
                  <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-bold text-slate-700">
                    {pData?.identity?.designation || profile?.specializations || "Fitness Coach"}
                  </span>
                  {pData?.identity?.experienceYears ? (
                    <span className="text-xs text-slate-500 font-medium">
                      · {pData.identity.experienceYears} Years Experience
                    </span>
                  ) : null}
                </div>

                <div className="grid gap-1.5 text-xs text-slate-600 sm:grid-cols-2 pt-1">
                  <div className="flex items-center gap-2">
                    <Mail className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                    <span className="truncate">{user.email}</span>
                    {user.emailVerified && (
                      <span className="text-[10px] font-bold text-emerald-600">(Verified)</span>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <Phone className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                    <span>{pData?.identity?.phone || user.phone || "Not provided"}</span>
                    {pData?.identity?.whatsapp && (
                      <span className="text-[10px] text-slate-400">(WA: {pData.identity.whatsapp})</span>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <MapPin className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                    <span className="truncate">
                      {pData?.location?.studioName
                        ? `${pData.location.studioName}, ${pData.location.city || profile?.city || ""}`
                        : profile?.city || "Location not published"}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Award className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                    <span className="truncate">
                      Primary: <strong className="text-slate-800">{pData?.categories?.primary || "General Fitness"}</strong>
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Section Navigation Tabs */}
          <div className="flex flex-wrap items-center gap-2 border-b border-slate-200/80 pb-2">
            {[
              { id: "profile", label: "1. Identity & Bio" },
              { id: "location", label: "2. Studio & Location" },
              { id: "services", label: "3. Categories & Modes" },
              { id: "schedule", label: "4. Schedule & Payout" },
              { id: "documents", label: `5. Documents (${verification.documents.length})` },
              { id: "gallery", label: `6. Gallery (${pData?.gallery?.images?.length || 0})` },
              { id: "history", label: `7. History (${verification.history?.length || 0})` },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() =>
                  setActiveTab(
                    tab.id as "profile" | "location" | "services" | "schedule" | "documents" | "gallery" | "history"
                  )
                }
                className={`rounded-xl px-3 py-1.5 text-xs font-bold transition-all ${
                  activeTab === tab.id
                    ? "bg-[var(--navy)] text-white shadow-sm"
                    : "bg-white text-slate-600 hover:bg-slate-100 hover:text-[var(--navy)] border border-slate-200"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Tab 1: Identity & Bio */}
          {activeTab === "profile" && (
            <div className="rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-[0_1px_3px_rgba(0,0,0,0.05)] space-y-5">
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--primary-button)]">
                  Personal & Professional Profile
                </h3>
                <dl className="mt-3 grid gap-3 sm:grid-cols-2 text-xs">
                  <div>
                    <dt className="text-slate-400 font-semibold">Full Legal Name</dt>
                    <dd className="mt-0.5 text-sm font-bold text-[var(--navy)]">{pData?.identity?.fullName || user.name}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-400 font-semibold">Designation</dt>
                    <dd className="mt-0.5 text-sm font-semibold text-slate-800">
                      {pData?.identity?.designation || profile?.specializations || "Not Provided"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-400 font-semibold">Years of Coaching Experience</dt>
                    <dd className="mt-0.5 text-sm font-semibold text-slate-800">
                      {pData?.identity?.experienceYears ?? profile?.experienceYears ?? 0} Years
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-400 font-semibold">Certification Registration ID</dt>
                    <dd className="mt-0.5 font-mono text-sm font-semibold text-slate-800">
                      {pData?.identity?.certificationRegistrationId || profile?.certifications || "Not Provided"}
                    </dd>
                  </div>
                </dl>
              </div>

              <div className="border-t border-slate-100 pt-4 space-y-4">
                <div>
                  <h4 className="text-xs font-bold text-slate-700">Short Trainer Biography</h4>
                  <p className="mt-1 text-xs text-slate-600 leading-relaxed bg-slate-50/70 rounded-xl p-3 border border-slate-100">
                    {pData?.bio?.short || profile?.bio || "No short biography provided."}
                  </p>
                </div>

                {pData?.bio?.detailed && (
                  <div>
                    <h4 className="text-xs font-bold text-slate-700">Detailed Coaching Background</h4>
                    <p className="mt-1 text-xs text-slate-600 leading-relaxed bg-slate-50/70 rounded-xl p-3 border border-slate-100">
                      {pData.bio.detailed}
                    </p>
                  </div>
                )}

                {pData?.bio?.philosophy && (
                  <div>
                    <h4 className="text-xs font-bold text-slate-700">Training Philosophy & Methodology</h4>
                    <p className="mt-1 text-xs text-slate-600 leading-relaxed bg-slate-50/70 rounded-xl p-3 border border-slate-100">
                      {pData.bio.philosophy}
                    </p>
                  </div>
                )}

                {pData?.bio?.quote && (
                  <div>
                    <h4 className="text-xs font-bold text-slate-700">Personal Motto / Quote</h4>
                    <p className="mt-1 text-xs italic text-slate-500 bg-slate-50/70 rounded-xl p-3 border border-slate-100">
                      &ldquo;{pData.bio.quote}&rdquo;
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Tab 2: Studio & Location */}
          {activeTab === "location" && (
            <div className="rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-[0_1px_3px_rgba(0,0,0,0.05)] space-y-5">
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--primary-button)]">
                  Studio & Operational Location
                </h3>
                <dl className="mt-3 grid gap-3 sm:grid-cols-2 text-xs">
                  <div>
                    <dt className="text-slate-400 font-semibold">Studio / Facility Name</dt>
                    <dd className="mt-0.5 text-sm font-bold text-[var(--navy)]">
                      {pData?.location?.studioName || "Independent Coach / No Studio"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-400 font-semibold">City & State</dt>
                    <dd className="mt-0.5 text-sm font-semibold text-slate-800">
                      {[pData?.location?.city || profile?.city, pData?.location?.state, pData?.location?.country]
                        .filter(Boolean)
                        .join(", ") || "Not Provided"}
                    </dd>
                  </div>
                  <div className="sm:col-span-2">
                    <dt className="text-slate-400 font-semibold">Full Address</dt>
                    <dd className="mt-0.5 text-xs text-slate-700 font-medium">
                      {pData?.location?.address || "No address provided."}
                      {pData?.location?.locality ? `, ${pData.location.locality}` : ""}
                      {pData?.location?.pinCode ? ` - ${pData.location.pinCode}` : ""}
                    </dd>
                  </div>
                  {pData?.location?.landmark && (
                    <div>
                      <dt className="text-slate-400 font-semibold">Nearby Landmark</dt>
                      <dd className="mt-0.5 text-xs text-slate-700 font-medium">{pData.location.landmark}</dd>
                    </div>
                  )}
                  {pData?.location?.mapsUrl && (
                    <div>
                      <dt className="text-slate-400 font-semibold">Google Maps URL</dt>
                      <dd className="mt-0.5 text-xs">
                        <a
                          href={pData.location.mapsUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="font-bold text-[var(--primary-button)] hover:underline inline-flex items-center gap-1"
                        >
                          View on Google Maps <ExternalLink className="h-3 w-3" />
                        </a>
                      </dd>
                    </div>
                  )}
                </dl>
              </div>

              {/* Amenities */}
              <div className="border-t border-slate-100 pt-4">
                <h4 className="text-xs font-bold text-slate-700">Studio Amenities & Features</h4>
                {pData?.amenities?.notApplicable ? (
                  <p className="mt-2 text-xs text-slate-400">Amenities marked as Not Applicable (Online Only / Outdoor).</p>
                ) : pData?.amenities?.selected?.length ? (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {pData.amenities.selected.map((am) => (
                      <span key={am} className="rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-700 border border-emerald-200">
                        {am}
                      </span>
                    ))}
                    {pData.amenities.other && (
                      <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700 border border-slate-200">
                        Other: {pData.amenities.other}
                      </span>
                    )}
                  </div>
                ) : (
                  <p className="mt-2 text-xs text-slate-400">No amenities selected.</p>
                )}
              </div>
            </div>
          )}

          {/* Tab 3: Categories & Delivery Modes */}
          {activeTab === "services" && (
            <div className="rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-[0_1px_3px_rgba(0,0,0,0.05)] space-y-5">
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--primary-button)]">
                  Coaching Specializations & Client Focus
                </h3>
                <dl className="mt-3 grid gap-3 sm:grid-cols-2 text-xs">
                  <div>
                    <dt className="text-slate-400 font-semibold">Primary Fitness Category</dt>
                    <dd className="mt-0.5 text-sm font-bold text-[var(--navy)]">
                      {pData?.categories?.primary || profile?.specializations || "General Fitness"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-400 font-semibold">Target Audience</dt>
                    <dd className="mt-0.5 text-xs font-bold text-slate-700">
                      {pData?.audience?.groups?.join(", ") || "All Audiences"}
                    </dd>
                  </div>
                  <div className="sm:col-span-2">
                    <dt className="text-slate-400 font-semibold">Additional Specializations</dt>
                    <dd className="mt-1 flex flex-wrap gap-1.5">
                      {pData?.categories?.additional?.length ? (
                        pData.categories.additional.map((cat) => (
                          <span key={cat} className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-800 border border-slate-200">
                            {cat}
                          </span>
                        ))
                      ) : (
                        <span className="text-xs text-slate-400">None selected</span>
                      )}
                    </dd>
                  </div>
                  <div className="sm:col-span-2">
                    <dt className="text-slate-400 font-semibold">Delivery Modes & Formats</dt>
                    <dd className="mt-1 flex flex-wrap gap-1.5">
                      {pData?.audience?.delivery?.length ? (
                        pData.audience.delivery.map((mode) => (
                          <span key={mode} className="rounded-lg bg-blue-50 px-2.5 py-1 text-xs font-bold text-blue-700 border border-blue-200">
                            {mode}
                          </span>
                        ))
                      ) : (
                        <span className="text-xs text-slate-400">{profile?.modes || "Not specified"}</span>
                      )}
                    </dd>
                  </div>
                </dl>
              </div>

              {pData?.categories?.expertise && (
                <div className="border-t border-slate-100 pt-4">
                  <h4 className="text-xs font-bold text-slate-700">Coaching Expertise & Focus Areas</h4>
                  <p className="mt-1 text-xs text-slate-600 leading-relaxed bg-slate-50/70 rounded-xl p-3 border border-slate-100">
                    {pData.categories.expertise}
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Tab 4: Schedule & Payout */}
          {activeTab === "schedule" && (
            <div className="rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-[0_1px_3px_rgba(0,0,0,0.05)] space-y-5">
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--primary-button)]">
                  Availability & Session Parameters
                </h3>
                <dl className="mt-3 grid gap-3 sm:grid-cols-3 text-xs">
                  <div>
                    <dt className="text-slate-400 font-semibold">Default Session Duration</dt>
                    <dd className="mt-0.5 text-sm font-bold text-[var(--navy)]">
                      {pData?.availability?.sessionMinutes || 60} Minutes
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-400 font-semibold">Buffer Between Sessions</dt>
                    <dd className="mt-0.5 text-sm font-bold text-[var(--navy)]">
                      {pData?.availability?.bufferMinutes || 15} Minutes
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-400 font-semibold">Advance Booking Window</dt>
                    <dd className="mt-0.5 text-sm font-bold text-[var(--navy)]">
                      {pData?.availability?.advanceBookingDays || 14} Days
                    </dd>
                  </div>
                </dl>
              </div>

              {/* Working Days Grid */}
              <div className="border-t border-slate-100 pt-4">
                <h4 className="text-xs font-bold text-slate-700 mb-2">Weekly Working Shifts</h4>
                <div className="grid gap-2 sm:grid-cols-2">
                  {pData?.availability?.days ? (
                    Object.entries(pData.availability.days).map(([day, sched]) => (
                      <div
                        key={day}
                        className={`rounded-xl border p-2.5 text-xs flex items-center justify-between ${
                          sched.enabled ? "border-emerald-200 bg-emerald-50/40 text-emerald-950 font-medium" : "border-slate-100 bg-slate-50 text-slate-400"
                        }`}
                      >
                        <span className="font-bold">{day}</span>
                        {sched.enabled ? (
                          <div className="text-right">
                            <span className="font-semibold text-emerald-800">
                              {sched.shifts.map((s) => `${s.start}-${s.end}`).join(", ")}
                            </span>
                            {sched.breakStart && (
                              <p className="text-[10px] text-emerald-600">Break: {sched.breakStart}-{sched.breakEnd}</p>
                            )}
                          </div>
                        ) : (
                          <span>Closed / Day Off</span>
                        )}
                      </div>
                    ))
                  ) : (
                    <p className="text-xs text-slate-400">No custom schedule configured.</p>
                  )}
                </div>
              </div>

              {/* Payout Information */}
              <div className="border-t border-slate-100 pt-4">
                <h4 className="text-xs font-bold text-slate-700">Trainer Payout & Bank Account Status</h4>
                {pData?.payout?.deferred ? (
                  <div className="mt-2 rounded-xl bg-slate-50 p-3 text-xs text-slate-600 border border-slate-200">
                    <p className="font-bold text-[var(--navy)]">Payout Setup Deferred by Trainer</p>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      The trainer chose to set up direct bank account details after verification approval.
                    </p>
                    {pData.payout.upiId && (
                      <p className="mt-1 font-mono text-[11px] text-slate-800">Provided UPI: {pData.payout.upiId}</p>
                    )}
                  </div>
                ) : (
                  <dl className="mt-2 grid gap-2 sm:grid-cols-3 text-xs">
                    <div>
                      <dt className="text-slate-400 font-semibold">Bank Name</dt>
                      <dd className="mt-0.5 font-bold text-slate-800">{pData?.payout?.bankName || "Not provided"}</dd>
                    </div>
                    <div>
                      <dt className="text-slate-400 font-semibold">Account Holder</dt>
                      <dd className="mt-0.5 font-bold text-slate-800">{pData?.payout?.accountHolder || "Not provided"}</dd>
                    </div>
                    <div>
                      <dt className="text-slate-400 font-semibold">Account Number</dt>
                      <dd className="mt-0.5 font-mono text-slate-800">
                        {pData?.payout?.accountLast4 ? `•••• •••• ${pData.payout.accountLast4}` : "Protected / Not stored"}
                      </dd>
                    </div>
                  </dl>
                )}
              </div>
            </div>
          )}

          {/* Tab 5: Documents & Certifications (Interactive Preview Support) */}
          {activeTab === "documents" && (
            <div className="rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-[0_1px_3px_rgba(0,0,0,0.05)] space-y-5">
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--primary-button)]">
                  Uploaded Verification Documents & Credentials
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  Click any document to open full preview or download verified file.
                </p>
              </div>

              <div className="space-y-3">
                {verification.documents.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-amber-200 bg-amber-50/50 p-6 text-center">
                    <FileText className="mx-auto h-8 w-8 text-amber-500" />
                    <p className="mt-2 text-xs font-bold text-amber-900">No verification documents attached</p>
                    <p className="mt-0.5 text-[11px] text-amber-700">
                      Applicant has not linked any credential or identity documents to this application.
                    </p>
                  </div>
                ) : (
                  verification.documents.map((doc) => {
                    const file = doc.file;
                    const isPdf = file.mimeType === "application/pdf";
                    const isImage = file.mimeType.startsWith("image/");

                    return (
                      <div
                        key={doc.id}
                        className="flex flex-col sm:flex-row sm:items-center justify-between rounded-xl border border-slate-200 bg-slate-50/40 p-4 gap-3 hover:border-slate-300 transition"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white border border-slate-200 text-[var(--primary-button)] shadow-xs">
                            <FileText className="h-5 w-5" />
                          </span>
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-[var(--navy)] truncate">{file.fileName}</p>
                            <p className="text-[11px] text-slate-400">
                              Kind: <strong className="text-slate-600">{doc.kind.toUpperCase()}</strong> · Size:{" "}
                              {file.sizeBytes ? `${Math.round(file.sizeBytes / 1024)} KB` : "2.0 MB"} · Type: {file.mimeType || "application/pdf"}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          {(isPdf || isImage) && (
                            <button
                              type="button"
                              onClick={() =>
                                setPreviewDoc({
                                  fileId: file.id,
                                  fileName: file.fileName,
                                  mimeType: file.mimeType,
                                  isPdf,
                                  isImage,
                                })
                              }
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-[var(--navy)] shadow-xs hover:border-[var(--primary-button)] hover:text-[var(--primary-button)] transition"
                            >
                              <Eye className="h-3.5 w-3.5" />
                              Inspect
                            </button>
                          )}
                          <a
                            href={`/api/files/${file.id}`}
                            download
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-700 shadow-xs hover:bg-slate-50 transition"
                          >
                            <Download className="h-3.5 w-3.5" />
                            Download
                          </a>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {/* Specific Certification Records from Onboarding */}
              {pData?.documents?.certifications?.length ? (
                <div className="border-t border-slate-100 pt-4">
                  <h4 className="text-xs font-bold text-slate-700 mb-2">Claimed Certificate Accreditations</h4>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {pData.documents.certifications.map((c) => (
                      <div key={c.id} className="rounded-xl border border-slate-200 bg-white p-3 text-xs space-y-1">
                        <p className="font-bold text-[var(--navy)]">{c.name}</p>
                        <p className="text-slate-500">Issued by: {c.organization} ({c.issueDate || "Date N/A"})</p>
                        <p className="font-mono text-[10px] text-slate-400">ID: {c.registrationId || "None"}</p>
                        {c.fileId && (
                          <button
                            type="button"
                            onClick={() =>
                              setPreviewDoc({
                                fileId: c.fileId,
                                fileName: c.name,
                                mimeType: "image/jpeg",
                                isPdf: false,
                                isImage: true,
                              })
                            }
                            className="text-[11px] font-bold text-[var(--primary-button)] hover:underline inline-flex items-center gap-1 pt-1"
                          >
                            <Eye className="h-3 w-3" /> View Linked Certificate
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>
          )}

          {/* Tab 6: Studio & Facility Gallery */}
          {activeTab === "gallery" && (
            <div className="rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-[0_1px_3px_rgba(0,0,0,0.05)] space-y-5">
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--primary-button)]">
                  Studio Photos & Visual Gallery
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  Enlarge photos to inspect studio cleanliness, safety equipment and training environment.
                </p>
              </div>

              {pData?.gallery?.images?.length ? (
                <div className="space-y-4">
                  {(() => {
                    const coverImg = pData.gallery.images.find((i) => i.cover);
                    return coverImg ? (
                      <div className="rounded-xl border border-[#fecdd3] bg-[#fff1f2]/40 p-3 space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--primary-button)]">
                            Selected Marketplace Cover Photo
                          </span>
                          <span className="rounded-full bg-[var(--primary-button)] px-2 py-0.5 text-[10px] font-bold text-white">
                            Active Cover
                          </span>
                        </div>
                        <div
                          onClick={() =>
                            setPreviewDoc({
                              fileId: coverImg.fileId,
                              fileName: coverImg.caption || "Selected Cover Photo",
                              mimeType: "image/jpeg",
                              isPdf: false,
                              isImage: true,
                            })
                          }
                          className="cursor-pointer overflow-hidden rounded-lg border border-[#fecdd3] aspect-[21/9] bg-slate-100"
                        >
                          <img
                            src={`/api/files/${coverImg.fileId}`}
                            alt={coverImg.caption || "Selected Cover Photo"}
                            className="h-full w-full object-cover"
                          />
                        </div>
                      </div>
                    ) : null;
                  })()}
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    {pData.gallery.images.map((img, i) => (
                      <div
                        key={img.fileId || i}
                        onClick={() =>
                          setPreviewDoc({
                            fileId: img.fileId,
                            fileName: img.caption || `Gallery Image ${i + 1}`,
                            mimeType: "image/jpeg",
                            isPdf: false,
                            isImage: true,
                          })
                        }
                        className={`group relative cursor-pointer overflow-hidden rounded-xl border bg-slate-100 aspect-video shadow-xs transition hover:shadow-md ${
                          img.cover ? "border-[#f43f5e] ring-2 ring-[#fecdd3]" : "border-slate-200"
                        }`}
                      >
                        <img
                          src={`/api/files/${img.fileId}`}
                          alt={img.caption || "Studio photograph"}
                          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity p-2 flex items-end justify-between">
                          <span className="text-[10px] font-bold text-white truncate">{img.caption || "Click to inspect"}</span>
                          <Maximize2 className="h-3.5 w-3.5 text-white shrink-0" />
                        </div>
                        {img.cover && (
                          <span className="absolute top-2 left-2 rounded-md bg-[var(--primary-button)] px-1.5 py-0.5 text-[9px] font-bold text-white shadow-xs">
                            Cover Photo
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <p className="text-xs text-slate-400 py-6 text-center">No studio gallery images uploaded.</p>
              )}
            </div>
          )}

          {/* Tab 7: Application Audit History */}
          {activeTab === "history" && (
            <div className="rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-[0_1px_3px_rgba(0,0,0,0.05)] space-y-5">
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--primary-button)]">
                  Lifecycle Status & Review Timeline
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  Full chronological record of application states, changes requested and administrator actions.
                </p>
              </div>

              <div className="space-y-4 pt-2">
                {verification.history?.length === 0 ? (
                  <p className="text-xs text-slate-400">No historical status transitions recorded.</p>
                ) : (
                  verification.history.map((item, idx: number) => (
                    <div key={item.id} className="relative flex items-start gap-3 text-xs">
                      {idx !== verification.history.length - 1 && (
                        <span className="absolute left-3.5 top-6 h-full w-0.5 bg-slate-100" />
                      )}
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-[var(--navy)] border border-slate-200 font-bold">
                        {verification.history.length - idx}
                      </span>
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-[var(--navy)]">
                            {item.fromStatus} &rarr; {item.toStatus}
                          </span>
                          <span className="text-[10px] text-slate-400">{formatWhen(item.createdAt)}</span>
                        </div>
                        {item.note && (
                          <p className="text-xs text-slate-600 bg-slate-50 p-2 rounded-lg border border-slate-100">
                            &ldquo;{item.note}&rdquo;
                          </p>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* Declarations Banner */}
          <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_1px_3px_rgba(0,0,0,0.05)] text-xs">
            <h4 className="font-bold text-slate-700 flex items-center gap-1.5 mb-2">
              <ShieldCheck className="h-4 w-4 text-emerald-600" />
              Applicant Legal Declarations
            </h4>
            <div className="grid gap-2 sm:grid-cols-2 text-slate-600">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                <span>Information accurate & truthful: <strong>{pData?.declarations?.accurateInfo ? "Yes" : "Pending"}</strong></span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                <span>Certificate ownership declared: <strong>{pData?.declarations?.credentialOwnership ? "Yes" : "Pending"}</strong></span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                <span>Platform partner terms agreed: <strong>{pData?.declarations?.partnerTerms ? "Yes" : "Pending"}</strong></span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                <span>No misleading medical claims: <strong>{pData?.declarations?.noMedicalClaims ? "Yes" : "Pending"}</strong></span>
              </div>
            </div>
          </div>
        </div>

        {/* Right Side: Sticky Decision Workspace */}
        <div className="space-y-6 lg:sticky lg:top-6">
          {/* Review Verification Checklist */}
          <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_1px_3px_rgba(0,0,0,0.05)] space-y-4">
            <div className="border-b border-slate-100 pb-3 flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
                <CheckSquare className="h-4 w-4 text-[var(--primary-button)]" />
                Review Checklist
              </h3>
              <span className="text-[10px] font-bold text-slate-400">
                {Object.values(checklist).filter(Boolean).length}/6 Checked
              </span>
            </div>

            <div className="space-y-2 text-xs">
              {(
                [
                  { key: "identityReviewed", label: "Trainer identity & contact verified" },
                  { key: "credentialsVerified", label: "Certifications & registrations inspected" },
                  { key: "experienceValid", label: "Coaching experience matches claims" },
                  { key: "studioLocationVerified", label: "Studio address / delivery mode confirmed" },
                  { key: "documentsChecked", label: "Attached files opened and validated" },
                  { key: "declarationsAccepted", label: "Code of conduct & terms verified" },
                ] as const
              ).map((item) => {
                const checked = checklist[item.key];
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => toggleChecklistItem(item.key)}
                    className={`w-full flex items-center justify-between p-2.5 rounded-xl border text-left transition-all ${
                      checked
                        ? "border-emerald-200 bg-emerald-50/50 text-emerald-950 font-medium"
                        : "border-slate-100 hover:border-slate-200 bg-slate-50/50 text-slate-600"
                    }`}
                  >
                    <span>{item.label}</span>
                    {checked ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                    ) : (
                      <Square className="h-4 w-4 text-slate-300 shrink-0" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Decision Actions Panel */}
          <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_1px_3px_rgba(0,0,0,0.05)] space-y-4">
            <div className="border-b border-slate-100 pb-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--navy)]">
                Verification Decision
              </h3>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Current status: <strong>{verification.status.replace("_", " ")}</strong>
              </p>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-700">Administrator Remarks / Reasons</label>
              <textarea
                rows={3}
                value={decisionNote}
                onChange={(e) => setDecisionNote(e.target.value)}
                placeholder="Enter approval congratulations, specific sections requiring modification, or rejection rationale..."
                className="w-full rounded-xl border border-slate-200 p-3 text-xs focus:border-[var(--primary-button)] focus:outline-none focus:ring-1 focus:ring-[var(--primary-button)] placeholder:text-slate-400"
              />
              <p className="text-[10px] text-slate-400">
                Notes are preserved in the audit trail and delivered via email to the trainer.
              </p>
            </div>

            <div className="space-y-2 pt-2">
              {/* Primary Action: Approve */}
              <button
                type="button"
                onClick={() => setModalAction("APPROVE")}
                disabled={verification.status === "APPROVED" || pending}
                className="w-full flex items-center justify-center gap-2 rounded-xl bg-emerald-600 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-emerald-700 active:scale-98 transition disabled:opacity-50"
              >
                <CheckCircle2 className="h-4 w-4" />
                Approve & Publish Trainer
              </button>

              {/* Secondary Action: Request Changes */}
              <button
                type="button"
                onClick={() => setModalAction("REQUEST_CHANGES")}
                disabled={pending}
                className="w-full flex items-center justify-center gap-2 rounded-xl border border-blue-200 bg-blue-50 py-2.5 text-xs font-bold text-blue-700 hover:bg-blue-100 active:scale-98 transition disabled:opacity-50"
              >
                <AlertCircle className="h-4 w-4" />
                Request Specific Changes
              </button>

              {/* Danger Action: Reject */}
              <button
                type="button"
                onClick={() => setModalAction("REJECT")}
                disabled={verification.status === "REJECTED" || pending}
                className="w-full flex items-center justify-center gap-2 rounded-xl border border-rose-200 bg-rose-50 py-2.5 text-xs font-bold text-rose-700 hover:bg-rose-100 active:scale-98 transition disabled:opacity-50"
              >
                <XCircle className="h-4 w-4" />
                Reject Application
              </button>

              {/* Suspension Action (If previously approved) */}
              {verification.status === "APPROVED" && (
                <button
                  type="button"
                  onClick={() => setModalAction("SUSPEND")}
                  disabled={pending}
                  className="w-full flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100 transition"
                >
                  <ShieldAlert className="h-4 w-4 text-slate-500" />
                  Suspend Approved Trainer
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* 3. Document / Image Preview Modal */}
      {previewDoc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs">
          <div className="relative flex flex-col w-full max-w-4xl max-h-[90vh] rounded-2xl bg-white shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5 bg-slate-50">
              <div className="flex items-center gap-2 min-w-0">
                <FileText className="h-4 w-4 text-[var(--primary-button)] shrink-0" />
                <span className="text-xs font-bold text-[var(--navy)] truncate">{previewDoc.fileName}</span>
              </div>
              <div className="flex items-center gap-2">
                <a
                  href={`/api/files/${previewDoc.fileId}`}
                  download
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Download
                </a>
                <button
                  type="button"
                  onClick={() => setPreviewDoc(null)}
                  className="rounded-lg p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-700 transition"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-auto p-4 flex items-center justify-center bg-slate-100">
              {previewDoc.isPdf ? (
                <iframe
                  src={`/api/files/${previewDoc.fileId}`}
                  className="w-full h-[70vh] rounded-xl border border-slate-300 bg-white"
                  title="PDF Preview"
                />
              ) : previewDoc.isImage ? (
                <img
                  src={`/api/files/${previewDoc.fileId}`}
                  alt={previewDoc.fileName}
                  className="max-h-[70vh] max-w-full rounded-xl object-contain shadow-md"
                />
              ) : (
                <p className="text-xs text-slate-500">Preview not supported for this file type.</p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 4. Consequential Decision Confirmation Modal */}
      {modalAction && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl space-y-4 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-start gap-3">
              <span
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                  modalAction === "APPROVE"
                    ? "bg-emerald-100 text-emerald-700"
                    : modalAction === "REQUEST_CHANGES"
                    ? "bg-blue-100 text-blue-700"
                    : "bg-rose-100 text-rose-700"
                }`}
              >
                {modalAction === "APPROVE" ? (
                  <CheckCircle2 className="h-5 w-5" />
                ) : modalAction === "REQUEST_CHANGES" ? (
                  <AlertCircle className="h-5 w-5" />
                ) : (
                  <XCircle className="h-5 w-5" />
                )}
              </span>
              <div>
                <h3 className="text-base font-bold text-[var(--navy)]">
                  {modalAction === "APPROVE"
                    ? "Confirm Trainer Approval"
                    : modalAction === "REQUEST_CHANGES"
                    ? "Request Application Changes"
                    : modalAction === "SUSPEND"
                    ? "Suspend Approved Trainer"
                    : "Reject Trainer Application"}
                </h3>
                <p className="mt-1 text-xs text-slate-500">
                  {modalAction === "APPROVE"
                    ? "This will activate the trainer's operational profile and publish them to the Fight D Fear public fitness marketplace."
                    : modalAction === "REQUEST_CHANGES"
                    ? "The trainer will receive notification with your notes to update their application and resubmit."
                    : modalAction === "SUSPEND"
                    ? "This will remove the coach from the public directory and block new client session bookings."
                    : "This application will be rejected and archived. Please ensure a valid rejection reason is entered."}
                </p>
              </div>
            </div>

            {modalAction !== "APPROVE" && (
              <div>
                <label className="text-xs font-bold text-slate-700">Detailed Reason (Required)</label>
                <textarea
                  rows={3}
                  value={decisionNote}
                  onChange={(e) => setDecisionNote(e.target.value)}
                  placeholder="Explain exactly what needs modification or why this application was denied..."
                  className="mt-1.5 w-full rounded-xl border border-slate-200 p-2.5 text-xs focus:border-[var(--primary-button)] focus:outline-none focus:ring-1 focus:ring-[var(--primary-button)]"
                />
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setModalAction(null)}
                disabled={pending}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  const decisionMap: Record<
                    "APPROVE" | "REQUEST_CHANGES" | "REJECT" | "SUSPEND",
                    "APPROVED" | "CHANGES_REQUESTED" | "REJECTED" | "SUSPENDED"
                  > = {
                    APPROVE: "APPROVED",
                    REQUEST_CHANGES: "CHANGES_REQUESTED",
                    REJECT: "REJECTED",
                    SUSPEND: "SUSPENDED",
                  };
                  submitDecision(decisionMap[modalAction]);
                }}
                disabled={pending}
                className={`rounded-xl px-4 py-2 text-xs font-bold text-white shadow-sm transition active:scale-95 disabled:opacity-50 ${
                  modalAction === "APPROVE"
                    ? "bg-emerald-600 hover:bg-emerald-700"
                    : modalAction === "REQUEST_CHANGES"
                    ? "bg-blue-600 hover:bg-blue-700"
                    : "bg-rose-600 hover:bg-rose-700"
                }`}
              >
                {pending ? "Processing..." : "Confirm Decision"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
