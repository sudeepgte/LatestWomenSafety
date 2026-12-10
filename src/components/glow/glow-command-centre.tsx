"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Activity,
  ArrowRight,
  Bell,
  Calendar,
  CalendarCheck,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Gift,
  IndianRupee,
  MapPin,
  Plus,
  Scissors,
  ShieldCheck,
  Sparkles,
  Star,
  UserCheck,
  Users,
  Wallet,
} from "lucide-react";
import { api } from "@/lib/api-client";
import { formatPaise } from "@/lib/money";
import { formatWhen } from "@/lib/time";
import { GLOW_AVAILABILITY_CHANNEL } from "@/components/glow/glow-online-toggle";
import { useToasts } from "@/components/ui/toast";

type Booking = {
  id: string;
  startsAt: string | Date;
  endsAt: string | Date;
  status: string;
  memberName: string;
  serviceName: string;
  stylistName: string | null;
  mode?: string | null;
  paymentStatus: string;
  amountMinor: number;
};

type DashboardPayload = {
  salon: {
    id: string;
    name: string;
    providerType: string;
    designation: string | null;
    city: string;
    acceptingBookings: boolean;
    primarySpecialization: string | null;
    experienceYears?: string | null;
    photoFileId: string | null;
    logoFileId?: string | null;
    coverFileId: string | null;
    isDemo: boolean;
  };
  ownerName: string;
  percent: number;
  metrics: {
    today: number;
    upcoming: number;
    pending: number;
    completed: number;
    activeServices: number;
    customers: number;
    grossMinor: number;
    commissionMinor: number;
    netMinor: number;
    pendingAmountMinor?: number;
    refundedMinor?: number;
    ratingAverage: number | null;
    ratingCount: number;
    staff: number;
  };
  customerInsights?: {
    totalUnique: number;
    newInPeriod: number;
    returning: number;
  };
  setupProgress?: {
    hasService: boolean;
    hasHours: boolean;
    hasStaff: boolean;
    hasPackageOrOffer: boolean;
  };
  workingDays?: { day: number; enabled: boolean }[];
  blockedDates?: string[];
  todayQueue: Booking[];
  upcoming: Booking[];
  calendarBookings?: Booking[];
  week: { date: string; count: number; blocked: boolean; isToday: boolean }[];
  activity?: {
    total: number;
    completed: number;
    pending: number;
    confirmed: number;
    cancelled: number;
    daily: { label: string; total: number; completed: number }[];
  };
  popular: { name: string; count: number; category: string }[];
  packages: { id: string; name: string; priceMinor: number; active: boolean }[];
  offers: { id: string; title: string; percentOff: number; active: boolean }[];
  staff: { id: string; name: string; designation: string | null; specialization: string; photoFileId?: string | null; active?: boolean }[];
  reviews: { id: string; rating: number; comment: string; author: string; createdAt?: string | Date }[];
  notifications: { id: string; type?: string; title: string; body: string; href?: string | null; readAt?: string | Date | null; createdAt?: string | Date }[];
  range?: string;
};

function istKey(date: Date | string): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date(date));
}

function addDaysIso(iso: string, delta: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + delta));
  return dt.toISOString().slice(0, 10);
}

function mondayOfIso(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const day = dt.getUTCDay();
  const offset = day === 0 ? -6 : 1 - day;
  dt.setUTCDate(dt.getUTCDate() + offset);
  return dt.toISOString().slice(0, 10);
}

function fmtDayLabel(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return {
    weekday: dt.toLocaleDateString("en-IN", { timeZone: "UTC", weekday: "short" }),
    dayNum: dt.toLocaleDateString("en-IN", { timeZone: "UTC", day: "numeric" }),
    monthShort: dt.toLocaleDateString("en-IN", { timeZone: "UTC", month: "short" }),
    full: dt.toLocaleDateString("en-IN", { timeZone: "UTC", weekday: "short", day: "numeric", month: "short" }),
    dayOfWeek: dt.getUTCDay(),
  };
}

function fmtTime(iso: string | Date) {
  return new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", hour: "numeric", minute: "2-digit" }).format(new Date(iso));
}

function durationMinutes(start: string | Date, end: string | Date) {
  return Math.max(15, Math.round((new Date(end).getTime() - new Date(start).getTime()) / 60_000));
}

