"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Download,
  Eye,
  FileDown,
  IndianRupee,
  Percent,
  RotateCcw,
  Search,
  Wallet,
  X,
} from "lucide-react";
import { ApiClientError, api } from "@/lib/api-client";
import { PAYMENT_STATUS_LABELS, assertTransactionsPayload } from "@/lib/admin-ops";
import { useToasts } from "@/components/ui/toast";
import { COMMISSION_MODULE_CATALOG, bpsToPercentLabel } from "@/lib/commission";
import { formatPaise } from "@/lib/money";
import { formatWhen } from "@/lib/time";
import type { getAdminTransactionDetail, queryAdminTransactions } from "@/server/services/admin-ops-service";
import {
  AdminDetailDrawer,
  AdminKpiCard,
  AdminOpsHeader,
  AdminPaginationBar,
  RefreshActionButton,
  StaleDataAlert,
  TonePill,
  type PillTone,
} from "@/components/admin/admin-ops-shared";

type TransactionsPayload = Awaited<ReturnType<typeof queryAdminTransactions>>;
type TransactionDetailPayload = Awaited<ReturnType<typeof getAdminTransactionDetail>>;

function paymentStatusTone(status: string): PillTone {
  if (status === "PAID") return "success";
  if (status === "REFUNDED" || status === "PARTIALLY_REFUNDED" || status === "PENDING" || status === "AUTHORIZED") {
    return "warning";
  }
  if (status === "FAILED") return "error";
  return "neutral";
}

