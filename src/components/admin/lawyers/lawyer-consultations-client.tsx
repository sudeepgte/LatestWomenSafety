"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  CalendarClock,
  CheckCircle2,
  Eye,
  FilterX,
  IndianRupee,
  Search,
  Settings,
  Shield,
  Video,
  Building2,
} from "lucide-react";
import { api } from "@/lib/api-client";
import { formatPaise } from "@/lib/money";
import {
  assertLawyerConsultationsPayload,
  describeLawyerMode,
  describeLawyerPaymentStatus,
  type LawyerConsultationRow,
  type LawyerConsultationsPayload,
} from "@/lib/lawyer-admin";
import {
  AdminDetailDrawer,
  AdminOpsHeader,
  AdminPaginationBar,
  RefreshActionButton,
  StaleDataAlert,
  TonePill,
} from "@/components/admin/admin-ops-shared";
import {
  ConflictStatusBadge,
  ConsultationStatusBadge,
  LawyerEmptyState,
  LegalMatterStatusBadge,
} from "@/components/admin/lawyers/lawyer-shared-ui";

export function LawyerConsultationsClient({
  initialData,
  initialQuery = "",
}: {
  initialData: LawyerConsultationsPayload;
  initialQuery?: string;
}) {
  const [data, setData] = useState<LawyerConsultationsPayload>(initialData);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [q, setQ] = useState(initialQuery);
  const [status, setStatus] = useState("");
  const [mode, setMode] = useState("");
  const [paymentStatus, setPaymentStatus] = useState("");
  const [environment, setEnvironment] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [sort, setSort] = useState("starts_desc");
  const [page, setPage] = useState(initialData.meta.page || 1);
  const [pageSize, setPageSize] = useState(initialData.meta.pageSize || 10);

  const [selected, setSelected] = useState<LawyerConsultationRow | null>(null);

  const load = useCallback(
    async (overrides?: {
      page?: number;
      pageSize?: number;
      q?: string;
      status?: string;
      mode?: string;
      paymentStatus?: string;
      environment?: string;
      dateFrom?: string;
      dateTo?: string;
      sort?: string;
    }) => {
      setLoading(true);
      setError(null);
      try {
        const sp = new URLSearchParams({
          page: String(overrides?.page ?? page),
          pageSize: String(overrides?.pageSize ?? pageSize),
          sort: overrides?.sort ?? sort,
        });
        const nextQ = overrides?.q ?? q;
        const nextStatus = overrides?.status ?? status;
        const nextMode = overrides?.mode ?? mode;
        const nextPay = overrides?.paymentStatus ?? paymentStatus;
        const nextEnv = overrides?.environment ?? environment;
        const nextFrom = overrides?.dateFrom ?? dateFrom;
        const nextTo = overrides?.dateTo ?? dateTo;
        if (nextQ.trim()) sp.set("q", nextQ.trim());
        if (nextStatus) sp.set("status", nextStatus);
        if (nextMode) sp.set("mode", nextMode);
        if (nextPay) sp.set("paymentStatus", nextPay);
        if (nextEnv) sp.set("environment", nextEnv);
        if (nextFrom) sp.set("dateFrom", nextFrom);
        if (nextTo) sp.set("dateTo", nextTo);

        const raw = await api<unknown>(`/api/admin/lawyers/consultations?${sp.toString()}`);
        setData(assertLawyerConsultationsPayload(raw));
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not load legal consultations.");
      } finally {
        setLoading(false);
      }
    },
    [page, pageSize, sort, q, status, mode, paymentStatus, environment, dateFrom, dateTo],
  );

  useEffect(() => {
    setData(initialData);
  }, [initialData]);

  function clearFilters() {
    setQ("");
    setStatus("");
    setMode("");
    setPaymentStatus("");
    setEnvironment("");
    setDateFrom("");
    setDateTo("");
    setSort("starts_desc");
    setPage(1);
    void load({
      page: 1,
      q: "",
      status: "",
      mode: "",
      paymentStatus: "",
      environment: "",
      dateFrom: "",
      dateTo: "",
      sort: "starts_desc",
    });
  }

  const hasFilters = Boolean(q || status || mode || paymentStatus || environment || dateFrom || dateTo);

  return (
    <div className="space-y-5">
      <AdminOpsHeader
        section="Women Lawyers"
        pageTitle="Legal Consultations"
        title="Legal Consultations & Sessions"
        subtitle="Monitor scheduled advocate consultations, delivery modes, commission settlements, and linked legal matter statuses while upholding client privilege."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/admin/commission-management?module=LAWYERS"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--primary-button)] px-3 py-2 text-xs font-bold text-white hover:bg-[var(--primary-button-hover)]"
            >
              <Settings className="h-3.5 w-3.5" />
              Commission Rules
            </Link>
            <RefreshActionButton loading={loading} onClick={() => void load()} />
          </div>
        }
      />

      {/* Executive Summary Cards */}
      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5 text-xs">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <span className="font-bold uppercase tracking-wider text-slate-500 text-[10px]">Total Consultations</span>
          <p className="mt-1.5 text-2xl font-black text-[var(--navy)] tabular-nums">{data.summary.total}</p>
          <span className="text-[11px] text-slate-500">All legal bookings</span>
        </div>
        <div className="rounded-2xl border border-blue-200 bg-blue-50/40 p-4 shadow-xs">
          <span className="font-bold uppercase tracking-wider text-blue-700 text-[10px] flex items-center gap-1">
            <CalendarClock className="h-3.5 w-3.5" /> Upcoming Confirmed
          </span>
          <p className="mt-1.5 text-2xl font-black text-[var(--navy)] tabular-nums">{data.summary.upcomingConfirmed}</p>
          <span className="text-[11px] text-slate-600">Scheduled ahead</span>
        </div>
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/40 p-4 shadow-xs">
          <span className="font-bold uppercase tracking-wider text-emerald-700 text-[10px] flex items-center gap-1">
            <CheckCircle2 className="h-3.5 w-3.5" /> Completed
          </span>
          <p className="mt-1.5 text-2xl font-black text-emerald-700 tabular-nums">{data.summary.completed}</p>
          <span className="text-[11px] text-slate-600">{data.summary.cancelled} cancelled/declined</span>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <span className="font-bold uppercase tracking-wider text-slate-500 text-[10px] flex items-center gap-1">
            <IndianRupee className="h-3.5 w-3.5" /> Paid Fee Volume
          </span>
          <p className="mt-1.5 text-2xl font-black text-[var(--navy)] tabular-nums">
            {formatPaise(data.summary.grossPaidMinor)}
          </p>
          <span className="text-[11px] text-slate-500">
            {data.summary.liveCount} Live · {data.summary.sandboxCount} Sandbox
          </span>
        </div>
        <div className="rounded-2xl border border-rose-200 bg-rose-50/40 p-4 shadow-xs">
          <span className="font-bold uppercase tracking-wider text-rose-700 text-[10px]">Platform Commission</span>
          <p className="mt-1.5 text-2xl font-black text-[var(--primary-button)] tabular-nums">
            {formatPaise(data.summary.platformCommissionMinor)}
          </p>
          <span className="text-[11px] text-slate-600">{data.summary.paidCount} settled orders</span>
        </div>
      </section>

      {/* Filter Bar */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs space-y-3">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  setPage(1);
                  void load({ page: 1, q });
                }
              }}
              placeholder="Search booking ref, advocate name, Bar ID, client name, or matter number..."
              aria-label="Search legal consultations"
              className="has-left-icon w-full rounded-xl border border-slate-200 bg-white pr-3 py-2 text-xs text-[var(--navy)]"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setPage(1);
                void load({ page: 1 });
              }}
              className="rounded-xl bg-[var(--navy)] px-4 py-2 text-xs font-bold text-white hover:bg-slate-800"
            >
              Apply Filter
            </button>
            {hasFilters ? (
              <button
                type="button"
                onClick={clearFilters}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <FilterX className="h-3.5 w-3.5" /> Clear
              </button>
            ) : null}
          </div>
        </div>

        <div className="grid gap-2.5 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 text-xs">
          <select
            aria-label="Filter by consultation status"
            value={status}
            onChange={(e) => {
              const v = e.target.value;
              setStatus(v);
              setPage(1);
              void load({ page: 1, status: v });
            }}
            className="rounded-xl border border-slate-200 bg-white px-2.5 py-2"
          >
            <option value="">All Booking Statuses</option>
            <option value="PENDING">Pending Confirmation</option>
            <option value="CONFIRMED">Confirmed</option>
            <option value="COMPLETED">Completed</option>
            <option value="CANCELLED">Cancelled</option>
            <option value="REJECTED">Declined</option>
          </select>

          <select
            aria-label="Filter by consultation mode"
            value={mode}
            onChange={(e) => {
              const v = e.target.value;
              setMode(v);
              setPage(1);
              void load({ page: 1, mode: v });
            }}
            className="rounded-xl border border-slate-200 bg-white px-2.5 py-2"
          >
            <option value="">All Modes</option>
            <option value="ONLINE">Online Video</option>
            <option value="IN_PERSON">In-Person Chamber</option>
          </select>

          <select
            aria-label="Filter by payment status"
            value={paymentStatus}
            onChange={(e) => {
              const v = e.target.value;
              setPaymentStatus(v);
              setPage(1);
              void load({ page: 1, paymentStatus: v });
            }}
            className="rounded-xl border border-slate-200 bg-white px-2.5 py-2"
          >
            <option value="">All Payment States</option>
            <option value="PAID">Paid</option>
            <option value="PENDING">Payment Pending</option>
            <option value="REFUNDED">Refunded</option>
            <option value="FAILED">Failed</option>
          </select>

          <select
            aria-label="Filter by payment environment"
            value={environment}
            onChange={(e) => {
              const v = e.target.value;
              setEnvironment(v);
              setPage(1);
              void load({ page: 1, environment: v });
            }}
            className="rounded-xl border border-slate-200 bg-white px-2.5 py-2"
          >
            <option value="">Sandbox &amp; Live</option>
            <option value="LIVE">Live Razorpay Only</option>
            <option value="SANDBOX">Sandbox Test Only</option>
          </select>

          <select
            aria-label="Sort consultations"
            value={sort}
            onChange={(e) => {
              const v = e.target.value;
              setSort(v);
              setPage(1);
              void load({ page: 1, sort: v });
            }}
            className="rounded-xl border border-slate-200 bg-white px-2.5 py-2 font-semibold text-[var(--navy)]"
          >
            <option value="starts_desc">Latest Consultation</option>
            <option value="starts_asc">Earliest Consultation</option>
            <option value="amount_desc">Highest Fee</option>
            <option value="amount_asc">Lowest Fee</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="font-semibold text-slate-500">Scheduled between:</span>
          <input
            type="date"
            aria-label="Consultation start date"
            value={dateFrom}
            onChange={(e) => {
              const v = e.target.value;
              setDateFrom(v);
              setPage(1);
              void load({ page: 1, dateFrom: v });
            }}
            className="!w-40 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5"
          />
          <span className="text-slate-400">and</span>
          <input
            type="date"
            aria-label="Consultation end date"
            value={dateTo}
            onChange={(e) => {
              const v = e.target.value;
              setDateTo(v);
              setPage(1);
              void load({ page: 1, dateTo: v });
            }}
            className="!w-40 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5"
          />
        </div>
      </section>

      <StaleDataAlert error={error ? { message: error } : null} onRetry={() => void load()} onDismiss={() => setError(null)} />

      <section className="rounded-2xl border border-slate-200 bg-white shadow-xs overflow-hidden">
        {data.items.length === 0 ? (
          <div className="p-6">
            <LawyerEmptyState
              title={hasFilters ? "No Consultations Match Filters" : "No consultations recorded yet"}
              description={
                hasFilters
                  ? "Adjust search query, payment filter, or date window to see matching consultations."
                  : "Scheduled client consultations and associated commission breakdowns will appear here once members book sessions with verified advocates."
              }
              icon={hasFilters ? "search" : "scale"}
              primaryAction={
                hasFilters
                  ? { label: "Reset Filters", onClick: clearFilters }
                  : { label: "Browse Verified Advocates", href: "/admin/verified-lawyers" }
              }
            />
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Reference &amp; Slot</th>
                    <th className="px-4 py-3">Advocate &amp; Bar ID</th>
                    <th className="px-4 py-3">Client</th>
                    <th className="px-4 py-3">Status &amp; Mode</th>
                    <th className="px-4 py-3">Fee &amp; Commission</th>
                    <th className="px-4 py-3">Linked Matter</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.items.map((row) => {
                    const payMeta = describeLawyerPaymentStatus(row.paymentStatus);
                    return (
                      <tr key={row.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="px-4 py-3.5 align-top whitespace-nowrap">
                          <span className="font-mono font-bold text-[var(--primary-button)]">{row.bookingReference}</span>
                          <p className="text-[11px] font-semibold text-[var(--navy)] mt-0.5">
                            {new Date(row.startsAt).toLocaleString("en-IN", {
                              day: "2-digit",
                              month: "short",
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </p>
                        </td>

                        <td className="px-4 py-3.5 align-top">
                          <p className="font-bold text-[var(--navy)]">{row.lawyerName}</p>
                          <p className="text-[11px] text-slate-500 font-mono">{row.barCouncilId}</p>
                        </td>

                        <td className="px-4 py-3.5 align-top">
                          <p className="font-semibold text-[var(--navy)]">{row.clientName}</p>
                          <p className="text-[11px] text-slate-500">{row.clientEmail}</p>
                        </td>

                        <td className="px-4 py-3.5 align-top space-y-1">
                          <ConsultationStatusBadge status={row.status} />
                          <div className="flex items-center gap-1 text-[11px] text-slate-600 pt-0.5">
                            {row.mode === "ONLINE" ? <Video className="h-3.5 w-3.5" /> : <Building2 className="h-3.5 w-3.5" />}
                            <span>{describeLawyerMode(row.mode)}</span>
                          </div>
                        </td>

                        <td className="px-4 py-3.5 align-top space-y-1 whitespace-nowrap">
                          <p className="font-black text-[var(--navy)] tabular-nums">{formatPaise(row.amountMinor)}</p>
                          <div className="flex flex-wrap items-center gap-1">
                            <TonePill label={payMeta.label} tone={payMeta.tone} />
                            <span className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${row.isSandbox ? "bg-amber-50 text-amber-800 border border-amber-200" : "bg-emerald-50 text-emerald-700 border border-emerald-200"}`}>
                              {row.isSandbox ? "SANDBOX" : "LIVE"}
                            </span>
                          </div>
                          <p className="text-[10px] text-slate-500 tabular-nums">
                            Fee Share: {formatPaise(row.advocateShareMinor)} · Comm: {formatPaise(row.platformCommissionMinor)}
                          </p>
                        </td>

                        <td className="px-4 py-3.5 align-top">
                          {row.matterSummary ? (
                            <div className="space-y-1">
                              <span className="font-mono font-bold text-[11px] text-[var(--navy)]">
                                {row.matterSummary.matterNumber}
                              </span>
                              <div className="flex flex-wrap gap-1">
                                <ConflictStatusBadge status={row.matterSummary.conflictStatus} />
                                <LegalMatterStatusBadge status={row.matterSummary.status} />
                              </div>
                            </div>
                          ) : (
                            <span className="text-slate-400">No linked matter</span>
                          )}
                        </td>

                        <td className="px-4 py-3.5 align-top text-right">
                          <button
                            type="button"
                            onClick={() => setSelected(row)}
                            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-bold text-[var(--navy)] hover:bg-slate-50"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            Inspect
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="border-t border-slate-100 px-4 py-3">
              <AdminPaginationBar
                page={data.meta.page}
                pageSize={data.meta.pageSize}
                total={data.meta.total}
                pageCount={data.meta.pageCount}
                loading={loading}
                onPageChange={(nextPage) => {
                  setPage(nextPage);
                  void load({ page: nextPage });
                }}
                onPageSizeChange={(nextSize) => {
                  setPageSize(nextSize);
                  setPage(1);
                  void load({ page: 1, pageSize: nextSize });
                }}
              />
            </div>
          </>
        )}
      </section>

      {/* Privacy-Safe Inspection Drawer */}
      <AdminDetailDrawer
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected ? `Consultation ${selected.bookingReference}` : "Consultation Details"}
        subtitle={selected ? `${selected.lawyerName} · ${describeLawyerMode(selected.mode)}` : undefined}
      >
        {selected ? (
          <div className="space-y-4 text-xs">
            <div className="rounded-xl border border-blue-200 bg-blue-50 p-3 text-blue-900 flex items-start gap-2">
              <Shield className="h-4 w-4 text-blue-700 shrink-0 mt-0.5" />
              <p className="leading-relaxed">
                <strong>Advocate-Client Privilege Active:</strong> Confidential client intake details, private legal advice, video room links, and advocate consultation notes are isolated from platform administrators.
              </p>
            </div>

            <dl className="grid gap-2.5 rounded-xl border border-slate-200 bg-white p-3.5">
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500 font-semibold">Status</dt>
                <dd><ConsultationStatusBadge status={selected.status} /></dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500 font-semibold">Scheduled Time</dt>
                <dd className="font-semibold text-[var(--navy)]">
                  {new Date(selected.startsAt).toLocaleString("en-IN")}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500 font-semibold">Advocate</dt>
                <dd className="font-semibold text-[var(--navy)]">
                  {selected.lawyerName} ({selected.barCouncilId})
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500 font-semibold">Client</dt>
                <dd className="font-semibold text-[var(--navy)]">{selected.clientName}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500 font-semibold">Gross Fee</dt>
                <dd className="font-black text-[var(--navy)] tabular-nums">{formatPaise(selected.amountMinor)}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500 font-semibold">Platform Commission ({(selected.commissionRateBps / 100).toFixed(2).replace(/\.00$/, "")}%)</dt>
                <dd className="font-bold text-[var(--primary-button)] tabular-nums">
                  {formatPaise(selected.platformCommissionMinor)}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500 font-semibold">Advocate Net Share</dt>
                <dd className="font-bold text-emerald-700 tabular-nums">{formatPaise(selected.advocateShareMinor)}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500 font-semibold">Payment Environment</dt>
                <dd className="font-bold text-[var(--navy)]">{selected.isSandbox ? "Sandbox Simulation" : "Live Gateway"}</dd>
              </div>
            </dl>

            {selected.matterSummary ? (
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-mono font-bold text-[var(--primary-button)]">{selected.matterSummary.matterNumber}</span>
                  <ConflictStatusBadge status={selected.matterSummary.conflictStatus} />
                </div>
                <p className="font-bold text-[var(--navy)]">{selected.matterSummary.title}</p>
                <p className="text-[11px] text-slate-600">Category: {selected.matterSummary.category}</p>
              </div>
            ) : null}

            <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100">
              <Link
                href={`/admin/lawyer-application/${selected.lawyerUserId}`}
                className="flex-1 text-center rounded-xl bg-[var(--navy)] px-4 py-2 text-xs font-bold text-white hover:bg-slate-800"
              >
                View Advocate Dossier
              </Link>
              <Link
                href="/admin/commission-management?module=LAWYERS"
                className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Commission Rules
              </Link>
            </div>
          </div>
        ) : null}
      </AdminDetailDrawer>
    </div>
  );
}
