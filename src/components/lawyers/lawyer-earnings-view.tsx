"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { CheckCircle2, Clock3, IndianRupee, Receipt, Search, TrendingUp, Wallet } from "lucide-react";
import { formatPaise } from "@/lib/money";
import { formatWhen } from "@/lib/time";
import { LawyerPagination } from "@/components/lawyers/lawyer-pagination";

export type LawyerEarningsOrderItem = {
  id: string;
  createdAtIso: string;
  bookingStartsAtIso: string | null;
  bookingId: string | null;
  bookingStatus: string | null;
  mode: string | null;
  clientName: string;
  amountMinor: number;
  commissionMinor: number;
  netMinor: number;
  status: string;
  payoutLabel: string;
};

export function LawyerEarningsView({
  orders,
  totals,
}: {
  orders: LawyerEarningsOrderItem[];
  totals: {
    grossMinor: number;
    completedRevenueMinor: number;
    commissionMinor: number;
    netMinor: number;
    pendingPayoutMinor: number;
    creditedPayoutMinor: number;
  };
}) {
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [rangeDays, setRangeDays] = useState<0 | 7 | 30 | 90>(0);
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const filtered = useMemo(() => {
    const cutoff = rangeDays > 0 ? Date.now() - rangeDays * 86_400_000 : 0;
    const q = query.trim().toLowerCase();
    return orders.filter((o) => {
      if (statusFilter !== "ALL" && o.status !== statusFilter) return false;
      const ts = new Date(o.bookingStartsAtIso || o.createdAtIso).getTime();
      if (cutoff > 0 && ts < cutoff) return false;
      if (!q) return true;
      return o.id.toLowerCase().includes(q) || o.clientName.toLowerCase().includes(q);
    });
  }, [orders, statusFilter, rangeDays, query]);

  const monthlyActivity = useMemo(() => {
    const paid = filtered.filter((o) => o.status === "PAID");
    const buckets = new Map<string, number>();
    for (const o of paid) {
      const d = new Date(o.bookingStartsAtIso || o.createdAtIso);
      const label = new Intl.DateTimeFormat("en-IN", { month: "short", year: "2-digit", timeZone: "Asia/Kolkata" }).format(d);
      buckets.set(label, (buckets.get(label) || 0) + o.netMinor);
    }
    const entries = Array.from(buckets.entries()).slice(-6);
    const max = Math.max(1, ...entries.map(([, v]) => v));
    return entries.map(([label, amountMinor]) => ({
      label,
      amountMinor,
      pct: Math.max(6, Math.round((amountMinor / max) * 100)),
    }));
  }, [filtered]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paged = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-bold tracking-[0.16em] text-[#F43F5E] uppercase">Financials</p>
        <h1 className="mt-1 text-2xl font-black text-[#0F172A] sm:text-3xl">Earnings &amp; Settlement</h1>
        <p className="mt-1 text-sm text-[#64748B]">
          Calculated from verified consultation payments, platform commissions, refunds, and settlements.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {[
          { label: "Total Gross Earnings", value: formatPaise(totals.grossMinor), hint: "Verified paid orders", icon: IndianRupee, tone: "bg-[#FFF1F2] text-[#F43F5E]" },
          { label: "Completed Revenue", value: formatPaise(totals.completedRevenueMinor), hint: "Fulfilled sessions", icon: CheckCircle2, tone: "bg-emerald-50 text-emerald-700" },
          { label: "Platform Commission", value: formatPaise(totals.commissionMinor), hint: "Platform service fee", icon: Receipt, tone: "bg-slate-100 text-[#0F172A]" },
          { label: "Net Earnings", value: formatPaise(totals.netMinor), hint: "Recorded net total", icon: Wallet, tone: "bg-emerald-50 text-emerald-700" },
          { label: "Pending Settlement", value: formatPaise(totals.pendingPayoutMinor), hint: "Awaiting settlement", icon: Clock3, tone: "bg-amber-50 text-amber-700" },
          { label: "Paid Out", value: formatPaise(totals.creditedPayoutMinor), hint: "Credited settlements", icon: TrendingUp, tone: "bg-sky-50 text-sky-700" },
        ].map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div key={kpi.label} className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-2xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#64748B]">{kpi.label}</span>
                <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-lg ${kpi.tone}`}>
                  <Icon className="h-3.5 w-3.5" />
                </span>
              </div>
              <p className="mt-2 text-lg font-black text-[#0F172A] tabular-nums">{kpi.value}</p>
              <p className="mt-0.5 text-[11px] text-[#64748B]">{kpi.hint}</p>
            </div>
          );
        })}
      </div>

      {/* Real Earnings Activity (only when paid transactions exist) */}
      {monthlyActivity.length > 0 ? (
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-[#0F172A]">Recorded Net Earnings Activity</h2>
              <p className="text-xs text-[#64748B]">Monthly net consultation revenue from verified paid orders.</p>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-6 items-end pt-2">
            {monthlyActivity.map((m) => (
              <div key={m.label} className="space-y-1.5 text-center">
                <p className="text-[11px] font-bold text-[#0F172A] tabular-nums">{formatPaise(m.amountMinor)}</p>
                <div className="mx-auto flex h-24 w-10 items-end overflow-hidden rounded-lg bg-[#F8FAFC] p-1 border border-[#E2E8F0]">
                  <div className="w-full rounded bg-[#F43F5E]" style={{ height: `${m.pct}%` }} />
                </div>
                <p className="text-[11px] font-semibold text-[#64748B]">{m.label}</p>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {/* Filter Toolbar */}
      <div className="flex flex-col gap-3 rounded-2xl border border-[#E2E8F0] bg-white p-3.5 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by payment status"
            className="h-10 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 text-xs font-semibold text-[#0F172A]"
          >
            <option value="ALL">All Statuses</option>
            <option value="PAID">Paid</option>
            <option value="PENDING">Pending</option>
            <option value="FAILED">Failed</option>
            <option value="REFUNDED">Refunded</option>
          </select>

          <select
            value={rangeDays}
            onChange={(e) => {
              setRangeDays(Number(e.target.value) as 0 | 7 | 30 | 90);
              setPage(1);
            }}
            aria-label="Filter by date range"
            className="h-10 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 text-xs font-semibold text-[#0F172A]"
          >
            <option value={0}>All Time</option>
            <option value={7}>Last 7 Days</option>
            <option value={30}>Last 30 Days</option>
            <option value={90}>Last 90 Days</option>
          </select>
        </div>

        <div className="relative w-full lg:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8]" />
          <input
            type="search"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(1);
            }}
            placeholder="Search reference or client..."
            className="h-10 w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] pl-9 pr-3 text-xs text-[#0F172A] focus:border-[#F43F5E] focus:bg-white focus:outline-none"
          />
        </div>
      </div>

      {/* Transactions Table + Mobile Cards */}
      <div className="overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-2xs">
        {paged.length === 0 ? (
          <div className="p-12 text-center space-y-2">
            <Wallet className="mx-auto h-9 w-9 text-[#94A3B8]" />
            <p className="text-sm font-bold text-[#0F172A]">
              {orders.length === 0 ? "No financial transactions recorded yet" : "No transactions match your filters"}
            </p>
            <p className="text-xs text-[#64748B]">
              Verified consultation payments, platform commissions, and settlements appear here.
            </p>
          </div>
        ) : (
          <>
            <div className="hidden lg:block overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                  <tr>
                    <th className="px-4 py-3">Transaction Ref</th>
                    <th className="px-4 py-3">Client</th>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3">Mode</th>
                    <th className="px-4 py-3">Gross / Comm / Net</th>
                    <th className="px-4 py-3">Payment Status</th>
                    <th className="px-4 py-3">Settlement</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {paged.map((order) => (
                    <tr key={order.id} className="hover:bg-[#F8FAFC]/70 transition">
                      <td className="px-4 py-3.5 font-mono text-[11px] text-[#64748B]">#{order.id.slice(-8)}</td>
                      <td className="px-4 py-3.5 font-bold text-[#0F172A]">{order.clientName}</td>
                      <td className="px-4 py-3.5 whitespace-nowrap text-[#334155]">
                        {formatWhen(new Date(order.bookingStartsAtIso || order.createdAtIso))}
                      </td>
                      <td className="px-4 py-3.5 text-[#334155]">{order.mode === "IN_PERSON" ? "Chamber" : "Online"}</td>
                      <td className="px-4 py-3.5">
                        <p className="font-bold text-[#0F172A]">{formatPaise(order.amountMinor)}</p>
                        {order.status === "PAID" ? (
                          <p className="text-[10px] text-[#64748B]">
                            Fee: {formatPaise(order.commissionMinor)} · <span className="font-semibold text-emerald-700">Net: {formatPaise(order.netMinor)}</span>
                          </p>
                        ) : null}
                      </td>
                      <td className="px-4 py-3.5">
                        <span className="rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-0.5 text-[10px] font-bold text-[#334155]">
                          {order.status}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 font-semibold text-[#0F172A]">{order.payoutLabel}</td>
                      <td className="px-4 py-3.5 text-right whitespace-nowrap">
                        {order.bookingId ? (
                          <Link
                            href={`/lawyer/dashboard/appointments?q=${encodeURIComponent(order.bookingId)}`}
                            className="font-bold text-[#F43F5E] hover:underline"
                          >
                            View Details
                          </Link>
                        ) : (
                          "—"
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="divide-y divide-[#E2E8F0] lg:hidden">
              {paged.map((order) => (
                <div key={order.id} className="p-4 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-bold text-[#0F172A]">{order.clientName}</p>
                      <p className="font-mono text-[10px] text-[#64748B]">#{order.id.slice(-8)}</p>
                    </div>
                    <span className="rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-2 py-0.5 text-[10px] font-bold">
                      {order.status}
                    </span>
                  </div>
                  <p className="text-xs text-[#64748B]">
                    {formatWhen(new Date(order.bookingStartsAtIso || order.createdAtIso))} · {order.payoutLabel}
                  </p>
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#0F172A]">
                      {formatPaise(order.amountMinor)} {order.status === "PAID" ? `(Net ${formatPaise(order.netMinor)})` : ""}
                    </span>
                    {order.bookingId ? (
                      <Link
                        href={`/lawyer/dashboard/appointments?q=${encodeURIComponent(order.bookingId)}`}
                        className="text-xs font-bold text-[#F43F5E] hover:underline"
                      >
                        View Details
                      </Link>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>

            <LawyerPagination
              total={filtered.length}
              page={safePage}
              pageSize={pageSize}
              onPageChange={setPage}
              onPageSizeChange={(nextSize) => {
                setPageSize(nextSize);
                setPage(1);
              }}
              itemLabel="transactions"
            />
          </>
        )}
      </div>
    </div>
  );
}
