import Link from "next/link";
import {
  Calendar,
  CalendarCheck2,
  CheckCircle2,
  Clock,
  CreditCard,
  Hourglass,
  Star,
  TrendingUp,
} from "lucide-react";
import { formatPaise } from "@/lib/money";
import { formatWhen } from "@/lib/time";
import { requirePageUser } from "@/server/auth/page-guard";
import { doctorPracticeSummary, doctorVerification } from "@/server/services/doctor-service";
import { BookingPill, humanStatus, modeLabel } from "@/components/doctors/ui";
import { VerificationBanner } from "@/components/common/status-badge";
import { CompleteProfileModal } from "@/components/doctors/complete-profile-modal";
import { ApprovalPopup } from "@/components/doctors/approval-popup";
import { UpcomingVisitDetailsButton } from "@/components/doctors/upcoming-visit-details";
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
  const avatarUrl = pData?.personal?.avatarFileId ? `/api/files/${pData.personal.avatarFileId}` : null;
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

  const cards = [
    {
      label: "Total Appointments",
      value: summary.appointments.length,
      hint: "All recorded consultations",
      href: "/doctors/dashboard/appointments?status=ALL",
      icon: Calendar,
      iconBg: "bg-slate-100 text-[var(--navy)]",
    },
    {
      label: "Pending Appointments",
      value: summary.pending.length,
      hint: "Awaiting confirmation or payment",
      href: "/doctors/dashboard/appointments?status=PENDING",
      icon: Hourglass,
      iconBg: "bg-amber-50 text-amber-600",
    },
    {
      label: "Confirmed Appointments",
      value: summary.confirmed.length,
      hint: "Scheduled and ready",
      href: "/doctors/dashboard/appointments?status=CONFIRMED",
      icon: CalendarCheck2,
      iconBg: "bg-blue-50 text-blue-600",
    },
    {
      label: "Completed Appointments",
      value: summary.completed.length,
      hint: "Finished consultations",
      href: "/doctors/dashboard/appointments?status=COMPLETED",
      icon: CheckCircle2,
      iconBg: "bg-emerald-50 text-emerald-600",
    },
    {
      label: "Total Earnings",
      value: formatPaise(summary.netMinor),
      hint: "Net after platform share",
      href: "/doctors/dashboard/earnings",
      icon: TrendingUp,
      iconBg: "bg-[var(--rose-soft)] text-[var(--primary-button)]",
    },
    {
      label: "Paid Bookings",
      value: summary.paidBookingsCount,
      hint: "Successfully paid visits",
      href: "/doctors/dashboard/earnings",
      icon: CreditCard,
      iconBg: "bg-emerald-50 text-emerald-700",
    },
  ];

  return (
    <div className="space-y-6">
      {!profileComplete ? <CompleteProfileModal /> : null}
      {showApprovalPopup ? <ApprovalPopup /> : null}

      {/* 1. WELCOME & PRACTICE OVERVIEW BAR */}
      <div className="surface rounded-3xl border border-[var(--rose-border)] bg-gradient-to-r from-white via-white to-[var(--rose-soft)]/60 p-6 shadow-sm">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-4">
            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt={user.name}
                className="h-16 w-16 shrink-0 rounded-2xl border border-line object-cover shadow-xs"
              />
            ) : (
              <span className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl bg-[var(--navy)] text-lg font-bold text-white shadow-xs">
                {first.slice(0, 2).toUpperCase()}
              </span>
            )}
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-bold tracking-[0.16em] text-[var(--primary-button)] uppercase">
                  Doctor Portal
                </span>
                <span className="text-muted">·</span>
                <span className="text-xs font-medium text-[var(--text-gray)]">{todayLabel}</span>
              </div>
              <h1 className="mt-1 text-2xl font-black text-[var(--navy)] sm:text-3xl">
                Welcome back, Dr. {first}
              </h1>
              <p className="mt-1 text-sm text-[var(--text-gray)]">
                Practice overview, patient consultations, schedule availability, and financial ledger.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Link
              href="/doctors/dashboard/availability"
              className="bg-brand inline-flex min-h-[40px] items-center gap-2 px-4 text-xs font-bold shadow-sm"
            >
              <Clock className="h-4 w-4" />
              <span>Manage Availability</span>
            </Link>
            <Link
              href="/doctors/dashboard/appointments"
              className="btn-secondary inline-flex min-h-[40px] items-center gap-2 px-4 text-xs font-bold"
            >
              <Calendar className="h-4 w-4" />
              <span>All Visits</span>
            </Link>
          </div>
        </div>

        {!isApproved ? (
          <div className="mt-5">
            <VerificationBanner status={verification?.status} note={verification?.reviewNote} />
          </div>
        ) : null}
      </div>

      {/* 2. CLICKABLE SUMMARY METRIC CARDS */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <Link
              key={card.label}
              href={card.href}
              className="surface surface-interactive block p-5 transition hover:border-[var(--rose-border)]"
            >
              <div className="flex items-center justify-between gap-3">
                <span className="text-xs font-bold tracking-wider text-[var(--text-gray)] uppercase">
                  {card.label}
                </span>
                <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl ${card.iconBg}`}>
                  <Icon className="h-4.5 w-4.5" aria-hidden="true" />
                </span>
              </div>
              <p className="mt-3 text-2xl font-black text-[var(--navy)] sm:text-3xl">{card.value}</p>
              <p className="mt-1 text-xs text-[var(--text-gray)]">{card.hint}</p>
            </Link>
          );
        })}
      </div>

      {/* 3. MAIN DASHBOARD WORKSPACE */}
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(320px,1fr)]">
        {/* Left Column: Today's Clinical Schedule */}
        <article className="surface p-6 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-4">
            <div>
              <h2 className="text-lg font-bold text-[var(--navy)]">Today’s Patient Queue</h2>
              <p className="text-xs text-[var(--text-gray)]">Real-time appointments for {todayLabel}</p>
            </div>
            <Link
              href="/doctors/dashboard/calendar"
              className="text-xs font-bold text-[var(--primary-button)] hover:underline"
            >
              Open Schedule →
            </Link>
          </div>

          {summary.today.length === 0 ? (
            <div className="py-10 text-center">
              <Calendar className="mx-auto h-10 w-10 text-muted" />
              <h3 className="mt-3 text-base font-bold text-[var(--navy)]">No consultations scheduled for today</h3>
              <p className="mx-auto mt-1 max-w-sm text-xs text-[var(--text-gray)]">
                Keep your weekly schedule active so members can book appointments during your preferred hours.
              </p>
              <Link
                href="/doctors/dashboard/availability"
                className="bg-brand mt-4 inline-flex min-h-[38px] px-4 text-xs font-bold"
              >
                Configure Working Hours
              </Link>
            </div>
          ) : (
            <div className="mt-4 divide-y divide-line/70">
              {summary.today.map((item) => (
                <div key={item.id} className="flex flex-wrap items-center justify-between gap-4 py-3.5 first:pt-2 last:pb-2">
                  <div className="flex items-center gap-3.5">
                    <span className="grid h-10 w-10 place-items-center rounded-xl bg-[var(--navy)] text-xs font-bold text-white shadow-xs">
                      {item.member.name.slice(0, 2).toUpperCase()}
                    </span>
                    <div>
                      <p className="text-sm font-bold text-[var(--navy)]">{item.member.name}</p>
                      <p className="text-xs text-[var(--text-gray)]">
                        {formatWhen(item.startsAt)} · {modeLabel(item.mode)}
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

        {/* Right Column: Clinical Standing + Upcoming Visits */}
        <div className="space-y-6">
          <article className="surface p-5 shadow-sm">
            <h2 className="border-b border-line pb-3 text-base font-bold text-[var(--navy)]">Clinical Standing</h2>
            <div className="mt-4 space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-[var(--text-gray)]">Verification Status</span>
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
                <span className="text-[var(--text-gray)]">Patients Treated</span>
                <span className="font-bold text-[var(--navy)]">{summary.patients.length}</span>
              </div>
            </div>

            <div className="mt-4 flex items-center justify-between border-t border-line pt-3.5">
              <Link
                href="/doctors/profile-completion"
                className="text-xs font-bold text-[var(--primary-button)] hover:underline"
              >
                My Profile →
              </Link>
              <Link
                href="/doctors/dashboard/earnings"
                className="text-xs font-bold text-[var(--navy)] hover:underline"
              >
                View Earnings →
              </Link>
            </div>
          </article>

          <article className="surface p-5 shadow-sm">
            <div className="flex items-center justify-between border-b border-line pb-3">
              <h2 className="text-base font-bold text-[var(--navy)]">Upcoming Visits</h2>
              <Link href="/doctors/dashboard/appointments" className="text-xs font-semibold text-[var(--primary-button)] hover:underline">
                View All →
              </Link>
            </div>

            {summary.upcoming.length === 0 ? (
              <p className="py-6 text-center text-xs text-[var(--text-gray)]">No upcoming visits scheduled yet.</p>
            ) : (
              <div className="mt-3 space-y-3">
                {summary.upcoming.slice(0, 5).map((visit) => {
                  const canSeeContact = ["CONFIRMED", "IN_PROGRESS", "COMPLETED"].includes(visit.status);
                  const dateLabel = new Intl.DateTimeFormat("en-IN", {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                    timeZone: "Asia/Kolkata",
                  }).format(visit.startsAt);
                  const timeLabel = new Intl.DateTimeFormat("en-IN", {
                    hour: "numeric",
                    minute: "2-digit",
                    hour12: true,
                    timeZone: "Asia/Kolkata",
                  }).format(visit.startsAt);
                  const feeLabel = visit.amountMinor === 0 ? "Free" : formatPaise(visit.amountMinor);
                  const paymentStatus = visit.amountMinor === 0 ? "Free" : visit.paymentOrder?.status || "PENDING";

                  return (
                    <div
                      key={visit.id}
                      className="rounded-xl border border-line bg-[#f8fafc] p-3 text-xs space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[var(--navy)] text-[11px] font-bold text-white">
                            {visit.member.name.slice(0, 2).toUpperCase()}
                          </span>
                          <div className="min-w-0">
                            <p className="truncate font-bold text-[var(--navy)]">{visit.member.name}</p>
                            <p className="font-mono text-[10px] text-muted">ID: {visit.id.slice(0, 10)}</p>
                          </div>
                        </div>
                        <BookingPill status={visit.status} />
                      </div>

                      <div className="grid grid-cols-2 gap-1.5 text-[11px] text-[var(--text-gray)]">
                        <span>{dateLabel} · {timeLabel}</span>
                        <span className="text-right font-semibold text-[var(--navy)]">
                          {modeLabel(visit.mode)} · {feeLabel}
                        </span>
                        <span>Payment: {paymentStatus}</span>
                        <span className="text-right truncate">
                          {canSeeContact ? visit.member.phone || visit.member.email : "Contact on confirm"}
                        </span>
                      </div>

                      <div className="flex justify-end pt-1">
                        <UpcomingVisitDetailsButton
                          visit={{
                            id: visit.id,
                            patientName: visit.member.name,
                            patientPhone: visit.member.phone,
                            patientEmail: visit.member.email,
                            canSeeContact,
                            mode: visit.mode,
                            dateLabel,
                            timeLabel,
                            feeLabel,
                            paymentStatus,
                            status: visit.status,
                            bookedOnLabel: visit.createdAt.toLocaleDateString("en-IN"),
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </article>
        </div>
      </div>
    </div>
  );
}
