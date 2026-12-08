"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  CalendarCheck,
  CalendarClock,
  CheckCircle2,
  CreditCard,
  Eye,
  X,
  XCircle,
} from "lucide-react";
import { formatPaise } from "@/lib/money";
import { formatWhen } from "@/lib/time";
import { AdminPaginationBar } from "@/components/admin/admin-ops-shared";
import {
  GlowAdminHeader,
  GlowBookingBadge,
  GlowEmptyState,
  GlowKpiCard,
  GlowPaymentBadge,
} from "@/components/admin/glow/glow-admin-shared";
import { GlowFilterField, GlowFilterToolbar } from "@/components/admin/glow/glow-filter-toolbar";
import type { glowAdminAppointments } from "@/server/services/glow-admin-service";

type AppointmentsData = Awaited<ReturnType<typeof glowAdminAppointments>>;

export function GlowAppointmentsClient({
  data,
  initialFilters,
}: {
  data: AppointmentsData;
  initialFilters: { q: string; status: string; paymentStatus: string; startDate: string; endDate: string };
}) {
  const router = useRouter();
  const [q, setQ] = useState(initialFilters.q);
  const [status, setStatus] = useState(initialFilters.status);
  const [paymentStatus, setPaymentStatus] = useState(initialFilters.paymentStatus);
  const [startDate, setStartDate] = useState(initialFilters.startDate);
  const [endDate, setEndDate] = useState(initialFilters.endDate);
  const [selected, setSelected] = useState<AppointmentsData["items"][number] | null>(null);

  function applyFilters(overrides?: Partial<typeof initialFilters>) {
    const next = { q, status, paymentStatus, startDate, endDate, ...overrides };
    const qs = new URLSearchParams();
    if (next.q.trim()) qs.set("q", next.q.trim());
    if (next.status) qs.set("status", next.status);
    if (next.paymentStatus) qs.set("paymentStatus", next.paymentStatus);
    if (next.startDate) qs.set("startDate", next.startDate);
    if (next.endDate) qs.set("endDate", next.endDate);
    const str = qs.toString();
    router.push(str ? `/admin/glow-appointments?${str}` : "/admin/glow-appointments");
  }

  function clearFilters() {
    setQ("");
    setStatus("");
    setPaymentStatus("");
    setStartDate("");
    setEndDate("");
    router.push("/admin/glow-appointments");
  }

  return (
    <div className="space-y-6">
      <GlowAdminHeader
        section="Appointments"
        title="Appointment Monitoring"
        description="Track Glow Space bookings, studio business attribution, sandbox payment states, and commission snapshots."
      />

      {/* 6 Summary Cards */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <GlowKpiCard label="Total" value={data.summary.total} icon={<CalendarCheck className="h-4 w-4" />} accent="rose" />
        <GlowKpiCard label="Upcoming" value={data.summary.upcoming} icon={<CalendarClock className="h-4 w-4" />} accent="navy" />
        <GlowKpiCard label="Confirmed" value={data.summary.confirmed} icon={<CheckCircle2 className="h-4 w-4" />} accent="emerald" />
        <GlowKpiCard label="Completed" value={data.summary.completed} icon={<CheckCircle2 className="h-4 w-4" />} accent="blue" />
        <GlowKpiCard label="Cancelled" value={data.summary.cancelled} icon={<XCircle className="h-4 w-4" />} accent="slate" />
        <GlowKpiCard label="Payment Issue" value={data.summary.paymentIssue} icon={<AlertTriangle className="h-4 w-4" />} accent="amber" />
      </div>

      {/* Compact Horizontal Filter Toolbar */}
      <GlowFilterToolbar
        searchValue={q}
        onSearchChange={setQ}
        searchPlaceholder="Customer, studio, or booking ID..."
        activeCount={[Boolean(status), Boolean(paymentStatus), Boolean(startDate), Boolean(endDate)].filter(Boolean).length}
        onSubmit={() => applyFilters()}
        onReset={clearFilters}
        onRefresh={() => router.refresh()}
      >
        <GlowFilterField label="Booking Status" className="md:col-span-2 lg:col-span-2">
          <select
            aria-label="Appointment status"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              applyFilters({ status: e.target.value });
            }}
            className="h-[38px] w-full rounded-xl border border-[#e2e8f0] bg-white px-2.5 text-xs font-semibold text-[#334155]"
          >
            <option value="">All Statuses</option>
            <option value="PENDING">Pending</option>
            <option value="CONFIRMED">Confirmed</option>
            <option value="COMPLETED">Completed</option>
            <option value="CANCELLED">Cancelled</option>
          </select>
        </GlowFilterField>
        <GlowFilterField label="Payment State" className="md:col-span-2 lg:col-span-2">
          <select
            aria-label="Payment status"
            value={paymentStatus}
            onChange={(e) => {
              setPaymentStatus(e.target.value);
              applyFilters({ paymentStatus: e.target.value });
            }}
            className="h-[38px] w-full rounded-xl border border-[#e2e8f0] bg-white px-2.5 text-xs font-semibold text-[#334155]"
          >
            <option value="">All Payments</option>
            <option value="PAID">Paid</option>
            <option value="PENDING">Pending</option>
            <option value="CREATED">Initiated</option>
            <option value="FAILED">Failed</option>
          </select>
        </GlowFilterField>
        <GlowFilterField label="From Date" className="md:col-span-2 lg:col-span-2">
          <input
            type="date"
            aria-label="From date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="h-[38px] w-full rounded-xl border border-[#e2e8f0] bg-[#f8fafc] px-2.5 text-xs text-[#0f172a]"
          />
        </GlowFilterField>
        <GlowFilterField label="To Date" className="md:col-span-2 lg:col-span-2">
          <input
            type="date"
            aria-label="To date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="h-[38px] w-full rounded-xl border border-[#e2e8f0] bg-[#f8fafc] px-2.5 text-xs text-[#0f172a]"
          />
        </GlowFilterField>
      </GlowFilterToolbar>

      {data.items.length === 0 ? (
        <GlowEmptyState
          icon={<CalendarCheck className="h-5 w-5" />}
          title="No appointments match your filters"
          description="Bookings placed by members with verified Glow Space studios and stylists appear here."
        />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-[#e2e8f0] bg-white shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#f1f5f9] bg-[#f8fafc] text-[11px] font-bold tracking-wider text-[#64748b] uppercase">
                <tr>
                  <th className="px-4 py-3">Ref &amp; Schedule</th>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Studio / Stylist</th>
                  <th className="px-4 py-3">Service</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Payment</th>
                  <th className="px-4 py-3">Amount</th>
                  <th className="px-4 py-3 text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f1f5f9]">
                {data.items.map((row) => (
                  <tr key={row.id} className="hover:bg-[#f8fafc]/70">
                    <td className="px-4 py-3">
                      <p className="font-bold text-[#0f172a]">{formatWhen(row.startsAt)}</p>
                      <p className="font-mono text-[10px] text-[#64748b]">{row.id.slice(-10)}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-bold text-[#0f172a]">{row.member}</p>
                      <p className="text-[11px] text-[#64748b]">{row.memberEmail}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-bold text-[#0f172a]">{row.provider}</p>
                      <p className="text-[11px] text-[#64748b]">{row.ownerName}</p>
                    </td>
                    <td className="px-4 py-3 font-medium text-[#334155]">{row.service}</td>
                    <td className="px-4 py-3">
                      <GlowBookingBadge status={row.status} />
                    </td>
                    <td className="px-4 py-3">
                      <GlowPaymentBadge status={row.paymentStatus} />
                    </td>
                    <td className="px-4 py-3 font-black text-[#0f172a]">{formatPaise(row.amountMinor)}</td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => setSelected(row)}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#e2e8f0] bg-white px-2.5 py-1.5 text-[11px] font-bold text-[#0f172a] hover:bg-slate-50"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        <span>View Details</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <AdminPaginationBar
        page={data.page}
        pageSize={data.pageSize}
        total={data.total}
        pageCount={data.pageCount}
        onPageChange={(nextPage) => {
          const qs = new URLSearchParams(window.location.search);
          qs.set("page", String(nextPage));
          router.push(`/admin/glow-appointments?${qs.toString()}`);
        }}
        onPageSizeChange={(nextSize) => {
          const qs = new URLSearchParams(window.location.search);
          qs.set("pageSize", String(nextSize));
          qs.set("page", "1");
          router.push(`/admin/glow-appointments?${qs.toString()}`);
        }}
      />

      {/* Appointment Details Drawer */}
      {selected ? (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/40" role="dialog" aria-modal="true">
          <div className="flex h-full w-full max-w-md flex-col overflow-y-auto bg-white p-5 shadow-2xl">
            <div className="flex items-start justify-between border-b border-[#f1f5f9] pb-3">
              <div>
                <p className="text-[11px] font-bold text-[#e11d48] uppercase">Appointment Details</p>
                <h2 className="text-base font-black text-[#0f172a]">{selected.service}</h2>
                <p className="font-mono text-[11px] text-[#64748b]">{selected.id}</p>
              </div>
              <button type="button" onClick={() => setSelected(null)} className="rounded-lg p-1.5 text-[#64748b] hover:bg-slate-100">
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-4 text-xs">
              <div className="flex items-center gap-2">
                <GlowBookingBadge status={selected.status} />
                <GlowPaymentBadge status={selected.paymentStatus} />
                <span className="rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-700">
                  {selected.gateway}
                </span>
              </div>

              <div className="space-y-2 rounded-xl border border-[#e2e8f0] bg-[#f8fafc] p-3.5">
                <p className="text-[11px] font-extrabold tracking-wider text-[#64748b] uppercase">Customer &amp; Studio</p>
                <Kv label="Customer" value={selected.member} />
                <Kv label="Customer Email" value={selected.memberEmail} />
                <Kv label="Studio / Business" value={selected.provider} />
                <Kv label="Owner" value={selected.ownerName} />
                <Kv label="City" value={selected.city || "—"} />
              </div>

              <div className="space-y-2 rounded-xl border border-[#e2e8f0] bg-[#f8fafc] p-3.5">
                <p className="text-[11px] font-extrabold tracking-wider text-[#64748b] uppercase">Schedule &amp; Financial Snapshot</p>
                <Kv label="Starts At" value={formatWhen(selected.startsAt)} />
                <Kv label="Ends At" value={formatWhen(selected.endsAt)} />
                <Kv label="Gross Amount" value={formatPaise(selected.amountMinor)} />
                <Kv label="Platform Commission" value={formatPaise(selected.commissionMinor)} />
                <Kv label="Net Provider" value={formatPaise(Math.max(0, selected.amountMinor - selected.commissionMinor))} />
                <Kv label="Gateway Ref" value={selected.gatewayRef || "Sandbox test order"} />
              </div>

              <div className="flex items-start gap-2 rounded-xl border border-sky-200 bg-sky-50 p-3 text-sky-900">
                <CreditCard className="mt-0.5 h-4 w-4 shrink-0" />
                <p>
                  Completed financial records and commission snapshots are immutable. Future appointments cannot be marked completed ahead of schedule.
                </p>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function Kv({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="font-semibold text-[#64748b]">{label}</span>
      <span className="text-right font-bold text-[#0f172a]">{value}</span>
    </div>
  );
}
