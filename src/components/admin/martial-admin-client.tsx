"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import {
  Award,
  Building2,
  CalendarClock,
  CheckCircle2,
  Clock,
  ExternalLink,
  Eye,
  FileText,
  Filter,
  IndianRupee,
  MapPin,
  MessageSquareWarning,
  QrCode,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Users,
  XCircle,
} from "lucide-react";
import {
  AdminDetailDrawer,
  AdminKpiCard,
  AdminOpsHeader,
  AdminPaginationBar,
  RefreshActionButton,
  StaleDataAlert,
  TonePill,
  type PillTone,
} from "@/components/admin/admin-ops-shared";
import { useToasts } from "@/components/ui/toast";
import { api, ApiClientError } from "@/lib/api-client";
import { MARTIAL_DISCIPLINES } from "@/lib/martial-arts";
import { formatPaise } from "@/lib/money";

export type MartialOverviewData = {
  centres: number;
  pending: number;
  approved: number;
  changesRequested: number;
  rejected: number;
  suspended: number;
  activeBatches: number;
  closedBatches: number;
  pendingApplications: number;
  activeEnrollments: number;
  attendance: number;
  exams: number;
  certificates: number;
  qrSessions: number;
  openComplaints: number;
  reviews: number;
  commissionRateBps: number;
  grossMinor: number;
  commissionMinor: number;
  centreShareMinor: number;
  refundMinor: number;
  recentAudits: Array<{
    id: string;
    action: string;
    resourceType: string;
    reason: string | null;
    actorName: string;
    createdAt: string | Date;
  }>;
  sandbox: boolean;
};

export type MartialQueueItem = {
  requestId: string;
  userId: string;
  centreId: string | null;
  centreName: string;
  ownerName: string;
  email: string;
  phone: string;
  centreType: string;
  city: string;
  state: string | null;
  disciplines: string[];
  womenOnly: boolean;
  femaleInstructor: boolean;
  logoFileId: string | null;
  coverFileId: string | null;
  status: string;
  userStatus: string;
  emailVerified: boolean;
  reviewNote: string | null;
  submittedAt: string | Date | null;
  reviewedAt: string | Date | null;
  createdAt: string | Date;
  documentCount: number;
  instructorCount: number;
  batchCount: number;
  activeEnrollments: number;
  rating: number | null;
  reviewCount: number;
};

export type MartialQueueData = {
  items: MartialQueueItem[];
  total: number;
  page: number;
  pageSize: number;
  pageCount: number;
  counts: {
    PENDING_REVIEW: number;
    APPROVED: number;
    CHANGES_REQUESTED: number;
    REJECTED: number;
    SUSPENDED: number;
    DRAFT: number;
  };
};

export type MartialCentreDetailData = {
  user: {
    id: string;
    name: string;
    email: string;
    phone: string | null;
    role: string;
    status: string;
    emailVerified: boolean;
    createdAt: string | Date;
  };
  verification: {
    id: string;
    status: string;
    reviewNote: string | null;
    submittedAt: string | Date | null;
    reviewedAt: string | Date | null;
    reviewer: { name: string; email: string } | null;
    documents: Array<{
      id: string;
      fileId: string;
      kind: string;
      fileName: string;
      mimeType: string;
      sizeBytes: number;
    }>;
  } | null;
  history: Array<{
    id: string;
    fromStatus: string | null;
    toStatus: string;
    note: string | null;
    actorName: string;
    actorRole: string;
    createdAt: string | Date;
  }>;
  centre: {
    id: string;
    name: string;
    centreType: string | null;
    designation: string | null;
    phone: string | null;
    whatsapp: string | null;
    yearStarted: number | null;
    affiliation: string | null;
    address: string;
    city: string;
    state: string | null;
    district: string | null;
    country: string | null;
    pincode: string | null;
    latitude: number | null;
    longitude: number | null;
    mapAddress: string;
    googleMapsUrl: string | null;
    philosophy: string;
    methodology: string;
    bio: string;
    womenOnly: boolean;
    femaleInstructor: boolean;
    logoFileId: string | null;
    coverFileId: string | null;
    galleryFileIds: string[];
    disciplines: string[];
    customDiscipline: string;
    ageGroups: string[];
    amenities: string[];
    offerings: string[];
    openDays: string[];
    openTime: string;
    closeTime: string;
    declarations: { accuracy: boolean; credentials: boolean; terms: boolean; safety: boolean };
    payout: { status: string; note: string };
    blockedDates: string[];
    instructors: Array<{
      id: string;
      name: string;
      designation: string | null;
      experience: string | null;
      specialization: string | null;
      phone: string | null;
      email: string | null;
      active: boolean;
    }>;
  } | null;
  batches: Array<{
    id: string;
    name: string;
    discipline: string;
    instructorName: string;
    days: string[];
    timeRange: string;
    skillLevel: string;
    ageGroup: string;
    trainingMode: string;
    monthlyFeeMinor: number;
    admissionFeeMinor: number;
    capacity: number;
    enrolledCount: number;
    status: string;
    active: boolean;
  }>;
  enrollments: Array<{
    id: string;
    reference: string | null;
    memberName: string;
    memberEmail: string;
    batchName: string;
    applicationStatus: string;
    enrollmentStatus: string;
    paymentStatus: string;
    amountMinor: number;
    createdAt: string | Date;
  }>;
  reviews: Array<{
    id: string;
    rating: number;
    comment: string;
    authorName: string;
    reply: string | null;
    createdAt: string | Date;
  }>;
  auditLogs: Array<{
    id: string;
    action: string;
    resourceType: string;
    reason: string | null;
    createdAt: string | Date;
  }>;
};

export type MartialAdminBatchesData = {
  items: Array<{
    id: string;
    name: string;
    centreId: string;
    centreOwnerId: string;
    centreName: string;
    city: string;
    discipline: string;
    instructorName: string;
    days: string[];
    timeRange: string;
    trainingMode: string;
    rawMode: string;
    ageGroup: string;
    skillLevel: string;
    monthlyFeeMinor: number;
    admissionFeeMinor: number;
    capacity: number;
    heldSeats: number;
    seatsRemaining: number;
    freeTrial: boolean;
    status: string;
    active: boolean;
    startDate: string | null;
  }>;
  total: number;
  page: number;
  pageSize: number;
  pageCount: number;
};

export type MartialAdminAttendanceData = {
  marks: Array<{
    id: string;
    occurrenceDate: string;
    status: string;
    method: string;
    notes: string | null;
    memberName: string;
    memberEmail: string;
    centreName: string;
    centreOwnerId: string;
    city: string;
    batchName: string;
    discipline: string;
    createdAt: string | Date;
  }>;
  qrSessions: Array<{
    id: string;
    centreName: string;
    batchName: string;
    occurrenceDate: string;
    expiresAt: string | Date;
    revokedAt: string | Date | null;
    active: boolean;
    createdAt: string | Date;
  }>;
  audits: Array<{
    id: string;
    actorName: string;
    fromStatus: string | null;
    toStatus: string;
    occurrenceDate: string;
    memberName: string;
    batchName: string;
    createdAt: string | Date;
  }>;
  total: number;
  page: number;
  pageSize: number;
  pageCount: number;
};

export type MartialAdminGradingData = {
  items: Array<{
    id: string;
    centreName: string;
    centreOwnerId: string;
    city: string;
    studentName: string;
    studentEmail: string;
    enrollmentRef: string | null;
    discipline: string;
    currentRank: string;
    targetRank: string;
    examDate: string;
    examinerName: string;
    overallScore: number | null;
    status: string;
    promoted: boolean;
    feedback: string | null;
    certificate: {
      id: string;
      reference: string;
      fileId: string | null;
      issuedAt: string | Date;
    } | null;
  }>;
  total: number;
  totalCertificates: number;
  page: number;
  pageSize: number;
  pageCount: number;
};

export type MartialAdminEnrollmentsData = {
  items: Array<{
    id: string;
    reference: string | null;
    memberName: string;
    memberEmail: string;
    centreName: string;
    centreOwnerId: string;
    batchName: string;
    discipline: string;
    applicationStatus: string;
    enrollmentStatus: string;
    paymentStatus: string;
    amountMinor: number;
    commissionRateBps: number | null;
    commissionMinor: number | null;
    centreShareMinor: number | null;
    trial: boolean;
    currentRank: string | null;
    createdAt: string | Date;
  }>;
  total: number;
  page: number;
  pageSize: number;
  pageCount: number;
};

export type MartialAdminComplaintsData = {
  items: Array<{
    id: string;
    userId: string;
    memberName: string;
    memberEmail: string;
    subject: string;
    description: string;
    status: string;
    centreId: string | null;
    centreName: string | null;
    enrollmentId: string | null;
    reference: string | null;
    resolutionNote: string | null;
    createdAt: string | Date;
    updatedAt: string | Date;
  }>;
  openCount: number;
  total: number;
  page: number;
  pageSize: number;
  pageCount: number;
};

