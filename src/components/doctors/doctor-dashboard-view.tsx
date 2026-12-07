"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import {
  Activity,
  ArrowRight,
  Award,
  Building2,
  Calendar,
  CalendarCheck2,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Clock,
  CreditCard,
  FileText,
  Hourglass,
  MessageSquare,
  ShieldCheck,
  Star,
  Stethoscope,
  TrendingUp,
  Users,
  Video,
  Wallet,
} from "lucide-react";
import { formatPaise } from "@/lib/money";
import type { DoctorDaySchedule } from "@/lib/doctor-profile";
import { useRealtimeCall } from "@/components/chat/realtime-call-provider";

export type DashboardAppointmentItem = {
  id: string;
  startsAt: string;
  endsAt: string;
  status: string;
  mode: string;
  amountMinor: number;
  paymentStatus: string | null;
  memberName: string;
};

export type DoctorDashboardViewProps = {
  doctor: {
    name: string;
    avatarUrl: string | null;
    specialization: string;
    experienceYears: number;
    verificationStatus: string;
    verificationNote: string | null;
    profileCompletionPct: number;
    isApproved: boolean;
  };
  availability: {
    durationMinutes: number;
    bufferMinutes: number;
    breakStart: string;
    breakEnd: string;
    autoConfirm: boolean;
    selectedModes: string[];
    blockedDates: string[];
    schedule: DoctorDaySchedule[];
  };
  metrics: {
    totalAppointments: number;
    pendingCount: number;
    confirmedCount: number;
    completedCount: number;
    paidBookingsCount: number;
    grossMinor: number;
    commissionMinor: number;
    refundedMinor: number;
    netMinor: number;
    pendingAmountMinor: number;
    averageRating: number;
    reviewCount: number;
    patientsCount: number;
    isSandbox: boolean;
  };
  appointments: DashboardAppointmentItem[];
};

function istDateKey(date: Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(date);
}

function addDaysIso(iso: string, delta: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + delta));
  return dt.toISOString().slice(0, 10);
}

function mondayOfWeekIso(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const day = dt.getUTCDay(); // 0=Sun..6=Sat
  const offset = day === 0 ? -6 : 1 - day;
  dt.setUTCDate(dt.getUTCDate() + offset);
  return dt.toISOString().slice(0, 10);
}

function formatTimeIst(iso: string): string {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(iso));
}

function formatDateShort(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-IN", {
    timeZone: "UTC",
    day: "numeric",
    month: "short",
  });
}

function formatDoctorGreetingName(rawName: string): string {
  const trimmed = rawName.trim();
  if (!trimmed) return "Doctor";
  if (/^dr\.?\s/i.test(trimmed) || /^doctor\s/i.test(trimmed)) {
    return trimmed;
  }
  return `Dr. ${trimmed}`;
}

function formatModeLabel(mode: string): string {
  if (mode === "IN_PERSON") return "In-Person";
  if (mode === "VIDEO") return "Video";
  if (mode === "CHAT") return "Chat";
  if (mode === "ONLINE") return "Online";
  return mode;
}

function statusPillClass(status: string): string {
  if (status === "CONFIRMED" || status === "COMPLETED") {
    return "border-emerald-200 bg-emerald-50 text-emerald-700";
  }
  if (status === "IN_PROGRESS") {
    return "border-blue-200 bg-blue-50 text-blue-700";
  }
  if (status === "PENDING" || status === "PENDING_PAYMENT") {
    return "border-amber-200 bg-amber-50 text-amber-800";
  }
  if (status === "CANCELLED" || status === "REJECTED" || status === "REFUNDED") {
    return "border-rose-200 bg-rose-50 text-rose-700";
  }
  return "border-slate-200 bg-slate-100 text-slate-700";
}

function useCountUp(target: number, durationMs = 550): number {
  const [value, setValue] = useState(target);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || target === 0) {
      setValue(target);
      return;
    }
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / durationMs);
      const eased = 1 - Math.pow(1 - progress, 3);
      setValue(Math.round(target * eased));
      if (progress < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, durationMs]);

  return value;
}

function StatCounter({ value }: { value: number }) {
  const animated = useCountUp(value);
  return <>{animated.toLocaleString("en-IN")}</>;
}

