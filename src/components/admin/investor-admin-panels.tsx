/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BriefcaseBusiness,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  FileText,
  Handshake,
  RotateCcw,
  Search,
  ShieldCheck,
  Users,
} from "lucide-react";
import { api } from "@/lib/api-client";
import { StatusBadge } from "@/components/common/status-badge";
import { formatPaise } from "@/lib/money";
import { formatWhen } from "@/lib/time";
import { useToasts } from "@/components/ui/toast";

type InvestorListItem = {
  userId: string;
  name: string;
  email: string;
  phone: string | null;
  userStatus?: string;
  portraitFileId?: string | null;
  city?: string;
  state?: string;
  registeredAt: string | Date;
  verificationStatus: string;
  submittedAt: string | Date | null;
  verificationRef: string;
  investorType: string;
  organizationName: string;
  introduction?: string;
  completionPercentage: number;
};

export type AdminInvestorOverviewData = {
  stats: {
    totalInvestors: number;
    verified: number;
    pending: number;
    changesRequested: number;
    rejected: number;
    suspended: number;
    activeInterests: number;
    awaitingAdminReview: number;
    introductionsCoordinated: number;
    approvedProposalsCount: number;
    fundingTxCount: number;
  };
  recentApps: Array<{
    userId: string;
    name: string;
    portraitFileId: string | null;
    investorType: string;
    organizationName: string;
    submittedAt: string | Date | null;
    completionPercentage: number;
    verificationStatus: string;
  }>;
  recentInterests: Array<{
    id: string;
    referenceCode: string | null;
    investorName: string;
    entrepreneurName: string;
    proposalTitle: string;
    businessName: string;
    fundingMinor: number;
    status: string;
    createdAt: string | Date;
  }>;
  recentActivities: Array<{
    id: string;
    action: string;
    note: string | null;
    proposalTitle: string | null;
    createdAt: string | Date;
  }>;
};

