"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  Coins,
  CreditCard,
  Download,
  Eye,
  Landmark,
  Percent,
  RotateCcw,
  Search,
  Wallet,
} from "lucide-react";
import { api, ApiClientError } from "@/lib/api-client";
import { PAYMENT_STATUS_LABELS } from "@/lib/admin-ops";
import {
  assertLawyerCommissionsPayload,
  type LawyerCommissionRow,
  type LawyerCommissionsPayload,
} from "@/lib/lawyer-admin";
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
import { LawyerEmptyState } from "@/components/admin/lawyers/lawyer-shared-ui";
import { useToasts } from "@/components/ui/toast";

function payStatusTone(status: string) {
  if (status === "PAID") return "success";
  if (status === "FAILED") return "error";
  if (status === "REFUNDED" || status === "PARTIALLY_REFUNDED") return "warning";
  return "neutral";
}

export function LawyerCommissionsClient({
  initialData,
}: {
  initialData: LawyerCommissionsPayload;
}) {
  const pushToast = useToasts((s) => s.push);
  const [data, setData] = useState<LawyerCommissionsPayload>(initialData);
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
  const [selectedTxn, setSelectedTxn] = useState<LawyerCommissionRow | null>(null);

  const seqRef = useRef(0);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => () => abortRef.current?.abort(), []);

  function buildSearchParams(
    overrides?: Partial<{
      page: number;
      pageSize: number;
      q: string;
      paymentStatus: string;
      environment: string;
      dateFrom: string;
      dateTo: string;
      sort: string;
    }>,
  ) {
    const sp = new URLSearchParams({
      page: String(overrides?.page ?? page),
      pageSize: String(overrides?.pageSize ?? pageSize),
      sort: overrides?.sort ?? sort,
    });
    const nextQ = overrides?.q ?? q;
    const nextPay = overrides?.paymentStatus ?? paymentStatus;
    const nextEnv = overrides?.environment ?? environment;
    const nextFrom = overrides?.dateFrom ?? dateFrom;
    const nextTo = overrides?.dateTo ?? dateTo;
    if (nextQ.trim()) sp.set("q", nextQ.trim());
    if (nextPay !== "ALL") sp.set("paymentStatus", nextPay);
    if (nextEnv !== "ALL") sp.set("environment", nextEnv);
    if (nextFrom) sp.set("dateFrom", nextFrom);
    if (nextTo) sp.set("dateTo", nextTo);
    return sp;
  }

  async function loadCommissions(
    overrides?: Partial<{
      page: number;
      pageSize: number;
      q: string;
      paymentStatus: string;
      environment: string;
      dateFrom: string;
      dateTo: string;
      sort: string;
    }>,
  ) {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const seq = ++seqRef.current;

    const sp = buildSearchParams(overrides);
    setLoading(true);
    try {
      const next = await api<LawyerCommissionsPayload>(
        `/api/admin/lawyers/commissions?${sp.toString()}`,
        { signal: controller.signal },
      );
      if (seq !== seqRef.current) return;
      const validated = assertLawyerCommissionsPayload(next);
      setData(validated);
      setPage(validated.pagination.page);
      setPageSize(validated.pagination.pageSize);
      setSyncError(null);
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") return;
      if (seq !== seqRef.current) return;
      const message =
        err instanceof Error ? err.message : "Failed to load lawyer commissions ledger.";
      const status = err instanceof ApiClientError ? err.status : undefined;
      setSyncError({ message, status });
      pushToast(message, "err");
    } finally {
      if (seq === seqRef.current) setLoading(false);
    }
  }

  function resetFilters() {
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

  const exportUrl = `/api/admin/lawyers/commissions/export?${buildSearchParams().toString()}`;

  return (
    <div className="space-y-6">
      <AdminOpsHeader
        section="Women Lawyers"
        pageTitle="Commissions"
        title="Lawyer Commissions & Payouts"
        subtitle="Track consultation fees, immutable platform commission snapshots, advocate net shares, and refund adjustments."
        actions={
          <>
            <a
              href={exportUrl}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-[#0F172A] shadow-2xs transition hover:border-rose-200 hover:bg-rose-50"
            >
              <Download className="h-3.5 w-3.5 text-[#E11D48]" />
              Export CSV
            </a>
            <RefreshActionButton
              loading={loading}
              onClick={() => void loadCommissions()}
            />
          </>
        }
      />

      <StaleDataAlert
        error={syncError}
        onRetry={() => void loadCommissions()}
        onDismiss={() => setSyncError(null)}
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <AdminKpiCard
          label="Gross Consultation Volume"
          value={formatPaise(data.summary.grossRecordedMinor)}
          subtext={`${data.summary.paidCount} settled transactions`}
          icon={CreditCard}
          accent="navy"
        />
        <AdminKpiCard
          label="Platform Commission"
          value={formatPaise(data.summary.platformCommissionMinor)}
          subtext={`Active rule: ${data.currentRule.percentLabel}`}
          icon={Percent}
          accent="rose"
        />
        <AdminKpiCard
          label="Advocate Net Share"
          value={formatPaise(data.summary.lawyerShareMinor)}
          subtext={`Settled payouts: ${formatPaise(data.summary.settledPayoutsMinor)}`}
          icon={Wallet}
          accent="emerald"
        />
        <AdminKpiCard
          label="Refunded Volume"
          value={formatPaise(data.summary.refundedMinor)}
          subtext={`Sandbox: ${formatPaise(data.summary.sandboxGrossMinor)} · Live: ${formatPaise(data.summary.liveGrossMinor)}`}
          icon={Landmark}
          accent="amber"
        />
      </div>

      <div className="surface rounded-2xl border border-slate-200/80 p-4 space-y-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") void loadCommissions({ page: 1 });
              }}
              placeholder="Search order ID, advocate, or client name..."
              className="has-left-icon w-full rounded-xl border border-slate-200 py-2 pr-3 text-sm"
            />
          </div>
          <select
            value={paymentStatus}
            onChange={(e) => {
              setPaymentStatus(e.target.value);
              void loadCommissions({ page: 1, paymentStatus: e.target.value });
            }}
            className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-[#0F172A] w-auto"
          >
            <option value="ALL">All Statuses</option>
            <option value="PAID">Paid</option>
            <option value="PENDING">Pending</option>
            <option value="FAILED">Failed</option>
            <option value="REFUNDED">Refunded</option>
          </select>
          <select
            value={environment}
            onChange={(e) => {
              setEnvironment(e.target.value);
              void loadCommissions({ page: 1, environment: e.target.value });
            }}
            className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-[#0F172A] w-auto"
          >
            <option value="ALL">All Providers</option>
            <option value="SANDBOX">Sandbox</option>
            <option value="RAZORPAY">Razorpay Live</option>
          </select>
          <select
            value={sort}
            onChange={(e) => {
              setSort(e.target.value);
              void loadCommissions({ page: 1, sort: e.target.value });
            }}
            className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-[#0F172A] w-auto"
          >
            <option value="created_desc">Newest First</option>
            <option value="created_asc">Oldest First</option>
            <option value="amount_desc">Highest Amount</option>
            <option value="amount_asc">Lowest Amount</option>
          </select>
          <button
            type="button"
            onClick={() => void loadCommissions({ page: 1 })}
            className="rounded-xl bg-[#E11D48] px-4 py-2 text-xs font-bold text-white hover:bg-[#BE123C]"
          >
            Apply
          </button>
          <button
            type="button"
            onClick={resetFilters}
            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs">
          <label className="flex items-center gap-2 text-slate-500">
            <span>From</span>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs w-auto"
            />
          </label>
          <label className="flex items-center gap-2 text-slate-500">
            <span>To</span>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs w-auto"
            />
          </label>
          <Link
            href="/admin/commission-management"
            className="ml-auto inline-flex items-center gap-1 font-semibold text-[#E11D48] hover:underline"
          >
            Configure Commission Rules <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      <div className="surface rounded-2xl border border-slate-200/80 overflow-hidden">
        {data.items.length === 0 ? (
          <LawyerEmptyState
            title="No lawyer transactions found"
            description="Paid legal consultations and commission snapshots will appear here once recorded."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="data-table min-w-[920px]">
              <thead>
                <tr>
                  <th>Reference</th>
                  <th>Advocate</th>
                  <th>Client</th>
                  <th>Provider</th>
                  <th>Gross</th>
                  <th>Commission</th>
                  <th>Advocate Share</th>
                  <th>Status</th>
                  <th>Date</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((row) => (
                  <tr key={row.orderId}>
                    <td className="font-mono text-xs font-semibold text-[#0F172A]">
                      {row.referenceCode}
                      {row.bookingRef ? (
                        <p className="text-[10px] font-normal text-slate-500">{row.bookingRef}</p>
                      ) : null}
                    </td>
                    <td className="text-xs">
                      <p className="font-semibold text-[#0F172A]">{row.lawyerName}</p>
                      <p className="text-[11px] text-slate-500">{row.practiceArea}</p>
                    </td>
                    <td className="text-xs text-slate-700">{row.memberName}</td>
                    <td>
                      <TonePill label={row.provider} tone={row.provider === "RAZORPAY" ? "info" : "neutral"} />
                    </td>
                    <td className="text-xs font-semibold text-[#0F172A]">{formatPaise(row.grossMinor)}</td>
                    <td className="text-xs text-rose-700 font-semibold">
                      {formatPaise(row.commissionMinor)}
                      <span className="ml-1 text-[10px] font-normal text-slate-500">
                        ({row.appliedPercentLabel})
                      </span>
                    </td>
                    <td className="text-xs font-bold text-emerald-700">
                      {formatPaise(row.lawyerShareMinor)}
                    </td>
                    <td>
                      <TonePill
                        label={PAYMENT_STATUS_LABELS[row.paymentStatus] || row.paymentStatus}
                        tone={payStatusTone(row.paymentStatus)}
                      />
                    </td>
                    <td className="text-xs text-slate-500 whitespace-nowrap">
                      {formatWhen(row.createdAt)}
                    </td>
                    <td>
                      <button
                        type="button"
                        onClick={() => setSelectedTxn(row)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-[#0F172A] hover:bg-slate-50"
                      >
                        <Eye className="h-3 w-3" />
                        Inspect
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <AdminPaginationBar
        page={data.pagination.page}
        pageCount={data.pagination.pageCount}
        total={data.pagination.total}
        pageSize={data.pagination.pageSize}
        onPageChange={(nextPage) => void loadCommissions({ page: nextPage })}
        onPageSizeChange={(nextSize) => void loadCommissions({ page: 1, pageSize: nextSize })}
      />

      <AdminDetailDrawer
        open={Boolean(selectedTxn)}
        onClose={() => setSelectedTxn(null)}
        title={selectedTxn ? `Transaction ${selectedTxn.referenceCode}` : ""}
        subtitle={selectedTxn ? `${selectedTxn.lawyerName} · ${selectedTxn.practiceArea}` : undefined}
      >
        {selectedTxn ? (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
              <div>
                <p className="text-slate-500">Order ID</p>
                <p className="mt-0.5 font-mono font-semibold text-[#0F172A]">{selectedTxn.orderId}</p>
              </div>
              <div>
                <p className="text-slate-500">Consultation Ref</p>
                <p className="mt-0.5 font-mono font-semibold text-[#0F172A]">
                  {selectedTxn.bookingRef || "—"}
                </p>
              </div>
              <div>
                <p className="text-slate-500">Gross Amount</p>
                <p className="mt-0.5 font-bold text-[#0F172A]">{formatPaise(selectedTxn.grossMinor)}</p>
              </div>
              <div>
                <p className="text-slate-500">Platform Commission ({selectedTxn.appliedPercentLabel})</p>
                <p className="mt-0.5 font-bold text-rose-700">{formatPaise(selectedTxn.commissionMinor)}</p>
              </div>
              <div>
                <p className="text-slate-500">Advocate Net Share</p>
                <p className="mt-0.5 font-bold text-emerald-700">{formatPaise(selectedTxn.lawyerShareMinor)}</p>
              </div>
              <div>
                <p className="text-slate-500">Refunded</p>
                <p className="mt-0.5 font-semibold text-amber-700">{formatPaise(selectedTxn.refundedMinor)}</p>
              </div>
            </div>
            <div className="flex items-center gap-2 rounded-xl border border-rose-100 bg-rose-50/60 p-3 text-slate-700">
              <Coins className="h-4 w-4 text-[#E11D48] shrink-0" />
              <span>
                Snapshot version: <strong>{selectedTxn.snapshotVersion ?? "Default"}</strong> · Recorded{" "}
                {selectedTxn.commissionSnapshotAt ? formatWhen(selectedTxn.commissionSnapshotAt) : formatWhen(selectedTxn.createdAt)}
              </span>
            </div>
          </div>
        ) : null}
      </AdminDetailDrawer>
    </div>
  );
}
