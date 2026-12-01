"use client";

import Link from "next/link";
import { useState, useMemo } from "react";
import {
  Search,
  Filter,
  RefreshCw,
  Clock,
  CheckCircle2,
  AlertCircle,
  XCircle,
  ShieldAlert,
  FileText,
  Calendar,
  ChevronRight,
  ExternalLink,
  ChevronDown,
  X,
  SlidersHorizontal,
} from "lucide-react";
import { formatWhen } from "@/lib/time";
import { mergeTrainerProfile } from "@/lib/fitness-profile";

interface TrainerQueueItem {
  id: string;
  userId: string;
  status: string;
  submittedAt: Date | string | null;
  updatedAt: Date | string;
  reviewNote: string | null;
  user: {
    id: string;
    name: string;
    email: string;
    phone: string | null;
    isDemo: boolean;
    trainerProfile?: {
      specializations: string;
      certifications: string;
      experienceYears: number;
      city: string;
      professionalData?: unknown;
    } | null;
  };
  documents: Array<{
    id: string;
    kind: string;
    file: {
      id: string;
      fileName: string;
      sizeBytes?: number;
      mimeType: string;
    };
  }>;
}

interface TrainerQueueProps {
  initialRows: TrainerQueueItem[];
  currentStatus?: string;
  summaryCounts: {
    pending: number;
    approved: number;
    changesRequested: number;
    rejected: number;
    suspended: number;
    total: number;
  };
}

