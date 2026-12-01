"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Activity,
  ArrowRight,
  CalendarCheck,
  CalendarClock,
  CheckCircle2,
  Clock,
  CreditCard,
  ShieldAlert,
  Star,
  Stethoscope,
  TrendingUp,
  UserCheck,
  Users,
  XCircle,
} from "lucide-react";
import { api, ApiClientError } from "@/lib/api-client";
import {
  assertDoctorOverviewPayload,
  describeAppointmentStatus,
  describeConsultationMode,
  describeDoctorVerificationStatus,
  type DoctorOverviewPayload,
} from "@/lib/doctor-admin";
import { formatPaise } from "@/lib/money";
import { formatWhen } from "@/lib/time";
import {
  AdminPaginationBar,
  RefreshActionButton,
  StaleDataAlert,
  TonePill,
} from "@/components/admin/admin-ops-shared";
import {
  AppointmentStatusBadge,
  DoctorEmptyState,
  DoctorVerificationBadge,
} from "@/components/admin/doctors/doctor-shared-ui";
import { useToasts } from "@/components/ui/toast";

const RANGE_OPTIONS = [
  { key: "all", label: "All Time" },
  { key: "today", label: "Today" },
  { key: "7d", label: "7 Days" },
  { key: "30d", label: "30 Days" },
  { key: "month", label: "This Month" },
] as const;

function buildConicGradient(items: DoctorOverviewPayload["verificationDistribution"]): string {
  const total = items.reduce((s, i) => s + i.count, 0);
  if (total === 0) return "conic-gradient(#e2e8f0 0deg 360deg)";
  let current = 0;
  const stops: string[] = [];
  for (const item of items) {
    if (item.count <= 0) continue;
    const slice = (item.count / total) * 360;
    stops.push(`${item.color} ${current.toFixed(1)}deg ${(current + slice).toFixed(1)}deg`);
    current += slice;
  }
  return `conic-gradient(${stops.join(", ")})`;
}

