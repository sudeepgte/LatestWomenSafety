import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Award,
  Ban,
  CalendarCheck,
  CalendarClock,
  ClipboardCheck,
  Clock,
  CreditCard,
  Dumbbell,
  FileCheck2,
  IndianRupee,
  Lock,
  MapPin,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Star,
  UserCheck,
  Users,
  Wallet,
} from "lucide-react";
import { formatPaise } from "@/lib/money";
import { CentreLogoAvatar, CentreReviewsBoard } from "@/components/martial/operations";

export type CentreSummaryData = {
  ready: boolean;
  userStatus?: string;
  centre?: {
    id: string;
    name: string;
    city: string;
    state: string | null;
    pincode: string | null;
    phone: string | null;
    centreType: string | null;
    timezone: string;
    logoFileId: string | null;
    coverFileId: string | null;
    ownerName: string;
    disciplines: string[];
    openDays: string[];
    openTime: string;
    closeTime: string;
  };
  verificationStatus?: string;
  verification?: {
    status: string;
    reviewNote: string | null;
    submittedAt: string | null;
    reviewedAt: string | null;
  };
  assessment?: {
    percent: number;
    missing: string[];
    ready: boolean;
    hasDocument: boolean;
  };
  rating?: number | null;
  reviewCount?: number;
  enrolledStudents?: number;
  pendingApplications?: number;
  awaitingPayment?: number;
  activeBatches?: number;
  todaysClasses?: Array<{
    id: string;
    name: string;
    discipline: string;
    instructorName?: string | null;
    startTime: string;
    endTime: string;
    held: number;
    capacity: number;
    status: string;
  }>;
  upcomingSessionsCount?: number;
  upcomingSessions?: Array<{
    date: string;
    dayName: string;
    batchId: string;
    batchName: string;
    discipline: string;
    instructorName: string;
    startTime: string;
    endTime: string;
    held: number;
    capacity: number;
    status: string;
  }>;
  recentEnrollments?: Array<{
    id: string;
    studentName: string;
    programName: string;
    discipline: string;
    batchName: string;
    createdAt: string;
    applicationStatus: string;
    status: string;
    amountMinor: number;
  }>;
  batchOccupancy?: Array<{
    id: string;
    name: string;
    discipline: string;
    held: number;
    capacity: number;
    remaining: number;
    occupancyPct: number;
    status: string;
  }>;
  attendance?: {
    total: number;
    present: number;
    absent: number;
    late: number;
    excused: number;
    rate: number | null;
    periodLabel: string;
  };
  monthlyGrossMinor?: number;
  finance?: {
    monthlyGrossMinor: number;
    totalGrossMinor: number;
    platformCommissionMinor: number;
    centreShareMinor: number;
    refundedMinor: number;
  };
  recentActivity?: Array<{
    id: string;
    kind: string;
    title: string;
    detail: string;
    at: string;
  }>;
  recentReviews?: Array<{
    id: string;
    rating: number;
    title: string | null;
    comment: string;
    reply?: string | null;
    authorName: string;
    createdAt: string;
  }>;
};