export function GlowCommandCentre({ data: initialData }: { data: DashboardPayload }) {
  const router = useRouter();
  const pushToast = useToasts((s) => s.push);
  const [data, setData] = useState<DashboardPayload>(initialData);
  const [liveAccepting, setLiveAccepting] = useState(initialData.salon.acceptingBookings);
  const [range, setRange] = useState<string>(initialData.range || "30D");
  const [rangeBusy, setRangeBusy] = useState(false);
  const [bookingBusy, setBookingBusy] = useState<string | null>(null);

  const todayIso = useMemo(() => istKey(new Date()), []);
  const [weekAnchor, setWeekAnchor] = useState<string>(() => mondayOfIso(todayIso));
  const [selectedIso, setSelectedIso] = useState<string>(todayIso);

  useEffect(() => {
    setLiveAccepting(data.salon.acceptingBookings);
  }, [data.salon.acceptingBookings]);

  useEffect(() => {
    let ch: BroadcastChannel | null = null;
    try {
      if (typeof BroadcastChannel !== "undefined") {
        ch = new BroadcastChannel(GLOW_AVAILABILITY_CHANNEL);
        ch.onmessage = (event) => {
          if (typeof event.data?.accepting === "boolean") setLiveAccepting(event.data.accepting);
        };
      }
    } catch {
      // ignore
    }
    return () => ch?.close();
  }, []);

  const greeting = useMemo(() => {
    const hour = new Date().getHours();
    return hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  }, []);

  const formattedToday = useMemo(
    () => new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "short", year: "numeric" }),
    [],
  );

  const independent = data.salon.providerType === "INDEPENDENT";
  const avatarId = data.salon.photoFileId || data.salon.logoFileId;
  const [coverFailed, setCoverFailed] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);
  const initials =
    data.salon.name
      .split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase())
      .join("") || "GS";

  async function switchRange(nextRange: string) {
    if (rangeBusy || nextRange === range) return;
    setRangeBusy(true);
    try {
      const fresh = await api<Omit<DashboardPayload, "ownerName" | "percent">>(`/api/glow/provider/dashboard?range=${nextRange}`);
      setData((prev) => ({ ...fresh, ownerName: prev.ownerName, percent: prev.percent }));
      setRange(nextRange);
    } catch (err) {
      pushToast(err instanceof Error ? err.message : "Could not load range metrics.", "err");
    } finally {
      setRangeBusy(false);
    }
  }

  async function handleBookingAction(bookingId: string, action: "CONFIRM" | "COMPLETE") {
    setBookingBusy(bookingId);
    try {
      await api(`/api/glow/provider/appointments/${bookingId}`, {
        method: "POST",
        body: JSON.stringify({ action }),
      });
      pushToast(action === "CONFIRM" ? "Appointment confirmed." : "Appointment marked completed.", "ok");
      const fresh = await api<Omit<DashboardPayload, "ownerName" | "percent">>(`/api/glow/provider/dashboard?range=${range}`);
      setData((prev) => ({ ...fresh, ownerName: prev.ownerName, percent: prev.percent }));
      router.refresh();
    } catch (err) {
      pushToast(err instanceof Error ? err.message : "Could not update appointment.", "err");
    } finally {
      setBookingBusy(null);
    }
  }

  // Weekly Calendar 7-day strip
  const blockedSet = useMemo(() => new Set((data.blockedDates || []).map((d) => istKey(d))), [data.blockedDates]);
  const workingDayMap = useMemo(() => new Map((data.workingDays || []).map((d) => [d.day, d.enabled])), [data.workingDays]);
  const calBookings = data.calendarBookings || data.todayQueue;

  const weekDays = useMemo(() => {
    return Array.from({ length: 7 }, (_, i) => {
      const iso = addDaysIso(weekAnchor, i);
      const meta = fmtDayLabel(iso);
      const dayBookings = calBookings.filter((b) => istKey(b.startsAt) === iso);
      const working = workingDayMap.has(meta.dayOfWeek) ? Boolean(workingDayMap.get(meta.dayOfWeek)) : true;
      return {
        iso,
        ...meta,
        count: dayBookings.length,
        bookings: dayBookings,
        blocked: blockedSet.has(iso),
        working,
        isToday: iso === todayIso,
      };
    });
  }, [weekAnchor, calBookings, workingDayMap, blockedSet, todayIso]);

  const selectedDayObj = weekDays.find((d) => d.iso === selectedIso) || weekDays[0];
  const weekRangeLabel = `${weekDays[0].dayNum} ${weekDays[0].monthShort} – ${weekDays[6].dayNum} ${weekDays[6].monthShort}`;

  // Setup Checklist (only shown when incomplete tasks remain)
  const setupItems = [
    { key: "profile", label: "Complete Professional Profile", done: data.percent >= 100, href: "/salons/profile-completion" },
    { key: "service", label: "Publish Your First Service", done: Boolean(data.setupProgress?.hasService || data.metrics.activeServices > 0), href: "/salons/services" },
    { key: "hours", label: "Configure Working Hours", done: Boolean(data.setupProgress?.hasHours), href: "/salons/availability" },
    ...(!independent
      ? [{ key: "staff", label: "Add Staff or Stylists", done: Boolean(data.setupProgress?.hasStaff || data.metrics.staff > 0), href: "/salons/staff" }]
      : []),
    { key: "promo", label: "Create a Package or Offer", done: Boolean(data.setupProgress?.hasPackageOrOffer || data.packages.length > 0 || data.offers.length > 0), href: "/salons/packages" },
  ];
  const setupDoneCount = setupItems.filter((s) => s.done).length;
  const showSetupCard = setupDoneCount < setupItems.length;

  const maxPop = Math.max(1, ...data.popular.map((p) => p.count));
  const activity = data.activity || { total: 0, completed: data.metrics.completed, pending: data.metrics.pending, confirmed: data.metrics.upcoming, cancelled: 0, daily: [] };
  const maxDaily = Math.max(1, ...activity.daily.map((d) => d.total));

  return (
    <div className="min-w-0 space-y-6 pb-8">
      {/* SECTION 1: Compact Premium Welcome Hero */}
      <section className="relative overflow-hidden rounded-3xl border border-[#fecdd3] bg-white shadow-xs">
        {data.salon.coverFileId && !coverFailed ? (
          <div className="relative h-24 w-full overflow-hidden">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={`/api/files/${data.salon.coverFileId}`}
              alt=""
              onError={() => setCoverFailed(true)}
              className="h-full w-full object-cover opacity-85"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-white via-white/40 to-transparent" />
          </div>
        ) : (
          <div className="h-3 w-full bg-gradient-to-r from-[#f43f5e] via-[#fb7185] to-[#fda4af]" />
        )}

        <div className={`px-5 pb-5 sm:px-6 ${data.salon.coverFileId && !coverFailed ? "-mt-8 relative" : "pt-5"}`}>
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex min-w-0 items-start gap-4">
              <div className="grid h-16 w-16 shrink-0 place-items-center overflow-hidden rounded-2xl border-2 border-white bg-[#fff1f2] text-lg font-black text-[#e11d48] shadow-sm sm:h-18 sm:w-18">
                {avatarId && !avatarFailed ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={`/api/files/${avatarId}`}
                    alt={data.salon.name}
                    onError={() => setAvatarFailed(true)}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  initials
                )}
              </div>

              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
                    <ShieldCheck className="h-3 w-3" />
                    Verified Provider
                  </span>
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
                      liveAccepting
                        ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                        : "border-[#e2e8f0] bg-slate-100 text-[#475569]"
                    }`}
                  >
                    <span className={`h-1.5 w-1.5 rounded-full ${liveAccepting ? "bg-emerald-500" : "bg-[#94a3b8]"}`} />
                    {liveAccepting ? "Accepting Bookings" : "Bookings Paused"}
                  </span>
                  <span className="rounded-full border border-[#fecdd3] bg-[#fff1f2] px-2.5 py-0.5 text-[11px] font-bold text-[#e11d48]">
                    Profile {data.percent}%
                  </span>
                </div>

                <h1 className="text-xl font-black tracking-tight text-[#0f172a] sm:text-2xl [overflow-wrap:anywhere]">
                  Glow Space Business Command Centre
                </h1>
                <p className="text-xs text-[#475569] sm:text-sm">
                  {greeting}, <strong className="text-[#0f172a]">{data.ownerName}</strong> · {data.salon.name} (
                  {data.salon.designation || (independent ? "Independent Stylist" : "Salon Owner")})
                </p>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#64748b]">
                  <span className="inline-flex items-center gap-1">
                    <Sparkles className="h-3.5 w-3.5 text-[#e11d48]" />
                    {data.salon.primarySpecialization || "Beauty & Wellness"}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5 text-[#e11d48]" />
                    {data.salon.city || "Location set"}
                  </span>
                  <span>{formattedToday}</span>
                </div>
              </div>
            </div>

            {/* Compact Primary Quick Actions */}
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <Link
                href="/salons/appointments"
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#f43f5e] px-3.5 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-[#e11d48]"
              >
                <CalendarCheck className="h-3.5 w-3.5" />
                <span>Manage Appointments</span>
              </Link>
              <Link
                href="/salons/services"
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#fecdd3] bg-[#fff1f2] px-3.5 py-2 text-xs font-bold text-[#e11d48] transition hover:bg-[#ffe4e6]"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add Service</span>
              </Link>
              <Link
                href="/salons/availability"
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#e2e8f0] bg-white px-3 py-2 text-xs font-bold text-[#334155] hover:bg-slate-50"
              >
                <Clock className="h-3.5 w-3.5" />
                <span>Availability</span>
              </Link>
              <Link
                href="/salons/profile"
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#e2e8f0] bg-white px-3 py-2 text-xs font-bold text-[#334155] hover:bg-slate-50"
              >
                <span>My Profile</span>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 2: 8 Business KPI Cards + Conditional Setup Checklist */}
      <section className="space-y-4">
        <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
          <KpiCard
            href="/salons/appointments"
            label="Today's Appointments"
            value={data.metrics.today}
            hint="Active bookings scheduled today"
            icon={<CalendarCheck className="h-4 w-4" />}
            accent="rose"
          />
          <KpiCard
            href="/salons/appointments"
            label="Upcoming Appointments"
            value={data.metrics.upcoming}
            hint="Pending & confirmed ahead"
            icon={<Calendar className="h-4 w-4" />}
            accent="navy"
          />
          <KpiCard
            href="/salons/appointments?status=PENDING"
            label="Pending Requests"
            value={data.metrics.pending}
            hint="Awaiting your confirmation"
            icon={<Clock className="h-4 w-4" />}
            accent="amber"
          />
          <KpiCard
            href="/salons/appointments?status=COMPLETED"
            label="Completed Services"
            value={data.metrics.completed}
            hint="Successfully fulfilled visits"
            icon={<CheckCircle2 className="h-4 w-4" />}
            accent="emerald"
          />
          <KpiCard
            href="/salons/services"
            label="Active Services"
            value={data.metrics.activeServices}
            hint="Live in client marketplace"
            icon={<Scissors className="h-4 w-4" />}
            accent="rose"
          />
          <KpiCard
            href="/salons/customers"
            label="Total Customers"
            value={data.metrics.customers}
            hint="Unique clients served"
            icon={<Users className="h-4 w-4" />}
            accent="navy"
          />
          <KpiCard
            href="/salons/earnings"
            label="Net Earnings (Sandbox)"
            value={formatPaise(data.metrics.netMinor)}
            hint={`Gross ${formatPaise(data.metrics.grossMinor)} · Payout deferred`}
            icon={<IndianRupee className="h-4 w-4" />}
            accent="emerald"
          />
          <KpiCard
            href="/salons/reviews"
            label="Average Rating"
            value={data.metrics.ratingAverage !== null ? `${data.metrics.ratingAverage} ★` : "—"}
            hint={data.metrics.ratingCount ? `${data.metrics.ratingCount} verified reviews` : "No reviews yet"}
            icon={<Star className="h-4 w-4" />}
            accent="amber"
          />
        </div>

        {showSetupCard ? (
          <div className="rounded-2xl border border-[#fecdd3] bg-[#fff1f2]/60 p-4 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div>
                <h2 className="text-sm font-black text-[#0f172a]">Business Setup Checklist</h2>
                <p className="text-xs text-[#64748b]">Complete remaining onboarding steps to maximize client bookings ({setupDoneCount}/{setupItems.length} complete).</p>
              </div>
              <span className="rounded-full bg-white px-2.5 py-0.5 text-xs font-black text-[#e11d48] border border-[#fecdd3]">
                {Math.round((setupDoneCount / setupItems.length) * 100)}%
              </span>
            </div>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
              {setupItems.map((item) => (
                <Link
                  key={item.key}
                  href={item.href}
                  className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-bold transition ${
                    item.done
                      ? "border-emerald-200 bg-white text-emerald-700"
                      : "border-[#fecdd3] bg-white text-[#0f172a] hover:border-[#f43f5e] hover:text-[#e11d48]"
                  }`}
                >
                  <CheckCircle2 className={`h-4 w-4 shrink-0 ${item.done ? "text-emerald-600" : "text-[#cbd5e1]"}`} />
                  <span className="truncate">{item.label}</span>
                </Link>
              ))}
            </div>
          </div>
        ) : null}
      </section>

      {/* SECTION 3: Today's Appointment Queue + Interactive Weekly Business Calendar */}
      <section className="grid items-start gap-5 lg:grid-cols-12">
        {/* Today's Queue (7 cols) */}
        <div className="rounded-2xl border border-[#e2e8f0] bg-white p-5 shadow-xs lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-black text-[#0f172a]">Today&apos;s Appointment Queue</h2>
              <p className="text-xs text-[#64748b]">{data.todayQueue.length} scheduled for today</p>
            </div>
            <Link href="/salons/appointments" className="text-xs font-bold text-[#e11d48] hover:underline">
              View All Appointments
            </Link>
          </div>

          {data.todayQueue.length === 0 ? (
            <CompactEmpty
              icon={<CalendarCheck className="h-5 w-5" />}
              title="No appointments scheduled today"
              description="New client bookings for today will appear here with instant confirmation controls."
            />
          ) : (
            <div className="space-y-2.5">
              {data.todayQueue.map((b) => (
                <div key={b.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#e2e8f0] bg-[#f8fafc] p-3 text-xs">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#fecdd3] bg-[#fff1f2] font-black text-[#e11d48]">
                      {b.memberName.slice(0, 2).toUpperCase()}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate font-bold text-[#0f172a]">
                        {fmtTime(b.startsAt)} · {b.memberName}
                      </p>
                      <p className="truncate text-[11px] text-[#64748b]">
                        {b.serviceName} · {durationMinutes(b.startsAt, b.endsAt)} min
                        {b.stylistName ? ` · ${b.stylistName}` : ""}
                        {b.mode ? ` · ${b.mode.replaceAll("_", " ")}` : ""}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <StatusPill label={b.status} tone={b.status === "CONFIRMED" || b.status === "COMPLETED" ? "emerald" : "amber"} />
                    <StatusPill label={b.paymentStatus} tone={b.paymentStatus === "PAID" ? "emerald" : "slate"} />
                    {b.status === "PENDING" ? (
                      <button
                        type="button"
                        disabled={bookingBusy === b.id}
                        onClick={() => void handleBookingAction(b.id, "CONFIRM")}
                        className="rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                      >
                        Confirm
                      </button>
                    ) : null}
                    <Link href="/salons/appointments" className="rounded-lg border border-[#e2e8f0] bg-white px-2.5 py-1 text-[11px] font-bold text-[#0f172a] hover:bg-slate-50">
                      Details
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Interactive Weekly Calendar (5 cols) */}
        <div className="rounded-2xl border border-[#e2e8f0] bg-white p-5 shadow-xs lg:col-span-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-black text-[#0f172a]">Weekly Business Calendar</h2>
              <p className="text-xs text-[#64748b]">{weekRangeLabel}</p>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                aria-label="Previous week"
                onClick={() => setWeekAnchor((w) => addDaysIso(w, -7))}
                className="rounded-lg border border-[#e2e8f0] p-1.5 text-[#334155] hover:bg-slate-50"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setWeekAnchor(mondayOfIso(todayIso));
                  setSelectedIso(todayIso);
                }}
                className="rounded-lg border border-[#e2e8f0] px-2.5 py-1 text-[11px] font-bold text-[#0f172a] hover:bg-slate-50"
              >
                Today
              </button>
              <button
                type="button"
                aria-label="Next week"
                onClick={() => setWeekAnchor((w) => addDaysIso(w, 7))}
                className="rounded-lg border border-[#e2e8f0] p-1.5 text-[#334155] hover:bg-slate-50"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1.5">
            {weekDays.map((day) => {
              const active = day.iso === selectedIso;
              return (
                <button
                  key={day.iso}
                  type="button"
                  onClick={() => setSelectedIso(day.iso)}
                  className={`flex flex-col items-center rounded-xl border py-2 px-1 text-center transition ${
                    active
                      ? "border-[#f43f5e] bg-[#f43f5e] text-white shadow-xs"
                      : day.blocked
                        ? "border-amber-200 bg-amber-50 text-amber-800"
                        : !day.working
                          ? "border-[#e2e8f0] bg-slate-100 text-[#94a3b8]"
                          : day.isToday
                            ? "border-[#fecdd3] bg-[#fff1f2] text-[#e11d48]"
                            : "border-[#e2e8f0] bg-[#f8fafc] text-[#0f172a] hover:border-[#fecdd3]"
                  }`}
                >
                  <span className="text-[10px] font-bold uppercase">{day.weekday}</span>
                  <span className="mt-0.5 text-sm font-black">{day.dayNum}</span>
                  <span className={`mt-1 rounded-full px-1.5 text-[10px] font-bold ${active ? "bg-white/20 text-white" : "bg-white text-[#334155]"}`}>
                    {day.blocked ? "Off" : day.count}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="rounded-xl border border-[#f1f5f9] bg-[#f8fafc] p-3 text-xs space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-bold text-[#0f172a]">{selectedDayObj.full}</span>
              <span className="text-[11px] font-semibold text-[#64748b]">
                {selectedDayObj.blocked ? "Blocked holiday" : !selectedDayObj.working ? "Closed day" : `${selectedDayObj.count} bookings`}
              </span>
            </div>
            {selectedDayObj.bookings.length > 0 ? (
              <div className="space-y-1.5">
                {selectedDayObj.bookings.slice(0, 3).map((b) => (
                  <div key={b.id} className="flex items-center justify-between rounded-lg bg-white px-2.5 py-1.5 border border-[#e2e8f0]">
                    <span className="truncate font-semibold text-[#0f172a]">
                      {fmtTime(b.startsAt)} · {b.memberName}
                    </span>
                    <span className="text-[11px] text-[#64748b]">{b.serviceName}</span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-[11px] text-[#64748b]">No appointments on this date.</p>
            )}
          </div>

          <div className="flex justify-end">
            <Link href="/salons/calendar" className="text-xs font-bold text-[#e11d48] hover:underline">
              View Full Calendar →
            </Link>
          </div>
        </div>
      </section>

      {/* SECTION 4: Appointment Activity Analytics + Revenue & Earnings Overview */}
      <section className="grid items-start gap-5 lg:grid-cols-2">
        {/* Appointment Activity */}
        <div className="rounded-2xl border border-[#e2e8f0] bg-white p-5 shadow-xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-black text-[#0f172a]">Appointment Activity</h2>
              <p className="text-xs text-[#64748b]">Booking volume and status breakdown</p>
            </div>
            <div className="flex items-center gap-1 rounded-xl bg-[#f8fafc] p-1 border border-[#e2e8f0]">
              {[
                { key: "7D", label: "7 Days" },
                { key: "30D", label: "30 Days" },
                { key: "MONTH", label: "This Month" },
              ].map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  disabled={rangeBusy}
                  onClick={() => void switchRange(opt.key)}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                    range === opt.key ? "bg-[#f43f5e] text-white" : "text-[#475569] hover:text-[#0f172a]"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-4 gap-2 text-center text-xs">
            <MiniStat label="Total" value={activity.total} />
            <MiniStat label="Completed" value={activity.completed} tone="emerald" />
            <MiniStat label="Pending" value={activity.pending} tone="amber" />
            <MiniStat label="Cancelled" value={activity.cancelled} tone="rose" />
          </div>

          {activity.daily.length > 0 ? (
            <div className="flex h-28 items-end gap-2 rounded-xl border border-[#f1f5f9] bg-[#f8fafc] px-3 pt-4 pb-2">
              {activity.daily.map((d) => {
                const h = Math.max(12, Math.round((d.total / maxDaily) * 100));
                return (
                  <div key={d.label} className="flex flex-1 flex-col items-center gap-1">
                    <div
                      title={`${d.label}: ${d.total} bookings (${d.completed} completed)`}
                      className="w-full max-w-[26px] rounded-t-md bg-[#f43f5e]"
                      style={{ height: `${h}%` }}
                    />
                    <span className="truncate text-[9px] font-semibold text-[#64748b]">{d.label}</span>
                  </div>
                );
              })}
            </div>
          ) : (
            <CompactEmpty
              icon={<Activity className="h-5 w-5" />}
              title="No booking activity in this period"
              description="Appointment trends appear here once clients book services."
            />
          )}
        </div>

        {/* Revenue & Earnings Overview */}
        <div className="rounded-2xl border border-[#e2e8f0] bg-white p-5 shadow-xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-black text-[#0f172a]">Revenue &amp; Earnings Overview</h2>
              <p className="text-xs text-[#64748b]">Snapshotted at checkout · Sandbox payment records</p>
            </div>
            <Link href="/salons/earnings" className="text-xs font-bold text-[#e11d48] hover:underline">
              View Earnings →
            </Link>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-[#f1f5f9] bg-[#f8fafc] p-3">
              <p className="text-[10px] font-bold text-[#64748b] uppercase">Gross Recorded</p>
              <p className="mt-1 text-base font-black text-[#0f172a]">{formatPaise(data.metrics.grossMinor)}</p>
            </div>
            <div className="rounded-xl border border-[#f1f5f9] bg-[#f8fafc] p-3">
              <p className="text-[10px] font-bold text-[#64748b] uppercase">Platform Fee</p>
              <p className="mt-1 text-base font-black text-[#e11d48]">{formatPaise(data.metrics.commissionMinor)}</p>
            </div>
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 col-span-2 sm:col-span-1">
              <p className="text-[10px] font-bold text-emerald-700 uppercase">Provider Net</p>
              <p className="mt-1 text-base font-black text-emerald-700">{formatPaise(data.metrics.netMinor)}</p>
            </div>
          </div>

          {data.metrics.grossMinor === 0 ? (
            <CompactEmpty
              icon={<Wallet className="h-5 w-5" />}
              title="No recorded earnings in this period"
              description="Paid booking orders and commission snapshots will summarize here."
            />
          ) : (
            <div className="rounded-xl border border-[#e2e8f0] bg-[#f8fafc] p-3 text-xs text-[#475569]">
              Pending checkout payments: <strong className="text-[#0f172a]">{formatPaise(data.metrics.pendingAmountMinor || 0)}</strong> · Refunds:{" "}
              <strong className="text-[#0f172a]">{formatPaise(data.metrics.refundedMinor || 0)}</strong> · Bank settlements are deferred until payout activation.
            </div>
          )}
        </div>
      </section>

      {/* SECTION 5: Upcoming Appointments + Service Performance + Packages & Offers */}
      <section className="grid items-start gap-5 lg:grid-cols-3">
        {/* Upcoming Appointments */}
        <div className="rounded-2xl border border-[#e2e8f0] bg-white p-5 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-black text-[#0f172a]">Upcoming Appointments</h2>
            <Link href="/salons/appointments" className="text-xs font-bold text-[#e11d48] hover:underline">
              View All
            </Link>
          </div>
          {data.upcoming.length === 0 ? (
            <CompactEmpty
              icon={<Calendar className="h-4 w-4" />}
              title="No upcoming bookings"
              description="Future confirmed or pending bookings beyond today appear here."
            />
          ) : (
            <div className="space-y-2">
              {data.upcoming.map((b) => (
                <div key={b.id} className="rounded-xl border border-[#e2e8f0] bg-[#f8fafc] p-3 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate font-bold text-[#0f172a]">{b.memberName}</span>
                    <StatusPill label={b.status} tone={b.status === "CONFIRMED" ? "emerald" : "amber"} />
                  </div>
                  <p className="mt-0.5 truncate text-[11px] text-[#64748b]">
                    {b.serviceName} · {formatWhen(b.startsAt)}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Service Performance */}
        <div className="rounded-2xl border border-[#e2e8f0] bg-white p-5 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-black text-[#0f172a]">Service Performance</h2>
            <Link href="/salons/services" className="text-xs font-bold text-[#e11d48] hover:underline">
              Manage Services
            </Link>
          </div>
          {data.popular.length === 0 ? (
            <CompactEmpty
              icon={<Scissors className="h-4 w-4" />}
              title={data.metrics.activeServices > 0 ? "No completed service bookings yet" : "Publish your first service"}
              description={
                data.metrics.activeServices > 0
                  ? `${data.metrics.activeServices} active services ready for client bookings.`
                  : "Create beauty services with pricing and duration to start accepting bookings."
              }
              ctaLabel="Manage Services"
              ctaHref="/salons/services"
            />
          ) : (
            <div className="space-y-2.5">
              {data.popular.map((svc) => (
                <div key={svc.name} className="space-y-1 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate font-bold text-[#0f172a]">{svc.name}</span>
                    <span className="font-black text-[#e11d48]">{svc.count} bookings</span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-slate-100">
                    <div className="h-full rounded-full bg-[#f43f5e]" style={{ width: `${Math.round((svc.count / maxPop) * 100)}%` }} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Packages & Offers */}
        <div className="rounded-2xl border border-[#e2e8f0] bg-white p-5 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-black text-[#0f172a]">Packages &amp; Offers</h2>
            <Link href="/salons/packages" className="text-xs font-bold text-[#e11d48] hover:underline">
              Manage
            </Link>
          </div>
          {data.packages.length === 0 && data.offers.length === 0 ? (
            <CompactEmpty
              icon={<Gift className="h-4 w-4" />}
              title="No active packages or offers"
              description="Bundle services or publish seasonal offers to grow repeat bookings."
              ctaLabel="Create Package / Offer"
              ctaHref="/salons/packages"
            />
          ) : (
            <div className="space-y-2 text-xs">
              {data.packages.map((p) => (
                <div key={p.id} className="flex items-center justify-between rounded-xl border border-[#e2e8f0] bg-[#f8fafc] px-3 py-2">
                  <span className="truncate font-bold text-[#0f172a]">{p.name}</span>
                  <span className="font-black text-[#e11d48]">{formatPaise(p.priceMinor)}</span>
                </div>
              ))}
              {data.offers.map((o) => (
                <div key={o.id} className="flex items-center justify-between rounded-xl border border-[#fecdd3] bg-[#fff1f2]/60 px-3 py-2">
                  <span className="truncate font-bold text-[#0f172a]">{o.title}</span>
                  <span className="font-black text-[#e11d48]">{o.percentOff}% OFF</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* SECTION 6: Staff (Salons only) + Customer Insights + Recent Reviews + Recent Notifications */}
      <section className={`grid items-start gap-5 ${independent ? "lg:grid-cols-3" : "lg:grid-cols-2 xl:grid-cols-4"}`}>
        {!independent ? (
          <div className="rounded-2xl border border-[#e2e8f0] bg-white p-5 shadow-xs space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-black text-[#0f172a]">Staff &amp; Stylists</h2>
              <Link href="/salons/staff" className="text-xs font-bold text-[#e11d48] hover:underline">
                Directory
              </Link>
            </div>
            {data.staff.length === 0 ? (
              <CompactEmpty
                icon={<UserCheck className="h-4 w-4" />}
                title="No team stylists added"
                description="Add salon stylists to assign appointments and track availability."
                ctaLabel="Add Staff Member"
                ctaHref="/salons/staff"
              />
            ) : (
              <div className="space-y-2 text-xs">
                {data.staff.map((s) => (
                  <div key={s.id} className="flex items-center justify-between gap-2 rounded-xl border border-[#e2e8f0] bg-[#f8fafc] px-3 py-2">
                    <div className="min-w-0">
                      <p className="truncate font-bold text-[#0f172a]">{s.name}</p>
                      <p className="truncate text-[11px] text-[#64748b]">{s.designation || s.specialization}</p>
                    </div>
                    <StatusPill label="Active" tone="emerald" />
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : null}

        {/* Customer Insights */}
        <div className="rounded-2xl border border-[#e2e8f0] bg-white p-5 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-black text-[#0f172a]">Customer Insights</h2>
            <Link href="/salons/customers" className="text-xs font-bold text-[#e11d48] hover:underline">
              View Customers
            </Link>
          </div>
          <div className="grid grid-cols-3 gap-2 text-center text-xs">
            <MiniStat label="Unique" value={data.customerInsights?.totalUnique ?? data.metrics.customers} />
            <MiniStat label="New" value={data.customerInsights?.newInPeriod ?? 0} tone="emerald" />
            <MiniStat label="Returning" value={data.customerInsights?.returning ?? 0} />
          </div>
          {data.metrics.customers === 0 ? (
            <CompactEmpty
              icon={<Users className="h-4 w-4" />}
              title="No customers yet"
              description="Clients who book your services appear in your customer directory."
            />
          ) : null}
        </div>

        {/* Recent Reviews */}
        <div className="rounded-2xl border border-[#e2e8f0] bg-white p-5 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-black text-[#0f172a]">Recent Reviews</h2>
            <Link href="/salons/reviews" className="text-xs font-bold text-[#e11d48] hover:underline">
              View All
            </Link>
          </div>
          {data.reviews.length === 0 ? (
            <CompactEmpty
              icon={<Star className="h-4 w-4" />}
              title="No reviews yet"
              description="Verified customer ratings appear after completed appointments."
            />
          ) : (
            <div className="space-y-2 text-xs">
              {data.reviews.map((r) => (
                <div key={r.id} className="rounded-xl border border-[#e2e8f0] bg-[#f8fafc] p-2.5">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-[#0f172a]">{r.author}</span>
                    <span className="font-black text-amber-600">★ {r.rating}.0</span>
                  </div>
                  <p className="mt-1 line-clamp-2 text-[11px] text-[#475569]">{r.comment}</p>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Recent Notifications */}
        <div className="rounded-2xl border border-[#e2e8f0] bg-white p-5 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-black text-[#0f172a]">Recent Notifications</h2>
            <Link href="/salons/notifications" className="text-xs font-bold text-[#e11d48] hover:underline">
              View All
            </Link>
          </div>
          {data.notifications.length === 0 ? (
            <CompactEmpty
              icon={<Bell className="h-4 w-4" />}
              title="All caught up"
              description="Booking alerts, payment updates, and verification notices appear here."
            />
          ) : (
            <div className="space-y-2 text-xs">
              {data.notifications.map((n) => (
                <Link
                  key={n.id}
                  href={n.href || "/salons/notifications"}
                  className={`block rounded-xl border p-2.5 transition hover:border-[#fecdd3] ${
                    n.readAt ? "border-[#e2e8f0] bg-[#f8fafc]" : "border-[#fecdd3] bg-[#fff1f2]/50"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate font-bold text-[#0f172a]">{n.title}</span>
                    {!n.readAt ? <span className="h-2 w-2 shrink-0 rounded-full bg-[#f43f5e]" /> : null}
                  </div>
                  <p className="mt-0.5 line-clamp-2 text-[11px] text-[#64748b]">{n.body}</p>
                  {n.createdAt ? <p className="mt-1 text-[10px] text-[#94a3b8]">{formatWhen(n.createdAt)}</p> : null}
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

function KpiCard({
  href,
  label,
  value,
  hint,
  icon,
  accent,
}: {
  href: string;
  label: string;
  value: string | number;
  hint: string;
  icon: ReactNode;
  accent: "rose" | "navy" | "amber" | "emerald";
}) {
  const badgeCls =
    accent === "emerald"
      ? "border-emerald-200 bg-emerald-50 text-emerald-700"
      : accent === "amber"
        ? "border-amber-200 bg-amber-50 text-amber-700"
        : accent === "navy"
          ? "border-[#e2e8f0] bg-slate-100 text-[#0f172a]"
          : "border-[#fecdd3] bg-[#fff1f2] text-[#e11d48]";
  return (
    <Link
      href={href}
      className="group rounded-2xl border border-[#e2e8f0] bg-white p-4 shadow-xs transition hover:border-[#fecdd3] hover:shadow-sm"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[11px] font-bold tracking-wider text-[#64748b] uppercase">{label}</p>
          <p className="mt-1.5 text-2xl font-black tracking-tight text-[#0f172a]">{value}</p>
          <p className="mt-1 truncate text-xs text-[#64748b]">{hint}</p>
        </div>
        <span className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border ${badgeCls}`}>{icon}</span>
      </div>
    </Link>
  );
}

function MiniStat({ label, value, tone }: { label: string; value: number; tone?: "emerald" | "amber" | "rose" }) {
  const color =
    tone === "emerald" ? "text-emerald-700" : tone === "amber" ? "text-amber-700" : tone === "rose" ? "text-rose-700" : "text-[#0f172a]";
  return (
    <div className="rounded-xl border border-[#e2e8f0] bg-[#f8fafc] p-2.5">
      <p className="text-[10px] font-bold text-[#64748b] uppercase">{label}</p>
      <p className={`mt-0.5 text-base font-black ${color}`}>{value}</p>
    </div>
  );
}

function StatusPill({ label, tone }: { label: string; tone: "emerald" | "amber" | "slate" }) {
  const cls =
    tone === "emerald"
      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
      : tone === "amber"
        ? "bg-amber-50 text-amber-800 border-amber-200"
        : "bg-slate-100 text-[#475569] border-[#e2e8f0]";
  return <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${cls}`}>{label}</span>;
}

function CompactEmpty({
  icon,
  title,
  description,
  ctaLabel,
  ctaHref,
}: {
  icon: ReactNode;
  title: string;
  description: string;
  ctaLabel?: string;
  ctaHref?: string;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-[#e2e8f0] bg-[#f8fafc] px-4 py-6 text-center">
      <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#fecdd3] bg-[#fff1f2] text-[#e11d48]">
        {icon}
      </span>
      <p className="mt-2.5 text-xs font-extrabold text-[#0f172a]">{title}</p>
      <p className="mt-1 max-w-xs text-[11px] leading-relaxed text-[#64748b]">{description}</p>
      {ctaLabel && ctaHref ? (
        <Link
          href={ctaHref}
          className="mt-3 inline-flex items-center gap-1 rounded-lg bg-[#f43f5e] px-3 py-1.5 text-[11px] font-bold text-white hover:bg-[#e11d48]"
        >
          <span>{ctaLabel}</span>
          <ArrowRight className="h-3 w-3" />
        </Link>
      ) : null}
    </div>
  );
}
