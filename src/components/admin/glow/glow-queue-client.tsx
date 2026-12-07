"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Building2,
  CheckCircle2,
  Clock,
  FileEdit,
  FileWarning,
  ShieldAlert,
  Sparkles,
  UserCheck,
  XCircle,
} from "lucide-react";
import { formatWhen } from "@/lib/time";
import { AdminPaginationBar } from "@/components/admin/admin-ops-shared";
import {
  GlowAdminHeader,
  GlowEmptyState,
  GlowKpiCard,
  GlowProviderAvatar,
  GlowVerificationBadge,
} from "@/components/admin/glow/glow-admin-shared";
import { GlowFilterField, GlowFilterToolbar } from "@/components/admin/glow/glow-filter-toolbar";
import type { glowAdminQueue } from "@/server/services/glow-admin-service";

type QueueData = Awaited<ReturnType<typeof glowAdminQueue>>;

const QUEUE_CONFIG: Record<
  string,
  {
    route: string;
    section: string;
    title: string;
    description: string;
    ctaLabel: string;
    emptyTitle: string;
    emptyDesc: string;
  }
> = {
  PENDING_REVIEW: {
    route: "/admin/pending-providers",
    section: "Pending Applications",
    title: "Pending Provider Applications",
    description: "Inspect submitted salon and independent stylist dossiers, verify private documents, and issue approval decisions.",
    ctaLabel: "Review Application",
    emptyTitle: "No pending applications",
    emptyDesc: "New salon and independent stylist submissions awaiting administrator verification will appear here.",
  },
  APPROVED: {
    route: "/admin/verified-salons",
    section: "Verified Providers",
    title: "Verified Glow Space Providers",
    description: "Manage approved salons and independent stylists currently live on the Glow Space marketplace.",
    ctaLabel: "View Profile",
    emptyTitle: "No verified providers yet",
    emptyDesc: "Approved salons and independent stylists appear here once their verification dossier is approved.",
  },
  CHANGES_REQUESTED: {
    route: "/admin/changes-requested-salons",
    section: "Changes Requested",
    title: "Revision Tracking Queue",
    description: "Track applications returned to providers for corrections, missing documents, or profile updates.",
    ctaLabel: "Review Changes",
    emptyTitle: "No changes requested",
    emptyDesc: "Providers appear in this queue when an administrator requests profile corrections before final approval.",
  },
  REJECTED: {
    route: "/admin/rejected-salons",
    section: "Rejected Applications",
    title: "Rejected Provider Applications",
    description: "Audit applications rejected during verification review along with recorded administrative reasons.",
    ctaLabel: "View Dossier",
    emptyTitle: "No rejected applications",
    emptyDesc: "Applications that did not meet Glow Space verification standards are archived here with audit reasons.",
  },
  SUSPENDED: {
    route: "/admin/suspended-salons",
    section: "Suspended Providers",
    title: "Suspended Provider Accounts",
    description: "Manage restricted accounts hidden from public marketplace discovery and blocked from accepting new bookings.",
    ctaLabel: "Manage Restriction",
    emptyTitle: "No suspended providers",
    emptyDesc: "Providers temporarily or permanently restricted from marketplace operations appear here.",
  },
};

