"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  Award,
  Building2,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  ExternalLink,
  Eye,
  FileText,
  Filter,
  Handshake,
  Image as ImageIcon,
  Landmark,
  Lock,
  Mail,
  MapPin,
  Phone,
  Receipt,
  RotateCcw,
  Search,
  SlidersHorizontal,
  UserCheck,
  UserCircle2,
  Users,
  X,
  XCircle,
} from "lucide-react";
import { StatusBadge } from "@/components/common/status-badge";
import { useToasts } from "@/components/ui/toast";
import { api } from "@/lib/api-client";
import type { EntrepreneurClientProfile, EntrepreneurProfileAssessment } from "@/lib/entrepreneur-profile";
import { formatWhen } from "@/lib/time";

export type AdminEntrepreneurRow = {
  requestId: string;
  userId: string;
  name: string;
  businessName: string;
  email: string;
  phone: string;
  category: string;
  portraitFileId?: string | null;
  city?: string;
  state?: string;
  docsCount?: number;
  completionPercentage: number;
  submittedAt: string | Date | null;
  updatedAt: string | Date;
  status: string;
  userStatus?: string;
  reviewNote: string | null;
};

export type AdminEntrepreneurOverviewData = {
  totalEntrepreneurs: number;
  pending: number;
  verified: number;
  changesRequested: number;
  rejected: number;
  suspended: number;
  totalProposals: number;
  proposalsUnderReview: number;
  investorInterests: number;
  fundingTxCount: number;
  recentApps: AdminEntrepreneurRow[];
  recentProposals: Array<{
    id: string;
    title: string;
    status: string;
    entrepreneurName: string;
    updatedAt: string | Date;
  }>;
};

const QUEUE_META: Record<string, { title: string; subtitle: string; emptyTitle: string; emptyDesc: string }> = {
  PENDING_REVIEW: {
    title: "Pending Entrepreneur Applications",
    subtitle: "Review submitted business profiles, verify supporting documents, and manage Entrepreneur approval decisions.",
    emptyTitle: "No Pending Applications",
    emptyDesc: "All submitted entrepreneur applications have been reviewed.",
  },
  APPROVED: {
    title: "Verified Entrepreneurs",
    subtitle: "Active women entrepreneurs approved to create business proposals and connect with investors.",
    emptyTitle: "No Verified Entrepreneurs",
    emptyDesc: "Approved entrepreneur profiles will appear here once verified.",
  },
  CHANGES_REQUESTED: {
    title: "Changes Requested Applications",
    subtitle: "Applications returned to founders with administrator feedback for profile or document updates.",
    emptyTitle: "No Applications Awaiting Changes",
    emptyDesc: "Applications flagged for corrections will appear here.",
  },
  REJECTED: {
    title: "Rejected Entrepreneur Applications",
    subtitle: "Archived applications rejected during administrator review with recorded feedback.",
    emptyTitle: "No Rejected Applications",
    emptyDesc: "Rejected entrepreneur applications will appear here.",
  },
  SUSPENDED: {
    title: "Suspended Entrepreneurs",
    subtitle: "Entrepreneur accounts currently restricted or suspended by platform administrators.",
    emptyTitle: "No Suspended Entrepreneurs",
    emptyDesc: "Suspended entrepreneur accounts will appear here.",
  },
};

