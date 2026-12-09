import Link from "next/link";
import {
  CalendarDays,
  Clock,
  Sparkles,
  ArrowRight,
  ShieldCheck,
  PhoneCall,
  CheckCircle2,
  AlertCircle,
  Dumbbell,
  Scale,
  Stethoscope,
  Heart,
  ChevronRight,
  ShieldAlert,
  Wallet,
  Activity,
  Ticket,
  Compass,
  MessageSquare,
  HelpCircle,
} from "lucide-react";
import { formatPaise } from "@/lib/money";
import { formatWhen } from "@/lib/time";
import { requirePageUser } from "@/server/auth/page-guard";
import { memberSummary } from "@/server/services/member-service";
import { prisma } from "@/server/database/prisma";
import { DashboardProfilePopup } from "@/components/member/dashboard-profile-popup";
import { MODULES } from "@/config/modules";
import { ExploreServicesLink } from "@/components/navigation/explore-services-link";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const user = await requirePageUser(["MEMBER"]);
  const now = new Date();

  // Multi-entity aggregate queries for authenticated Member
  const [summary, mp, activeFitnessPackage, attendedFitnessCount, unreadMsgs] = await Promise.all([
    memberSummary(user.id),
    prisma.memberProfile.findUnique({ where: { userId: user.id } }),
    prisma.packagePurchase.findFirst({
      where: { memberId: user.id },
      orderBy: { createdAt: "desc" },
      include: {
        package: {
          include: {
            trainer: { include: { user: { select: { name: true } } } },
          },
        },
      },
    }),
    prisma.fitnessAttendanceMark.count({ where: { memberId: user.id } }),
    prisma.message.count({
      where: {
        conversation: { participants: { some: { userId: user.id } } },
        senderId: { not: user.id },
        readAt: null,
      },
    }),
  ]);

  // Profile completion calculation
  const profileChecks = [
    { label: "Full Name", done: Boolean(user.name?.trim()) },
    { label: "Phone Number", done: Boolean(user.phone?.trim()) },
    { label: "City Location", done: Boolean(mp?.city?.trim()) },
    { label: "Gender", done: Boolean(mp?.gender) },
    { label: "Emergency Contact Name", done: Boolean(mp?.emergencyName?.trim()) },
    { label: "Emergency Phone", done: Boolean(mp?.emergencyPhone?.trim()) },
    { label: "Emergency Address", done: Boolean(mp?.emergencyLocation?.trim()) },
    { label: "Emergency Relationship", done: Boolean(mp?.emergencyRelationship) },
  ];
  const completedChecksCount = profileChecks.filter((c) => c.done).length;
  const completionPct = Math.round((completedChecksCount / profileChecks.length) * 100);
  const isProfileComplete = Boolean(mp?.profileCompleted && completionPct === 100);
  const remainingChecks = profileChecks.filter((c) => !c.done);

  // Time-based personalized greeting
  const hour = now.getHours();
  const greeting =
    hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";

  // Aggregated upcoming appointments across all service modules
  const upcomingBookings = summary.upcoming.slice(0, 5);

  return (
    <div className="space-y-8">
      {/* Existing popup reminder if incomplete */}
      <DashboardProfilePopup isComplete={isProfileComplete} />

      {/* 1. WELCOMING HERO BANNER (Personalized & Animated) */}
      <section className="relative overflow-hidden rounded-3xl border border-[#fecdd3] bg-gradient-to-br from-white via-[#fff1f2]/40 to-white p-6 md:p-8 shadow-xs">
        {/* Subtle geometric SVG rings in corner */}
        <div className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full border border-[#f43f5e]/15 animate-pulse" />
        <div className="pointer-events-none absolute -right-8 -top-8 h-48 w-48 rounded-full border border-[#f43f5e]/25" />

        <div className="relative z-10 flex flex-col md:flex-row md:items-center md:justify-between gap-6">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#fecdd3] bg-white px-3 py-1 text-xs font-bold text-[#f43f5e] shadow-2xs">
              <Sparkles className="h-3.5 w-3.5" />
              <span>YOUR WOMEN HEALTHCARE & EMPOWERMENT DASHBOARD</span>
            </div>

            <h1 className="mt-3 text-2xl sm:text-3xl lg:text-4xl font-black tracking-tight text-[#0f172a]">
              {greeting}, {user.name} 👋
            </h1>

            <p className="mt-2 text-sm text-[#475569] leading-relaxed">
              Manage your verified clinical visits, legal consultations, fitness memberships, and
              24/7 safety network from your private, encrypted workspace.
            </p>

            <div className="mt-5 flex flex-wrap items-center gap-3">
              <ExploreServicesLink
                className="inline-flex items-center justify-center rounded-xl bg-[#f43f5e] px-4.5 py-2.5 text-xs font-bold text-white shadow-xs hover:bg-[#e11d48] transition group"
              >
                <span>Explore Services</span>
                <ArrowRight className="ml-1.5 h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
              </ExploreServicesLink>
              <Link
                href="/doctors/myAppointments"
                className="inline-flex items-center justify-center rounded-xl border border-[#e2e8f0] bg-white px-4 py-2.5 text-xs font-bold text-[#0f172a] shadow-2xs hover:bg-[#f8fafc] transition"
              >
                <span>My Appointments ({upcomingBookings.length})</span>
              </Link>
              <Link
                href="/profile#emergency-contact"
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#fecdd3] bg-white px-3.5 py-2.5 text-xs font-bold text-[#f43f5e] shadow-2xs hover:bg-[#fff1f2] transition"
              >
                <ShieldAlert className="h-3.5 w-3.5" />
                <span>Safety Centre</span>
              </Link>
            </div>
          </div>

          {/* Quick Member Trust Status Card */}
          <div className="shrink-0 rounded-2xl border border-[#e2e8f0] bg-white p-4 shadow-2xs md:w-64">
            <div className="flex items-center gap-3">
              <div className="grid h-10 w-10 place-items-center rounded-xl bg-[#fff1f2] text-[#f43f5e]">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <div>
                <p className="text-xs font-bold text-[#0f172a]">Member Account</p>
                <p className="text-[11px] text-emerald-600 font-semibold flex items-center gap-1 mt-0.5">
                  <CheckCircle2 className="h-3 w-3" /> Encrypted & Secure
                </p>
              </div>
            </div>
            <div className="mt-3 border-t border-[#f1f5f9] pt-2 text-[11px] text-[#64748b]">
              <span>City: </span>
              <strong className="text-[#0f172a]">{mp?.city || "Not configured"}</strong>
            </div>
          </div>
        </div>
      </section>

      {/* 2. PROFILE COMPLETION WIDGET */}
      <section className="rounded-2xl border border-[#e2e8f0] bg-white p-5 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex-1 space-y-2">
            <div className="flex items-center justify-between text-xs font-bold">
              <div className="flex items-center gap-2">
                <span className="text-[#0f172a]">Profile & Emergency Readiness</span>
                <span className="text-[11px] text-[#64748b]">
                  ({completedChecksCount} of {profileChecks.length} completed)
                </span>
              </div>
              <span
                className={`text-xs font-black ${
                  isProfileComplete ? "text-emerald-600" : "text-[#f43f5e]"
                }`}
              >
                {completionPct}% {isProfileComplete ? "Complete" : "In Progress"}
              </span>
            </div>

            {/* Visual Progress Bar */}
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className={`h-full rounded-full transition-all duration-500 ${
                  isProfileComplete ? "bg-emerald-500" : "bg-[#f43f5e]"
                }`}
                style={{ width: `${completionPct}%` }}
              />
            </div>

            {/* Remaining items pill display if incomplete */}
            {!isProfileComplete && remainingChecks.length > 0 && (
              <p className="text-[11px] text-[#64748b] pt-0.5">
                Missing:{" "}
                <span className="text-[#0f172a] font-medium">
                  {remainingChecks.map((r) => r.label).join(", ")}
                </span>
              </p>
            )}
          </div>

          <Link
            href="/profile"
            className={`shrink-0 rounded-xl px-4 py-2 text-xs font-bold transition ${
              isProfileComplete
                ? "border border-[#e2e8f0] bg-white text-[#0f172a] hover:bg-[#f8fafc]"
                : "bg-[#f43f5e] text-white hover:bg-[#e11d48] shadow-xs"
            }`}
          >
            {isProfileComplete ? "Edit Profile" : "Complete Profile →"}
          </Link>
        </div>
      </section>

      {/* 3. PERSONALIZED DASHBOARD STATISTICS KPI GRID */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {/* KPI 1: Upcoming Appointments */}
        <Link
          href="/doctors/myAppointments"
          className="group rounded-2xl border border-[#e2e8f0] bg-white p-4.5 shadow-2xs transition hover:border-[#fecdd3] hover:shadow-xs"
        >
          <div className="flex items-center justify-between">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-[#fff1f2] text-[#f43f5e] group-hover:scale-105 transition-transform">
              <CalendarDays className="h-5 w-5" />
            </span>
            <span className="text-2xl font-black text-[#0f172a] tracking-tight">
              {summary.upcoming.length}
            </span>
          </div>
          <h2 className="mt-3 text-xs font-bold text-[#0f172a]">Upcoming Bookings</h2>
          <p className="text-[11px] text-[#64748b] mt-0.5">Doctors & Consultations</p>
        </Link>

        {/* KPI 2: Fitness Memberships */}
        <Link
          href="/fitness/my-bookings"
          className="group rounded-2xl border border-[#e2e8f0] bg-white p-4.5 shadow-2xs transition hover:border-[#fecdd3] hover:shadow-xs"
        >
          <div className="flex items-center justify-between">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-[#fff1f2] text-[#f43f5e] group-hover:scale-105 transition-transform">
              <Dumbbell className="h-5 w-5" />
            </span>
            <span className="text-2xl font-black text-[#0f172a] tracking-tight">
              {activeFitnessPackage ? "1" : "0"}
            </span>
          </div>
          <h2 className="mt-3 text-xs font-bold text-[#0f172a]">Active Memberships</h2>
          <p className="text-[11px] text-[#64748b] mt-0.5">
            {activeFitnessPackage ? activeFitnessPackage.package.name : "Explore coaches"}
          </p>
        </Link>

        {/* KPI 3: Martial Arts & Events */}
        <Link
          href="/centres/my-enrollments"
          className="group rounded-2xl border border-[#e2e8f0] bg-white p-4.5 shadow-2xs transition hover:border-[#fecdd3] hover:shadow-xs"
        >
          <div className="flex items-center justify-between">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-[#fff1f2] text-[#f43f5e] group-hover:scale-105 transition-transform">
              <ShieldCheck className="h-5 w-5" />
            </span>
            <span className="text-2xl font-black text-[#0f172a] tracking-tight">
              {summary.enrollments.length + summary.registrations.length}
            </span>
          </div>
          <h2 className="mt-3 text-xs font-bold text-[#0f172a]">Programs & Events</h2>
          <p className="text-[11px] text-[#64748b] mt-0.5">Self-Defense & Summits</p>
        </Link>

        {/* KPI 4: Unread Messages & Notifications */}
        <Link
          href="/notifications"
          className="group rounded-2xl border border-[#e2e8f0] bg-white p-4.5 shadow-2xs transition hover:border-[#fecdd3] hover:shadow-xs"
        >
          <div className="flex items-center justify-between">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-[#fff1f2] text-[#f43f5e] group-hover:scale-105 transition-transform">
              <MessageSquare className="h-5 w-5" />
            </span>
            <span className="text-2xl font-black text-[#0f172a] tracking-tight">
              {summary.notifications + unreadMsgs}
            </span>
          </div>
          <h2 className="mt-3 text-xs font-bold text-[#0f172a]">Alerts & Messages</h2>
          <p className="text-[11px] text-[#64748b] mt-0.5">
            {summary.notifications} notifications · {unreadMsgs} messages
          </p>
        </Link>
      </section>

      {/* 4. MAIN WORKSPACE GRID: UPCOMING BOOKINGS + FITNESS JOURNEY */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left Column: Upcoming Bookings & Activities (7 cols) */}
        <div className="lg:col-span-7 space-y-6">
          <div className="rounded-2xl border border-[#e2e8f0] bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between border-b border-[#f1f5f9] pb-4 mb-4">
              <div>
                <h2 className="text-sm font-extrabold text-[#0f172a]">Upcoming Activities</h2>
                <p className="text-[11px] text-[#64748b]">
                  Aggregated appointments, consultations, and registered sessions
                </p>
              </div>
              <Link
                href="/doctors/myAppointments"
                className="text-xs font-bold text-[#f43f5e] hover:underline"
              >
                View All →
              </Link>
            </div>

            {upcomingBookings.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#cbd5e1] p-8 text-center bg-[#f8fafc]/50">
                <CalendarDays className="mx-auto h-8 w-8 text-[#94a3b8]" />
                <p className="mt-2 text-xs font-bold text-[#0f172a]">No upcoming appointments</p>
                <p className="mt-1 text-[11px] text-[#64748b]">
                  Discover verified women practitioners and schedule your next visit.
                </p>
                <Link
                  href="/doctors"
                  className="mt-3 inline-flex items-center gap-1 rounded-lg bg-[#f43f5e] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#e11d48] transition"
                >
                  <span>Find a Doctor</span>
                  <ChevronRight className="h-3 w-3" />
                </Link>
              </div>
            ) : (
              <div className="space-y-3">
                {upcomingBookings.map((booking) => {
                  const isDoctor = booking.module === "DOCTORS";
                  const isLawyer = booking.module === "LAWYERS";
                  const detailHref = isDoctor
                    ? "/doctors/myAppointments"
                    : isLawyer
                    ? "/lawyers/consultations"
                    : "/fitness/my-bookings";

                  return (
                    <div
                      key={booking.id}
                      className="flex items-center justify-between gap-3 rounded-xl border border-[#e2e8f0] p-3.5 hover:border-[#fecdd3] hover:shadow-2xs transition bg-white"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#fff1f2] text-[#f43f5e]">
                          {isDoctor ? (
                            <Stethoscope className="h-5 w-5" />
                          ) : isLawyer ? (
                            <Scale className="h-5 w-5" />
                          ) : (
                            <Dumbbell className="h-5 w-5" />
                          )}
                        </span>
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-[#0f172a] truncate">
                            {booking.provider?.name || "Verified Practitioner"}
                          </p>
                          <p className="text-[11px] text-[#64748b]">
                            {booking.module} · {formatWhen(booking.startsAt)}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2.5 shrink-0">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            booking.status === "CONFIRMED"
                              ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                              : "bg-amber-50 text-amber-700 border border-amber-200"
                          }`}
                        >
                          {booking.status}
                        </span>
                        {isLawyer && booking.status === "CONFIRMED" ? (
                          <Link
                            href={`/messages?with=${booking.providerId}`}
                            className="rounded-lg bg-[#fff1f2] border border-[#fecdd3] px-2.5 py-1 text-[11px] font-bold text-[#e11d48] hover:bg-[#ffe4e6] transition"
                          >
                            Chat With Lawyer
                          </Link>
                        ) : null}
                        <Link
                          href={detailHref}
                          className="rounded-lg border border-[#e2e8f0] px-2.5 py-1 text-[11px] font-bold text-[#0f172a] hover:bg-[#f8fafc] transition"
                        >
                          Details
                        </Link>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Recent Payments Quick Overview */}
          <div className="rounded-2xl border border-[#e2e8f0] bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between border-b border-[#f1f5f9] pb-3 mb-3">
              <div>
                <h2 className="text-sm font-extrabold text-[#0f172a]">Payment History</h2>
                <p className="text-[11px] text-[#64748b]">Recent transactions and receipts</p>
              </div>
              <Link href="/payments" className="text-xs font-bold text-[#f43f5e] hover:underline">
                All Transactions →
              </Link>
            </div>

            {summary.payments.length === 0 ? (
              <p className="py-4 text-center text-xs text-[#64748b]">No payments recorded yet.</p>
            ) : (
              <div className="divide-y divide-[#f1f5f9]">
                {summary.payments.slice(0, 3).map((pmt) => (
                  <div key={pmt.id} className="flex items-center justify-between py-2.5 text-xs">
                    <div>
                      <p className="font-bold text-[#0f172a]">{pmt.module} Service</p>
                      <p className="text-[11px] text-[#64748b]">{formatWhen(pmt.createdAt)}</p>
                    </div>
                    <div className="text-right">
                      <p className="font-bold text-[#0f172a]">{formatPaise(pmt.amountMinor)}</p>
                      <span
                        className={`text-[10px] font-bold ${
                          pmt.status === "PAID"
                            ? "text-emerald-600"
                            : pmt.status === "PENDING"
                            ? "text-amber-600"
                            : "text-slate-500"
                        }`}
                      >
                        {pmt.status}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Fitness Journey Widget & Member Safety (5 cols) */}
        <div className="lg:col-span-5 space-y-6">
          {/* Fitness Membership Journey Widget */}
          <div className="rounded-2xl border border-[#e2e8f0] bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between border-b border-[#f1f5f9] pb-3 mb-4">
              <div className="flex items-center gap-2">
                <span className="grid h-7 w-7 place-items-center rounded-lg bg-[#fff1f2] text-[#f43f5e]">
                  <Dumbbell className="h-4 w-4" />
                </span>
                <h2 className="text-sm font-extrabold text-[#0f172a]">Fitness Membership</h2>
              </div>
              <Link
                href="/fitness/my-bookings"
                className="text-xs font-bold text-[#f43f5e] hover:underline"
              >
                Open Studio →
              </Link>
            </div>

            {activeFitnessPackage ? (
              <div className="space-y-4">
                <div>
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold text-[#0f172a]">
                      {activeFitnessPackage.package.name}
                    </h3>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        activeFitnessPackage.status === "ACTIVE"
                          ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                          : "bg-amber-50 text-amber-700 border border-amber-200"
                      }`}
                    >
                      {activeFitnessPackage.status === "PENDING_PAYMENT"
                        ? "Awaiting Payment / Acceptance"
                        : activeFitnessPackage.status}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#64748b] mt-0.5">
                    Coach: {activeFitnessPackage.package.trainer.user.name} ·{" "}
                    {activeFitnessPackage.package.category}
                  </p>
                </div>

                {/* Sessions Progress Bar */}
                <div className="space-y-1.5 rounded-xl bg-[#f8fafc] p-3 border border-[#f1f5f9]">
                  <div className="flex items-center justify-between text-xs font-bold text-[#0f172a]">
                    <span>Attendance Progress</span>
                    <span>
                      {attendedFitnessCount} / {activeFitnessPackage.sessionsTotal} Sessions
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
                    <div
                      className="h-full rounded-full bg-[#f43f5e] transition-all"
                      style={{
                        width: `${Math.min(
                          100,
                          Math.round(
                            (attendedFitnessCount / activeFitnessPackage.sessionsTotal) * 100
                          )
                        )}%`,
                      }}
                    />
                  </div>
                  <p className="text-[10px] text-[#64748b] text-right">
                    Remaining:{" "}
                    {Math.max(0, activeFitnessPackage.sessionsTotal - attendedFitnessCount)} credits
                  </p>
                </div>

                <div className="flex items-center justify-between pt-1">
                  <Link
                    href="/fitness/my-bookings"
                    className="inline-flex items-center gap-1 text-xs font-bold text-[#f43f5e] hover:underline"
                  >
                    <span>Check-in & QR Code</span>
                    <ChevronRight className="h-3 w-3" />
                  </Link>
                  <span className="text-[11px] text-[#64748b]">
                    Ref: {activeFitnessPackage.package.reference}
                  </span>
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-[#cbd5e1] p-6 text-center bg-[#f8fafc]/50">
                <Dumbbell className="mx-auto h-7 w-7 text-[#94a3b8]" />
                <p className="mt-2 text-xs font-bold text-[#0f172a]">No active fitness package</p>
                <p className="mt-1 text-[11px] text-[#64748b]">
                  Book personal training sessions and fitness packages with certified coaches.
                </p>
                <Link
                  href="/fitness"
                  className="mt-3 inline-flex items-center gap-1 rounded-lg bg-[#f43f5e] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#e11d48] transition"
                >
                  <span>Explore Fitness Coaches</span>
                  <ChevronRight className="h-3 w-3" />
                </Link>
              </div>
            )}
          </div>

          {/* Dedicated Member Safety Section */}
          <div className="rounded-2xl border border-[#fecdd3] bg-gradient-to-br from-[#fff1f2] via-white to-white p-5 shadow-xs">
            <div className="flex items-center gap-2.5 text-[#f43f5e] mb-3">
              <span className="grid h-8 w-8 place-items-center rounded-xl bg-[#f43f5e] text-white shadow-2xs">
                <ShieldAlert className="h-4 w-4" />
              </span>
              <div>
                <h2 className="text-sm font-extrabold text-[#0f172a]">Safety & Emergency Centre</h2>
                <p className="text-[10px] text-[#64748b]">Immediate dispatch & verified contacts</p>
              </div>
            </div>

            <div className="space-y-2.5">
              <div className="flex items-center justify-between rounded-xl bg-white p-3 border border-[#fecdd3]/60 shadow-2xs">
                <div>
                  <p className="text-xs font-bold text-[#0f172a]">National Emergency Police</p>
                  <p className="text-[11px] text-[#64748b]">Direct 24/7 Police Dispatch</p>
                </div>
                <a
                  href="tel:112"
                  className="rounded-lg bg-[#f43f5e] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#e11d48] transition"
                >
                  Dial 112
                </a>
              </div>

              <div className="flex items-center justify-between rounded-xl bg-white p-3 border border-[#fecdd3]/60 shadow-2xs">
                <div>
                  <p className="text-xs font-bold text-[#0f172a]">Women Helpline</p>
                  <p className="text-[11px] text-[#64748b]">National Women Safety Cell</p>
                </div>
                <a
                  href="tel:1091"
                  className="rounded-lg border border-[#fecdd3] bg-white px-3 py-1.5 text-xs font-bold text-[#f43f5e] hover:bg-[#fff1f2] transition"
                >
                  Dial 1091
                </a>
              </div>
            </div>

            <div className="mt-4 border-t border-[#fecdd3]/60 pt-3 flex items-center justify-between text-xs">
              <span className="text-[11px] text-[#64748b]">
                Emergency Contact:{" "}
                <strong className="text-[#0f172a]">
                  {mp?.emergencyName || "Not configured"}
                </strong>
              </span>
              <Link
                href="/profile#emergency-contact"
                className="font-bold text-[#f43f5e] hover:underline"
              >
                Manage SOS Contacts →
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* 5. EXPLORE ALL EIGHT SERVICES BENTO DISCOVERY */}
      <section
        id="explore-services"
        className="scroll-mt-20 rounded-3xl border border-[#e2e8f0] bg-white p-6 shadow-xs"
      >
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-[#f1f5f9] pb-4 mb-6">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#f43f5e] uppercase tracking-wider">
              <Compass className="h-3.5 w-3.5" />
              <span>Explore Fight D Fear Services</span>
            </div>
            <h2 className="text-xl font-black text-[#0f172a] mt-0.5">
              Empowerment &amp; Care Verticals
            </h2>
          </div>
          <p className="text-xs text-[#64748b]">All connected under your unified member credentials</p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {MODULES.filter((m) => m.key !== "INVESTORS").map((module) => (
            <Link
              key={module.key}
              href={module.href}
              className="group flex flex-col justify-between rounded-2xl border border-[#e2e8f0] bg-[#f8fafc]/50 p-4.5 hover:bg-white hover:border-[#fecdd3] hover:shadow-xs transition"
            >
              <div>
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-[#fff1f2] text-[#f43f5e] group-hover:scale-105 transition-transform shadow-2xs">
                  {module.key === "DOCTORS" ? (
                    <Stethoscope className="h-5 w-5" />
                  ) : module.key === "LAWYERS" ? (
                    <Scale className="h-5 w-5" />
                  ) : module.key === "FITNESS" ? (
                    <Dumbbell className="h-5 w-5" />
                  ) : module.key === "GLOW_SPACE" ? (
                    <Sparkles className="h-5 w-5" />
                  ) : module.key === "MARTIAL_ARTS" ? (
                    <ShieldCheck className="h-5 w-5" />
                  ) : module.key === "EVENTS" ? (
                    <CalendarDays className="h-5 w-5" />
                  ) : module.key === "ENTREPRENEURS" ? (
                    <Activity className="h-5 w-5" />
                  ) : (
                    <Wallet className="h-5 w-5" />
                  )}
                </span>
                <h3 className="mt-3.5 text-sm font-bold text-[#0f172a] group-hover:text-[#f43f5e] transition-colors">
                  {module.title}
                </h3>
                <p className="mt-1 text-xs text-[#64748b] line-clamp-2 leading-relaxed">
                  {module.description}
                </p>
              </div>

              <div className="mt-4 pt-3 border-t border-[#f1f5f9] flex items-center justify-between text-xs font-bold text-[#f43f5e]">
                <span>Explore Service</span>
                <ChevronRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
              </div>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