export function TrainerVerificationQueueClient({
  initialRows,
  currentStatus = "PENDING_REVIEW",
  summaryCounts,
}: TrainerQueueProps) {
  const [rows, setRows] = useState(initialRows);
  const [searchQuery, setSearchQuery] = useState("");
  const [specializationFilter, setSpecializationFilter] = useState("ALL");
  const [experienceFilter, setExperienceFilter] = useState("ALL");
  const [sortBy, setSortBy] = useState<"newest" | "oldest" | "name" | "experience">("newest");
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Extract unique specializations for filter dropdown
  const availableSpecializations = useMemo(() => {
    const set = new Set<string>();
    for (const r of rows) {
      const prof = r.user.trainerProfile;
      const pData = prof?.professionalData ? mergeTrainerProfile(prof.professionalData) : null;
      const primary = pData?.categories?.primary || prof?.specializations;
      if (primary) set.add(primary);
    }
    return Array.from(set);
  }, [rows]);

  // Filter & sort rows
  const filteredRows = useMemo(() => {
    return rows
      .filter((row) => {
        const prof = row.user.trainerProfile;
        const pData = prof?.professionalData ? mergeTrainerProfile(prof.professionalData) : null;
        const name = (row.user.name || "").toLowerCase();
        const email = (row.user.email || "").toLowerCase();
        const designation = (pData?.identity?.designation || "").toLowerCase();
        const spec = (pData?.categories?.primary || prof?.specializations || "").toLowerCase();
        const exp = pData?.identity?.experienceYears ?? prof?.experienceYears ?? 0;

        // Search match
        const q = searchQuery.toLowerCase().trim();
        if (q) {
          const match =
            name.includes(q) ||
            email.includes(q) ||
            designation.includes(q) ||
            spec.includes(q);
          if (!match) return false;
        }

        // Specialization filter
        if (specializationFilter !== "ALL") {
          const rowSpec = pData?.categories?.primary || prof?.specializations || "";
          if (rowSpec !== specializationFilter) return false;
        }

        // Experience filter
        if (experienceFilter === "0-2" && (exp < 0 || exp > 2)) return false;
        if (experienceFilter === "3-5" && (exp < 3 || exp > 5)) return false;
        if (experienceFilter === "6+" && exp < 6) return false;

        return true;
      })
      .sort((a, b) => {
        if (sortBy === "newest") {
          return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
        }
        if (sortBy === "oldest") {
          return new Date(a.updatedAt).getTime() - new Date(b.updatedAt).getTime();
        }
        if (sortBy === "name") {
          return (a.user.name || "").localeCompare(b.user.name || "");
        }
        if (sortBy === "experience") {
          const expA = a.user.trainerProfile?.experienceYears ?? 0;
          const expB = b.user.trainerProfile?.experienceYears ?? 0;
          return expB - expA;
        }
        return 0;
      });
  }, [rows, searchQuery, specializationFilter, experienceFilter, sortBy]);

  const hasActiveFilters = searchQuery !== "" || specializationFilter !== "ALL" || experienceFilter !== "ALL";

  function clearFilters() {
    setSearchQuery("");
    setSpecializationFilter("ALL");
    setExperienceFilter("ALL");
    setSortBy("newest");
  }

  const statusTitle =
    currentStatus === "PENDING_REVIEW"
      ? "Pending Trainer Applications"
      : currentStatus === "APPROVED"
      ? "Verified Trainers"
      : currentStatus === "CHANGES_REQUESTED"
      ? "Trainers with Changes Requested"
      : currentStatus === "REJECTED"
      ? "Rejected Trainer Applications"
      : currentStatus === "SUSPENDED"
      ? "Suspended Trainers"
      : "Trainer Applications";

  return (
    <div className="space-y-6 pb-12">
      {/* 1. Header & Breadcrumbs */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-[0_1px_3px_rgba(0,0,0,0.05)]">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
              <Link href="/admin/dashboard" className="hover:text-[var(--primary-button)] transition-colors">
                Admin Console
              </Link>
              <span>/</span>
              <Link href="/admin/fitness-overview" className="hover:text-[var(--primary-button)] transition-colors">
                Fitness & Wellness
              </Link>
              <span>/</span>
              <span className="text-[var(--primary-button)]">{statusTitle}</span>
            </div>
            <h1 className="mt-1.5 text-2xl font-black tracking-tight text-[var(--navy)] sm:text-3xl">
              {statusTitle}
            </h1>
            <p className="mt-1 text-xs text-slate-500 sm:text-sm">
              Review trainer onboarding credentials, certifications, declarations, studio photos, and identity verification.
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => window.location.reload()}
              disabled={isRefreshing}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 active:scale-95 disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 text-slate-500 ${isRefreshing ? "animate-spin" : ""}`} />
              <span>Refresh Queue</span>
            </button>
          </div>
        </div>
      </div>

      {/* 2. Queue Status Navigation Tabs */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-5">
        <Link
          href="/admin/pending-trainers"
          className={`flex items-center justify-between rounded-2xl border p-4 transition-all shadow-[0_1px_2px_rgba(0,0,0,0.04)] ${
            currentStatus === "PENDING_REVIEW"
              ? "border-amber-300 bg-amber-50/70 ring-2 ring-amber-400/20"
              : "border-slate-200 bg-white hover:border-slate-300"
          }`}
        >
          <div>
            <p className="text-[11px] font-semibold text-slate-500">Pending Review</p>
            <p className="mt-1 text-xl font-black text-[var(--navy)]">{summaryCounts.pending}</p>
          </div>
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
            <Clock className="h-4 w-4" />
          </span>
        </Link>

        <Link
          href="/admin/verified-trainers"
          className={`flex items-center justify-between rounded-2xl border p-4 transition-all shadow-[0_1px_2px_rgba(0,0,0,0.04)] ${
            currentStatus === "APPROVED"
              ? "border-emerald-300 bg-emerald-50/70 ring-2 ring-emerald-400/20"
              : "border-slate-200 bg-white hover:border-slate-300"
          }`}
        >
          <div>
            <p className="text-[11px] font-semibold text-slate-500">Approved</p>
            <p className="mt-1 text-xl font-black text-[var(--navy)]">{summaryCounts.approved}</p>
          </div>
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
            <CheckCircle2 className="h-4 w-4" />
          </span>
        </Link>

        <Link
          href="/admin/changes-requested-trainers"
          className={`flex items-center justify-between rounded-2xl border p-4 transition-all shadow-[0_1px_2px_rgba(0,0,0,0.04)] ${
            currentStatus === "CHANGES_REQUESTED"
              ? "border-blue-300 bg-blue-50/70 ring-2 ring-blue-400/20"
              : "border-slate-200 bg-white hover:border-slate-300"
          }`}
        >
          <div>
            <p className="text-[11px] font-semibold text-slate-500">Changes Requested</p>
            <p className="mt-1 text-xl font-black text-[var(--navy)]">{summaryCounts.changesRequested}</p>
          </div>
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-blue-100 text-blue-700">
            <AlertCircle className="h-4 w-4" />
          </span>
        </Link>

        <Link
          href="/admin/rejected-trainers"
          className={`flex items-center justify-between rounded-2xl border p-4 transition-all shadow-[0_1px_2px_rgba(0,0,0,0.04)] ${
            currentStatus === "REJECTED"
              ? "border-rose-300 bg-rose-50/70 ring-2 ring-rose-400/20"
              : "border-slate-200 bg-white hover:border-slate-300"
          }`}
        >
          <div>
            <p className="text-[11px] font-semibold text-slate-500">Rejected</p>
            <p className="mt-1 text-xl font-black text-[var(--navy)]">{summaryCounts.rejected}</p>
          </div>
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-rose-100 text-rose-700">
            <XCircle className="h-4 w-4" />
          </span>
        </Link>

        <Link
          href="/admin/suspended-trainers"
          className={`flex items-center justify-between rounded-2xl border p-4 transition-all shadow-[0_1px_2px_rgba(0,0,0,0.04)] ${
            currentStatus === "SUSPENDED"
              ? "border-slate-400 bg-slate-100 ring-2 ring-slate-400/20"
              : "border-slate-200 bg-white hover:border-slate-300"
          }`}
        >
          <div>
            <p className="text-[11px] font-semibold text-slate-500">Suspended</p>
            <p className="mt-1 text-xl font-black text-[var(--navy)]">{summaryCounts.suspended}</p>
          </div>
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-slate-100 text-slate-600">
            <ShieldAlert className="h-4 w-4" />
          </span>
        </Link>
      </div>

      {/* 3. Search and Functional Filters Toolbar */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-[0_1px_3px_rgba(0,0,0,0.05)]">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by trainer name, email, designation, or specialization..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50/50 pl-9 pr-4 py-2 text-xs font-medium text-slate-800 placeholder:text-slate-400 focus:border-[var(--primary-button)] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[var(--primary-button)] transition"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Specialization Filter */}
            <select
              value={specializationFilter}
              onChange={(e) => setSpecializationFilter(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-sm focus:border-[var(--primary-button)] focus:outline-none"
            >
              <option value="ALL">All Specializations</option>
              {availableSpecializations.map((spec) => (
                <option key={spec} value={spec}>
                  {spec}
                </option>
              ))}
            </select>

            {/* Experience Filter */}
            <select
              value={experienceFilter}
              onChange={(e) => setExperienceFilter(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-sm focus:border-[var(--primary-button)] focus:outline-none"
            >
              <option value="ALL">All Experience</option>
              <option value="0-2">0 - 2 Years</option>
              <option value="3-5">3 - 5 Years</option>
              <option value="6+">6+ Years</option>
            </select>

            {/* Sort Options */}
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as "newest" | "oldest" | "name" | "experience")}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-sm focus:border-[var(--primary-button)] focus:outline-none"
            >
              <option value="newest">Sort: Newest First</option>
              <option value="oldest">Sort: Oldest First</option>
              <option value="name">Sort: Name (A-Z)</option>
              <option value="experience">Sort: Experience (High to Low)</option>
            </select>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-2.5 py-2 text-xs font-bold text-[var(--primary-button)] hover:bg-rose-100 transition"
              >
                <X className="h-3 w-3" />
                Clear
              </button>
            )}
          </div>
        </div>
      </div>

      {/* 4. Enterprise Applications Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_1px_3px_rgba(0,0,0,0.05)]">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200/90 bg-slate-50/70 text-slate-500 font-bold uppercase tracking-wider">
                <th className="py-3.5 px-4">Trainer Identity</th>
                <th className="py-3.5 px-4">Designation & Experience</th>
                <th className="py-3.5 px-4">Specializations</th>
                <th className="py-3.5 px-4 text-center">Docs</th>
                <th className="py-3.5 px-4">Submission Date</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredRows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center">
                    <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
                      <Search className="h-6 w-6" />
                    </div>
                    <p className="mt-3 text-sm font-bold text-[var(--navy)]">No applications found</p>
                    <p className="mt-1 text-xs text-slate-400">
                      {hasActiveFilters
                        ? "Try adjusting your search queries or clearing filters."
                        : `There are currently no trainer applications in the ${statusTitle.toLowerCase()} queue.`}
                    </p>
                    {hasActiveFilters && (
                      <button
                        type="button"
                        onClick={clearFilters}
                        className="mt-3 inline-flex items-center gap-1 rounded-xl bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-200"
                      >
                        Reset All Filters
                      </button>
                    )}
                  </td>
                </tr>
              ) : (
                filteredRows.map((row) => {
                  const prof = row.user.trainerProfile;
                  const pData = prof?.professionalData ? mergeTrainerProfile(prof.professionalData) : null;
                  const initials = (row.user.name || "T")
                    .split(" ")
                    .map((n) => n[0])
                    .slice(0, 2)
                    .join("")
                    .toUpperCase();
                  const photoId = pData?.identity?.photoFileId;
                  const primaryCategory = pData?.categories?.primary || prof?.specializations || "General Fitness";
                  const additionalCategories = pData?.categories?.additional || [];
                  const experience = pData?.identity?.experienceYears ?? prof?.experienceYears ?? 0;
                  const designation = pData?.identity?.designation || "Fitness Coach";
                  const docCount = row.documents.length;

                  return (
                    <tr key={row.id} className="group hover:bg-slate-50/60 transition-colors">
                      {/* Identity */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          {photoId ? (
                            <img
                              src={`/api/files/${photoId}`}
                              alt={row.user.name}
                              className="h-10 w-10 rounded-xl border border-slate-200 object-cover shrink-0"
                            />
                          ) : (
                            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-[var(--primary-button)] font-bold text-xs border border-rose-100">
                              {initials}
                            </span>
                          )}
                          <div className="min-w-0">
                            <p className="font-bold text-[var(--navy)] group-hover:text-[var(--primary-button)] transition-colors truncate">
                              {row.user.name}
                              {row.user.isDemo && (
                                <span className="ml-1.5 rounded bg-slate-100 px-1.5 py-0.5 text-[9px] font-semibold text-slate-500 uppercase tracking-wider">
                                  Demo
                                </span>
                              )}
                            </p>
                            <p className="text-[11px] text-slate-400 truncate">{row.user.email}</p>
                            {row.user.phone && (
                              <p className="text-[10px] text-slate-400 font-mono">{row.user.phone}</p>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* Designation & Experience */}
                      <td className="py-3.5 px-4">
                        <p className="font-semibold text-slate-800">{designation}</p>
                        <p className="text-[11px] text-slate-500">
                          {experience > 0 ? `${experience} Years Coaching` : "Entry Level / New"}
                        </p>
                      </td>

                      {/* Specializations */}
                      <td className="py-3.5 px-4 max-w-[200px]">
                        <div className="flex flex-wrap items-center gap-1">
                          <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-700 truncate max-w-[150px]">
                            {primaryCategory}
                          </span>
                          {additionalCategories.length > 0 && (
                            <span
                              className="rounded-md bg-slate-50 px-1.5 py-0.5 text-[9px] font-semibold text-slate-500 border border-slate-200"
                              title={additionalCategories.join(", ")}
                            >
                              +{additionalCategories.length}
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Documents */}
                      <td className="py-3.5 px-4 text-center">
                        <span
                          className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-bold ${
                            docCount > 0
                              ? "bg-slate-100 text-slate-700"
                              : "bg-amber-50 text-amber-700 border border-amber-200"
                          }`}
                        >
                          <FileText className="h-3 w-3" />
                          {docCount}
                        </span>
                      </td>

                      {/* Date */}
                      <td className="py-3.5 px-4">
                        <p className="text-slate-700 font-medium">
                          {formatWhen(new Date(row.submittedAt || row.updatedAt))}
                        </p>
                        <p className="text-[10px] text-slate-400">
                          Updated {formatWhen(new Date(row.updatedAt))}
                        </p>
                      </td>

                      {/* Status */}
                      <td className="py-3.5 px-4">
                        <span
                          className={`inline-flex items-center px-2.5 py-1 rounded-full text-[10px] font-bold border ${
                            row.status === "APPROVED"
                              ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                              : row.status === "PENDING_REVIEW"
                              ? "bg-amber-50 text-amber-700 border-amber-200"
                              : row.status === "CHANGES_REQUESTED"
                              ? "bg-blue-50 text-blue-700 border-blue-200"
                              : row.status === "REJECTED"
                              ? "bg-rose-50 text-rose-700 border-rose-200"
                              : "bg-slate-50 text-slate-700 border-slate-200"
                          }`}
                        >
                          {row.status.replace("_", " ")}
                        </span>
                      </td>

                      {/* Action */}
                      <td className="py-3.5 px-4 text-right">
                        <Link
                          href={`/admin/trainer-application/${row.userId}`}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-[var(--navy)] shadow-sm hover:border-[var(--primary-button)] hover:text-[var(--primary-button)] active:scale-95 transition"
                        >
                          Review Application &rarr;
                        </Link>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
