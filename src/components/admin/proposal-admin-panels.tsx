/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  Award,
  BriefcaseBusiness,
  Building2,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  ExternalLink,
  Eye,
  FileCheck2,
  FileText,
  Globe,
  GraduationCap,
  Image as ImageIcon,
  IndianRupee,
  Lightbulb,
  MapPin,
  RotateCcw,
  Search,
  ShieldCheck,
  UserCircle2,
  X,
  XCircle,
} from "lucide-react";
import { StatusBadge } from "@/components/common/status-badge";
import { useToasts } from "@/components/ui/toast";
import { api } from "@/lib/api-client";
import { ENTREPRENEUR_CATEGORIES, PROPOSAL_BUSINESS_STAGES } from "@/lib/entrepreneur-profile";
import { formatPaise } from "@/lib/money";
import { formatWhen } from "@/lib/time";

function formatBytes(bytes: number | null | undefined) {
  if (!bytes || bytes <= 0) return "—";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function ProposalStatusPill({ status }: { status: string }) {
  const map: Record<string, { label: string; cls: string }> = {
    SUBMITTED: { label: "Pending Review", cls: "border-amber-200 bg-amber-50 text-amber-800" },
    UNDER_REVIEW: { label: "Under Review", cls: "border-amber-200 bg-amber-50 text-amber-800" },
    APPROVED: { label: "Approved", cls: "border-emerald-200 bg-emerald-50 text-emerald-700" },
    PUBLISHED: { label: "Published", cls: "border-emerald-200 bg-emerald-50 text-emerald-700" },
    CHANGES_REQUESTED: { label: "Changes Requested", cls: "border-amber-200 bg-amber-50 text-amber-800" },
    REJECTED: { label: "Rejected", cls: "border-red-200 bg-red-50 text-red-700" },
    DRAFT: { label: "Draft", cls: "border-slate-200 bg-slate-100 text-slate-700" },
    CLOSED: { label: "Closed", cls: "border-slate-200 bg-slate-100 text-slate-700" },
    UNPUBLISHED: { label: "Unpublished", cls: "border-slate-200 bg-slate-100 text-slate-700" },
    FUNDED: { label: "Funded", cls: "border-emerald-200 bg-emerald-50 text-emerald-700" },
  };
  const meta = map[status] || { label: status.replaceAll("_", " "), cls: "border-slate-200 bg-slate-100 text-slate-700" };
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${meta.cls}`}>
      {meta.label}
    </span>
  );
}

export function AdminProposalManagementClient({
  proposals,
  defaultStatus = "ALL",
}: {
  proposals: any[];
  defaultStatus?: string;
}) {
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState(defaultStatus);
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [stageFilter, setStageFilter] = useState("ALL");
  const [sortBy, setSortBy] = useState<"newest" | "oldest">("newest");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const counts = useMemo(() => {
    let pending = 0;
    let approved = 0;
    let published = 0;
    let changes = 0;
    let rejected = 0;
    let closed = 0;
    for (const p of proposals) {
      if (p.status === "SUBMITTED" || p.status === "UNDER_REVIEW") pending++;
      else if (p.status === "APPROVED") approved++;
      else if (p.status === "PUBLISHED") published++;
      else if (p.status === "CHANGES_REQUESTED") changes++;
      else if (p.status === "REJECTED") rejected++;
      else if (p.status === "CLOSED") closed++;
    }
    return {
      total: proposals.length,
      pending,
      approved,
      published,
      changes,
      rejected,
      closed,
    };
  }, [proposals]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = proposals.filter((p) => {
      if (statusFilter === "PENDING") {
        if (p.status !== "SUBMITTED" && p.status !== "UNDER_REVIEW") return false;
      } else if (statusFilter !== "ALL" && p.status !== statusFilter) {
        return false;
      }
      const cat = p.category || p.entrepreneur?.category || "";
      if (categoryFilter !== "ALL" && cat !== categoryFilter) return false;
      if (stageFilter !== "ALL" && p.stage !== stageFilter) return false;
      if (!q) return true;
      const hay = [
        p.title,
        p.businessName,
        p.entrepreneur?.businessName,
        p.entrepreneur?.user?.name,
        p.entrepreneur?.user?.email,
        cat,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
    list.sort((a, b) => {
      const ta = new Date(a.updatedAt || a.createdAt).getTime();
      const tb = new Date(b.updatedAt || b.createdAt).getTime();
      return sortBy === "newest" ? tb - ta : ta - tb;
    });
    return list;
  }, [proposals, query, statusFilter, categoryFilter, stageFilter, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paged = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  const statCards = [
    { key: "ALL", label: "Total Proposals", value: counts.total, tone: "text-[#0F172A] bg-slate-50 border-slate-200" },
    { key: "PENDING", label: "Pending Review", value: counts.pending, tone: "text-amber-800 bg-amber-50 border-amber-200" },
    { key: "APPROVED", label: "Approved", value: counts.approved, tone: "text-emerald-700 bg-emerald-50 border-emerald-200" },
    { key: "PUBLISHED", label: "Published", value: counts.published, tone: "text-emerald-700 bg-emerald-50 border-emerald-200" },
    { key: "CHANGES_REQUESTED", label: "Changes Requested", value: counts.changes, tone: "text-amber-800 bg-amber-50 border-amber-200" },
    { key: "REJECTED", label: "Rejected", value: counts.rejected, tone: "text-red-700 bg-red-50 border-red-200" },
  ];

  const hasFilters =
    query !== "" || statusFilter !== "ALL" || categoryFilter !== "ALL" || stageFilter !== "ALL" || sortBy !== "newest";

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#E11D48]">
              Entrepreneur Administration
            </p>
            <h1 className="mt-1 text-xl font-black text-[#0F172A] sm:text-2xl">
              Business Proposal Management
            </h1>
            <p className="mt-0.5 text-xs text-[#64748B]">
              Review Entrepreneur business proposals, inspect pitch decks and manage proposal verification decisions.
            </p>
          </div>
          {counts.pending > 0 ? (
            <button
              type="button"
              onClick={() => {
                setStatusFilter("PENDING");
                setPage(1);
              }}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#F43F5E] px-4 text-xs font-semibold text-white hover:bg-[#E11D48] transition"
            >
              <Clock className="h-3.5 w-3.5" /> {counts.pending} Awaiting Review
            </button>
          ) : null}
        </div>
      </div>

      {/* Compact Clickable Statistics Row */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
        {statCards.map((card) => {
          const active = statusFilter === card.key;
          return (
            <button
              key={card.key}
              type="button"
              onClick={() => {
                setStatusFilter(card.key);
                setPage(1);
              }}
              className={`rounded-xl border px-3.5 py-2.5 text-left transition ${
                active
                  ? "border-[#F43F5E] bg-[#FFF1F2] ring-1 ring-[#F43F5E]/30"
                  : "border-[#E2E8F0] bg-white hover:border-[#FECDD3]"
              }`}
            >
              <p className="text-[11px] font-semibold text-[#64748B] truncate">{card.label}</p>
              <p className="mt-1 text-lg font-black text-[#0F172A]">{card.value}</p>
            </button>
          );
        })}
      </div>

      {/* Compact Horizontal Filter Toolbar */}
      <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-[#E2E8F0] bg-white px-3.5 py-2.5 shadow-2xs">
        <div className="relative min-w-[210px] flex-1 max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#94A3B8]" />
          <input
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(1);
            }}
            placeholder="Search proposal, business, founder..."
            className="has-left-icon !h-9 !min-h-0 !py-0 !pl-9 w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] pr-3 text-xs text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#F43F5E] focus:bg-white focus:outline-none"
          />
        </div>

        <select
          aria-label="Filter status"
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          className="!w-auto !h-9 !min-h-0 !py-0 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] pl-3 pr-7 text-xs font-semibold text-[#334155] focus:border-[#F43F5E] focus:bg-white focus:outline-none"
        >
          <option value="ALL">All Statuses</option>
          <option value="PENDING">Pending Review</option>
          <option value="APPROVED">Approved</option>
          <option value="PUBLISHED">Published</option>
          <option value="CHANGES_REQUESTED">Changes Requested</option>
          <option value="REJECTED">Rejected</option>
          <option value="DRAFT">Draft</option>
          <option value="CLOSED">Closed</option>
        </select>

        <select
          aria-label="Filter category"
          value={categoryFilter}
          onChange={(e) => {
            setCategoryFilter(e.target.value);
            setPage(1);
          }}
          className="!w-auto !h-9 !min-h-0 !py-0 max-w-[170px] rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] pl-3 pr-7 text-xs font-semibold text-[#334155] focus:border-[#F43F5E] focus:bg-white focus:outline-none"
        >
          <option value="ALL">All Categories</option>
          {ENTREPRENEUR_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter stage"
          value={stageFilter}
          onChange={(e) => {
            setStageFilter(e.target.value);
            setPage(1);
          }}
          className="!w-auto !h-9 !min-h-0 !py-0 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] pl-3 pr-7 text-xs font-semibold text-[#334155] focus:border-[#F43F5E] focus:bg-white focus:outline-none"
        >
          <option value="ALL">All Stages</option>
          {PROPOSAL_BUSINESS_STAGES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>

        <select
          aria-label="Sort proposals"
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as "newest" | "oldest")}
          className="!w-auto !h-9 !min-h-0 !py-0 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] pl-3 pr-7 text-xs font-semibold text-[#334155] focus:border-[#F43F5E] focus:bg-white focus:outline-none"
        >
          <option value="newest">Newest First</option>
          <option value="oldest">Oldest First</option>
        </select>

        {hasFilters ? (
          <button
            type="button"
            onClick={() => {
              setQuery("");
              setStatusFilter("ALL");
              setCategoryFilter("ALL");
              setStageFilter("ALL");
              setSortBy("newest");
              setPage(1);
            }}
            className="inline-flex h-9 items-center gap-1 rounded-xl border border-[#E2E8F0] bg-white px-3 text-xs font-semibold text-[#64748B] hover:bg-slate-50"
          >
            <RotateCcw className="h-3 w-3" /> Reset
          </button>
        ) : null}

        <span className="ml-auto text-xs font-semibold text-[#64748B]">
          {filtered.length} {filtered.length === 1 ? "proposal" : "proposals"}
        </span>
      </div>

      {/* Responsive Management Table */}
      <div className="overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-2xs">
        {paged.length === 0 ? (
          <div className="p-10 text-center">
            <FileText className="mx-auto h-9 w-9 text-[#94A3B8]" />
            <p className="mt-2.5 text-sm font-bold text-[#0F172A]">No proposals found</p>
            <p className="mt-1 text-xs text-[#64748B]">
              {proposals.length === 0
                ? "No Entrepreneur business proposals have been created yet."
                : "Try adjusting your search or filter criteria."}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                  <th className="py-3 pl-4 pr-3">Proposal &amp; Business</th>
                  <th className="py-3 px-3">Entrepreneur</th>
                  <th className="py-3 px-3">Category</th>
                  <th className="py-3 px-3">Stage</th>
                  <th className="py-3 px-3">Funding</th>
                  <th className="py-3 px-3">Pitch Deck</th>
                  <th className="py-3 px-3">Updated</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 pl-3 pr-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {paged.map((p) => {
                  const founderName = p.entrepreneur?.user?.name || "Entrepreneur";
                  const initials = founderName.slice(0, 2).toUpperCase();
                  const isAwaitingReview = p.status === "SUBMITTED" || p.status === "UNDER_REVIEW";
                  return (
                    <tr key={p.id} className="hover:bg-[#F8FAFC]/70 transition-colors">
                      <td className="py-3 pl-4 pr-3 max-w-[240px]">
                        <p className="font-bold text-[#0F172A] leading-snug break-words">{p.title}</p>
                        <p className="mt-0.5 text-[11px] text-[#64748B] truncate">
                          {p.businessName || p.entrepreneur?.businessName || "—"}
                        </p>
                      </td>
                      <td className="py-3 px-3">
                        <div className="flex items-center gap-2.5">
                          {p.entrepreneurPortraitFileId ? (
                            <img
                              src={`/api/files/${p.entrepreneurPortraitFileId}`}
                              alt={founderName}
                              className="h-8 w-8 shrink-0 rounded-full border border-[#E2E8F0] object-cover"
                            />
                          ) : (
                            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[#FFF1F2] text-[11px] font-bold text-[#F43F5E]">
                              {initials}
                            </span>
                          )}
                          <span className="font-semibold text-[#0F172A] whitespace-nowrap">{founderName}</span>
                        </div>
                      </td>
                      <td className="py-3 px-3 text-[#334155] max-w-[140px] truncate">
                        {p.category || p.entrepreneur?.category || "—"}
                      </td>
                      <td className="py-3 px-3 text-[#334155] whitespace-nowrap">{p.stage}</td>
                      <td className="py-3 px-3 font-bold text-[#0F172A] whitespace-nowrap">
                        {formatPaise(p.fundingMinor)}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        {p.pitchDeckFileId ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700 border border-emerald-200">
                            <FileCheck2 className="h-3 w-3" /> Available
                          </span>
                        ) : (
                          <span className="inline-flex items-center rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-[#64748B]">
                            Missing
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-3 text-[#64748B] whitespace-nowrap">
                        {formatWhen(p.updatedAt || p.createdAt)}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <ProposalStatusPill status={p.status} />
                      </td>
                      <td className="py-3 pl-3 pr-4 text-right whitespace-nowrap">
                        <Link
                          href={`/admin/proposal-review/${p.id}`}
                          className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-[11px] font-bold transition ${
                            isAwaitingReview
                              ? "bg-[#F43F5E] text-white hover:bg-[#E11D48]"
                              : "border border-[#E2E8F0] bg-white text-[#0F172A] hover:bg-[#F8FAFC]"
                          }`}
                        >
                          <Eye className="h-3.5 w-3.5" />
                          {isAwaitingReview ? "Review Proposal" : "View Details"}
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Compact Table Footer Pagination */}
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