function getGreeting(timeZone = "Asia/Kolkata") {
  const hour = Number(
    new Intl.DateTimeFormat("en-GB", { timeZone, hour: "numeric", hourCycle: "h23" }).format(new Date()),
  );
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

function humanStatus(verificationStatus: string, userStatus: string) {
  if (userStatus !== "ACTIVE") {
    return {
      label: "Centre Access Restricted",
      pillClass: "border-red-200 bg-red-50 text-red-700",
      subtitle: "Your account is currently restricted. Review account status details for next steps.",
    };
  }
  switch (verificationStatus) {
    case "APPROVED":
      return {
        label: "Verified & Operational",
        pillClass: "border-emerald-200 bg-emerald-50 text-emerald-700",
        subtitle: "Manage your academy, training programs, instructors, student enrollments, attendance and Centre operations from one workspace.",
      };
    case "PENDING_REVIEW":
      return {
        label: "Application Under Review",
        pillClass: "border-amber-200 bg-amber-50 text-amber-800",
        subtitle: "Your Centre application has been submitted and is awaiting administrative verification.",
      };
    case "CHANGES_REQUESTED":
      return {
        label: "Profile Updates Required",
        pillClass: "border-amber-200 bg-amber-50 text-amber-800",
        subtitle: "An administrator requested updates to your Centre profile before approval.",
      };
    case "REJECTED":
      return {
        label: "Application Not Approved",
        pillClass: "border-red-200 bg-red-50 text-red-700",
        subtitle: "Review the administrative decision and update your Centre profile if eligible to resubmit.",
      };
    default:
      return {
        label: "Profile Incomplete",
        pillClass: "border-[#fecdd3] bg-[#fff1f2] text-[#be123c]",
        subtitle: "Complete your Centre profile and upload required verification documents to unlock academy operations.",
      };
  }
}

function formatShortDate(iso: string | null | undefined) {
  if (!iso) return "—";
  return new Intl.DateTimeFormat("en-IN", { day: "2-digit", month: "short", year: "numeric" }).format(new Date(iso));
}

function humanEnrollmentAppStatus(status: string) {
  switch (status) {
    case "PENDING_REVIEW":
      return { label: "Pending Review", cls: "bg-amber-50 text-amber-800 border-amber-200" };
    case "APPROVED":
      return { label: "Approved", cls: "bg-emerald-50 text-emerald-700 border-emerald-200" };
    case "REJECTED":
      return { label: "Declined", cls: "bg-red-50 text-red-700 border-red-200" };
    default:
      return { label: "Submitted", cls: "bg-slate-100 text-slate-700 border-slate-200" };
  }
}

function humanPaymentStatus(status: string) {
  switch (status) {
    case "CONFIRMED":
    case "COMPLETED":
      return { label: "Paid (Sandbox)", cls: "bg-emerald-50 text-emerald-700 border-emerald-200" };
    case "PENDING_PAYMENT":
      return { label: "Awaiting Payment", cls: "bg-[#fff1f2] text-[#be123c] border-[#fecdd3]" };
    case "CANCELLED":
    case "REFUNDED":
      return { label: "Closed", cls: "bg-slate-100 text-slate-600 border-slate-200" };
    default:
      return { label: "Pending", cls: "bg-slate-100 text-slate-600 border-slate-200" };
  }
}

export function CentreDashboardView({ data, ownerFallbackName }: { data: CentreSummaryData; ownerFallbackName: string }) {
  if (!data.ready || !data.centre) {
    return (
      <div className="animate-fadeIn rounded-3xl border border-dashed border-[#fecdd3] bg-white p-10 text-center">
        <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-[#fff1f2] text-[#f43f5e]">
          <Sparkles className="h-6 w-6" />
        </div>
        <h1 className="mt-4 text-2xl font-black text-[#0f172a]">Welcome to Your Centre Hub</h1>
        <p className="mx-auto mt-2 max-w-md text-sm text-[#64748b]">
          Set up your Martial Arts Centre profile and upload verification documents to unlock batches, students, and attendance tools.
        </p>
        <Link
          href="/centres/settings"
          className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#f43f5e] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#e11d48]"
        >
          Complete Centre Profile
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    );
  }

  const centre = data.centre;
  const verificationStatus = data.verificationStatus || "DRAFT";
  const userStatus = data.userStatus || "ACTIVE";
  const approved = verificationStatus === "APPROVED" && userStatus === "ACTIVE";
  const displayName = centre.name && centre.name !== "Draft centre" ? centre.name : ownerFallbackName;
  const ownerName = centre.ownerName || ownerFallbackName;
  const locationText = [centre.city, centre.state].filter(Boolean).join(", ");
  const greeting = getGreeting(centre.timezone);
  const statusInfo = humanStatus(verificationStatus, userStatus);
  const initials = displayName
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("") || "MC";

  const assessment = data.assessment || { percent: 0, missing: [], ready: false, hasDocument: false };
  const totalChecks = 17;
  const completedChecks = Math.max(0, totalChecks - assessment.missing.length);

  // Onboarding Journey Stepper state
  const profileCoreDone = assessment.percent >= 80 && assessment.missing.filter((m) => m !== "Verification document" && m !== "Declarations").length === 0;
  const docsDone = assessment.hasDocument;
  const submittedDone = verificationStatus === "PENDING_REVIEW" || verificationStatus === "APPROVED";
  const reviewDone = verificationStatus === "APPROVED";

  const journeySteps = [
    { step: 1, label: "Account Created", done: true, active: false },
    { step: 2, label: "Complete Centre Profile", done: profileCoreDone, active: !profileCoreDone && verificationStatus === "DRAFT" },
    { step: 3, label: "Upload Verification Documents", done: docsDone, active: profileCoreDone && !docsDone },
    { step: 4, label: "Submit Application", done: submittedDone, active: assessment.ready && verificationStatus === "DRAFT" },
    { step: 5, label: "Administrative Verification", done: reviewDone, active: verificationStatus === "PENDING_REVIEW" || verificationStatus === "CHANGES_REQUESTED" },
    { step: 6, label: "Centre Operations Unlocked", done: approved, active: false },
  ];

  const primaryBannerAction = approved
    ? { href: "/centres/batches", label: "Manage Programs & Batches" }
    : verificationStatus === "PENDING_REVIEW"
      ? { href: "/centres/verification-status", label: "View Verification Status" }
      : verificationStatus === "CHANGES_REQUESTED"
        ? { href: "/centres/settings", label: "Review Requested Changes" }
        : { href: "/centres/settings", label: "Continue Profile Completion" };

  return (
    <div className="space-y-6">
      {/* Premium Welcome Banner */}
      <section className="relative overflow-hidden rounded-3xl border border-[#fecdd3]/80 bg-white p-6 shadow-sm sm:p-7">
        {/* Subtle CSS-only decorative geometry */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-20 -right-20 h-64 w-64 rounded-full bg-gradient-to-br from-[#ffe4e6]/70 via-[#fff1f2]/50 to-transparent"
        />

        <div className="relative z-10 flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex min-w-0 items-start gap-4 sm:items-center">
            <CentreLogoAvatar
              src={centre.logoFileId ? `/api/media/${centre.logoFileId}` : null}
              alt={displayName}
              initials={initials}
            />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#fff1f2] px-2.5 py-0.5 text-xs font-bold text-[#e11d48]">
                  <Clock className="h-3 w-3" />
                  {greeting}, {ownerName}
                </span>
                <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${statusInfo.pillClass}`}>
                  {approved ? <ShieldCheck className="h-3.5 w-3.5" /> : <ShieldAlert className="h-3.5 w-3.5" />}
                  {statusInfo.label}
                </span>
              </div>
              <h1 className="mt-2 text-xl font-black tracking-tight text-[#0f172a] sm:text-2xl">
                Welcome to Your Centre Hub — {displayName}
              </h1>
              <p className="mt-1 max-w-2xl text-sm text-[#64748b]">{statusInfo.subtitle}</p>
              <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-medium text-[#475569]">
                <span>{centre.centreType || "Martial Arts Centre"}</span>
                {locationText ? (
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5 text-[#f43f5e]" />
                    {locationText}
                  </span>
                ) : (
                  <span className="text-[#94a3b8]">Location not added yet</span>
                )}
                {centre.disciplines.length ? (
                  <span className="truncate">
                    {centre.disciplines.slice(0, 3).join(" · ")}
                    {centre.disciplines.length > 3 ? ` +${centre.disciplines.length - 3}` : ""}
                  </span>
                ) : null}
              </div>
            </div>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2.5 self-start lg:self-center">
            <Link
              href={primaryBannerAction.href}
              className="inline-flex items-center gap-2 rounded-xl bg-[#f43f5e] px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-[#e11d48]"
            >
              {primaryBannerAction.label}
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/centres/settings"
              className="inline-flex items-center gap-2 rounded-xl border border-[#e2e8f0] bg-white px-4 py-2.5 text-sm font-semibold text-[#334155] transition hover:border-[#fecdd3] hover:bg-[#fff1f2]"
            >
              Centre Settings
            </Link>
          </div>
        </div>

        {/* Verified & Active Status Card inside Welcome Box */}
        <div className="relative z-10 mt-5 border-t border-[#f1f5f9] pt-4">
          {approved ? (
            <div className="flex flex-col justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/75 px-4 py-3 sm:flex-row sm:items-center">
              <div className="flex items-start gap-2.5 sm:items-center">
                <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600 sm:mt-0" />
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-xs font-extrabold text-emerald-950">Verified &amp; Active</p>
                    <span className="rounded-full border border-emerald-200 bg-white px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                      {assessment.percent}% Profile Complete
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-emerald-800">
                    Academy operations are unlocked for batches, students, attendance, reviews, and payouts.
                  </p>
                </div>
              </div>
              <div className="flex shrink-0 flex-wrap items-center gap-2 text-xs font-semibold">
                <Link
                  href="/centres/settings"
                  className="rounded-xl border border-emerald-200 bg-white px-3 py-1.5 text-emerald-800 hover:bg-emerald-50"
                >
                  Edit Profile
                </Link>
                <Link
                  href="/centres/verification-status"
                  className="rounded-xl border border-emerald-200 bg-white px-3 py-1.5 text-emerald-800 hover:bg-emerald-50"
                >
                  Verification Status
                </Link>
              </div>
            </div>
          ) : (
            <div className="flex flex-col justify-between gap-3 rounded-2xl border border-[#fecdd3] bg-[#fff1f2]/80 px-4 py-3 sm:flex-row sm:items-center">
              <div className="flex-1 space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-bold text-[#9f1239]">{statusInfo.label}</span>
                  <span className="font-extrabold text-[#0f172a]">{assessment.percent}%</span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#ffe4e6]">
                  <div
                    className="h-full rounded-full bg-[#f43f5e]"
                    style={{ width: `${Math.min(100, Math.max(0, assessment.percent))}%` }}
                  />
                </div>
              </div>
              <Link
                href={primaryBannerAction.href}
                className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-[#fecdd3] bg-white px-3 py-1.5 text-xs font-bold text-[#e11d48] hover:bg-[#fff1f2]"
              >
                {primaryBannerAction.label}
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          )}
        </div>
      </section>

      {/* STATUS-AWARE NON-APPROVED WORKSPACE */}
      {!approved ? (
        <div className="space-y-6">
          {/* Status-specific callout */}
          {userStatus !== "ACTIVE" ? (
            <section className="rounded-3xl border border-red-200 bg-red-50/70 p-6">
              <div className="flex items-start gap-3">
                <Ban className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
                <div>
                  <h2 className="text-base font-bold text-red-900">Centre Access Restricted</h2>
                  <p className="mt-1 text-sm text-red-800">
                    {data.verification?.reviewNote || "Your Martial Arts Centre account is currently suspended or inactive. Operational tools are disabled."}
                  </p>
                  <Link
                    href="/centres/verification-status"
                    className="mt-3 inline-flex items-center gap-1.5 rounded-xl border border-red-300 bg-white px-3.5 py-2 text-xs font-bold text-red-700 hover:bg-red-50"
                  >
                    View Account Status
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            </section>
          ) : verificationStatus === "CHANGES_REQUESTED" ? (
            <section className="rounded-3xl border border-amber-200 bg-amber-50/80 p-6">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                <div className="flex items-start gap-3">
                  <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
                  <div>
                    <h2 className="text-base font-bold text-amber-950">Profile Updates Required</h2>
                    <p className="mt-1 text-sm text-amber-900">
                      {data.verification?.reviewNote || "Please review and update your Centre profile details, then resubmit for verification."}
                    </p>
                  </div>
                </div>
                <Link
                  href="/centres/settings"
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-amber-600 px-4 py-2 text-xs font-bold text-white transition hover:bg-amber-700"
                >
                  Review Requested Changes
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </section>
          ) : verificationStatus === "REJECTED" ? (
            <section className="rounded-3xl border border-red-200 bg-red-50/70 p-6">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                <div className="flex items-start gap-3">
                  <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
                  <div>
                    <h2 className="text-base font-bold text-red-900">Application Not Approved</h2>
                    <p className="mt-1 text-sm text-red-800">
                      {data.verification?.reviewNote || "Your Centre verification application was not approved. Please review the decision details."}
                    </p>
                  </div>
                </div>
                <div className="flex shrink-0 flex-wrap gap-2">
                  <Link
                    href="/centres/verification-status"
                    className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-white px-3.5 py-2 text-xs font-bold text-red-700 hover:bg-red-50"
                  >
                    View Decision
                  </Link>
                  <Link
                    href="/centres/settings"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#f43f5e] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#e11d48]"
                  >
                    Edit Profile
                  </Link>
                </div>
              </div>
            </section>
          ) : null}

          {/* Onboarding Progress + Stepper */}
          <div className="grid gap-6 lg:grid-cols-3">
            <section className="rounded-3xl border border-[#e2e8f0] bg-white p-6 lg:col-span-2">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-bold tracking-wider text-[#e11d48] uppercase">Centre Onboarding Journey</p>
                  <h2 className="mt-1 text-lg font-extrabold text-[#0f172a]">
                    {verificationStatus === "PENDING_REVIEW"
                      ? "Application Submitted — Awaiting Review"
                      : "Complete Your Centre Profile to Unlock Operations"}
                  </h2>
                </div>
                <div className="text-right">
                  <p className="text-2xl font-black text-[#0f172a]">{assessment.percent}%</p>
                  <p className="text-xs text-[#64748b]">
                    {completedChecks} of {totalChecks} checks complete
                  </p>
                </div>
              </div>

              <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-[#ffe4e6]">
                <div
                  className="h-full rounded-full bg-[#f43f5e] transition-all duration-500"
                  style={{ width: `${Math.min(100, Math.max(0, assessment.percent))}%` }}
                />
              </div>

              {/* 6-step visual stepper */}
              <div className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {journeySteps.map((s) => (
                  <div
                    key={s.step}
                    className={`rounded-2xl border p-3.5 transition ${
                      s.done
                        ? "border-emerald-200 bg-emerald-50/60"
                        : s.active
                          ? "border-[#fecdd3] bg-[#fff1f2]"
                          : "border-[#e2e8f0] bg-[#f8fafc]"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`grid h-6 w-6 place-items-center rounded-full text-xs font-bold ${
                          s.done
                            ? "bg-emerald-600 text-white"
                            : s.active
                              ? "bg-[#f43f5e] text-white"
                              : "bg-[#e2e8f0] text-[#64748b]"
                        }`}
                      >
                        {s.done ? "✓" : s.step}
                      </span>
                      <span className="text-[11px] font-semibold text-[#64748b]">
                        {s.done ? "Completed" : s.active ? "In Progress" : "Upcoming"}
                      </span>
                    </div>
                    <p className="mt-2 text-xs font-bold text-[#0f172a]">{s.label}</p>
                  </div>
                ))}
              </div>

              {verificationStatus === "PENDING_REVIEW" ? (
                <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50/70 p-4 text-xs text-amber-900">
                  <div>
                    <p className="font-bold">Submitted on {formatShortDate(data.verification?.submittedAt)}</p>
                    <p className="mt-0.5 text-amber-800">
                      Our verification team reviews your centre details and registration documents before enabling member discovery and batch scheduling.
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <Link href="/centres/settings" className="rounded-xl border border-amber-300 bg-white px-3 py-2 font-bold text-amber-900 hover:bg-amber-50">
                      View Submitted Profile
                    </Link>
                    <Link href="/centres/verification-status" className="rounded-xl bg-amber-600 px-3 py-2 font-bold text-white hover:bg-amber-700">
                      Verification Status
                    </Link>
                  </div>
                </div>
              ) : null}
            </section>

            {/* Remaining Requirements & Document Checklist */}
            <section className="rounded-3xl border border-[#e2e8f0] bg-white p-6">
              <div className="flex items-center gap-2">
                <FileCheck2 className="h-5 w-5 text-[#f43f5e]" />
                <h2 className="text-base font-extrabold text-[#0f172a]">Requirements Checklist</h2>
              </div>
              <p className="mt-1 text-xs text-[#64748b]">
                {assessment.missing.length === 0
                  ? "All required sections and documents are ready for submission."
                  : `${assessment.missing.length} required item${assessment.missing.length === 1 ? "" : "s"} remaining before submission:`}
              </p>

              {assessment.missing.length > 0 ? (
                <ul className="mt-3 max-h-52 space-y-1.5 overflow-y-auto pr-1 text-xs">
                  {assessment.missing.map((item) => (
                    <li key={item} className="flex items-center gap-2 rounded-xl bg-[#fff1f2] px-3 py-2 font-medium text-[#9f1239]">
                      <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#f43f5e]" />
                      {item}
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="mt-4 rounded-2xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs font-semibold text-emerald-800">
                  Your profile is 100% complete. You can submit for verification from Step 11 of Centre Settings.
                </div>
              )}

              <Link
                href="/centres/settings"
                className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-[#f43f5e] px-4 py-2.5 text-xs font-bold text-white transition hover:bg-[#e11d48]"
              >
                {verificationStatus === "PENDING_REVIEW" ? "View Profile Details" : "Open Profile Wizard"}
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </section>
          </div>

          {/* Locked Features Explanation (replaces fake zero-stat operational shortcuts) */}
          <section className="rounded-3xl border border-[#e2e8f0] bg-white p-6">
            <div className="flex items-center gap-2">
              <Lock className="h-4 w-4 text-[#64748b]" />
              <h2 className="text-base font-extrabold text-[#0f172a]">Academy Operations Locked Until Approval</h2>
            </div>
            <p className="mt-1 text-xs text-[#64748b]">
              To protect women trainees and maintain verified safety standards, operational modules unlock automatically once your Centre verification is approved.
            </p>
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {[
                { title: "Programs & Batches", desc: "Create martial arts programs, schedules, and capacity limits." },
                { title: "Student Enrollments", desc: "Review member applications, approve seats, and track payments." },
                { title: "Attendance & QR", desc: "Record daily session attendance and QR check-ins." },
                { title: "Belt Grading & Certificates", desc: "Evaluate students and issue rank certificates." },
                { title: "Instructor Staff", desc: "Assign coaches and manage instructor profiles." },
                { title: "Finance & Payouts", desc: "Track sandbox fee collections and platform commission snapshots." },
              ].map((item) => (
                <div key={item.title} className="flex items-start gap-3 rounded-2xl border border-[#e2e8f0] bg-[#f8fafc] p-3.5 opacity-85">
                  <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[#94a3b8]" />
                  <div>
                    <p className="text-xs font-bold text-[#334155]">{item.title}</p>
                    <p className="mt-0.5 text-[11px] text-[#64748b]">{item.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      ) : (
        /* APPROVED OPERATIONAL DASHBOARD */
        <div className="space-y-6">
          {/* Group 1: Academy & Enrollment KPIs */}
          <section className="space-y-3">
            <h2 className="text-xs font-bold tracking-wider text-[#64748b] uppercase">Academy &amp; Enrollment Overview</h2>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <KpiCard
                href="/centres/students"
                icon={<Users className="h-5 w-5 text-[#e11d48]" />}
                label="Active Students"
                value={String(data.enrolledStudents || 0)}
                sub="Confirmed & active trainees"
              />
              <KpiCard
                href="/centres/students"
                icon={<UserCheck className="h-5 w-5 text-amber-600" />}
                label="Pending Applications"
                value={String(data.pendingApplications || 0)}
                sub="Awaiting your review"
              />
              <KpiCard
                href="/centres/students"
                icon={<CreditCard className="h-5 w-5 text-[#e11d48]" />}
                label="Awaiting Payment"
                value={String(data.awaitingPayment || 0)}
                sub="Approved, pending member checkout"
              />
              <KpiCard
                href="/centres/batches"
                icon={<Dumbbell className="h-5 w-5 text-[#0f172a]" />}
                label="Active Batches"
                value={String(data.activeBatches || 0)}
                sub="Currently open schedules"
              />
            </div>
          </section>

          {/* Group 2: Schedule, Attendance, Finance (Sandbox) & Rating */}
          <section className="space-y-3">
            <h2 className="text-xs font-bold tracking-wider text-[#64748b] uppercase">Schedule, Attendance &amp; Financial Snapshot (Sandbox)</h2>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <KpiCard
                href="/centres/attendance"
                icon={<CalendarCheck className="h-5 w-5 text-[#e11d48]" />}
                label="Today's Classes"
                value={String(data.todaysClasses?.length || 0)}
                sub={`${data.upcomingSessionsCount || 0} sessions in next 7 days`}
              />
              <KpiCard
                href="/centres/attendance"
                icon={<ClipboardCheck className="h-5 w-5 text-emerald-600" />}
                label="Attendance Rate"
                value={data.attendance?.rate !== null && data.attendance?.rate !== undefined ? `${data.attendance.rate}%` : "—"}
                sub={data.attendance?.total ? `${data.attendance.total} records (${data.attendance.periodLabel})` : "No attendance recorded yet"}
              />
              <KpiCard
                href="/centres/finance"
                icon={<IndianRupee className="h-5 w-5 text-[#0f172a]" />}
                label="Monthly Gross (Sandbox)"
                value={formatPaise(data.finance?.monthlyGrossMinor || 0)}
                sub={`Calc. share: ${formatPaise(data.finance?.centreShareMinor || 0)}`}
              />
              <KpiCard
                href="/centres/dashboard#reviews"
                icon={<Star className="h-5 w-5 text-amber-500" />}
                label="Average Student Rating"
                value={data.rating !== null && data.rating !== undefined ? `${data.rating} ★` : "—"}
                sub={data.reviewCount ? `Based on ${data.reviewCount} review${data.reviewCount === 1 ? "" : "s"}` : "No reviews yet"}
              />
            </div>
          </section>

          {/* Quick Operational Actions */}
          <section className="space-y-3">
            <h2 className="text-xs font-bold tracking-wider text-[#64748b] uppercase">Quick Operational Actions</h2>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
              {[
                { href: "/centres/batches", title: "Programs & Batches", desc: "Create or edit schedules", icon: Dumbbell },
                { href: "/centres/students", title: "Manage Students", desc: "Review & approve applications", icon: Users },
                { href: "/centres/attendance", title: "Record Attendance", desc: "Mark daily & QR check-ins", icon: ClipboardCheck },
                { href: "/centres/instructors", title: "Instructors", desc: "Assign teaching staff", icon: UserCheck },
                { href: "/centres/grading", title: "Belt Grading", desc: "Evaluate & issue certificates", icon: Award },
                { href: "/centres/finance", title: "View Finance", desc: "Sandbox orders & commission", icon: Wallet },
              ].map((action) => {
                const Icon = action.icon;
                return (
                  <Link
                    key={action.href}
                    href={action.href}
                    className="group rounded-2xl border border-[#e2e8f0] bg-white p-4 transition-all duration-150 hover:-translate-y-0.5 hover:border-[#fecdd3] hover:shadow-sm"
                  >
                    <div className="grid h-9 w-9 place-items-center rounded-xl bg-[#fff1f2] text-[#e11d48] transition group-hover:bg-[#f43f5e] group-hover:text-white">
                      <Icon className="h-4 w-4" />
                    </div>
                    <p className="mt-3 text-sm font-bold text-[#0f172a]">{action.title}</p>
                    <p className="mt-0.5 text-xs text-[#64748b]">{action.desc}</p>
                  </Link>
                );
              })}
            </div>
          </section>

          {/* Today's Schedule + Upcoming Sessions */}
          <div className="grid gap-6 lg:grid-cols-2">
            <section className="rounded-3xl border border-[#e2e8f0] bg-white p-6">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <CalendarCheck className="h-5 w-5 text-[#f43f5e]" />
                  <h2 className="text-base font-extrabold text-[#0f172a]">Today&apos;s Training Schedule</h2>
                </div>
                <Link href="/centres/batches" className="text-xs font-bold text-[#e11d48] hover:underline">
                  Manage Batches
                </Link>
              </div>
              {data.todaysClasses?.length ? (
                <div className="mt-4 space-y-3">
                  {data.todaysClasses.map((batch) => (
                    <div key={batch.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#e2e8f0] bg-[#f8fafc] p-4">
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-[#0f172a]">{batch.name}</p>
                        <p className="mt-0.5 text-xs text-[#64748b]">
                          {batch.discipline} · {batch.startTime}–{batch.endTime}
                          {batch.instructorName ? ` · ${batch.instructorName}` : ""}
                        </p>
                        <p className="mt-1 text-xs font-semibold text-[#334155]">
                          {batch.held}/{batch.capacity} students · <span className="text-emerald-700">{batch.status}</span>
                        </p>
                      </div>
                      <div className="flex shrink-0 gap-2">
                        <Link
                          href="/centres/attendance"
                          className="rounded-xl bg-[#f43f5e] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#e11d48]"
                        >
                          Attendance
                        </Link>
                        <Link
                          href="/centres/batches"
                          className="rounded-xl border border-[#e2e8f0] bg-white px-3 py-1.5 text-xs font-semibold text-[#334155] hover:border-[#fecdd3]"
                        >
                          View Batch
                        </Link>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="mt-4 rounded-2xl border border-dashed border-[#e2e8f0] bg-[#f8fafc] p-6 text-center">
                  <p className="text-sm font-bold text-[#0f172a]">No training sessions scheduled for today</p>
                  <p className="mt-1 text-xs text-[#64748b]">Add or schedule an active batch to see today&apos;s classes here.</p>
                  <Link href="/centres/batches" className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-[#e11d48] hover:underline">
                    Create or View Batches <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              )}
            </section>

            <section className="rounded-3xl border border-[#e2e8f0] bg-white p-6">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <CalendarClock className="h-5 w-5 text-[#f43f5e]" />
                  <h2 className="text-base font-extrabold text-[#0f172a]">Upcoming Training Sessions</h2>
                </div>
                <Link href="/centres/batches" className="text-xs font-bold text-[#e11d48] hover:underline">
                  View All
                </Link>
              </div>
              {data.upcomingSessions?.length ? (
                <div className="mt-4 space-y-2.5">
                  {data.upcomingSessions.map((s) => (
                    <div key={`${s.date}-${s.batchId}`} className="flex items-center justify-between gap-3 rounded-2xl border border-[#e2e8f0] p-3.5">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-[#0f172a]">
                          {s.batchName} <span className="text-xs font-medium text-[#64748b]">({s.discipline})</span>
                        </p>
                        <p className="mt-0.5 text-xs text-[#64748b]">
                          {formatShortDate(s.date)} ({s.dayName}) · {s.startTime}–{s.endTime} · {s.instructorName}
                        </p>
                      </div>
                      <div className="shrink-0 text-right">
                        <p className="text-xs font-bold text-[#0f172a]">{Math.max(0, s.capacity - s.held)} seats left</p>
                        <span className="inline-block rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                          {s.status}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="mt-4 rounded-2xl border border-dashed border-[#e2e8f0] bg-[#f8fafc] p-6 text-center">
                  <p className="text-sm font-bold text-[#0f172a]">No upcoming sessions in the next 7 days</p>
                  <p className="mt-1 text-xs text-[#64748b]">Schedule active batches on non-blocked dates to populate upcoming sessions.</p>
                </div>
              )}
            </section>
          </div>

          {/* Enrollment Requests + Batch Occupancy */}
          <div className="grid gap-6 lg:grid-cols-2">
            <section className="rounded-3xl border border-[#e2e8f0] bg-white p-6">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-extrabold text-[#0f172a]">Recent Enrollment Requests</h2>
                <Link href="/centres/students" className="text-xs font-bold text-[#e11d48] hover:underline">
                  View All Students
                </Link>
              </div>
              <p className="mt-0.5 text-[11px] text-[#64748b]">
                Workflow: Member Application → Centre Review → Approval → Member Payment → Active Enrollment
              </p>
              {data.recentEnrollments?.length ? (
                <div className="mt-4 space-y-2.5">
                  {data.recentEnrollments.map((enr) => {
                    const appBadge = humanEnrollmentAppStatus(enr.applicationStatus);
                    const payBadge = humanPaymentStatus(enr.status);
                    return (
                      <div key={enr.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#e2e8f0] p-3.5">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-bold text-[#0f172a]">{enr.studentName}</p>
                          <p className="truncate text-xs text-[#64748b]">
                            {enr.programName} · {enr.batchName} · {formatShortDate(enr.createdAt)}
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${appBadge.cls}`}>{appBadge.label}</span>
                          <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${payBadge.cls}`}>{payBadge.label}</span>
                          <Link href="/centres/students" className="ml-1 text-xs font-bold text-[#e11d48] hover:underline">
                            View
                          </Link>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="mt-4 rounded-2xl border border-dashed border-[#e2e8f0] bg-[#f8fafc] p-6 text-center text-xs text-[#64748b]">
                  No student enrollment applications yet.
                </div>
              )}
            </section>

            <section className="rounded-3xl border border-[#e2e8f0] bg-white p-6">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-extrabold text-[#0f172a]">Batch Occupancy</h2>
                <Link href="/centres/batches" className="text-xs font-bold text-[#e11d48] hover:underline">
                  Manage Batches
                </Link>
              </div>
              {data.batchOccupancy?.length ? (
                <div className="mt-4 space-y-3.5">
                  {data.batchOccupancy.map((b) => (
                    <div key={b.id} className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="truncate font-bold text-[#0f172a]">
                          {b.name} <span className="font-medium text-[#64748b]">({b.discipline})</span>
                        </span>
                        <span className="shrink-0 font-semibold text-[#334155]">
                          {b.held}/{b.capacity} ({b.remaining} left)
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-[#f1f5f9]">
                        <div
                          className="h-full rounded-full bg-[#f43f5e] transition-all duration-500"
                          style={{ width: `${b.occupancyPct}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="mt-4 rounded-2xl border border-dashed border-[#e2e8f0] bg-[#f8fafc] p-6 text-center text-xs text-[#64748b]">
                  No active batches created yet.
                </div>
              )}
            </section>
          </div>

          {/* Attendance Overview + Financial Overview */}
          <div className="grid gap-6 lg:grid-cols-2">
            <section className="rounded-3xl border border-[#e2e8f0] bg-white p-6">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-extrabold text-[#0f172a]">Attendance Overview</h2>
                  <p className="text-xs text-[#64748b]">{data.attendance?.periodLabel || "Last 30 days"}</p>
                </div>
                <Link href="/centres/attendance" className="text-xs font-bold text-[#e11d48] hover:underline">
                  View Attendance
                </Link>
              </div>
              {data.attendance && data.attendance.total > 0 ? (
                <div className="mt-4 space-y-4">
                  <div className="flex items-end justify-between">
                    <p className="text-3xl font-black text-[#0f172a]">{data.attendance.rate}%</p>
                    <p className="text-xs text-[#64748b]">{data.attendance.total} recorded marks</p>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#f1f5f9]">
                    <div
                      className="h-full rounded-full bg-emerald-500 transition-all duration-500"
                      style={{ width: `${data.attendance.rate || 0}%` }}
                    />
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-center text-xs">
                    <div className="rounded-xl bg-emerald-50 p-2.5">
                      <p className="font-black text-emerald-700">{data.attendance.present}</p>
                      <p className="text-[11px] text-emerald-800">Present</p>
                    </div>
                    <div className="rounded-xl bg-amber-50 p-2.5">
                      <p className="font-black text-amber-700">{data.attendance.late}</p>
                      <p className="text-[11px] text-amber-800">Late</p>
                    </div>
                    <div className="rounded-xl bg-red-50 p-2.5">
                      <p className="font-black text-red-700">{data.attendance.absent}</p>
                      <p className="text-[11px] text-red-800">Absent</p>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="mt-4 rounded-2xl border border-dashed border-[#e2e8f0] bg-[#f8fafc] p-6 text-center text-xs text-[#64748b]">
                  No attendance records yet. Mark session attendance to see participation metrics.
                </div>
              )}
            </section>

            <section className="rounded-3xl border border-[#e2e8f0] bg-white p-6">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-extrabold text-[#0f172a]">Financial Overview (Sandbox)</h2>
                  <p className="text-xs text-[#64748b]">Purchase-time commission snapshots · Live bank payouts not enabled</p>
                </div>
                <Link href="/centres/finance" className="text-xs font-bold text-[#e11d48] hover:underline">
                  View Finance
                </Link>
              </div>
              <div className="mt-4 grid grid-cols-2 gap-3 text-xs">
                <div className="rounded-2xl border border-[#e2e8f0] bg-[#f8fafc] p-3.5">
                  <p className="text-[#64748b]">Recorded Gross (All-time)</p>
                  <p className="mt-1 text-lg font-black text-[#0f172a]">{formatPaise(data.finance?.totalGrossMinor || 0)}</p>
                </div>
                <div className="rounded-2xl border border-[#e2e8f0] bg-[#f8fafc] p-3.5">
                  <p className="text-[#64748b]">Platform Commission</p>
                  <p className="mt-1 text-lg font-black text-[#0f172a]">{formatPaise(data.finance?.platformCommissionMinor || 0)}</p>
                </div>
                <div className="rounded-2xl border border-[#fecdd3] bg-[#fff1f2]/70 p-3.5">
                  <p className="text-[#9f1239]">Calculated Centre Share</p>
                  <p className="mt-1 text-lg font-black text-[#be123c]">{formatPaise(data.finance?.centreShareMinor || 0)}</p>
                </div>
                <div className="rounded-2xl border border-[#e2e8f0] bg-[#f8fafc] p-3.5">
                  <p className="text-[#64748b]">Recorded Refunds</p>
                  <p className="mt-1 text-lg font-black text-[#0f172a]">{formatPaise(data.finance?.refundedMinor || 0)}</p>
                </div>
              </div>
            </section>
          </div>

          {/* Recent Activity + Reviews */}
          <div className="grid gap-6 lg:grid-cols-2">
            <section className="rounded-3xl border border-[#e2e8f0] bg-white p-6">
              <div className="flex items-center gap-2">
                <Activity className="h-5 w-5 text-[#f43f5e]" />
                <h2 className="text-base font-extrabold text-[#0f172a]">Recent Academy Activity</h2>
              </div>
              {data.recentActivity?.length ? (
                <ul className="mt-4 space-y-3">
                  {data.recentActivity.map((item) => (
                    <li key={item.id} className="flex items-start justify-between gap-3 border-b border-[#f1f5f9] pb-2.5 last:border-b-0 last:pb-0">
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-[#0f172a]">{item.title}</p>
                        <p className="truncate text-xs text-[#64748b]">{item.detail}</p>
                      </div>
                      <span className="shrink-0 text-[11px] text-[#94a3b8]">{formatShortDate(item.at)}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="mt-4 rounded-2xl border border-dashed border-[#e2e8f0] bg-[#f8fafc] p-6 text-center text-xs text-[#64748b]">
                  No recent academy events recorded yet.
                </div>
              )}
            </section>

            <CentreReviewsBoard
              initialReviews={data.recentReviews || []}
              rating={data.rating}
              reviewCount={data.reviewCount}
            />
          </div>
        </div>
      )}
    </div>
  );
}

function KpiCard({
  href,
  icon,
  label,
  value,
  sub,
}: {
  href: string;
  icon: React.ReactNode;
  label: string;
  value: string;
  sub: string;
}) {
  return (
    <Link
      href={href}
      className="group rounded-2xl border border-[#e2e8f0] bg-white p-5 transition-all duration-150 hover:-translate-y-0.5 hover:border-[#fecdd3] hover:shadow-sm"
    >
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-bold tracking-wide text-[#64748b] uppercase">{label}</p>
        <div className="grid h-9 w-9 place-items-center rounded-xl bg-[#f8fafc] transition group-hover:bg-[#fff1f2]">
          {icon}
        </div>
      </div>
      <p className="mt-2 text-2xl font-black text-[#0f172a]">{value}</p>
      <p className="mt-1 text-xs text-[#64748b]">{sub}</p>
    </Link>
  );
}
