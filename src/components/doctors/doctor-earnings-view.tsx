"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Activity,
  Banknote,
  Check,
  Copy,
  CreditCard,
  Download,
  Landmark,
  Percent,
  RefreshCw,
  RotateCcw,
  Search,
  TrendingUp,
  Wallet,
  X,
  XCircle,
} from "lucide-react";
import { api } from "@/lib/api-client";
import { formatPaise } from "@/lib/money";
import { PaginationControls } from "@/components/doctors/pagination-controls";
import { useToasts } from "@/components/ui/toast";

export type EarningsOrderRow = {
  id: string;
  bookingId: string | null;
  provider: string;
  providerPaymentId: string | null;
  status: string;
  amountMinor: number;
  commissionRateBps: number;
  commissionMinor: number;
  refundedMinor: number;
  netMinor: number;
  createdAt: string;
  paidAt: string | null;
  booking: {
    id: string;
    startsAt: string;
    endsAt: string;
    mode: string | null;
    status: string;
    memberName: string;
  } | null;
  refunds: Array<{
    id: string;
    amountMinor: number;
    status: string;
    reason: string;
    createdAt: string;
  }>;
};

export type EarningsResponse = {
  items: EarningsOrderRow[];
  total: number;
  page: number;
  pageSize: number;
  pageCount: number;
  summary: {
    grossMinor: number;
    commissionMinor: number;
    refundedMinor: number;
    netMinor: number;
    paidCount: number;
    pendingPaymentCount: number;
    pendingPaymentMinor: number;
    paidOutMinor: number;
    pendingSettlementMinor: number;
    lastPayoutAt: string | null;
    freeConsultationsUsed: number;
    freeConsultationsLimit: number | null;
    maskedPayoutAccount: string | null;
    upiId: string | null;
  };
  revenueSeries: Array<{ label: string; grossMinor: number; commissionMinor: number; netMinor: number }>;
  modeBreakdown: Array<{ mode: string; count: number; grossMinor: number; commissionMinor: number; netMinor: number }>;
  recentActivity: Array<{ id: string; type: string; title: string; amountMinor: number; status: string; timestamp: string }>;
  payouts: Array<{ id: string; amountMinor: number; status: string; reference: string | null; createdAt: string }>;
};

const PERIODS = [
  { key: "this_month", label: "This Month" },
  { key: "last_month", label: "Last Month" },
  { key: "last_3_months", label: "Last 3 Months" },
  { key: "this_year", label: "This Year" },
  { key: "all_time", label: "All Time" },
  { key: "custom", label: "Custom Range" },
];

function humanMode(mode: string | null | undefined) {
  if (mode === "VIDEO") return "Video Consultation";
  if (mode === "AUDIO") return "Audio Consultation";
  if (mode === "CHAT") return "Chat Consultation";
  if (mode === "ONLINE") return "Online Consultation";
  return "In-Person Consultation";
}

function humanPaymentStatus(status: string) {
  if (status === "PAID") return "Payment Successful";
  if (status === "PENDING" || status === "CREATED") return "Awaiting Payment";
  if (status === "REFUNDED") return "Refunded";
  if (status === "PARTIALLY_REFUNDED") return "Partially Refunded";
  if (status === "FAILED") return "Payment Failed";
  return status;
}

function payoutStatusLabel(orderStatus: string, bookingStatus?: string | null) {
  if (orderStatus === "REFUNDED" || bookingStatus === "REFUNDED") return "Reversed";
  if (orderStatus === "PAID") return "Pending Settlement";
  if (orderStatus === "PENDING" || orderStatus === "CREATED") return "Awaiting Payment";
  return "Not Eligible";
}

function formatDate(iso: string) {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(iso));
}

function formatDateTime(iso: string) {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(iso));
}