type ProposalTab =
  | "entrepreneur"
  | "business"
  | "concept"
  | "funding"
  | "documents"
  | "showcase"
  | "history";

type ProposalDecisionType = "APPROVED" | "PUBLISHED" | "UNPUBLISHED" | "CHANGES_REQUESTED" | "REJECTED" | "CLOSED";

const DECISION_META: Record<
  ProposalDecisionType,
  {
    title: string;
    targetStatus: string;
    btnLabel: string;
    requiresNote: boolean;
    tone: string;
    desc: string;
  }
> = {
  APPROVED: {
    title: "Approve Business Proposal",
    targetStatus: "APPROVED",
    btnLabel: "Confirm Approval",
    requiresNote: false,
    tone: "bg-emerald-600 hover:bg-emerald-700 text-white",
    desc: "Approve this proposal so it can be published for verified Investor discovery.",
  },
  PUBLISHED: {
    title: "Publish Proposal to Investors",
    targetStatus: "PUBLISHED",
    btnLabel: "Confirm Publish",
    requiresNote: false,
    tone: "bg-[#F43F5E] hover:bg-[#E11D48] text-white",
    desc: "Make this approved proposal discoverable by verified private Investors.",
  },
  UNPUBLISHED: {
    title: "Unpublish Proposal",
    targetStatus: "APPROVED",
    btnLabel: "Confirm Unpublish",
    requiresNote: false,
    tone: "bg-slate-700 hover:bg-slate-800 text-white",
    desc: "Remove this proposal from active Investor discovery while keeping it approved.",
  },
  CHANGES_REQUESTED: {
    title: "Request Changes from Entrepreneur",
    targetStatus: "CHANGES_REQUESTED",
    btnLabel: "Send Feedback",
    requiresNote: true,
    tone: "bg-amber-600 hover:bg-amber-700 text-white",
    desc: "Return this proposal to the Entrepreneur with clear instructions for updates.",
  },
  REJECTED: {
    title: "Reject Business Proposal",
    targetStatus: "REJECTED",
    btnLabel: "Confirm Rejection",
    requiresNote: true,
    tone: "bg-red-600 hover:bg-red-700 text-white",
    desc: "Reject this proposal and record the administrative reason.",
  },
  CLOSED: {
    title: "Close Business Proposal",
    targetStatus: "CLOSED",
    btnLabel: "Confirm Close",
    requiresNote: false,
    tone: "bg-slate-700 hover:bg-slate-800 text-white",
    desc: "Close this proposal so no further Investor interests are accepted.",
  },
};