function fmtDate(value: string | Date | null | undefined) {
  if (!value) return "—";
  const d = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

function fmtDateTime(value: string | Date | null | undefined) {
  if (!value) return "—";
  const d = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

function toneForVerification(status: string): { label: string; tone: PillTone } {
  switch (status) {
    case "APPROVED":
      return { label: "Verified", tone: "success" };
    case "PENDING_REVIEW":
      return { label: "Pending Review", tone: "warning" };
    case "CHANGES_REQUESTED":
      return { label: "Changes Requested", tone: "warning" };
    case "REJECTED":
      return { label: "Rejected", tone: "error" };
    case "SUSPENDED":
      return { label: "Suspended", tone: "error" };
    default:
      return { label: status.replaceAll("_", " "), tone: "neutral" };
  }
}

function toneForGeneric(status: string): PillTone {
  if (["APPROVED", "CONFIRMED", "ACTIVE", "PAID", "PRESENT", "PASSED", "PROMOTED", "RESOLVED", "CLOSED", "TRIAL"].includes(status)) {
    return status === "CLOSED" ? "neutral" : "success";
  }
  if (["PENDING_REVIEW", "PENDING_PAYMENT", "IN_PROGRESS", "UPCOMING", "SCHEDULED", "LATE", "OPEN", "EXCUSED"].includes(status)) {
    return "warning";
  }
  if (["REJECTED", "ABSENT", "FAILED", "SUSPENDED", "WITHDRAWN"].includes(status)) {
    return "error";
  }
  return "neutral";
}

function normalizeError(err: unknown): { message: string; status?: number } {
  if (err instanceof ApiClientError) return { message: err.message, status: err.status };
  if (err instanceof Error) return { message: err.message };
  return { message: "Unable to communicate with Martial Arts backend." };
}

export function MartialOverviewClient({ initialData }: { initialData: MartialOverviewData }) {
  const [data, setData] = useState(initialData);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<{ message: string; status?: number } | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const fresh = await api<MartialOverviewData>("/api/martial-arts/admin/overview");
      setData(fresh);
    } catch (err) {
      setError(normalizeError(err));
    } finally {
      setLoading(false);
    }
  }, []);

  return (
    <div className="space-y-6">
      <AdminOpsHeader
        section="Martial Arts"
        pageTitle="Executive Overview"
        title="Martial Arts Command Overview"
        subtitle="Centre verification pipelines, active training batches, attendance verification, belt grading, and sandbox revenue analytics."
        actions={
          <>
            <RefreshActionButton loading={loading} onClick={() => void refresh()} />
            <Link
              href="/admin/martial-pending"
              className="rounded-xl bg-[var(--primary-button)] px-4 py-2 text-xs font-bold text-white hover:bg-[var(--primary-button-hover)] transition-colors"
            >
              Review Queue ({data.pending})
            </Link>
            <Link
              href="/admin/commission-management?module=MARTIAL_ARTS"
              className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-[var(--navy)] hover:border-[var(--rose-border)] hover:bg-[var(--rose-soft)]"
            >
              Commission ({(data.commissionRateBps / 100).toFixed(2)}%)
            </Link>
          </>
        }
      />

      <StaleDataAlert error={error} onRetry={() => void refresh()} onDismiss={() => setError(null)} />

      <div className="rounded-2xl border border-amber-200 bg-amber-50/70 px-4 py-3 text-xs text-amber-950 flex flex-wrap items-center justify-between gap-2">
        <span>
          <strong>Sandbox Settlement Mode:</strong> Financial totals represent verified sandbox test transactions and commission snapshots, not live Razorpay bank payouts.
        </span>
        <span className="font-bold text-[var(--navy)]">Active Platform Fee: {(data.commissionRateBps / 100).toFixed(2)}%</span>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <AdminKpiCard label="Registered Centres" value={data.centres} subtext={`${data.approved} verified · ${data.pending} pending`} icon={Building2} accent="navy" />
        <AdminKpiCard label="Active Batches" value={data.activeBatches} subtext={`${data.closedBatches} closed batches`} icon={CalendarClock} accent="rose" />
        <AdminKpiCard label="Active Enrollments" value={data.activeEnrollments} subtext={`${data.pendingApplications} awaiting centre review`} icon={Users} accent="emerald" />
        <AdminKpiCard label="Open Complaints" value={data.openComplaints} subtext={`${data.reviews} member reviews recorded`} icon={MessageSquareWarning} accent="amber" />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <AdminKpiCard label="Sandbox Gross Volume" value={formatPaise(data.grossMinor)} subtext={`Refunds: ${formatPaise(data.refundMinor)}`} icon={IndianRupee} accent="navy" />
        <AdminKpiCard label="Platform Commission" value={formatPaise(data.commissionMinor)} subtext={`Default rate ${(data.commissionRateBps / 100).toFixed(2)}%`} icon={Sparkles} accent="rose" />
        <AdminKpiCard label="Centre Net Share" value={formatPaise(data.centreShareMinor)} subtext="Snapshot preserved per order" icon={ShieldCheck} accent="emerald" />
        <AdminKpiCard label="Attendance & Certificates" value={`${data.attendance} / ${data.certificates}`} subtext={`${data.exams} exams · ${data.qrSessions} QR sessions`} icon={Award} accent="navy" />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-black text-[var(--navy)]">Verification Pipeline</h2>
            <Link href="/admin/martial-pending" className="text-xs font-bold text-[var(--primary-button)] hover:underline">
              Open Queues →
            </Link>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
            {[
              { label: "Pending Review", value: data.pending, href: "/admin/martial-pending", tone: "bg-amber-50 text-amber-800 border-amber-200" },
              { label: "Verified Live", value: data.approved, href: "/admin/martial-verified", tone: "bg-emerald-50 text-emerald-700 border-emerald-200" },
              { label: "Changes Requested", value: data.changesRequested, href: "/admin/martial-changes", tone: "bg-amber-50 text-amber-800 border-amber-200" },
              { label: "Rejected", value: data.rejected, href: "/admin/martial-rejected", tone: "bg-rose-50 text-rose-700 border-rose-200" },
              { label: "Suspended", value: data.suspended, href: "/admin/martial-suspended", tone: "bg-rose-50 text-rose-700 border-rose-200" },
              { label: "Open Complaints", value: data.openComplaints, href: "/admin/martial-complaints", tone: "bg-slate-100 text-[var(--navy)] border-slate-200" },
            ].map((item) => (
              <Link key={item.label} href={item.href} className={`rounded-xl border p-3.5 transition-all hover:shadow-xs ${item.tone}`}>
                <p className="text-[11px] font-bold uppercase tracking-wider opacity-80">{item.label}</p>
                <p className="mt-1 text-2xl font-black tabular-nums">{item.value}</p>
              </Link>
            ))}
          </div>

          <div className="mt-5 flex flex-wrap gap-2 border-t border-slate-100 pt-4">
            <Link href="/admin/martial-batches" className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-bold text-[var(--navy)] hover:bg-slate-50">
              Programs & Batches
            </Link>
            <Link href="/admin/martial-enrollments" className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-bold text-[var(--navy)] hover:bg-slate-50">
              Enrollments
            </Link>
            <Link href="/admin/martial-attendance" className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-bold text-[var(--navy)] hover:bg-slate-50">
              Attendance & QR
            </Link>
            <Link href="/admin/martial-grading" className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-bold text-[var(--navy)] hover:bg-slate-50">
              Belt Grading & Certs
            </Link>
            <Link href="/admin/martial-complaints" className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-bold text-[var(--navy)] hover:bg-slate-50">
              Member Complaints
            </Link>
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
          <h2 className="text-base font-black text-[var(--navy)]">Recent Martial Arts Activity</h2>
          {data.recentAudits.length === 0 ? (
            <p className="mt-4 text-sm text-slate-500">No Martial Arts audit activity recorded yet.</p>
          ) : (
            <div className="mt-3 divide-y divide-slate-100">
              {data.recentAudits.map((log) => (
                <div key={log.id} className="py-2.5 flex items-start justify-between gap-3 text-xs">
                  <div>
                    <p className="font-bold text-[var(--navy)]">{log.action.replaceAll("_", " ")}</p>
                    <p className="text-slate-500">
                      {log.actorName} · {log.resourceType}
                      {log.reason ? ` — "${log.reason}"` : ""}
                    </p>
                  </div>
                  <span className="shrink-0 text-slate-400 tabular-nums">{fmtDateTime(log.createdAt)}</span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

const QUEUE_TITLES: Record<string, { title: string; subtitle: string; pageTitle: string }> = {
  PENDING_REVIEW: {
    pageTitle: "Pending Verification",
    title: "Pending Martial Arts Centres",
    subtitle: "Inspect documents, facility photos, coordinates, and declarations before approving a centre onto the marketplace.",
  },
  APPROVED: {
    pageTitle: "Verified Centres",
    title: "Verified Martial Arts Centres",
    subtitle: "Active marketplace training centres authorized to publish batches, accept enrollments, and issue certificates.",
  },
  CHANGES_REQUESTED: {
    pageTitle: "Changes Requested",
    title: "Centres Awaiting Corrections",
    subtitle: "Applications returned to academy owners for updated documents, schedules, or venue verification details.",
  },
  REJECTED: {
    pageTitle: "Rejected Applications",
    title: "Rejected Martial Arts Centres",
    subtitle: "Declined applications remain blocked from direct approval unless formally reopened for resubmission.",
  },
  SUSPENDED: {
    pageTitle: "Suspended Centres",
    title: "Suspended Martial Arts Centres",
    subtitle: "Temporarily suspended academies hidden from member discovery pending administrative reactivation.",
  },
  ALL: {
    pageTitle: "All Centres",
    title: "All Martial Arts Centres",
    subtitle: "Centralized directory of all Martial Arts centre verification records across every lifecycle stage.",
  },
};

export function MartialQueueClient({
  fixedStatus,
  initialData,
}: {
  fixedStatus: string;
  initialData: MartialQueueData;
}) {
  const push = useToasts((s) => s.push);
  const [data, setData] = useState(initialData);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<{ message: string; status?: number } | null>(null);
  const [statusFilter, setStatusFilter] = useState(fixedStatus);
  const [q, setQ] = useState("");
  const [city, setCity] = useState("");
  const [discipline, setDiscipline] = useState("");
  const [sort, setSort] = useState("recent");
  const [page, setPage] = useState(initialData.page || 1);
  const [pageSize, setPageSize] = useState(initialData.pageSize || 12);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerLoading, setDrawerLoading] = useState(false);
  const [selectedDetail, setSelectedDetail] = useState<MartialCentreDetailData | null>(null);

  const copy = QUEUE_TITLES[fixedStatus] || QUEUE_TITLES.ALL;

  const fetchList = useCallback(
    async (overrides?: { nextPage?: number; nextSize?: number; nextStatus?: string; nextSort?: string; nextDiscipline?: string; nextQ?: string; nextCity?: string }) => {
      setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams();
        params.set("status", overrides?.nextStatus ?? statusFilter);
        params.set("page", String(overrides?.nextPage ?? page));
        params.set("pageSize", String(overrides?.nextSize ?? pageSize));
        params.set("sort", overrides?.nextSort ?? sort);
        const searchQ = (overrides?.nextQ ?? q).trim();
        const searchCity = (overrides?.nextCity ?? city).trim();
        const searchDisc = overrides?.nextDiscipline ?? discipline;
        if (searchQ) params.set("q", searchQ);
        if (searchCity) params.set("city", searchCity);
        if (searchDisc) params.set("discipline", searchDisc);
        const fresh = await api<MartialQueueData>(`/api/martial-arts/admin/queues?${params.toString()}`);
        setData(fresh);
        setPage(fresh.page);
        setPageSize(fresh.pageSize);
      } catch (err) {
        setError(normalizeError(err));
      } finally {
        setLoading(false);
      }
    },
    [city, discipline, page, pageSize, q, sort, statusFilter],
  );

  useEffect(() => {
    setStatusFilter(fixedStatus);
    setData(initialData);
    setPage(initialData.page || 1);
  }, [fixedStatus, initialData]);

  async function inspectCentre(userId: string) {
    setDrawerOpen(true);
    setDrawerLoading(true);
    setSelectedDetail(null);
    try {
      const detail = await api<MartialCentreDetailData>(`/api/martial-arts/admin/centres/${userId}`);
      setSelectedDetail(detail);
    } catch (err) {
      push(err instanceof Error ? err.message : "Could not load centre dossier.", "err");
      setDrawerOpen(false);
    } finally {
      setDrawerLoading(false);
    }
  }

  return (
    <div className="space-y-5">
      <AdminOpsHeader
        section="Martial Arts"
        pageTitle={copy.pageTitle}
        title={copy.title}
        subtitle={copy.subtitle}
        actions={
          <>
            <RefreshActionButton loading={loading} onClick={() => void fetchList()} />
            <Link href="/admin/martial-overview" className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-[var(--navy)] hover:bg-slate-50">
              Overview
            </Link>
          </>
        }
      />

      <StaleDataAlert error={error} onRetry={() => void fetchList()} onDismiss={() => setError(null)} />

      {/* Queue stage summary tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          { key: "PENDING_REVIEW", label: "Pending", href: "/admin/martial-pending", count: data.counts.PENDING_REVIEW },
          { key: "APPROVED", label: "Verified", href: "/admin/martial-verified", count: data.counts.APPROVED },
          { key: "CHANGES_REQUESTED", label: "Changes Requested", href: "/admin/martial-changes", count: data.counts.CHANGES_REQUESTED },
          { key: "REJECTED", label: "Rejected", href: "/admin/martial-rejected", count: data.counts.REJECTED },
          { key: "SUSPENDED", label: "Suspended", href: "/admin/martial-suspended", count: data.counts.SUSPENDED },
          ...(fixedStatus === "ALL" ? [{ key: "ALL", label: "All Centres", href: "/admin/martialManagement", count: Object.values(data.counts).reduce((a, b) => a + b, 0) }] : []),
        ].map((tab) => {
          const active = statusFilter === tab.key;
          return fixedStatus === "ALL" ? (
            <button
              key={tab.key}
              type="button"
              onClick={() => {
                setStatusFilter(tab.key);
                void fetchList({ nextStatus: tab.key, nextPage: 1 });
              }}
              className={`rounded-xl border px-3.5 py-2 text-xs font-bold transition-colors ${
                active
                  ? "border-[var(--primary-button)] bg-[var(--rose-soft)] text-[var(--primary-button)]"
                  : "border-slate-200 bg-white text-[var(--navy)] hover:bg-slate-50"
              }`}
            >
              {tab.label} <span className="ml-1 rounded-full bg-white px-1.5 py-0.5 text-[10px] border border-slate-200">{tab.count}</span>
            </button>
          ) : (
            <Link
              key={tab.key}
              href={tab.href}
              className={`rounded-xl border px-3.5 py-2 text-xs font-bold transition-colors ${
                active
                  ? "border-[var(--primary-button)] bg-[var(--rose-soft)] text-[var(--primary-button)]"
                  : "border-slate-200 bg-white text-[var(--navy)] hover:bg-slate-50"
              }`}
            >
              {tab.label} <span className="ml-1 rounded-full bg-white px-1.5 py-0.5 text-[10px] border border-slate-200">{tab.count}</span>
            </Link>
          );
        })}
      </div>

      {/* Filters bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void fetchList({ nextPage: 1 });
        }}
        className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-[0_1px_3px_rgba(0,0,0,0.04)] grid gap-3 sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr_0.9fr_auto]"
      >
        <label className="relative block">
          <span className="sr-only">Search centres</span>
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search centre name, owner, email..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50/50 py-2 pl-9 pr-3 text-xs font-medium text-[var(--navy)] focus:border-[var(--primary-button)] focus:bg-white focus:outline-none"
          />
        </label>
        <input
          value={city}
          onChange={(e) => setCity(e.target.value)}
          placeholder="Filter by city..."
          aria-label="Filter by city"
          className="rounded-xl border border-slate-200 bg-slate-50/50 px-3 py-2 text-xs font-medium text-[var(--navy)] focus:border-[var(--primary-button)] focus:bg-white focus:outline-none"
        />
        <select
          aria-label="Filter by discipline"
          value={discipline}
          onChange={(e) => {
            setDiscipline(e.target.value);
            void fetchList({ nextDiscipline: e.target.value, nextPage: 1 });
          }}
          className="rounded-xl border border-slate-200 bg-slate-50/50 px-3 py-2 text-xs font-medium text-[var(--navy)] focus:border-[var(--primary-button)] focus:bg-white focus:outline-none"
        >
          <option value="">All Disciplines</option>
          {MARTIAL_DISCIPLINES.map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </select>
        <select
          aria-label="Sort centres"
          value={sort}
          onChange={(e) => {
            setSort(e.target.value);
            void fetchList({ nextSort: e.target.value, nextPage: 1 });
          }}
          className="rounded-xl border border-slate-200 bg-slate-50/50 px-3 py-2 text-xs font-medium text-[var(--navy)] focus:border-[var(--primary-button)] focus:bg-white focus:outline-none"
        >
          <option value="recent">Sort: Most Recent</option>
          <option value="name">Sort: Centre Name</option>
          <option value="city">Sort: City</option>
          <option value="batches">Sort: Batch Count</option>
        </select>
        <div className="flex items-center gap-2">
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--navy)] px-4 py-2 text-xs font-bold text-white hover:bg-slate-800 disabled:opacity-60"
          >
            <Filter className="h-3.5 w-3.5" /> Apply
          </button>
          {(q || city || discipline || sort !== "recent") && (
            <button
              type="button"
              onClick={() => {
                setQ("");
                setCity("");
                setDiscipline("");
                setSort("recent");
                void fetchList({ nextQ: "", nextCity: "", nextDiscipline: "", nextSort: "recent", nextPage: 1 });
              }}
              className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
            >
              Reset
            </button>
          )}
        </div>
      </form>

      {/* Queue Table */}
      <div className="rounded-2xl border border-slate-200/80 bg-white shadow-[0_1px_3px_rgba(0,0,0,0.04)] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs min-w-[780px]">
            <thead className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-bold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3">Centre & Owner</th>
                <th className="px-4 py-3">Location & Disciplines</th>
                <th className="px-4 py-3">Verification</th>
                <th className="px-4 py-3">Readiness / Ops</th>
                <th className="px-4 py-3">Submitted</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.items.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-10 text-center text-sm text-slate-500">
                    No Martial Arts centres match the selected queue filters.
                  </td>
                </tr>
              ) : (
                data.items.map((row) => {
                  const statusMeta = toneForVerification(row.status);
                  return (
                    <tr key={row.requestId} className="hover:bg-slate-50/60 transition-colors">
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-3">
                          <div className="grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-xl border border-[var(--rose-border)] bg-[var(--rose-soft)] font-black text-[var(--primary-button)]">
                            {row.logoFileId ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img src={`/api/media/${row.logoFileId}`} alt={row.centreName} className="h-full w-full object-cover" />
                            ) : (
                              row.centreName.slice(0, 1).toUpperCase()
                            )}
                          </div>
                          <div className="min-w-0">
                            <p className="font-bold text-sm text-[var(--navy)] truncate">{row.centreName}</p>
                            <p className="text-slate-500 truncate">{row.ownerName} · {row.email}</p>
                            <p className="text-[11px] text-slate-400">{row.phone}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="font-semibold text-[var(--navy)]">{row.city || "Location pending"}{row.state ? `, ${row.state}` : ""}</p>
                        <p className="mt-0.5 text-slate-500 truncate max-w-[230px]">{row.disciplines.join(", ") || "No disciplines listed"}</p>
                        <div className="mt-1 flex flex-wrap gap-1">
                          {row.womenOnly ? <span className="rounded bg-[var(--rose-soft)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--primary-button)]">Women-Only</span> : null}
                          {row.femaleInstructor ? <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700">Female Coach</span> : null}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 space-y-1">
                        <TonePill label={statusMeta.label} tone={statusMeta.tone} />
                        {row.reviewNote ? <p className="max-w-[200px] truncate text-[11px] text-slate-500" title={row.reviewNote}>Note: {row.reviewNote}</p> : null}
                      </td>
                      <td className="px-4 py-3.5 text-slate-600 space-y-0.5">
                        <p><strong className="text-[var(--navy)]">{row.documentCount}</strong> doc(s) · <strong className="text-[var(--navy)]">{row.instructorCount}</strong> coach(es)</p>
                        <p><strong className="text-[var(--navy)]">{row.batchCount}</strong> batch(es) · <strong className="text-[var(--navy)]">{row.activeEnrollments}</strong> active</p>
                      </td>
                      <td className="px-4 py-3.5 text-slate-500 tabular-nums">{fmtDate(row.submittedAt || row.createdAt)}</td>
                      <td className="px-4 py-3.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => void inspectCentre(row.userId)}
                            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 font-bold text-[var(--navy)] hover:bg-slate-50"
                          >
                            <Eye className="h-3.5 w-3.5" /> Inspect
                          </button>
                          <Link
                            href={`/admin/martial-centre/${row.userId}`}
                            className="inline-flex items-center gap-1 rounded-xl bg-[var(--primary-button)] px-3 py-1.5 font-bold text-white hover:bg-[var(--primary-button-hover)]"
                          >
                            Review Dossier
                          </Link>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <AdminPaginationBar
          page={data.page}
          pageSize={data.pageSize}
          total={data.total}
          pageCount={data.pageCount}
          loading={loading}
          onPageChange={(nextPage) => void fetchList({ nextPage })}
          onPageSizeChange={(nextSize) => void fetchList({ nextPage: 1, nextSize })}
        />
      </div>

      {/* Quick Inspection Drawer */}
      <AdminDetailDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title={selectedDetail?.centre?.name || selectedDetail?.user.name || "Centre Quick Inspection"}
        subtitle={selectedDetail ? `${selectedDetail.user.email} · ${selectedDetail.verification?.status || "DRAFT"}` : "Loading dossier..."}
      >
        {drawerLoading || !selectedDetail ? (
          <div className="py-12 text-center text-sm text-slate-500">Loading centre details...</div>
        ) : (
          <div className="space-y-5 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
              <div>
                <TonePill
                  label={toneForVerification(selectedDetail.verification?.status || "DRAFT").label}
                  tone={toneForVerification(selectedDetail.verification?.status || "DRAFT").tone}
                />
                <p className="mt-2 font-bold text-[var(--navy)]">
                  {selectedDetail.centre?.city || "—"}, {selectedDetail.centre?.state || "—"} ({selectedDetail.centre?.pincode || "—"})
                </p>
                <p className="text-slate-500">{selectedDetail.centre?.address || "No address provided"}</p>
              </div>
              <Link
                href={`/admin/martial-centre/${selectedDetail.user.id}`}
                className="rounded-xl bg-[var(--primary-button)] px-4 py-2 font-bold text-white hover:bg-[var(--primary-button-hover)]"
              >
                Open Full Review Dossier
              </Link>
            </div>

            {selectedDetail.verification && (
              <section className="space-y-2">
                <h3 className="font-bold uppercase tracking-wider text-slate-500">Private Documents ({selectedDetail.verification.documents.length})</h3>
                {selectedDetail.verification.documents.length === 0 ? (
                  <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-rose-700 font-semibold">
                    No verification documents uploaded yet.
                  </p>
                ) : (
                  <div className="grid gap-2">
                    {selectedDetail.verification.documents.map((doc) => (
                      <a
                        key={doc.id}
                        href={`/api/files/${doc.fileId}`}
                        target="_blank"
                        rel="noreferrer"
                        className="flex items-center justify-between rounded-xl border border-slate-200 px-3 py-2 hover:bg-slate-50"
                      >
                        <span className="font-semibold text-[var(--navy)]">
                          {doc.kind}: {doc.fileName}
                        </span>
                        <span className="inline-flex items-center gap-1 font-bold text-[var(--primary-button)]">
                          Open <ExternalLink className="h-3 w-3" />
                        </span>
                      </a>
                    ))}
                  </div>
                )}
              </section>
            )}

            {selectedDetail.centre && (
              <section className="space-y-2">
                <h3 className="font-bold uppercase tracking-wider text-slate-500">Disciplines & Schedule</h3>
                <p><strong>Disciplines:</strong> {selectedDetail.centre.disciplines.join(", ") || "None"}</p>
                <p><strong>Hours:</strong> {selectedDetail.centre.openDays.join(", ") || "None"} · {selectedDetail.centre.openTime}–{selectedDetail.centre.closeTime}</p>
                <p><strong>Instructors:</strong> {selectedDetail.centre.instructors.length} · <strong>Batches:</strong> {selectedDetail.batches.length}</p>
              </section>
            )}
          </div>
        )}
      </AdminDetailDrawer>
    </div>
  );
}

export function MartialCentreApplicationClient({ initialData }: { initialData: MartialCentreDetailData }) {
  const router = useRouter();
  const push = useToasts((s) => s.push);
  const [data, setData] = useState(initialData);
  const [activeTab, setActiveTab] = useState<"overview" | "curriculum" | "documents" | "operations" | "audit">("overview");
  const [note, setNote] = useState("");
  const [pendingAction, setPendingAction] = useState<string | null>(null);
  const [confirmState, setConfirmState] = useState<{
    action: "APPROVED" | "CHANGES_REQUESTED" | "REJECTED" | "SUSPENDED" | "REOPEN_REVIEW" | "REACTIVATE";
    title: string;
    message: string;
    requiresNote: boolean;
  } | null>(null);

  const verification = data.verification;
  const centre = data.centre;
  const currentStatus = verification?.status || "DRAFT";
  const statusMeta = toneForVerification(currentStatus);

  const reloadDetail = useCallback(async () => {
    try {
      const fresh = await api<MartialCentreDetailData>(`/api/martial-arts/admin/centres/${data.user.id}`);
      setData(fresh);
      router.refresh();
    } catch (err) {
      push(err instanceof Error ? err.message : "Could not refresh centre detail.", "err");
    }
  }, [data.user.id, push, router]);

  async function executeDecision() {
    if (!confirmState || !verification || pendingAction) return;
    const trimmed = note.trim();
    if (confirmState.requiresNote && trimmed.length < 3) {
      push("Please enter clear review feedback / administrative reason (minimum 3 characters).", "err");
      return;
    }
    setPendingAction(confirmState.action);
    try {
      if (confirmState.action === "REOPEN_REVIEW" || confirmState.action === "REACTIVATE") {
        await api(`/api/martial-arts/admin/centres/${data.user.id}/reopen`, {
          method: "POST",
          body: JSON.stringify({ action: confirmState.action, note: trimmed }),
        });
      } else {
        await api(`/api/admin/verifications/${verification.id}`, {
          method: "POST",
          body: JSON.stringify({
            decision: confirmState.action,
            note: trimmed || "Verified by Fight D Fear Administration",
          }),
        });
      }
      push(`Centre decision applied: ${confirmState.action.replaceAll("_", " ")}.`, "ok");
      setNote("");
      setConfirmState(null);
      await reloadDetail();
    } catch (err) {
      push(err instanceof Error ? err.message : "Could not save verification decision.", "err");
    } finally {
      setPendingAction(null);
    }
  }

  return (
    <div className="space-y-6">
      <AdminOpsHeader
        section="Martial Arts"
        pageTitle="Centre Application Dossier"
        title={centre?.name || `${data.user.name}'s Centre`}
        subtitle={`${data.user.email} · Registered ${fmtDate(data.user.createdAt)} · Owner: ${data.user.name}`}
        actions={
          <>
            <Link href="/admin/martial-pending" className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-[var(--navy)] hover:bg-slate-50">
              ← Back to Queue
            </Link>
            <RefreshActionButton loading={Boolean(pendingAction)} onClick={() => void reloadDetail()} label="Reload Dossier" />
          </>
        }
      />

      <div className="grid gap-6 lg:grid-cols-[1.45fr_0.85fr]">
        {/* Left column: Compact Header + Tabbed Detailed Dossier */}
        <div className="min-w-0 space-y-4">
          {/* Compact Identity Banner */}
          <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
            {centre?.coverFileId ? (
              <div className="h-36 w-full overflow-hidden bg-slate-100">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/api/media/${centre.coverFileId}`} alt={`${centre.name} cover`} className="h-full w-full object-cover" />
              </div>
            ) : null}
            <div className="p-5">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex min-w-0 items-center gap-4">
                  <div className="grid h-14 w-14 shrink-0 place-items-center overflow-hidden rounded-2xl border border-[var(--rose-border)] bg-[var(--rose-soft)] text-lg font-black text-[var(--primary-button)]">
                    {centre?.logoFileId ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={`/api/media/${centre.logoFileId}`} alt={centre.name} className="h-full w-full object-cover" />
                    ) : (
                      (centre?.name || data.user.name).slice(0, 1).toUpperCase()
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <TonePill label={statusMeta.label} tone={statusMeta.tone} />
                      {centre?.centreType ? (
                        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold text-slate-700">{centre.centreType}</span>
                      ) : null}
                      {centre?.womenOnly ? (
                        <span className="rounded-full border border-[var(--rose-border)] bg-[var(--rose-soft)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--primary-button)]">
                          Women-Only Safe Space
                        </span>
                      ) : null}
                      {centre?.femaleInstructor ? (
                        <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
                          Female Coaches
                        </span>
                      ) : null}
                    </div>
                    <h2 className="mt-1.5 truncate text-lg font-black text-[var(--navy)]">{centre?.name || "Profile Incomplete"}</h2>
                    <p className="text-xs text-slate-500">
                      Owner: <strong className="text-slate-700">{data.user.name}</strong>
                      {centre?.designation ? ` (${centre.designation})` : ""} · Account:{" "}
                      <strong className="text-slate-700">{data.user.status}</strong>
                      {verification?.submittedAt ? ` · Submitted ${fmtDate(verification.submittedAt)}` : ""}
                    </p>
                  </div>
                </div>
              </div>

              {/* Dossier Section Tabs */}
              <div className="mt-4 flex flex-wrap gap-1.5 border-t border-slate-100 pt-3">
                {[
                  { id: "overview", label: "Identity & Location" },
                  { id: "curriculum", label: "Disciplines & About" },
                  { id: "documents", label: `Documents (${verification?.documents.length || 0}) & Gallery (${centre?.galleryFileIds.length || 0})` },
                  { id: "operations", label: `Coaches (${centre?.instructors.length || 0}) & Batches (${data.batches.length})` },
                  { id: "audit", label: `Audit (${data.history.length}) & Reviews (${data.reviews.length})` },
                ].map((tab) => {
                  const active = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setActiveTab(tab.id as typeof activeTab)}
                      className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                        active
                          ? "bg-[var(--rose-soft)] text-[var(--primary-button)] ring-1 ring-[var(--rose-border)]"
                          : "bg-slate-50 text-slate-600 hover:bg-slate-100 hover:text-[var(--navy)]"
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          {/* TAB 1: Identity, Location, Schedule, Payout & Declarations */}
          {activeTab === "overview" && (
            <div className="space-y-4">
              {!centre ? (
                <div className="rounded-2xl border border-rose-200 bg-rose-50 p-5 text-sm font-semibold text-rose-700">
                  This centre has not saved its profile workspace yet.
                </div>
              ) : (
                <>
                  <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
                    <h3 className="text-xs font-bold tracking-wider text-slate-400 uppercase">Centre Identity &amp; Contact Details</h3>
                    <dl className="mt-3 grid gap-3 text-xs sm:grid-cols-2 lg:grid-cols-3">
                      <div className="rounded-xl bg-slate-50 p-3">
                        <dt className="text-slate-500">Centre Name</dt>
                        <dd className="mt-0.5 font-bold text-[var(--navy)]">{centre.name}</dd>
                      </div>
                      <div className="rounded-xl bg-slate-50 p-3">
                        <dt className="text-slate-500">Centre Type</dt>
                        <dd className="mt-0.5 font-bold text-[var(--navy)]">{centre.centreType || "Not specified"}</dd>
                      </div>
                      <div className="rounded-xl bg-slate-50 p-3">
                        <dt className="text-slate-500">Owner / Head Coach</dt>
                        <dd className="mt-0.5 font-bold text-[var(--navy)]">
                          {data.user.name} {centre.designation ? `· ${centre.designation}` : ""}
                        </dd>
                      </div>
                      <div className="rounded-xl bg-slate-50 p-3">
                        <dt className="text-slate-500">Registered Email</dt>
                        <dd className="mt-0.5 truncate font-bold text-[var(--navy)]">
                          {data.user.email} ({data.user.emailVerified ? "Verified" : "Unverified"})
                        </dd>
                      </div>
                      <div className="rounded-xl bg-slate-50 p-3">
                        <dt className="text-slate-500">Official Phone</dt>
                        <dd className="mt-0.5 font-bold text-[var(--navy)]">{centre.phone || data.user.phone || "—"}</dd>
                      </div>
                      <div className="rounded-xl bg-slate-50 p-3">
                        <dt className="text-slate-500">WhatsApp Number</dt>
                        <dd className="mt-0.5 font-bold text-[var(--navy)]">{centre.whatsapp || "—"}</dd>
                      </div>
                      <div className="rounded-xl bg-slate-50 p-3">
                        <dt className="text-slate-500">Year Started</dt>
                        <dd className="mt-0.5 font-bold text-[var(--navy)]">{centre.yearStarted || "—"}</dd>
                      </div>
                      <div className="rounded-xl bg-slate-50 p-3 sm:col-span-2">
                        <dt className="text-slate-500">Federation / Style Affiliation</dt>
                        <dd className="mt-0.5 font-bold text-[var(--navy)]">{centre.affiliation || "Independent / None declared"}</dd>
                      </div>
                    </dl>
                  </section>

                  <div className="grid gap-4 md:grid-cols-2">
                    <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_1px_3px_rgba(0,0,0,0.04)] text-xs space-y-2">
                      <h3 className="font-bold tracking-wider text-slate-400 uppercase">Training Venue &amp; Map</h3>
                      <p className="font-bold text-sm text-[var(--navy)]">{centre.address || "No street address"}</p>
                      <dl className="grid grid-cols-2 gap-2 pt-1 text-slate-600">
                        <div><dt className="text-slate-400">City</dt><dd className="font-semibold text-slate-800">{centre.city || "—"}</dd></div>
                        <div><dt className="text-slate-400">District</dt><dd className="font-semibold text-slate-800">{centre.district || "—"}</dd></div>
                        <div><dt className="text-slate-400">State</dt><dd className="font-semibold text-slate-800">{centre.state || "—"}</dd></div>
                        <div><dt className="text-slate-400">Pincode</dt><dd className="font-semibold text-slate-800">{centre.pincode || "—"}</dd></div>
                      </dl>
                      {centre.mapAddress ? <p className="text-slate-500">Map Label: {centre.mapAddress}</p> : null}
                      {centre.latitude !== null && centre.longitude !== null ? (
                        <p className="flex items-center gap-2 font-mono text-[var(--navy)] pt-1">
                          <MapPin className="h-3.5 w-3.5 text-[var(--primary-button)]" />
                          <span>{centre.latitude.toFixed(5)}, {centre.longitude.toFixed(5)}</span>
                          {centre.googleMapsUrl ? (
                            <a href={centre.googleMapsUrl} target="_blank" rel="noreferrer" className="font-sans font-bold text-[var(--primary-button)] hover:underline">
                              View on Map ↗
                            </a>
                          ) : null}
                        </p>
                      ) : (
                        <p className="text-slate-400">No map coordinates pinned.</p>
                      )}
                    </section>

                    <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_1px_3px_rgba(0,0,0,0.04)] text-xs space-y-2.5">
                      <h3 className="font-bold tracking-wider text-slate-400 uppercase">Operating Schedule &amp; Payout</h3>
                      <div>
                        <p className="text-slate-500 mb-1">Operating Days</p>
                        <div className="flex flex-wrap gap-1">
                          {centre.openDays.length ? centre.openDays.map((d) => (
                            <span key={d} className="rounded-md bg-slate-100 px-2 py-0.5 font-semibold text-slate-700">{d}</span>
                          )) : <span className="text-slate-400">Not set</span>}
                        </div>
                      </div>
                      <p><strong>Hours:</strong> {centre.openTime} – {centre.closeTime}</p>
                      <div>
                        <p className="text-slate-500 mb-1">Blocked Holiday Dates</p>
                        {centre.blockedDates.length > 0 ? (
                          <div className="flex flex-wrap gap-1">
                            {centre.blockedDates.map((d) => (
                              <span key={d} className="rounded-md bg-rose-50 px-2 py-0.5 font-semibold text-rose-700">{d}</span>
                            ))}
                          </div>
                        ) : <span className="text-slate-400">None</span>}
                      </div>
                      <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-amber-900">
                        <strong>Payouts ({centre.payout.status}):</strong> {centre.payout.note}
                      </div>
                    </section>
                  </div>

                  <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
                    <h3 className="text-xs font-bold tracking-wider text-slate-400 uppercase">Submitted Declarations</h3>
                    <div className="mt-3 grid gap-2 sm:grid-cols-2 text-xs font-semibold">
                      {[
                        ["Accurate Information", centre.declarations.accuracy],
                        ["Authentic Credentials", centre.declarations.credentials],
                        ["Platform Terms Accepted", centre.declarations.terms],
                        ["Women Safety & Safeguarding", centre.declarations.safety],
                      ].map(([label, ok]) => (
                        <div key={String(label)} className={`flex items-center gap-2 rounded-xl border px-3 py-2 ${ok ? "border-emerald-200 bg-emerald-50/60 text-emerald-800" : "border-rose-200 bg-rose-50 text-rose-700"}`}>
                          <span>{ok ? "✓" : "✕"}</span>
                          <span>{label}</span>
                        </div>
                      ))}
                    </div>
                  </section>
                </>
              )}
            </div>
          )}

          {/* TAB 2: Disciplines, Audience, Amenities & Methodology */}
          {activeTab === "curriculum" && (
            <div className="space-y-4">
              {!centre ? (
                <div className="rounded-2xl border border-slate-200 bg-white p-5 text-xs text-slate-500">Profile not saved yet.</div>
              ) : (
                <>
                  <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_1px_3px_rgba(0,0,0,0.04)] space-y-4 text-xs">
                    <div>
                      <h3 className="font-bold tracking-wider text-slate-400 uppercase mb-2">Martial Arts Disciplines</h3>
                      <div className="flex flex-wrap gap-1.5">
                        {centre.disciplines.length ? centre.disciplines.map((d) => (
                          <span key={d} className="rounded-full bg-[var(--rose-soft)] border border-[var(--rose-border)] px-3 py-1 font-bold text-[var(--primary-button)]">{d}</span>
                        )) : <span className="text-slate-400">None selected</span>}
                        {centre.customDiscipline ? <span className="rounded-full bg-slate-100 px-3 py-1 font-bold text-slate-700">Custom: {centre.customDiscipline}</span> : null}
                      </div>
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2 border-t border-slate-100 pt-4">
                      <div>
                        <h3 className="font-bold tracking-wider text-slate-400 uppercase mb-2">Target Age Groups</h3>
                        <div className="flex flex-wrap gap-1.5">
                          {centre.ageGroups.length ? centre.ageGroups.map((a) => (
                            <span key={a} className="rounded-lg bg-slate-100 px-2.5 py-1 font-semibold text-slate-700">{a}</span>
                          )) : <span className="text-slate-400">None</span>}
                        </div>
                      </div>
                      <div>
                        <h3 className="font-bold tracking-wider text-slate-400 uppercase mb-2">Program Offerings</h3>
                        <div className="flex flex-wrap gap-1.5">
                          {centre.offerings.length ? centre.offerings.map((o) => (
                            <span key={o} className="rounded-lg bg-slate-100 px-2.5 py-1 font-semibold text-slate-700">{o}</span>
                          )) : <span className="text-slate-400">None</span>}
                        </div>
                      </div>
                    </div>

                    <div className="border-t border-slate-100 pt-4">
                      <h3 className="font-bold tracking-wider text-slate-400 uppercase mb-2">Facilities &amp; Amenities</h3>
                      <div className="flex flex-wrap gap-1.5">
                        {centre.amenities.length ? centre.amenities.map((a) => (
                          <span key={a} className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 font-semibold text-slate-700">{a}</span>
                        )) : <span className="text-slate-400">None listed</span>}
                      </div>
                    </div>
                  </section>

                  <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_1px_3px_rgba(0,0,0,0.04)] space-y-4 text-xs">
                    <div>
                      <h3 className="font-bold tracking-wider text-slate-400 uppercase">About the Centre &amp; Philosophy</h3>
                      <p className="mt-1.5 whitespace-pre-line text-sm leading-relaxed text-slate-700">{centre.philosophy || "Not provided"}</p>
                    </div>
                    <div className="border-t border-slate-100 pt-4">
                      <h3 className="font-bold tracking-wider text-slate-400 uppercase">Teaching Methodology</h3>
                      <p className="mt-1.5 whitespace-pre-line text-sm leading-relaxed text-slate-700">{centre.methodology || "Not provided"}</p>
                    </div>
                    {centre.bio && centre.bio !== centre.philosophy ? (
                      <div className="border-t border-slate-100 pt-4">
                        <h3 className="font-bold tracking-wider text-slate-400 uppercase">Centre Bio</h3>
                        <p className="mt-1.5 whitespace-pre-line text-sm leading-relaxed text-slate-700">{centre.bio}</p>
                      </div>
                    ) : null}
                  </section>
                </>
              )}
            </div>
          )}

          {/* TAB 3: Verification Documents & Gallery */}
          {activeTab === "documents" && (
            <div className="space-y-4">
              <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_1px_3px_rgba(0,0,0,0.04)] space-y-3">
                <h3 className="text-sm font-black text-[var(--navy)]">Submitted Verification Documents</h3>
                {!verification || verification.documents.length === 0 ? (
                  <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs font-semibold text-rose-700">
                    No private verification documents uploaded yet. Approval is blocked until documents exist.
                  </p>
                ) : (
                  <div className="grid gap-2.5">
                    {verification.documents.map((doc) => (
                      <div key={doc.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs">
                        <div className="flex min-w-0 items-center gap-2.5">
                          <FileText className="h-4 w-4 shrink-0 text-[var(--primary-button)]" />
                          <div className="min-w-0">
                            <p className="font-bold text-[var(--navy)]">{doc.kind}</p>
                            <p className="truncate text-slate-500">{doc.fileName} · {Math.max(1, Math.round(doc.sizeBytes / 1024))} KB ({doc.mimeType})</p>
                          </div>
                        </div>
                        <a
                          href={`/api/files/${doc.fileId}`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 rounded-lg bg-[var(--navy)] px-3 py-1.5 font-bold text-white hover:bg-slate-800"
                        >
                          Inspect File <ExternalLink className="h-3 w-3" />
                        </a>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_1px_3px_rgba(0,0,0,0.04)] space-y-3">
                <h3 className="text-sm font-black text-[var(--navy)]">Facility Gallery ({centre?.galleryFileIds.length || 0})</h3>
                {centre && centre.galleryFileIds.length > 0 ? (
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
                    {centre.galleryFileIds.map((fileId) => (
                      <a key={fileId} href={`/api/media/${fileId}`} target="_blank" rel="noreferrer" className="group relative block h-28 overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={`/api/media/${fileId}`} alt="Centre facility" className="h-full w-full object-cover transition group-hover:scale-105" />
                        {centre.coverFileId === fileId ? (
                          <span className="absolute top-2 left-2 rounded-full bg-[var(--primary-button)] px-2 py-0.5 text-[10px] font-bold text-white">Cover</span>
                        ) : null}
                      </a>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-slate-500">No gallery photos uploaded by this centre yet.</p>
                )}
              </section>
            </div>
          )}

          {/* TAB 4: Coaches, Batches & Enrollments */}
          {activeTab === "operations" && (
            <div className="space-y-4">
              <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_1px_3px_rgba(0,0,0,0.04)] space-y-3">
                <h3 className="text-sm font-black text-[var(--navy)]">Instructor Staff ({centre?.instructors.length || 0})</h3>
                {centre && centre.instructors.length > 0 ? (
                  <div className="grid gap-2.5 sm:grid-cols-2 text-xs">
                    {centre.instructors.map((inst) => (
                      <div key={inst.id} className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                        <div className="flex items-center justify-between gap-2">
                          <p className="font-bold text-[var(--navy)]">{inst.name}</p>
                          <TonePill label={inst.active ? "Active" : "Inactive"} tone={toneForGeneric(inst.active ? "ACTIVE" : "CLOSED")} />
                        </div>
                        <p className="text-slate-600">{inst.designation || "Coach"} · {inst.specialization || "Martial Arts"}</p>
                        {inst.experience ? <p className="text-slate-500">Experience: {inst.experience}</p> : null}
                        <p className="text-[11px] text-slate-400">{inst.phone || "—"} · {inst.email || "—"}</p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-slate-500">No instructors added yet.</p>
                )}
              </section>

              <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_1px_3px_rgba(0,0,0,0.04)] space-y-3">
                <h3 className="text-sm font-black text-[var(--navy)]">Training Batches ({data.batches.length})</h3>
                {data.batches.length > 0 ? (
                  <div className="overflow-x-auto rounded-xl border border-slate-200">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 text-[11px] font-bold uppercase text-slate-500">
                        <tr>
                          <th className="px-3 py-2">Batch</th>
                          <th className="px-3 py-2">Schedule &amp; Mode</th>
                          <th className="px-3 py-2">Fees</th>
                          <th className="px-3 py-2">Seats</th>
                          <th className="px-3 py-2">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {data.batches.map((b) => (
                          <tr key={b.id}>
                            <td className="px-3 py-2 font-semibold text-[var(--navy)]">
                              {b.name}
                              <br />
                              <span className="font-normal text-slate-500">{b.discipline} · {b.instructorName}</span>
                            </td>
                            <td className="px-3 py-2 text-slate-600">
                              {b.days.join(", ")} · {b.timeRange}
                              <br />
                              <span className="text-[11px] text-slate-400">{b.trainingMode} · {b.skillLevel} · {b.ageGroup}</span>
                            </td>
                            <td className="px-3 py-2">
                              {formatPaise(b.monthlyFeeMinor)}/mo
                              {b.admissionFeeMinor > 0 ? <div className="text-[11px] text-slate-400">+{formatPaise(b.admissionFeeMinor)} adm.</div> : null}
                            </td>
                            <td className="px-3 py-2 tabular-nums">{b.enrolledCount}/{b.capacity}</td>
                            <td className="px-3 py-2"><TonePill label={b.status} tone={toneForGeneric(b.status)} /></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className="text-xs text-slate-500">No training batches published by this centre yet.</p>
                )}
              </section>

              <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_1px_3px_rgba(0,0,0,0.04)] space-y-3">
                <h3 className="text-sm font-black text-[var(--navy)]">Recent Enrollments ({data.enrollments.length})</h3>
                {data.enrollments.length > 0 ? (
                  <div className="overflow-x-auto rounded-xl border border-slate-200">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 text-[11px] font-bold uppercase text-slate-500">
                        <tr>
                          <th className="px-3 py-2">Member</th>
                          <th className="px-3 py-2">Batch</th>
                          <th className="px-3 py-2">Application</th>
                          <th className="px-3 py-2">Payment</th>
                          <th className="px-3 py-2">Amount</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {data.enrollments.map((e) => (
                          <tr key={e.id}>
                            <td className="px-3 py-2 font-semibold text-[var(--navy)]">{e.memberName}<br /><span className="font-normal text-slate-500">{e.memberEmail}</span></td>
                            <td className="px-3 py-2">{e.batchName}</td>
                            <td className="px-3 py-2"><TonePill label={e.applicationStatus} tone={toneForGeneric(e.applicationStatus)} /></td>
                            <td className="px-3 py-2"><TonePill label={e.paymentStatus} tone={toneForGeneric(e.paymentStatus)} /></td>
                            <td className="px-3 py-2 tabular-nums">{formatPaise(e.amountMinor)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className="text-xs text-slate-500">No student enrollments recorded yet.</p>
                )}
              </section>
            </div>
          )}

          {/* TAB 5: Audit Timeline, Activity Logs & Reviews */}
          {activeTab === "audit" && (
            <div className="space-y-4">
              <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_1px_3px_rgba(0,0,0,0.04)] space-y-3">
                <h3 className="text-sm font-black text-[var(--navy)]">Verification Audit Timeline ({data.history.length})</h3>
                {data.history.length === 0 ? (
                  <p className="text-xs text-slate-500">No verification transitions recorded yet.</p>
                ) : (
                  <div className="space-y-2 text-xs">
                    {data.history.map((item) => (
                      <div key={item.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <TonePill label={item.toStatus.replaceAll("_", " ")} tone={toneForVerification(item.toStatus).tone} />
                          <span className="font-semibold text-[var(--navy)]">by {item.actorName}</span>
                          {item.note ? <span className="text-slate-600">— &ldquo;{item.note}&rdquo;</span> : null}
                        </div>
                        <span className="tabular-nums text-slate-400">{fmtDateTime(item.createdAt)}</span>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_1px_3px_rgba(0,0,0,0.04)] space-y-3">
                <h3 className="text-sm font-black text-[var(--navy)]">Trainee Reviews ({data.reviews.length})</h3>
                {data.reviews.length === 0 ? (
                  <p className="text-xs text-slate-500">No verified trainee reviews yet.</p>
                ) : (
                  <div className="space-y-2.5 text-xs">
                    {data.reviews.map((rev) => (
                      <div key={rev.id} className="rounded-xl border border-slate-200 bg-slate-50/60 p-3">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-[var(--navy)]">{rev.authorName}</span>
                          <span className="font-bold text-amber-600">{rev.rating} ★ · {fmtDate(rev.createdAt)}</span>
                        </div>
                        <p className="mt-1 text-slate-700">{rev.comment}</p>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              {data.auditLogs.length > 0 ? (
                <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_1px_3px_rgba(0,0,0,0.04)] space-y-2">
                  <h3 className="text-sm font-black text-[var(--navy)]">Recent System Audit Logs ({data.auditLogs.length})</h3>
                  <div className="space-y-1.5 text-xs">
                    {data.auditLogs.map((log) => (
                      <div key={log.id} className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-1.5">
                        <span className="font-semibold text-slate-700">{log.action} ({log.resourceType})</span>
                        <span className="tabular-nums text-slate-400">{fmtDateTime(log.createdAt)}</span>
                      </div>
                    ))}
                  </div>
                </section>
              ) : null}
            </div>
          )}
        </div>

        {/* Right column: Sticky Admin Decision Console */}
        <aside className="space-y-5 lg:sticky lg:top-24 h-fit">
          <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_1px_3px_rgba(0,0,0,0.06)] space-y-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Verification Governance</p>
              <h2 className="mt-1 text-lg font-black text-[var(--navy)]">Administrative Decision</h2>
              <p className="mt-1 text-xs text-slate-500">
                Decisions take immediate effect on public centre discovery, send branded notifications/emails, and are permanently logged in the audit trail.
              </p>
            </div>

            {verification?.reviewNote ? (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-950">
                <p className="font-bold">Latest Review Note</p>
                <p className="mt-0.5">{verification.reviewNote}</p>
                {verification.reviewedAt ? (
                  <p className="mt-1 text-[11px] text-amber-800">Reviewed {fmtDateTime(verification.reviewedAt)}</p>
                ) : null}
              </div>
            ) : null}

            <label className="block space-y-1.5">
              <span className="text-xs font-bold text-[var(--navy)]">Administrative Review Note / Instructions</span>
              <textarea
                rows={4}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Enter verification note, requested corrections, rejection reason, or suspension justification..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3 py-2.5 text-xs text-[var(--navy)] focus:border-[var(--primary-button)] focus:bg-white focus:outline-none"
              />
            </label>

            {currentStatus === "CHANGES_REQUESTED" && (
              <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] font-semibold text-amber-900">
                Waiting for the centre to update and resubmit its profile before approval can be granted.
              </p>
            )}
            {currentStatus === "REJECTED" && (
              <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-[11px] font-semibold text-rose-800">
                Rejected applications cannot be approved directly. Reopen for resubmission first so credentials can be re-verified.
              </p>
            )}

            <div className="grid gap-2.5 pt-1">
              {currentStatus === "SUSPENDED" ? (
                <button
                  type="button"
                  disabled={Boolean(pendingAction)}
                  onClick={() =>
                    setConfirmState({
                      action: "REACTIVATE",
                      title: "Reactivate Suspended Centre?",
                      message: "Reactivating restores public discovery and batch operations immediately.",
                      requiresNote: true,
                    })
                  }
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                >
                  <RotateCcw className="h-4 w-4" /> Reactivate Centre
                </button>
              ) : null}

              {currentStatus === "REJECTED" ? (
                <button
                  type="button"
                  disabled={Boolean(pendingAction)}
                  onClick={() =>
                    setConfirmState({
                      action: "REOPEN_REVIEW",
                      title: "Reopen Rejected Application?",
                      message: "Reopening moves the application to Changes Requested and notifies the owner to resubmit.",
                      requiresNote: true,
                    })
                  }
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--navy)] px-4 py-2.5 text-xs font-bold text-white hover:bg-slate-800 disabled:opacity-50"
                >
                  <RotateCcw className="h-4 w-4" /> Reopen for Resubmission
                </button>
              ) : null}

              <button
                type="button"
                disabled={Boolean(pendingAction) || currentStatus === "APPROVED" || currentStatus === "REJECTED" || currentStatus === "CHANGES_REQUESTED"}
                onClick={() =>
                  setConfirmState({
                    action: "APPROVED",
                    title: "Approve & Verify Martial Arts Centre?",
                    message: "This certifies the centre on the Fight D Fear marketplace and enables member applications.",
                    requiresNote: false,
                  })
                }
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-45"
              >
                <CheckCircle2 className="h-4 w-4" /> Approve & Verify Centre
              </button>

              <button
                type="button"
                disabled={Boolean(pendingAction) || currentStatus === "REJECTED"}
                onClick={() =>
                  setConfirmState({
                    action: "CHANGES_REQUESTED",
                    title: "Request Changes from Centre?",
                    message: "The centre owner will receive your instructions and must resubmit before approval.",
                    requiresNote: true,
                  })
                }
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs font-bold text-amber-900 hover:bg-amber-100 disabled:opacity-45"
              >
                <Clock className="h-4 w-4" /> Request Changes
              </button>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  disabled={Boolean(pendingAction) || currentStatus === "REJECTED"}
                  onClick={() =>
                    setConfirmState({
                      action: "REJECTED",
                      title: "Reject Centre Application?",
                      message: "Rejection blocks listing and records your reason in the verification audit trail.",
                      requiresNote: true,
                    })
                  }
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700 hover:bg-rose-100 disabled:opacity-45"
                >
                  <XCircle className="h-4 w-4" /> Reject
                </button>

                <button
                  type="button"
                  disabled={Boolean(pendingAction) || currentStatus === "SUSPENDED"}
                  onClick={() =>
                    setConfirmState({
                      action: "SUSPENDED",
                      title: "Suspend Martial Arts Centre?",
                      message: "Suspension hides the centre from discovery and pauses operational approvals until reactivated.",
                      requiresNote: true,
                    })
                  }
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-rose-300 bg-rose-600 px-3 py-2 text-xs font-bold text-white hover:bg-rose-700 disabled:opacity-45"
                >
                  <ShieldAlert className="h-4 w-4" /> Suspend
                </button>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200/80 bg-white p-4 text-xs space-y-2 shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
            <p className="font-bold text-[var(--navy)]">Recent Reviews ({data.reviews.length})</p>
            {data.reviews.length === 0 ? (
              <p className="text-slate-500">No verified trainee reviews yet.</p>
            ) : (
              data.reviews.slice(0, 4).map((r) => (
                <div key={r.id} className="rounded-xl bg-slate-50 p-2.5">
                  <p className="font-bold text-[var(--navy)]">{r.rating}/5 ★ — {r.authorName}</p>
                  <p className="text-slate-600 mt-0.5">{r.comment}</p>
                </div>
              ))
            )}
          </div>
        </aside>
      </div>

      {/* Confirmation Modal */}
      {confirmState && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4" role="dialog" aria-modal="true" aria-label={confirmState.title}>
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl space-y-4">
            <h3 className="text-lg font-black text-[var(--navy)]">{confirmState.title}</h3>
            <p className="text-xs text-slate-600 leading-relaxed">{confirmState.message}</p>
            {confirmState.requiresNote && note.trim().length < 3 ? (
              <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-900">
                Please enter your decision note above before confirming.
              </p>
            ) : (
              <div className="rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-700">
                <strong>Recorded Note:</strong> {note.trim() || "Verified by Fight D Fear Administration"}
              </div>
            )}
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmState(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={Boolean(pendingAction) || (confirmState.requiresNote && note.trim().length < 3)}
                onClick={() => void executeDecision()}
                className="rounded-xl bg-[var(--primary-button)] px-4 py-2 text-xs font-bold text-white hover:bg-[var(--primary-button-hover)] disabled:opacity-50"
              >
                {pendingAction ? "Saving..." : "Confirm Decision"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export function MartialBatchesAdminClient({ initialData }: { initialData: MartialAdminBatchesData }) {
  const push = useToasts((s) => s.push);
  const [data, setData] = useState(initialData);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<{ message: string; status?: number } | null>(null);
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("ALL");
  const [mode, setMode] = useState("ALL");
  const [page, setPage] = useState(initialData.page || 1);
  const [pageSize, setPageSize] = useState(initialData.pageSize || 15);
  const [actionBatch, setActionBatch] = useState<{ id: string; name: string; nextStatus: "ACTIVE" | "UPCOMING" | "CLOSED" } | null>(null);
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);

  const load = useCallback(
    async (overrides?: { nextPage?: number; nextSize?: number; nextStatus?: string; nextMode?: string; nextQ?: string }) => {
      setLoading(true);
      setError(null);
      try {
        const sp = new URLSearchParams();
        sp.set("page", String(overrides?.nextPage ?? page));
        sp.set("pageSize", String(overrides?.nextSize ?? pageSize));
        sp.set("status", overrides?.nextStatus ?? status);
        sp.set("mode", overrides?.nextMode ?? mode);
        const searchQ = (overrides?.nextQ ?? q).trim();
        if (searchQ) sp.set("q", searchQ);
        const fresh = await api<MartialAdminBatchesData>(`/api/martial-arts/admin/batches?${sp.toString()}`);
        setData(fresh);
        setPage(fresh.page);
        setPageSize(fresh.pageSize);
      } catch (err) {
        setError(normalizeError(err));
      } finally {
        setLoading(false);
      }
    },
    [mode, page, pageSize, q, status],
  );

  async function submitStatusOverride() {
    if (!actionBatch || reason.trim().length < 3 || saving) return;
    setSaving(true);
    try {
      await api(`/api/martial-arts/admin/batches/${actionBatch.id}/status`, {
        method: "POST",
        body: JSON.stringify({ status: actionBatch.nextStatus, reason: reason.trim() }),
      });
      push(`Batch "${actionBatch.name}" updated to ${actionBatch.nextStatus}.`, "ok");
      setActionBatch(null);
      setReason("");
      await load();
    } catch (err) {
      push(err instanceof Error ? err.message : "Could not update batch status.", "err");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-5">
      <AdminOpsHeader
        section="Martial Arts"
        pageTitle="Programs & Batches"
        title="Training Programs & Batches Oversight"
        subtitle="Inspect seat capacity, fee snapshots, instructor assignments, and enforce administrative closures when required."
        actions={<RefreshActionButton loading={loading} onClick={() => void load()} />}
      />

      <StaleDataAlert error={error} onRetry={() => void load()} onDismiss={() => setError(null)} />

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void load({ nextPage: 1 });
        }}
        className="rounded-2xl border border-slate-200/80 bg-white p-4 grid gap-3 sm:grid-cols-[1.5fr_1fr_1fr_auto]"
      >
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search centre, batch, discipline..."
          aria-label="Search batches"
          className="rounded-xl border border-slate-200 bg-slate-50/50 px-3 py-2 text-xs text-[var(--navy)]"
        />
        <select
          aria-label="Filter batch status"
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            void load({ nextStatus: e.target.value, nextPage: 1 });
          }}
          className="rounded-xl border border-slate-200 bg-slate-50/50 px-3 py-2 text-xs text-[var(--navy)]"
        >
          <option value="ALL">All Statuses</option>
          <option value="ACTIVE">Active</option>
          <option value="UPCOMING">Upcoming</option>
          <option value="FULL">Full</option>
          <option value="CLOSED">Closed</option>
        </select>
        <select
          aria-label="Filter training mode"
          value={mode}
          onChange={(e) => {
            setMode(e.target.value);
            void load({ nextMode: e.target.value, nextPage: 1 });
          }}
          className="rounded-xl border border-slate-200 bg-slate-50/50 px-3 py-2 text-xs text-[var(--navy)]"
        >
          <option value="ALL">All Modes</option>
          <option value="OFFLINE">Offline — At Centre</option>
          <option value="ONLINE">Online — Live Virtual</option>
        </select>
        <button type="submit" className="rounded-xl bg-[var(--navy)] px-4 py-2 text-xs font-bold text-white hover:bg-slate-800">
          Filter
        </button>
      </form>

      <div className="rounded-2xl border border-slate-200/80 bg-white shadow-[0_1px_3px_rgba(0,0,0,0.04)] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs min-w-[820px]">
            <thead className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-bold uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Centre & Discipline</th>
                <th className="px-4 py-3">Batch & Coach</th>
                <th className="px-4 py-3">Schedule & Mode</th>
                <th className="px-4 py-3">Fees</th>
                <th className="px-4 py-3">Capacity</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Governance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.items.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-6 py-10 text-center text-sm text-slate-500">
                    No batches match these filters.
                  </td>
                </tr>
              ) : (
                data.items.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50/60">
                    <td className="px-4 py-3">
                      <Link href={`/admin/martial-centre/${row.centreOwnerId}`} className="font-bold text-[var(--navy)] hover:text-[var(--primary-button)]">
                        {row.centreName}
                      </Link>
                      <p className="text-slate-500">{row.city} · {row.discipline}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-bold text-[var(--navy)]">{row.name}</p>
                      <p className="text-slate-500">{row.instructorName} · {row.ageGroup}</p>
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      <p>{row.days.join(", ")}</p>
                      <p>{row.timeRange} · {row.trainingMode}</p>
                    </td>
                    <td className="px-4 py-3 tabular-nums">
                      <p className="font-bold text-[var(--navy)]">{formatPaise(row.monthlyFeeMinor)}/mo</p>
                      <p className="text-slate-500">Adm: {formatPaise(row.admissionFeeMinor)}</p>
                    </td>
                    <td className="px-4 py-3 tabular-nums">
                      <span className="font-bold text-[var(--navy)]">{row.heldSeats}</span> / {row.capacity}
                      <p className="text-slate-400">{row.seatsRemaining} open</p>
                    </td>
                    <td className="px-4 py-3"><TonePill label={row.status} tone={toneForGeneric(row.status)} /></td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      {row.status === "CLOSED" ? (
                        <button
                          type="button"
                          onClick={() => {
                            setReason("");
                            setActionBatch({ id: row.id, name: row.name, nextStatus: "ACTIVE" });
                          }}
                          className="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 font-bold text-emerald-700 hover:bg-emerald-100"
                        >
                          Reopen Batch
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setReason("");
                            setActionBatch({ id: row.id, name: row.name, nextStatus: "CLOSED" });
                          }}
                          className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 font-bold text-rose-700 hover:bg-rose-100"
                        >
                          Close Batch
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <AdminPaginationBar
          page={data.page}
          pageSize={data.pageSize}
          total={data.total}
          pageCount={data.pageCount}
          loading={loading}
          onPageChange={(nextPage) => void load({ nextPage })}
          onPageSizeChange={(nextSize) => void load({ nextPage: 1, nextSize })}
        />
      </div>

      {actionBatch && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4" role="dialog" aria-modal="true" aria-label="Update batch status">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 space-y-4 shadow-2xl">
            <h3 className="text-base font-black text-[var(--navy)]">
              {actionBatch.nextStatus === "CLOSED" ? "Close Training Batch?" : "Reopen Training Batch?"}
            </h3>
            <p className="text-xs text-slate-600">
              Batch: <strong>{actionBatch.name}</strong>. Enter an audit reason to notify the centre owner.
            </p>
            <textarea
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Administrative reason (min 3 characters)..."
              className="w-full rounded-xl border border-slate-200 p-2.5 text-xs"
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setActionBatch(null)} className="rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-bold">
                Cancel
              </button>
              <button
                type="button"
                disabled={saving || reason.trim().length < 3}
                onClick={() => void submitStatusOverride()}
                className="rounded-xl bg-[var(--primary-button)] px-4 py-2 text-xs font-bold text-white disabled:opacity-50"
              >
                {saving ? "Saving..." : "Confirm Update"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export function MartialAttendanceAdminClient({ initialData }: { initialData: MartialAdminAttendanceData }) {
  const [data, setData] = useState(initialData);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<{ message: string; status?: number } | null>(null);
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("ALL");
  const [method, setMethod] = useState("ALL");
  const [page, setPage] = useState(initialData.page || 1);
  const [pageSize, setPageSize] = useState(initialData.pageSize || 15);

  const load = useCallback(
    async (overrides?: { nextPage?: number; nextSize?: number; nextStatus?: string; nextMethod?: string; nextQ?: string }) => {
      setLoading(true);
      setError(null);
      try {
        const sp = new URLSearchParams();
        sp.set("page", String(overrides?.nextPage ?? page));
        sp.set("pageSize", String(overrides?.nextSize ?? pageSize));
        sp.set("status", overrides?.nextStatus ?? status);
        sp.set("method", overrides?.nextMethod ?? method);
        const searchQ = (overrides?.nextQ ?? q).trim();
        if (searchQ) sp.set("q", searchQ);
        const fresh = await api<MartialAdminAttendanceData>(`/api/martial-arts/admin/attendance?${sp.toString()}`);
        setData(fresh);
        setPage(fresh.page);
        setPageSize(fresh.pageSize);
      } catch (err) {
        setError(normalizeError(err));
      } finally {
        setLoading(false);
      }
    },
    [method, page, pageSize, q, status],
  );

  return (
    <div className="space-y-5">
      <AdminOpsHeader
        section="Martial Arts"
        pageTitle="Attendance Oversight"
        title="Attendance Marks, QR Sessions & Audit Trail"
        subtitle="Audit recorded trainee attendance logs, active check-in QR tokens, and instructor attendance modifications."
        actions={<RefreshActionButton loading={loading} onClick={() => void load()} />}
      />

      <StaleDataAlert error={error} onRetry={() => void load()} onDismiss={() => setError(null)} />

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void load({ nextPage: 1 });
        }}
        className="rounded-2xl border border-slate-200/80 bg-white p-4 grid gap-3 sm:grid-cols-[1.5fr_1fr_1fr_auto]"
      >
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search student, centre, batch..."
          aria-label="Search attendance"
          className="rounded-xl border border-slate-200 bg-slate-50/50 px-3 py-2 text-xs text-[var(--navy)]"
        />
        <select
          aria-label="Filter attendance status"
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            void load({ nextStatus: e.target.value, nextPage: 1 });
          }}
          className="rounded-xl border border-slate-200 bg-slate-50/50 px-3 py-2 text-xs text-[var(--navy)]"
        >
          <option value="ALL">All Statuses</option>
          <option value="PRESENT">Present</option>
          <option value="LATE">Late</option>
          <option value="ABSENT">Absent</option>
          <option value="EXCUSED">Excused</option>
        </select>
        <select
          aria-label="Filter check-in method"
          value={method}
          onChange={(e) => {
            setMethod(e.target.value);
            void load({ nextMethod: e.target.value, nextPage: 1 });
          }}
          className="rounded-xl border border-slate-200 bg-slate-50/50 px-3 py-2 text-xs text-[var(--navy)]"
        >
          <option value="ALL">All Methods</option>
          <option value="MANUAL">Manual Roll Call</option>
          <option value="QR">QR Token Check-In</option>
        </select>
        <button type="submit" className="rounded-xl bg-[var(--navy)] px-4 py-2 text-xs font-bold text-white">
          Filter
        </button>
      </form>

      <div className="rounded-2xl border border-slate-200/80 bg-white shadow-[0_1px_3px_rgba(0,0,0,0.04)] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs min-w-[740px]">
            <thead className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-bold uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Trainee</th>
                <th className="px-4 py-3">Centre & Batch</th>
                <th className="px-4 py-3">Method</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.marks.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-10 text-center text-sm text-slate-500">
                    No attendance marks match these filters.
                  </td>
                </tr>
              ) : (
                data.marks.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50/60">
                    <td className="px-4 py-3 font-mono font-semibold text-[var(--navy)]">{row.occurrenceDate}</td>
                    <td className="px-4 py-3">
                      <p className="font-bold text-[var(--navy)]">{row.memberName}</p>
                      <p className="text-slate-500">{row.memberEmail}</p>
                    </td>
                    <td className="px-4 py-3">
                      <Link href={`/admin/martial-centre/${row.centreOwnerId}`} className="font-semibold text-[var(--navy)] hover:text-[var(--primary-button)]">
                        {row.centreName}
                      </Link>
                      <p className="text-slate-500">{row.batchName} ({row.discipline})</p>
                    </td>
                    <td className="px-4 py-3">
                      <TonePill label={row.method === "QR" || row.method === "QR_CODE" ? "QR Check-In" : "Manual"} tone={row.method === "QR" || row.method === "QR_CODE" ? "info" : "neutral"} />
                    </td>
                    <td className="px-4 py-3"><TonePill label={row.status} tone={toneForGeneric(row.status)} /></td>
                    <td className="px-4 py-3 text-slate-500">{row.notes || "—"}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <AdminPaginationBar
          page={data.page}
          pageSize={data.pageSize}
          total={data.total}
          pageCount={data.pageCount}
          loading={loading}
          onPageChange={(nextPage) => void load({ nextPage })}
          onPageSizeChange={(nextSize) => void load({ nextPage: 1, nextSize })}
        />
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <section className="rounded-2xl border border-slate-200/80 bg-white p-5 space-y-3">
          <div className="flex items-center gap-2">
            <QrCode className="h-4 w-4 text-[var(--primary-button)]" />
            <h2 className="text-sm font-black text-[var(--navy)]">Recent Check-In QR Sessions</h2>
          </div>
          {data.qrSessions.length === 0 ? (
            <p className="text-xs text-slate-500">No QR sessions created yet.</p>
          ) : (
            <div className="divide-y divide-slate-100 text-xs">
              {data.qrSessions.map((s) => (
                <div key={s.id} className="py-2 flex items-center justify-between gap-2">
                  <div>
                    <p className="font-bold text-[var(--navy)]">{s.centreName} · {s.batchName}</p>
                    <p className="text-slate-500">{s.occurrenceDate} · Expires {fmtDateTime(s.expiresAt)}</p>
                  </div>
                  <TonePill label={s.active ? "Active" : s.revokedAt ? "Revoked" : "Expired"} tone={s.active ? "success" : "neutral"} />
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="rounded-2xl border border-slate-200/80 bg-white p-5 space-y-3">
          <h2 className="text-sm font-black text-[var(--navy)]">Attendance Modification Audit Trail</h2>
          {data.audits.length === 0 ? (
            <p className="text-xs text-slate-500">No attendance audits logged yet.</p>
          ) : (
            <div className="divide-y divide-slate-100 text-xs">
              {data.audits.map((a) => (
                <div key={a.id} className="py-2 flex items-center justify-between gap-2">
                  <div>
                    <p className="font-bold text-[var(--navy)]">{a.memberName} ({a.occurrenceDate})</p>
                    <p className="text-slate-500">{a.fromStatus || "NEW"} → {a.toStatus} by {a.actorName} ({a.batchName})</p>
                  </div>
                  <span className="text-slate-400 tabular-nums">{fmtDateTime(a.createdAt)}</span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

export function MartialGradingAdminClient({ initialData }: { initialData: MartialAdminGradingData }) {
  const [data, setData] = useState(initialData);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<{ message: string; status?: number } | null>(null);
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("ALL");
  const [page, setPage] = useState(initialData.page || 1);
  const [pageSize, setPageSize] = useState(initialData.pageSize || 15);

  const load = useCallback(
    async (overrides?: { nextPage?: number; nextSize?: number; nextStatus?: string; nextQ?: string }) => {
      setLoading(true);
      setError(null);
      try {
        const sp = new URLSearchParams();
        sp.set("page", String(overrides?.nextPage ?? page));
        sp.set("pageSize", String(overrides?.nextSize ?? pageSize));
        sp.set("status", overrides?.nextStatus ?? status);
        const searchQ = (overrides?.nextQ ?? q).trim();
        if (searchQ) sp.set("q", searchQ);
        const fresh = await api<MartialAdminGradingData>(`/api/martial-arts/admin/grading?${sp.toString()}`);
        setData(fresh);
        setPage(fresh.page);
        setPageSize(fresh.pageSize);
      } catch (err) {
        setError(normalizeError(err));
      } finally {
        setLoading(false);
      }
    },
    [page, pageSize, q, status],
  );

  return (
    <div className="space-y-5">
      <AdminOpsHeader
        section="Martial Arts"
        pageTitle="Belt Grading & Certificates"
        title="Assessments, Rank Promotions & Certificates"
        subtitle={`Review graded belt assessments and verify issued rank PDF certificates (${data.totalCertificates} issued platform-wide).`}
        actions={<RefreshActionButton loading={loading} onClick={() => void load()} />}
      />

      <StaleDataAlert error={error} onRetry={() => void load()} onDismiss={() => setError(null)} />

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void load({ nextPage: 1 });
        }}
        className="rounded-2xl border border-slate-200/80 bg-white p-4 grid gap-3 sm:grid-cols-[1.6fr_1fr_auto]"
      >
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search student, centre, rank, certificate ref..."
          aria-label="Search assessments"
          className="rounded-xl border border-slate-200 bg-slate-50/50 px-3 py-2 text-xs text-[var(--navy)]"
        />
        <select
          aria-label="Filter exam status"
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            void load({ nextStatus: e.target.value, nextPage: 1 });
          }}
          className="rounded-xl border border-slate-200 bg-slate-50/50 px-3 py-2 text-xs text-[var(--navy)]"
        >
          <option value="ALL">All Statuses</option>
          <option value="SCHEDULED">Scheduled</option>
          <option value="SCORED">Scored (Eligible)</option>
          <option value="PROMOTED">Promoted</option>
          <option value="FAILED">Not Promoted (&lt;60%)</option>
        </select>
        <button type="submit" className="rounded-xl bg-[var(--navy)] px-4 py-2 text-xs font-bold text-white">
          Filter
        </button>
      </form>

      <div className="rounded-2xl border border-slate-200/80 bg-white shadow-[0_1px_3px_rgba(0,0,0,0.04)] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs min-w-[780px]">
            <thead className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-bold uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Centre & Examiner</th>
                <th className="px-4 py-3">Student</th>
                <th className="px-4 py-3">Rank Progression</th>
                <th className="px-4 py-3">Exam Date & Score</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Certificate PDF</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.items.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-10 text-center text-sm text-slate-500">
                    No belt grading assessments recorded yet.
                  </td>
                </tr>
              ) : (
                data.items.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50/60">
                    <td className="px-4 py-3">
                      <Link href={`/admin/martial-centre/${row.centreOwnerId}`} className="font-bold text-[var(--navy)] hover:text-[var(--primary-button)]">
                        {row.centreName}
                      </Link>
                      <p className="text-slate-500">Examiner: {row.examinerName}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-bold text-[var(--navy)]">{row.studentName}</p>
                      <p className="text-slate-500">{row.discipline}</p>
                    </td>
                    <td className="px-4 py-3 font-semibold text-[var(--navy)]">
                      {row.currentRank} → {row.targetRank}
                    </td>
                    <td className="px-4 py-3 tabular-nums">
                      <p>{row.examDate}</p>
                      <p className="font-bold text-[var(--navy)]">{row.overallScore !== null ? `${row.overallScore}%` : "Pending scoring"}</p>
                    </td>
                    <td className="px-4 py-3"><TonePill label={row.status} tone={toneForGeneric(row.status)} /></td>
                    <td className="px-4 py-3 text-right">
                      {row.certificate?.fileId ? (
                        <a
                          href={`/api/files/${row.certificate.fileId}`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 rounded-lg bg-[var(--rose-soft)] border border-[var(--rose-border)] px-2.5 py-1 font-bold text-[var(--primary-button)] hover:bg-rose-100"
                        >
                          {row.certificate.reference} ↗
                        </a>
                      ) : row.certificate ? (
                        <span className="font-mono font-bold text-[var(--navy)]">{row.certificate.reference}</span>
                      ) : (
                        <span className="text-slate-400">Not issued</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <AdminPaginationBar
          page={data.page}
          pageSize={data.pageSize}
          total={data.total}
          pageCount={data.pageCount}
          loading={loading}
          onPageChange={(nextPage) => void load({ nextPage })}
          onPageSizeChange={(nextSize) => void load({ nextPage: 1, nextSize })}
        />
      </div>
    </div>
  );
}

export function MartialEnrollmentsAdminClient({ initialData }: { initialData: MartialAdminEnrollmentsData }) {
  const [data, setData] = useState(initialData);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<{ message: string; status?: number } | null>(null);
  const [q, setQ] = useState("");
  const [appStatus, setAppStatus] = useState("ALL");
  const [enrStatus, setEnrStatus] = useState("ALL");
  const [page, setPage] = useState(initialData.page || 1);
  const [pageSize, setPageSize] = useState(initialData.pageSize || 15);

  const load = useCallback(
    async (overrides?: { nextPage?: number; nextSize?: number; nextApp?: string; nextEnr?: string; nextQ?: string }) => {
      setLoading(true);
      setError(null);
      try {
        const sp = new URLSearchParams();
        sp.set("page", String(overrides?.nextPage ?? page));
        sp.set("pageSize", String(overrides?.nextSize ?? pageSize));
        sp.set("applicationStatus", overrides?.nextApp ?? appStatus);
        sp.set("enrollmentStatus", overrides?.nextEnr ?? enrStatus);
        const searchQ = (overrides?.nextQ ?? q).trim();
        if (searchQ) sp.set("q", searchQ);
        const fresh = await api<MartialAdminEnrollmentsData>(`/api/martial-arts/admin/enrollments?${sp.toString()}`);
        setData(fresh);
        setPage(fresh.page);
        setPageSize(fresh.pageSize);
      } catch (err) {
        setError(normalizeError(err));
      } finally {
        setLoading(false);
      }
    },
    [appStatus, enrStatus, page, pageSize, q],
  );

  return (
    <div className="space-y-5">
      <AdminOpsHeader
        section="Martial Arts"
        pageTitle="Student Enrollments"
        title="Martial Arts Student Enrollments"
        subtitle="Audit member applications, centre approval decisions, sandbox fee totals, and immutable commission snapshots."
        actions={<RefreshActionButton loading={loading} onClick={() => void load()} />}
      />

      <StaleDataAlert error={error} onRetry={() => void load()} onDismiss={() => setError(null)} />

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void load({ nextPage: 1 });
        }}
        className="rounded-2xl border border-slate-200/80 bg-white p-4 grid gap-3 sm:grid-cols-[1.5fr_1fr_1fr_auto]"
      >
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search ref, member, centre, batch..."
          aria-label="Search enrollments"
          className="rounded-xl border border-slate-200 bg-slate-50/50 px-3 py-2 text-xs text-[var(--navy)]"
        />
        <select
          aria-label="Filter application status"
          value={appStatus}
          onChange={(e) => {
            setAppStatus(e.target.value);
            void load({ nextApp: e.target.value, nextPage: 1 });
          }}
          className="rounded-xl border border-slate-200 bg-slate-50/50 px-3 py-2 text-xs text-[var(--navy)]"
        >
          <option value="ALL">All Applications</option>
          <option value="PENDING_REVIEW">Pending Review</option>
          <option value="APPROVED">Approved</option>
          <option value="REJECTED">Rejected</option>
          <option value="WITHDRAWN">Withdrawn</option>
        </select>
        <select
          aria-label="Filter enrollment status"
          value={enrStatus}
          onChange={(e) => {
            setEnrStatus(e.target.value);
            void load({ nextEnr: e.target.value, nextPage: 1 });
          }}
          className="rounded-xl border border-slate-200 bg-slate-50/50 px-3 py-2 text-xs text-[var(--navy)]"
        >
          <option value="ALL">All Enrollments</option>
          <option value="PENDING_PAYMENT">Awaiting Payment</option>
          <option value="CONFIRMED">Confirmed</option>
          <option value="IN_PROGRESS">In Progress</option>
          <option value="COMPLETED">Completed</option>
          <option value="REJECTED">Rejected</option>
          <option value="CANCELLED">Cancelled / Withdrawn</option>
        </select>
        <button type="submit" className="rounded-xl bg-[var(--navy)] px-4 py-2 text-xs font-bold text-white">
          Filter
        </button>
      </form>

      <div className="rounded-2xl border border-slate-200/80 bg-white shadow-[0_1px_3px_rgba(0,0,0,0.04)] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs min-w-[820px]">
            <thead className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-bold uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Member & Ref</th>
                <th className="px-4 py-3">Centre & Batch</th>
                <th className="px-4 py-3">Application</th>
                <th className="px-4 py-3">Enrollment</th>
                <th className="px-4 py-3">Payment & Commission Snapshot</th>
                <th className="px-4 py-3">Applied</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.items.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-10 text-center text-sm text-slate-500">
                    No enrollments match these filters.
                  </td>
                </tr>
              ) : (
                data.items.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50/60">
                    <td className="px-4 py-3">
                      <p className="font-bold text-[var(--navy)]">{row.memberName}</p>
                      <p className="text-slate-500">{row.memberEmail}</p>
                      {row.reference ? <p className="font-mono text-[11px] text-slate-400">{row.reference}</p> : null}
                    </td>
                    <td className="px-4 py-3">
                      <Link href={`/admin/martial-centre/${row.centreOwnerId}`} className="font-bold text-[var(--navy)] hover:text-[var(--primary-button)]">
                        {row.centreName}
                      </Link>
                      <p className="text-slate-500">{row.batchName} ({row.discipline})</p>
                      {row.currentRank ? <p className="text-[11px] text-emerald-700 font-semibold">Rank: {row.currentRank}</p> : null}
                    </td>
                    <td className="px-4 py-3"><TonePill label={row.applicationStatus.replaceAll("_", " ")} tone={toneForGeneric(row.applicationStatus)} /></td>
                    <td className="px-4 py-3"><TonePill label={row.enrollmentStatus.replaceAll("_", " ")} tone={toneForGeneric(row.enrollmentStatus)} /></td>
                    <td className="px-4 py-3 tabular-nums">
                      <div className="flex items-center gap-2">
                        <TonePill label={row.paymentStatus} tone={toneForGeneric(row.paymentStatus)} />
                        <span className="font-bold text-[var(--navy)]">{row.trial ? "Free Trial" : formatPaise(row.amountMinor)}</span>
                      </div>
                      {row.commissionMinor !== null ? (
                        <p className="mt-1 text-[11px] text-slate-500">
                          Fee ({((row.commissionRateBps ?? 1000) / 100).toFixed(2)}%): {formatPaise(row.commissionMinor)} · Centre: {formatPaise(row.centreShareMinor || 0)}
                        </p>
                      ) : null}
                    </td>
                    <td className="px-4 py-3 text-slate-500 tabular-nums">{fmtDate(row.createdAt)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <AdminPaginationBar
          page={data.page}
          pageSize={data.pageSize}
          total={data.total}
          pageCount={data.pageCount}
          loading={loading}
          onPageChange={(nextPage) => void load({ nextPage })}
          onPageSizeChange={(nextSize) => void load({ nextPage: 1, nextSize })}
        />
      </div>
    </div>
  );
}

export function MartialComplaintsAdminClient({ initialData }: { initialData: MartialAdminComplaintsData }) {
  const push = useToasts((s) => s.push);
  const [data, setData] = useState(initialData);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<{ message: string; status?: number } | null>(null);
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("ALL");
  const [page, setPage] = useState(initialData.page || 1);
  const [pageSize, setPageSize] = useState(initialData.pageSize || 15);
  const [selected, setSelected] = useState<MartialAdminComplaintsData["items"][number] | null>(null);
  const [nextStatus, setNextStatus] = useState<"OPEN" | "IN_PROGRESS" | "RESOLVED" | "CLOSED">("RESOLVED");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);

  const load = useCallback(
    async (overrides?: { nextPage?: number; nextSize?: number; nextStatus?: string; nextQ?: string }) => {
      setLoading(true);
      setError(null);
      try {
        const sp = new URLSearchParams();
        sp.set("page", String(overrides?.nextPage ?? page));
        sp.set("pageSize", String(overrides?.nextSize ?? pageSize));
        sp.set("status", overrides?.nextStatus ?? status);
        const searchQ = (overrides?.nextQ ?? q).trim();
        if (searchQ) sp.set("q", searchQ);
        const fresh = await api<MartialAdminComplaintsData>(`/api/martial-arts/admin/complaints?${sp.toString()}`);
        setData(fresh);
        setPage(fresh.page);
        setPageSize(fresh.pageSize);
      } catch (err) {
        setError(normalizeError(err));
      } finally {
        setLoading(false);
      }
    },
    [page, pageSize, q, status],
  );

  async function saveResolution(e: React.FormEvent) {
    e.preventDefault();
    if (!selected || saving) return;
    setSaving(true);
    try {
      await api(`/api/martial-arts/admin/complaints/${selected.id}`, {
        method: "POST",
        body: JSON.stringify({ status: nextStatus, note: note.trim() || undefined }),
      });
      push("Complaint ticket updated and member notified.", "ok");
      setSelected(null);
      setNote("");
      await load();
    } catch (err) {
      push(err instanceof Error ? err.message : "Could not update complaint.", "err");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-5">
      <AdminOpsHeader
        section="Martial Arts"
        pageTitle="Safety & Quality Complaints"
        title="Member Complaints & Dispute Resolution"
        subtitle={`Review trainee reports involving Martial Arts centres, training safety, or enrollment disputes (${data.openCount} active).`}
        actions={<RefreshActionButton loading={loading} onClick={() => void load()} />}
      />

      <StaleDataAlert error={error} onRetry={() => void load()} onDismiss={() => setError(null)} />

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void load({ nextPage: 1 });
        }}
        className="rounded-2xl border border-slate-200/80 bg-white p-4 grid gap-3 sm:grid-cols-[1.6fr_1fr_auto]"
      >
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search subject, member, description..."
          aria-label="Search complaints"
          className="rounded-xl border border-slate-200 bg-slate-50/50 px-3 py-2 text-xs text-[var(--navy)]"
        />
        <select
          aria-label="Filter complaint status"
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            void load({ nextStatus: e.target.value, nextPage: 1 });
          }}
          className="rounded-xl border border-slate-200 bg-slate-50/50 px-3 py-2 text-xs text-[var(--navy)]"
        >
          <option value="ALL">All Statuses</option>
          <option value="OPEN">Open</option>
          <option value="IN_PROGRESS">In Progress</option>
          <option value="RESOLVED">Resolved</option>
          <option value="CLOSED">Closed</option>
        </select>
        <button type="submit" className="rounded-xl bg-[var(--navy)] px-4 py-2 text-xs font-bold text-white">
          Filter
        </button>
      </form>

      <div className="rounded-2xl border border-slate-200/80 bg-white shadow-[0_1px_3px_rgba(0,0,0,0.04)] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs min-w-[740px]">
            <thead className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-bold uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Complaint Subject & Context</th>
                <th className="px-4 py-3">Member</th>
                <th className="px-4 py-3">Centre / Reference</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Submitted</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.items.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-10 text-center text-sm text-slate-500">
                    No Martial Arts complaints submitted.
                  </td>
                </tr>
              ) : (
                data.items.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/60">
                    <td className="px-4 py-3 max-w-xs">
                      <p className="font-bold text-[var(--navy)]">{item.subject}</p>
                      <p className="mt-0.5 text-slate-600 line-clamp-2">{item.description}</p>
                      {item.resolutionNote ? <p className="mt-1 text-emerald-700 font-semibold">Resolution: {item.resolutionNote}</p> : null}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-bold text-[var(--navy)]">{item.memberName}</p>
                      <p className="text-slate-500">{item.memberEmail}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-[var(--navy)]">{item.centreName || "General Platform"}</p>
                      {item.reference ? <p className="font-mono text-[11px] text-slate-400">{item.reference}</p> : null}
                    </td>
                    <td className="px-4 py-3"><TonePill label={item.status.replaceAll("_", " ")} tone={toneForGeneric(item.status)} /></td>
                    <td className="px-4 py-3 text-slate-500 tabular-nums">{fmtDate(item.createdAt)}</td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => {
                          setSelected(item);
                          setNextStatus((item.status === "RESOLVED" || item.status === "CLOSED" ? item.status : "RESOLVED") as "OPEN" | "IN_PROGRESS" | "RESOLVED" | "CLOSED");
                          setNote(item.resolutionNote || "");
                        }}
                        className="rounded-xl bg-[var(--primary-button)] px-3 py-1.5 font-bold text-white hover:bg-[var(--primary-button-hover)]"
                      >
                        Resolve / Update
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <AdminPaginationBar
          page={data.page}
          pageSize={data.pageSize}
          total={data.total}
          pageCount={data.pageCount}
          loading={loading}
          onPageChange={(nextPage) => void load({ nextPage })}
          onPageSizeChange={(nextSize) => void load({ nextPage: 1, nextSize })}
        />
      </div>

      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4" role="dialog" aria-modal="true" aria-label="Resolve Martial Arts complaint">
          <form onSubmit={(e) => void saveResolution(e)} className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 space-y-4 shadow-2xl">
            <h3 className="text-lg font-black text-[var(--navy)]">{selected.subject}</h3>
            <p className="text-xs text-slate-600 rounded-xl bg-slate-50 p-3">{selected.description}</p>
            <label className="block space-y-1">
              <span className="text-xs font-bold text-[var(--navy)]">Resolution Status</span>
              <select
                value={nextStatus}
                onChange={(e) => setNextStatus(e.target.value as "OPEN" | "IN_PROGRESS" | "RESOLVED" | "CLOSED")}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-[var(--navy)]"
              >
                <option value="OPEN">Open</option>
                <option value="IN_PROGRESS">In Progress</option>
                <option value="RESOLVED">Resolved</option>
                <option value="CLOSED">Closed</option>
              </select>
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-bold text-[var(--navy)]">Resolution Summary (visible to member)</span>
              <textarea
                rows={3}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Explain action taken with the centre or trainee..."
                className="w-full rounded-xl border border-slate-200 p-2.5 text-xs"
              />
            </label>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setSelected(null)} className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold">
                Cancel
              </button>
              <button type="submit" disabled={saving} className="rounded-xl bg-[var(--primary-button)] px-4 py-2 text-xs font-bold text-white disabled:opacity-50">
                {saving ? "Saving..." : "Save Resolution"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
