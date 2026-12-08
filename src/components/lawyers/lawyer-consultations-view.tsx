"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Calendar, CheckCircle2, Clock3, Search, Stethoscope, Video, Building2, Activity } from "lucide-react";
import { formatPaise } from "@/lib/money";
import { formatWhen } from "@/lib/time";
import { LawyerPagination } from "@/components/lawyers/lawyer-pagination";

export type LawyerConsultationRow = {
  id: string;
  startsAtIso: string;
  endsAtIso: string;
  status: string;
  mode: string | null;
  amountMinor: number;
  memberName: string;
  typeLabel: string;
  notesText: string;
  matterId: string | null;
};

function statusBadge(status: string) {
  if (status === "COMPLETED") return "border-emerald-200 bg-emerald-50 text-emerald-700";
  if (status === "CONFIRMED" || status === "IN_PROGRESS") return "border-sky-200 bg-sky-50 text-sky-700";
  if (status === "PENDING" || status === "PENDING_PAYMENT") return "border-amber-200 bg-amber-50 text-amber-800";
  return "border-rose-200 bg-[#FFF1F2] text-[#E11D48]";
}

export function LawyerConsultationsView({ rows }: { rows: LawyerConsultationRow[] }) {
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const summary = useMemo(() => {
    const now = Date.now();
    const upcoming = rows.filter((r) => ["CONFIRMED", "PENDING", "PENDING_PAYMENT"].includes(r.status) && new Date(r.startsAtIso).getTime() >= now).length;
    const active = rows.filter((r) => r.status === "IN_PROGRESS" || r.status === "CONFIRMED").length;
    const completed = rows.filter((r) => r.status === "COMPLETED").length;
    return { total: rows.length, upcoming, active, completed };
  }, [rows]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter((r) => {
      if (statusFilter !== "ALL" && r.status !== statusFilter) return false;
      if (!q) return true;
      return (
        r.memberName.toLowerCase().includes(q) ||
        r.id.toLowerCase().includes(q) ||
        r.typeLabel.toLowerCase().includes(q)
      );
    });
  }, [rows, statusFilter, query]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paged = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-bold tracking-[0.16em] text-[#F43F5E] uppercase">Workspace</p>
        <h1 className="mt-1 text-2xl font-black text-[#0F172A] sm:text-3xl">Consultation History</h1>
        <p className="mt-1 text-sm text-[#64748B]">
          Verified record of all scheduled, active, and completed legal consultations.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { label: "Total Consultations", value: summary.total, icon: Stethoscope, tone: "bg-[#FFF1F2] text-[#F43F5E]" },
          { label: "Upcoming", value: summary.upcoming, icon: Calendar, tone: "bg-sky-50 text-sky-700" },
          { label: "Active / Confirmed", value: summary.active, icon: Activity, tone: "bg-amber-50 text-amber-700" },
          { label: "Completed", value: summary.completed, icon: CheckCircle2, tone: "bg-emerald-50 text-emerald-700" },
        ].map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div key={kpi.label} className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-2xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">{kpi.label}</span>
                <span className={`grid h-8 w-8 place-items-center rounded-xl ${kpi.tone}`}>
                  <Icon className="h-4 w-4" />
                </span>
              </div>
              <p className="mt-2 text-2xl font-black text-[#0F172A] tabular-nums">{kpi.value}</p>
            </div>
          );
        })}
      </div>

      <div className="flex flex-col gap-3 rounded-2xl border border-[#E2E8F0] bg-white p-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          {["ALL", "CONFIRMED", "IN_PROGRESS", "COMPLETED", "CANCELLED"].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => {
                setStatusFilter(st);
                setPage(1);
              }}
              className={`h-9 rounded-xl px-3 text-xs font-semibold transition ${
                statusFilter === st
                  ? "bg-[#F43F5E] text-white"
                  : "border border-[#E2E8F0] bg-[#F8FAFC] text-[#334155] hover:bg-slate-100"
              }`}
            >
              {st === "ALL" ? "All" : st.replaceAll("_", " ")}
            </button>
          ))}
        </div>
        <div className="relative w-full sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8]" />
          <input
            type="search"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(1);
            }}
            placeholder="Search client, reference, type..."
            className="h-10 w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] pl-9 pr-3 text-xs text-[#0F172A] focus:border-[#F43F5E] focus:bg-white focus:outline-none"
          />
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-2xs">
        {paged.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <Clock3 className="mx-auto h-9 w-9 text-[#94A3B8]" />
            <p className="text-sm font-bold text-[#0F172A]">
              {rows.length === 0 ? "No consultations recorded yet" : "No consultations match your filter"}
            </p>
            <p className="text-xs text-[#64748B]">
              Consultations appear here once booked by clients. Check Appointments for incoming requests.
            </p>
            <Link
              href="/lawyer/dashboard/appointments"
              className="inline-flex h-10 items-center justify-center rounded-xl bg-[#F43F5E] px-4 text-xs font-bold text-white hover:bg-[#E11D48] transition"
            >
              View Appointments
            </Link>
          </div>
        ) : (
          <>
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                  <tr>
                    <th className="px-4 py-3">Client &amp; Ref</th>
                    <th className="px-4 py-3">Type &amp; Mode</th>
                    <th className="px-4 py-3">Scheduled</th>
                    <th className="px-4 py-3">Duration</th>
                    <th className="px-4 py-3">Fee</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {paged.map((c) => {
                    const durationMins = Math.max(
                      15,
                      Math.round((new Date(c.endsAtIso).getTime() - new Date(c.startsAtIso).getTime()) / 60000),
                    );
                    return (
                      <tr key={c.id} className="hover:bg-[#F8FAFC]/70 transition">
                        <td className="px-4 py-3.5">
                          <div className="flex items-center gap-2.5">
                            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[#FFF1F2] text-xs font-bold text-[#E11D48]">
                              {c.memberName.slice(0, 2).toUpperCase()}
                            </span>
                            <div>
                              <p className="font-bold text-[#0F172A]">{c.memberName}</p>
                              <p className="font-mono text-[10px] text-[#64748B]">#{c.id.slice(-8)}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3.5">
                          <p className="font-semibold text-[#0F172A]">{c.typeLabel}</p>
                          <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] text-[#64748B]">
                            {c.mode === "IN_PERSON" ? <Building2 className="h-3 w-3" /> : <Video className="h-3 w-3" />}
                            <span>{c.mode === "IN_PERSON" ? "In-Person" : "Video"}</span>
                          </p>
                        </td>
                        <td className="px-4 py-3.5 whitespace-nowrap text-[#334155]">{formatWhen(new Date(c.startsAtIso))}</td>
                        <td className="px-4 py-3.5 whitespace-nowrap text-[#64748B]">{durationMins} min</td>
                        <td className="px-4 py-3.5 whitespace-nowrap font-bold text-[#0F172A]">
                          {c.amountMinor > 0 ? formatPaise(c.amountMinor) : "Free (₹0)"}
                        </td>
                        <td className="px-4 py-3.5">
                          <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${statusBadge(c.status)}`}>
                            {c.status.replaceAll("_", " ")}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 text-right whitespace-nowrap">
                          <Link
                            href={c.matterId ? `/lawyer/dashboard/legal-matters/${c.matterId}` : `/lawyer/dashboard/appointments?q=${encodeURIComponent(c.id)}`}
                            className="inline-flex h-8 items-center rounded-lg bg-[#FFF1F2] px-3 text-xs font-bold text-[#E11D48] hover:bg-rose-100"
                          >
                            View Details
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="divide-y divide-[#E2E8F0] md:hidden">
              {paged.map((c) => (
                <div key={c.id} className="p-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-bold text-[#0F172A]">{c.memberName}</p>
                      <p className="text-xs font-semibold text-[#F43F5E]">{c.typeLabel}</p>
                    </div>
                    <span className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${statusBadge(c.status)}`}>
                      {c.status.replaceAll("_", " ")}
                    </span>
                  </div>
                  <p className="text-xs text-[#64748B]">{formatWhen(new Date(c.startsAtIso))}</p>
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#0F172A]">
                      {c.amountMinor > 0 ? formatPaise(c.amountMinor) : "Free (₹0)"}
                    </span>
                    <Link
                      href={c.matterId ? `/lawyer/dashboard/legal-matters/${c.matterId}` : `/lawyer/dashboard/appointments?q=${encodeURIComponent(c.id)}`}
                      className="inline-flex h-8 items-center rounded-lg bg-[#FFF1F2] px-3 text-xs font-bold text-[#E11D48]"
                    >
                      View Details
                    </Link>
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
              itemLabel="consultations"
            />
          </>
        )}
      </div>
    </div>
  );
}