export function AdminTransactionsClient({ initialData }: { initialData: TransactionsPayload }) {
  const [data, setData] = useState<TransactionsPayload>(initialData);
  const [loading, setLoading] = useState(false);
  const [syncError, setSyncError] = useState<{ message: string; status?: number } | null>(null);

  const [q, setQ] = useState("");
  const [moduleFilter, setModuleFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [providerFilter, setProviderFilter] = useState("ALL");
  const [refundFilter, setRefundFilter] = useState("ALL");
  const [sortBy, setSortBy] = useState("createdAt_desc");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [pageSize, setPageSize] = useState(initialData.pagination.pageSize);

  const [detailOpen, setDetailOpen] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailData, setDetailData] = useState<TransactionDetailPayload | null>(null);

  const requestSeqRef = useRef(0);
  const abortRef = useRef<AbortController | null>(null);
  const pushToast = useToasts((state) => state.push);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const buildFilterQuery = useCallback(
    (overrides?: {
      page?: number;
      pageSize?: number;
      q?: string;
      module?: string;
      status?: string;
      provider?: string;
      refundStatus?: string;
      sort?: string;
      from?: string;
      to?: string;
    }) => {
      const sp = new URLSearchParams();
      if (overrides?.page) sp.set("page", String(overrides.page));
      if (overrides?.pageSize) sp.set("pageSize", String(overrides.pageSize));
      const nextQ = overrides?.q ?? q;
      const nextMod = overrides?.module ?? moduleFilter;
      const nextStatus = overrides?.status ?? statusFilter;
      const nextProvider = overrides?.provider ?? providerFilter;
      const nextRefund = overrides?.refundStatus ?? refundFilter;
      const nextSort = overrides?.sort ?? sortBy;
      const nextFrom = overrides?.from ?? fromDate;
      const nextTo = overrides?.to ?? toDate;

      if (nextQ.trim()) sp.set("q", nextQ.trim());
      if (nextMod !== "ALL") sp.set("module", nextMod);
      if (nextStatus !== "ALL") sp.set("status", nextStatus);
      if (nextProvider !== "ALL") sp.set("provider", nextProvider);
      if (nextRefund !== "ALL") sp.set("refundStatus", nextRefund);
      if (nextSort) sp.set("sort", nextSort);
      if (nextFrom) sp.set("from", nextFrom);
      if (nextTo) sp.set("to", nextTo);
      return sp;
    },
    [q, moduleFilter, statusFilter, providerFilter, refundFilter, sortBy, fromDate, toDate],
  );

  const loadTransactions = useCallback(
    async (overrides?: Parameters<typeof buildFilterQuery>[0]) => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      const seq = ++requestSeqRef.current;

      setLoading(true);
      setSyncError(null);
      try {
        const sp = buildFilterQuery({
          page: overrides?.page ?? 1,
          pageSize: overrides?.pageSize ?? pageSize,
          ...overrides,
        });
        const raw = await api<TransactionsPayload>(`/api/admin/transactions?${sp.toString()}`, {
          cache: "no-store",
          signal: controller.signal,
        });
        if (seq !== requestSeqRef.current) return;
        const validated = assertTransactionsPayload(raw);
        setData(validated);
      } catch (err) {
        if ((err as Error)?.name === "AbortError" || seq !== requestSeqRef.current) return;
        const msg = err instanceof Error ? err.message : "Failed to load transactions.";
        const status = err instanceof ApiClientError ? err.status : undefined;
        setSyncError({ message: msg, status });
        pushToast(msg, "err");
      } finally {
        if (seq === requestSeqRef.current) setLoading(false);
      }
    },
    [buildFilterQuery, pageSize, pushToast],
  );

  async function inspectOrder(orderId: string) {
    setDetailOpen(true);
    setDetailLoading(true);
    setDetailData(null);
    try {
      const detail = await api<TransactionDetailPayload>(`/api/admin/transactions/${orderId}`, { cache: "no-store" });
      setDetailData(detail);
    } catch (err) {
      pushToast(err instanceof Error ? err.message : "Failed to load order detail.", "err");
      setDetailOpen(false);
    } finally {
      setDetailLoading(false);
    }
  }

  function handleReset() {
    setQ("");
    setModuleFilter("ALL");
    setStatusFilter("ALL");
    setProviderFilter("ALL");
    setRefundFilter("ALL");
    setSortBy("createdAt_desc");
    setFromDate("");
    setToDate("");
    setPageSize(25);
    void loadTransactions({
      page: 1,
      pageSize: 25,
      q: "",
      module: "ALL",
      status: "ALL",
      provider: "ALL",
      refundStatus: "ALL",
      sort: "createdAt_desc",
      from: "",
      to: "",
    });
  }

  const exportHref = useMemo(() => {
    const sp = buildFilterQuery();
    return `/api/admin/transactions/export?${sp.toString()}`;
  }, [buildFilterQuery]);

  const scopeBadgeLabel = data.summary.isFiltered ? "Filtered Scope Totals" : "Platform-Wide Totals";

  return (
    <div className="space-y-6 pb-12">
      <AdminOpsHeader
        section="Finance"
        pageTitle="Transactions"
        title="Platform Financial Transactions & Commission Ledger"
        subtitle="Real-time ledger across healthcare, legal, fitness, and events workflows with immutable per-order commission snapshots, sandbox vs live environment separation, and formula-safe exports."
        actions={
          <>
            <span className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-[11px] font-bold text-slate-600">
              {scopeBadgeLabel}
            </span>
            <a
              href={exportHref}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-[var(--navy)] hover:border-[var(--rose-border)] hover:bg-[var(--rose-soft)] transition-colors"
            >
              <Download className="h-3.5 w-3.5 text-[var(--primary-button)]" />
              <span>Export CSV</span>
            </a>
            <RefreshActionButton loading={loading} onClick={() => void loadTransactions({ page: data.pagination.page })} />
          </>
        }
      />

      <StaleDataAlert
        error={syncError}
        onRetry={() => void loadTransactions({ page: data.pagination.page })}
        onDismiss={() => setSyncError(null)}
      />

      {/* Financial Reconciliation Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <AdminKpiCard
          label={`Gross Orders (${scopeBadgeLabel === "Filtered Scope Totals" ? "Filtered" : "All"})`}
          value={formatPaise(data.summary.settledGrossMinor)}
          subtext={`Sandbox (non-cash): ${formatPaise(data.summary.sandboxSettledMinor)} · Live: ${formatPaise(data.summary.liveSettledMinor)}`}
          icon={IndianRupee}
          accent="navy"
        />
        <AdminKpiCard
          label="Calculated Commission"
          value={formatPaise(data.summary.platformCommissionMinor)}
          subtext={`Live: ${formatPaise(data.summary.liveCommissionMinor)} · Sandbox: ${formatPaise(data.summary.sandboxCommissionMinor)} (${data.summary.paidCount} paid / ${data.summary.pendingCount} pending / ${data.summary.failedCount} failed)`}
          icon={Percent}
          accent="rose"
        />
        <AdminKpiCard
          label="Provider Calculated Share"
          value={formatPaise(data.summary.providerShareMinor)}
          subtext={`Pre-payout receivables · Settled payouts: ${formatPaise(data.summary.settledPayoutsMinor)}`}
          icon={Wallet}
          accent="emerald"
        />
        <AdminKpiCard
          label="Recorded Refunds"
          value={formatPaise(data.summary.refundedMinor)}
          subtext={`Net after refunds: ${formatPaise(data.summary.netCollectedMinor)} (${data.summary.refundedCount} orders)`}
          icon={RotateCcw}
          accent="amber"
        />
      </div>

      {/* Filter Bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void loadTransactions({ page: 1 });
        }}
        className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-[0_1px_3px_rgba(0,0,0,0.04)] space-y-3"
      >
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-6">
          <div className="lg:col-span-2">
            <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Search Order / Member</label>
            <div className="relative mt-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Order ID, payment ref, member email..."
                value={q}
                onChange={(e) => setQ(e.target.value)}
                className="has-left-icon w-full rounded-xl border border-slate-200 bg-white pr-3 py-2 text-xs text-[var(--navy)]"
              />
            </div>
          </div>

          <div>
            <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Module</label>
            <select
              aria-label="Business Module"
              value={moduleFilter}
              onChange={(e) => {
                const next = e.target.value;
                setModuleFilter(next);
                void loadTransactions({ page: 1, module: next });
              }}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-[var(--navy)]"
            >
              <option value="ALL">All Modules</option>
              {COMMISSION_MODULE_CATALOG.map((m) => (
                <option key={m.module} value={m.module}>
                  {m.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Payment Status</label>
            <select
              aria-label="Payment Status"
              value={statusFilter}
              onChange={(e) => {
                const next = e.target.value;
                setStatusFilter(next);
                void loadTransactions({ page: 1, status: next });
              }}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-[var(--navy)]"
            >
              <option value="ALL">All Statuses</option>
              <option value="PAID">Settled (PAID)</option>
              <option value="CREATED">Created</option>
              <option value="PENDING">Pending</option>
              <option value="AUTHORIZED">Authorized</option>
              <option value="FAILED">Failed</option>
              <option value="PARTIALLY_REFUNDED">Partially Refunded</option>
              <option value="REFUNDED">Refunded</option>
            </select>
          </div>

          <div>
            <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Environment</label>
            <select
              aria-label="Payment Environment"
              value={providerFilter}
              onChange={(e) => {
                const next = e.target.value;
                setProviderFilter(next);
                void loadTransactions({ page: 1, provider: next });
              }}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-[var(--navy)]"
            >
              <option value="ALL">All Environments</option>
              <option value="SANDBOX">Sandbox (Test)</option>
              <option value="RAZORPAY">Razorpay (Live)</option>
            </select>
          </div>

          <div>
            <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Refund Status</label>
            <select
              aria-label="Refund Status"
              value={refundFilter}
              onChange={(e) => {
                const next = e.target.value;
                setRefundFilter(next);
                void loadTransactions({ page: 1, refundStatus: next });
              }}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-[var(--navy)]"
            >
              <option value="ALL">All Refunds</option>
              <option value="NO_REFUND">No Refunds</option>
              <option value="ANY_REFUND">With Recorded Refunds</option>
              <option value="PARTIAL_REFUND">Partial Refund</option>
              <option value="FULL_REFUND">Full Refund</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-end justify-between gap-3 pt-1 border-t border-slate-100">
          <div className="flex flex-wrap items-center gap-3">
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500">From Date</label>
              <input
                type="date"
                aria-label="From Date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="mt-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-[var(--navy)]"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500">To Date</label>
              <input
                type="date"
                aria-label="To Date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="mt-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-[var(--navy)]"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500">Sort Order</label>
              <select
                aria-label="Sort Order"
                value={sortBy}
                onChange={(e) => {
                  const next = e.target.value;
                  setSortBy(next);
                  void loadTransactions({ page: 1, sort: next });
                }}
                className="mt-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-[var(--navy)]"
              >
                <option value="createdAt_desc">Newest First</option>
                <option value="createdAt_asc">Oldest First</option>
                <option value="amount_desc">Highest Amount</option>
                <option value="amount_asc">Lowest Amount</option>
              </select>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleReset}
              disabled={loading}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-60"
            >
              <X className="h-3.5 w-3.5" /> Reset
            </button>
            <button
              type="submit"
              disabled={loading}
              className="rounded-xl bg-[var(--primary-button)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--primary-button-hover)] disabled:opacity-60"
            >
              Apply Filters
            </button>
          </div>
        </div>
      </form>

      {/* Ledger Table */}
      <div className="rounded-2xl border border-slate-200/80 bg-white shadow-[0_1px_3px_rgba(0,0,0,0.04)] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="data-table w-full min-w-[820px] xl:min-w-0 [&_th]:!px-2.5 [&_td]:!px-2.5">
            <thead>
              <tr>
                <th>Order Reference</th>
                <th>Member</th>
                <th>Module & Flow</th>
                <th>Environment</th>
                <th>Gross</th>
                <th>Commission</th>
                <th>Provider Share</th>
                <th>Status</th>
                <th className="sticky right-0 z-10 bg-[#f8fafc] text-right shadow-[-6px_0_10px_-6px_rgba(15,23,42,0.08)] xl:static xl:shadow-none">
                  Details
                </th>
              </tr>
            </thead>
            <tbody>
              {data.items.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-10 text-center text-sm text-slate-500">
                    No transactions match your current filters.
                  </td>
                </tr>
              ) : (
                data.items.map((row) => (
                  <tr key={row.id}>
                    <td>
                      <p className="font-mono text-xs font-bold text-[var(--navy)]">{row.id.slice(0, 12)}...</p>
                      <p className="text-[11px] text-slate-500">{formatWhen(row.createdAt)}</p>
                    </td>
                    <td>
                      <p className="font-semibold text-[var(--navy)]">{row.user.name}</p>
                      <p className="text-xs text-slate-500">{row.user.email}</p>
                    </td>
                    <td>
                      <p className="font-bold text-xs text-[var(--navy)]">{row.module}</p>
                      <p className="text-[11px] text-slate-500">{row.referenceType}</p>
                    </td>
                    <td>
                      <TonePill
                        label={row.provider === "RAZORPAY" ? "RAZORPAY (LIVE)" : "SANDBOX (TEST)"}
                        tone={row.provider === "RAZORPAY" ? "info" : "neutral"}
                      />
                    </td>
                    <td className="font-black text-[var(--navy)] tabular-nums">
                      {formatPaise(row.amountMinor)}
                      {row.refundedMinor > 0 ? (
                        <p className="text-[11px] font-semibold text-amber-700">
                          -{formatPaise(row.refundedMinor)} refunded
                        </p>
                      ) : null}
                    </td>
                    <td className="tabular-nums">
                      {row.isCommissionable ? (
                        <div>
                          <p className="font-bold text-[var(--primary-button)]">{formatPaise(row.commissionMinor)}</p>
                          <p className="text-[11px] text-slate-500">{row.commissionPercentLabel}</p>
                        </div>
                      ) : (
                        <span className="text-xs text-slate-400">Exempt</span>
                      )}
                    </td>
                    <td className="font-bold text-emerald-700 tabular-nums">{formatPaise(row.providerShareMinor)}</td>
                    <td>
                      <TonePill
                        label={PAYMENT_STATUS_LABELS[row.status] || row.status}
                        tone={paymentStatusTone(row.status)}
                      />
                    </td>
                    <td className="sticky right-0 z-10 bg-white text-right shadow-[-6px_0_10px_-6px_rgba(15,23,42,0.08)] xl:static xl:shadow-none xl:bg-transparent">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        {row.invoiceAvailable ? (
                          <a
                            href={`/api/payments/orders/${row.id}/invoice`}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-[var(--navy)] hover:bg-slate-50"
                            title="Download Fitness Package Invoice PDF"
                          >
                            <FileDown className="h-3.5 w-3.5 text-[var(--primary-button)]" /> PDF
                          </a>
                        ) : null}
                        <button
                          type="button"
                          onClick={() => void inspectOrder(row.id)}
                          className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-[var(--navy)] hover:bg-slate-50"
                        >
                          <Eye className="h-3.5 w-3.5" /> Inspect
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <AdminPaginationBar
          page={data.pagination.page}
          pageSize={data.pagination.pageSize}
          total={data.pagination.total}
          pageCount={data.pagination.pageCount}
          loading={loading}
          onPageChange={(nextPage) => void loadTransactions({ page: nextPage })}
          onPageSizeChange={(nextSize) => {
            setPageSize(nextSize);
            void loadTransactions({ page: 1, pageSize: nextSize });
          }}
        />
      </div>

      {/* Transaction Detail Drawer */}
      <AdminDetailDrawer
        open={detailOpen}
        onClose={() => setDetailOpen(false)}
        title={detailData ? `Order ${detailData.id.slice(0, 14)}...` : "Transaction Details"}
        subtitle={detailData ? `${detailData.module} · ${detailData.referenceType} · ${detailData.provider}` : "Loading..."}
      >
        {detailLoading ? (
          <div className="py-12 text-center text-sm text-slate-500">Loading transaction ledger details...</div>
        ) : detailData ? (
          <div className="space-y-5 text-xs">
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Gross Order</p>
                <p className="mt-1 text-base font-black text-[var(--navy)] tabular-nums">
                  {formatPaise(detailData.amountMinor)}
                </p>
                <p className="text-[11px] text-slate-500">
                  {detailData.provider === "SANDBOX" ? "Sandbox Test Environment" : "Razorpay Live"}
                </p>
              </div>
              <div className="rounded-xl border border-[var(--rose-border)] bg-[var(--rose-soft)] p-3">
                <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--primary-button)]">
                  Platform Commission
                </p>
                <p className="mt-1 text-base font-black text-[var(--primary-button)] tabular-nums">
                  {formatPaise(detailData.commissionMinor)}
                </p>
                <p className="text-[11px] text-slate-600">
                  {detailData.commissionRateBps !== null
                    ? `${bpsToPercentLabel(detailData.commissionRateBps)} (${detailData.commissionRateBps} bps)`
                    : "Legacy rate"}
                </p>
              </div>
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3">
                <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">Provider Share</p>
                <p className="mt-1 text-base font-black text-emerald-700 tabular-nums">
                  {formatPaise(detailData.providerShareMinor)}
                </p>
              </div>
            </div>

            {detailData.invoiceUrl ? (
              <div className="rounded-xl border border-slate-200 bg-white p-3.5 flex items-center justify-between">
                <div>
                  <p className="font-bold text-[var(--navy)]">Membership PDF Invoice Available</p>
                  <p className="text-[11px] text-slate-500">Signed invoice document stored for this Fitness package purchase.</p>
                </div>
                <a
                  href={detailData.invoiceUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--primary-button)] px-3.5 py-2 font-semibold text-white"
                >
                  <FileDown className="h-3.5 w-3.5" /> Download PDF
                </a>
              </div>
            ) : null}

            <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-1.5">
              <h3 className="font-black uppercase tracking-wider text-[var(--navy)]">Immutable Commission Snapshot</h3>
              <p>
                <strong>Rule Version:</strong>{" "}
                {detailData.appliedCommissionRule
                  ? `v${detailData.appliedCommissionRule.version} (${detailData.appliedCommissionRule.serviceType})`
                  : "Legacy Order / Baseline"}
              </p>
              <p>
                <strong>Snapshot Captured:</strong>{" "}
                {detailData.commissionSnapshotAt ? formatWhen(detailData.commissionSnapshotAt) : formatWhen(detailData.createdAt)}
              </p>
              <p>
                <strong>Gateway Order / Payment IDs:</strong>{" "}
                <span className="font-mono">{detailData.providerOrderId || "—"}</span> /{" "}
                <span className="font-mono">{detailData.providerPaymentId || "—"}</span>
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-1.5">
              <h3 className="font-black uppercase tracking-wider text-[var(--navy)]">Linked Service Reference</h3>
              <p>
                <strong>Customer:</strong> {detailData.user.name} ({detailData.user.email})
              </p>
              {detailData.booking ? (
                <p>
                  <strong>Booking:</strong> {detailData.booking.id} · Provider: {detailData.booking.providerName} ·{" "}
                  {detailData.booking.status}
                </p>
              ) : null}
              {detailData.packagePurchase ? (
                <p>
                  <strong>Package:</strong> {detailData.packagePurchase.packageName} · Trainer:{" "}
                  {detailData.packagePurchase.trainerName} ({detailData.packagePurchase.status})
                </p>
              ) : null}
              {detailData.eventRegistration ? (
                <p>
                  <strong>Event:</strong> {detailData.eventRegistration.eventTitle} · Qty:{" "}
                  {detailData.eventRegistration.quantity} ({detailData.eventRegistration.status})
                </p>
              ) : null}
            </div>

            <div>
              <h3 className="font-black uppercase tracking-wider text-[var(--navy)]">Refund Ledger</h3>
              {detailData.refunds.length === 0 ? (
                <p className="mt-1.5 text-slate-500">No refunds recorded on this order.</p>
              ) : (
                <div className="mt-2 space-y-2">
                  {detailData.refunds.map((ref) => (
                    <div key={ref.id} className="rounded-xl border border-amber-200 bg-amber-50/70 p-3 flex items-center justify-between">
                      <div>
                        <p className="font-bold text-[var(--navy)]">{formatPaise(ref.amountMinor)} · {ref.status}</p>
                        <p className="text-[11px] text-slate-600">{ref.reason}</p>
                      </div>
                      <span className="text-[11px] text-slate-500">{formatWhen(ref.createdAt)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <h3 className="font-black uppercase tracking-wider text-[var(--navy)]">Payment Events (Redacted)</h3>
              {detailData.events.length === 0 ? (
                <p className="mt-1.5 text-slate-500">No gateway events logged yet.</p>
              ) : (
                <div className="mt-2 space-y-2">
                  {detailData.events.map((ev) => (
                    <div key={ev.id} className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                      <div className="flex justify-between font-mono text-[11px] text-slate-600">
                        <span>{ev.providerEventId}</span>
                        <span>{formatWhen(ev.createdAt)}</span>
                      </div>
                      <pre className="mt-1.5 overflow-x-auto text-[11px] text-slate-700">
                        {JSON.stringify(ev.payload, null, 2)}
                      </pre>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : null}
      </AdminDetailDrawer>
    </div>
  );
}
