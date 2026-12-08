"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Briefcase, CheckCircle2, Clock3, FileText, Scale, Search } from "lucide-react";
import { formatWhen } from "@/lib/time";
import { LawyerPagination } from "@/components/lawyers/lawyer-pagination";

export type LawyerMatterListItem = {
  id: string;
  matterNumber: string;
  title: string;
  category: string;
  status: string;
  conflictStatus: string;
  jurisdiction: string | null;
  description: string | null;
  clientName: string;
  documentsCount: number;
  createdAtIso: string;
  updatedAtIso: string;
};

function matterBadge(status: string) {
  if (status === "COMPLETED" || status === "CLOSED") return "border-emerald-200 bg-emerald-50 text-emerald-700";
  if (status === "ACTIVE") return "border-sky-200 bg-sky-50 text-sky-700";
  if (status === "INTAKE" || status === "CONFLICT_REVIEW" || status === "AWAITING_CLIENT") {
    return "border-amber-200 bg-amber-50 text-amber-800";
  }
  return "border-slate-200 bg-slate-100 text-slate-700";
}

export function LawyerMattersView({ matters }: { matters: LawyerMatterListItem[] }) {
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const stats = useMemo(() => {
    const active = matters.filter((m) => m.status === "ACTIVE").length;
    const pending = matters.filter((m) => ["INTAKE", "CONFLICT_REVIEW", "AWAITING_CLIENT", "ON_HOLD"].includes(m.status)).length;
    const closed = matters.filter((m) => ["COMPLETED", "CLOSED", "WITHDRAWN"].includes(m.status)).length;
    return { total: matters.length, active, pending, closed };
  }, [matters]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return matters.filter((m) => {
      if (statusFilter === "ACTIVE" && m.status !== "ACTIVE") return false;
      if (statusFilter === "PENDING" && !["INTAKE", "CONFLICT_REVIEW", "AWAITING_CLIENT", "ON_HOLD"].includes(m.status)) return false;
      if (statusFilter === "CLOSED" && !["COMPLETED", "CLOSED", "WITHDRAWN"].includes(m.status)) return false;
      if (!q) return true;
      return (
        m.matterNumber.toLowerCase().includes(q) ||
        m.title.toLowerCase().includes(q) ||
        m.clientName.toLowerCase().includes(q) ||
        m.category.toLowerCase().includes(q)
      );
    });
  }, [matters, statusFilter, query]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paged = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-bold tracking-[0.16em] text-[#F43F5E] uppercase">Legal Practice</p>
        <h1 className="mt-1 text-2xl font-black text-[#0F172A] sm:text-3xl">Legal Matters</h1>
        <p className="mt-1 text-sm text-[#64748B]">
          Manage your authorized client matters, documents, and case activities.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { label: "Total Legal Matters", value: stats.total, icon: Scale, tone: "bg-[#FFF1F2] text-[#F43F5E]" },
          { label: "Active Matters", value: stats.active, icon: Briefcase, tone: "bg-sky-50 text-sky-700" },
          { label: "Pending Matters", value: stats.pending, icon: Clock3, tone: "bg-amber-50 text-amber-700" },
          { label: "Closed Matters", value: stats.closed, icon: CheckCircle2, tone: "bg-emerald-50 text-emerald-700" },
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
          {[
            { key: "ALL", label: "All Matters" },
            { key: "ACTIVE", label: "Active" },
            { key: "PENDING", label: "Pending / Intake" },
            { key: "CLOSED", label: "Closed" },
          ].map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => {
                setStatusFilter(t.key);
                setPage(1);
              }}
              className={`h-9 rounded-xl px-3 text-xs font-semibold transition ${
                statusFilter === t.key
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
            placeholder="Search reference, client, category..."
            className="h-10 w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] pl-9 pr-3 text-xs text-[#0F172A] focus:border-[#F43F5E] focus:bg-white focus:outline-none"
          />
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-2xs">
        {paged.length === 0 ? (
          <div className="p-12 text-center space-y-2">
            <Briefcase className="mx-auto h-9 w-9 text-[#94A3B8]" />
            <p className="text-sm font-bold text-[#0F172A]">
              {matters.length === 0 ? "No active legal matters" : "No legal matters match your filter"}
            </p>
            <p className="text-xs text-[#64748B]">
              Confidential matters are initiated automatically when a client schedules a legal consultation.
            </p>
          </div>
        ) : (
          <>
            <div className="divide-y divide-[#E2E8F0]">
              {paged.map((m) => (
                <div key={m.id} className="p-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between hover:bg-[#F8FAFC]/70 transition">
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full border border-[#FECDD3] bg-[#FFF1F2] px-2.5 py-0.5 font-mono text-[11px] font-bold text-[#E11D48]">
                        {m.matterNumber}
                      </span>
                      <span className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${matterBadge(m.status)}`}>
                        {m.status.replaceAll("_", " ")}
                      </span>
                      {m.conflictStatus === "POTENTIAL_CONFLICT" ? (
                        <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[10px] font-bold text-amber-800">
                          Conflict Screening Required
                        </span>
                      ) : null}
                    </div>
                    <p className="text-sm font-bold text-[#0F172A] [overflow-wrap:anywhere]">{m.title}</p>
                    <p className="text-xs text-[#64748B]">
                      Client: <strong className="text-[#0F172A]">{m.clientName}</strong> · Category: {m.category}
                      {m.jurisdiction ? ` · ${m.jurisdiction}` : ""}
                    </p>
                    {m.description ? <p className="text-xs text-[#64748B] line-clamp-1">{m.description}</p> : null}
                  </div>

                  <div className="flex flex-wrap items-center gap-3 shrink-0">
                    <div className="text-left sm:text-right text-[11px] text-[#64748B]">
                      <p className="inline-flex items-center gap-1 font-semibold text-[#0F172A]">
                        <FileText className="h-3.5 w-3.5 text-[#F43F5E]" />
                        <span>{m.documentsCount} docs</span>
                      </p>
                      <p>Updated {formatWhen(new Date(m.updatedAtIso))}</p>
                    </div>
                    <Link
                      href={`/lawyer/dashboard/legal-matters/${m.id}`}
                      className="inline-flex h-10 items-center rounded-xl bg-[#F43F5E] px-4 text-xs font-bold text-white shadow-xs hover:bg-[#E11D48] transition"
                    >
                      Open Case File →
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
              itemLabel="matters"
            />
          </>
        )}
      </div>
    </div>
  );
}
