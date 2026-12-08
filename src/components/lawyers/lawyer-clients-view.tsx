"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Briefcase, Calendar, MessageSquare, Repeat, Search, Users } from "lucide-react";
import { LawyerPagination } from "@/components/lawyers/lawyer-pagination";

export type LawyerClientDirectoryItem = {
  id: string;
  name: string;
  email: string;
  totalConsultations: number;
  lastConsultationIso: string | null;
  nextConsultationIso: string | null;
  activeMattersCount: number;
  latestCaseType: string;
  latestStatus: string;
  latestBookingId: string;
};

function statusBadge(status: string) {
  if (status === "CONFIRMED" || status === "COMPLETED") return "border-emerald-200 bg-emerald-50 text-emerald-700";
  if (status === "IN_PROGRESS") return "border-sky-200 bg-sky-50 text-sky-700";
  if (status === "PENDING" || status === "PENDING_PAYMENT") return "border-amber-200 bg-amber-50 text-amber-800";
  return "border-rose-200 bg-[#FFF1F2] text-[#E11D48]";
}

export function LawyerClientsView({ clients }: { clients: LawyerClientDirectoryItem[] }) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"ALL" | "UPCOMING" | "RETURNING" | "ACTIVE_MATTERS">("ALL");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const stats = useMemo(() => {
    return {
      total: clients.length,
      upcoming: clients.filter((c) => Boolean(c.nextConsultationIso)).length,
      returning: clients.filter((c) => c.totalConsultations > 1).length,
      activeMatters: clients.filter((c) => c.activeMattersCount > 0).length,
    };
  }, [clients]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return clients.filter((c) => {
      if (filter === "UPCOMING" && !c.nextConsultationIso) return false;
      if (filter === "RETURNING" && c.totalConsultations <= 1) return false;
      if (filter === "ACTIVE_MATTERS" && c.activeMattersCount === 0) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        c.latestCaseType.toLowerCase().includes(q)
      );
    });
  }, [clients, filter, query]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paged = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-bold tracking-[0.16em] text-[#F43F5E] uppercase">Legal Practice</p>
        <h1 className="mt-1 text-2xl font-black text-[#0F172A] sm:text-3xl">My Clients</h1>
        <p className="mt-1 text-sm text-[#64748B]">
          Directory of clients with authorized consultations and legal representation records.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { label: "Total Authorized Clients", value: stats.total, icon: Users, tone: "bg-[#FFF1F2] text-[#F43F5E]" },
          { label: "Upcoming Consultations", value: stats.upcoming, icon: Calendar, tone: "bg-sky-50 text-sky-700" },
          { label: "Returning Clients", value: stats.returning, icon: Repeat, tone: "bg-emerald-50 text-emerald-700" },
          { label: "Active Matters", value: stats.activeMatters, icon: Briefcase, tone: "bg-amber-50 text-amber-700" },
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

      <div className="flex flex-col gap-3 rounded-2xl border border-[#E2E8F0] bg-white p-3.5 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { key: "ALL", label: "All Clients" },
              { key: "UPCOMING", label: "Upcoming" },
              { key: "RETURNING", label: "Returning" },
              { key: "ACTIVE_MATTERS", label: "Active Matters" },
            ] as const
          ).map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => {
                setFilter(t.key);
                setPage(1);
              }}
              className={`h-9 rounded-xl px-3 text-xs font-semibold transition ${
                filter === t.key
                  ? "bg-[#F43F5E] text-white"
                  : "border border-[#E2E8F0] bg-[#F8FAFC] text-[#334155] hover:bg-slate-100"
              }`}
            >
              {t.label}
            </button>
          ))}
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
            placeholder="Search client name, email, case..."
            className="h-10 w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] pl-9 pr-3 text-xs text-[#0F172A] focus:border-[#F43F5E] focus:bg-white focus:outline-none"
          />
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-2xs">
        {paged.length === 0 ? (
          <div className="p-12 text-center space-y-2">
            <Users className="mx-auto h-9 w-9 text-[#94A3B8]" />
            <p className="text-sm font-bold text-[#0F172A]">
              {clients.length === 0 ? "No authorized clients yet" : "No clients match your filters"}
            </p>
            <p className="text-xs text-[#64748B]">
              Clients appear here automatically once a consultation is booked with your practice.
            </p>
          </div>
        ) : (
          <>
            <div className="hidden lg:block overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                  <tr>
                    <th className="px-4 py-3">Client</th>
                    <th className="px-4 py-3">Consultations &amp; Matters</th>
                    <th className="px-4 py-3">Last Consultation</th>
                    <th className="px-4 py-3">Next Consultation</th>
                    <th className="px-4 py-3">Latest Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {paged.map((c) => (
                    <tr key={c.id} className="hover:bg-[#F8FAFC]/70 transition">
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-2.5">
                          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[#FFF1F2] text-xs font-bold text-[#E11D48]">
                            {c.name.slice(0, 2).toUpperCase()}
                          </span>
                          <div className="min-w-0">
                            <p className="font-bold text-[#0F172A] truncate">{c.name}</p>
                            <p className="text-[11px] text-[#64748B] truncate">{c.latestCaseType}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="font-semibold text-[#0F172A]">
                          {c.totalConsultations} consultation{c.totalConsultations === 1 ? "" : "s"}
                        </p>
                        <p className="text-[11px] text-[#64748B]">
                          {c.activeMattersCount} active matter{c.activeMattersCount === 1 ? "" : "s"}
                        </p>
                      </td>
                      <td className="px-4 py-3.5 text-[#334155]">
                        {c.lastConsultationIso ? new Date(c.lastConsultationIso).toLocaleDateString("en-IN") : "—"}
                      </td>
                      <td className="px-4 py-3.5 text-[#334155]">
                        {c.nextConsultationIso ? new Date(c.nextConsultationIso).toLocaleDateString("en-IN") : "None scheduled"}
                      </td>
                      <td className="px-4 py-3.5">
                        <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${statusBadge(c.latestStatus)}`}>
                          {c.latestStatus.replaceAll("_", " ")}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <Link
                            href={`/lawyer/dashboard/appointments?q=${encodeURIComponent(c.name)}`}
                            className="inline-flex h-8 items-center rounded-lg bg-[#FFF1F2] px-3 text-xs font-bold text-[#E11D48] hover:bg-rose-100"
                          >
                            Appointments
                          </Link>
                          <Link
                            href={`/lawyer/dashboard/messages?with=${c.id}`}
                            className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-3 text-xs font-semibold text-[#0F172A] hover:bg-slate-50"
                          >
                            <MessageSquare className="h-3.5 w-3.5" />
                            <span>Message</span>
                          </Link>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="divide-y divide-[#E2E8F0] lg:hidden">
              {paged.map((c) => (
                <div key={c.id} className="p-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-bold text-[#0F172A]">{c.name}</p>
                      <p className="text-xs text-[#64748B]">{c.latestCaseType}</p>
                    </div>
                    <span className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${statusBadge(c.latestStatus)}`}>
                      {c.latestStatus.replaceAll("_", " ")}
                    </span>
                  </div>
                  <p className="text-xs text-[#64748B]">
                    {c.totalConsultations} consultations · {c.activeMattersCount} active matters
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <Link
                      href={`/lawyer/dashboard/appointments?q=${encodeURIComponent(c.name)}`}
                      className="inline-flex h-8 items-center rounded-lg bg-[#FFF1F2] px-3 text-xs font-bold text-[#E11D48]"
                    >
                      View Appointments
                    </Link>
                    <Link
                      href={`/lawyer/dashboard/messages?with=${c.id}`}
                      className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-3 text-xs font-semibold text-[#0F172A]"
                    >
                      <MessageSquare className="h-3.5 w-3.5" />
                      <span>Message</span>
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
              itemLabel="clients"
            />
          </>
        )}
      </div>
    </div>
  );
}