export function AdminProposalReviewClient({ proposal }: { proposal: any }) {
  const router = useRouter();
  const push = useToasts((s) => s.push);

  const [activeTab, setActiveTab] = useState<ProposalTab>("entrepreneur");
  const [confirmDecision, setConfirmDecision] = useState<ProposalDecisionType | null>(null);
  const [decisionNote, setDecisionNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [previewDoc, setPreviewDoc] = useState<{ id: string; title: string } | null>(null);
  const [galleryIndex, setGalleryIndex] = useState<number | null>(null);

  const tabs: Array<{ id: ProposalTab; label: string; icon: React.ReactNode }> = [
    { id: "entrepreneur", label: "Entrepreneur Background", icon: <UserCircle2 className="h-3.5 w-3.5" /> },
    { id: "business", label: "Business Information", icon: <Building2 className="h-3.5 w-3.5" /> },
    { id: "concept", label: "Concept & Opportunity", icon: <Lightbulb className="h-3.5 w-3.5" /> },
    { id: "funding", label: "Funding Requirements", icon: <IndianRupee className="h-3.5 w-3.5" /> },
    { id: "documents", label: "Pitch Deck & Docs", icon: <FileText className="h-3.5 w-3.5" /> },
    { id: "showcase", label: `Showcase (${proposal.imageFileIds.length})`, icon: <ImageIcon className="h-3.5 w-3.5" /> },
    { id: "history", label: "Review History", icon: <Clock className="h-3.5 w-3.5" /> },
  ];

  // Valid state-machine transitions
  const validActions: ProposalDecisionType[] = useMemo(() => {
    switch (proposal.status) {
      case "SUBMITTED":
      case "UNDER_REVIEW":
        return ["APPROVED", "CHANGES_REQUESTED", "REJECTED"];
      case "APPROVED":
      case "UNPUBLISHED":
        return ["PUBLISHED", "CHANGES_REQUESTED", "REJECTED"];
      case "PUBLISHED":
        return ["UNPUBLISHED", "CLOSED"];
      case "CHANGES_REQUESTED":
        return ["REJECTED"];
      default:
        return [];
    }
  }, [proposal.status]);

  async function executeDecision() {
    if (!confirmDecision || busy) return;
    const meta = DECISION_META[confirmDecision];
    if (meta.requiresNote && decisionNote.trim().length < 5) {
      push("Please provide a clear reason (at least 5 characters).", "err");
      return;
    }
    setBusy(true);
    try {
      await api(`/api/admin/proposals/${proposal.id}/decision`, {
        method: "POST",
        body: JSON.stringify({ decision: confirmDecision, note: decisionNote.trim() || undefined }),
      });
      setConfirmDecision(null);
      setDecisionNote("");
      setSuccessMsg(`Proposal status updated to ${meta.targetStatus.replaceAll("_", " ")}.`);
      router.refresh();
    } catch (err) {
      push(err instanceof Error ? err.message : "Action failed.", "err");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-w-0 space-y-5">
      {/* Compact Header */}
      <div className="flex flex-col gap-3 rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-2xs sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
            <span>Entrepreneur Administration</span>
            <span>/</span>
            <Link href="/admin/pending-proposals" className="hover:text-[#0F172A]">
              Proposal Management
            </Link>
            <span>/</span>
            <span className="text-[#E11D48]">Proposal Review</span>
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-2.5">
            <h1 className="text-lg font-black text-[#0F172A] sm:text-xl [overflow-wrap:anywhere]">
              {proposal.title}
            </h1>
            <ProposalStatusPill status={proposal.status} />
          </div>
          <p className="mt-0.5 text-xs text-[#64748B]">
            Ref: <span className="font-mono">{proposal.id.slice(0, 10)}</span> · {proposal.businessName} · By{" "}
            {proposal.entrepreneur.fullName} · Submitted {formatWhen(proposal.createdAt)} · Updated{" "}
            {formatWhen(proposal.updatedAt)}
          </p>
        </div>
        <Link
          href="/admin/pending-proposals"
          className="inline-flex h-9 shrink-0 items-center gap-1.5 self-start rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 text-xs font-bold text-[#0F172A] hover:bg-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Proposal Management
        </Link>
      </div>

      {/* Two-Column Review Workspace */}
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        {/* Left Column (~68%) */}
        <div className="min-w-0 space-y-4">
          {/* Entrepreneur & Venture Identity Card */}
          <div className="rounded-2xl border border-[#FECDD3] bg-gradient-to-r from-[#FFF1F2]/60 via-white to-white p-5 shadow-2xs">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
              {proposal.entrepreneur.portraitFileId ? (
                <img
                  src={`/api/files/${proposal.entrepreneur.portraitFileId}`}
                  alt={proposal.entrepreneur.fullName}
                  className="h-16 w-16 shrink-0 rounded-2xl border border-[#FECDD3] object-cover bg-white"
                />
              ) : (
                <div className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl border border-[#FECDD3] bg-[#FFF1F2] text-lg font-black text-[#E11D48]">
                  {proposal.entrepreneur.fullName.slice(0, 2).toUpperCase()}
                </div>
              )}
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-base font-extrabold text-[#0F172A]">{proposal.entrepreneur.fullName}</h2>
                  <StatusBadge status={proposal.entrepreneur.verificationStatus} />
                </div>
                <p className="text-xs font-semibold text-[#E11D48]">
                  {proposal.entrepreneur.designation} · {proposal.category} · {proposal.stage}
                </p>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#64748B]">
                  {proposal.entrepreneur.highestQualification ? (
                    <span className="inline-flex items-center gap-1">
                      <GraduationCap className="h-3.5 w-3.5 text-[#F43F5E]" />
                      {proposal.entrepreneur.highestQualification}
                    </span>
                  ) : null}
                  {proposal.entrepreneur.experienceYears !== null ? (
                    <span className="inline-flex items-center gap-1">
                      <Award className="h-3.5 w-3.5 text-[#F43F5E]" />
                      {proposal.entrepreneur.experienceYears} yrs experience
                    </span>
                  ) : null}
                  {proposal.entrepreneur.locationSummary ? (
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5 text-[#F43F5E]" />
                      {proposal.entrepreneur.locationSummary}
                    </span>
                  ) : null}
                </div>
              </div>
            </div>
          </div>

          {/* 7 Proposal Review Tabs */}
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

          {/* Active Tab Content */}
          <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-2xs space-y-4">
            {activeTab === "entrepreneur" ? (
              <div className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <DossierField label="Full Name" value={proposal.entrepreneur.fullName} />
                  <DossierField label="Professional Designation" value={proposal.entrepreneur.designation} />
                  <DossierField
                    label="Highest Qualification"
                    value={proposal.entrepreneur.highestQualification || "Not Provided"}
                  />
                  <DossierField label="Degree / Course" value={proposal.entrepreneur.degreeOrCourse || "Not Provided"} />
                  <DossierField
                    label="Institution"
                    value={
                      proposal.entrepreneur.institutionName
                        ? `${proposal.entrepreneur.institutionName}${proposal.entrepreneur.graduationYear ? ` (${proposal.entrepreneur.graduationYear})` : ""}`
                        : "Not Provided"
                    }
                  />
                  <DossierField
                    label="Professional Experience"
                    value={
                      proposal.entrepreneur.experienceYears !== null
                        ? `${proposal.entrepreneur.experienceYears} years`
                        : "Not Provided"
                    }
                  />
                  <div className="sm:col-span-2">
                    <DossierField label="Relevant Skills" value={proposal.entrepreneur.skills || "Not Provided"} />
                  </div>
                </div>
                {proposal.entrepreneur.introduction ? (
                  <div className="border-t border-slate-100 pt-3">
                    <DossierField label="Professional Introduction" value={proposal.entrepreneur.introduction} multiline />
                  </div>
                ) : null}
                {proposal.entrepreneur.previousEntrepreneurialExperience ? (
                  <div className="border-t border-slate-100 pt-3">
                    <DossierField
                      label="Entrepreneurial Background"
                      value={proposal.entrepreneur.previousEntrepreneurialExperience}
                      multiline
                    />
                  </div>
                ) : null}
              </div>
            ) : null}

            {activeTab === "business" ? (
              <div className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <DossierField label="Business / Venture Name" value={proposal.businessName} />
                  <DossierField label="Proposal Title" value={proposal.title} />
                  <DossierField label="Business Category" value={proposal.category} />
                  <DossierField label="Business Stage" value={proposal.stage} />
                  <DossierField label="Business Location" value={proposal.entrepreneur.locationSummary || "Not Provided"} />
                  <DossierField label="Team Information" value={proposal.team || "Not Provided"} />
                </div>
                {proposal.overview ? (
                  <div className="border-t border-slate-100 pt-3">
                    <DossierField label="Overview & Metadata" value={proposal.overview} multiline />
                  </div>
                ) : null}
                <div className="border-t border-slate-100 pt-3">
                  <DossierField label="Business Description" value={proposal.summary} multiline />
                </div>
              </div>
            ) : null}

            {activeTab === "concept" ? (
              <div className="space-y-4">
                <DossierField label="Problem Being Addressed" value={proposal.problem} multiline />
                <div className="border-t border-slate-100 pt-3">
                  <DossierField label="Proposed Product or Solution" value={proposal.solution} multiline />
                </div>
                <div className="grid gap-4 border-t border-slate-100 pt-3 sm:grid-cols-2">
                  <DossierField label="Target Customers" value={proposal.targetMarket} multiline />
                  <DossierField label="Revenue / Business Model" value={proposal.businessModel} multiline />
                </div>
                <div className="border-t border-slate-100 pt-3">
                  <DossierField label="Growth Plans" value={proposal.projections || "Not Provided"} multiline />
                </div>
              </div>
            ) : null}

            {activeTab === "funding" ? (
              <div className="space-y-4">
                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="rounded-xl border border-[#FECDD3] bg-[#FFF1F2] p-3.5">
                    <p className="text-[11px] font-semibold text-[#64748B]">Total Funding Requested</p>
                    <p className="mt-1 text-base font-black text-[#E11D48]">{formatPaise(proposal.fundingMinor)}</p>
                  </div>
                  <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
                    <p className="text-[11px] font-semibold text-[#64748B]">Confirmed Funding Received</p>
                    <p className="mt-1 text-base font-black text-[#0F172A]">{formatPaise(proposal.fundedMinor)}</p>
                  </div>
                  <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
                    <p className="text-[11px] font-semibold text-[#64748B]">Remaining Requirement</p>
                    <p className="mt-1 text-base font-black text-[#0F172A]">{formatPaise(proposal.remainingMinor)}</p>
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-3 border-t border-slate-100 pt-3">
                  <DossierField
                    label="Current Monthly Revenue"
                    value={proposal.currentRevenueMinor > 0 ? formatPaise(proposal.currentRevenueMinor) : "₹0 / Pre-revenue"}
                  />
                  <DossierField
                    label="Expected Monthly Revenue"
                    value={
                      proposal.expectedMonthlyRevenueMinor > 0
                        ? formatPaise(proposal.expectedMonthlyRevenueMinor)
                        : "Not Provided"
                    }
                  />
                  <DossierField label="Funding Arrangement" value={proposal.investmentApproach || "Equity"} />
                </div>

                <div className="border-t border-slate-100 pt-3">
                  <DossierField label="Proposed Fund Utilization" value={proposal.useOfFunds} multiline />
                </div>
              </div>
            ) : null}

            {activeTab === "documents" ? (
              <div className="space-y-4">
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#64748B]">Business Pitch Deck</h3>
                  {proposal.pitchDeck ? (
                    <div className="mt-2 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#FECDD3] bg-[#FFF1F2]/40 p-4">
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-[#0F172A] break-all">{proposal.pitchDeck.fileName}</p>
                        <p className="mt-0.5 text-[11px] text-[#64748B]">
                          {proposal.pitchDeck.mimeType} · {formatBytes(proposal.pitchDeck.sizeBytes)} · Uploaded{" "}
                          {formatWhen(proposal.pitchDeck.createdAt)}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            setPreviewDoc({
                              id: proposal.pitchDeck.id,
                              title: `Pitch Deck — ${proposal.pitchDeck.fileName}`,
                            })
                          }
                          className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#F43F5E] px-3 text-xs font-semibold text-white hover:bg-[#E11D48]"
                        >
                          <Eye className="h-3.5 w-3.5" /> Preview
                        </button>
                        <a
                          href={`/api/files/${proposal.pitchDeck.id}`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-3 text-xs font-semibold text-[#334155] hover:bg-slate-50"
                        >
                          <ExternalLink className="h-3.5 w-3.5" /> Open
                        </a>
                        <a
                          href={`/api/files/${proposal.pitchDeck.id}`}
                          download={proposal.pitchDeck.fileName}
                          className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-3 text-xs font-semibold text-[#334155] hover:bg-slate-50"
                        >
                          <Download className="h-3.5 w-3.5" /> Download
                        </a>
                      </div>
                    </div>
                  ) : (
                    <p className="mt-2 rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] p-4 text-xs text-[#64748B]">
                      No pitch deck uploaded for this proposal.
                    </p>
                  )}
                </div>

                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#64748B]">
                    Supporting Documents ({proposal.supportingDocs.length})
                  </h3>
                  {proposal.supportingDocs.length === 0 ? (
                    <p className="mt-2 text-xs text-[#64748B]">No additional supporting documents attached.</p>
                  ) : (
                    <div className="mt-2 space-y-2">
                      {proposal.supportingDocs.map((doc: any, idx: number) => (
                        <div
                          key={doc.id}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3"
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-[#0F172A] break-all">
                              {doc.fileName || `Supporting Document #${idx + 1}`}
                            </p>
                            <p className="text-[11px] text-[#64748B]">
                              {doc.mimeType} · {formatBytes(doc.sizeBytes)}
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setPreviewDoc({ id: doc.id, title: doc.fileName })}
                              className="inline-flex h-7 items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-2.5 text-[11px] font-semibold text-[#334155] hover:bg-slate-50"
                            >
                              <Eye className="h-3 w-3" /> Preview
                            </button>
                            <a
                              href={`/api/files/${doc.id}`}
                              download={doc.fileName}
                              className="inline-flex h-7 items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-2.5 text-[11px] font-semibold text-[#334155] hover:bg-slate-50"
                            >
                              <Download className="h-3 w-3" /> Download
                            </a>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ) : null}

            {activeTab === "showcase" ? (
              proposal.imageFileIds.length === 0 ? (
                <p className="py-6 text-center text-xs text-[#64748B]">No business showcase photographs uploaded.</p>
              ) : (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {proposal.imageFileIds.map((fid: string, idx: number) => (
                    <button
                      key={fid}
                      type="button"
                      onClick={() => setGalleryIndex(idx)}
                      className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] aspect-[4/3] hover:border-[#F43F5E] transition"
                    >
                      <img src={`/api/files/${fid}`} alt={`Showcase ${idx + 1}`} className="h-full w-full object-cover" />
                    </button>
                  ))}
                </div>
              )
            ) : null}

            {activeTab === "history" ? (
              proposal.activities.length === 0 ? (
                <p className="py-6 text-center text-xs text-[#64748B]">No review history recorded yet.</p>
              ) : (
                <div className="space-y-3">
                  {proposal.activities.map((a: any) => (
                    <div key={a.id} className="flex items-start justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 text-xs">
                      <div>
                        <p className="font-bold text-[#0F172A]">
                          {a.action.replaceAll("_", " ")}
                          {a.toStatus ? ` → ${a.toStatus.replaceAll("_", " ")}` : ""}
                        </p>
                        {a.note ? <p className="mt-1 text-[#334155]">{a.note}</p> : null}
                        <p className="mt-1 text-[11px] text-[#64748B]">Actor: {a.actorName}</p>
                      </div>
                      <span className="shrink-0 text-[11px] text-[#64748B]">{formatWhen(a.createdAt)}</span>
                    </div>
                  ))}
                </div>
              )
            ) : null}
          </div>
        </div>

        {/* Right Sticky Panel (~32%) */}
        <aside className="space-y-4 lg:sticky lg:top-20">
          {/* Proposal Readiness & Summary */}
          <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-2xs space-y-3.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#64748B]">Proposal Readiness</h3>
            <div className="space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-[#64748B]">Entrepreneur Verified</span>
                <span className="font-bold text-[#0F172A]">
                  {proposal.entrepreneur.verificationStatus === "APPROVED" ? "Yes" : proposal.entrepreneur.verificationStatus}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#64748B]">Pitch Deck</span>
                <span className={`font-bold ${proposal.pitchDeck ? "text-emerald-700" : "text-red-600"}`}>
                  {proposal.pitchDeck ? "Attached" : "Missing"}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#64748B]">Requested Funding</span>
                <span className="font-bold text-[#0F172A]">{formatPaise(proposal.fundingMinor)}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#64748B]">Investor Interests</span>
                <span className="font-bold text-[#0F172A]">{proposal.interestsCount}</span>
              </div>
            </div>
          </div>

          {/* Administrative Decisions */}
          <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-2xs space-y-3.5">
            <h3 className="text-sm font-bold text-[#0F172A]">Administrative Decisions</h3>
            {proposal.reviewNote ? (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                <p className="font-bold">Recorded Feedback:</p>
                <p className="mt-0.5">{proposal.reviewNote}</p>
              </div>
            ) : null}

            {proposal.status === "CHANGES_REQUESTED" ? (
              <p className="rounded-xl border border-amber-200 bg-amber-50/60 p-3 text-xs text-amber-800">
                Awaiting Entrepreneur resubmission with requested updates.
              </p>
            ) : null}

            {validActions.length === 0 ? (
              <p className="text-xs text-[#64748B]">
                No further transitions available for status <strong>{proposal.status}</strong>.
              </p>
            ) : (
              <div className="space-y-2">
                {validActions.map((act) => {
                  const meta = DECISION_META[act];
                  return (
                    <button
                      key={act}
                      type="button"
                      onClick={() => {
                        setConfirmDecision(act);
                        setDecisionNote("");
                      }}
                      className={`w-full rounded-xl px-4 py-2.5 text-xs font-bold transition ${meta.tone}`}
                    >
                      {meta.title}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </aside>
      </div>

      {/* Centered Decision Confirmation Dialog */}
      {confirmDecision ? (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/50 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-md rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-[#0F172A]">{DECISION_META[confirmDecision].title}</h3>
                <p className="mt-1 text-xs text-[#64748B]">{DECISION_META[confirmDecision].desc}</p>
              </div>
              <button
                type="button"
                onClick={() => setConfirmDecision(null)}
                className="grid h-8 w-8 place-items-center rounded-lg text-[#64748B] hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-1.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 text-xs">
              <div className="flex justify-between gap-2">
                <span className="text-[#64748B]">Proposal</span>
                <span className="font-bold text-[#0F172A] text-right">{proposal.title}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#64748B]">Entrepreneur</span>
                <span className="font-semibold text-[#0F172A]">{proposal.entrepreneur.fullName}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#64748B]">Status Transition</span>
                <span className="font-bold text-[#E11D48]">
                  {proposal.status} → {DECISION_META[confirmDecision].targetStatus}
                </span>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#334155]">
                Review Notes{" "}
                {DECISION_META[confirmDecision].requiresNote ? (
                  <span className="text-[#F43F5E]">* (Required)</span>
                ) : (
                  <span className="text-[#94A3B8]">(Optional)</span>
                )}
              </label>
              <textarea
                rows={3}
                value={decisionNote}
                onChange={(e) => setDecisionNote(e.target.value)}
                placeholder={
                  DECISION_META[confirmDecision].requiresNote
                    ? "Enter clear, actionable feedback (min 5 characters)..."
                    : "Optional administrative remarks..."
                }
                className="mt-1.5 w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs text-[#0F172A] focus:border-[#F43F5E] focus:outline-none"
              />
            </div>

            <div className="flex items-center justify-end gap-2.5">
              <button
                type="button"
                disabled={busy}
                onClick={() => setConfirmDecision(null)}
                className="rounded-xl border border-[#E2E8F0] bg-white px-4 py-2 text-xs font-semibold text-[#334155] hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={executeDecision}
                className={`rounded-xl px-4 py-2 text-xs font-bold transition disabled:opacity-60 ${DECISION_META[confirmDecision].tone}`}
              >
                {busy ? "Processing..." : DECISION_META[confirmDecision].btnLabel}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Success Popup */}
      {successMsg ? (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/50 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-sm rounded-2xl border border-[#E2E8F0] bg-white p-6 text-center shadow-xl space-y-4">
            <div className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-emerald-50 text-emerald-600">
              <CheckCircle2 className="h-6 w-6" />
            </div>
            <div>
              <h3 className="text-base font-bold text-[#0F172A]">Decision Recorded</h3>
              <p className="mt-1 text-xs text-[#64748B]">{successMsg}</p>
            </div>
            <button
              type="button"
              onClick={() => setSuccessMsg(null)}
              className="inline-flex h-10 w-full items-center justify-center rounded-xl bg-[#F43F5E] px-4 text-xs font-semibold text-white hover:bg-[#E11D48]"
            >
              Continue Reviewing
            </button>
          </div>
        </div>
      ) : null}

      {/* Document Preview Modal */}
      {previewDoc ? (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/60 p-4 backdrop-blur-xs"
        >
          <div className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-[#E2E8F0] px-5 py-3.5">
              <h3 className="text-sm font-bold text-[#0F172A] truncate">{previewDoc.title}</h3>
              <button
                type="button"
                onClick={() => setPreviewDoc(null)}
                className="grid h-8 w-8 place-items-center rounded-lg text-[#64748B] hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 overflow-auto bg-[#F8FAFC] p-4">
              <iframe
                src={`/api/files/${previewDoc.id}`}
                title={previewDoc.title}
                className="h-[70vh] w-full rounded-xl border border-[#E2E8F0] bg-white"
              />
            </div>
          </div>
        </div>
      ) : null}

      {/* Gallery Preview Modal with Prev/Next */}
      {galleryIndex !== null && proposal.imageFileIds[galleryIndex] ? (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/75 p-4 backdrop-blur-xs"
        >
          <div className="relative w-full max-w-3xl rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-xl space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold text-[#0F172A]">
                Showcase Photo {galleryIndex + 1} of {proposal.imageFileIds.length}
              </p>
              <button
                type="button"
                onClick={() => setGalleryIndex(null)}
                className="grid h-8 w-8 place-items-center rounded-lg text-[#64748B] hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <img
              src={`/api/files/${proposal.imageFileIds[galleryIndex]}`}
              alt={`Showcase ${galleryIndex + 1}`}
              className="max-h-[70vh] w-full rounded-xl object-contain bg-[#F8FAFC]"
            />
            {proposal.imageFileIds.length > 1 ? (
              <div className="flex justify-between">
                <button
                  type="button"
                  onClick={() =>
                    setGalleryIndex((idx) =>
                      idx === null ? 0 : (idx - 1 + proposal.imageFileIds.length) % proposal.imageFileIds.length,
                    )
                  }
                  className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#E2E8F0] px-3 text-xs font-semibold text-[#334155]"
                >
                  <ChevronLeft className="h-4 w-4" /> Previous
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setGalleryIndex((idx) => (idx === null ? 0 : (idx + 1) % proposal.imageFileIds.length))
                  }
                  className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#E2E8F0] px-3 text-xs font-semibold text-[#334155]"
                >
                  Next <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}

function DossierField({
  label,
  value,
  multiline = false,
}: {
  label: string;
  value: string;
  multiline?: boolean;
}) {
  return (
    <div>
      <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">{label}</p>
      <p
        className={`mt-1 text-xs font-medium text-[#0F172A] ${
          multiline ? "leading-relaxed whitespace-pre-wrap [overflow-wrap:anywhere]" : "[overflow-wrap:anywhere]"
        }`}
      >
        {value || "Not Provided"}
      </p>
    </div>
  );
}
