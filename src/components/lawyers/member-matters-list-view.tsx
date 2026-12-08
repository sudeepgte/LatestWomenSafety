"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowRight, Briefcase, Calendar, Scale, Search } from "lucide-react";
import {
  humanMatterStatus,
  isMatterClosedStatus,
  parseMatterSharedPayload,
} from "@/lib/legal-matter";

export type MemberMatterSummary = {
  id: string;
  matterNumber: string;
  title: string;
  category: string;
  status: string;
  sharedUpdates: string | null;
  createdAtIso: string;
  updatedAtIso: string;
  lawyerUser: {
    id: string;
    name: string;
  };
};

type FilterTab = "all" | "active" | "closed";

function formatDateIst(iso: string): string {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(iso));
}

export function MemberMattersListView({ items }: { items: MemberMatterSummary[] }) {
  const [tab, setTab] = useState<FilterTab>("all");
  const [search, setSearch] = useState("");

  const counts = useMemo(() => {
    const active = items.filter((m) => !isMatterClosedStatus(m.status)).length;
    const closed = items.filter((m) => isMatterClosedStatus(m.status)).length;
    return { all: items.length, active, closed };
  }, [items]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((m) => {
      if (tab === "active" && isMatterClosedStatus(m.status)) return false;
      if (tab === "closed" && !isMatterClosedStatus(m.status)) return false;
      if (!q) return true;
      return (
        m.title.toLowerCase().includes(q) ||
        m.matterNumber.toLowerCase().includes(q) ||
        m.category.toLowerCase().includes(q) ||
        m.lawyerUser.name.toLowerCase().includes(q)
      );
    });
  }, [items, tab, search]);

  return (
    <div className="w-full min-w-0 space-y-6">
      <header className="rounded-3xl border border-[#FECDD3] bg-gradient-to-br from-[#FFF1F2] via-white to-[#FFF1F2]/60 p-5 sm:p-7">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#FECDD3] bg-white px-3 py-1 text-[11px] font-bold uppercase tracking-[0.12em] text-[#E11D48]">
              <Briefcase className="h-3.5 w-3.5 text-[#F43F5E]" />
              <span>Confidential Case Tracking</span>
            </div>
            <h1 className="text-2xl font-extrabold text-[#0F172A] sm:text-3xl">My Legal Matters</h1>
            <p className="max-w-2xl text-sm text-[#64748B]">
              Track the progress of your legal matters, review updates from your advocate, and access shared case documents.
            </p>
          </div>
          <Link
            href="/lawyers"
            className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-[#F43F5E] px-5 text-sm font-bold text-white hover:bg-[#E11D48]"
          >
            <Scale className="h-4 w-4" />
            <span>Book Legal Consultation</span>
          </Link>
        </div>
      </header>

      {/* Filter & Search Toolbar */}
      <div className="flex flex-col gap-3 rounded-2xl border border-[#E2E8F0] bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-1.5">
          {[
            { key: "all" as const, label: "All Matters", count: counts.all },
            { key: "active" as const, label: "Active", count: counts.active },
            { key: "closed" as const, label: "Closed History", count: counts.closed },
          ].map((t) => {
            const active = tab === t.key;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => setTab(t.key)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                  active
                    ? "bg-[#F43F5E] text-white"
                    : "border border-[#E2E8F0] bg-white text-[#0F172A] hover:border-[#FECDD3]"
                }`}
              >
                <span>{t.label}</span>
                <span className={`rounded-full px-1.5 py-0.5 text-[10px] ${active ? "bg-white/20" : "bg-[#F8FAFC]"}`}>
                  {t.count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search matter, lawyer, reference..."
            className="has-left-icon h-10 w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] pr-3 text-xs text-[#0F172A] focus:border-[#F43F5E] focus:bg-white focus:outline-none"
          />
        </div>
      </div>

      {/* Matters List */}
      {filtered.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-[#E2E8F0] bg-white p-10 text-center space-y-3">
          <Briefcase className="mx-auto h-10 w-10 text-[#CBD5E1]" />
          <h2 className="text-base font-extrabold text-[#0F172A]">No Legal Matters Found</h2>
          <p className="text-xs text-[#64748B]">
            {items.length === 0
              ? "Your legal matters will appear here once you initiate a legal consultation."
              : "Try switching tabs or clearing your search query."}
          </p>
        </div>
      ) : (
        <div className="divide-y divide-[#E2E8F0] rounded-2xl border border-[#E2E8F0] bg-white">
          {filtered.map((matter) => {
            const statusMeta = humanMatterStatus(matter.status);
            const shared = parseMatterSharedPayload(matter.sharedUpdates);
            const latestUpdate = shared.closure
              ? `Closed: ${shared.closure.memberMessage}`
              : shared.updates[0]
                ? `${shared.updates[0].title}: ${shared.updates[0].description}`
                : "Your advocate is reviewing your legal matter.";
            const lawyerName = matter.lawyerUser.name.startsWith("Adv.")
              ? matter.lawyerUser.name
              : `Adv. ${matter.lawyerUser.name}`;

            return (
              <article
                key={matter.id}
                className="flex flex-col gap-4 p-5 transition hover:bg-[#F8FAFC]/70 md:flex-row md:items-center md:justify-between"
              >
                <div className="min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full border border-[#FECDD3] bg-[#FFF1F2] px-2.5 py-0.5 font-mono text-[11px] font-bold text-[#E11D48]">
                      {matter.matterNumber}
                    </span>
                    <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${statusMeta.badgeClass}`}>
                      {statusMeta.label}
                    </span>
                    <span className="text-xs font-semibold text-[#64748B]">{matter.category}</span>
                  </div>

                  <h2 className="text-base font-extrabold text-[#0F172A] [overflow-wrap:anywhere]">
                    {matter.title}
                  </h2>

                  <p className="text-xs text-[#64748B]">
                    Assigned Advocate: <strong className="text-[#0F172A]">{lawyerName}</strong> ·{" "}
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="h-3 w-3" /> Opened {formatDateIst(matter.createdAtIso)}
                    </span>
                  </p>

                  <p className="line-clamp-1 text-xs text-[#0F172A]">{latestUpdate}</p>
                </div>

                <div className="shrink-0">
                  <Link
                    href={`/lawyers/matters/${matter.id}`}
                    className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-[#F43F5E] px-4 text-xs font-bold text-white transition hover:bg-[#E11D48]"
                  >
                    <span>View Case Details</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