export function DoctorOverviewClient({
  initialData,
}: {
  initialData: DoctorOverviewPayload;
}) {
  const router = useRouter();
  const pushToast = useToasts((s) => s.push);
  const [data, setData] = useState<DoctorOverviewPayload>(initialData);
  const [range, setRange] = useState<string>(initialData.range || "all");
  const [customFrom, setCustomFrom] = useState("");
  const [customTo, setCustomTo] = useState("");
  const [loading, setLoading] = useState(false);
  const [syncError, setSyncError] = useState<{ message: string; status?: number } | null>(null);

  const reqSeqRef = useRef(0);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => () => abortRef.current?.abort(), []);

  async function refreshOverview(nextRange = range, sDate = customFrom, eDate = customTo) {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const seq = ++reqSeqRef.current;

    setLoading(true);
    setSyncError(null);
    const params = new URLSearchParams({ range: nextRange });
    if (nextRange === "custom" && sDate) params.set("startDate", sDate);
    if (nextRange === "custom" && eDate) params.set("endDate", eDate);

    try {
      const raw = await api<DoctorOverviewPayload>(`/api/admin/doctors/overview?${params.toString()}`, {
        cache: "no-store",
        signal: controller.signal,
      });
      if (seq !== reqSeqRef.current) return;
      const validated = assertDoctorOverviewPayload(raw);
      setData(validated);
      setRange(nextRange);
    } catch (err) {
      if ((err as Error)?.name === "AbortError" || seq !== reqSeqRef.current) return;
      const msg = err instanceof Error ? err.message : "Failed to refresh Doctor overview.";
      const status = err instanceof ApiClientError ? err.status : undefined;
      setSyncError({ message: msg, status });
      pushToast(msg, "err");
    } finally {
      if (seq === reqSeqRef.current) setLoading(false);
    }
  }

  const vc = data.verificationCounts;
  const cs = data.consultationStats;
  const fin = data.financialSummary;
  const distSum = data.verificationDistribution.reduce((s, d) => s + d.count, 0);
  const maxSeriesVal = Math.max(1, ...data.activitySeries.map((a) => a.total));

  const pipelineCards = [
    {
      label: "Registered Doctors",
      value: vc.registeredTotal,
      sub: `${vc.draftOrIncomplete} onboarding draft`,
      icon: Users,
      href: "/admin/verified-doctors",
      tone: "bg-slate-100 text-[var(--navy)]",
    },
    {
      label: "Verified Doctors",
      value: vc.verified,
      sub: "Live in patient directory",
      icon: UserCheck,
      href: "/admin/verified-doctors",
      tone: "bg-emerald-50 text-emerald-700",
    },
    {
      label: "Pending Applications",
      value: vc.pending,
      sub: "Awaiting credential review",
      icon: Clock,
      href: "/admin/pending-doctors",
      tone: "bg-amber-50 text-amber-700",
    },
    {
      label: "Changes Requested",
      value: vc.changesRequested,
      sub: "Returned for updates",
      icon: Activity,
      href: "/admin/changes-requested-doctors",
      tone: "bg-sky-50 text-sky-700",
    },
    {
      label: "Rejected",
      value: vc.rejected,
      sub: "Declined submissions",
      icon: XCircle,
      href: "/admin/rejected-doctors",
      tone: "bg-rose-50 text-rose-700",
    },
    {
      label: "Suspended",
      value: vc.suspended,
      sub: "Temporarily deactivated",
      icon: ShieldAlert,
      href: "/admin/suspended-doctors",
      tone: "bg-slate-200 text-slate-700",
    },
  ];

  void AdminPaginationBar;
  void describeAppointmentStatus;
  void describeDoctorVerificationStatus;

  return (
    <div className="space-y-6 pb-12">
      {/* 1. Healthcare Command Centre Header Banner */}
      <div className="fdf-animate-in relative overflow-hidden rounded-3xl border border-slate-200/80 bg-[var(--navy)] px-6 py-6 text-white shadow-sm">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-20"
          style={{
            backgroundImage: "radial-gradient(#FECDD3 1px, transparent 1px)",
            backgroundSize: "18px 18px",
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-12 -top-12 h-52 w-52 rounded-full bg-[#F43F5E]/25 blur-3xl"
        />

        <div className="relative z-10 flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-1.5 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-300">
              <Link href="/admin/dashboard" className="hover:text-white transition-colors">
                Admin Console
              </Link>
              <span>/</span>
              <span className="text-rose-300 font-semibold">Healthcare Administration · Women Doctors</span>
            </div>
            <h1 className="text-2xl font-black tracking-tight text-white sm:text-3xl flex items-center gap-2.5">
              <Stethoscope className="h-7 w-7 text-[#F43F5E] shrink-0" />
              Women Doctors Command Centre
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              Central oversight for medical credential verification, doctor onboarding queues, live clinical appointments, financial commission ledger, and patient review integrity.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <Link
              href="/admin/pending-doctors"
              className="inline-flex items-center gap-2 rounded-xl bg-[var(--primary-button)] px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-[var(--primary-button-hover)] transition-colors"
            >
              Review Pending Applications
              <span className="rounded-full bg-white/20 px-2 py-0.5 text-[11px] font-black tabular-nums">
                {vc.pending}
              </span>
            </Link>
            <Link
              href="/admin/doctor-appointments"
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 text-xs font-semibold text-white hover:bg-white/20 transition-colors"
            >
              <CalendarCheck className="h-3.5 w-3.5 text-rose-300" />
              View Appointments
            </Link>
          </div>
        </div>
      </div>

      {/* 2. Range Controls + Refresh Toolbar */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-[0_1px_3px_rgba(0,0,0,0.04)] flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-1.5">
          {RANGE_OPTIONS.map((opt) => (
            <button
              key={opt.key}
              type="button"
              onClick={() => void refreshOverview(opt.key)}
              disabled={loading}
              className={`rounded-xl px-3 py-1.5 text-xs font-bold transition-colors ${
                range === opt.key
                  ? "bg-[var(--navy)] text-white"
                  : "border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <input
            type="date"
            aria-label="Overview From Date"
            value={customFrom}
            onChange={(e) => setCustomFrom(e.target.value)}
            className="w-auto min-h-0 rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs"
          />
          <span className="text-slate-400">to</span>
          <input
            type="date"
            aria-label="Overview To Date"
            value={customTo}
            onChange={(e) => setCustomTo(e.target.value)}
            className="w-auto min-h-0 rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs"
          />
          <button
            type="button"
            disabled={loading || (!customFrom && !customTo)}
            onClick={() => void refreshOverview("custom", customFrom, customTo)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 font-semibold text-[var(--navy)] hover:bg-slate-50 disabled:opacity-40"
          >
            Apply Range
          </button>
          <RefreshActionButton loading={loading} onClick={() => void refreshOverview(range)} label="Sync" />
        </div>
      </div>

      <StaleDataAlert error={syncError} onRetry={() => void refreshOverview(range)} onDismiss={() => setSyncError(null)} />

      {/* 3. Grouped Statistics */}
      <div className="space-y-4">
        {/* Group A: Verification Pipeline */}
        <div>
          <div className="flex items-center justify-between mb-2.5">
            <h2 className="text-xs font-black uppercase tracking-wider text-slate-500">
              Practitioner Verification Pipeline
            </h2>
            <span className="text-[11px] text-slate-400">Click any stage to open filtered queue</span>
          </div>
          <div className="grid gap-3 grid-cols-2 md:grid-cols-3 xl:grid-cols-6">
            {pipelineCards.map((card, idx) => {
              const Icon = card.icon;
              return (
                <Link
                  key={card.label}
                  href={card.href}
                  style={{ animationDelay: `${idx * 35}ms` }}
                  className="fdf-animate-in rounded-2xl border border-slate-200/80 bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.04)] hover:border-[var(--rose-border)] hover:shadow-sm transition-all"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 truncate">
                        {card.label}
                      </p>
                      <p className="mt-1.5 text-2xl font-black text-[var(--navy)] tabular-nums">{card.value}</p>
                      <p className="mt-0.5 text-[11px] text-slate-500 truncate">{card.sub}</p>
                    </div>
                    <span className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${card.tone}`}>
                      <Icon className="h-4 w-4" />
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>

        {/* Group B: Clinical Operations + Financial Health */}
        <div className="grid gap-4 lg:grid-cols-12">
          <div className="lg:col-span-6 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
            <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-sm font-black text-[var(--navy)]">Consultations & Appointments</h2>
                <p className="text-[11px] text-slate-500">Scope: {data.rangeLabel}</p>
              </div>
              <Link
                href="/admin/doctor-appointments"
                className="text-xs font-bold text-[var(--primary-button)] hover:underline inline-flex items-center gap-1"
              >
                Manage <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
            <div className="mt-4 grid grid-cols-3 gap-3">
              <Link href="/admin/doctor-appointments" className="rounded-xl bg-sky-50/70 border border-sky-200/80 p-3 hover:bg-sky-50">
                <p className="text-[10px] font-bold uppercase tracking-wider text-sky-700">Upcoming</p>
                <p className="mt-1 text-2xl font-black text-[var(--navy)] tabular-nums">{cs.upcomingTotal}</p>
                <p className="text-[11px] text-slate-500">{cs.confirmedCount + cs.pendingCount} active slots</p>
              </Link>
              <Link href="/admin/doctor-appointments?status=COMPLETED" className="rounded-xl bg-emerald-50/70 border border-emerald-200/80 p-3 hover:bg-emerald-50">
                <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">Completed</p>
                <p className="mt-1 text-2xl font-black text-[var(--navy)] tabular-nums">{cs.completedCount}</p>
                <p className="text-[11px] text-slate-500">Finished visits</p>
              </Link>
              <Link href="/admin/doctor-appointments?status=CANCELLED" className="rounded-xl bg-slate-50 border border-slate-200/80 p-3 hover:bg-slate-100">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-600">Cancelled</p>
                <p className="mt-1 text-2xl font-black text-[var(--navy)] tabular-nums">{cs.cancelledCount}</p>
                <p className="text-[11px] text-slate-500">Declined / no-show</p>
              </Link>
            </div>
          </div>

          <div className="lg:col-span-6 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
            <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-sm font-black text-[var(--navy)]">Financial & Commission Summary</h2>
                <p className="text-[11px] text-slate-500">
                  Active DOCTORS rule: <strong className="text-[var(--navy)]">{data.activeCommissionRule.percentLabel}</strong> (v{data.activeCommissionRule.version}) · Sandbox vs Live separated
                </p>
              </div>
              <Link
                href="/admin/doctor-commissions"
                className="text-xs font-bold text-[var(--primary-button)] hover:underline inline-flex items-center gap-1"
              >
                Ledger <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Gross Recorded Payments</p>
                <p className="mt-1 text-2xl font-black text-[var(--navy)] tabular-nums">{formatPaise(fin.grossPaidMinor)}</p>
                <p className="text-[11px] text-slate-500 truncate">
                  Sandbox: {formatPaise(fin.sandboxGrossMinor)} · Live: {formatPaise(fin.liveGrossMinor)}
                </p>
              </div>
              <div className="rounded-xl bg-[var(--rose-soft)] border border-[var(--rose-border)] p-3">
                <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--primary-button)]">Recorded Platform Commission</p>
                <p className="mt-1 text-2xl font-black text-[var(--primary-button)] tabular-nums">{formatPaise(fin.platformCommissionMinor)}</p>
                <p className="text-[11px] text-slate-600 truncate">
                  Doctor Share: {formatPaise(fin.doctorShareMinor)} ({fin.paidOrdersCount} paid)
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 4. Analytics Visualizations (Verification Donut + Consultation Distribution & Activity) */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* Left: Verification Distribution Donut */}
        <div className="lg:col-span-5 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_1px_3px_rgba(0,0,0,0.04)] flex flex-col justify-between">
          <div>
            <h2 className="text-sm font-black text-[var(--navy)]">Verification Distribution</h2>
            <p className="text-xs text-slate-500">Live practitioner verification breakdown across PostgreSQL records.</p>
          </div>

          <div className="my-5 flex flex-col sm:flex-row items-center gap-6">
            <div className="relative flex h-40 w-40 shrink-0 items-center justify-center rounded-full" style={{ background: buildConicGradient(data.verificationDistribution) }}>
              <div className="flex h-26 w-26 flex-col items-center justify-center rounded-full bg-white shadow-inner text-center">
                <span className="text-2xl font-black text-[var(--navy)] tabular-nums">{distSum}</span>
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Reviewed Pool</span>
              </div>
            </div>

            <div className="flex-1 w-full space-y-2 text-xs">
              {data.verificationDistribution.map((item) => (
                <Link
                  key={item.status}
                  href={item.href}
                  className="flex items-center justify-between gap-2 rounded-lg px-2 py-1 hover:bg-slate-50 transition-colors"
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <span className="h-2.5 w-2.5 rounded-full shrink-0" style={{ backgroundColor: item.color }} />
                    <span className="font-semibold text-slate-700 truncate">{item.label}</span>
                  </span>
                  <span className="font-mono font-bold text-[var(--navy)] tabular-nums shrink-0">
                    {item.count} ({item.percent}%)
                  </span>
                </Link>
              ))}
            </div>
          </div>
        </div>

        {/* Right: Appointment Mode & Activity Analytics */}
        <div className="lg:col-span-7 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_1px_3px_rgba(0,0,0,0.04)] space-y-5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-black text-[var(--navy)]">Appointment Analytics & Delivery Modes</h2>
              <p className="text-xs text-slate-500">
                Real consultation distribution across channels and status ({data.rangeLabel}).
              </p>
            </div>
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold text-slate-700 tabular-nums">
              {cs.totalInRange} Total
            </span>
          </div>

          {cs.totalInRange === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-6 text-center text-xs text-slate-500">
              No Doctor consultations recorded within this selected date range. No synthetic trend data generated.
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2.5">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Online vs In-Person Breakdown
                </p>
                {data.modeDistribution.map((m) => (
                  <div key={m.mode} className="space-y-1 text-xs">
                    <div className="flex justify-between font-semibold">
                      <span className="text-[var(--navy)]">{m.label}</span>
                      <span className="text-slate-600 tabular-nums">{m.count} ({m.percent}%)</span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[var(--primary-button)]"
                        style={{ width: `${Math.max(8, m.percent)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>

              <div className="space-y-2.5">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Consultation Activity Over Time
                </p>
                {data.activitySeries.length < 2 ? (
                  <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-xs text-slate-600 space-y-1">
                    <p className="font-semibold text-[var(--navy)]">Insufficient multi-day series ({data.activitySeries.length} active day)</p>
                    <p>Timeline bars unlock once consultations span multiple scheduled days.</p>
                  </div>
                ) : (
                  <div className="flex items-end gap-2 h-28 rounded-xl border border-slate-100 bg-slate-50/60 p-3">
                    {data.activitySeries.map((pt) => (
                      <div key={pt.date} className="flex-1 flex flex-col items-center justify-end gap-1 h-full">
                        <span className="text-[10px] font-bold text-[var(--navy)] tabular-nums">{pt.total}</span>
                        <div
                          className="w-full max-w-[26px] rounded-t-md bg-[var(--navy)] transition-all"
                          style={{ height: `${Math.max(18, Math.round((pt.total / maxSeriesVal) * 60))}%` }}
                          title={`${pt.label}: ${pt.total} total (${pt.completed} completed)`}
                        />
                        <span className="text-[9px] text-slate-500 truncate max-w-full">{pt.label}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* 5. Recent Operational Activity Panels */}
      <div className="grid gap-5 lg:grid-cols-2">
        {/* Pending Applications Feed */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_1px_3px_rgba(0,0,0,0.04)] space-y-3">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h2 className="text-sm font-black text-[var(--navy)] flex items-center gap-2">
              <Clock className="h-4 w-4 text-amber-600" />
              Pending Doctor Applications
            </h2>
            <Link href="/admin/pending-doctors" className="text-xs font-bold text-[var(--primary-button)] hover:underline">
              View All →
            </Link>
          </div>
          {data.recentPending.length === 0 ? (
            <DoctorEmptyState
              title="No pending applications"
              description="All submitted doctor verification applications have been reviewed."
              icon="shield"
            />
          ) : (
            <div className="divide-y divide-slate-100">
              {data.recentPending.map((item) => (
                <div key={item.requestId} className="py-3 flex items-center justify-between gap-3 text-xs">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <p className="font-bold text-[var(--navy)] truncate">{item.name}</p>
                      {item.isDemo ? <TonePill label="Demo" tone="neutral" /> : null}
                    </div>
                    <p className="text-slate-500 truncate">
                      {item.specialization} · {item.city} · {item.docCount} doc(s)
                    </p>
                  </div>
                  <Link
                    href={`/admin/doctor-application/${item.userId}`}
                    className="shrink-0 rounded-xl bg-[var(--navy)] px-3 py-1.5 font-semibold text-white hover:bg-slate-800"
                  >
                    Review
                  </Link>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Upcoming Appointments Feed */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_1px_3px_rgba(0,0,0,0.04)] space-y-3">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h2 className="text-sm font-black text-[var(--navy)] flex items-center gap-2">
              <CalendarClock className="h-4 w-4 text-sky-600" />
              Upcoming Consultations
            </h2>
            <Link href="/admin/doctor-appointments" className="text-xs font-bold text-[var(--primary-button)] hover:underline">
              View All →
            </Link>
          </div>
          {data.upcomingAppointments.length === 0 ? (
            <DoctorEmptyState
              title="No upcoming doctor appointments"
              description="Scheduled upcoming consultations will appear here automatically once booked."
            />
          ) : (
            <div className="divide-y divide-slate-100">
              {data.upcomingAppointments.map((apt) => (
                <div key={apt.id} className="py-3 flex items-center justify-between gap-3 text-xs">
                  <div className="min-w-0">
                    <p className="font-bold text-[var(--navy)] truncate">
                      {apt.doctorName} · {apt.specialization}
                    </p>
                    <p className="text-slate-500 truncate">
                      Patient: {apt.memberName} · {formatWhen(apt.startsAt)} · {describeConsultationMode(apt.mode)}
                    </p>
                  </div>
                  <AppointmentStatusBadge status={apt.status} />
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Recent Verification Decisions */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_1px_3px_rgba(0,0,0,0.04)] space-y-3">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h2 className="text-sm font-black text-[var(--navy)] flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              Recent Verification Decisions
            </h2>
            <Link href="/admin/audit" className="text-xs font-bold text-[var(--primary-button)] hover:underline">
              Audit Log →
            </Link>
          </div>
          {data.recentDecisions.length === 0 ? (
            <DoctorEmptyState
              title="No recent verification history"
              description="Completed approval, change request, or rejection transitions will log here."
              icon="sparkles"
            />
          ) : (
            <div className="divide-y divide-slate-100">
              {data.recentDecisions.map((dec) => (
                <div key={dec.id} className="py-2.5 flex items-start justify-between gap-3 text-xs">
                  <div className="min-w-0">
                    <Link
                      href={`/admin/doctor-application/${dec.doctorUserId}`}
                      className="font-bold text-[var(--navy)] hover:text-[var(--primary-button)] truncate block"
                    >
                      {dec.doctorName}
                    </Link>
                    <p className="text-slate-500">
                      By {dec.actorName} · {formatWhen(dec.createdAt)}
                    </p>
                    {dec.note ? (
                      <p className="mt-0.5 text-[11px] text-slate-600 truncate">&ldquo;{dec.note}&rdquo;</p>
                    ) : null}
                  </div>
                  <DoctorVerificationBadge status={dec.toStatus} />
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Recent Transactions & Reviews Compact Split */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_1px_3px_rgba(0,0,0,0.04)] space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h2 className="text-sm font-black text-[var(--navy)] flex items-center gap-2">
              <CreditCard className="h-4 w-4 text-[var(--primary-button)]" />
              Recent Ledger & Patient Feedback
            </h2>
            <div className="flex items-center gap-3 text-xs font-bold">
              <Link href="/admin/doctor-commissions" className="text-[var(--primary-button)] hover:underline">
                Commissions →
              </Link>
              <Link href="/admin/doctor-reviews" className="text-[var(--navy)] hover:underline">
                Reviews →
              </Link>
            </div>
          </div>

          <div className="space-y-3 text-xs">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Latest Consultation Payments</p>
            {data.recentTransactions.length === 0 ? (
              <p className="text-slate-500">No recorded Doctor payments yet.</p>
            ) : (
              data.recentTransactions.slice(0, 3).map((tx) => (
                <div key={tx.id} className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2">
                  <div>
                    <p className="font-bold text-[var(--navy)]">{tx.doctorName}</p>
                    <p className="text-[11px] text-slate-500">
                      {tx.provider} · {formatWhen(tx.createdAt)}
                    </p>
                  </div>
                  <div className="text-right tabular-nums">
                    <p className="font-bold text-[var(--navy)]">{formatPaise(tx.amountMinor)}</p>
                    <p className="text-[11px] text-[var(--primary-button)]">Fee: {formatPaise(tx.commissionMinor)}</p>
                  </div>
                </div>
              ))
            )}

            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 pt-1">Latest Patient Reviews</p>
            {data.recentReviews.length === 0 ? (
              <p className="text-slate-500">No patient reviews submitted yet.</p>
            ) : (
              data.recentReviews.slice(0, 2).map((rev) => (
                <div key={rev.id} className="rounded-xl border border-slate-100 bg-white px-3 py-2">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-[var(--navy)]">{rev.doctorName}</span>
                    <span className="inline-flex items-center gap-1 font-bold text-amber-600">
                      <Star className="h-3 w-3 fill-amber-500 text-amber-500" /> {rev.rating}.0
                    </span>
                  </div>
                  <p className="mt-1 text-slate-600 line-clamp-2">&ldquo;{rev.comment}&rdquo;</p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Footer Compliance Reminder */}
      <div className="rounded-2xl border border-slate-200/80 bg-slate-50 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
        <span className="inline-flex items-center gap-1.5">
          <TrendingUp className="h-3.5 w-3.5 text-[var(--primary-button)]" />
          All statistics reflect live PostgreSQL records. Doctor payouts remain separated until automated payouts are enabled.
        </span>
        <span className="text-[11px] text-slate-500">Synced: {formatWhen(data.generatedAt)}</span>
      </div>
      {(() => {
        void router;
        return null;
      })()}
    </div>
  );
}
