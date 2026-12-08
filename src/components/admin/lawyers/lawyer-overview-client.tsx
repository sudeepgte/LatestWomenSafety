"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  ArrowRight,
  Ban,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  FileWarning,
  IndianRupee,
  Scale,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Star,
} from "lucide-react";
import { api } from "@/lib/api-client";
import { formatPaise } from "@/lib/money";
import { assertLawyerOverviewPayload, type LawyerOverviewPayload } from "@/lib/lawyer-admin";
import {
  RefreshActionButton,
  StaleDataAlert,
} from "@/components/admin/admin-ops-shared";
import {
  ConflictStatusBadge,
  LawyerEmptyState,
  LawyerVerificationBadge,
  LegalMatterStatusBadge,
} from "@/components/admin/lawyers/lawyer-shared-ui";
import { LawyerBannerAdminCard } from "@/components/admin/lawyers/lawyer-banner-admin-card";

const RANGE_OPTIONS = [
  { key: "today", label: "Today" },
  { key: "7d", label: "7 Days" },
  { key: "30d", label: "30 Days" },
  { key: "month", label: "This Month" },
  { key: "all", label: "All Time" },
] as const;

export function LawyerOverviewClient({ initialData }: { initialData: LawyerOverviewPayload }) {
  const [data, setData] = useState<LawyerOverviewPayload>(initialData);
  const [range, setRange] = useState<string>(initialData.range || "all");
  const [customStart, setCustomStart] = useState("");
  const [customEnd, setCustomEnd] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(
    async (targetRange: string, start?: string, end?: string) => {
      setLoading(true);
      setError(null);
      try {
        const sp = new URLSearchParams({ range: targetRange });
        if (targetRange === "custom" && start) sp.set("startDate", start);
        if (targetRange === "custom" && end) sp.set("endDate", end);
        const raw = await api<unknown>(`/api/admin/lawyers/overview?${sp.toString()}`);
        setData(assertLawyerOverviewPayload(raw));
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not refresh Women Lawyers analytics.");
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  useEffect(() => {
    setData(initialData);
  }, [initialData]);

  const { statusCounts, operations, finance } = data;
  const commissionPct = (finance.commissionRateBps / 100).toFixed(2).replace(/\.00$/, "");

  const donutSegments = [
    { label: "Verified Advocates", count: statusCounts.approved, color: "#10B981" },
    { label: "Pending Review", count: statusCounts.pendingReview, color: "#F59E0B" },
    { label: "Changes Requested", count: statusCounts.changesRequested, color: "#3B82F6" },
    { label: "Rejected", count: statusCounts.rejected, color: "#E11D48" },
    { label: "Suspended", count: statusCounts.suspended, color: "#64748B" },
  ];
  const donutTotal = donutSegments.reduce((s, d) => s + d.count, 0) || 1;
  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  let runningOffset = 0;

  return (
    <div className="space-y-6">
      {/* Legal Services Command Header */}
      <header className="relative overflow-hidden rounded-3xl bg-[var(--navy)] p-6 sm:p-7 text-white shadow-sm">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-12 -top-12 h-56 w-56 rounded-full bg-[var(--primary-button)]/20 blur-2xl"
        />
        <div className="relative flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
          <div className="space-y-2 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold uppercase tracking-[0.16em] text-rose-300">
              <span>Enterprise Legal Administration</span>
              <span className="text-slate-500">/</span>
              <span className="text-slate-300">Bar Council &amp; Privilege Oversight</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white">
              Women Lawyers Command Centre
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              Manage Bar Council advocate onboarding, consultation velocity, confidential legal matter conflict indicators, and platform commission alignment.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <Link
              href="/admin/commission-management?module=LAWYERS"
              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-400/40 bg-[var(--primary-button)] px-3.5 py-2 text-xs font-bold text-white hover:bg-[var(--primary-button-hover)] transition-colors"
            >
              <Settings className="h-3.5 w-3.5" />
              Commission Settings ({commissionPct}%)
            </Link>
            <RefreshActionButton
              loading={loading}
              onClick={() => void load(range, customStart, customEnd)}
            />
          </div>
        </div>

        {/* Range Controls */}
        <div className="relative mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4">
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Analytics time range">
            {RANGE_OPTIONS.map((opt) => {
              const active = range === opt.key;
              return (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => {
                    setRange(opt.key);
                    void load(opt.key);
                  }}
                  className={`rounded-xl px-3 py-1.5 text-xs font-bold transition-colors ${
                    active
                      ? "bg-[var(--primary-button)] text-white"
                      : "bg-white/10 text-slate-200 hover:bg-white/15"
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <input
              type="date"
              aria-label="Custom range start date"
              value={customStart}
              onChange={(e) => setCustomStart(e.target.value)}
              className="!w-36 rounded-xl border border-white/15 bg-white/10 px-2.5 py-1.5 text-xs text-white [color-scheme:dark]"
            />
            <span className="text-slate-400">to</span>
            <input
              type="date"
              aria-label="Custom range end date"
              value={customEnd}
              onChange={(e) => setCustomEnd(e.target.value)}
              className="!w-36 rounded-xl border border-white/15 bg-white/10 px-2.5 py-1.5 text-xs text-white [color-scheme:dark]"
            />
            <button
              type="button"
              onClick={() => {
                setRange("custom");
                void load("custom", customStart, customEnd);
              }}
              disabled={!customStart && !customEnd}
              className="rounded-xl border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-bold text-white hover:bg-white/20 disabled:opacity-40"
            >
              Apply Range
            </button>
          </div>
        </div>
      </header>

      <StaleDataAlert
        error={error ? { message: error } : null}
        onRetry={() => void load(range, customStart, customEnd)}
        onDismiss={() => setError(null)}
      />

      {/* Pillar 1: Advocate Verification Pipeline */}
      <section className="space-y-3" aria-label="Verification Queue Breakdown">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-bold uppercase tracking-[0.14em] text-slate-500">
            Advocate Verification Pipeline ({statusCounts.totalProfiles} Profiles)
          </h2>
          <Link
            href="/admin/pending-lawyers"
            className="inline-flex items-center gap-1 text-xs font-bold text-[var(--primary-button)] hover:underline"
          >
            Open Verification Queues <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {[
            {
              title: "Pending Applications",
              value: statusCounts.pendingReview,
              sub: "Awaiting Bar Council review",
              href: "/admin/pending-lawyers",
              tone: "border-amber-200 bg-amber-50/40",
              icon: <Clock className="h-4 w-4 text-amber-600" />,
            },
            {
              title: "Verified Advocates",
              value: statusCounts.approved,
              sub: "Active public counsel directory",
              href: "/admin/verified-lawyers",
              tone: "border-emerald-200 bg-emerald-50/40",
              icon: <ShieldCheck className="h-4 w-4 text-emerald-600" />,
            },
            {
              title: "Changes Requested",
              value: statusCounts.changesRequested,
              sub: "Awaiting advocate updates",
              href: "/admin/changes-requested-lawyers",
              tone: "border-blue-200 bg-blue-50/40",
              icon: <FileWarning className="h-4 w-4 text-blue-600" />,
            },
            {
              title: "Rejected Applications",
              value: statusCounts.rejected,
              sub: "Declined or reopenable",
              href: "/admin/rejected-lawyers",
              tone: "border-rose-200 bg-rose-50/40",
              icon: <Ban className="h-4 w-4 text-rose-600" />,
            },
            {
              title: "Suspended Advocates",
              value: statusCounts.suspended,
              sub: "Temporarily unlisted",
              href: "/admin/suspended-lawyers",
              tone: "border-slate-200 bg-slate-50",
              icon: <ShieldAlert className="h-4 w-4 text-slate-600" />,
            },
          ].map((card) => (
            <Link
              key={card.href}
              href={card.href}
              className={`group rounded-2xl border p-4 transition-all hover:shadow-md bg-white ${card.tone}`}
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600">
                  {card.title}
                </span>
                {card.icon}
              </div>
              <p className="mt-2 text-2xl font-black text-[var(--navy)] tabular-nums">{card.value}</p>
              <p className="mt-0.5 text-[11px] text-slate-500 flex items-center justify-between">
                <span>{card.sub}</span>
                <ArrowRight className="h-3 w-3 opacity-0 group-hover:opacity-100 transition-opacity text-[var(--primary-button)]" />
              </p>
            </Link>
          ))}
        </div>
      </section>

      {/* Pillar 2 & 3: Legal Operations & Commission Summary */}
      <section className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h2 className="text-sm font-black text-[var(--navy)]">Consultation &amp; Legal Matter Metrics</h2>
              <p className="text-xs text-slate-500">Live platform operations (privileged details hidden)</p>
            </div>
            <Link
              href="/admin/lawyer-consultations"
              className="text-xs font-bold text-[var(--primary-button)] hover:underline"
            >
              Consultations →
            </Link>
          </div>
          <div className="grid gap-3 grid-cols-2 sm:grid-cols-3 text-xs">
            <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3">
              <span className="text-slate-500 font-semibold">Total Consults</span>
              <p className="mt-1 text-lg font-black text-[var(--navy)] tabular-nums">
                {operations.consultationsTotal}
              </p>
              <span className="text-[10px] text-slate-500">
                {operations.consultationsUpcoming} upcoming
              </span>
            </div>
            <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3">
              <span className="text-slate-500 font-semibold">Completed Sessions</span>
              <p className="mt-1 text-lg font-black text-emerald-700 tabular-nums">
                {operations.consultationsCompleted}
              </p>
              <span className="text-[10px] text-slate-500">
                {operations.consultationsCancelled} cancelled/declined
              </span>
            </div>
            <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3">
              <span className="text-slate-500 font-semibold">Legal Matters</span>
              <p className="mt-1 text-lg font-black text-[var(--navy)] tabular-nums">
                {operations.mattersTotal}
              </p>
              <span className="text-[10px] text-slate-500">
                {operations.activeMatters} active dossiers
              </span>
            </div>
            <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3">
              <span className="text-slate-500 font-semibold">Conflict Alerts</span>
              <p className={`mt-1 text-lg font-black tabular-nums ${operations.conflictFlaggedMatters > 0 ? "text-rose-700" : "text-[var(--navy)]"}`}>
                {operations.conflictFlaggedMatters}
              </p>
              <span className="text-[10px] text-slate-500">
                {operations.conflictPotentialMatters} potential
              </span>
            </div>
            <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3">
              <span className="text-slate-500 font-semibold">Online vs Chamber</span>
              <p className="mt-1 text-lg font-black text-[var(--navy)] tabular-nums">
                {operations.onlineCount} / {operations.inPersonCount}
              </p>
              <span className="text-[10px] text-slate-500">Video / In-Person</span>
            </div>
            <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3">
              <span className="text-slate-500 font-semibold">Client Satisfaction</span>
              <p className="mt-1 text-lg font-black text-[var(--navy)] tabular-nums flex items-center gap-1">
                <Star className="h-4 w-4 text-amber-500 fill-amber-400" />
                {operations.reviewsTotal > 0 ? operations.averageRating.toFixed(1) : "—"}
              </p>
              <span className="text-[10px] text-slate-500">
                {operations.reviewsTotal} client review{operations.reviewsTotal === 1 ? "" : "s"}
              </span>
            </div>
          </div>
        </div>

        {/* Financial & Commission Governance */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h2 className="text-sm font-black text-[var(--navy)]">Legal Services Revenue &amp; Commission</h2>
              <p className="text-xs text-slate-500">Governed by Centralized Commission Management</p>
            </div>
            <Link
              href="/admin/commission-management?module=LAWYERS"
              className="inline-flex items-center gap-1 text-xs font-bold text-[var(--primary-button)] hover:underline"
            >
              Configure Rule ({commissionPct}%) →
            </Link>
          </div>
          <div className="grid gap-3 sm:grid-cols-3 text-xs">
            <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3">
              <span className="text-slate-500 font-semibold flex items-center gap-1">
                <IndianRupee className="h-3.5 w-3.5" /> Gross Consult Revenue
              </span>
              <p className="mt-1 text-lg font-black text-[var(--navy)] tabular-nums">
                {formatPaise(finance.grossPaidMinor)}
              </p>
              <span className="text-[10px] text-slate-500">
                {finance.paidCount} paid order{finance.paidCount === 1 ? "" : "s"}
              </span>
            </div>
            <div className="rounded-xl border border-rose-100 bg-rose-50/40 p-3">
              <span className="text-rose-700 font-semibold">Platform Commission</span>
              <p className="mt-1 text-lg font-black text-[var(--primary-button)] tabular-nums">
                {formatPaise(finance.platformCommissionMinor)}
              </p>
              <span className="text-[10px] text-slate-600">
                Active Rule: {commissionPct}% ({finance.commissionRateBps} bps)
              </span>
            </div>
            <div className="rounded-xl border border-emerald-100 bg-emerald-50/40 p-3">
              <span className="text-emerald-800 font-semibold">Advocate Net Share</span>
              <p className="mt-1 text-lg font-black text-emerald-700 tabular-nums">
                {formatPaise(finance.advocateNetMinor)}
              </p>
              <span className="text-[10px] text-slate-600">
                {finance.liveCount} Live · {finance.sandboxCount} Sandbox
              </span>
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50 px-3.5 py-2.5 text-[11px] text-slate-600">
            <span>
              Financial settlements and commission rate versioning live in centralized Platform Finance.
            </span>
            <div className="flex items-center gap-3 font-bold">
              <Link href="/admin/transactions?module=LAWYERS" className="text-[var(--navy)] hover:underline">
                View Transactions
              </Link>
              <Link
                href="/admin/commission-management?module=LAWYERS"
                className="text-[var(--primary-button)] hover:underline"
              >
                Edit Rate
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Donut Chart + Pending Advocate Applications */}
      <section className="grid gap-4 lg:grid-cols-[0.95fr_1.45fr]">
        <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
          <div className="border-b border-slate-100 pb-3">
            <h2 className="text-sm font-black text-[var(--navy)]">Verification Distribution</h2>
            <p className="text-xs text-slate-500">Live credential status across registered advocates</p>
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-6">
            <div className="relative flex h-36 w-36 shrink-0 items-center justify-center">
              <svg viewBox="0 0 140 140" className="h-36 w-36 -rotate-90" role="img" aria-label="Verification status chart">
                <circle cx="70" cy="70" r={radius} fill="none" stroke="#F1F5F9" strokeWidth="18" />
                {donutSegments.map((seg) => {
                  const pct = seg.count / donutTotal;
                  const dash = pct * circumference;
                  const gap = circumference - dash;
                  const offset = runningOffset;
                  runningOffset -= dash;
                  if (seg.count <= 0) return null;
                  return (
                    <circle
                      key={seg.label}
                      cx="70"
                      cy="70"
                      r={radius}
                      fill="none"
                      stroke={seg.color}
                      strokeWidth="18"
                      strokeDasharray={`${dash} ${gap}`}
                      strokeDashoffset={offset}
                    />
                  );
                })}
              </svg>
              <div className="absolute text-center">
                <p className="text-xl font-black text-[var(--navy)] tabular-nums">{statusCounts.totalProfiles}</p>
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Advocates</p>
              </div>
            </div>

            <div className="flex-1 w-full space-y-2 text-xs">
              {donutSegments.map((seg) => (
                <div key={seg.label} className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full shrink-0" style={{ backgroundColor: seg.color }} />
                    <span className="font-medium text-slate-700">{seg.label}</span>
                  </div>
                  <span className="font-bold text-[var(--navy)] tabular-nums">{seg.count}</span>
                </div>
              ))}
            </div>
          </div>
        </article>

        {/* Pending Verification Queue */}
        <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h2 className="text-sm font-black text-[var(--navy)]">Pending Advocate Applications</h2>
              <p className="text-xs text-slate-500">Bar Council verification &amp; readiness priority list</p>
            </div>
            <Link
              href="/admin/pending-lawyers"
              className="text-xs font-bold text-[var(--primary-button)] hover:underline"
            >
              Open Queue ({statusCounts.pendingReview}) →
            </Link>
          </div>

          {data.pendingHighlight.length === 0 ? (
            <LawyerEmptyState
              title="No Pending Advocate Applications"
              description="All submitted Bar Council advocate applications have been reviewed."
              icon="shield"
              primaryAction={{ label: "Browse Verified Advocates", href: "/admin/verified-lawyers" }}
            />
          ) : (
            <div className="divide-y divide-slate-100">
              {data.pendingHighlight.map((row) => (
                <div
                  key={row.requestId}
                  className="py-3 flex flex-wrap items-center justify-between gap-3 text-xs"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-[var(--navy)]">{row.name}</span>
                      <span className="rounded-md bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-slate-700">
                        {row.barCouncilId}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 truncate">
                      {row.primaryPracticeArea} · {row.city} · {row.experienceYears} yrs ·{" "}
                      <span className={row.documentsCount > 0 ? "text-emerald-700 font-semibold" : "text-amber-700 font-semibold"}>
                        {row.documentsCount} doc{row.documentsCount === 1 ? "" : "s"} uploaded
                      </span>{" "}
                      · {row.completenessPercent}% profile score
                    </p>
                  </div>

                  <Link
                    href={`/admin/lawyer-application/${row.userId}`}
                    className="inline-flex items-center gap-1 rounded-xl bg-[var(--rose-soft)] border border-[var(--rose-border)] px-3 py-1.5 text-xs font-bold text-[var(--primary-button)] hover:bg-rose-100 transition-colors shrink-0"
                  >
                    <ClipboardCheck className="h-3.5 w-3.5" />
                    Inspect Credentials
                  </Link>
                </div>
              ))}
            </div>
          )}
        </article>
      </section>

      {/* Recent Legal Matters & Recent Verification History */}
      <section className="grid gap-4 lg:grid-cols-2">
        <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h2 className="text-sm font-black text-[var(--navy)]">Confidential Legal Matter Oversight</h2>
              <p className="text-xs text-slate-500">Operational status &amp; conflict-of-interest indicators</p>
            </div>
            <Link
              href="/admin/lawyer-matters"
              className="text-xs font-bold text-[var(--primary-button)] hover:underline"
            >
              All Matters →
            </Link>
          </div>

          {data.recentMattersHighlight.length === 0 ? (
            <LawyerEmptyState
              title="No Legal Matters Recorded"
              description="Intake dossiers and Bar Council conflict-screening indicators will appear here once consultations create client matters."
              icon="briefcase"
            />
          ) : (
            <div className="divide-y divide-slate-100">
              {data.recentMattersHighlight.map((m) => (
                <div key={m.id} className="py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-mono text-[11px] font-bold text-[var(--primary-button)]">
                        {m.matterNumber}
                      </span>
                      <ConflictStatusBadge status={m.conflictStatus} />
                    </div>
                    <p className="font-bold text-[var(--navy)] mt-0.5 truncate">{m.title}</p>
                    <p className="text-[11px] text-slate-500">
                      {m.lawyerName} · Client Initials: {m.clientInitials} · {m.category}
                    </p>
                  </div>
                  <LegalMatterStatusBadge status={m.status} />
                </div>
              ))}
            </div>
          )}
        </article>

        <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h2 className="text-sm font-black text-[var(--navy)]">Recent Verification Decisions</h2>
              <p className="text-xs text-slate-500">Audit trail of Bar Council credential reviews</p>
            </div>
            <Link href="/admin/audit?module=LAWYERS" className="text-xs font-bold text-[var(--primary-button)] hover:underline">
              Full Audit Log →
            </Link>
          </div>

          {data.recentActivity.length === 0 ? (
            <LawyerEmptyState
              title="No Verification Activity Yet"
              description="Verification approvals, correction requests, and status transitions appear here."
              icon="scale"
            />
          ) : (
            <div className="divide-y divide-slate-100">
              {data.recentActivity.map((item) => (
                <div key={item.id} className="py-3 flex items-start justify-between gap-3 text-xs">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        href={`/admin/lawyer-application/${item.userId}`}
                        className="font-bold text-[var(--navy)] hover:text-[var(--primary-button)] hover:underline"
                      >
                        {item.lawyerName}
                      </Link>
                      <LawyerVerificationBadge status={item.toStatus} />
                    </div>
                    {item.note ? <p className="text-[11px] text-slate-600 line-clamp-2">{item.note}</p> : null}
                  </div>
                  <span className="text-[11px] text-slate-400 shrink-0 tabular-nums">
                    {new Date(item.createdAt).toLocaleDateString("en-IN", { day: "2-digit", month: "short" })}
                  </span>
                </div>
              ))}
            </div>
          )}
        </article>
      </section>

      {/* Dynamic Hero Banner CMS */}
      <LawyerBannerAdminCard />

      {/* Workspace Quick Navigation */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <span className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
          <Scale className="h-4 w-4 text-[var(--primary-button)]" />
          Women Lawyers Workspaces
        </span>
        <div className="flex flex-wrap gap-2 text-xs font-bold">
          {[
            ["Pending Queue", "/admin/pending-lawyers"],
            ["Verified Advocates", "/admin/verified-lawyers"],
            ["Changes Requested", "/admin/changes-requested-lawyers"],
            ["Rejected Applications", "/admin/rejected-lawyers"],
            ["Suspended Advocates", "/admin/suspended-lawyers"],
            ["Consultations", "/admin/lawyer-consultations"],
            ["Legal Matters", "/admin/lawyer-matters"],
            ["Central Commission", "/admin/commission-management?module=LAWYERS"],
          ].map(([label, href]) => (
            <Link
              key={href}
              href={href}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-slate-700 hover:border-[var(--rose-border)] hover:bg-[var(--rose-soft)] hover:text-[var(--primary-button)] transition-colors"
            >
              <CheckCircle2 className="h-3 w-3 opacity-60" />
              {label}
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
