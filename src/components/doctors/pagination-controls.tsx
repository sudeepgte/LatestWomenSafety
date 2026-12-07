"use client";

import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, Loader2 } from "lucide-react";

export function PaginationControls({
  page,
  pageSize,
  total,
  pageCount,
  itemLabel = "records",
  loading = false,
  onPageChange,
  onPageSizeChange,
}: {
  page: number;
  pageSize: number;
  total: number;
  pageCount: number;
  itemLabel?: string;
  loading?: boolean;
  onPageChange: (nextPage: number) => void;
  onPageSizeChange: (nextSize: number) => void;
}) {
  const start = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const end = Math.min(total, page * pageSize);

  const pages: number[] = [];
  const startPage = Math.max(1, page - 2);
  const endPage = Math.min(pageCount, startPage + 4);
  for (let p = Math.max(1, endPage - 4); p <= endPage; p += 1) {
    pages.push(p);
  }

  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-[#E2E8F0] bg-white px-4 py-3 text-xs sm:flex-row sm:items-center sm:justify-between">
      <div className="flex flex-wrap items-center gap-3 text-[#64748B]">
        <span>
          Showing <strong className="text-[#0F172A]">{start}</strong>–<strong className="text-[#0F172A]">{end}</strong> of{" "}
          <strong className="text-[#0F172A]">{total}</strong> {itemLabel}
        </span>
        {loading ? (
          <span className="inline-flex items-center gap-1 text-[#F43F5E] font-semibold">
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            <span>Updating…</span>
          </span>
        ) : null}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 sm:justify-end">
        <label className="flex items-center gap-1.5 text-[#64748B]">
          <span>Rows:</span>
          <select
            aria-label="Rows per page"
            value={pageSize}
            disabled={loading}
            onChange={(e) => onPageSizeChange(Number(e.target.value))}
            className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1.5 text-xs font-semibold text-[#0F172A] focus:border-[#F43F5E] focus:outline-none"
          >
            {[10, 25, 50, 100].map((size) => (
              <option key={size} value={size}>
                {size}
              </option>
            ))}
          </select>
        </label>

        <nav className="flex items-center gap-1" aria-label="Pagination">
          <button
            type="button"
            disabled={loading || page <= 1}
            onClick={() => onPageChange(1)}
            aria-label="First page"
            className="grid h-8 w-8 place-items-center rounded-lg border border-[#E2E8F0] bg-white text-[#334155] transition hover:bg-[#FFF1F2] disabled:opacity-40"
          >
            <ChevronsLeft className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            disabled={loading || page <= 1}
            onClick={() => onPageChange(page - 1)}
            aria-label="Previous page"
            className="grid h-8 w-8 place-items-center rounded-lg border border-[#E2E8F0] bg-white text-[#334155] transition hover:bg-[#FFF1F2] disabled:opacity-40"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </button>

          {pages.map((p) => (
            <button
              key={p}
              type="button"
              disabled={loading}
              onClick={() => onPageChange(p)}
              aria-current={p === page ? "page" : undefined}
              className={`h-8 min-w-8 rounded-lg px-2 text-xs font-bold transition ${
                p === page
                  ? "bg-[#F43F5E] text-white shadow-2xs"
                  : "border border-[#E2E8F0] bg-white text-[#334155] hover:border-[#FECDD3] hover:bg-[#FFF1F2]"
              }`}
            >
              {p}
            </button>
          ))}

          <button
            type="button"
            disabled={loading || page >= pageCount}
            onClick={() => onPageChange(page + 1)}
            aria-label="Next page"
            className="grid h-8 w-8 place-items-center rounded-lg border border-[#E2E8F0] bg-white text-[#334155] transition hover:bg-[#FFF1F2] disabled:opacity-40"
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            disabled={loading || page >= pageCount}
            onClick={() => onPageChange(pageCount)}
            aria-label="Last page"
            className="grid h-8 w-8 place-items-center rounded-lg border border-[#E2E8F0] bg-white text-[#334155] transition hover:bg-[#FFF1F2] disabled:opacity-40"
          >
            <ChevronsRight className="h-3.5 w-3.5" />
          </button>
        </nav>
      </div>
    </div>
  );
}