export function DoctorDashboardView({
  doctor,
  availability,
  metrics,
  appointments,
}: DoctorDashboardViewProps) {
  const todayIso = useMemo(() => istDateKey(new Date()), []);
  const [selectedDate, setSelectedDate] = useState<string>(todayIso);
  const [weekStartIso, setWeekStartIso] = useState<string>(() => mondayOfWeekIso(todayIso));
  const [analyticsRange, setAnalyticsRange] = useState<"7D" | "30D" | "MONTH">("7D");

  const istHour = Number(
    new Intl.DateTimeFormat("en-US", {
      timeZone: "Asia/Kolkata",
      hour: "numeric",
      hour12: false,
    }).format(new Date()),
  );
  const greeting = istHour < 12 ? "Good morning" : istHour < 17 ? "Good afternoon" : "Good evening";
  const todayFormatted = new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date());

  const initials = doctor.name
    .replace(/^dr\.?\s*/i, "")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");

  const blockedSet = useMemo(() => new Set(availability.blockedDates), [availability.blockedDates]);
  const router = useRouter();
  const { socket } = useRealtimeCall();

  useEffect(() => {
    if (!socket) return;
    const onUpdate = (ev: { kind?: string; module?: string }) => {
      if ((ev?.kind === "booking" || ev?.kind === "notification") && (!ev.module || ev.module === "DOCTORS")) {
        router.refresh();
      }
    };
    socket.on("update", onUpdate);
    return () => {
      socket.off("update", onUpdate);
    };
  }, [socket, router]);

  const isDayWorking = (iso: string) => {
    if (blockedSet.has(iso)) return { working: false, blocked: true };
    const [y, m, d] = iso.split("-").map(Number);
    const weekdayKey = new Intl.DateTimeFormat("en-US", {
      timeZone: "UTC",
      weekday: "long",
    })
      .format(new Date(Date.UTC(y, m - 1, d)))
      .toUpperCase();
    const dayCfg = availability.schedule.find((s) => s.day === weekdayKey);
    return {
      working: Boolean(dayCfg?.enabled && dayCfg.slots?.length),
      blocked: false,
      slots: dayCfg?.slots || [],
    };
  };

  const todayAvail = isDayWorking(todayIso);

  const appointmentsByDate = useMemo(() => {
    const map = new Map<string, DashboardAppointmentItem[]>();
    for (const appt of appointments) {
      const key = istDateKey(new Date(appt.startsAt));
      const list = map.get(key) || [];
      list.push(appt);
      map.set(key, list);
    }
    for (const [, list] of map) {
      list.sort((a, b) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime());
    }
    return map;
  }, [appointments]);

  const selectedDayAppointments = appointmentsByDate.get(selectedDate) || [];
  const weekDays = useMemo(
    () => Array.from({ length: 7 }, (_, i) => addDaysIso(weekStartIso, i)),
    [weekStartIso],
  );

  const upcomingAppointments = useMemo(() => {
    const nowMs = Date.now();
    return appointments
      .filter(
        (a) =>
          ["CONFIRMED", "IN_PROGRESS", "PENDING", "PENDING_PAYMENT"].includes(a.status) &&
          new Date(a.startsAt).getTime() >= nowMs,
      )
      .sort((a, b) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime())
      .slice(0, 5);
  }, [appointments]);

  // Analytics calculations (real appointment data only)
  const analyticsData = useMemo(() => {
    let startIso = addDaysIso(todayIso, -6);
    if (analyticsRange === "30D") startIso = addDaysIso(todayIso, -29);
    if (analyticsRange === "MONTH") startIso = `${todayIso.slice(0, 7)}-01`;

    const filtered = appointments.filter((a) => {
      const k = istDateKey(new Date(a.startsAt));
      return k >= startIso && k <= todayIso;
    });

    const buckets = new Map<string, { label: string; count: number }>();
    let cursor = startIso;
    let safety = 0;
    while (cursor <= todayIso && safety < 35) {
      buckets.set(cursor, { label: formatDateShort(cursor), count: 0 });
      cursor = addDaysIso(cursor, 1);
      safety += 1;
    }
    for (const appt of filtered) {
      const k = istDateKey(new Date(appt.startsAt));
      const b = buckets.get(k);
      if (b) b.count += 1;
    }

    const series = [...buckets.values()];
    const maxCount = Math.max(1, ...series.map((s) => s.count));
    const breakdown = {
      confirmed: filtered.filter((a) => a.status === "CONFIRMED" || a.status === "IN_PROGRESS").length,
      completed: filtered.filter((a) => a.status === "COMPLETED").length,
      pending: filtered.filter((a) => a.status === "PENDING" || a.status === "PENDING_PAYMENT").length,
      cancelled: filtered.filter((a) => ["CANCELLED", "REJECTED", "REFUNDED"].includes(a.status)).length,
    };

    return { total: filtered.length, series, maxCount, breakdown };
  }, [appointments, analyticsRange, todayIso]);

  const upcomingBlockedDates = useMemo(
    () => availability.blockedDates.filter((d) => d >= todayIso).sort().slice(0, 4),
    [availability.blockedDates, todayIso],
  );

  const workingDaysCount = availability.schedule.filter((d) => d.enabled && d.slots?.length).length;

  const statCards = [
    {
      label: "Total Appointments",
      numericValue: metrics.totalAppointments,
      hint: "All recorded consultations",
      href: "/doctors/dashboard/appointments?status=ALL",
      icon: Calendar,
      accent: "border-l-slate-700",
      iconBg: "bg-slate-100 text-[var(--navy)]",
    },
    {
      label: "Pending Appointments",
      numericValue: metrics.pendingCount,
      hint: "Awaiting confirmation or payment",
      href: "/doctors/dashboard/appointments?status=PENDING",
      icon: Hourglass,
      accent: "border-l-amber-500",
      iconBg: "bg-amber-50 text-amber-600",
    },
    {
      label: "Confirmed Appointments",
      numericValue: metrics.confirmedCount,
      hint: "Scheduled and ready",
      href: "/doctors/dashboard/appointments?status=CONFIRMED",
      icon: CalendarCheck2,
      accent: "border-l-blue-500",
      iconBg: "bg-blue-50 text-blue-600",
    },
    {
      label: "Completed Appointments",
      numericValue: metrics.completedCount,
      hint: "Finished consultations",
      href: "/doctors/dashboard/appointments?status=COMPLETED",
      icon: CheckCircle2,
      accent: "border-l-emerald-500",
      iconBg: "bg-emerald-50 text-emerald-600",
    },
    {
      label: "Total Earnings",
      formattedValue: formatPaise(metrics.netMinor),
      hint: "Calculated net ledger earnings",
      href: "/doctors/dashboard/earnings",
      icon: TrendingUp,
      accent: "border-l-[var(--primary-button)]",
      iconBg: "bg-[var(--rose-soft)] text-[var(--primary-button)]",
    },
    {
      label: "Paid Bookings",
      numericValue: metrics.paidBookingsCount,
      hint: "Successfully paid visits",
      href: "/doctors/dashboard/earnings",
      icon: CreditCard,
      accent: "border-l-emerald-600",
      iconBg: "bg-emerald-50 text-emerald-700",
    },
  ];

  const quickActions = [
    {
      label: "Manage Appointments",
      desc: "Confirm, reschedule or review visits",
      href: "/doctors/dashboard/appointments",
      icon: ClipboardList,
    },
    {
      label: "View Patients",
      desc: "Patient directory and visit history",
      href: "/doctors/dashboard/patients",
      icon: Users,
    },
    {
      label: "Manage Availability",
      desc: "Working slots, breaks and leave",
      href: "/doctors/dashboard/availability",
      icon: Clock,
    },
    {
      label: "Open Calendar",
      desc: "Full monthly & weekly schedule",
      href: "/doctors/dashboard/calendar",
      icon: CalendarDays,
    },
    {
      label: "Consultations",
      desc: "Active and upcoming clinical visits",
      href: "/doctors/dashboard/consultations",
      icon: Stethoscope,
    },
    {
      label: "Prescriptions",
      desc: "Create and review prescriptions",
      href: "/doctors/dashboard/prescriptions",
      icon: FileText,
    },
    {
      label: "View Earnings",
      desc: "Revenue, commission & payouts",
      href: "/doctors/dashboard/earnings",
      icon: Wallet,
    },
    {
      label: "Patient Reviews",
      desc: "Ratings and patient feedback",
      href: "/doctors/dashboard/reviews",
      icon: Star,
    },
  ];

  const circumference = 2 * Math.PI * 28;
  const strokeOffset = circumference - (circumference * doctor.profileCompletionPct) / 100;

  return (
    <div className="min-w-0 max-w-full space-y-6">
      {/* 1. SIGNATURE CLINICAL WELCOME SECTION */}
      <section className="relative overflow-hidden rounded-3xl border border-[var(--rose-border)] bg-gradient-to-br from-white via-white to-[var(--rose-soft)] p-5 shadow-sm sm:p-7">
        {/* Decorative floating rose accent */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-16 -right-16 h-48 w-48 rounded-full bg-[#FFE4E6]/60 blur-2xl"
        />

        <div className="relative flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex min-w-0 flex-col gap-4 sm:flex-row sm:items-center">
            {doctor.avatarUrl ? (
              <img
                src={doctor.avatarUrl}
                alt={doctor.name}
                className="h-20 w-20 shrink-0 rounded-2xl border border-[var(--rose-border)] object-cover shadow-sm"
              />
            ) : (
              <span className="grid h-20 w-20 shrink-0 place-items-center rounded-2xl border border-[var(--rose-border)] bg-[#0F172A] text-xl font-bold text-white shadow-sm">
                {initials || "DR"}
              </span>
            )}

            <div className="min-w-0 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="font-bold tracking-[0.14em] text-[var(--primary-button)] uppercase">
                  Clinical Command Centre
                </span>
                <span className="text-muted">·</span>
                <span className="font-medium text-[var(--text-gray)]">{todayFormatted}</span>
              </div>

              <h1 className="text-2xl font-bold tracking-tight text-[var(--navy)] sm:text-3xl [overflow-wrap:anywhere]">
                {greeting}, {formatDoctorGreetingName(doctor.name)}
              </h1>

              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="font-semibold text-[var(--navy)] [overflow-wrap:anywhere]">
                  {doctor.specialization || "Medical Practitioner"}
                </span>
                <span className="text-muted">·</span>
                <span className="text-[var(--text-gray)]">{doctor.experienceYears} years experience</span>
                <span
                  className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
                    doctor.isApproved
                      ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                      : "border-amber-200 bg-amber-50 text-amber-800"
                  }`}
                >
                  <ShieldCheck className="h-3 w-3" />
                  <span>{doctor.isApproved ? "Verified Doctor" : doctor.verificationStatus.replaceAll("_", " ")}</span>
                </span>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                    todayAvail.working
                      ? "border-emerald-200 bg-white text-emerald-700"
                      : "border-slate-200 bg-white text-slate-600"
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      todayAvail.working ? "bg-emerald-500" : "bg-slate-400"
                    }`}
                  />
                  <span>
                    {todayAvail.blocked
                      ? "Blocked Today"
                      : todayAvail.working
                        ? "Available Today"
                        : "Off Schedule Today"}
                  </span>
                </span>
              </div>

              <p className="text-xs text-[var(--text-gray)]">
                Review today&apos;s patient schedule, weekly availability, clinical activity, and ledger earnings.
              </p>
            </div>
          </div>

          {/* Right side: Decorative ECG SVG + Quick Buttons */}
          <div className="flex shrink-0 flex-col items-start gap-3 lg:items-end">
            {/* Decorative ECG Pulse Line (purely decorative, aria-hidden) */}
            <div aria-hidden="true" className="hidden w-52 overflow-hidden opacity-80 lg:block">
              <svg viewBox="0 0 220 44" className="h-10 w-full" fill="none">
                <path
                  d="M0 24 H42 L52 24 L59 10 L67 36 L75 6 L83 32 L90 24 H136 L146 24 L153 13 L160 33 L168 10 L175 28 L182 24 H220"
                  stroke="#F43F5E"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeDasharray="260"
                  className="animate-[pulse_3s_ease-in-out_infinite] motion-reduce:animate-none"
                />
              </svg>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <Link
                href="/doctors/dashboard/availability"
                className="bg-brand inline-flex min-h-[40px] items-center gap-1.5 px-4 text-xs font-bold shadow-sm"
              >
                <Clock className="h-3.5 w-3.5" />
                <span>Manage Availability</span>
              </Link>
              <Link
                href="/doctors/dashboard/appointments"
                className="btn-secondary inline-flex min-h-[40px] items-center gap-1.5 px-4 text-xs font-bold"
              >
                <Calendar className="h-3.5 w-3.5" />
                <span>View Appointments</span>
              </Link>
              <Link
                href="/doctors/profile-completion"
                className="btn-secondary inline-flex min-h-[40px] items-center gap-1.5 px-4 text-xs font-bold"
              >
                <span>My Profile</span>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 2. COMPACT 6-CARD APPOINTMENT & REVENUE STATISTICS */}
      <section className="grid min-w-0 gap-3.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <Link
              key={card.label}
              href={card.href}
              className={`surface group min-w-0 border-l-4 ${card.accent} p-4 transition duration-200 hover:-translate-y-0.5 hover:shadow-md motion-reduce:transition-none`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl ${card.iconBg}`}>
                  <Icon className="h-4 w-4" />
                </span>
                <ArrowRight className="h-3.5 w-3.5 text-muted opacity-0 transition group-hover:opacity-100" />
              </div>
              <p className="mt-3 text-xs font-semibold text-muted">{card.label}</p>
              <p className="mt-1 text-2xl font-bold tracking-tight text-[var(--navy)]">
                {"formattedValue" in card ? (
                  card.formattedValue
                ) : (
                  <StatCounter value={card.numericValue} />
                )}
              </p>
              <p className="mt-1 text-[11px] text-[var(--text-gray)]">{card.hint}</p>
            </Link>
          );
        })}
      </section>

      {/* 3. BENTO ROW 1: SELECTED DAY PATIENT TIMELINE + INTERACTIVE WEEKLY CALENDAR */}
      <section className="grid min-w-0 items-start gap-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        {/* Patient Timeline */}
        <article className="surface min-w-0 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
            <div>
              <h2 className="text-base font-bold text-[var(--navy)]">
                {selectedDate === todayIso
                  ? "Today's Patient Queue"
                  : `Schedule for ${formatDateShort(selectedDate)}`}
              </h2>
              <p className="text-xs text-muted">
                {selectedDayAppointments.length}{" "}
                {selectedDayAppointments.length === 1 ? "consultation" : "consultations"} scheduled
              </p>
            </div>
            <Link
              href="/doctors/dashboard/appointments"
              className="text-xs font-bold text-[var(--primary-button)] hover:underline"
            >
              All Appointments →
            </Link>
          </div>

          {selectedDayAppointments.length > 0 ? (
            <div className="space-y-2.5">
              {selectedDayAppointments.map((appt) => {
                const durMin = Math.max(
                  10,
                  Math.round(
                    (new Date(appt.endsAt).getTime() - new Date(appt.startsAt).getTime()) / 60000,
                  ),
                );
                const patientInitials = appt.memberName
                  .split(" ")
                  .filter(Boolean)
                  .slice(0, 2)
                  .map((p) => p[0]?.toUpperCase())
                  .join("");
                return (
                  <div
                    key={appt.id}
                    className="flex flex-col gap-3 rounded-2xl border border-line bg-[#f8fafc] p-3.5 transition hover:border-[var(--rose-border)] sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="w-20 shrink-0 rounded-xl border border-line bg-white px-2.5 py-2 text-center">
                        <p className="text-xs font-bold text-[var(--navy)]">
                          {formatTimeIst(appt.startsAt)}
                        </p>
                        <p className="text-[10px] text-muted">{durMin} min</p>
                      </div>
                      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[var(--rose-soft)] text-xs font-bold text-[var(--primary-button)]">
                        {patientInitials || "P"}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-[var(--navy)]">
                          {appt.memberName}
                        </p>
                        <p className="text-xs text-[var(--text-gray)]">
                          {formatModeLabel(appt.mode)} · Ref #{appt.id.slice(-6).toUpperCase()}
                          {appt.paymentStatus ? ` · Payment: ${appt.paymentStatus}` : ""}
                        </p>
                      </div>
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center gap-2">
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${statusPillClass(
                          appt.status,
                        )}`}
                      >
                        {appt.status.replaceAll("_", " ")}
                      </span>
                      <Link
                        href="/doctors/dashboard/consultations"
                        className="btn-secondary px-3 py-1.5 text-xs font-semibold"
                      >
                        View Details
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-slate-200 bg-[#f8fafc] px-5 py-8 text-center">
              <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-[var(--rose-soft)] text-[var(--primary-button)]">
                <CalendarDays className="h-5 w-5" />
              </div>
              <h3 className="mt-3 text-sm font-bold text-[var(--navy)]">
                {selectedDate === todayIso
                  ? "Your schedule is clear today"
                  : `No consultations on ${formatDateShort(selectedDate)}`}
              </h3>
              <p className="mt-1 text-xs text-muted">
                {selectedDate === todayIso
                  ? "No consultations are scheduled for today."
                  : "Select another date in the weekly calendar or manage your availability."}
              </p>
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                <Link href="/doctors/dashboard/availability" className="bg-brand text-xs font-bold">
                  Manage Availability
                </Link>
                <Link href="/doctors/dashboard/calendar" className="btn-secondary text-xs font-semibold">
                  View Calendar
                </Link>
              </div>
            </div>
          )}
        </article>

        {/* Interactive Weekly Clinical Calendar */}
        <article className="surface min-w-0 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
            <div>
              <h2 className="text-base font-bold text-[var(--navy)]">Weekly Clinical Calendar</h2>
              <p className="text-xs text-muted">
                {formatDateShort(weekDays[0])} – {formatDateShort(weekDays[6])}
              </p>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                aria-label="Previous week"
                onClick={() => setWeekStartIso((w) => addDaysIso(w, -7))}
                className="rounded-lg border border-line p-1.5 text-[var(--navy)] hover:bg-slate-50"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setWeekStartIso(mondayOfWeekIso(todayIso));
                  setSelectedDate(todayIso);
                }}
                className="rounded-lg border border-line px-2.5 py-1 text-xs font-semibold text-[var(--navy)] hover:bg-slate-50"
              >
                Today
              </button>
              <button
                type="button"
                aria-label="Next week"
                onClick={() => setWeekStartIso((w) => addDaysIso(w, 7))}
                className="rounded-lg border border-line p-1.5 text-[var(--navy)] hover:bg-slate-50"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1.5">
            {weekDays.map((iso) => {
              const [y, m, d] = iso.split("-").map(Number);
              const dayName = new Intl.DateTimeFormat("en-US", {
                timeZone: "UTC",
                weekday: "short",
              }).format(new Date(Date.UTC(y, m - 1, d)));
              const count = (appointmentsByDate.get(iso) || []).length;
              const avail = isDayWorking(iso);
              const isSelected = iso === selectedDate;
              const isToday = iso === todayIso;

              return (
                <button
                  key={iso}
                  type="button"
                  onClick={() => setSelectedDate(iso)}
                  className={`flex flex-col items-center rounded-xl border px-1.5 py-2.5 text-center transition ${
                    isSelected
                      ? "border-[var(--primary-button)] bg-[var(--rose-soft)] text-[var(--primary-button)] shadow-xs"
                      : avail.blocked
                        ? "border-amber-200 bg-amber-50/70 text-amber-800"
                        : avail.working
                          ? "border-line bg-white text-[var(--navy)] hover:border-[var(--rose-border)]"
                          : "border-line bg-slate-50 text-muted"
                  }`}
                >
                  <span className="text-[10px] font-semibold uppercase">{dayName}</span>
                  <span className={`mt-1 text-sm font-bold ${isToday ? "underline" : ""}`}>{d}</span>
                  <span className="mt-1.5 text-[10px] font-bold">
                    {avail.blocked ? "Blocked" : count > 0 ? `${count} visit${count > 1 ? "s" : ""}` : avail.working ? "Open" : "Off"}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3 text-[11px] text-muted">
            <div className="flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-emerald-500" /> Working day
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-amber-500" /> Blocked
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-slate-300" /> Off
              </span>
            </div>
            <Link
              href="/doctors/dashboard/calendar"
              className="font-bold text-[var(--primary-button)] hover:underline"
            >
              View Full Calendar →
            </Link>
          </div>
        </article>
      </section>

      {/* 4. BENTO ROW 2: APPOINTMENT ACTIVITY ANALYTICS + PRACTICE AVAILABILITY */}
      <section className="grid min-w-0 items-start gap-5 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        {/* Appointment Activity Analytics */}
        <article className="surface min-w-0 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-3">
            <div className="flex items-center gap-2">
              <Activity className="h-4 w-4 text-[var(--primary-button)]" />
              <div>
                <h2 className="text-base font-bold text-[var(--navy)]">Appointment Activity</h2>
                <p className="text-xs text-muted">Actual recorded consultations in selected window</p>
              </div>
            </div>
            <div className="inline-flex rounded-xl border border-line bg-[#f8fafc] p-1 text-xs font-semibold">
              {(
                [
                  { id: "7D", label: "Last 7 Days" },
                  { id: "30D", label: "Last 30 Days" },
                  { id: "MONTH", label: "This Month" },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setAnalyticsRange(tab.id)}
                  className={`rounded-lg px-2.5 py-1 transition ${
                    analyticsRange === tab.id
                      ? "bg-white text-[var(--navy)] shadow-2xs"
                      : "text-muted hover:text-[var(--navy)]"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {analyticsData.total > 0 ? (
            <div className="space-y-4">
              <div className="flex h-36 items-end gap-1.5 rounded-2xl border border-line bg-[#f8fafc] p-3">
                {analyticsData.series.map((bar, idx) => {
                  const pct = Math.max(bar.count > 0 ? 14 : 4, Math.round((bar.count / analyticsData.maxCount) * 100));
                  return (
                    <div
                      key={idx}
                      title={`${bar.label}: ${bar.count} appointment${bar.count === 1 ? "" : "s"}`}
                      className="group flex flex-1 flex-col items-center justify-end gap-1 h-full"
                    >
                      <div
                        className={`w-full rounded-t-md transition-all duration-300 ${
                          bar.count > 0
                            ? "bg-[var(--primary-button)] group-hover:bg-[var(--primary-hover)]"
                            : "bg-slate-200"
                        }`}
                        style={{ height: `${pct}%` }}
                      />
                    </div>
                  );
                })}
              </div>

              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 text-xs">
                <div className="rounded-xl border border-line bg-white p-2.5">
                  <p className="text-muted">Confirmed</p>
                  <p className="mt-0.5 text-base font-bold text-blue-700">{analyticsData.breakdown.confirmed}</p>
                </div>
                <div className="rounded-xl border border-line bg-white p-2.5">
                  <p className="text-muted">Completed</p>
                  <p className="mt-0.5 text-base font-bold text-emerald-700">{analyticsData.breakdown.completed}</p>
                </div>
                <div className="rounded-xl border border-line bg-white p-2.5">
                  <p className="text-muted">Pending</p>
                  <p className="mt-0.5 text-base font-bold text-amber-700">{analyticsData.breakdown.pending}</p>
                </div>
                <div className="rounded-xl border border-line bg-white p-2.5">
                  <p className="text-muted">Cancelled</p>
                  <p className="mt-0.5 text-base font-bold text-rose-700">{analyticsData.breakdown.cancelled}</p>
                </div>
              </div>
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-slate-200 bg-[#f8fafc] px-5 py-8 text-center">
              <p className="text-sm font-bold text-[var(--navy)]">No appointment activity yet.</p>
              <p className="mt-1 text-xs text-muted">
                Recorded consultations for this period will appear here automatically.
              </p>
            </div>
          )}
        </article>

        {/* Practice Availability Panel */}
        <article className="surface min-w-0 p-5 space-y-4">
          <div className="flex items-center justify-between gap-2 border-b border-line pb-3">
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-[var(--primary-button)]" />
              <h2 className="text-base font-bold text-[var(--navy)]">Practice Availability</h2>
            </div>
            <Link
              href="/doctors/dashboard/availability"
              className="text-xs font-bold text-[var(--primary-button)] hover:underline"
            >
              Manage Availability →
            </Link>
          </div>

          <dl className="grid grid-cols-2 gap-3 text-xs">
            <div className="rounded-xl border border-line bg-[#f8fafc] p-3">
              <dt className="text-muted">Working Days</dt>
              <dd className="mt-0.5 text-sm font-bold text-[var(--navy)]">{workingDaysCount} days / week</dd>
            </div>
            <div className="rounded-xl border border-line bg-[#f8fafc] p-3">
              <dt className="text-muted">Slot &amp; Buffer</dt>
              <dd className="mt-0.5 text-sm font-bold text-[var(--navy)]">
                {availability.durationMinutes}m · {availability.bufferMinutes}m buffer
              </dd>
            </div>
            <div className="rounded-xl border border-line bg-[#f8fafc] p-3">
              <dt className="text-muted">Break Timing</dt>
              <dd className="mt-0.5 font-semibold text-[var(--navy)]">
                {availability.breakStart && availability.breakEnd
                  ? `${availability.breakStart} – ${availability.breakEnd}`
                  : "No break set"}
              </dd>
            </div>
            <div className="rounded-xl border border-line bg-[#f8fafc] p-3">
              <dt className="text-muted">Auto-Confirm</dt>
              <dd className="mt-0.5 font-semibold text-[var(--navy)]">
                {availability.autoConfirm ? "Enabled" : "Manual"}
              </dd>
            </div>
          </dl>

          {/* Enabled Consultation Modes ONLY */}
          <div className="space-y-1.5">
            <p className="text-xs font-semibold text-muted">Enabled Consultation Modes</p>
            <div className="flex flex-wrap gap-2">
              {availability.selectedModes.includes("IN_PERSON") ? (
                <span className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-white px-2.5 py-1 text-xs font-semibold text-[var(--navy)]">
                  <Building2 className="h-3.5 w-3.5 text-[var(--primary-button)]" />
                  In-Person Consultation
                </span>
              ) : null}
              {availability.selectedModes.includes("VIDEO") ? (
                <span className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-white px-2.5 py-1 text-xs font-semibold text-[var(--navy)]">
                  <Video className="h-3.5 w-3.5 text-[var(--primary-button)]" />
                  Video Consultation
                </span>
              ) : null}
              {availability.selectedModes.includes("CHAT") ? (
                <span className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-white px-2.5 py-1 text-xs font-semibold text-[var(--navy)]">
                  <MessageSquare className="h-3.5 w-3.5 text-[var(--primary-button)]" />
                  Chat Consultation
                </span>
              ) : null}
            </div>
          </div>

          {/* Upcoming Blocked Dates */}
          <div className="border-t border-line pt-3 text-xs">
            <p className="font-semibold text-muted">Upcoming Blocked Dates</p>
            {upcomingBlockedDates.length > 0 ? (
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {upcomingBlockedDates.map((d) => (
                  <span
                    key={d}
                    className="rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-900"
                  >
                    {formatDateShort(d)}
                  </span>
                ))}
              </div>
            ) : (
              <p className="mt-1 text-muted">No upcoming blocked dates.</p>
            )}
          </div>
        </article>
      </section>

      {/* 5. BENTO ROW 3: FINANCIAL OVERVIEW + CLINICAL STANDING */}
      <section className="grid min-w-0 items-start gap-5 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        {/* Financial Overview */}
        <article className="surface min-w-0 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
            <div className="flex items-center gap-2">
              <Wallet className="h-4 w-4 text-[var(--primary-button)]" />
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-base font-bold text-[var(--navy)]">Financial Overview</h2>
                  {metrics.isSandbox ? (
                    <span className="rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                      Sandbox Mode
                    </span>
                  ) : null}
                </div>
                <p className="text-xs text-muted">Calculated ledger earnings (not settled bank payouts)</p>
              </div>
            </div>
            <div className="flex items-center gap-3 text-xs font-bold">
              <Link href="/doctors/dashboard/earnings" className="text-[var(--primary-button)] hover:underline">
                Earnings
              </Link>
              <Link href="/doctors/dashboard/transactions" className="text-[var(--navy)] hover:underline">
                Transactions
              </Link>
            </div>
          </div>

          {metrics.grossMinor > 0 || metrics.paidBookingsCount > 0 ? (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 text-xs">
              <div className="rounded-xl border border-line bg-[#f8fafc] p-3">
                <p className="text-muted">Gross Collected</p>
                <p className="mt-1 text-base font-bold text-[var(--navy)]">{formatPaise(metrics.grossMinor)}</p>
              </div>
              <div className="rounded-xl border border-line bg-[#f8fafc] p-3">
                <p className="text-muted">Platform Commission</p>
                <p className="mt-1 text-base font-bold text-[var(--navy)]">{formatPaise(metrics.commissionMinor)}</p>
              </div>
              <div className="rounded-xl border border-line bg-[#f8fafc] p-3">
                <p className="text-muted">Refunds</p>
                <p className="mt-1 text-base font-bold text-rose-700">{formatPaise(metrics.refundedMinor)}</p>
              </div>
              <div className="rounded-xl border border-[var(--rose-border)] bg-[var(--rose-soft)]/60 p-3">
                <p className="text-[var(--primary-button)] font-semibold">Calculated Net</p>
                <p className="mt-1 text-base font-bold text-[var(--navy)]">{formatPaise(metrics.netMinor)}</p>
              </div>
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-slate-200 bg-[#f8fafc] px-5 py-6 text-center">
              <p className="text-sm font-bold text-[var(--navy)]">No financial activity recorded yet.</p>
              <p className="mt-1 text-xs text-muted">
                Gross payments, recorded commissions, and calculated earnings will appear here after paid consultations.
              </p>
            </div>
          )}
        </article>

        {/* Clinical Standing */}
        <article className="surface min-w-0 p-5 space-y-4">
          <div className="flex items-center justify-between gap-2 border-b border-line pb-3">
            <div className="flex items-center gap-2">
              <Award className="h-4 w-4 text-[var(--primary-button)]" />
              <h2 className="text-base font-bold text-[var(--navy)]">Clinical Standing</h2>
            </div>
            <Link
              href="/doctors/profile-completion"
              className="text-xs font-bold text-[var(--primary-button)] hover:underline"
            >
              View Profile →
            </Link>
          </div>

          <div className="flex items-center gap-4">
            <div className="relative h-16 w-16 shrink-0">
              <svg viewBox="0 0 64 64" className="h-16 w-16 -rotate-90">
                <circle cx="32" cy="32" r="28" stroke="#FFE4E6" strokeWidth="6" fill="none" />
                <circle
                  cx="32"
                  cy="32"
                  r="28"
                  stroke="#F43F5E"
                  strokeWidth="6"
                  fill="none"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={strokeOffset}
                  className="transition-all duration-500 motion-reduce:transition-none"
                />
              </svg>
              <span className="absolute inset-0 grid place-items-center text-xs font-bold text-[var(--navy)]">
                {doctor.profileCompletionPct}%
              </span>
            </div>

            <div className="min-w-0 space-y-1 text-xs">
              <p className="font-bold text-[var(--navy)]">Profile Completion</p>
              <p className="text-[var(--text-gray)] [overflow-wrap:anywhere]">
                {doctor.specialization} · {doctor.experienceYears} yrs exp
              </p>
              <p className="text-muted">
                Status: <strong className="text-[var(--navy)]">{doctor.isApproved ? "Verified Doctor" : doctor.verificationStatus.replaceAll("_", " ")}</strong>
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 border-t border-line pt-3 text-xs">
            <div>
              <p className="text-muted">Patient Rating</p>
              <p className="mt-0.5 text-sm font-bold text-[var(--navy)]">
                {metrics.reviewCount > 0 ? `★ ${metrics.averageRating.toFixed(1)} (${metrics.reviewCount})` : "No reviews yet"}
              </p>
              <Link
                href="/doctors/dashboard/reviews"
                className="mt-1 inline-block text-[11px] font-semibold text-[#F43F5E] hover:underline"
              >
                View All Reviews →
              </Link>
            </div>
            <div>
              <p className="text-muted">Patients Treated</p>
              <p className="mt-0.5 text-sm font-bold text-[var(--navy)]">{metrics.patientsCount}</p>
            </div>
          </div>
        </article>
      </section>

      {/* 6. BENTO ROW 4: UPCOMING CONSULTATIONS + QUICK CLINICAL ACTIONS */}
      <section className="grid min-w-0 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)]">
        {/* Upcoming Consultations */}
        <article className="surface min-w-0 p-5 space-y-4">
          <div className="flex items-center justify-between gap-2 border-b border-line pb-3">
            <h2 className="text-base font-bold text-[var(--navy)]">Upcoming Consultations</h2>
            <Link
              href="/doctors/dashboard/appointments"
              className="text-xs font-bold text-[var(--primary-button)] hover:underline"
            >
              View All Appointments →
            </Link>
          </div>

          {upcomingAppointments.length > 0 ? (
            <div className="space-y-2.5">
              {upcomingAppointments.map((appt) => (
                <div
                  key={appt.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-[#f8fafc] px-3.5 py-2.5 text-xs"
                >
                  <div className="min-w-0">
                    <p className="truncate font-bold text-[var(--navy)]">{appt.memberName}</p>
                    <p className="text-muted">
                      {formatDateShort(istDateKey(new Date(appt.startsAt)))} · {formatTimeIst(appt.startsAt)} ·{" "}
                      {formatModeLabel(appt.mode)}
                    </p>
                  </div>
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${statusPillClass(
                      appt.status,
                    )}`}
                  >
                    {appt.status.replaceAll("_", " ")}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-slate-200 bg-[#f8fafc] px-4 py-7 text-center">
              <p className="text-sm font-bold text-[var(--navy)]">No upcoming consultations</p>
              <p className="mt-1 text-xs text-muted">
                Confirmed future patient bookings will appear here in chronological order.
              </p>
            </div>
          )}
        </article>

        {/* Quick Clinical Actions */}
        <article className="surface min-w-0 p-5 space-y-4">
          <div className="border-b border-line pb-3">
            <h2 className="text-base font-bold text-[var(--navy)]">Quick Clinical Actions</h2>
            <p className="text-xs text-muted">Direct shortcuts to your core clinical workspaces</p>
          </div>

          <div className="grid gap-2.5 sm:grid-cols-2">
            {quickActions.map((action) => {
              const Icon = action.icon;
              return (
                <Link
                  key={action.href}
                  href={action.href}
                  className="group flex items-center justify-between gap-3 rounded-xl border border-line bg-[#f8fafc] p-3 transition hover:border-[var(--rose-border)] hover:bg-[var(--rose-soft)]/50"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-white text-[var(--primary-button)] shadow-2xs">
                      <Icon className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-[var(--navy)]">{action.label}</p>
                      <p className="truncate text-[11px] text-muted">{action.desc}</p>
                    </div>
                  </div>
                  <ArrowRight className="h-3.5 w-3.5 shrink-0 text-muted transition group-hover:translate-x-0.5 group-hover:text-[var(--primary-button)]" />
                </Link>
              );
            })}
          </div>
        </article>
      </section>
    </div>
  );
}