export function AdminEntrepreneurOverviewClient({ data }: { data: AdminEntrepreneurOverviewData }) {
  const statusBreakdown = [
    { label: "Pending Review", count: data.pending, color: "bg-amber-500", href: "/admin/pending-entrepreneurs" },
    { label: "Verified", count: data.verified, color: "bg-emerald-500", href: "/admin/verified-entrepreneurs" },
    { label: "Changes Requested", count: data.changesRequested, color: "bg-orange-400", href: "/admin/changes-requested-entrepreneurs" },
    { label: "Rejected", count: data.rejected, color: "bg-rose-500", href: "/admin/rejected-entrepreneurs" },
    { label: "Suspended", count: data.suspended, color: "bg-slate-400", href: "/admin/suspended-entrepreneurs" },
  ];

  const todayStr = new Date().toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

  return (
    <div className="min-w-0 space-y-5">
      {/* Compact Rose Header */}
      <div className="rounded-3xl border border-[#FECDD3] bg-gradient-to-r from-[#FFF1F2] via-white to-[#FFF5F7] p-5 shadow-2xs">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#E11D48]">
                Entrepreneur Administration
              </span>
              <span className="rounded-full border border-[#FECDD3] bg-white px-2.5 py-0.5 text-[11px] font-semibold text-[#64748B]">
                {todayStr}
              </span>
            </div>
            <h2 className="mt-1 text-2xl font-black tracking-tight text-[#0F172A]">
              Entrepreneur Management Centre
            </h2>
            <p className="mt-0.5 text-xs text-[#64748B] sm:text-sm">
              Monitor business applications, proposals, investor engagement, and Entrepreneur activity from one workspace.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Link
              href="/admin/pending-entrepreneurs"
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#F43F5E] px-4 text-xs font-bold text-white hover:bg-[#E11D48] transition"
            >
              <Clock className="h-3.5 w-3.5" /> Review Applications ({data.pending})
            </Link>
            <Link
              href="/admin/pending-proposals"
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-4 text-xs font-bold text-[#0F172A] hover:bg-[#F8FAFC] transition"
            >
              <FileText className="h-3.5 w-3.5 text-[#F43F5E]" /> Manage Proposals ({data.proposalsUnderReview})
            </Link>
          </div>
        </div>
      </div>

      {/* Primary KPI Strip */}
      <div className="grid gap-3 grid-cols-2 md:grid-cols-3 xl:grid-cols-6">
        <StatTile label="Total Entrepreneurs" value={data.totalEntrepreneurs} icon={<Users className="h-4 w-4 text-[#F43F5E]" />} />
        <StatTile label="Verified" value={data.verified} icon={<UserCheck className="h-4 w-4 text-emerald-600" />} tone="emerald" />
        <StatTile label="Pending Review" value={data.pending} icon={<Clock className="h-4 w-4 text-amber-600" />} tone="amber" />
        <StatTile label="Total Proposals" value={data.totalProposals} helper={`${data.proposalsUnderReview} under review`} icon={<FileText className="h-4 w-4 text-[#F43F5E]" />} />
        <StatTile label="Investor Interests" value={data.investorInterests} icon={<Handshake className="h-4 w-4 text-[#0F172A]" />} />
        <StatTile label="Funding Tx" value={data.fundingTxCount} icon={<Receipt className="h-4 w-4 text-[#64748B]" />} />
      </div>

      {/* Row 2: 60% Recent Applications / 40% Status Distribution */}
      <div className="grid gap-5 lg:grid-cols-12 items-start">
        <div className="lg:col-span-7 rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-2xs space-y-3">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h3 className="text-sm font-bold text-[#0F172A]">Recent Entrepreneur Applications</h3>
            <Link href="/admin/pending-entrepreneurs" className="text-xs font-bold text-[#E11D48] hover:underline">
              View All →
            </Link>
          </div>
          {data.recentApps.length === 0 ? (
            <p className="py-6 text-center text-xs text-[#64748B]">No entrepreneur applications found.</p>
          ) : (
            <div className="space-y-2">
              {data.recentApps.slice(0, 5).map((app) => (
                <Link
                  key={app.requestId}
                  href={`/admin/entrepreneur-application/${app.userId}`}
                  className="flex items-center justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 hover:border-[#FECDD3] transition"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {app.portraitFileId ? (
                      <img src={`/api/files/${app.portraitFileId}`} alt={app.name} className="h-8 w-8 rounded-lg object-cover border border-[#E2E8F0] shrink-0" />
                    ) : (
                      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-[#FFF1F2] text-[11px] font-black text-[#E11D48]">
                        {app.name.slice(0, 2).toUpperCase()}
                      </span>
                    )}
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-[#0F172A]">{app.businessName !== "—" ? app.businessName : app.name}</p>
                      <p className="truncate text-[11px] text-[#64748B]">{app.name} · {app.completionPercentage}% complete</p>
                    </div>
                  </div>
                  <StatusBadge status={app.status} />
                </Link>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-5 rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-2xs space-y-3">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h3 className="text-sm font-bold text-[#0F172A]">Application Status Distribution</h3>
            <span className="text-xs text-[#64748B]">{data.totalEntrepreneurs} total</span>
          </div>
          <div className="space-y-2">
            {statusBreakdown.map((item) => {
              const pct = data.totalEntrepreneurs > 0 ? Math.round((item.count / data.totalEntrepreneurs) * 100) : 0;
              return (
                <Link
                  key={item.label}
                  href={item.href}
                  className="block rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-2.5 hover:border-[#FECDD3] transition"
                >
                  <div className="flex items-center justify-between text-xs font-semibold text-[#0F172A]">
                    <span className="flex items-center gap-2">
                      <span className={`h-2 w-2 rounded-full ${item.color}`} />
                      {item.label}
                    </span>
                    <span>{item.count} ({pct}%)</span>
                  </div>
                  <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                    <div className={`h-full rounded-full ${item.color}`} style={{ width: `${pct}%` }} />
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      </div>

      {/* Row 3: 60% Recent Proposals / 40% Investor Engagement Summary */}
      <div className="grid gap-5 lg:grid-cols-12 items-start">
        <div className="lg:col-span-7 rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-2xs space-y-3">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h3 className="text-sm font-bold text-[#0F172A]">Recent Business Proposals</h3>
            <Link href="/admin/pending-proposals" className="text-xs font-bold text-[#E11D48] hover:underline">
              Manage All →
            </Link>
          </div>
          {data.recentProposals.length === 0 ? (
            <p className="py-6 text-center text-xs text-[#64748B]">No proposals awaiting review.</p>
          ) : (
            <div className="space-y-2">
              {data.recentProposals.map((p) => (
                <div key={p.id} className="flex items-center justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3">
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold text-[#0F172A]">{p.title}</p>
                    <p className="truncate text-[11px] text-[#64748B]">By {p.entrepreneurName} · {formatWhen(p.updatedAt)}</p>
                  </div>
                  <StatusBadge status={p.status} />
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-5 rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-2xs space-y-3">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h3 className="text-sm font-bold text-[#0F172A]">Investor Engagement &amp; Funding</h3>
            <Link href="/admin/investor-interests" className="text-xs font-bold text-[#E11D48] hover:underline">
              View Interests →
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3">
              <p className="text-[11px] font-semibold text-[#64748B]">Investor Interests</p>
              <p className="mt-1 text-xl font-black text-[#0F172A]">{data.investorInterests}</p>
            </div>
            <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3">
              <p className="text-[11px] font-semibold text-[#64748B]">Recorded Funding Tx</p>
              <p className="mt-1 text-xl font-black text-[#0F172A]">{data.fundingTxCount}</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2 pt-1">
            <Link href="/admin/funding-coordination" className="inline-flex h-8 items-center rounded-xl border border-[#E2E8F0] bg-white px-3 text-xs font-bold text-[#0F172A] hover:bg-[#F8FAFC]">
              Funding Progress
            </Link>
            <Link href="/admin/transactions?module=ENTREPRENEURS" className="inline-flex h-8 items-center rounded-xl border border-[#E2E8F0] bg-white px-3 text-xs font-bold text-[#0F172A] hover:bg-[#F8FAFC]">
              Transactions
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

export function AdminEntrepreneurListClient({
  initialRows,
  defaultStatus = "PENDING_REVIEW",
}: {
  initialRows: AdminEntrepreneurRow[];
  defaultStatus?: string;
}) {
  const [query, setQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [completionFilter, setCompletionFilter] = useState("ALL");
  const [docsFilter, setDocsFilter] = useState("ALL");
  const [locationFilter, setLocationFilter] = useState("ALL");
  const [sortOrder, setSortOrder] = useState<"newest" | "oldest">("newest");
  const [showMoreFilters, setShowMoreFilters] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const meta = QUEUE_META[defaultStatus] || QUEUE_META.PENDING_REVIEW;

  const categories = useMemo(
    () => Array.from(new Set(initialRows.map((r) => r.category).filter((c) => c && c !== "—"))),
    [initialRows],
  );
  const locations = useMemo(
    () => Array.from(new Set(initialRows.map((r) => r.state).filter((s): s is string => Boolean(s)))),
    [initialRows],
  );

  const nowMs = Date.now();
  const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;
  const stats = useMemo(() => {
    const readyForReview = initialRows.filter((r) => r.completionPercentage === 100).length;
    const incomplete = initialRows.filter((r) => r.completionPercentage < 100).length;
    const missingDocs = initialRows.filter((r) => (r.docsCount ?? 0) === 0).length;
    const last7Days = initialRows.filter((r) => {
      const dt = r.submittedAt ? new Date(r.submittedAt).getTime() : 0;
      return dt > 0 && nowMs - dt <= sevenDaysMs;
    }).length;
    return { total: initialRows.length, readyForReview, incomplete, missingDocs, last7Days };
  }, [initialRows, nowMs, sevenDaysMs]);

  const activeExtraCount =
    (docsFilter !== "ALL" ? 1 : 0) + (locationFilter !== "ALL" ? 1 : 0);

  const filtered = useMemo(() => {
    const list = initialRows.filter((row) => {
      if (categoryFilter !== "ALL" && row.category !== categoryFilter) return false;
      if (completionFilter === "100" && row.completionPercentage < 100) return false;
      if (completionFilter === "INCOMPLETE" && row.completionPercentage === 100) return false;
      if (docsFilter === "HAS_DOCS" && (row.docsCount ?? 0) === 0) return false;
      if (docsFilter === "MISSING_DOCS" && (row.docsCount ?? 0) > 0) return false;
      if (locationFilter !== "ALL" && row.state !== locationFilter) return false;
      if (query.trim()) {
        const q = query.trim().toLowerCase();
        const matches =
          row.name.toLowerCase().includes(q) ||
          row.businessName.toLowerCase().includes(q) ||
          row.email.toLowerCase().includes(q) ||
          row.phone.toLowerCase().includes(q) ||
          row.category.toLowerCase().includes(q) ||
          (row.city || "").toLowerCase().includes(q) ||
          (row.state || "").toLowerCase().includes(q);
        if (!matches) return false;
      }
      return true;
    });
    return [...list].sort((a, b) => {
      const da = new Date(a.submittedAt || a.updatedAt).getTime();
      const db = new Date(b.submittedAt || b.updatedAt).getTime();
      return sortOrder === "newest" ? db - da : da - db;
    });
  }, [initialRows, categoryFilter, completionFilter, docsFilter, locationFilter, query, sortOrder]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paged = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);
  const startIdx = filtered.length === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const endIdx = Math.min(safePage * pageSize, filtered.length);

  const resetFilters = () => {
    setQuery("");
    setCategoryFilter("ALL");
    setCompletionFilter("ALL");
    setDocsFilter("ALL");
    setLocationFilter("ALL");
    setSortOrder("newest");
    setPage(1);
  };

  return (
    <div className="min-w-0 space-y-4">
      {/* Compact Header & Breadcrumb */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
            Admin / Women Entrepreneurs / {meta.title}
          </p>
          <h2 className="mt-0.5 text-xl font-black tracking-tight text-[#0F172A] sm:text-2xl">
            {meta.title}
          </h2>
          <p className="mt-0.5 text-xs text-[#64748B]">{meta.subtitle}</p>
        </div>
        <Link
          href="/admin/entrepreneur-overview"
          className="inline-flex h-9 shrink-0 items-center gap-1.5 self-start rounded-xl border border-[#E2E8F0] bg-white px-3.5 text-xs font-bold text-[#0F172A] hover:bg-[#F8FAFC]"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Overview
        </Link>
      </div>

      {/* Dynamic Verification Statistics Row */}
      <div className="grid gap-3 grid-cols-2 sm:grid-cols-3 lg:grid-cols-5">
        <StatTile label="Total Matching" value={stats.total} icon={<Users className="h-4 w-4 text-[#F43F5E]" />} />
        <StatTile label="Ready (100%)" value={stats.readyForReview} icon={<CheckCircle2 className="h-4 w-4 text-emerald-600" />} tone="emerald" />
        <StatTile label="Incomplete" value={stats.incomplete} icon={<AlertCircle className="h-4 w-4 text-amber-600" />} tone="amber" />
        <StatTile label="Missing Docs" value={stats.missingDocs} icon={<FileText className="h-4 w-4 text-rose-600" />} />
        <StatTile label="Last 7 Days" value={stats.last7Days} icon={<Clock className="h-4 w-4 text-[#0F172A]" />} />
      </div>

      {/* Compact Single-Row Horizontal Filter Toolbar */}
      <div className="relative rounded-2xl border border-[#E2E8F0] bg-white p-3 shadow-2xs">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-full sm:w-64 md:w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
            <input
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(1);
              }}
              placeholder="Search name, business, email, phone..."
              className="has-left-icon !h-9 !min-h-0 !py-1.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] pr-7 text-xs text-[#0F172A] focus:bg-white"
            />
            {query ? (
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  setPage(1);
                }}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#94A3B8] hover:text-[#0F172A]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            ) : null}
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => {
              setCategoryFilter(e.target.value);
              setPage(1);
            }}
            className="!w-auto !h-9 !min-h-0 !py-1 rounded-xl border border-[#E2E8F0] bg-white px-3 text-xs font-medium text-[#334155]"
          >
            <option value="ALL">All Categories</option>
            {categories.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>

          <select
            value={completionFilter}
            onChange={(e) => {
              setCompletionFilter(e.target.value);
              setPage(1);
            }}
            className="!w-auto !h-9 !min-h-0 !py-1 rounded-xl border border-[#E2E8F0] bg-white px-3 text-xs font-medium text-[#334155]"
          >
            <option value="ALL">All Completion</option>
            <option value="100">100% Complete</option>
            <option value="INCOMPLETE">Incomplete (&lt;100%)</option>
          </select>

          <select
            value={sortOrder}
            onChange={(e) => setSortOrder(e.target.value as "newest" | "oldest")}
            className="!w-auto !h-9 !min-h-0 !py-1 rounded-xl border border-[#E2E8F0] bg-white px-3 text-xs font-medium text-[#334155]"
          >
            <option value="newest">Newest First</option>
            <option value="oldest">Oldest First</option>
          </select>

          <button
            type="button"
            onClick={() => setShowMoreFilters((v) => !v)}
            className={`inline-flex h-9 items-center gap-1.5 rounded-xl border px-3 text-xs font-bold transition ${
              activeExtraCount > 0 || showMoreFilters
                ? "border-[#FECDD3] bg-[#FFF1F2] text-[#E11D48]"
                : "border-[#E2E8F0] bg-white text-[#334155] hover:bg-[#F8FAFC]"
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            More Filters{activeExtraCount > 0 ? ` (${activeExtraCount})` : ""}
          </button>

          <button
            type="button"
            onClick={resetFilters}
            className="inline-flex h-9 items-center gap-1 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 text-xs font-bold text-[#64748B] hover:text-[#0F172A]"
          >
            <RotateCcw className="h-3.5 w-3.5" /> Reset
          </button>

          <span className="ml-auto text-xs font-semibold text-[#64748B] whitespace-nowrap">
            {filtered.length} result{filtered.length === 1 ? "" : "s"}
          </span>
        </div>

        {/* More Filters Popover */}
        {showMoreFilters ? (
          <div className="mt-3 flex flex-wrap items-center gap-3 border-t border-slate-100 pt-3">
            <select
              value={docsFilter}
              onChange={(e) => {
                setDocsFilter(e.target.value);
                setPage(1);
              }}
              className="!w-auto !h-9 !min-h-0 !py-1 rounded-xl border border-[#E2E8F0] bg-white px-3 text-xs font-medium text-[#334155]"
            >
              <option value="ALL">Documents: Any</option>
              <option value="HAS_DOCS">Has Documents</option>
              <option value="MISSING_DOCS">Missing Documents</option>
            </select>

            <select
              value={locationFilter}
              onChange={(e) => {
                setLocationFilter(e.target.value);
                setPage(1);
              }}
              className="!w-auto !h-9 !min-h-0 !py-1 rounded-xl border border-[#E2E8F0] bg-white px-3 text-xs font-medium text-[#334155]"
            >
              <option value="ALL">All States</option>
              {locations.map((st) => (
                <option key={st} value={st}>{st}</option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setShowMoreFilters(false)}
              className="inline-flex h-9 items-center rounded-xl bg-[#F43F5E] px-3.5 text-xs font-bold text-white hover:bg-[#E11D48]"
            >
              Apply Filters
            </button>
          </div>
        ) : null}
      </div>

      {/* Enterprise Management Table + Compact Footer */}
      <div className="overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-2xs">
        <div className="overflow-x-auto">
          <table className="data-table min-w-[920px]">
            <thead>
              <tr>
                <th>Entrepreneur</th>
                <th>Business / Venture</th>
                <th>Contact</th>
                <th>Category &amp; Location</th>
                <th>Completion</th>
                <th>Submitted</th>
                <th>Status</th>
                <th className="text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {paged.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center">
                    <div className="mx-auto max-w-sm space-y-1.5">
                      <Filter className="mx-auto h-6 w-6 text-[#94A3B8]" />
                      <p className="text-sm font-bold text-[#0F172A]">{meta.emptyTitle}</p>
                      <p className="text-xs text-[#64748B]">{meta.emptyDesc}</p>
                    </div>
                  </td>
                </tr>
              ) : (
                paged.map((row) => {
                  const initials = row.name.trim().slice(0, 2).toUpperCase() || "E";
                  const loc = [row.city, row.state].filter(Boolean).join(", ");
                  return (
                    <tr key={row.requestId} className="hover:bg-[#F8FAFC]/70">
                      <td>
                        <div className="flex items-center gap-2.5">
                          {row.portraitFileId ? (
                            <img
                              src={`/api/files/${row.portraitFileId}`}
                              alt={row.name}
                              className="h-9 w-9 shrink-0 rounded-xl border border-[#E2E8F0] object-cover"
                            />
                          ) : (
                            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-[#FFF1F2] text-xs font-black text-[#E11D48] border border-[#FECDD3]">
                              {initials}
                            </span>
                          )}
                          <div className="min-w-0">
                            <p className="font-bold text-[#0F172A]">{row.name}</p>
                            <p className="text-[11px] text-[#64748B]">{row.docsCount ?? 0} doc(s)</p>
                          </div>
                        </div>
                      </td>
                      <td className="font-semibold text-[#0F172A] [overflow-wrap:anywhere]">{row.businessName}</td>
                      <td className="text-xs text-[#334155]">
                        <div className="[overflow-wrap:anywhere]">{row.email}</div>
                        <div className="text-[#64748B]">{row.phone}</div>
                      </td>
                      <td className="text-xs">
                        <p className="font-medium text-[#0F172A]">{row.category}</p>
                        {loc ? <p className="text-[#64748B]">{loc}</p> : null}
                      </td>
                      <td>
                        <div className="flex items-center gap-2">
                          <div className="h-1.5 w-16 overflow-hidden rounded-full bg-slate-100">
                            <div
                              className={`h-full rounded-full ${
                                row.completionPercentage === 100 ? "bg-[#059669]" : "bg-[#F43F5E]"
                              }`}
                              style={{ width: `${row.completionPercentage}%` }}
                            />
                          </div>
                          <span className="text-xs font-bold text-[#0F172A]">{row.completionPercentage}%</span>
                        </div>
                      </td>
                      <td className="text-xs text-[#64748B] whitespace-nowrap">
                        {row.submittedAt ? formatWhen(row.submittedAt) : formatWhen(row.updatedAt)}
                      </td>
                      <td>
                        <StatusBadge status={row.status} />
                      </td>
                      <td className="text-right">
                        <Link
                          href={`/admin/entrepreneur-application/${row.userId}`}
                          className="inline-flex h-8 items-center gap-1 whitespace-nowrap rounded-xl border border-[#FECDD3] bg-[#FFF1F2] px-3 text-xs font-bold text-[#E11D48] hover:bg-[#FFE4E6] transition"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          {row.status === "PENDING_REVIEW" ? "Review" : "View"}
                        </Link>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Compact Single-Line Pagination Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E2E8F0] bg-[#F8FAFC]/60 px-4 py-2.5 text-xs">
          <div className="flex flex-wrap items-center gap-3 text-[#64748B]">
            <span className="whitespace-nowrap">
              Showing <strong className="text-[#0F172A]">{startIdx}–{endIdx}</strong> of{" "}
              <strong className="text-[#0F172A]">{filtered.length}</strong> records
            </span>
            <div className="flex items-center gap-1.5 whitespace-nowrap">
              <span>Rows per page:</span>
              <select
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value));
                  setPage(1);
                }}
                className="!w-auto !h-8 !min-h-0 !py-0 rounded-lg border border-[#E2E8F0] bg-white px-2 text-xs font-semibold text-[#0F172A]"
              >
                <option value={10}>10</option>
                <option value={25}>25</option>
                <option value={50}>50</option>
              </select>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-2.5 font-semibold text-[#334155] hover:bg-[#F8FAFC] disabled:opacity-45"
            >
              <ChevronLeft className="h-3.5 w-3.5" /> Previous
            </button>
            <span className="px-2 font-semibold text-[#0F172A] whitespace-nowrap">
              {safePage} / {totalPages}
            </span>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-2.5 font-semibold text-[#334155] hover:bg-[#F8FAFC] disabled:opacity-45"
            >
              Next <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

type DetailTab = "personal" | "background" | "contact" | "documents" | "business" | "financial" | "history";

export function AdminEntrepreneurDetailClient({
  userId,
  profile,
  assessment,
  verification,
}: {
  userId: string;
  profile: EntrepreneurClientProfile;
  assessment: EntrepreneurProfileAssessment;
  verification: {
    status: string;
    reviewNote: string | null;
    submittedAt: string | Date | null;
    reviewedAt: string | Date | null;
    history: Array<{
      id: string;
      fromStatus: string | null;
      toStatus: string;
      note: string | null;
      createdAt: string | Date;
    }>;
  } | null;
}) {
  const router = useRouter();
  const push = useToasts((s) => s.push);

  const [activeTab, setActiveTab] = useState<DetailTab>("personal");
  const [pending, setPending] = useState(false);
  const [showApproveModal, setShowApproveModal] = useState(false);
  const [showRejectModal, setShowRejectModal] = useState(false);
  const [rejectReason, setRejectReason] = useState("");
  const [sensitive, setSensitive] = useState<{ aadhaarNumber: string; accountNumber: string } | null>(null);
  const [revealing, setRevealing] = useState(false);
  const [previewImageId, setPreviewImageId] = useState<string | null>(null);

  const status = verification?.status || "INCOMPLETE";
  const displayCity = profile.location.city === "Other" ? profile.location.customCity : profile.location.city;
  const locationSummary = [displayCity, profile.location.state, profile.location.country].filter(Boolean).join(", ");
  const hasValidCoords =
    profile.location.latitude !== null &&
    profile.location.longitude !== null &&
    !(profile.location.latitude === 0 && profile.location.longitude === 0);

  async function handleRevealSensitive() {
    if (revealing) return;
    setRevealing(true);
    try {
      const data = await api<{ aadhaarNumber: string; accountNumber: string }>(
        `/api/admin/entrepreneurs/${userId}/reveal-sensitive`,
        { method: "POST" },
      );
      setSensitive(data);
      push("Sensitive identifiers decrypted (access audited).", "ok");
    } catch (err) {
      push(err instanceof Error ? err.message : "Failed to decrypt sensitive details.", "err");
    } finally {
      setRevealing(false);
    }
  }

  async function handleDecision(decision: "APPROVED" | "REJECTED", note?: string) {
    if (pending) return;
    setPending(true);
    try {
      await api(`/api/admin/entrepreneurs/${userId}/review`, {
        method: "POST",
        body: JSON.stringify({ decision, note }),
      });
      push(
        decision === "APPROVED"
          ? "Entrepreneur profile approved successfully."
          : "Entrepreneur profile rejected with feedback.",
        "ok",
      );
      setShowApproveModal(false);
      setShowRejectModal(false);
      router.refresh();
    } catch (err) {
      push(err instanceof Error ? err.message : "Action failed.", "err");
    } finally {
      setPending(false);
    }
  }

  const hasLegacyBusiness = Boolean(profile.business.businessName || profile.business.description);
  const hasLegacyFinancial = Boolean(profile.financial.capitalRequiredInr || profile.financial.upiId || profile.financial.bankName);

  const tabs: Array<{ id: DetailTab; label: string; icon: React.ReactNode }> = [
    { id: "personal", label: "Personal Info", icon: <UserCircle2 className="h-3.5 w-3.5" /> },
    { id: "background", label: "Education & Background", icon: <Award className="h-3.5 w-3.5" /> },
    { id: "contact", label: "Contact & Location", icon: <MapPin className="h-3.5 w-3.5" /> },
    { id: "documents", label: "Verification Docs", icon: <FileText className="h-3.5 w-3.5" /> },
    ...(hasLegacyBusiness ? [{ id: "business" as DetailTab, label: "Legacy Venture", icon: <Building2 className="h-3.5 w-3.5" /> }] : []),
    ...(hasLegacyFinancial ? [{ id: "financial" as DetailTab, label: "Legacy Financial", icon: <Landmark className="h-3.5 w-3.5" /> }] : []),
    { id: "history", label: "History", icon: <Clock className="h-3.5 w-3.5" /> },
  ];

  const checklistRows = [
    { label: "Personal Information", done: assessment.completedSections.includes("Personal Information") },
    { label: "Education & Background", done: assessment.completedSections.includes("Education & Professional Background") },
    { label: "Contact Information", done: assessment.completedSections.includes("Contact Information") },
    { label: "Location Information", done: assessment.completedSections.includes("Location Information") },
    { label: "Identity & Verification Docs", done: assessment.completedSections.includes("Identity & Verification Documents") },
    { label: "Declarations & Review", done: assessment.completedSections.includes("Declarations & Review") },
  ];

  return (
    <div className="min-w-0 space-y-5">
      {/* Compact Application Header */}
      <div className="flex flex-col gap-3 rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-2xs sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
            <span>Entrepreneur Administration</span>
            <span>/</span>
            <span className="text-[#E11D48]">Application Review</span>
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-2.5">
            <h2 className="text-lg font-black text-[#0F172A] sm:text-xl [overflow-wrap:anywhere]">
              {profile.business.businessName || profile.personal.fullName}
            </h2>
            <StatusBadge status={status} />
          </div>
          <p className="mt-0.5 text-xs text-[#64748B]">
            {verification?.submittedAt ? `Submitted ${formatWhen(verification.submittedAt)}` : "Draft / Not submitted"}
            {verification?.reviewedAt ? ` · Last reviewed ${formatWhen(verification.reviewedAt)}` : ""}
          </p>
        </div>
        <Link
          href="/admin/pending-entrepreneurs"
          className="inline-flex h-9 shrink-0 items-center gap-1.5 self-start rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 text-xs font-bold text-[#0F172A] hover:bg-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Applications
        </Link>
      </div>

      {/* Two-Column Review Workspace (Left 68% / Right 32% Sticky) */}
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        {/* Left Column */}
        <div className="min-w-0 space-y-4">
          {/* Entrepreneur Identity Summary Card */}
          <div className="rounded-2xl border border-[#FECDD3] bg-gradient-to-r from-[#FFF1F2]/70 via-white to-white p-5 shadow-2xs">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
              {profile.personal.portraitFileId ? (
                <img
                  src={`/api/files/${profile.personal.portraitFileId}`}
                  alt={profile.personal.fullName}
                  className="h-20 w-20 shrink-0 rounded-2xl border border-[#FECDD3] bg-white object-cover"
                />
              ) : (
                <div className="grid h-20 w-20 shrink-0 place-items-center rounded-2xl border border-[#FECDD3] bg-[#FFF1F2] text-xl font-black text-[#E11D48]">
                  {(profile.personal.fullName || "E").slice(0, 2).toUpperCase()}
                </div>
              )}
              <div className="min-w-0 flex-1 space-y-1.5">
                <div>
                  <h3 className="text-lg font-extrabold text-[#0F172A] [overflow-wrap:anywhere]">
                    {profile.personal.fullName}
                  </h3>
                  <p className="text-xs font-semibold text-[#E11D48]">
                    {profile.personal.designation || "Founder"} · {profile.business.category || "Category not set"}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#64748B]">
                  <span className="inline-flex items-center gap-1">
                    <Award className="h-3.5 w-3.5 text-[#F43F5E]" />
                    {profile.business.experienceYears ?? 0} yrs experience
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Mail className="h-3.5 w-3.5 text-[#F43F5E]" />
                    {profile.contact.email || "—"}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Phone className="h-3.5 w-3.5 text-[#F43F5E]" />
                    {profile.contact.phone || "—"}
                  </span>
                  {locationSummary ? (
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5 text-[#F43F5E]" />
                      {locationSummary}
                    </span>
                  ) : null}
                </div>
              </div>
            </div>
          </div>

          {/* Compact Section Tabs */}
          <div className="flex flex-wrap gap-1.5 rounded-2xl border border-[#E2E8F0] bg-white p-2 shadow-2xs">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex h-8 items-center gap-1.5 rounded-xl px-3 text-xs font-bold transition ${
                  activeTab === tab.id
                    ? "bg-[#F43F5E] text-white shadow-2xs"
                    : "text-[#64748B] hover:bg-[#F8FAFC] hover:text-[#0F172A]"
                }`}
              >
                {tab.icon}
                {tab.label}
              </button>
            ))}
          </div>

          {/* Active Section Content */}
          <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-2xs space-y-4">
            {activeTab === "personal" ? (
              <div className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <DetailField label="Full Name" value={profile.personal.fullName || "—"} />
                  <DetailField label="Date of Birth" value={profile.personal.dob || "—"} />
                  <DetailField label="Designation" value={profile.personal.designation || "Not provided"} />
                  <DetailField label="Gender" value={profile.personal.gender} />
                </div>
                <div className="border-t border-slate-100 pt-3 space-y-1">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">Professional Introduction</p>
                  <p className="text-sm leading-relaxed text-[#334155] whitespace-pre-wrap [overflow-wrap:anywhere]">
                    {profile.personal.introduction || "Not provided"}
                  </p>
                </div>
              </div>
            ) : null}

            {activeTab === "background" ? (
              <div className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <DetailField
                    label="Highest Qualification"
                    value={
                      profile.background.highestQualification === "Other"
                        ? profile.background.customQualification || "Other"
                        : profile.background.highestQualification || "Not provided"
                    }
                  />
                  <DetailField label="Degree / Course" value={profile.background.degreeOrCourse || "Not provided"} />
                  <DetailField label="Institution" value={profile.background.institutionName || "Not provided"} />
                  <DetailField label="Graduation Year" value={profile.background.graduationYear || "Not provided"} />
                  <DetailField
                    label="Total Professional Experience"
                    value={
                      profile.background.experienceYears !== null
                        ? `${profile.background.experienceYears} years`
                        : profile.business.experienceYears !== null
                          ? `${profile.business.experienceYears} years`
                          : "Not provided"
                    }
                  />
                  <DetailField label="Professional Skills" value={profile.background.skills || "Not provided"} />
                </div>
                {profile.background.industryExperience ? (
                  <div className="border-t border-slate-100 pt-3">
                    <DetailField label="Industry Experience" value={profile.background.industryExperience} />
                  </div>
                ) : null}
                {profile.background.previousEntrepreneurialExperience ? (
                  <div className="border-t border-slate-100 pt-3">
                    <DetailField
                      label="Previous Entrepreneurial Experience"
                      value={profile.background.previousEntrepreneurialExperience}
                    />
                  </div>
                ) : null}
              </div>
            ) : null}

            {activeTab === "business" ? (
              <div className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-3">
                  <DetailField label="Business / Venture Name" value={profile.business.businessName || "—"} />
                  <DetailField label="Business Category" value={profile.business.category || "—"} />
                  <DetailField
                    label="Experience"
                    value={profile.business.experienceYears !== null ? `${profile.business.experienceYears} years` : "—"}
                  />
                </div>
                <div className="border-t border-slate-100 pt-3 space-y-1">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">About the Business &amp; Pitch Vision</p>
                  <p className="text-sm leading-relaxed text-[#334155] whitespace-pre-wrap [overflow-wrap:anywhere]">
                    {profile.business.description || "—"}
                  </p>
                </div>
              </div>
            ) : null}

            {activeTab === "contact" ? (
              <div className="grid gap-4 sm:grid-cols-2">
                <DetailField label="Registered Email" value={profile.contact.email || "—"} />
                <DetailField label="Primary Mobile" value={profile.contact.phone || "—"} />
                <DetailField label="WhatsApp Number" value={profile.contact.whatsapp || "Not provided"} />
                <DetailField label="Country" value={profile.location.country || "—"} />
                <DetailField label="State / UT" value={profile.location.state || "—"} />
                <DetailField label="City / District" value={displayCity || "—"} />
                <DetailField label="PIN Code" value={profile.location.pincode || "—"} />
                <DetailField
                  label="Map Coordinates"
                  value={hasValidCoords ? `${profile.location.latitude}, ${profile.location.longitude}` : "Location not selected"}
                />
                <div className="sm:col-span-2 border-t border-slate-100 pt-3">
                  <DetailField label="Complete Street Address" value={profile.location.streetAddress || "—"} />
                  {hasValidCoords && profile.location.googleMapsUrl ? (
                    <a
                      href={profile.location.googleMapsUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-2 inline-flex items-center gap-1 text-xs font-bold text-[#E11D48] hover:underline"
                    >
                      Open in Google Maps <ExternalLink className="h-3 w-3" />
                    </a>
                  ) : null}
                </div>
              </div>
            ) : null}

            {activeTab === "financial" ? (
              <div className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
                  <DetailField
                    label="Capital Required"
                    value={profile.financial.capitalRequiredInr ? `₹${profile.financial.capitalRequiredInr.toLocaleString("en-IN")}` : "Not provided"}
                  />
                  <DetailField
                    label="Expected Monthly Revenue"
                    value={profile.financial.expectedMonthlyRevenueInr ? `₹${profile.financial.expectedMonthlyRevenueInr.toLocaleString("en-IN")}` : "Not provided"}
                  />
                </div>
                <div className="rounded-xl border border-[#FECDD3] bg-[#FFF1F2]/30 p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="flex items-center gap-1.5 text-xs font-bold text-[#0F172A]">
                      <Lock className="h-3.5 w-3.5 text-[#E11D48]" /> Private Payout Information
                    </p>
                    <button
                      type="button"
                      onClick={handleRevealSensitive}
                      disabled={revealing}
                      className="inline-flex h-7 items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-2.5 text-[11px] font-bold text-[#0F172A] hover:bg-[#F8FAFC]"
                    >
                      <Lock className="h-3 w-3 text-[#E11D48]" />
                      {revealing ? "Revealing..." : sensitive ? "Decrypted (Audited)" : "Reveal Masked IDs"}
                    </button>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <DetailField label="UPI ID" value={profile.financial.upiId || "Not provided"} />
                    <DetailField label="Bank Name" value={profile.financial.bankName || "Not provided"} />
                    <DetailField label="Account Holder" value={profile.financial.accountHolderName || "Not provided"} />
                    <DetailField
                      label={sensitive ? "Account Number (Decrypted)" : "Account Number (Masked)"}
                      value={sensitive?.accountNumber || profile.financial.accountNumberMasked || "Not provided"}
                    />
                    <DetailField
                      label="IFSC & Branch"
                      value={profile.financial.ifscCode ? `${profile.financial.ifscCode} · ${profile.financial.branchName}` : "Not provided"}
                    />
                  </div>
                </div>
              </div>
            ) : null}

            {activeTab === "documents" ? (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-bold text-[#0F172A]">Submitted Verification Documents</p>
                  {profile.documents.aadhaarMasked ? (
                    <button
                      type="button"
                      onClick={handleRevealSensitive}
                      disabled={revealing}
                      className="inline-flex h-8 items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-3 text-xs font-bold text-[#0F172A] hover:bg-[#F8FAFC]"
                    >
                      <Lock className="h-3.5 w-3.5 text-[#E11D48]" />
                      {revealing ? "Revealing..." : sensitive ? "IDs Decrypted (Audited)" : "Reveal Legacy IDs (Audited)"}
                    </button>
                  ) : null}
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-1.5">
                    <p className="text-xs font-bold text-[#0F172A]">
                      Government Identity Proof ({profile.documents.identityProofType || "ID"})
                    </p>
                    {profile.documents.identityProofFileId ? (
                      <a
                        href={`/api/files/${profile.documents.identityProofFileId}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-bold text-[#E11D48] hover:underline"
                      >
                        Preview Document <ExternalLink className="h-3 w-3" />
                      </a>
                    ) : (
                      <p className="text-xs text-[#64748B]">
                        {sensitive?.aadhaarNumber || profile.documents.aadhaarMasked || "Not uploaded"}
                      </p>
                    )}
                  </div>

                  {profile.documents.educationCertFileId ? (
                    <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-1.5">
                      <p className="text-xs font-bold text-[#0F172A]">Educational Qualification Certificate</p>
                      <a
                        href={`/api/files/${profile.documents.educationCertFileId}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-bold text-[#E11D48] hover:underline"
                      >
                        Preview Document <ExternalLink className="h-3 w-3" />
                      </a>
                    </div>
                  ) : null}

                  {profile.documents.experienceCertFileId ? (
                    <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-1.5">
                      <p className="text-xs font-bold text-[#0F172A]">Professional Experience Certificate</p>
                      <a
                        href={`/api/files/${profile.documents.experienceCertFileId}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-bold text-[#E11D48] hover:underline"
                      >
                        Preview Document <ExternalLink className="h-3 w-3" />
                      </a>
                    </div>
                  ) : null}

                  {profile.documents.certificationFileId ? (
                    <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-1.5">
                      <p className="text-xs font-bold text-[#0F172A]">Professional Certification</p>
                      <a
                        href={`/api/files/${profile.documents.certificationFileId}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-bold text-[#E11D48] hover:underline"
                      >
                        Preview Document <ExternalLink className="h-3 w-3" />
                      </a>
                    </div>
                  ) : null}
                </div>
              </div>
            ) : null}

            {activeTab === "history" ? (
              verification?.history && verification.history.length > 0 ? (
                <div className="space-y-2.5">
                  {verification.history.map((item) => (
                    <div
                      key={item.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3 text-xs"
                    >
                      <div className="space-y-0.5">
                        <p className="font-bold text-[#0F172A]">
                          {item.fromStatus || "NEW"} → {item.toStatus}
                        </p>
                        {item.note ? <p className="text-[#64748B]">{item.note}</p> : null}
                      </div>
                      <span className="text-[11px] text-[#64748B]">{formatWhen(item.createdAt)}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="py-6 text-center text-xs text-[#64748B]">No verification history recorded yet.</p>
              )
            ) : null}
          </div>
        </div>

        {/* Right Sticky Column: Readiness Summary + Administrative Decisions */}
        <aside className="space-y-4 lg:sticky lg:top-20 self-start">
          <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-2xs space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#0F172A]">Application Readiness</h3>
              <span className="text-sm font-black text-[#E11D48]">{assessment.percentage}%</span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-[#FFE4E6]">
              <div className="h-full rounded-full bg-[#F43F5E]" style={{ width: `${assessment.percentage}%` }} />
            </div>
            <div className="space-y-1.5 pt-1">
              {checklistRows.map((c) => (
                <div key={c.label} className="flex items-center justify-between text-xs">
                  <span className="text-[#334155]">{c.label}</span>
                  {c.done ? (
                    <span className="inline-flex items-center gap-1 font-bold text-emerald-700">
                      <CheckCircle2 className="h-3.5 w-3.5" /> Ready
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 font-semibold text-amber-700">
                      <AlertCircle className="h-3.5 w-3.5" /> Incomplete
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-2xs space-y-3">
            <h3 className="text-sm font-bold text-[#0F172A]">Administrative Decisions</h3>
            <p className="text-xs text-[#64748B]">
              Review submitted sections before making an official verification decision.
            </p>
            <div className="space-y-2 pt-1">
              <button
                type="button"
                disabled={pending || status === "APPROVED"}
                onClick={() => setShowApproveModal(true)}
                className="flex h-10 w-full items-center justify-center gap-1.5 rounded-xl bg-[#059669] px-4 text-xs font-bold text-white hover:opacity-90 disabled:opacity-45 transition"
              >
                <CheckCircle2 className="h-4 w-4" /> Approve Profile
              </button>
              <button
                type="button"
                disabled={pending || status === "REJECTED"}
                onClick={() => setShowRejectModal(true)}
                className="flex h-10 w-full items-center justify-center gap-1.5 rounded-xl bg-[#DC2626] px-4 text-xs font-bold text-white hover:opacity-90 disabled:opacity-45 transition"
              >
                <XCircle className="h-4 w-4" /> Reject Application
              </button>
            </div>
            {verification?.reviewNote ? (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                <p className="font-bold">Last Review Note:</p>
                <p className="mt-0.5">{verification.reviewNote}</p>
              </div>
            ) : null}
          </div>
        </aside>
      </div>

      {/* Approve Confirmation Dialog */}
      {showApproveModal ? (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-xl space-y-4">
            <div className="flex items-center gap-2.5 text-[#059669]">
              <CheckCircle2 className="h-5 w-5" />
              <h3 className="text-lg font-bold text-[#0F172A]">Approve Entrepreneur Profile?</h3>
            </div>
            <p className="text-xs leading-relaxed text-[#64748B]">
              Approve <strong className="text-[#0F172A]">{profile.personal.fullName}</strong> ({profile.business.businessName || "Entrepreneur Venture"}) and unlock their Entrepreneur workspace?
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowApproveModal(false)}
                className="rounded-xl border border-[#E2E8F0] bg-white px-4 py-2 text-xs font-semibold text-[#0F172A]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={pending}
                onClick={() => handleDecision("APPROVED")}
                className="rounded-xl bg-[#059669] px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
              >
                {pending ? "Approving..." : "Confirm Approve"}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Reject Confirmation Dialog */}
      {showRejectModal ? (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-xl space-y-4">
            <div className="flex items-center gap-2.5 text-[#DC2626]">
              <XCircle className="h-5 w-5" />
              <h3 className="text-lg font-bold text-[#0F172A]">Reject Entrepreneur Application</h3>
            </div>
            <p className="text-xs text-[#64748B]">
              Provide feedback for <strong className="text-[#0F172A]">{profile.personal.fullName}</strong> ({profile.business.businessName || "Entrepreneur Venture"}).
            </p>
            <textarea
              rows={4}
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="Enter rejection feedback (minimum 3 characters)..."
              className="w-full rounded-xl border border-[#E2E8F0] p-3 text-xs text-[#0F172A] focus:border-[#F43F5E] focus:outline-none"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowRejectModal(false)}
                className="rounded-xl border border-[#E2E8F0] bg-white px-4 py-2 text-xs font-semibold text-[#0F172A]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={pending || rejectReason.trim().length < 3}
                onClick={() => handleDecision("REJECTED", rejectReason.trim())}
                className="rounded-xl bg-[#DC2626] px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
              >
                {pending ? "Rejecting..." : "Confirm Reject"}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Image Enlargement Modal */}
      {previewImageId ? (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/70 p-4 backdrop-blur-xs"
          onClick={() => setPreviewImageId(null)}
        >
          <div className="relative max-w-2xl w-full rounded-3xl bg-white p-3 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setPreviewImageId(null)}
              className="absolute right-4 top-4 rounded-full bg-white/90 p-1.5 text-[#0F172A] shadow-sm"
              aria-label="Close preview"
            >
              <X className="h-4 w-4" />
            </button>
            <img src={`/api/files/${previewImageId}`} alt="Showcase preview" className="max-h-[75vh] w-full rounded-2xl object-contain" />
          </div>
        </div>
      ) : null}
    </div>
  );
}

function StatTile({
  label,
  value,
  helper,
  icon,
  tone,
}: {
  label: string;
  value: number;
  helper?: string;
  icon: React.ReactNode;
  tone?: "emerald" | "amber";
}) {
  return (
    <div
      className={`rounded-2xl border p-4 shadow-2xs ${
        tone === "emerald"
          ? "border-emerald-200 bg-emerald-50/40"
          : tone === "amber"
            ? "border-amber-200 bg-amber-50/40"
            : "border-[#E2E8F0] bg-white"
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">{label}</span>
        {icon}
      </div>
      <p className="mt-2 text-2xl font-black text-[#0F172A]">{value}</p>
      {helper ? <p className="mt-0.5 text-[11px] text-[#64748B]">{helper}</p> : null}
    </div>
  );
}

function DetailField({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <p className="text-[11px] font-semibold text-[#64748B]">{label}</p>
      <p className="mt-0.5 text-sm font-semibold text-[#0F172A] [overflow-wrap:anywhere]">{value}</p>
    </div>
  );
}
