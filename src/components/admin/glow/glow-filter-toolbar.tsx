"use client";

import { useState, type ReactNode } from "react";
import { Filter, RefreshCw, RotateCcw, Search } from "lucide-react";

export function GlowFilterToolbar({
  searchValue,
  onSearchChange,
  searchPlaceholder,
  activeCount = 0,
  onSubmit,
  onReset,
  onRefresh,
  refreshing = false,
  children,
}: {
  searchValue: string;
  onSearchChange: (value: string) => void;
  searchPlaceholder: string;
  activeCount?: number;
  onSubmit: () => void;
  onReset: () => void;
  onRefresh?: () => void;
  refreshing?: boolean;
  children?: ReactNode;
}) {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit();
      }}
      className="rounded-2xl border border-[#e2e8f0] bg-white p-3.5 shadow-xs space-y-3"
    >
      {/* Mobile Header Row: Compact Search + Filters Toggle */}
      <div className="flex items-center gap-2 md:hidden">
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#94a3b8]" />
          <input
            type="text"
            value={searchValue}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={searchPlaceholder}
            className="has-left-icon h-[38px] w-full rounded-xl border border-[#e2e8f0] bg-[#f8fafc] pr-3 text-xs text-[#0f172a] focus:border-[#f43f5e] focus:bg-white focus:outline-none"
          />
        </div>
        {children ? (
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="inline-flex h-[38px] shrink-0 items-center gap-1.5 rounded-xl border border-[#e2e8f0] bg-white px-3 text-xs font-bold text-[#334155]"
          >
            <Filter className="h-3.5 w-3.5 text-[#e11d48]" />
            <span>Filters{activeCount > 0 ? ` (${activeCount})` : ""}</span>
          </button>
        ) : null}
        <button
          type="submit"
          className="h-[38px] shrink-0 rounded-xl bg-[#f43f5e] px-3 text-xs font-bold text-white hover:bg-[#e11d48]"
        >
          Go
        </button>
      </div>

      {/* Desktop Compact Horizontal Grid + Expandable Mobile Filters */}
      <div className={`${mobileOpen ? "block" : "hidden"} md:block`}>
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 md:grid-cols-12 md:items-end">
          {/* Search Input on Desktop */}
          <div className="hidden md:block md:col-span-4 lg:col-span-3">
            <label className="mb-1 block text-[10px] font-bold tracking-wider text-[#64748b] uppercase">
              Search
            </label>
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#94a3b8]" />
              <input
                type="text"
                value={searchValue}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder={searchPlaceholder}
                className="has-left-icon h-[38px] w-full rounded-xl border border-[#e2e8f0] bg-[#f8fafc] pr-3 text-xs text-[#0f172a] focus:border-[#f43f5e] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          {/* Page-Specific Filter Controls (each uses md:col-span-2 / etc.) */}
          {children}

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center gap-1.5 sm:col-span-2 md:col-span-12 xl:col-span-3 xl:justify-end">
            <button
              type="submit"
              className="inline-flex h-[38px] items-center justify-center rounded-xl bg-[#f43f5e] px-3.5 text-xs font-bold text-white transition hover:bg-[#e11d48]"
            >
              Apply Filters
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                onReset();
              }}
              className="inline-flex h-[38px] items-center justify-center gap-1 rounded-xl border border-[#e2e8f0] bg-white px-3 text-xs font-bold text-[#475569] hover:bg-slate-50"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset</span>
            </button>
            {onRefresh ? (
              <button
                type="button"
                disabled={refreshing}
                onClick={onRefresh}
                aria-label="Refresh"
                className="inline-flex h-[38px] w-[38px] items-center justify-center rounded-xl border border-[#e2e8f0] bg-white text-[#475569] hover:bg-slate-50 disabled:opacity-60"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
              </button>
            ) : null}
          </div>
        </div>
      </div>
    </form>
  );
}

export function GlowFilterField({
  label,
  className = "md:col-span-2",
  children,
}: {
  label: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={`min-w-0 ${className}`}>
      <label className="mb-1 block truncate text-[10px] font-bold tracking-wider text-[#64748b] uppercase">
        {label}
      </label>
      {children}
    </div>
  );
}
