"use client";

import { useMemo, useState } from "react";
import {
  CalendarCheck2,
  CheckCircle2,
  ClipboardList,
  Clock3,
  Search,
  Video,
  Building2,
  XCircle,
} from "lucide-react";
import { formatPaise } from "@/lib/money";
import { formatWhen } from "@/lib/time";
import { LawyerAppointmentActions } from "@/components/lawyers/lawyer-appointment-actions";
import { LawyerPagination } from "@/components/lawyers/lawyer-pagination";

export type LawyerAppointmentRow = {
  id: string;
  startsAtIso: string;
  status: string;
  mode: string | null;
  amountMinor: number;
  paymentStatus: string;
  caseType: string;
  notes: string;
  cancelReason: string | null;
  matterId: string | null;
  memberName: string;
  memberEmail: string;
  memberPhone: string | null;
};

const TABS = [
  { key: "ALL", label: "All" },
  { key: "PENDING", label: "Pending" },
  { key: "CONFIRMED", label: "Confirmed" },
  { key: "COMPLETED", label: "Completed" },
  { key: "CANCELLED", label: "Cancelled" },
] as const;

type TabKey = (typeof TABS)[number]["key"];

function matchesTab(status: string, tab: TabKey) {
  if (tab === "ALL") return true;
  if (tab === "PENDING") return status === "PENDING" || status === "PENDING_PAYMENT";
  if (tab === "CONFIRMED") return status === "CONFIRMED" || status === "IN_PROGRESS";
  if (tab === "COMPLETED") return status === "COMPLETED";
  return ["CANCELLED", "REJECTED", "REFUNDED", "NO_SHOW"].includes(status);
}

function statusBadge(status: string) {
  if (status === "CONFIRMED" || status === "COMPLETED") {
    return "border-emerald-200 bg-emerald-50 text-emerald-700";
  }
  if (status === "IN_PROGRESS") {
    return "border-sky-200 bg-sky-50 text-sky-700";
  }
  if (status === "PENDING" || status === "PENDING_PAYMENT") {
    return "border-amber-200 bg-amber-50 text-amber-800";
  }
  return "border-rose-200 bg-[#FFF1F2] text-[#E11D48]";
}

