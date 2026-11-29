"use client";

import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";

interface LawyerSortFilterProps {
  currentSort?: string;
  currentMode?: string;
  currentFeeMax?: string;
  currentExperienceMin?: string;
  currentAvailableDate?: string;
}

export function LawyerSortFilter({
  currentSort,
  currentMode,
  currentFeeMax,
  currentExperienceMin,
  currentAvailableDate,
}: LawyerSortFilterProps) {
  const router = useRouter();
  const searchParams = useSearchParams();

  function updateQuery(key: string, value: string) {
    const params = new URLSearchParams(searchParams.toString());
    if (value) {
      params.set(key, value);
    } else {
      params.delete(key);
    }
    router.push(`/lawyers?${params.toString()}`);
  }

  const hasFilters = Boolean(
    searchParams.get("q") ||
    searchParams.get("city") ||
    searchParams.get("practiceArea") ||
    searchParams.get("sort") ||
    searchParams.get("mode") ||
    searchParams.get("feeMax") ||
    searchParams.get("experienceMin") ||
    searchParams.get("availableDate")
  );

  return (
    <div className="flex flex-wrap items-center gap-3 text-xs">
      <div className="flex flex-wrap items-center gap-2">
        <label htmlFor="sort-select" className="text-muted font-semibold">
          Sort:
        </label>
        <select
          id="sort-select"
          value={currentSort || "experience"}
          onChange={(e) => updateQuery("sort", e.target.value)}
          className="rounded-xl border border-line bg-white px-2.5 py-1.5 font-bold text-[var(--navy)] text-xs focus:ring-2 focus:ring-[var(--primary-button)]"
        >
          <option value="experience">Experience (Highest First)</option>
          <option value="rating">Rating (Highest First)</option>
          <option value="fee-asc">Fee (Lowest First)</option>
          <option value="fee-desc">Fee (Highest First)</option>
        </select>

        <label htmlFor="mode-select" className="text-muted font-semibold ml-1">
          Mode:
        </label>
        <select
          id="mode-select"
          value={currentMode || ""}
          onChange={(e) => updateQuery("mode", e.target.value)}
          className="rounded-xl border border-line bg-white px-2.5 py-1.5 font-bold text-[var(--navy)] text-xs focus:ring-2 focus:ring-[var(--primary-button)]"
        >
          <option value="">All Modes</option>
          <option value="ONLINE">Online Video</option>
          <option value="IN_PERSON">In-Person Chamber</option>
        </select>

        <label htmlFor="date-filter" className="text-muted font-semibold ml-1">
          Date:
        </label>
        <input
          id="date-filter"
          type="date"
          value={currentAvailableDate || ""}
          onChange={(e) => updateQuery("availableDate", e.target.value)}
          className="rounded-xl border border-line bg-white px-2.5 py-1.5 font-bold text-[var(--navy)] text-xs focus:ring-2 focus:ring-[var(--primary-button)]"
        />

        <label htmlFor="exp-select" className="text-muted font-semibold ml-1">
          Min Exp:
        </label>
        <select
          id="exp-select"
          value={currentExperienceMin || ""}
          onChange={(e) => updateQuery("experienceMin", e.target.value)}
          className="rounded-xl border border-line bg-white px-2.5 py-1.5 font-bold text-[var(--navy)] text-xs focus:ring-2 focus:ring-[var(--primary-button)]"
        >
          <option value="">Any Exp</option>
          <option value="3">3+ Years</option>
          <option value="5">5+ Years</option>
          <option value="10">10+ Years</option>
          <option value="15">15+ Years</option>
        </select>

        <label htmlFor="budget-select" className="text-muted font-semibold ml-1">
          Budget:
        </label>
        <select
          id="budget-select"
          value={currentFeeMax || ""}
          onChange={(e) => updateQuery("feeMax", e.target.value)}
          className="rounded-xl border border-line bg-white px-2.5 py-1.5 font-bold text-[var(--navy)] text-xs focus:ring-2 focus:ring-[var(--primary-button)]"
        >
          <option value="">Any Budget</option>
          <option value="1500">Under ₹1,500</option>
          <option value="2500">Under ₹2,500</option>
          <option value="5000">Under ₹5,000</option>
        </select>
      </div>

      {hasFilters && (
        <Link
          href="/lawyers"
          className="rounded-xl border border-line bg-slate-100 px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-200 transition"
        >
          Reset Filters
        </Link>
      )}
    </div>
  );
}