export function GlowQueueClient({
  data,
  initialFilters,
}: {
  data: QueueData;
  initialFilters: {
    q: string;
    providerType: string;
    city: string;
    docStatus: string;
    completion: string;
    sort: string;
  };
}) {
  const router = useRouter();
  const cfg = QUEUE_CONFIG[data.status] || QUEUE_CONFIG.PENDING_REVIEW;
  const [q, setQ] = useState(initialFilters.q);
  const [providerType, setProviderType] = useState(initialFilters.providerType);
  const [city, setCity] = useState(initialFilters.city);
  const [docStatus, setDocStatus] = useState(initialFilters.docStatus);
  const [completion, setCompletion] = useState(initialFilters.completion);
  const [sort, setSort] = useState(initialFilters.sort);

  function applyFilters(overrides?: Partial<typeof initialFilters>) {
    const next = { q, providerType, city, docStatus, completion, sort, ...overrides };
    const qs = new URLSearchParams();
    if (next.q.trim()) qs.set("q", next.q.trim());
    if (next.providerType !== "ALL") qs.set("providerType", next.providerType);
    if (next.city !== "ALL") qs.set("city", next.city);
    if (next.docStatus !== "ALL") qs.set("docStatus", next.docStatus);
    if (next.completion !== "ALL") qs.set("completion", next.completion);
    if (next.sort !== "newest") qs.set("sort", next.sort);
    const str = qs.toString();
    router.push(str ? `${cfg.route}?${str}` : cfg.route);
  }

  function clearFilters() {
    setQ("");
    setProviderType("ALL");
    setCity("ALL");
    setDocStatus("ALL");
    setCompletion("ALL");
    setSort("newest");
    router.push(cfg.route);
  }

  const EmptyIcon =
    data.status === "CHANGES_REQUESTED" ? (
      <FileEdit className="h-5 w-5" />
    ) : data.status === "REJECTED" ? (
      <XCircle className="h-5 w-5" />
    ) : data.status === "SUSPENDED" ? (
      <ShieldAlert className="h-5 w-5" />
    ) : (
      <Clock className="h-5 w-5" />
    );

  return (
    <div className="space-y-6">
      <GlowAdminHeader
        section={cfg.section}
        title={cfg.title}
        description={cfg.description}
        badge={<GlowVerificationBadge status={data.status} />}
      />

      {/* Summary Cards */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <GlowKpiCard label="Total in Queue" value={data.summary.total} icon={<Building2 className="h-4 w-4" />} accent="rose" />
        <GlowKpiCard label="Salons" value={data.summary.salons} icon={<Building2 className="h-4 w-4" />} accent="blue" />
        <GlowKpiCard label="Independent Stylists" value={data.summary.stylists} icon={<Sparkles className="h-4 w-4" />} accent="navy" />
        <GlowKpiCard label="Missing Documents" value={data.summary.missingDocs} icon={<FileWarning className="h-4 w-4" />} accent="amber" />
        <GlowKpiCard label="Submitted (7 Days)" value={data.summary.recentCount} icon={<CheckCircle2 className="h-4 w-4" />} accent="emerald" />
      </div>

      {/* Compact Horizontal Filter Toolbar */}
      <GlowFilterToolbar
        searchValue={q}
        onSearchChange={setQ}
        searchPlaceholder="Business, owner, email or city..."
        activeCount={[providerType !== "ALL", city !== "ALL", docStatus !== "ALL", completion !== "ALL", sort !== "newest"].filter(Boolean).length}
        onSubmit={() => applyFilters()}
        onReset={clearFilters}
        onRefresh={() => router.refresh()}
      >
        <GlowFilterField label="Provider Type" className="md:col-span-2 lg:col-span-2">
          <select
            aria-label="Provider type filter"
            value={providerType}
            onChange={(e) => {
              setProviderType(e.target.value);
              applyFilters({ providerType: e.target.value });
            }}
            className="h-[38px] w-full rounded-xl border border-[#e2e8f0] bg-white px-2.5 text-xs font-semibold text-[#334155]"
          >
            <option value="ALL">All Types</option>
            <option value="SALON">Salons</option>
            <option value="INDEPENDENT">Independent Stylists</option>
          </select>
        </GlowFilterField>
        <GlowFilterField label="City" className="md:col-span-2 lg:col-span-2">
          <select
            aria-label="City filter"
            value={city}
            onChange={(e) => {
              setCity(e.target.value);
              applyFilters({ city: e.target.value });
            }}
            className="h-[38px] w-full rounded-xl border border-[#e2e8f0] bg-white px-2.5 text-xs font-semibold text-[#334155]"
          >
            <option value="ALL">All Cities</option>
            {data.cities.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </GlowFilterField>
        <GlowFilterField label="Documents" className="md:col-span-2 lg:col-span-2">
          <select
            aria-label="Document status filter"
            value={docStatus}
            onChange={(e) => {
              setDocStatus(e.target.value);
              applyFilters({ docStatus: e.target.value });
            }}
            className="h-[38px] w-full rounded-xl border border-[#e2e8f0] bg-white px-2.5 text-xs font-semibold text-[#334155]"
          >
            <option value="ALL">All Docs</option>
            <option value="WITH_DOCS">Uploaded</option>
            <option value="MISSING_DOCS">0 Documents</option>
          </select>
        </GlowFilterField>
        <GlowFilterField label="Completion" className="md:col-span-2 lg:col-span-2">
          <select
            aria-label="Completion filter"
            value={completion}
            onChange={(e) => {
              setCompletion(e.target.value);
              applyFilters({ completion: e.target.value });
            }}
            className="h-[38px] w-full rounded-xl border border-[#e2e8f0] bg-white px-2.5 text-xs font-semibold text-[#334155]"
          >
            <option value="ALL">Any</option>
            <option value="READY">100% Complete</option>
            <option value="INCOMPLETE">Under 100%</option>
          </select>
        </GlowFilterField>
        <GlowFilterField label="Sort Order" className="md:col-span-2 lg:col-span-2">
          <select
            aria-label="Sort order"
            value={sort}
            onChange={(e) => {
              setSort(e.target.value);
              applyFilters({ sort: e.target.value });
            }}
            className="h-[38px] w-full rounded-xl border border-[#e2e8f0] bg-white px-2.5 text-xs font-semibold text-[#334155]"
          >
            <option value="newest">Newest First</option>
            <option value="oldest">Oldest First</option>
            <option value="completion_desc">Highest Completion</option>
            <option value="name_asc">Name A–Z</option>
          </select>
        </GlowFilterField>
      </GlowFilterToolbar>

      {data.items.length === 0 ? (
        <GlowEmptyState
          icon={EmptyIcon}
          title={cfg.emptyTitle}
          description={cfg.emptyDesc}
          actionLabel={data.status !== "PENDING_REVIEW" ? "Go to Pending Applications" : undefined}
          actionHref={data.status !== "PENDING_REVIEW" ? "/admin/pending-providers" : undefined}
        />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-[#e2e8f0] bg-white shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#f1f5f9] bg-[#f8fafc] text-[11px] font-bold tracking-wider text-[#64748b] uppercase">
                <tr>
                  <th className="px-4 py-3">Provider &amp; Owner</th>
                  <th className="px-4 py-3">Contact &amp; City</th>
                  <th className="px-4 py-3">Docs</th>
                  <th className="px-4 py-3">Completion</th>
                  {data.status === "APPROVED" ? (
                    <th className="px-4 py-3">Operations</th>
                  ) : data.status === "CHANGES_REQUESTED" || data.status === "REJECTED" || data.status === "SUSPENDED" ? (
                    <th className="px-4 py-3">Administrative Reason</th>
                  ) : (
                    <th className="px-4 py-3">Submitted</th>
                  )}
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f1f5f9]">
                {data.items.map((row) => (
                  <tr key={row.id} className="hover:bg-[#f8fafc]/70">
                    <td className="px-4 py-3">
                      <GlowProviderAvatar
                        salonName={row.salonName}
                        ownerName={row.name}
                        providerType={row.providerType}
                        photoFileId={row.photoFileId}
                        isDemo={row.isDemo}
                      />
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-[#0f172a]">{row.email}</p>
                      <p className="text-[11px] text-[#64748b]">{row.city || "City pending"}</p>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                          row.documents > 0 ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"
                        }`}
                      >
                        {row.documents} {row.documents === 1 ? "file" : "files"}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="w-28 space-y-1">
                        <div className="flex items-center justify-between text-[11px] font-bold">
                          <span className={row.percent >= 100 ? "text-emerald-700" : "text-[#334155]"}>{row.percent}%</span>
                        </div>
                        <div className="h-1.5 overflow-hidden rounded-full bg-slate-100">
                          <div
                            className={`h-full rounded-full ${row.percent >= 100 ? "bg-emerald-500" : "bg-[#f43f5e]"}`}
                            style={{ width: `${row.percent}%` }}
                          />
                        </div>
                      </div>
                    </td>
                    {data.status === "APPROVED" ? (
                      <td className="px-4 py-3 text-[11px] text-[#475569]">
                        <p>
                          <strong className="text-[#0f172a]">{row.activeServices}</strong> services ·{" "}
                          <strong className="text-[#0f172a]">{row.appointmentCount}</strong> bookings
                        </p>
                        <p>{row.avgRating ? `★ ${row.avgRating} (${row.reviewCount})` : "No reviews yet"}</p>
                      </td>
                    ) : data.status === "CHANGES_REQUESTED" || data.status === "REJECTED" || data.status === "SUSPENDED" ? (
                      <td className="px-4 py-3 max-w-[260px]">
                        <p className="truncate font-medium text-[#334155]">{row.reviewNote || "No reason recorded"}</p>
                        <p className="text-[11px] text-[#64748b]">Updated {formatWhen(row.updatedAt)}</p>
                      </td>
                    ) : (
                      <td className="px-4 py-3 text-[#475569]">
                        <p>{row.submittedAt ? formatWhen(row.submittedAt) : "—"}</p>
                        {row.resubmitted ? (
                          <span className="inline-block rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-700">
                            Resubmitted
                          </span>
                        ) : null}
                      </td>
                    )}
                    <td className="px-4 py-3 text-right">
                      <Link
                        href={`/admin/glow-application/${row.id}`}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#0f172a] px-3.5 py-2 text-[11px] font-bold text-white transition hover:bg-[#e11d48]"
                      >
                        <UserCheck className="h-3.5 w-3.5" />
                        <span>{cfg.ctaLabel}</span>
                      </Link>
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
          router.push(`${cfg.route}?${qs.toString()}`);
        }}
        onPageSizeChange={(nextSize) => {
          const qs = new URLSearchParams(window.location.search);
          qs.set("pageSize", String(nextSize));
          qs.set("page", "1");
          router.push(`${cfg.route}?${qs.toString()}`);
        }}
      />
    </div>
  );
}