export function AdminInvestorOverviewClient({ data }: { data: AdminInvestorOverviewData }) {
  const { stats, recentApps, recentInterests, recentActivities } = data;
  const todayLabel = new Intl.DateTimeFormat("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  }).format(new Date());

  const primaryCards = [
    {
      label: "Total Registered Investors",
      value: stats.totalInvestors,
      sub: "All investor accounts",
      icon: Users,
      tone: "bg-slate-100 text-[#334155]",
      href: "/admin/investors",
    },
    {
      label: "Verified Investors",
      value: stats.verified,
      sub: "Approved for private discovery",
      icon: CheckCircle2,
      tone: "bg-emerald-50 text-emerald-600",
      href: "/admin/verified-investors",
    },
    {
      label: "Pending Verification",
      value: stats.pending,
      sub: "Awaiting admin review",
      icon: Clock,
      tone: "bg-amber-50 text-amber-600",
      href: "/admin/pending-investors",
    },
    {
      label: "Active Investor Interests",
      value: stats.activeInterests,
      sub: `${stats.awaitingAdminReview} awaiting admin review`,
      icon: Handshake,
      tone: "bg-[#FFF1F2] text-[#F43F5E]",
      href: "/admin/investor-interests",
    },
  ];

  const statusDistribution = [
    { label: "Verified", count: stats.verified, color: "bg-emerald-500", href: "/admin/verified-investors" },
    { label: "Pending Review", count: stats.pending, color: "bg-amber-500", href: "/admin/pending-investors" },
    { label: "Changes Requested", count: stats.changesRequested, color: "bg-orange-400", href: "/admin/changes-requested-investors" },
    { label: "Rejected", count: stats.rejected, color: "bg-red-500", href: "/admin/rejected-investors" },
    { label: "Suspended", count: stats.suspended, color: "bg-slate-500", href: "/admin/suspended-investors" },
  ];

  const totalForBar = Math.max(1, stats.totalInvestors);

  return (
    <div className="space-y-6">
      {/* 1. Header */}
      <section className="rounded-2xl border border-[#FECDD3] bg-gradient-to-r from-[#FFF1F2]/70 via-white to-white p-5 shadow-2xs sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-full border border-[#FECDD3] bg-white px-2.5 py-0.5 text-[11px] font-bold text-[#E11D48]">
                <ShieldCheck className="h-3 w-3" /> PRIVATE INVESTOR ECOSYSTEM
              </span>
              <span className="inline-flex items-center gap-1 rounded-full border border-[#E2E8F0] bg-white px-2.5 py-0.5 text-[11px] font-semibold text-[#64748B]">
                <CalendarDays className="h-3 w-3" /> {todayLabel}
              </span>
              {stats.pending > 0 ? (
                <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold text-amber-800">
                  {stats.pending} Pending Verification
                </span>
              ) : null}
            </div>
            <h1 className="mt-2 text-xl font-black text-[#0F172A] sm:text-2xl">
              Investor Management Centre
            </h1>
            <p className="mt-1 text-xs text-[#64748B] sm:text-sm">
              Manage Investor verification, monitor business proposal interests and coordinate administrator-mediated introductions.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <Link
              href="/admin/pending-investors"
              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#F43F5E] px-4 text-xs font-semibold text-white hover:bg-[#E11D48] transition"
            >
              Review Applications
            </Link>
            <Link
              href="/admin/investor-interests"
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-4 text-xs font-semibold text-[#0F172A] hover:bg-[#F8FAFC] transition"
            >
              View Investor Interests
            </Link>
          </div>
        </div>
      </section>

      {/* 2. Primary Statistics Grid */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {primaryCards.map((c) => {
          const Icon = c.icon;
          return (
            <Link
              key={c.label}
              href={c.href}
              className="group rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-2xs transition hover:border-[#FECDD3]"
            >
              <div className="flex items-center justify-between">
                <span className={`grid h-10 w-10 place-items-center rounded-xl ${c.tone}`}>
                  <Icon className="h-5 w-5" />
                </span>
                <ArrowRight className="h-4 w-4 text-[#94A3B8] transition group-hover:translate-x-0.5 group-hover:text-[#F43F5E]" />
              </div>
              <p className="mt-4 text-2xl font-black text-[#0F172A]">{c.value}</p>
              <p className="mt-0.5 text-xs font-bold text-[#334155]">{c.label}</p>
              <p className="mt-0.5 text-[11px] text-[#64748B]">{c.sub}</p>
            </Link>
          );
        })}
      </section>

      {/* 3. Verification Overview & Status Distribution */}
      <div className="grid gap-5 lg:grid-cols-12">
        <section className="lg:col-span-7 rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-2xs space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h2 className="text-sm font-bold text-[#0F172A]">Investor Status Distribution</h2>
            <span className="text-xs text-[#64748B]">{stats.totalInvestors} total accounts</span>
          </div>
          <div className="space-y-3">
            {statusDistribution.map((s) => {
              const pct = Math.round((s.count / totalForBar) * 100);
              return (
                <Link key={s.label} href={s.href} className="block group">
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="font-semibold text-[#334155] group-hover:text-[#F43F5E]">{s.label}</span>
                    <span className="font-bold text-[#0F172A]">
                      {s.count} ({pct}%)
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <div className={`h-full rounded-full ${s.color}`} style={{ width: `${pct}%` }} />
                  </div>
                </Link>
              );
            })}
          </div>
        </section>

        <section className="lg:col-span-5 rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-2xs space-y-4">
          <h2 className="border-b border-slate-100 pb-3 text-sm font-bold text-[#0F172A]">
            Engagement &amp; Platform Readiness
          </h2>
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
              <p className="text-[11px] font-semibold text-[#64748B]">Interests Awaiting Review</p>
              <p className="mt-1 text-xl font-black text-amber-700">{stats.awaitingAdminReview}</p>
            </div>
            <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
              <p className="text-[11px] font-semibold text-[#64748B]">Introductions Coordinated</p>
              <p className="mt-1 text-xl font-black text-emerald-700">{stats.introductionsCoordinated}</p>
            </div>
            <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
              <p className="text-[11px] font-semibold text-[#64748B]">Approved Proposals</p>
              <p className="mt-1 text-xl font-black text-[#0F172A]">{stats.approvedProposalsCount}</p>
            </div>
            <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
              <p className="text-[11px] font-semibold text-[#64748B]">Recorded Funding Activity</p>
              <p className="mt-1 text-xl font-black text-[#0F172A]">{stats.fundingTxCount}</p>
            </div>
          </div>
        </section>
      </div>

      {/* 4. Recent Investor Applications & Recent Investor Interests */}
      <div className="grid gap-5 lg:grid-cols-12">
        <section className="lg:col-span-6 rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-2xs">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h2 className="text-sm font-bold text-[#0F172A]">Recent Investor Applications</h2>
            <Link href="/admin/pending-investors" className="text-xs font-semibold text-[#F43F5E] hover:underline">
              View All Applications →
            </Link>
          </div>
          {recentApps.length === 0 ? (
            <p className="py-6 text-center text-xs text-[#64748B]">No Investor applications submitted yet.</p>
          ) : (
            <div className="mt-3 space-y-2.5">
              {recentApps.map((app) => (
                <div
                  key={app.userId}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E2E8F0] p-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    {app.portraitFileId ? (
                      <img
                        src={`/api/files/${app.portraitFileId}`}
                        alt={app.name}
                        className="h-9 w-9 shrink-0 rounded-full border border-[#E2E8F0] object-cover"
                      />
                    ) : (
                      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[#FFF1F2] text-xs font-bold text-[#F43F5E]">
                        {app.name.slice(0, 2).toUpperCase()}
                      </span>
                    )}
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-[#0F172A]">{app.name}</p>
                      <p className="truncate text-[11px] text-[#64748B]">
                        {app.investorType}
                        {app.organizationName ? ` · ${app.organizationName}` : ""} · {app.completionPercentage}% complete
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <StatusBadge status={app.verificationStatus} />
                    <Link
                      href={`/admin/investor-application/${app.userId}`}
                      className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1 text-[11px] font-bold text-[#0F172A] hover:bg-white"
                    >
                      Review Application
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="lg:col-span-6 rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-2xs">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h2 className="text-sm font-bold text-[#0F172A]">Recent Investor Interest Requests</h2>
            <Link href="/admin/investor-interests" className="text-xs font-semibold text-[#F43F5E] hover:underline">
              View All Interests →
            </Link>
          </div>
          {recentInterests.length === 0 ? (
            <p className="py-6 text-center text-xs text-[#64748B]">No Investor interest requests recorded yet.</p>
          ) : (
            <div className="mt-3 space-y-2.5">
              {recentInterests.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E2E8F0] p-3 text-xs"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-bold text-[#0F172A]">{item.proposalTitle}</p>
                    <p className="mt-0.5 truncate text-[11px] text-[#64748B]">
                      Investor: <strong>{item.investorName}</strong> · Founder: {item.entrepreneurName} ·{" "}
                      {formatPaise(item.fundingMinor)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <StatusBadge status={item.status} />
                    <Link
                      href="/admin/investor-interests"
                      className="rounded-lg border border-[#FECDD3] bg-[#FFF1F2] px-2.5 py-1 text-[11px] font-bold text-[#E11D48]"
                    >
                      Review Interest
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* 5. Recent Administrative Activity */}
      {recentActivities.length > 0 ? (
        <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-2xs">
          <h2 className="border-b border-slate-100 pb-3 text-sm font-bold text-[#0F172A]">
            Recent Proposal &amp; Engagement Activity
          </h2>
          <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
            {recentActivities.map((act) => (
              <div key={act.id} className="flex items-start justify-between gap-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-xs">
                <div className="min-w-0">
                  <p className="font-bold text-[#0F172A]">{act.action.replaceAll("_", " ")}</p>
                  {act.proposalTitle ? <p className="truncate text-[11px] text-[#334155]">{act.proposalTitle}</p> : null}
                  {act.note ? <p className="mt-0.5 truncate text-[11px] text-[#64748B]">{act.note}</p> : null}
                </div>
                <span className="shrink-0 text-[10px] text-[#94A3B8]">{formatWhen(act.createdAt)}</span>
              </div>
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}

const INVESTOR_QUEUE_META: Record<string, { title: string; subtitle: string }> = {
  ALL: {
    title: "All Investor Applications",
    subtitle: "Search, filter, and review all registered private Investor accounts.",
  },
  PENDING_REVIEW: {
    title: "Pending Investor Applications",
    subtitle: "Review submitted Investor credentials and approve eligible private Investors.",
  },
  APPROVED: {
    title: "Verified Investors",
    subtitle: "Private Investors approved to discover eligible Entrepreneur proposals.",
  },
  CHANGES_REQUESTED: {
    title: "Changes Requested — Investors",
    subtitle: "Investor applications awaiting updates based on administrator feedback.",
  },
  REJECTED: {
    title: "Rejected Investor Applications",
    subtitle: "Investor applications declined during verification review.",
  },
  SUSPENDED: {
    title: "Suspended Investors",
    subtitle: "Investor accounts currently suspended by platform administrators.",
  },
};

export function AdminInvestorListClient({
  initial,
  queueStatus = "ALL",
}: {
  initial: InvestorListItem[];
  queueStatus?: string;
}) {
  const [filter, setFilter] = useState(queueStatus);
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const meta = INVESTOR_QUEUE_META[queueStatus] || INVESTOR_QUEUE_META.ALL;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return initial.filter((i) => {
      if (filter !== "ALL" && i.verificationStatus !== filter) return false;
      if (!q) return true;
      const hay = [i.name, i.email, i.organizationName, i.investorType, i.city, i.state]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
  }, [initial, filter, query]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paged = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-2xs">
        <p className="text-[11px] font-bold uppercase tracking-wider text-[#E11D48]">Investor &amp; Funding</p>
        <h1 className="mt-1 text-xl font-black text-[#0F172A] sm:text-2xl">{meta.title}</h1>
        <p className="mt-0.5 text-xs text-[#64748B]">{meta.subtitle}</p>
      </div>

      {/* Compact Horizontal Filter Toolbar */}
      <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-[#E2E8F0] bg-white px-3.5 py-2.5 shadow-2xs">
        <div className="relative min-w-[200px] flex-1 max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#94A3B8]" />
          <input
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(1);
            }}
            placeholder="Search investor, organization, email..."
            className="has-left-icon !h-9 !min-h-0 !py-0 !pl-9 w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] pr-3 text-xs text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#F43F5E] focus:bg-white focus:outline-none"
          />
        </div>

        <select
          aria-label="Filter investor status"
          value={filter}
          onChange={(e) => {
            setFilter(e.target.value);
            setPage(1);
          }}
          className="!w-auto !h-9 !min-h-0 !py-0 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] pl-3 pr-7 text-xs font-semibold text-[#334155] focus:border-[#F43F5E] focus:bg-white focus:outline-none"
        >
          <option value="ALL">All Statuses</option>
          <option value="PENDING_REVIEW">Pending Review</option>
          <option value="APPROVED">Verified</option>
          <option value="CHANGES_REQUESTED">Changes Requested</option>
          <option value="REJECTED">Rejected</option>
          <option value="SUSPENDED">Suspended</option>
          <option value="INCOMPLETE">Incomplete</option>
        </select>

        {(query || filter !== queueStatus) ? (
          <button
            type="button"
            onClick={() => {
              setQuery("");
              setFilter(queueStatus);
              setPage(1);
            }}
            className="inline-flex h-9 items-center gap-1 rounded-xl border border-[#E2E8F0] bg-white px-3 text-xs font-semibold text-[#64748B] hover:bg-slate-50"
          >
            <RotateCcw className="h-3 w-3" /> Reset
          </button>
        ) : null}

        <span className="ml-auto text-xs font-semibold text-[#64748B]">
          {filtered.length} {filtered.length === 1 ? "investor" : "investors"}
        </span>
      </div>

      {/* Responsive Table */}
      <div className="overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-2xs">
        {paged.length === 0 ? (
          <div className="p-10 text-center">
            <Users className="mx-auto h-9 w-9 text-[#94A3B8]" />
            <p className="mt-2.5 text-sm font-bold text-[#0F172A]">No Investor records found</p>
            <p className="mt-1 text-xs text-[#64748B]">No applications match your current filter selection.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                  <th className="py-3 pl-4 pr-3">Applicant</th>
                  <th className="py-3 px-3">Investor Type</th>
                  <th className="py-3 px-3">Email / Mobile</th>
                  <th className="py-3 px-3">Completion</th>
                  <th className="py-3 px-3">Submitted</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 pl-3 pr-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {paged.map((item) => {
                  const isPending = item.verificationStatus === "PENDING_REVIEW";
                  return (
                    <tr key={item.userId} className="hover:bg-[#F8FAFC]/70 transition-colors">
                      <td className="py-3 pl-4 pr-3">
                        <div className="flex items-center gap-2.5">
                          {item.portraitFileId ? (
                            <img
                              src={`/api/files/${item.portraitFileId}`}
                              alt={item.name}
                              className="h-8 w-8 shrink-0 rounded-full border border-[#E2E8F0] object-cover"
                            />
                          ) : (
                            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[#FFF1F2] text-[11px] font-bold text-[#F43F5E]">
                              {item.name.slice(0, 2).toUpperCase()}
                            </span>
                          )}
                          <div>
                            <div className="font-bold text-[#0F172A]">{item.name}</div>
                            <div className="text-[11px] text-[#64748B]">
                              {item.organizationName || "Individual Investor"}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-3 text-[#334155]">{item.investorType}</td>
                      <td className="py-3 px-3">
                        <div className="text-[#0F172A]">{item.email}</div>
                        <div className="text-[11px] text-[#64748B]">{item.phone || "—"}</div>
                      </td>
                      <td className="py-3 px-3 font-bold text-[#F43F5E]">{item.completionPercentage}%</td>
                      <td className="py-3 px-3 text-[#64748B]">
                        {item.submittedAt ? formatWhen(item.submittedAt) : "Not submitted"}
                      </td>
                      <td className="py-3 px-3">
                        <StatusBadge status={item.verificationStatus} />
                      </td>
                      <td className="py-3 pl-3 pr-4 text-right">
                        <Link
                          href={`/admin/investor-application/${item.userId}`}
                          className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-[11px] font-bold transition ${
                            isPending
                              ? "bg-[#F43F5E] text-white hover:bg-[#E11D48]"
                              : "border border-[#E2E8F0] bg-white text-[#0F172A] hover:bg-[#F8FAFC]"
                          }`}
                        >
                          <Eye className="h-3.5 w-3.5" />
                          {isPending ? "Review Application" : "View Details"}
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E2E8F0] bg-[#F8FAFC] px-4 py-2.5 text-xs text-[#64748B]">
          <div className="flex items-center gap-2">
            <span>Rows per page:</span>
            <select
              aria-label="Rows per page"
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setPage(1);
              }}
              className="h-7 rounded-lg border border-[#E2E8F0] bg-white px-2 text-xs font-semibold text-[#0F172A]"
            >
              <option value={10}>10</option>
              <option value={25}>25</option>
              <option value={50}>50</option>
            </select>
            <span className="ml-2">
              Total: <strong className="text-[#0F172A]">{filtered.length}</strong>
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <span>
              Page <strong className="text-[#0F172A]">{safePage}</strong> of {totalPages}
            </span>
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="inline-flex h-7 items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-2.5 font-semibold text-[#334155] hover:bg-slate-50 disabled:opacity-40"
            >
              <ChevronLeft className="h-3.5 w-3.5" /> Prev
            </button>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="inline-flex h-7 items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-2.5 font-semibold text-[#334155] hover:bg-slate-50 disabled:opacity-40"
            >
              Next <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function AdminInvestorDetailClient({ detail }: { detail: any }) {
  const router = useRouter();
  const push = useToasts((s) => s.push);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [revealedTax, setRevealedTax] = useState<string | null>(null);

  const { user, profile, verification } = detail;

  async function handleReview(decision: "APPROVED" | "REJECTED" | "CHANGES_REQUESTED") {
    setBusy(true);
    try {
      await api(`/api/admin/investors/${user.id}/review`, {
        method: "POST",
        body: JSON.stringify({ decision, note }),
      });
      push(`Investor profile ${decision.toLowerCase().replaceAll("_", " ")}.`);
      router.refresh();
    } catch (e) {
      push(e instanceof Error ? e.message : "Action failed.", "err");
    } finally {
      setBusy(false);
    }
  }

  async function revealSensitive() {
    try {
      const res = await api<{ taxIdNumber: string }>(`/api/admin/investors/${user.id}/reveal-sensitive`, {
        method: "POST",
      });
      setRevealedTax(res.taxIdNumber);
      push("Sensitive ID revealed (audited).");
    } catch (e) {
      push(e instanceof Error ? e.message : "Failed.", "err");
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-2xs">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-lg font-black text-[#0F172A]">{user.name}</h1>
            <StatusBadge status={verification?.status || "INCOMPLETE"} />
          </div>
          <p className="text-xs text-[#64748B]">
            {user.email} · {user.phone || "No phone"} · Ref: {profile.verificationRef || "Not submitted"}
          </p>
        </div>
        <Link
          href="/admin/pending-investors"
          className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 text-xs font-bold text-[#0F172A] hover:bg-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Applications
        </Link>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 text-xs space-y-1.5 shadow-2xs">
          <h2 className="text-sm font-bold text-[#0F172A]">1. Personal Information</h2>
          <p><strong>Full Name:</strong> {profile.personal.fullName}</p>
          <p><strong>DOB:</strong> {profile.personal.dob || "—"}</p>
          <p><strong>Gender:</strong> {profile.personal.gender || "—"}</p>
          <p><strong>Designation:</strong> {profile.personal.designation || "—"}</p>
        </div>

        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 text-xs space-y-1.5 shadow-2xs">
          <h2 className="text-sm font-bold text-[#0F172A]">2. Investor / Organization</h2>
          <p><strong>Type:</strong> {profile.organization.investorType || "—"}</p>
          <p><strong>Organization:</strong> {profile.organization.organizationName || "—"}</p>
          <p><strong>Reg. Number:</strong> {profile.organization.registrationNumber || "—"}</p>
          <p><strong>Website:</strong> {profile.organization.website || "—"}</p>
          <p><strong>Introduction:</strong> {profile.organization.introduction || "—"}</p>
        </div>

        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 text-xs space-y-1.5 shadow-2xs">
          <h2 className="text-sm font-bold text-[#0F172A]">3 &amp; 4. Contact &amp; Location</h2>
          <p><strong>Official Email:</strong> {profile.contact.officialEmail}</p>
          <p><strong>Mobile:</strong> {profile.contact.primaryMobile} · WhatsApp: {profile.contact.whatsappNumber || "—"}</p>
          <p><strong>Preferred Method:</strong> {profile.contact.preferredCommunication}</p>
          <p><strong>Address:</strong> {profile.location.streetAddress}, {profile.location.city}, {profile.location.state}, {profile.location.country} — {profile.location.pincode}</p>
        </div>

        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 text-xs space-y-1.5 shadow-2xs">
          <h2 className="text-sm font-bold text-[#0F172A]">5 &amp; 6. Preferences &amp; Documents</h2>
          <p><strong>Ticket:</strong> ₹{profile.preferences.minInvestmentInr || 0} – ₹{profile.preferences.maxInvestmentInr || 0}</p>
          <p><strong>Approach:</strong> {profile.preferences.investmentApproach} · Experience: {profile.preferences.investmentExperienceYears ?? 0} yrs</p>
          <p><strong>Categories:</strong> {profile.preferences.preferredCategories.join(", ") || "—"}</p>
          <p><strong>Stages:</strong> {profile.preferences.preferredStages.join(", ") || "—"}</p>
          <div className="flex items-center gap-2 pt-1">
            <span><strong>Tax ID / PAN:</strong> {revealedTax || profile.documents.taxIdMasked || "—"}</span>
            <button
              type="button"
              onClick={revealSensitive}
              className="inline-flex items-center gap-1 rounded-full border border-[#FECDD3] bg-[#FFF1F2] px-2.5 py-0.5 text-[11px] font-semibold text-[#E11D48]"
            >
              <Eye className="h-3 w-3" /> Reveal
            </button>
          </div>
          <div className="flex flex-wrap gap-2 pt-1">
            {profile.documents.identityProofFileId && (
              <a
                href={`/api/files/${profile.documents.identityProofFileId}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-[#F43F5E] font-semibold underline"
              >
                <FileText className="h-3.5 w-3.5" /> Identity Proof
              </a>
            )}
            {profile.documents.companyRegistrationFileId && (
              <a
                href={`/api/files/${profile.documents.companyRegistrationFileId}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-[#F43F5E] font-semibold underline"
              >
                <FileText className="h-3.5 w-3.5" /> Company Registration
              </a>
            )}
          </div>
        </div>
      </div>

      {/* Review Actions */}
      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-3 shadow-2xs">
        <h2 className="text-sm font-bold text-[#0F172A]">Admin Verification Decision</h2>
        <textarea
          rows={2}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Enter reason or correction instructions (required for Reject / Request Corrections)"
          className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs text-[#0F172A] focus:border-[#F43F5E] focus:outline-none"
        />
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => handleReview("APPROVED")}
            className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
          >
            Approve Profile
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => handleReview("CHANGES_REQUESTED")}
            className="rounded-xl bg-amber-600 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-700"
          >
            Request Corrections
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => handleReview("REJECTED")}
            className="rounded-xl bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700"
          >
            Reject Profile
          </button>
        </div>
      </div>

      {/* Verification History */}
      {verification?.history?.length > 0 && (
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-2xs">
          <h2 className="text-sm font-bold text-[#0F172A]">Submission &amp; Review History</h2>
          <div className="mt-2 space-y-2 text-xs">
            {verification.history.map((h: any) => (
              <div key={h.id} className="flex justify-between border-b border-[#E2E8F0] pb-2">
                <span>
                  <strong>{h.toStatus}</strong> — {h.note || "Updated"}
                </span>
                <span className="text-[#64748B]">{formatWhen(h.createdAt)}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
