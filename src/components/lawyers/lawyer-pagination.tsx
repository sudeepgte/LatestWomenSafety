"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";

export function LawyerPagination({
  total,
  page,
  pageSize,
  onPageChange,
  onPageSizeChange,
  itemLabel = "records",
}: {
  total: number;
  page: number;
  pageSize: number;
  onPageChange: (nextPage: number) => void;
  onPageSizeChange?: (nextSize: number) => void;
  itemLabel?: string;
}) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const start = total === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const end = Math.min(total, safePage * pageSize);

  if (total === 0) return null;

  const pageNumbers: number[] = [];
  const startPage = Math.max(1, safePage - 2);
  const endPage = Math.min(totalPages, startPage + 4);
  for (let p = startPage; p <= endPage; p += 1) pageNumbers.push(p);

  return (
    <div className="flex flex-col gap-3 border-t border-[#E2E8F0] bg-[#F8FAFC]/70 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex flex-wrap items-center gap-3 text-xs text-[#64748B]">
        <span>
          Showing <strong className="text-[#0F172A]">{start}</strong>–<strong className="text-[#0F172A]">{end}</strong> of{" "}
          <strong className="text-[#0F172A]">{total}</strong> {itemLabel}
        </span>
        {onPageSizeChange ? (
          <label className="inline-flex items-center gap-1.5">
            <span>Per page:</span>
            <select
              value={pageSize}
              onChange={(e) => onPageSizeChange(Number(e.target.value))}
              className="h-8 rounded-lg border border-[#E2E8F0] bg-white px-2 text-xs font-semibold text-[#0F172A]"
            >
              {[10, 20, 50].map((size) => (
                <option key={size} value={size}>
                  {size}
                </option>
              ))}
            </select>
          </label>
        ) : null}
      </div>

      <div className="flex items-center gap-1.5">
        <button
          type="button"
          disabled={safePage <= 1}
          onClick={() => onPageChange(safePage - 1)}
          className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-2.5 text-xs font-semibold text-[#0F172A] hover:bg-slate-50 disabled:opacity-45"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
          <span>Prev</span>
        </button>
        {pageNumbers.map((num) => (
          <button
            key={num}
            type="button"
            onClick={() => onPageChange(num)}
            className={`h-8 min-w-[32px] rounded-lg px-2 text-xs font-bold transition ${
              num === safePage
                ? "bg-[#F43F5E] text-white"
                : "border border-[#E2E8F0] bg-white text-[#0F172A] hover:bg-slate-50"
            }`}
          >
            {num}
          </button>
        ))}
        <button
          type="button"
          disabled={safePage >= totalPages}
          onClick={() => onPageChange(safePage + 1)}
          className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-2.5 text-xs font-semibold text-[#0F172A] hover:bg-slate-50 disabled:opacity-45"
        >
          <span>Next</span>
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
