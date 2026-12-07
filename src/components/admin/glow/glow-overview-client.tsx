"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowRight,
  CalendarCheck,
  CheckCircle2,
  Clock,
  CreditCard,
  Download,
  FileWarning,
  IndianRupee,
  RefreshCw,
  Scissors,
  ShieldAlert,
  Sparkles,
  Star,
  TrendingUp,
  UserCheck,
  Users,
  XCircle,
} from "lucide-react";
import { api } from "@/lib/api-client";
import { formatPaise } from "@/lib/money";
import { formatWhen } from "@/lib/time";
import {
  GlowAdminHeader,
  GlowBookingBadge,
  GlowKpiCard,
  GlowVerificationBadge,
} from "@/components/admin/glow/glow-admin-shared";
import { useToasts } from "@/components/ui/toast";
import type { glowAdminOverview } from "@/server/services/glow-admin-service";

export type GlowOverviewData = Awaited<ReturnType<typeof glowAdminOverview>>;

const RANGE_OPTIONS = [
  { key: "all", label: "All Time" },
  { key: "today", label: "Today" },
  { key: "7d", label: "7 Days" },
  { key: "30d", label: "30 Days" },
  { key: "month", label: "This Month" },
] as const;

function buildConicGradient(items: GlowOverviewData["verificationDistribution"]): string {
  const total = items.reduce((sum, item) => sum + item.count, 0);
  if (total === 0) return "conic-gradient(#e2e8f0 0deg 360deg)";
  let cursor = 0;
  const stops: string[] = [];
  for (const item of items) {
    if (item.count <= 0) continue;
    const deg = (item.count / total) * 360;
    stops.push(`${item.color} ${cursor.toFixed(1)}deg ${(cursor + deg).toFixed(1)}deg`);
    cursor += deg;
  }
  return `conic-gradient(${stops.join(", ")})`;
}