export function LawyerAppointmentsView({
  rows,
  initialTab = "ALL",
  initialQuery = "",
  counts,
}: {
  rows: LawyerAppointmentRow[];
  initialTab?: string;
  initialQuery?: string;
  counts: { total: number; pending: number; confirmed: number; completed: number; cancelled: number };
}) {
  const [tab, setTab] = useState<TabKey>(
    TABS.some((t) => t.key === initialTab.toUpperCase()) ? (initialTab.toUpperCase() as TabKey) : "ALL",
  );
  const [query, setQuery] = useState(initialQuery);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter((item) => {
      if (!matchesTab(item.status, tab)) return false;
      if (!q) return true;
      return (
        item.memberName.toLowerCase().includes(q) ||
        item.id.toLowerCase().includes(q) ||
        item.caseType.toLowerCase().includes(q)
      );
    });
  }, [rows, tab, query]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paged = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  const kpis = [
    { label: "Total Appointments", value: counts.total, icon: ClipboardList, tone: "bg-[#FFF1F2] text-[#F43F5E]" },
    { label: "Pending", value: counts.pending, icon: Clock3, tone: "bg-amber-50 text-amber-700" },
    { label: "Confirmed", value: counts.confirmed, icon: CalendarCheck2, tone: "bg-sky-50 text-sky-700" },
    { label: "Completed", value: counts.completed, icon: CheckCircle2, tone: "bg-emerald-50 text-emerald-700" },
    { label: "Cancelled", value: counts.cancelled, icon: XCircle, tone: "bg-rose-50 text-rose-600" },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-bold tracking-[0.16em] text-[#F43F5E] uppercase">Workspace</p>
          <h1 className="mt-1 text-2xl font-black text-[#0F172A] sm:text-3xl">Appointments</h1>
          <p className="mt-1 text-sm text-[#64748B]">
            Manage your client consultations, upcoming appointments, and consultation status.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {kpis.map((card) => {
          const Icon = card.icon;
          return (
            <div key={card.label} className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-2xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">{card.label}</span>
                <span className={`grid h-8 w-8 place-items-center rounded-xl ${card.tone}`}>
                  <Icon className="h-4 w-4" />
                </span>
              </div>
              <p className="mt-2 text-2xl font-black text-[#0F172A] tabular-nums">{card.value}</p>
            </div>
          );
        })}
      </div>

      {/* Compact Filter & Search Toolbar */}
      <div className="flex flex-col gap-3 rounded-2xl border border-[#E2E8F0] bg-white p-3.5 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Appointment status filters">
          {TABS.map((t) => {
            const active = tab === t.key;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => {
                  setTab(t.key);
                  setPage(1);
                }}
                className={`h-9 rounded-xl px-3.5 text-xs font-semibold transition ${
                  active
                    ? "bg-[#F43F5E] text-white shadow-xs"
                    : "border border-[#E2E8F0] bg-[#F8FAFC] text-[#334155] hover:bg-slate-100"
                }`}
              >
                {t.label}
              </button>
            );
          })}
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
            placeholder="Search client, reference, case type..."
            aria-label="Search appointments"
            className="h-10 w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] pl-9 pr-3 text-xs text-[#0F172A] focus:border-[#F43F5E] focus:bg-white focus:outline-none"
          />
        </div>
      </div>

      {/* Desktop Table + Mobile Cards */}
      <div className="overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-2xs">
        {paged.length === 0 ? (
          <div className="p-12 text-center space-y-2">
            <ClipboardList className="mx-auto h-9 w-9 text-[#94A3B8]" />
            <p className="text-sm font-bold text-[#0F172A]">
              {rows.length === 0 ? "No appointments yet" : "No appointments match your filters"}
            </p>
            <p className="text-xs text-[#64748B]">
              {rows.length === 0
                ? "Client consultation bookings will appear here once scheduled."
                : "Try clearing the search query or switching status tabs."}
            </p>
          </div>
        ) : (
          <>
            <div className="hidden lg:block overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                  <tr>
                    <th className="px-4 py-3">Client &amp; Ref</th>
                    <th className="px-4 py-3">Mode &amp; Case Type</th>
                    <th className="px-4 py-3">Scheduled</th>
                    <th className="px-4 py-3">Fee &amp; Payment</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {paged.map((item) => {
                    const feeText = item.amountMinor > 0 ? formatPaise(item.amountMinor) : "Free (₹0)";
                    const whenText = formatWhen(new Date(item.startsAtIso));
                    return (
                      <tr key={item.id} className="hover:bg-[#F8FAFC]/70 transition">
                        <td className="px-4 py-3.5">
                          <div className="flex items-center gap-2.5">
                            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[#FFF1F2] text-xs font-bold text-[#E11D48]">
                              {item.memberName.slice(0, 2).toUpperCase()}
                            </span>
                            <div className="min-w-0">
                              <p className="font-bold text-[#0F172A] truncate">{item.memberName}</p>
                              <p className="font-mono text-[10px] text-[#64748B]">#{item.id.slice(-8)}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3.5">
                          <p className="font-semibold text-[#0F172A]">{item.caseType}</p>
                          <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] text-[#64748B]">
                            {item.mode === "IN_PERSON" ? <Building2 className="h-3 w-3" /> : <Video className="h-3 w-3" />}
                            <span>{item.mode === "IN_PERSON" ? "Chamber Visit" : "Video / Online"}</span>
                          </p>
                        </td>
                        <td className="px-4 py-3.5 whitespace-nowrap text-[#334155] font-medium">{whenText}</td>
                        <td className="px-4 py-3.5">
                          <p className="font-bold text-[#0F172A]">{feeText}</p>
                          <p className="text-[10px] text-[#64748B]">{item.paymentStatus}</p>
                        </td>
                        <td className="px-4 py-3.5">
                          <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${statusBadge(item.status)}`}>
                            {item.status.replaceAll("_", " ")}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 text-right">
                          <LawyerAppointmentActions
                            bookingId={item.id}
                            status={item.status}
                            mode={item.mode}
                            clientName={item.memberName}
                            clientEmail={item.memberEmail}
                            clientPhone={item.memberPhone}
                            caseType={item.caseType}
                            clientNotes={item.notes}
                            startsAtIso={item.startsAtIso}
                            appointmentTime={whenText}
                            feeText={feeText}
                            paymentStatus={item.paymentStatus}
                            cancelReason={item.cancelReason}
                            matterId={item.matterId}
                          />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="divide-y divide-[#E2E8F0] lg:hidden">
              {paged.map((item) => {
                const feeText = item.amountMinor > 0 ? formatPaise(item.amountMinor) : "Free (₹0)";
                const whenText = formatWhen(new Date(item.startsAtIso));
                return (
                  <div key={item.id} className="p-4 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-bold text-[#0F172A]">{item.memberName}</p>
                        <p className="text-xs font-semibold text-[#F43F5E]">{item.caseType}</p>
                        <p className="font-mono text-[10px] text-[#64748B]">#{item.id.slice(-8)}</p>
                      </div>
                      <span className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${statusBadge(item.status)}`}>
                        {item.status.replaceAll("_", " ")}
                      </span>
                    </div>
                    <div className="text-xs text-[#64748B] space-y-0.5">
                      <p>{whenText} · {item.mode === "IN_PERSON" ? "Chamber Visit" : "Video / Online"}</p>
                      <p>Fee: <strong className="text-[#0F172A]">{feeText}</strong> ({item.paymentStatus})</p>
                    </div>
                    <LawyerAppointmentActions
                      bookingId={item.id}
                      status={item.status}
                      mode={item.mode}
                      clientName={item.memberName}
                      clientEmail={item.memberEmail}
                      clientPhone={item.memberPhone}
                      caseType={item.caseType}
                      clientNotes={item.notes}
                      startsAtIso={item.startsAtIso}
                      appointmentTime={whenText}
                      feeText={feeText}
                      paymentStatus={item.paymentStatus}
                      cancelReason={item.cancelReason}
                      matterId={item.matterId}
                    />
                  </div>
                );
              })}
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
              itemLabel="appointments"
            />
          </>
        )}
      </div>
    </div>
  );
}
