"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  Coins,
  CreditCard,
  Download,
  Eye,
  Filter,
  Info,
  Landmark,
  Percent,
  RefreshCcw,
  RotateCcw,
  Search,
  Wallet,
} from "lucide-react";
import { api, ApiClientError } from "@/lib/api-client";
import { PAYMENT_STATUS_LABELS } from "@/lib/admin-ops";
import {
  assertDoctorCommissionsPayload,
  type DoctorCommissionRow,
  type DoctorCommissionsPayload,
} from "@/lib/doctor-admin";
import { formatPaise } from "@/lib/money";
import { formatWhen } from "@/lib/time";
import {
  AdminDetailDrawer,
  AdminKpiCard,
  AdminOpsHeader,
  AdminPaginationBar,
  RefreshActionButton,
  StaleDataAlert,
  TonePill,
} from "@/components/admin/admin-ops-shared";
import { DoctorEmptyState } from "@/components/admin/doctors/doctor-shared-ui";
import { useToasts } from "@/components/ui/toast";

function payStatusTone(status: string) {
  if (status === "PAID") return "success";
  if (status === "FAILED") return "error";
  if (status === "REFUNDED" || status === "PARTIALLY_REFUNDED") return "warning";
  return "neutral";
}

export function DoctorCommissionsClient({
  initialData,
}: {
  initialData: DoctorCommissionsPayload;
}) {
  const pushToast = useToasts((s) => s.push);
  const [data, setData] = useState<DoctorCommissionsPayload>(initialData);
  const [loading, setLoading] = useState(false);
  const [syncError, setSyncError] = useState<{ message: string; status?: number } | null>(null);

  const [q, setQ] = useState("");
  const [paymentStatus, setPaymentStatus] = useState("ALL");
  const [environment, setEnvironment] = useState("ALL");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [sort, setSort] = useState("created_desc");
  const [page, setPage] = useState(initialData.pagination.page);
  const [pageSize, setPageSize] = useState(initialData.pagination.pageSize);

  const [selectedTxn, setSelectedTxn] = useState<DoctorCommissionRow | null>(null);

  const seqRef = useRef(0);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => () => abortRef.current?.abort(), []);

  function buildSearchParams(overrides?: Partial<{
    page: number;
    pageSize: number;
    q: string;
    paymentStatus: string;
    environment: string;
    dateFrom: string;
    dateTo: string;
    sort: string;
  }>) {
    const sp = new URLSearchParams({
      page: String(overrides?.page ?? page),
      pageSize: String(overrides?.pageSize ?? pageSize),
      sort: overrides?.sort ?? sort,
    });
    const nextQ = overrides?.q ?? q;
    const nextStatus = overrides?.paymentStatus ?? paymentStatus;
    const nextEnv = overrides?.environment ?? environment;
    const nextFrom = overrides?.dateFrom ?? dateFrom;
    const nextTo = overrides?.dateTo ?? dateTo;
    if (nextQ.trim()) sp.set("q", nextQ.trim());
    if (nextStatus !== "ALL") sp.set("paymentStatus", nextStatus);
    if (nextEnv !== "ALL") sp.set("environment", nextEnv);
    if (nextFrom) sp.set("dateFrom", nextFrom);
    if (nextTo) sp.set("dateTo", nextTo);
    return sp;
  }

  async function loadCommissions(overrides?: Parameters<typeof buildSearchParams>[0]) {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const seq = ++seqRef.current;

    const sp = buildSearchParams(overrides);
    setLoading(true);
    setSyncError(null);
    try {
      const raw = await api<DoctorCommissionsPayload>(`/api/admin/doctors/commissions?${sp.toString()}`, {
        cache: "no-store",
        signal: controller.signal,
      });
      if (seq !== seqRef.current) return;
      const validated = assertDoctorCommissionsPayload(raw);
      setData(validated);
      setPage(validated.pagination.page);
      setPageSize(validated.pagination.pageSize);
    } catch (err) {
      if ((err as Error)?.name === "AbortError" || seq !== seqRef.current) return;
      const msg = err instanceof Error ? err.message : "Failed to load doctor financial records.";
      const status = err instanceof ApiClientError ? err.status : undefined;
      setSyncError({ message: msg, status });
      pushToast(msg, "err");
    } finally {
      if (seq === seqRef.current) setLoading(false);
    }
  }

  function handleReset() {
    setQ("");
    setPaymentStatus("ALL");
    setEnvironment("ALL");
    setDateFrom("");
    setDateTo("");
    setSort("created_desc");
    void loadCommissions({
      page: 1,
      q: "",
      paymentStatus: "ALL",
      environment: "ALL",
      dateFrom: "",
      dateTo: "",
      sort: "created_desc",
    });
  }

  const s = data.summary;
  const exportHref = `/api/admin/doctors/commissions/export?${buildSearchParams({ page: 1, pageSize: 100 }).toString()}`;
  const hasFilters = Boolean(q.trim() || paymentStatus !== "ALL" || environment !== "ALL" || dateFrom || dateTo);

  return (
    <div className="space-y-5 pb-12">
      <AdminOpsHeader
        section="Women Doctors"
        pageTitle="Commissions"
        title="Doctor Financial & Commission Analytics"
        subtitle="Immutable consultation order snapshots separating sandbox transactions from live payments, calculated earnings, and settled bank payouts."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <a
              href={exportHref}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-[var(--navy)] hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5 text-[var(--primary-button)]" /> Export CSV
            </a>
            <RefreshActionButton loading={loading} onClick={() => void loadCommissions()} />
            <Link
              href="/admin/commission-management?module=DOCTORS"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--navy)] px-4 py-2 text-xs font-bold text-white hover:bg-slate-800 transition-colors"
            >
              Manage Commission Settings <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        }
      />

      {/* Centralized Rule Banner + Environment Separation */}
      <div className="grid gap-3 lg:grid-cols-12">
        <div className="lg:col-span-7 rounded-2xl border border-slate-200 bg-slate-50/90 p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs">
          <div className="space-y-1">
            <p className="font-black text-[var(--navy)] flex items-center gap-1.5">
              <Percent className="h-4 w-4 text-[var(--primary-button)]" />
              Active Women Doctors Commission Rule: {data.activeRule.percentLabel} ({data.activeRule.rateBps} bps · v{data.activeRule.version})
            </p>
            <p className="text-slate-600">
              Rates are configured exclusively in Centralized Commission Management. Existing transactions always preserve their historical snapshot rate.
            </p>
          </div>
          <Link
            href="/admin/commission-management?module=DOCTORS"
            className="shrink-0 rounded-xl border border-[var(--rose-border)] bg-[var(--rose-soft)] px-3 py-2 font-bold text-[var(--primary-button)] hover:bg-rose-100"
          >
            Open Central Config →
          </Link>
        </div>

        <div className="lg:col-span-5 rounded-2xl border border-amber-200 bg-amber-50/80 p-4 text-xs text-amber-950 flex items-start gap-2.5">
          <Info className="h-4 w-4 text-amber-700 shrink-0 mt-0.5" />
          <div className="space-y-0.5">
            <p className="font-bold">Sandbox vs Live Separation ({data.isFiltered ? "Filtered View" : "All Orders"})</p>
            <p>
              <strong>Sandbox (Non-Cash Test):</strong> {formatPaise(s.sandboxGrossMinor)} gross ({formatPaise(s.sandboxCommissionMinor)} fee)
            </p>
            <p>
              <strong>Live (Razorpay Cash):</strong> {formatPaise(s.liveGrossMinor)} gross ({formatPaise(s.liveCommissionMinor)} fee)
            </p>
          </div>
        </div>
      </div>

      {/* 6 Financial KPIs */}
      <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <AdminKpiCard
          label="Gross Recorded Payments"
          value={formatPaise(s.grossRecordedMinor)}
          subtext={`${s.paidCount} settled / refunded`}
          icon={CreditCard}
          accent="navy"
        />
        <AdminKpiCard
          label="Platform Commission"
          value={formatPaise(s.platformCommissionMinor)}
          subtext="Immutable order ledger"
          icon={Coins}
          accent="rose"
        />
        <AdminKpiCard
          label="Calculated Doctor Share"
          value={formatPaise(s.doctorShareMinor)}
          subtext="Earnings net of commission"
          icon={Wallet}
          accent="emerald"
        />
        <AdminKpiCard
          label="Refund Adjustments"
          value={formatPaise(s.refundedMinor)}
          subtext="Recorded order refunds"
          icon={RefreshCcw}
          accent="amber"
        />
        <AdminKpiCard
          label="Successful Payments"
          value={s.paidCount}
          subtext="Verified order count"
          icon={CheckCircle2}
          accent="emerald"
        />
        <AdminKpiCard
          label="Settled Bank Payouts"
          value={formatPaise(s.settledPayoutsMinor)}
          subtext="Pre-payout receivable mode"
          icon={Landmark}
          accent="navy"
        />
      </div>

      <StaleDataAlert error={syncError} onRetry={() => void loadCommissions()} onDismiss={() => setSyncError(null)} />

      {/* Filter Bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void loadCommissions({ page: 1 });
        }}
        className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-[0_1px_3px_rgba(0,0,0,0.04)] space-y-3"
      >
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-5">
          <div className="lg:col-span-2">
            <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Search Doctor or Transaction Reference
            </label>
            <div className="relative mt-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Order ID, payment ID, doctor or member name..."
                className="has-left-icon w-full rounded-xl border border-slate-200 bg-white pr-3 py-2 text-xs text-[var(--navy)]"
              />
            </div>
          </div>

          <div>
            <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Payment Status</label>
            <select
              aria-label="Payment Status Filter"
              value={paymentStatus}
              onChange={(e) => {
                const next = e.target.value;
                setPaymentStatus(next);
                void loadCommissions({ page: 1, paymentStatus: next });
              }}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-[var(--navy)]"
            >
              <option value="ALL">All Payment States</option>
              <option value="PAID">Settled (PAID)</option>
              <option value="PENDING">Pending</option>
              <option value="FAILED">Failed</option>
              <option value="PARTIALLY_REFUNDED">Partially Refunded</option>
              <option value="REFUNDED">Refunded</option>
            </select>
          </div>

          <div>
            <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Environment</label>
            <select
              aria-label="Payment Environment Filter"
              value={environment}
              onChange={(e) => {
                const next = e.target.value;
                setEnvironment(next);
                void loadCommissions({ page: 1, environment: next });
              }}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-[var(--navy)]"
            >
              <option value="ALL">All Environments</option>
              <option value="SANDBOX">Sandbox (Test)</option>
              <option value="RAZORPAY">Razorpay (Live)</option>
            </select>
          </div>

          <div>
            <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Sort Order</label>
            <select
              aria-label="Commissions Sort Order"
              value={sort}
              onChange={(e) => {
                const next = e.target.value;
                setSort(next);
                void loadCommissions({ page: 1, sort: next });
              }}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-[var(--navy)]"
            >
              <option value="created_desc">Newest Transactions</option>
              <option value="created_asc">Oldest Transactions</option>
              <option value="amount_desc">Highest Amount</option>
              <option value="amount_asc">Lowest Amount</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-end justify-between gap-3 pt-2 border-t border-slate-100">
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-500">From Date</label>
              <input
                type="date"
                aria-label="Commission From Date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                className="mt-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-[var(--navy)]"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-500">To Date</label>
              <input
                type="date"
                aria-label="Commission To Date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                className="mt-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-[var(--navy)]"
              />
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
            >
              <RotateCcw className="h-3.5 w-3.5" /> Reset
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1 rounded-xl bg-[var(--primary-button)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--primary-button-hover)]"
            >
              <Filter className="h-3.5 w-3.5" /> Apply Filters
            </button>
          </div>
        </div>
      </form>

      {/* Commission Table */}
      <div className="rounded-2xl border border-slate-200/80 bg-white shadow-[0_1px_3px_rgba(0,0,0,0.04)] overflow-hidden">
        {data.items.length === 0 ? (
          <div className="p-6">
            <DoctorEmptyState
              title={hasFilters ? "No matching doctor transactions" : "No Doctor commission records yet"}
              description={
                hasFilters
                  ? "Adjust or clear active search, status, or environment filters."
                  : "Recorded consultation payments and commission snapshots will populate here cleanly."
              }
              icon={hasFilters ? "search" : "sparkles"}
              primaryAction={hasFilters ? { label: "Reset Filters", onClick: handleReset } : undefined}
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="data-table w-full min-w-[820px] xl:min-w-0 [&_th]:!px-2.5 [&_td]:!px-2.5">
              <thead>
                <tr>
                  <th>Transaction Ref</th>
                  <th>Doctor</th>
                  <th>Appointment Ref</th>
                  <th>Environment</th>
                  <th>Gross</th>
                  <th>Rate</th>
                  <th>Commission</th>
                  <th>Doctor Share</th>
                  <th>Refunds</th>
                  <th>Status</th>
                  <th className="sticky right-0 z-10 bg-[#f8fafc] text-right shadow-[-6px_0_10px_-6px_rgba(15,23,42,0.08)] xl:static xl:shadow-none">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((row) => (
                  <tr key={row.orderId}>
                    <td>
                      <p className="font-mono text-xs font-bold text-[var(--navy)]">{row.referenceCode}</p>
                      <p className="text-[11px] text-slate-500">{formatWhen(row.createdAt)}</p>
                    </td>
                    <td className="text-xs">
                      <p className="font-bold text-[var(--navy)]">{row.doctorName}</p>
                      <p className="text-[11px] text-slate-500">{row.doctorSpecialization}</p>
                    </td>
                    <td className="font-mono text-xs text-slate-600">{row.bookingRef || "—"}</td>
                    <td>
                      <TonePill
                        label={row.provider === "RAZORPAY" ? "Live (Razorpay)" : "Sandbox (Test)"}
                        tone={row.provider === "RAZORPAY" ? "info" : "neutral"}
                      />
                    </td>
                    <td className="font-black text-xs text-[var(--navy)] tabular-nums">{formatPaise(row.grossMinor)}</td>
                    <td className="text-xs font-semibold text-slate-600 tabular-nums">{row.appliedPercentLabel}</td>
                    <td className="font-bold text-xs text-[var(--primary-button)] tabular-nums">
                      {formatPaise(row.commissionMinor)}
                    </td>
                    <td className="font-bold text-xs text-emerald-700 tabular-nums">
                      {formatPaise(row.doctorShareMinor)}
                    </td>
                    <td className="text-xs text-slate-600 tabular-nums">{formatPaise(row.refundedMinor)}</td>
                    <td>
                      <TonePill
                        label={PAYMENT_STATUS_LABELS[row.paymentStatus] || row.paymentStatus}
                        tone={payStatusTone(row.paymentStatus)}
                      />
                    </td>
                    <td className="sticky right-0 z-10 bg-white text-right shadow-[-6px_0_10px_-6px_rgba(15,23,42,0.08)] xl:static xl:shadow-none xl:bg-transparent">
                      <button
                        type="button"
                        onClick={() => setSelectedTxn(row)}
                        className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-[var(--navy)] hover:bg-slate-50"
                      >
                        <Eye className="h-3.5 w-3.5" /> Inspect
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <AdminPaginationBar
          page={data.pagination.page}
          pageSize={data.pagination.pageSize}
          total={data.pagination.total}
          pageCount={data.pagination.pageCount}
          loading={loading}
          onPageChange={(nextPage) => {
            setPage(nextPage);
            void loadCommissions({ page: nextPage });
          }}
          onPageSizeChange={(nextSize) => {
            setPageSize(nextSize);
            setPage(1);
            void loadCommissions({ page: 1, pageSize: nextSize });
          }}
        />
      </div>

      {/* Transaction Detail Drawer */}
      <AdminDetailDrawer
        open={Boolean(selectedTxn)}
        onClose={() => setSelectedTxn(null)}
        title={selectedTxn ? `Ledger Record ${selectedTxn.referenceCode}` : "Transaction Details"}
        subtitle={selectedTxn ? `${selectedTxn.doctorName} · ${formatWhen(selectedTxn.createdAt)}` : undefined}
      >
        {selectedTxn ? (
          <div className="space-y-4 text-xs">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2">
              <p className="font-bold text-[var(--navy)]">Immutable Order Commission Snapshot</p>
              <div className="grid grid-cols-2 gap-2 text-slate-600">
                <div><strong>Order ID:</strong> <span className="font-mono">{selectedTxn.orderId}</span></div>
                <div><strong>Appointment:</strong> <span className="font-mono">{selectedTxn.bookingRef || "—"}</span></div>
                <div><strong>Environment:</strong> {selectedTxn.provider}</div>
                <div><strong>Payment Status:</strong> {PAYMENT_STATUS_LABELS[selectedTxn.paymentStatus] || selectedTxn.paymentStatus}</div>
                <div><strong>Gross Order:</strong> {formatPaise(selectedTxn.grossMinor)}</div>
                <div><strong>Rate Snapshot:</strong> {selectedTxn.appliedPercentLabel} ({selectedTxn.appliedRateBps} bps)</div>
                <div><strong>Platform Fee:</strong> {formatPaise(selectedTxn.commissionMinor)}</div>
                <div><strong>Doctor Net Share:</strong> {formatPaise(selectedTxn.doctorShareMinor)}</div>
                <div><strong>Refund Adjustments:</strong> {formatPaise(selectedTxn.refundedMinor)}</div>
                <div><strong>Settled At:</strong> {selectedTxn.paidAt ? formatWhen(selectedTxn.paidAt) : "Not yet settled"}</div>
              </div>
            </div>
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-amber-950">
              Historical commission amounts are preserved from checkout creation and are never retroactively recomputed when global or module rules update.
            </div>
          </div>
        ) : null}
      </AdminDetailDrawer>
    </div>
  );
}
