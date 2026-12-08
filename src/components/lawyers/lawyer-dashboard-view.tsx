"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  Activity,
  ArrowRight,
  Award,
  Briefcase,
  Calendar,
  CalendarCheck2,
  CalendarClock,
  CheckCircle2,
  Clock,
  Clock3,
  FileText,
  Hourglass,
  Lock,
  MessageSquare,
  Scale,
  ShieldCheck,
  Star,
  TrendingUp,
  Users,
  Video,
  Wallet,
} from "lucide-react";
import { formatPaise } from "@/lib/money";

export type LawyerDashConsultation = {
  id: string;
  startsAt: string;
  endsAt: string;
  status: string;
  mode: string | null;
  amountMinor: number;
  paymentStatus: string | null;
  memberName: string;
  memberAvatarKey: string | null;
};

export type LawyerDashMatter = {
  id: string;
  matterNumber: string;
  title: string;
  category: string;
  status: string;
  clientName: string;
  updatedAt: string;
};

export type LawyerDashReview = {
  id: string;
  rating: number;
  comment: string;
  authorName: string;
  createdAt: string;
};

export type LawyerDashNotification = {
  id: string;
  title: string;
  body: string;
  createdAt: string;
  readAt: string | null;
};

export type LawyerDashboardProps = {
  lawyer: {
    name: string;
    specialization: string;
    avatarUrl: string | null;
    verificationStatus: string;
    isApproved: boolean;
    profileComplete: boolean;
    completionPct: number;
    online: boolean;
  };
  todayLabel: string;
  metrics: {
    todayCount: number;
    upcomingCount: number;
    pendingCount: number;
    completedCount: number;
    activeMattersCount: number;
    totalClientsCount: number;
    grossPaidMinor: number;
    commissionMinor: number;
    netMinor: number;
    pendingPayoutMinor: number;
    creditedPayoutMinor: number;
    averageRating: number;
    reviewCount: number;
  };
  consultations: LawyerDashConsultation[];
  matters: LawyerDashMatter[];
  reviews: LawyerDashReview[];
  notifications: LawyerDashNotification[];
};

function istDateKey(d: Date) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(d);
}

function formatTime(iso: string) {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(new Date(iso));
}

function formatDate(iso: string) {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(iso));
}

