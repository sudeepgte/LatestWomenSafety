import Link from "next/link";
import {
  Calendar,
  Clock,
  Users,
  TrendingUp,
  Star,
  Activity,
  CalendarDays,
} from "lucide-react";
import { formatPaise } from "@/lib/money";
import { formatWhen } from "@/lib/time";
import { requirePageUser } from "@/server/auth/page-guard";
import { doctorPracticeSummary, doctorVerification } from "@/server/services/doctor-service";
import { BookingPill, humanStatus } from "@/components/doctors/ui";
import { VerificationBanner } from "@/components/common/status-badge";
import { CompleteProfileModal } from "@/components/doctors/complete-profile-modal";
import { ApprovalPopup } from "@/components/doctors/approval-popup";
import { prisma } from "@/server/database/prisma";
import { isDoctorProfileComplete, type DoctorProfessionalData } from "@/lib/doctor-profile";

export const dynamic = "force-dynamic";

export default async function DoctorDashboard() {
  const user = await requirePageUser(["DOCTOR"]);
  const [summary, verification, profile] = await Promise.all([
    doctorPracticeSummary(user.id),
    doctorVerification(user.id),
    prisma.doctorProfile.findUnique({ where: { userId: user.id } }),
  ]);
  const profileComplete = isDoctorProfileComplete(profile);
  const pData = profile?.professionalData as DoctorProfessionalData | null;
  const showApprovalPopup =
    profileComplete && verification?.status === "APPROVED" && pData?.approvalPopupSeen === false;
  const first = user.name.replace(/^Dr\.?\s*/i, "").split(" ")[0];
  const todayLabel = new Intl.DateTimeFormat("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  }).format(new Date());

  const isApproved = verification?.status === "APPROVED";

  return (
    <div className="space-y-8 pb-12">
      {!profileComplete ? <CompleteProfileModal /> : null}
      {showApprovalPopup ? <ApprovalPopup /> : null}
      {/* 1. WELCOME & PRACTICE OVERVIEW BAR */}
      <div className="surface rounded-3xl border border-[var(--rose-border)] bg-gradient-to-r from-white via-white to-[var(--rose-soft)]/60 p-6 md:p-8 shadow-sm">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="text-xs font-bold tracking-[0.16em] text-[var(--primary-button)] uppercase">
                Clinical Workspace
              </span>
              <span className="text-muted">·</span>
              <span className="text-xs font-medium text-[var(--text-gray)]">{todayLabel}</span>
            </div>
            <h1 className="mt-2 text-2xl font-black text-[var(--navy)] sm:text-3xl md:text-4xl">
              Welcome back, Dr. {first}
            </h1>
            <p className="mt-1 text-sm text-[var(--text-gray)]">
              Practice overview, patient consultations, schedule availability, and financial ledger.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Link
              href="/doctors/dashboard/availability"
              className="bg-brand inline-flex items-center gap-2 text-xs font-bold px-4 min-h-[40px] shadow-sm"
            >
              <Clock className="h-4 w-4" />
              <span>Manage Availability</span>
            </Link>
            <Link
              href="/doctors/dashboard/appointments"
              className="btn-secondary inline-flex items-center gap-2 text-xs font-bold px-4 min-h-[40px]"
            >
              <Calendar className="h-4 w-4" />
              <span>All Visits</span>
            </Link>
          </div>
        </div>

        {/* Verification banner if pending or under review */}
        {!isApproved ? (
          <div className="mt-6">
            <VerificationBanner status={verification?.status} note={verification?.reviewNote} />
          </div>
        ) : null}
      </div>

      {/* 2. CLINICAL PRACTICE METRIC CARDS */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {/* Today's appointments */}
        <div className="surface surface-interactive p-5.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[var(--text-gray)] uppercase tracking-wider">Today’s Schedule</span>
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-blue-50 text-blue-600">
              <Activity className="h-4.5 w-4.5" />
            </span>
          </div>
          <p className="mt-3 text-3xl font-black text-[var(--navy)]">{summary.today.length}</p>
          <p className="mt-1 text-xs text-[var(--text-gray)]">Scheduled visits for today</p>
        </div>

        {/* Upcoming Visits */}
        <div className="surface surface-interactive p-5.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[var(--text-gray)] uppercase tracking-wider">Upcoming Visits</span>
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-[var(--rose-soft)] text-[var(--primary-button)]">
              <CalendarDays className="h-4.5 w-4.5" />
            </span>
          </div>
          <p className="mt-3 text-3xl font-black text-[var(--navy)]">{summary.upcoming.length}</p>
          <p className="mt-1 text-xs text-[var(--text-gray)]">Confirmed or awaiting consultation</p>
        </div>

        {/* Patients Managed */}
        <div className="surface surface-interactive p-5.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[var(--text-gray)] uppercase tracking-wider">Patients Treated</span>
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-rose-50 text-[var(--primary-button)]">
              <Users className="h-4.5 w-4.5" />
            </span>
          </div>
          <p className="mt-3 text-3xl font-black text-[var(--navy)]">{summary.patients.length}</p>
          <p className="mt-1 text-xs text-[var(--text-gray)]">{summary.completed.length} Completed consultations</p>
        </div>

        {/* Practice Revenue */}
        <div className="surface surface-interactive p-5.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[var(--text-gray)] uppercase tracking-wider">Net Practice Revenue</span>
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-emerald-50 text-emerald-600">
              <TrendingUp className="h-4.5 w-4.5" />
            </span>
          </div>
          <p className="mt-3 text-2xl font-black text-[var(--navy)]">{formatPaise(summary.netMinor)}</p>
          <p className="mt-1 text-xs text-[var(--text-gray)]">Verified ledger after 10% platform share</p>
        </div>
      </div>

      {/* 3. MAIN DASHBOARD WORKSPACE (Today's Schedule + Practice Panels) */}
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.5fr)_minmax(320px,0.9fr)]">
        {/* Left Column: Today's Clinical Schedule */}
        <article className="surface p-6 shadow-sm">
          <div className="flex items-center justify-between border-b border-line pb-4">
            <div>
              <h2 className="text-lg font-bold text-[var(--navy)]">Today’s Patient Queue</h2>
              <p className="text-xs text-[var(--text-gray)]">Real-time appointments for {todayLabel}</p>
            </div>
            <Link
              href="/doctors/dashboard/calendar"
              className="text-xs font-bold text-[var(--primary-button)] hover:underline"
            >
              Open Full Calendar →
            </Link>
          </div>

          {summary.today.length === 0 ? (
            <div className="py-12 text-center">
              <Calendar className="mx-auto h-10 w-10 text-muted" />
              <h3 className="mt-3 text-base font-bold text-[var(--navy)]">No consultations scheduled for today</h3>
              <p className="mx-auto mt-1 max-w-sm text-xs text-[var(--text-gray)]">
                Keep your weekly schedule active so members can book appointments during your preferred hours.
              </p>
              <Link
                href="/doctors/dashboard/availability"
                className="bg-brand mt-4 inline-flex text-xs font-bold px-4 min-h-[38px]"
              >
                Configure Working Hours
              </Link>
            </div>
          ) : (
            <div className="mt-4 divide-y divide-line/70">
              {summary.today.map((item) => (
                <div key={item.id} className="flex flex-wrap items-center justify-between gap-4 py-4 first:pt-2 last:pb-2">
                  <div className="flex items-center gap-3.5">
                    <span className="grid h-10 w-10 place-items-center rounded-xl bg-[var(--navy)] text-xs font-bold text-white shadow-xs">
                      {item.member.name.slice(0, 2).toUpperCase()}
                    </span>
                    <div>
                      <p className="text-sm font-bold text-[var(--navy)]">{item.member.name}</p>
                      <p className="text-xs text-[var(--text-gray)]">
                        {formatWhen(item.startsAt)} · {item.mode === "ONLINE" ? "Telemedicine Consultation" : "In-Person Clinic Visit"}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <BookingPill status={item.status} />
                    <Link
                      href="/doctors/dashboard/appointments"
                      className="text-xs font-semibold text-[var(--primary-button)] hover:underline"
                    >
                      Details →
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </article>

        {/* Right Column: Practice Health & Quick Controls */}
        <div className="space-y-6">
          {/* Practice Credential Card */}
          <article className="surface p-6 shadow-sm">
            <h2 className="text-base font-bold text-[var(--navy)] border-b border-line pb-3">Clinical Standing</h2>
            <div className="mt-4 space-y-3.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-[var(--text-gray)]">Council Status</span>
                <span className={`font-bold ${isApproved ? "text-[var(--success)]" : "text-[var(--warning)]"}`}>
                  {isApproved ? "Verified & Listed" : humanStatus(verification?.status || "INCOMPLETE")}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[var(--text-gray)]">Patient Feedback</span>
                <div className="flex items-center gap-1 font-bold text-[var(--navy)]">
                  <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                  <span>{summary.reviews.length ? `${summary.averageRating.toFixed(1)} / 5.0` : "No reviews yet"}</span>
                </div>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[var(--text-gray)]">Active Prescriptions</span>
                <span className="font-bold text-[var(--navy)]">{summary.completed.length} Issued</span>
              </div>
            </div>

            <div className="mt-5 pt-4 border-t border-line flex items-center justify-between">
              <Link
                href="/doctors/verification-status"
                className="text-xs font-bold text-[var(--primary-button)] hover:underline"
              >
                Verification Records →
              </Link>
              <Link
                href="/doctors/dashboard/earnings"
                className="text-xs font-bold text-[var(--navy)] hover:underline"
              >
                View Earnings →
              </Link>
            </div>
          </article>

          {/* Upcoming Schedule Snippet */}
          <article className="surface p-6 shadow-sm">
            <div className="flex items-center justify-between border-b border-line pb-3">
              <h2 className="text-base font-bold text-[var(--navy)]">Next Upcoming Visits</h2>
              <span className="text-xs font-semibold text-muted">Next 5</span>
            </div>

            {summary.upcoming.length === 0 ? (
              <p className="mt-4 text-xs text-[var(--text-gray)] text-center py-4">No upcoming visits confirmed yet.</p>
            ) : (
              <div className="mt-3 space-y-2.5">
                {summary.upcoming.slice(0, 5).map((visit) => (
                  <div key={visit.id} className="flex items-center justify-between rounded-xl bg-[#f8fafc] p-2.5 text-xs">
                    <div>
                      <p className="font-bold text-[var(--navy)]">{visit.member.name}</p>
                      <p className="text-[11px] text-muted">{formatWhen(visit.startsAt)}</p>
                    </div>
                    <span className="text-[10px] font-bold text-[var(--primary-button)] uppercase">
                      {visit.mode === "ONLINE" ? "Online" : "Clinic"}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </article>
        </div>
      </div>
    </div>
  );
}