export function GlowOverviewClient({ initialData }: { initialData: GlowOverviewData }) {
  const pushToast = useToasts((s) => s.push);
  const [data, setData] = useState<GlowOverviewData>(initialData);
  const [range, setRange] = useState<string>(initialData.range || "all");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [loading, setLoading] = useState(false);

  async function loadRange(nextRange: string, customStart?: string, customEnd?: string) {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ range: nextRange });
      if (nextRange === "custom") {
        if (customStart) qs.set("startDate", customStart);
        if (customEnd) qs.set("endDate", customEnd);
      }
      const next = await api<GlowOverviewData>(`/api/admin/glow-overview?${qs.toString()}`);
      setData(next);
      setRange(nextRange);
    } catch (err) {
      pushToast(err instanceof Error ? err.message : "Could not load overview metrics.", "err");
    } finally {
      setLoading(false);
    }
  }

  function exportSummaryCsv() {
    const rows = [
      ["Metric", "Value"],
      ["Range", range],
      ["Registered Providers", String(data.metrics.providers)],
      ["Verified Providers", String(data.metrics.approved)],
      ["Pending Applications", String(data.metrics.pending)],
      ["Changes Requested", String(data.metrics.changes)],
      ["Rejected", String(data.metrics.rejected)],
      ["Suspended", String(data.metrics.suspended)],
      ["Active Services", String(data.metrics.services)],
      ["Appointments", String(data.metrics.appointments)],
      ["Completed Appointments", String(data.metrics.completed)],
      ["Recorded Revenue (Sandbox INR)", (data.metrics.revenueMinor / 100).toFixed(2)],
      ["Platform Commission (INR)", (data.metrics.commissionMinor / 100).toFixed(2)],
      ["Verified Reviews", String(data.metrics.reviews)],
    ];
    const csv = rows.map((r) => r.map((c) => `"${c.replaceAll('"', '""')}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `glow-space-overview-${range}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    pushToast("Glow Space overview summary downloaded.", "ok");
  }

  const m = data.metrics;
  const totalPipeline = data.verificationDistribution.reduce((s, x) => s + x.count, 0);
  const maxTrend = Math.max(1, ...data.revenueTrend.map((t) => t.revenueMinor));

  return (
    <div className="space-y-6">
      <GlowAdminHeader
        section="Overview"
        title="Glow Space Administration"
        description="Enterprise analytics, provider verification pipeline, service oversight, and sandbox financial monitoring."
        badge={
          <span className="inline-flex items-center gap-1 rounded-full border border-[#fecdd3] bg-[#fff1f2] px-2.5 py-0.5 text-[11px] font-bold text-[#e11d48]">
            <Clock className="h-3 w-3" />
            {m.pending} Pending Review
          </span>
        }
        actions={
          <>
            <button
              type="button"
              disabled={loading}
              onClick={() => void loadRange(range, startDate, endDate)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#e2e8f0] bg-white px-3 py-2 text-xs font-bold text-[#334155] hover:bg-slate-50 disabled:opacity-60"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
              <span>Refresh</span>
            </button>
            <button
              type="button"
              onClick={exportSummaryCsv}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#e2e8f0] bg-white px-3 py-2 text-xs font-bold text-[#334155] hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Export CSV</span>
            </button>
            <Link
              href="/admin/pending-providers"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#f43f5e] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#e11d48]"
            >
              <span>Review Queue ({m.pending})</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </>
        }
      />

      {/* Date-Range Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#e2e8f0] bg-white px-4 py-3 shadow-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          {RANGE_OPTIONS.map((opt) => (
            <button
              key={opt.key}
              type="button"
              disabled={loading}
              onClick={() => void loadRange(opt.key)}
              className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                range === opt.key
                  ? "bg-[#f43f5e] text-white"
                  : "bg-[#f8fafc] text-[#475569] hover:bg-slate-100"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="date"
            aria-label="Start date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="rounded-xl border border-[#e2e8f0] bg-[#f8fafc] px-2.5 py-1.5 text-xs text-[#0f172a]"
          />
          <span className="text-xs text-[#64748b]">to</span>
          <input
            type="date"
            aria-label="End date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="rounded-xl border border-[#e2e8f0] bg-[#f8fafc] px-2.5 py-1.5 text-xs text-[#0f172a]"
          />
          <button
            type="button"
            disabled={loading || (!startDate && !endDate)}
            onClick={() => void loadRange("custom", startDate, endDate)}
            className="rounded-xl border border-[#fecdd3] bg-[#fff1f2] px-3 py-1.5 text-xs font-bold text-[#e11d48] hover:bg-[#ffe4e6] disabled:opacity-50"
          >
            Apply Range
          </button>
        </div>
      </div>

      {/* 12 Interactive KPI Cards */}
      <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        <GlowKpiCard
          href="/admin/verified-salons"
          label="Registered Providers"
          value={m.providers}
          hint={`${m.salons} salons · ${m.stylists} independent stylists`}
          icon={<Users className="h-4 w-4" />}
          accent="rose"
        />
        <GlowKpiCard
          href="/admin/verified-salons"
          label="Verified Providers"
          value={m.approved}
          hint="Live on Glow Space marketplace"
          icon={<UserCheck className="h-4 w-4" />}
          accent="emerald"
        />
        <GlowKpiCard
          href="/admin/pending-providers"
          label="Pending Applications"
          value={m.pending}
          hint={`${m.draft} drafts not yet submitted`}
          icon={<Clock className="h-4 w-4" />}
          accent="amber"
        />
        <GlowKpiCard
          href="/admin/changes-requested-salons"
          label="Changes Requested"
          value={m.changes}
          hint="Awaiting provider updates"
          icon={<FileWarning className="h-4 w-4" />}
          accent="amber"
        />
        <GlowKpiCard
          href="/admin/glow-services"
          label="Active Services"
          value={m.services}
          hint={`${m.totalServices} total · ${m.packages} pkgs · ${m.offers} offers`}
          icon={<Scissors className="h-4 w-4" />}
          accent="navy"
        />
        <GlowKpiCard
          href="/admin/glow-appointments"
          label="Total Appointments"
          value={m.appointments}
          hint={`${m.upcoming} upcoming · ${m.confirmed} confirmed`}
          icon={<CalendarCheck className="h-4 w-4" />}
          accent="blue"
        />
        <GlowKpiCard
          href="/admin/glow-appointments?status=COMPLETED"
          label="Completed Appointments"
          value={m.completed}
          hint={`${m.cancelled} cancelled`}
          icon={<CheckCircle2 className="h-4 w-4" />}
          accent="emerald"
        />
        <GlowKpiCard
          href="/admin/transactions?module=GLOW_SPACE"
          label="Recorded Revenue (Sandbox)"
          value={formatPaise(m.revenueMinor)}
          hint={`${m.paidTxCount} paid orders · Not a bank settlement`}
          icon={<IndianRupee className="h-4 w-4" />}
          accent="emerald"
        />
        <GlowKpiCard
          href="/admin/commission-management"
          label="Platform Commission"
          value={formatPaise(m.commissionMinor)}
          hint={`Net provider: ${formatPaise(m.netProviderMinor)}`}
          icon={<TrendingUp className="h-4 w-4" />}
          accent="rose"
        />
        <GlowKpiCard
          href="/admin/rejected-salons"
          label="Rejected Providers"
          value={m.rejected}
          hint="Failed verification criteria"
          icon={<XCircle className="h-4 w-4" />}
          accent="rose"
        />
        <GlowKpiCard
          href="/admin/suspended-salons"
          label="Suspended Providers"
          value={m.suspended}
          hint="Restricted from marketplace"
          icon={<ShieldAlert className="h-4 w-4" />}
          accent="slate"
        />
        <GlowKpiCard
          href="/admin/glow-reviews"
          label="Verified Reviews"
          value={m.reviews}
          hint={m.avgRating ? `Average ${m.avgRating} / 5.0` : "No ratings yet"}
          icon={<Star className="h-4 w-4" />}
          accent="amber"
        />
      </div>

      {/* Analytics Row: Financial + Verification Pipeline + Appointments */}
      <div className="grid gap-5 lg:grid-cols-3">
        {/* Revenue & Commission Analytics */}
        <div className="rounded-2xl border border-[#e2e8f0] bg-white p-5 shadow-xs space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-xs font-extrabold tracking-wider text-[#64748b] uppercase">Financial Analytics</p>
              <h2 className="text-base font-black text-[#0f172a]">Revenue &amp; Commission (Sandbox)</h2>
            </div>
            <span className="rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-700">
              Sandbox Mode
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2 rounded-xl border border-[#f1f5f9] bg-[#f8fafc] p-3 text-center">
            <div>
              <p className="text-[10px] font-bold text-[#64748b] uppercase">Gross</p>
              <p className="mt-0.5 text-sm font-black text-[#0f172a]">{formatPaise(m.revenueMinor)}</p>
            </div>
            <div>
              <p className="text-[10px] font-bold text-[#64748b] uppercase">Commission</p>
              <p className="mt-0.5 text-sm font-black text-[#e11d48]">{formatPaise(m.commissionMinor)}</p>
            </div>
            <div>
              <p className="text-[10px] font-bold text-[#64748b] uppercase">Net Provider</p>
              <p className="mt-0.5 text-sm font-black text-emerald-700">{formatPaise(m.netProviderMinor)}</p>
            </div>
          </div>

          {data.revenueTrend.length > 0 ? (
            <div className="space-y-2">
              <p className="text-[11px] font-bold text-[#64748b]">Recorded Order Trend</p>
              <div className="flex h-24 items-end gap-2 rounded-xl border border-[#f1f5f9] bg-[#f8fafc] px-3 pt-4 pb-2">
                {data.revenueTrend.map((pt) => {
                  const pct = Math.max(12, Math.round((pt.revenueMinor / maxTrend) * 100));
                  return (
                    <div key={pt.label} className="flex flex-1 flex-col items-center gap-1">
                      <div
                        title={`${pt.label}: ${formatPaise(pt.revenueMinor)} (${pt.count} orders)`}
                        className="w-full max-w-[28px] rounded-t-md bg-[#f43f5e]"
                        style={{ height: `${pct}%` }}
                      />
                      <span className="truncate text-[9px] font-semibold text-[#64748b]">{pt.label}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-[#e2e8f0] bg-[#f8fafc] p-4 text-center text-xs text-[#64748b]">
              No paid transactions in this date range.
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#f1f5f9] pt-3 text-xs">
            <span className="text-[#64748b]">
              Paid: <strong className="text-[#0f172a]">{m.paidTxCount}</strong> · Pending:{" "}
              <strong className="text-[#0f172a]">{m.pendingTxCount}</strong> · Failed:{" "}
              <strong className="text-[#0f172a]">{m.failedTxCount}</strong>
            </span>
            <span className="text-[11px] font-semibold text-amber-700">Bank settlements deferred</span>
          </div>
        </div>

        {/* Provider Verification Analytics */}
        <div className="rounded-2xl border border-[#e2e8f0] bg-white p-5 shadow-xs space-y-4">
          <div>
            <p className="text-xs font-extrabold tracking-wider text-[#64748b] uppercase">Verification Pipeline</p>
            <h2 className="text-base font-black text-[#0f172a]">Provider Status Distribution</h2>
          </div>

          <div className="flex items-center gap-5">
            <div
              className="relative flex h-28 w-28 shrink-0 items-center justify-center rounded-full"
              style={{ background: buildConicGradient(data.verificationDistribution) }}
            >
              <div className="flex h-18 w-18 flex-col items-center justify-center rounded-full bg-white shadow-xs">
                <span className="text-lg font-black text-[#0f172a]">{totalPipeline}</span>
                <span className="text-[9px] font-bold text-[#64748b] uppercase">Total</span>
              </div>
            </div>

            <div className="min-w-0 flex-1 space-y-1.5">
              {data.verificationDistribution.map((item) => (
                <Link
                  key={item.key}
                  href={item.href}
                  className="flex items-center justify-between gap-2 rounded-lg px-2 py-1 text-xs hover:bg-slate-50"
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: item.color }} />
                    <span className="truncate font-semibold text-[#334155]">{item.label}</span>
                  </span>
                  <span className="font-black text-[#0f172a]">{item.count}</span>
                </Link>
              ))}
            </div>
          </div>
        </div>

        {/* Appointment Analytics */}
        <div className="rounded-2xl border border-[#e2e8f0] bg-white p-5 shadow-xs space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-xs font-extrabold tracking-wider text-[#64748b] uppercase">Booking Operations</p>
              <h2 className="text-base font-black text-[#0f172a]">Appointment Breakdown</h2>
            </div>
            <Link href="/admin/glow-appointments" className="text-xs font-bold text-[#e11d48] hover:underline">
              Monitor All
            </Link>
          </div>

          <div className="space-y-2.5">
            {data.appointmentDistribution.map((row) => {
              const denom = Math.max(1, m.appointments);
              const pct = Math.round((row.count / denom) * 100);
              return (
                <div key={row.key} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#334155]">{row.label}</span>
                    <span className="font-black text-[#0f172a]">
                      {row.count} <span className="font-normal text-[#64748b]">({pct}%)</span>
                    </span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                    <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, backgroundColor: row.color }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Operational Activity Grid (6 Real DB-Backed Panels) */}
      <div className="grid gap-5 lg:grid-cols-2 xl:grid-cols-3">
        {/* 1. Pending Verification Queue */}
        <ActivityPanel title="Pending Verification Queue" href="/admin/pending-providers" linkLabel="Open Queue">
          {data.queue.length === 0 ? (
            <p className="text-xs text-[#64748b]">No applications are currently waiting for review.</p>
          ) : (
            data.queue.map((row) => (
              <Link
                key={row.id}
                href={`/admin/glow-application/${row.id}`}
                className="flex items-center justify-between gap-2 rounded-xl border border-[#f1f5f9] bg-[#f8fafc] px-3 py-2.5 text-xs transition hover:border-[#fecdd3] hover:bg-[#fff1f2]/40"
              >
                <div className="min-w-0">
                  <p className="truncate font-bold text-[#0f172a]">{row.name}</p>
                  <p className="truncate text-[11px] text-[#64748b]">
                    {row.ownerName} · {row.documents} docs
                  </p>
                </div>
                <span className="shrink-0 font-semibold text-[#e11d48]">
                  {row.submittedAt ? formatWhen(row.submittedAt) : "Submitted"}
                </span>
              </Link>
            ))
          )}
        </ActivityPanel>

        {/* 2. Recent Appointments (Fixed Studio Business Name!) */}
        <ActivityPanel title="Recent Appointments" href="/admin/glow-appointments" linkLabel="View All">
          {data.recentBookings.length === 0 ? (
            <p className="text-xs text-[#64748b]">No Glow Space appointments recorded yet.</p>
          ) : (
            data.recentBookings.map((row) => (
              <div
                key={row.id}
                className="flex items-center justify-between gap-2 rounded-xl border border-[#f1f5f9] bg-[#f8fafc] px-3 py-2.5 text-xs"
              >
                <div className="min-w-0">
                  <p className="truncate font-bold text-[#0f172a]">{row.member}</p>
                  <p className="truncate text-[11px] text-[#64748b]">
                    {row.provider} · {row.service}
                  </p>
                </div>
                <div className="shrink-0 text-right space-y-1">
                  <p className="font-black text-[#0f172a]">{formatPaise(row.amountMinor)}</p>
                  <GlowBookingBadge status={row.status} />
                </div>
              </div>
            ))
          )}
        </ActivityPanel>

        {/* 3. Recently Registered Providers */}
        <ActivityPanel title="Recently Registered Providers" href="/admin/verified-salons" linkLabel="All Providers">
          {data.recentProviders.length === 0 ? (
            <p className="text-xs text-[#64748b]">No providers registered yet.</p>
          ) : (
            data.recentProviders.map((row) => (
              <Link
                key={row.id}
                href={`/admin/glow-application/${row.id}`}
                className="flex items-center justify-between gap-2 rounded-xl border border-[#f1f5f9] bg-[#f8fafc] px-3 py-2.5 text-xs transition hover:border-[#fecdd3]"
              >
                <div className="min-w-0">
                  <p className="truncate font-bold text-[#0f172a]">{row.name}</p>
                  <p className="truncate text-[11px] text-[#64748b]">{row.ownerName}</p>
                </div>
                <GlowVerificationBadge status={row.status} />
              </Link>
            ))
          )}
        </ActivityPanel>

        {/* 4. Recent Administrative Decisions */}
        <ActivityPanel title="Recent Administrative Decisions" href="/admin/audit" linkLabel="Audit Log">
          {data.recentDecisions.length === 0 ? (
            <p className="text-xs text-[#64748b]">No verification decisions recorded yet.</p>
          ) : (
            data.recentDecisions.map((row) => (
              <Link
                key={row.id}
                href={`/admin/glow-application/${row.requestId}`}
                className="block rounded-xl border border-[#f1f5f9] bg-[#f8fafc] px-3 py-2 text-xs hover:border-[#fecdd3]"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate font-bold text-[#0f172a]">{row.name}</span>
                  <GlowVerificationBadge status={row.toStatus} />
                </div>
                <p className="mt-1 truncate text-[11px] text-[#64748b]">
                  {row.note || `${row.fromStatus} → ${row.toStatus}`} · {formatWhen(row.createdAt)}
                </p>
              </Link>
            ))
          )}
        </ActivityPanel>

        {/* 5. Popular Service Categories */}
        <ActivityPanel title="Popular Service Categories" href="/admin/glow-services" linkLabel="Services">
          {data.categories.length === 0 ? (
            <p className="text-xs text-[#64748b]">No services published yet.</p>
          ) : (
            data.categories.map((row) => (
              <div
                key={row.category}
                className="flex items-center justify-between rounded-xl border border-[#f1f5f9] bg-[#f8fafc] px-3 py-2.5 text-xs"
              >
                <span className="font-bold text-[#0f172a]">{row.category}</span>
                <span className="rounded-full bg-[#fff1f2] px-2.5 py-0.5 text-[11px] font-black text-[#e11d48]">
                  {row.count}
                </span>
              </div>
            ))
          )}
        </ActivityPanel>

        {/* 6. Recent Customer Reviews */}
        <ActivityPanel title="Recent Customer Reviews" href="/admin/glow-reviews" linkLabel="Reviews">
          {data.recentReviews.length === 0 ? (
            <p className="text-xs text-[#64748b]">No verified customer reviews submitted yet.</p>
          ) : (
            data.recentReviews.map((row) => (
              <div key={row.id} className="rounded-xl border border-[#f1f5f9] bg-[#f8fafc] px-3 py-2 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate font-bold text-[#0f172a]">{row.provider}</span>
                  <span className="font-black text-amber-600">★ {row.rating}.0</span>
                </div>
                <p className="mt-0.5 truncate text-[11px] text-[#64748b]">
                  {row.member}: {row.comment || "Rated booking"}
                </p>
              </div>
            ))
          )}
        </ActivityPanel>
      </div>

      {/* Quick Actions Bar */}
      <div className="rounded-2xl border border-[#e2e8f0] bg-white p-4 shadow-xs">
        <p className="mb-3 text-xs font-extrabold tracking-wider text-[#64748b] uppercase">Quick Actions</p>
        <div className="flex flex-wrap gap-2">
          <QuickAction href="/admin/pending-providers" icon={<Clock className="h-3.5 w-3.5" />} label="Review Pending Applications" />
          <QuickAction href="/admin/verified-salons" icon={<UserCheck className="h-3.5 w-3.5" />} label="View Verified Providers" />
          <QuickAction href="/admin/glow-appointments" icon={<Activity className="h-3.5 w-3.5" />} label="Monitor Appointments" />
          <QuickAction href="/admin/transactions?module=GLOW_SPACE" icon={<CreditCard className="h-3.5 w-3.5" />} label="View Transactions" />
          <QuickAction href="/admin/commission-management" icon={<Sparkles className="h-3.5 w-3.5" />} label="Manage Commission" />
          <QuickAction href="/admin/glow-reviews" icon={<Star className="h-3.5 w-3.5" />} label="View Customer Reviews" />
        </div>
      </div>
    </div>
  );
}

function ActivityPanel({
  title,
  href,
  linkLabel,
  children,
}: {
  title: string;
  href: string;
  linkLabel: string;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-[#e2e8f0] bg-white p-5 shadow-xs">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h3 className="text-sm font-black text-[#0f172a]">{title}</h3>
        <Link href={href} className="text-xs font-bold text-[#e11d48] hover:underline">
          {linkLabel}
        </Link>
      </div>
      <div className="space-y-2">{children}</div>
    </div>
  );
}

function QuickAction({ href, icon, label }: { href: string; icon: React.ReactNode; label: string }) {
  return (
    <Link
      href={href}
      className="inline-flex items-center gap-1.5 rounded-xl border border-[#e2e8f0] bg-[#f8fafc] px-3.5 py-2 text-xs font-bold text-[#334155] transition hover:border-[#fecdd3] hover:bg-[#fff1f2] hover:text-[#e11d48]"
    >
      {icon}
      <span>{label}</span>
    </Link>
  );
}