function getGreeting() {
  const hour = Number(
    new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kolkata", hour: "2-digit", hour12: false }).format(new Date()),
  );
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

function statusPill(status: string) {
  if (status === "CONFIRMED" || status === "COMPLETED" || status === "CLOSED") {
    return "border-emerald-200 bg-emerald-50 text-emerald-700";
  }
  if (status === "IN_PROGRESS" || status === "ACTIVE") {
    return "border-sky-200 bg-sky-50 text-sky-700";
  }
  if (status === "PENDING" || status === "PENDING_PAYMENT" || status === "AWAITING_CLIENT") {
    return "border-amber-200 bg-amber-50 text-amber-800";
  }
  return "border-rose-200 bg-[#FFF1F2] text-[#E11D48]";
}

export function LawyerDashboardView({
  lawyer,
  todayLabel,
  metrics,
  consultations,
  matters,
  reviews,
  notifications,
}: LawyerDashboardProps) {
  const [periodDays, setPeriodDays] = useState<7 | 30 | 90>(30);
  const unlocked = lawyer.isApproved && lawyer.profileComplete;

  const todayKey = istDateKey(new Date());
  const nowMs = Date.now();

  const todaysConsultations = useMemo(
    () =>
      consultations
        .filter((c) => istDateKey(new Date(c.startsAt)) === todayKey && c.status !== "CANCELLED")
        .sort((a, b) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime()),
    [consultations, todayKey],
  );

  const upcomingConsultations = useMemo(
    () =>
      consultations
        .filter((c) => c.status === "CONFIRMED" && new Date(c.endsAt).getTime() > nowMs)
        .sort((a, b) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime())
        .slice(0, 6),
    [consultations, nowMs],
  );

  const matterStats = useMemo(() => {
    const active = matters.filter((m) => m.status === "ACTIVE").length;
    const pending = matters.filter((m) => m.status === "PENDING" || m.status === "AWAITING_CLIENT").length;
    const attention = matters.filter((m) => m.status === "ACTION_REQUIRED" || m.status === "ON_HOLD").length;
    const closed = matters.filter((m) => m.status === "CLOSED" || m.status === "COMPLETED").length;
    return { active, pending, attention, closed };
  }, [matters]);

  const periodStats = useMemo(() => {
    const cutoff = nowMs - periodDays * 86_400_000;
    const inPeriod = consultations.filter((c) => new Date(c.startsAt).getTime() >= cutoff);
    const completed = inPeriod.filter((c) => c.status === "COMPLETED").length;
    const confirmed = inPeriod.filter((c) => c.status === "CONFIRMED").length;
    const cancelled = inPeriod.filter((c) => c.status === "CANCELLED").length;
    const revenueMinor = inPeriod
      .filter((c) => c.status === "COMPLETED" && c.paymentStatus === "PAID")
      .reduce((sum, c) => sum + c.amountMinor, 0);
    return { total: inPeriod.length, completed, confirmed, cancelled, revenueMinor };
  }, [consultations, periodDays, nowMs]);

  const kpiCards = [
    {
      label: "Today's Consultations",
      value: metrics.todayCount,
      hint: metrics.todayCount > 0 ? "Scheduled for today" : "No sessions scheduled today",
      icon: Calendar,
      tone: "bg-[#FFF1F2] text-[#F43F5E]",
      href: "/lawyer/dashboard/appointments",
    },
    {
      label: "Upcoming Appointments",
      value: metrics.upcomingCount,
      hint: "Confirmed future sessions",
      icon: CalendarClock,
      tone: "bg-sky-50 text-sky-700",
      href: "/lawyer/dashboard/appointments",
    },
    {
      label: "Pending Consultations",
      value: metrics.pendingCount,
      hint: "Awaiting confirmation or payment",
      icon: Hourglass,
      tone: "bg-amber-50 text-amber-700",
      href: "/lawyer/dashboard/appointments",
    },
    {
      label: "Completed Consultations",
      value: metrics.completedCount,
      hint: "Successfully concluded visits",
      icon: CheckCircle2,
      tone: "bg-emerald-50 text-emerald-700",
      href: "/lawyer/dashboard/consultations",
    },
    {
      label: "Active Legal Matters",
      value: metrics.activeMattersCount,
      hint: "Ongoing confidential cases",
      icon: Briefcase,
      tone: "bg-[#FFF1F2] text-[#E11D48]",
      href: "/lawyer/dashboard/legal-matters",
    },
    {
      label: "Total Clients",
      value: metrics.totalClientsCount,
      hint: "Unique clients served",
      icon: Users,
      tone: "bg-slate-100 text-[#0F172A]",
      href: "/lawyer/dashboard/clients",
    },
    {
      label: "Net Earnings",
      value: formatPaise(metrics.netMinor),
      hint: "After platform fee",
      icon: Wallet,
      tone: "bg-emerald-50 text-emerald-700",
      href: "/lawyer/dashboard/earnings",
    },
    {
      label: "Average Client Rating",
      value: metrics.reviewCount > 0 ? `${metrics.averageRating.toFixed(1)} / 5` : "No reviews yet",
      hint: metrics.reviewCount > 0 ? `From ${metrics.reviewCount} verified reviews` : "Opens after completed visits",
      icon: Star,
      tone: "bg-amber-50 text-amber-600",
      href: "/lawyer/dashboard/reviews",
    },
  ];

  const quickActions = [
    { label: "Manage Availability", href: "/lawyer/dashboard/availability", icon: Clock3, locked: !unlocked },
    { label: "View Calendar", href: "/lawyer/dashboard/calendar", icon: CalendarCheck2, locked: !unlocked },
    { label: "View Appointments", href: "/lawyer/dashboard/appointments", icon: FileText, locked: !unlocked },
    { label: "View Legal Matters", href: "/lawyer/dashboard/legal-matters", icon: Scale, locked: !unlocked },
    { label: "My Clients", href: "/lawyer/dashboard/clients", icon: Users, locked: !unlocked },
    { label: "Open Messages", href: "/lawyer/dashboard/messages", icon: MessageSquare, locked: !unlocked },
    { label: "View Earnings", href: "/lawyer/dashboard/earnings", icon: Wallet, locked: !unlocked },
    { label: "Edit Professional Profile", href: "/lawyer/profile-completion", icon: ShieldCheck, locked: false },
  ];

  return (
    <div className="space-y-6 pb-10">
      {/* 1. Welcome Hero Section */}
      <section className="rounded-2xl border border-[#E2E8F0] bg-gradient-to-r from-[#FFF1F2] via-white to-white p-5 shadow-xs sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-4 min-w-0">
            {lawyer.avatarUrl ? (
              <img
                src={lawyer.avatarUrl}
                alt={lawyer.name}
                className="h-14 w-14 shrink-0 rounded-full border-2 border-[#FECDD3] object-cover shadow-xs"
              />
            ) : (
              <span className="grid h-14 w-14 shrink-0 place-items-center rounded-full bg-[#0F172A] text-sm font-bold text-white">
                {lawyer.name.slice(0, 2).toUpperCase()}
              </span>
            )}
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2 text-[11px]">
                <span className="font-bold uppercase tracking-[0.14em] text-[#F43F5E]">
                  Legal Practice Command Centre
                </span>
                <span className="text-[#CBD5E1]">·</span>
                <span className="font-medium text-[#64748B]">{todayLabel}</span>
              </div>
              <h1 className="text-xl font-extrabold tracking-tight text-[#0F172A] sm:text-2xl [overflow-wrap:anywhere]">
                {getGreeting()}, {lawyer.name}
              </h1>
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="font-semibold text-[#334155]">{lawyer.specialization}</span>
                <span
                  className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
                    lawyer.isApproved
                      ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                      : "border-amber-200 bg-amber-50 text-amber-800"
                  }`}
                >
                  <ShieldCheck className="h-3 w-3" />
                  {lawyer.isApproved ? "Verified Advocate" : lawyer.verificationStatus.replaceAll("_", " ")}
                </span>
                <span
                  className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                    lawyer.online && unlocked
                      ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                      : "border-slate-200 bg-slate-100 text-slate-600"
                  }`}
                >
                  <span className={`h-1.5 w-1.5 rounded-full ${lawyer.online && unlocked ? "bg-emerald-500" : "bg-slate-400"}`} />
                  {lawyer.online && unlocked ? "Online" : "Offline"}
                </span>
                <span className="rounded-full border border-[#FECDD3] bg-white px-2.5 py-0.5 text-[11px] font-semibold text-[#E11D48]">
                  Profile {lawyer.completionPct}%
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href={unlocked ? "/lawyer/dashboard/appointments" : "/lawyer/profile-completion"}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#F43F5E] px-3.5 text-xs font-bold text-white shadow-xs transition hover:bg-[#E11D48]"
            >
              <Calendar className="h-3.5 w-3.5" />
              <span>{unlocked ? "View Appointments" : "Complete Profile"}</span>
            </Link>
            <Link
              href={unlocked ? "/lawyer/dashboard/availability" : "/lawyer/verification-status"}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-3.5 text-xs font-bold text-[#0F172A] transition hover:border-[#FECDD3] hover:bg-[#FFF1F2]"
            >
              <Clock className="h-3.5 w-3.5 text-[#F43F5E]" />
              <span>{unlocked ? "Manage Availability" : "Verification Status"}</span>
            </Link>
            <Link
              href="/lawyer/profile-completion"
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#FECDD3] bg-white px-3.5 text-xs font-bold text-[#E11D48] transition hover:bg-[#FFF1F2]"
            >
              <span>My Profile</span>
            </Link>
          </div>
        </div>
      </section>

      {/* 2. 8 KPI Cards */}
      <section className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <Link
              key={card.label}
              href={unlocked || card.href === "/lawyer/profile-completion" ? card.href : "/lawyer/verification-status"}
              className="group rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-xs transition hover:border-[#FECDD3] hover:shadow-sm"
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#64748B]">{card.label}</p>
                <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg ${card.tone}`}>
                  <Icon className="h-4 w-4" />
                </span>
              </div>
              <p className="mt-2.5 text-xl font-extrabold tracking-tight text-[#0F172A] sm:text-2xl">{card.value}</p>
              <p className="mt-1 text-[11px] text-[#64748B]">{card.hint}</p>
            </Link>
          );
        })}
      </section>

      {/* 3. Today's Schedule + Upcoming Consultations */}
      <section className="grid gap-5 lg:grid-cols-2">
        {/* Today's Consultation Schedule */}
        <article className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
            <div>
              <h2 className="text-base font-bold text-[#0F172A]">Today&apos;s Consultation Schedule</h2>
              <p className="text-xs text-[#64748B]">Authorized legal consultations for today</p>
            </div>
            <Link href="/lawyer/dashboard/appointments" className="text-xs font-semibold text-[#F43F5E] hover:underline">
              View All →
            </Link>
          </div>

          {todaysConsultations.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#E2E8F0] bg-[#F8FAFC] p-6 text-center">
              <Calendar className="mx-auto h-7 w-7 text-[#64748B]" />
              <p className="mt-2 text-xs font-semibold text-[#0F172A]">No consultations scheduled today</p>
              <p className="mt-1 text-[11px] text-[#64748B]">Update your working hours to accept client bookings.</p>
              {unlocked ? (
                <Link
                  href="/lawyer/dashboard/availability"
                  className="mt-3 inline-flex rounded-xl bg-[#F43F5E] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[#E11D48]"
                >
                  Manage Availability
                </Link>
              ) : null}
            </div>
          ) : (
            <div className="space-y-2.5">
              {todaysConsultations.map((c) => {
                const dur = Math.max(15, Math.round((new Date(c.endsAt).getTime() - new Date(c.startsAt).getTime()) / 60000));
                return (
                  <div key={c.id} className="flex items-center justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-xs">
                    <div className="min-w-0">
                      <p className="truncate font-bold text-[#0F172A]">{c.memberName}</p>
                      <p className="text-[#64748B]">
                        {formatTime(c.startsAt)} ({dur}m) · {c.mode === "ONLINE" ? "Video" : "In-Person"}
                      </p>
                    </div>
                    <span className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${statusPill(c.status)}`}>
                      {c.status.replaceAll("_", " ")}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </article>

        {/* Upcoming Consultations */}
        <article className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
            <div>
              <h2 className="text-base font-bold text-[#0F172A]">Upcoming Consultations</h2>
              <p className="text-xs text-[#64748B]">Next confirmed sessions on your calendar</p>
            </div>
            <Link href="/lawyer/dashboard/appointments" className="text-xs font-semibold text-[#F43F5E] hover:underline">
              View All →
            </Link>
          </div>

          {upcomingConsultations.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#E2E8F0] bg-[#F8FAFC] p-6 text-center">
              <Video className="mx-auto h-7 w-7 text-[#64748B]" />
              <p className="mt-2 text-xs font-semibold text-[#0F172A]">No upcoming consultations</p>
              <p className="mt-1 text-[11px] text-[#64748B]">Confirmed client bookings will appear here automatically.</p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {upcomingConsultations.map((c) => (
                <div key={c.id} className="flex items-center justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-xs">
                  <div className="min-w-0">
                    <p className="truncate font-bold text-[#0F172A]">{c.memberName}</p>
                    <p className="text-[#64748B]">
                      {formatDate(c.startsAt)} · {formatTime(c.startsAt)} · {c.mode === "ONLINE" ? "Video" : "In-Person"}
                    </p>
                  </div>
                  <Link
                    href="/lawyer/dashboard/appointments"
                    className="shrink-0 rounded-lg border border-[#FECDD3] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#E11D48] hover:bg-[#FFF1F2]"
                  >
                    Manage
                  </Link>
                </div>
              ))}
            </div>
          )}
        </article>
      </section>

      {/* 4. Legal Matters Overview + Practice Performance Analytics */}
      <section className="grid gap-5 lg:grid-cols-12">
        {/* Legal Matters Overview */}
        <article className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs space-y-4 lg:col-span-6">
          <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
            <div>
              <h2 className="text-base font-bold text-[#0F172A]">Legal Matters Overview</h2>
              <p className="text-xs text-[#64748B]">Confidential case pipeline summary</p>
            </div>
            <Link href="/lawyer/dashboard/legal-matters" className="text-xs font-semibold text-[#F43F5E] hover:underline">
              View Matters →
            </Link>
          </div>

          <div className="grid grid-cols-4 gap-2 text-center text-xs">
            <div className="rounded-xl bg-[#F8FAFC] p-2.5">
              <p className="font-bold text-[#0F172A] text-base">{matterStats.active}</p>
              <p className="text-[11px] text-[#64748B]">Active</p>
            </div>
            <div className="rounded-xl bg-[#F8FAFC] p-2.5">
              <p className="font-bold text-amber-700 text-base">{matterStats.pending}</p>
              <p className="text-[11px] text-[#64748B]">Pending</p>
            </div>
            <div className="rounded-xl bg-[#F8FAFC] p-2.5">
              <p className="font-bold text-[#E11D48] text-base">{matterStats.attention}</p>
              <p className="text-[11px] text-[#64748B]">Attention</p>
            </div>
            <div className="rounded-xl bg-[#F8FAFC] p-2.5">
              <p className="font-bold text-emerald-700 text-base">{matterStats.closed}</p>
              <p className="text-[11px] text-[#64748B]">Closed</p>
            </div>
          </div>

          {matters.length === 0 ? (
            <p className="py-4 text-center text-xs text-[#64748B]">No legal matters assigned yet.</p>
          ) : (
            <div className="space-y-2">
              {matters.slice(0, 4).map((m) => (
                <div key={m.id} className="flex items-center justify-between gap-2 rounded-xl border border-[#E2E8F0] px-3 py-2.5 text-xs">
                  <div className="min-w-0">
                    <p className="truncate font-bold text-[#0F172A]">
                      {m.matterNumber} · {m.clientName}
                    </p>
                    <p className="text-[11px] text-[#64748B]">
                      {m.category} · Updated {formatDate(m.updatedAt)}
                    </p>
                  </div>
                  <Link
                    href={`/lawyer/dashboard/legal-matters/${m.id}`}
                    className="shrink-0 rounded-lg border border-[#E2E8F0] px-2.5 py-1 text-[11px] font-semibold text-[#0F172A] hover:border-[#FECDD3] hover:bg-[#FFF1F2]"
                  >
                    View Matter
                  </Link>
                </div>
              ))}
            </div>
          )}
        </article>

        {/* Practice Performance Analytics */}
        <article className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs space-y-4 lg:col-span-6">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] pb-3">
            <div>
              <h2 className="inline-flex items-center gap-1.5 text-base font-bold text-[#0F172A]">
                <TrendingUp className="h-4 w-4 text-[#F43F5E]" />
                Practice Performance
              </h2>
              <p className="text-xs text-[#64748B]">Activity from recorded consultations</p>
            </div>
            <div className="flex items-center gap-1 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-1 text-[11px] font-semibold">
              {([7, 30, 90] as const).map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setPeriodDays(d)}
                  className={`rounded-lg px-2.5 py-1 transition ${
                    periodDays === d ? "bg-[#F43F5E] text-white" : "text-[#64748B] hover:text-[#0F172A]"
                  }`}
                >
                  {d}D
                </button>
              ))}
            </div>
          </div>

          {periodStats.total === 0 ? (
            <div className="rounded-xl border border-dashed border-[#E2E8F0] bg-[#F8FAFC] p-6 text-center">
              <Activity className="mx-auto h-7 w-7 text-[#64748B]" />
              <p className="mt-2 text-xs font-semibold text-[#0F172A]">No activity in the last {periodDays} days</p>
              <p className="mt-1 text-[11px] text-[#64748B]">Analytics populate automatically as consultations occur.</p>
            </div>
          ) : (
            <div className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-xl bg-[#F8FAFC] p-3">
                  <p className="text-[#64748B]">Total</p>
                  <p className="mt-1 text-lg font-bold text-[#0F172A]">{periodStats.total}</p>
                </div>
                <div className="rounded-xl bg-emerald-50 p-3">
                  <p className="text-emerald-700">Completed</p>
                  <p className="mt-1 text-lg font-bold text-emerald-800">{periodStats.completed}</p>
                </div>
                <div className="rounded-xl bg-sky-50 p-3">
                  <p className="text-sky-700">Confirmed</p>
                  <p className="mt-1 text-lg font-bold text-sky-800">{periodStats.confirmed}</p>
                </div>
                <div className="rounded-xl bg-[#FFF1F2] p-3">
                  <p className="text-[#E11D48]">Revenue</p>
                  <p className="mt-1 text-lg font-bold text-[#0F172A]">{formatPaise(periodStats.revenueMinor)}</p>
                </div>
              </div>
              <div className="space-y-1.5">
                <div className="flex justify-between text-[11px] font-semibold">
                  <span className="text-[#64748B]">Completion Rate</span>
                  <span className="text-[#0F172A]">
                    {Math.round((periodStats.completed / periodStats.total) * 100)}%
                  </span>
                </div>
                <div className="h-2.5 overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-emerald-500"
                    style={{ width: `${Math.round((periodStats.completed / periodStats.total) * 100)}%` }}
                  />
                </div>
              </div>
            </div>
          )}
        </article>
      </section>

      {/* 5. Earnings Overview + Client Reviews & Professional Standing */}
      <section className="grid gap-5 lg:grid-cols-12">
        <article className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs space-y-4 lg:col-span-6">
          <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
            <h2 className="text-base font-bold text-[#0F172A]">Earnings Overview</h2>
            <Link href="/lawyer/dashboard/earnings" className="text-xs font-semibold text-[#F43F5E] hover:underline">
              View Earnings →
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3">
              <p className="text-[#64748B]">Total Consultation Revenue</p>
              <p className="mt-1 text-base font-bold text-[#0F172A]">{formatPaise(metrics.grossPaidMinor)}</p>
            </div>
            <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3">
              <p className="text-[#64748B]">Platform Commission</p>
              <p className="mt-1 text-base font-bold text-[#0F172A]">{formatPaise(metrics.commissionMinor)}</p>
            </div>
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-3">
              <p className="text-emerald-700">Net Earnings</p>
              <p className="mt-1 text-base font-bold text-emerald-800">{formatPaise(metrics.netMinor)}</p>
            </div>
            <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3">
              <p className="text-[#64748B]">Pending / Settled Payouts</p>
              <p className="mt-1 text-xs font-semibold text-[#0F172A]">
                {formatPaise(metrics.pendingPayoutMinor)} pending · {formatPaise(metrics.creditedPayoutMinor)} paid
              </p>
            </div>
          </div>
        </article>

        <article className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs space-y-4 lg:col-span-6">
          <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
            <h2 className="inline-flex items-center gap-1.5 text-base font-bold text-[#0F172A]">
              <Award className="h-4 w-4 text-[#F43F5E]" />
              Client Reviews &amp; Professional Standing
            </h2>
            <Link href="/lawyer/dashboard/reviews" className="text-xs font-semibold text-[#F43F5E] hover:underline">
              View All Reviews →
            </Link>
          </div>
          <div className="grid grid-cols-3 gap-2 text-center text-xs">
            <div className="rounded-xl bg-[#F8FAFC] p-3">
              <p className="text-[#64748B]">Average Rating</p>
              <p className="mt-1 font-bold text-[#0F172A]">
                {metrics.reviewCount > 0 ? `★ ${metrics.averageRating.toFixed(1)}` : "No reviews yet"}
              </p>
            </div>
            <div className="rounded-xl bg-[#F8FAFC] p-3">
              <p className="text-[#64748B]">Eligible Reviews</p>
              <p className="mt-1 font-bold text-[#0F172A]">{metrics.reviewCount}</p>
            </div>
            <div className="rounded-xl bg-[#F8FAFC] p-3">
              <p className="text-[#64748B]">Completed Visits</p>
              <p className="mt-1 font-bold text-[#0F172A]">{metrics.completedCount}</p>
            </div>
          </div>
          {reviews.length > 0 ? (
            <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-xs space-y-1">
              <div className="flex items-center justify-between">
                <span className="font-bold text-[#0F172A]">{reviews[0].authorName}</span>
                <span className="font-bold text-amber-600">★ {reviews[0].rating}.0</span>
              </div>
              <p className="line-clamp-2 text-[#334155]">{reviews[0].comment}</p>
            </div>
          ) : (
            <p className="text-center text-xs text-[#64748B]">No eligible client reviews submitted yet.</p>
          )}
        </article>
      </section>

      {/* 6. Recent Activity & Quick Actions */}
      <section className="grid gap-5 lg:grid-cols-12">
        <article className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs space-y-3 lg:col-span-6">
          <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
            <h2 className="text-base font-bold text-[#0F172A]">Recent Activity</h2>
            <Link href="/lawyer/dashboard/notifications" className="text-xs font-semibold text-[#F43F5E] hover:underline">
              All Notifications →
            </Link>
          </div>
          {notifications.length === 0 ? (
            <p className="py-4 text-center text-xs text-[#64748B]">No recent notifications yet.</p>
          ) : (
            <div className="space-y-2">
              {notifications.slice(0, 5).map((n) => (
                <div key={n.id} className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-[#0F172A]">{n.title}</span>
                    <span className="text-[11px] text-[#64748B]">{formatDate(n.createdAt)}</span>
                  </div>
                  <p className="mt-0.5 text-[#334155] line-clamp-2">{n.body}</p>
                </div>
              ))}
            </div>
          )}
        </article>

        <article className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs space-y-3 lg:col-span-6">
          <div className="border-b border-[#E2E8F0] pb-3">
            <h2 className="text-base font-bold text-[#0F172A]">Quick Actions</h2>
            <p className="text-xs text-[#64748B]">
              {unlocked ? "Direct shortcuts to your legal practice workspaces" : "Operational shortcuts unlock after Admin verification"}
            </p>
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {quickActions.map((qa) => {
              const Icon = qa.icon;
              if (qa.locked) {
                return (
                  <Link
                    key={qa.label}
                    href="/lawyer/verification-status"
                    className="flex items-center justify-between rounded-xl border border-[#E2E8F0] bg-slate-50 px-3.5 py-2.5 text-xs font-semibold text-[#64748B]"
                  >
                    <span className="inline-flex items-center gap-2">
                      <Icon className="h-3.5 w-3.5" />
                      <span>{qa.label}</span>
                    </span>
                    <Lock className="h-3.5 w-3.5" />
                  </Link>
                );
              }
              return (
                <Link
                  key={qa.label}
                  href={qa.href}
                  className="flex items-center justify-between rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-xs font-semibold text-[#0F172A] transition hover:border-[#FECDD3] hover:bg-[#FFF1F2]"
                >
                  <span className="inline-flex items-center gap-2">
                    <Icon className="h-3.5 w-3.5 text-[#F43F5E]" />
                    <span>{qa.label}</span>
                  </span>
                  <ArrowRight className="h-3.5 w-3.5 text-[#64748B]" />
                </Link>
              );
            })}
          </div>
        </article>
      </section>
    </div>
  );
}