export function DoctorEarningsView({ initialData }: { initialData: EarningsResponse }) {
  const push = useToasts((state) => state.push);

  const [data, setData] = useState<EarningsResponse>(initialData);
  const [period, setPeriod] = useState("all_time");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [q, setQ] = useState("");
  const [paymentStatus, setPaymentStatus] = useState("ALL");
  const [payoutStatus, setPayoutStatus] = useState("ALL");
  const [mode, setMode] = useState("ALL");
  const [sort, setSort] = useState("newest");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [detailsRow, setDetailsRow] = useState<EarningsOrderRow | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const fetchEarnings = useCallback(
    async (overrides?: Partial<{
      period: string;
      from: string;
      to: string;
      q: string;
      paymentStatus: string;
      payoutStatus: string;
      mode: string;
      sort: string;
      page: number;
      pageSize: number;
    }>) => {
      setLoading(true);
      setErrorMsg(null);
      const next = {
        period,
        from,
        to,
        q,
        paymentStatus,
        payoutStatus,
        mode,
        sort,
        page,
        pageSize,
        ...overrides,
      };
      const sp = new URLSearchParams();
      sp.set("period", next.period);
      if (next.period === "custom") {
        if (next.from) sp.set("from", next.from);
        if (next.to) sp.set("to", next.to);
      }
      if (next.q.trim()) sp.set("q", next.q.trim());
      if (next.paymentStatus !== "ALL") sp.set("paymentStatus", next.paymentStatus);
      if (next.payoutStatus !== "ALL") sp.set("payoutStatus", next.payoutStatus);
      if (next.mode !== "ALL") sp.set("mode", next.mode);
      sp.set("sort", next.sort);
      sp.set("page", String(next.page));
      sp.set("pageSize", String(next.pageSize));

      try {
        const res = await api<EarningsResponse>(`/api/doctors/provider/earnings?${sp.toString()}`);
        setData(res);
      } catch {
        setErrorMsg("Unable to load financial records right now. Please try again.");
      } finally {
        setLoading(false);
      }
    },
    [period, from, to, q, paymentStatus, payoutStatus, mode, sort, page, pageSize],
  );

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setDetailsRow(null);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  function exportCsv() {
    if (data.items.length === 0) {
      push("No financial records to export for the current view.", "err");
      return;
    }
    const headers = [
      "AppointmentRef",
      "Patient",
      "Mode",
      "Date",
      "GrossINR",
      "PaymentStatus",
      "TransactionRef",
      "CommissionRatePct",
      "PlatformCommissionINR",
      "NetEarningsINR",
      "PayoutStatus",
    ];
    const rows = data.items.map((r) => [
      r.bookingId || r.id,
      `"${(r.booking?.memberName || "Patient").replace(/"/g, '""')}"`,
      humanMode(r.booking?.mode),
      formatDate(r.booking?.startsAt || r.createdAt),
      (r.amountMinor / 100).toFixed(2),
      humanPaymentStatus(r.status),
      r.providerPaymentId || r.id,
      (r.commissionRateBps / 100).toFixed(2),
      (r.commissionMinor / 100).toFixed(2),
      (r.netMinor / 100).toFixed(2),
      payoutStatusLabel(r.status, r.booking?.status),
    ]);
    const csv = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `fightdfear-earnings-${period}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    push("Financial statement exported.", "ok");
  }

  const periodLabel = PERIODS.find((p) => p.key === period)?.label || "All Time";
  const chartSeries = data.revenueSeries.map((pt) => ({
    label: pt.label,
    gross: Number((pt.grossMinor / 100).toFixed(2)),
    commission: Number((pt.commissionMinor / 100).toFixed(2)),
    net: Number((pt.netMinor / 100).toFixed(2)),
  }));

  const donutData = [
    { name: "Net Earnings", value: data.summary.netMinor, color: "#059669" },
    { name: "Platform Commission", value: data.summary.commissionMinor, color: "#F43F5E" },
    ...(data.summary.refundedMinor > 0
      ? [{ name: "Refunds", value: data.summary.refundedMinor, color: "#D97706" }]
      : []),
  ].filter((d) => d.value > 0);
  const donutTotal = donutData.reduce((s, d) => s + d.value, 0);

  const freeRemaining =
    data.summary.freeConsultationsLimit !== null
      ? Math.max(0, data.summary.freeConsultationsLimit - data.summary.freeConsultationsUsed)
      : "Unlimited";

  return (
    <div className="w-full min-w-0 space-y-6 animate-in fade-in duration-200">
      {/* Header */}
      <header className="rounded-3xl border border-[#FECDD3] bg-gradient-to-br from-[#FFF1F2] via-white to-[#FFF1F2]/60 p-5 shadow-xs sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[#64748B]">
              <Link href="/doctors/dashboard" className="hover:text-[#F43F5E] hover:underline">
                Doctor Portal
              </Link>
              <span>/</span>
              <span className="font-bold text-[#0F172A]">Earnings</span>
              <span className="rounded-full border border-[#FECDD3] bg-white px-2.5 py-0.5 text-[11px] font-bold text-[#E11D48]">
                Period: {periodLabel}
              </span>
            </div>
            <h1 className="text-2xl font-extrabold tracking-tight text-[#0F172A] sm:text-3xl">
              Earnings &amp; Financial Overview
            </h1>
            <p className="max-w-2xl text-sm text-[#64748B]">
              Summary metrics and charts reflect <strong>{periodLabel}</strong>; payout totals reflect lifetime recorded settlements.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <select
              aria-label="Reporting period"
              value={period}
              onChange={(e) => {
                const nextPeriod = e.target.value;
                setPeriod(nextPeriod);
                setPage(1);
                if (nextPeriod !== "custom") {
                  void fetchEarnings({ period: nextPeriod, page: 1 });
                }
              }}
              className="min-h-[40px] rounded-xl border border-[#E2E8F0] bg-white px-3 text-xs font-bold text-[#0F172A]"
            >
              {PERIODS.map((p) => (
                <option key={p.key} value={p.key}>
                  {p.label}
                </option>
              ))}
            </select>
            {period === "custom" ? (
              <div className="flex flex-wrap items-center gap-1.5">
                <input
                  type="date"
                  value={from}
                  onChange={(e) => setFrom(e.target.value)}
                  className="min-h-[40px] rounded-xl border border-[#E2E8F0] bg-white px-2.5 text-xs"
                />
                <input
                  type="date"
                  value={to}
                  onChange={(e) => setTo(e.target.value)}
                  className="min-h-[40px] rounded-xl border border-[#E2E8F0] bg-white px-2.5 text-xs"
                />
                <button
                  type="button"
                  onClick={() => {
                    setPage(1);
                    void fetchEarnings({ period: "custom", page: 1 });
                  }}
                  className="min-h-[40px] rounded-xl bg-[#F43F5E] px-3 text-xs font-bold text-white"
                >
                  Apply
                </button>
              </div>
            ) : null}
            <button
              type="button"
              onClick={exportCsv}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#FECDD3] bg-white px-3.5 text-xs font-bold text-[#E11D48] hover:bg-[#FFF1F2]"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Export Statement</span>
            </button>
            <button
              type="button"
              disabled={loading}
              onClick={() => void fetchEarnings()}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-3.5 text-xs font-bold text-[#0F172A] hover:bg-slate-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin text-[#F43F5E]" : ""}`} />
              <span>Refresh</span>
            </button>
          </div>
        </div>
      </header>

      {/* 6 Summary Cards */}
      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <div className="rounded-2xl border border-[#0F172A] bg-[#0F172A] p-4 text-white shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#FECDD3]">Net Earnings</span>
            <Wallet className="h-4 w-4 text-[#F43F5E]" />
          </div>
          <p className="mt-2 text-2xl font-black">{formatPaise(data.summary.netMinor)}</p>
          <p className="mt-0.5 text-[11px] text-slate-300">{periodLabel} doctor share</p>
        </div>

        <div className="rounded-2xl border border-[#E2E8F0] border-t-4 border-t-[#F43F5E] bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-[#64748B]">Gross Revenue</span>
            <TrendingUp className="h-4 w-4 text-[#F43F5E]" />
          </div>
          <p className="mt-2 text-xl font-black text-[#0F172A]">{formatPaise(data.summary.grossMinor)}</p>
          <p className="mt-0.5 text-[11px] text-[#64748B]">Collected payments</p>
        </div>

        <div className="rounded-2xl border border-[#E2E8F0] border-t-4 border-t-[#E11D48] bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-[#64748B]">Platform Commission</span>
            <Percent className="h-4 w-4 text-[#E11D48]" />
          </div>
          <p className="mt-2 text-xl font-black text-[#0F172A]">{formatPaise(data.summary.commissionMinor)}</p>
          <p className="mt-0.5 text-[11px] text-[#64748B]">Admin-configured snapshot</p>
        </div>

        <div className="rounded-2xl border border-[#E2E8F0] border-t-4 border-t-[#059669] bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-[#64748B]">Paid Consultations</span>
            <CreditCard className="h-4 w-4 text-[#059669]" />
          </div>
          <p className="mt-2 text-xl font-black text-[#0F172A]">{data.summary.paidCount}</p>
          <p className="mt-0.5 text-[11px] text-[#64748B]">Verified paid visits</p>
        </div>

        <div className="rounded-2xl border border-[#E2E8F0] border-t-4 border-t-[#D97706] bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-[#64748B]">Pending Payments</span>
            <Banknote className="h-4 w-4 text-[#D97706]" />
          </div>
          <p className="mt-2 text-xl font-black text-[#D97706]">{formatPaise(data.summary.pendingPaymentMinor)}</p>
          <p className="mt-0.5 text-[11px] text-[#64748B]">{data.summary.pendingPaymentCount} awaiting payment</p>
        </div>

        <div className="rounded-2xl border border-[#E2E8F0] border-t-4 border-t-[#059669] bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-[#64748B]">Completed Payouts</span>
            <Landmark className="h-4 w-4 text-[#059669]" />
          </div>
          <p className="mt-2 text-xl font-black text-[#059669]">{formatPaise(data.summary.paidOutMinor)}</p>
          <p className="mt-0.5 text-[11px] text-[#64748B]">Transferred to bank</p>
        </div>
      </section>

      {/* Two-Column Analytics */}
      <section className="grid gap-5 lg:grid-cols-[1.4fr_1fr]">
        <div className="rounded-3xl border border-[#E2E8F0] bg-white p-5 shadow-xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-extrabold text-[#0F172A]">Revenue Overview</h2>
              <p className="text-xs text-[#64748B]">Gross revenue, platform commission, and net earnings ({periodLabel})</p>
            </div>
            <div className="flex items-center gap-3 text-[11px] font-semibold">
              <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full bg-[#0F172A]" />Gross</span>
              <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full bg-[#F43F5E]" />Commission</span>
              <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full bg-[#059669]" />Net</span>
            </div>
          </div>

          {chartSeries.length === 0 ? (
            <div className="flex h-56 items-center justify-center rounded-2xl border border-dashed border-[#E2E8F0] bg-[#F8FAFC] text-xs text-[#64748B]">
              No paid consultations recorded in this reporting period.
            </div>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartSeries} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#64748B" }} />
                  <YAxis tick={{ fontSize: 11, fill: "#64748B" }} />
                  <Tooltip formatter={(val: number) => `₹${Number(val).toFixed(2)}`} />
                  <Area type="monotone" dataKey="gross" name="Gross (₹)" stroke="#0F172A" fill="#0F172A" fillOpacity={0.08} strokeWidth={2} />
                  <Area type="monotone" dataKey="net" name="Net (₹)" stroke="#059669" fill="#059669" fillOpacity={0.14} strokeWidth={2} />
                  <Area type="monotone" dataKey="commission" name="Commission (₹)" stroke="#F43F5E" fill="#F43F5E" fillOpacity={0.12} strokeWidth={2} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="rounded-3xl border border-[#E2E8F0] bg-white p-5 shadow-xs space-y-4">
          <div>
            <h2 className="text-base font-extrabold text-[#0F172A]">Earnings Breakdown</h2>
            <p className="text-xs text-[#64748B]">Distribution of collected consultation revenue</p>
          </div>

          {donutData.length === 0 ? (
            <div className="flex h-56 items-center justify-center rounded-2xl border border-dashed border-[#E2E8F0] bg-[#F8FAFC] text-xs text-[#64748B]">
              No revenue distribution data yet.
            </div>
          ) : (
            <>
              <div className="h-44 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={donutData} dataKey="value" nameKey="name" innerRadius={48} outerRadius={72} paddingAngle={3}>
                      {donutData.map((entry, idx) => (
                        <Cell key={idx} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(val: number) => formatPaise(Number(val))} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="space-y-2 text-xs">
                {donutData.map((d) => {
                  const pct = donutTotal > 0 ? Math.round((d.value / donutTotal) * 100) : 0;
                  return (
                    <div key={d.name} className="flex items-center justify-between rounded-xl bg-[#F8FAFC] px-3 py-2">
                      <span className="inline-flex items-center gap-2 font-semibold text-[#0F172A]">
                        <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: d.color }} />
                        <span>{d.name}</span>
                      </span>
                      <span className="font-bold text-[#0F172A]">
                        {formatPaise(d.value)} <span className="text-[#64748B]">({pct}%)</span>
                      </span>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>
      </section>

      {/* Payout & Settlement + Mode Breakdown + Free Consultations + Recent Activity */}
      <section className="grid gap-5 lg:grid-cols-2">
        <div className="rounded-3xl border border-[#E2E8F0] bg-white p-5 shadow-xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-extrabold text-[#0F172A]">Payout &amp; Settlement Overview</h2>
              <p className="text-xs text-[#64748B]">
                Paid appointments record eligible earnings; bank transfers occur only on settled payouts.
              </p>
            </div>
            {data.summary.maskedPayoutAccount ? (
              <span className="rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1 text-[11px] font-semibold text-[#334155]">
                Acct: {data.summary.maskedPayoutAccount}
              </span>
            ) : null}
          </div>

          <div className="grid gap-3 sm:grid-cols-3 text-xs">
            <div className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
              <p className="text-[#64748B]">Eligible Net Earnings</p>
              <p className="mt-1 text-base font-black text-[#0F172A]">{formatPaise(data.summary.netMinor)}</p>
            </div>
            <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-3.5">
              <p className="text-amber-900">Pending Settlement</p>
              <p className="mt-1 text-base font-black text-[#D97706]">{formatPaise(data.summary.pendingSettlementMinor)}</p>
            </div>
            <div className="rounded-2xl border border-emerald-200 bg-[#ECFDF5] p-3.5">
              <p className="text-[#059669]">Completed Payouts</p>
              <p className="mt-1 text-base font-black text-[#059669]">{formatPaise(data.summary.paidOutMinor)}</p>
              <p className="mt-0.5 text-[10px] text-[#059669]">
                {data.summary.lastPayoutAt ? `Last: ${formatDate(data.summary.lastPayoutAt)}` : "No payouts yet"}
              </p>
            </div>
          </div>

          <div className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 text-xs flex flex-wrap items-center justify-between gap-2">
            <span className="font-bold text-[#0F172A]">Free Consultations</span>
            <span className="text-[#334155]">
              Used: <strong>{data.summary.freeConsultationsUsed}</strong> · Remaining: <strong>{freeRemaining}</strong> ·
              Limit: <strong>{data.summary.freeConsultationsLimit ?? "Unlimited"}</strong>
            </span>
          </div>
        </div>

        <div className="rounded-3xl border border-[#E2E8F0] bg-white p-5 shadow-xs space-y-4">
          <h2 className="text-base font-extrabold text-[#0F172A]">Mode Revenue &amp; Recent Activity</h2>
          {data.modeBreakdown.length > 0 ? (
            <div className="grid gap-2 sm:grid-cols-2 text-xs">
              {data.modeBreakdown.map((m) => (
                <div key={m.mode} className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-3">
                  <p className="font-bold text-[#0F172A]">{humanMode(m.mode)}</p>
                  <p className="mt-1 text-[11px] text-[#64748B]">
                    {m.count} paid · Gross {formatPaise(m.grossMinor)}
                  </p>
                  <p className="text-xs font-extrabold text-[#059669]">Net {formatPaise(m.netMinor)}</p>
                </div>
              ))}
            </div>
          ) : null}

          <div className="space-y-2">
            <p className="flex items-center gap-1.5 text-xs font-bold text-[#0F172A]">
              <Activity className="h-3.5 w-3.5 text-[#F43F5E]" />
              <span>Recent Financial Activity</span>
            </p>
            {data.recentActivity.length === 0 ? (
              <p className="text-xs text-[#64748B]">No recent financial events in this period.</p>
            ) : (
              <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1 text-xs">
                {data.recentActivity.map((ev) => (
                  <div key={ev.id} className="flex items-center justify-between gap-2 rounded-xl bg-[#F8FAFC] px-3 py-2">
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-[#0F172A]">{ev.title}</p>
                      <p className="text-[10px] text-[#64748B]">{formatDateTime(ev.timestamp)}</p>
                    </div>
                    <span className="shrink-0 font-bold text-[#0F172A]">{formatPaise(ev.amountMinor)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Consultation Financial Records Ledger */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-extrabold text-[#0F172A]">Consultation Financial Records</h2>
          <span className="text-xs text-[#64748B]">{data.total} matching record(s)</span>
        </div>

        <form
          className="grid gap-2.5 rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-xs sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr_1fr_auto]"
          onSubmit={(e) => {
            e.preventDefault();
            setPage(1);
            void fetchEarnings({ page: 1 });
          }}
        >
          <label className="relative flex items-center">
            <Search className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-[#64748B]" />
            <input
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Patient, txn ref, or appointment ref…"
              className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] py-2 pl-8 pr-3 text-xs"
            />
          </label>
          <select
            aria-label="Payment status"
            value={paymentStatus}
            onChange={(e) => setPaymentStatus(e.target.value)}
            className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs font-medium"
          >
            <option value="ALL">All Payment Statuses</option>
            <option value="PAID">Payment Successful</option>
            <option value="PENDING">Pending</option>
            <option value="CREATED">Awaiting Payment</option>
            <option value="REFUNDED">Refunded</option>
            <option value="FAILED">Failed</option>
          </select>
          <select
            aria-label="Payout status"
            value={payoutStatus}
            onChange={(e) => setPayoutStatus(e.target.value)}
            className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs font-medium"
          >
            <option value="ALL">All Payout Statuses</option>
            <option value="PENDING_SETTLEMENT">Pending Settlement</option>
            <option value="AWAITING_PAYMENT">Awaiting Payment</option>
            <option value="REVERSED">Reversed</option>
            <option value="NOT_ELIGIBLE">Not Eligible</option>
          </select>
          <select
            aria-label="Consultation mode"
            value={mode}
            onChange={(e) => setMode(e.target.value)}
            className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs font-medium"
          >
            <option value="ALL">All Modes</option>
            <option value="IN_PERSON">In-Person</option>
            <option value="VIDEO">Video</option>
            <option value="AUDIO">Audio</option>
            <option value="CHAT">Chat</option>
            <option value="ONLINE">Online</option>
          </select>
          <select
            aria-label="Sort order"
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs font-medium"
          >
            <option value="newest">Newest First</option>
            <option value="oldest">Oldest First</option>
            <option value="amount_desc">Amount: High to Low</option>
            <option value="amount_asc">Amount: Low to High</option>
          </select>
          <div className="flex items-center gap-2">
            <button type="submit" className="rounded-xl bg-[#F43F5E] px-4 py-2 text-xs font-bold text-white">
              Apply
            </button>
            <button
              type="button"
              onClick={() => {
                setQ("");
                setPaymentStatus("ALL");
                setPayoutStatus("ALL");
                setMode("ALL");
                setSort("newest");
                setPage(1);
                void fetchEarnings({
                  q: "",
                  paymentStatus: "ALL",
                  payoutStatus: "ALL",
                  mode: "ALL",
                  sort: "newest",
                  page: 1,
                });
              }}
              className="rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs font-semibold text-[#334155]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          </div>
        </form>

        {errorMsg ? (
          <div className="rounded-2xl border border-rose-200 bg-white p-8 text-center">
            <XCircle className="mx-auto h-9 w-9 text-[#DC2626]" />
            <p className="mt-2 text-sm font-bold text-[#0F172A]">{errorMsg}</p>
            <button
              type="button"
              onClick={() => void fetchEarnings()}
              className="mt-3 rounded-xl bg-[#F43F5E] px-4 py-2 text-xs font-bold text-white"
            >
              Retry
            </button>
          </div>
        ) : data.items.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-[#CBD5E1] bg-white p-10 text-center">
            <Wallet className="mx-auto h-9 w-9 text-[#F43F5E]" />
            <p className="mt-2 text-sm font-bold text-[#0F172A]">No financial records match your criteria</p>
            <p className="mt-1 text-xs text-[#64748B]">Try resetting filters or changing the reporting period.</p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto rounded-2xl border border-[#E2E8F0] bg-white shadow-xs">
              <table className="w-full min-w-[960px] text-left text-xs">
                <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                  <tr>
                    <th className="px-3.5 py-3">Appt Ref</th>
                    <th className="px-3.5 py-3">Patient</th>
                    <th className="px-3.5 py-3">Mode</th>
                    <th className="px-3.5 py-3">Date</th>
                    <th className="px-3.5 py-3">Gross</th>
                    <th className="px-3.5 py-3">Payment</th>
                    <th className="px-3.5 py-3">Txn Ref</th>
                    <th className="px-3.5 py-3">Comm %</th>
                    <th className="px-3.5 py-3">Commission</th>
                    <th className="px-3.5 py-3">Net Earnings</th>
                    <th className="px-3.5 py-3">Payout</th>
                    <th className="px-3.5 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {data.items.map((row) => {
                    const txnRef = row.providerPaymentId || row.id;
                    return (
                      <tr key={row.id} className="hover:bg-[#FFF1F2]/30">
                        <td className="px-3.5 py-3 font-mono font-semibold text-[#0F172A]">
                          {(row.bookingId || row.id).slice(0, 8)}
                        </td>
                        <td className="px-3.5 py-3 font-bold text-[#0F172A]">
                          {row.booking?.memberName || "Patient"}
                        </td>
                        <td className="px-3.5 py-3 text-[#334155]">{humanMode(row.booking?.mode)}</td>
                        <td className="px-3.5 py-3 text-[#64748B]">
                          {formatDate(row.booking?.startsAt || row.createdAt)}
                        </td>
                        <td className="px-3.5 py-3 font-bold text-[#0F172A]">{formatPaise(row.amountMinor)}</td>
                        <td className="px-3.5 py-3">
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              row.status === "PAID"
                                ? "bg-[#ECFDF5] text-[#059669]"
                                : row.status === "FAILED"
                                  ? "bg-[#FFF1F2] text-[#DC2626]"
                                  : "bg-amber-50 text-[#D97706]"
                            }`}
                          >
                            {humanPaymentStatus(row.status)}
                          </span>
                        </td>
                        <td className="px-3.5 py-3">
                          <div className="flex items-center gap-1 font-mono text-[11px] text-[#64748B]">
                            <span>{txnRef.slice(0, 10)}…</span>
                            <button
                              type="button"
                              aria-label="Copy transaction reference"
                              onClick={() => {
                                void navigator.clipboard.writeText(txnRef);
                                setCopiedId(row.id);
                                setTimeout(() => setCopiedId(null), 1500);
                              }}
                              className="rounded p-0.5 hover:bg-slate-100"
                            >
                              {copiedId === row.id ? (
                                <Check className="h-3 w-3 text-[#059669]" />
                              ) : (
                                <Copy className="h-3 w-3" />
                              )}
                            </button>
                          </div>
                        </td>
                        <td className="px-3.5 py-3 text-[#334155]">{(row.commissionRateBps / 100).toFixed(1)}%</td>
                        <td className="px-3.5 py-3 font-semibold text-[#E11D48]">
                          {formatPaise(row.commissionMinor)}
                        </td>
                        <td className="px-3.5 py-3 font-extrabold text-[#059669]">
                          {formatPaise(row.netMinor)}
                        </td>
                        <td className="px-3.5 py-3 text-[#334155]">
                          {payoutStatusLabel(row.status, row.booking?.status)}
                        </td>
                        <td className="px-3.5 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => setDetailsRow(row)}
                            className="rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1 text-[11px] font-bold text-[#0F172A] hover:border-[#FECDD3] hover:bg-[#FFF1F2]"
                          >
                            View Details
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <PaginationControls
              page={data.page}
              pageSize={data.pageSize}
              total={data.total}
              pageCount={data.pageCount}
              itemLabel="financial records"
              loading={loading}
              onPageChange={(p) => {
                setPage(p);
                void fetchEarnings({ page: p });
              }}
              onPageSizeChange={(size) => {
                setPageSize(size);
                setPage(1);
                void fetchEarnings({ pageSize: size, page: 1 });
              }}
            />
          </>
        )}
      </section>

      {/* Financial Details Modal */}
      {detailsRow ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="financial-details-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setDetailsRow(null);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/60 p-3 backdrop-blur-xs animate-in fade-in duration-150 sm:p-6"
        >
          <div className="flex max-h-[90vh] w-full max-w-[720px] flex-col overflow-hidden rounded-[22px] border border-[#E2E8F0] bg-white shadow-2xl animate-in zoom-in-95 duration-150">
            <div className="shrink-0 flex items-center justify-between border-b border-[#E2E8F0] bg-[#FFF1F2]/60 px-6 py-4">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#F43F5E]">
                  Financial Record Snapshot
                </p>
                <h2 id="financial-details-title" className="text-lg font-extrabold text-[#0F172A]">
                  {detailsRow.booking?.memberName || "Patient"} · {formatPaise(detailsRow.amountMinor)}
                </h2>
              </div>
              <button
                type="button"
                aria-label="Close financial details"
                onClick={() => setDetailsRow(null)}
                className="rounded-xl border border-[#E2E8F0] bg-white p-2 text-[#64748B]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-4 text-xs">
              <dl className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
                  <dt className="text-[#64748B]">Appointment Reference</dt>
                  <dd className="mt-1 font-mono font-bold text-[#0F172A] [overflow-wrap:anywhere]">
                    {detailsRow.bookingId || "—"}
                  </dd>
                </div>
                <div className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
                  <dt className="text-[#64748B]">Transaction Reference</dt>
                  <dd className="mt-1 font-mono font-bold text-[#0F172A] [overflow-wrap:anywhere]">
                    {detailsRow.providerPaymentId || detailsRow.id}
                  </dd>
                </div>
                <div className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
                  <dt className="text-[#64748B]">Gateway / Environment</dt>
                  <dd className="mt-1 font-bold text-[#0F172A]">{detailsRow.provider}</dd>
                </div>
                <div className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
                  <dt className="text-[#64748B]">Payment &amp; Settlement Status</dt>
                  <dd className="mt-1 font-bold text-[#0F172A]">
                    {humanPaymentStatus(detailsRow.status)} · {payoutStatusLabel(detailsRow.status, detailsRow.booking?.status)}
                  </dd>
                </div>
              </dl>

              <div className="rounded-2xl border border-[#E2E8F0] p-4 space-y-2">
                <div className="flex justify-between">
                  <span className="text-[#64748B]">Gross Amount</span>
                  <span className="font-bold text-[#0F172A]">{formatPaise(detailsRow.amountMinor)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#64748B]">
                    Platform Commission ({(detailsRow.commissionRateBps / 100).toFixed(2)}% snapshot)
                  </span>
                  <span className="font-bold text-[#E11D48]">-{formatPaise(detailsRow.commissionMinor)}</span>
                </div>
                {detailsRow.refundedMinor > 0 ? (
                  <div className="flex justify-between">
                    <span className="text-[#64748B]">Refunded Amount</span>
                    <span className="font-bold text-[#D97706]">-{formatPaise(detailsRow.refundedMinor)}</span>
                  </div>
                ) : null}
                <div className="flex justify-between border-t border-slate-100 pt-2 text-sm font-extrabold">
                  <span className="text-[#0F172A]">Doctor Net Earnings</span>
                  <span className="text-[#059669]">{formatPaise(detailsRow.netMinor)}</span>
                </div>
              </div>
            </div>

            <div className="shrink-0 border-t border-[#E2E8F0] bg-[#F8FAFC] px-6 py-3.5 flex justify-end">
              <button
                type="button"
                onClick={() => setDetailsRow(null)}
                className="rounded-xl bg-[#0F172A] px-5 py-2 text-xs font-bold text-white"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
