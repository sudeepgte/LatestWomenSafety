"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";

type OrganizerPaginationProps = {
  page: number;
  pageSize: number;
  total: number;
  pageCount: number;
  noun: string;
  pageSizes?: number[];
  compact?: boolean;
  onPage: (page: number) => void;
  onPageSize?: (size: number) => void;
};

function pageWindow(page: number, pageCount: number) {
  if (pageCount <= 5) return Array.from({ length: pageCount }, (_, index) => index + 1);
  const pages = new Set<number>([1, pageCount, page - 1, page, page + 1]);
  return [...pages].filter((value) => value >= 1 && value <= pageCount).sort((a, b) => a - b);
}

export function OrganizerPagination({
  page,
  pageSize,
  total,
  pageSizeLabel = true,
  pageCount,
  noun,
  pageSizes,
  onPage,
  onPageSize,
}: OrganizerPaginationProps & { pageSizeLabel?: boolean }) {
  const start = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const end = Math.min(total, page * pageSize);
  const pages = pageWindow(page, pageCount);
  const summary = `Showing ${start}\u2013${end} of ${total} ${noun}`;
  const previousDisabled = page <= 1 || total === 0;
  const nextDisabled = page >= pageCount || total === 0;

  return (
    <div className="mt-3 flex flex-col gap-3 border-t border-[#E2E8F0] pt-3 sm:flex-row sm:items-center sm:justify-between">
      <p className="text-xs font-medium text-[#64748B] sm:text-sm">{summary}</p>
      <div className="flex flex-wrap items-center gap-2">
        {pageSizes && onPageSize ? (
          <label className="flex items-center gap-2 whitespace-nowrap text-xs font-medium text-[#64748B]">
            {pageSizeLabel ? <span className="hidden sm:inline">Rows per page</span> : null}
            <select
              aria-label="Rows per page"
              value={pageSize}
              onChange={(event) => onPageSize(Number(event.target.value))}
              className="h-11 rounded-md border border-[#E2E8F0] bg-white px-2 text-sm font-medium text-[#334155] outline-none transition focus:border-[#F43F5E] focus:ring-2 focus:ring-[#FECDD3] sm:h-9"
            >
              {pageSizes.map((size) => (
                <option key={size} value={size}>
                  {size}
                </option>
              ))}
            </select>
          </label>
        ) : null}
        <button
          type="button"
          disabled={previousDisabled}
          onClick={() => onPage(page - 1)}
          className="inline-flex h-11 min-w-11 items-center justify-center gap-1 rounded-md border border-[#E2E8F0] bg-white px-2 text-sm font-semibold text-[#BE123C] transition duration-200 hover:bg-[#FFF1F2] disabled:cursor-not-allowed disabled:text-[#94A3B8] disabled:hover:bg-white sm:h-9"
          aria-label="Previous page"
        >
          <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          <span className="hidden sm:inline">Previous</span>
        </button>
        <div className="hidden items-center gap-1 sm:flex">
          {pages.map((value, index) => {
            const previous = pages[index - 1];
            return (
              <span key={value} className="flex items-center gap-1">
                {previous && value - previous > 1 ? <span className="px-1 text-sm text-[#94A3B8]">...</span> : null}
                <button
                  type="button"
                  aria-current={value === page ? "page" : undefined}
                  aria-label={`Page ${value}`}
                  onClick={() => onPage(value)}
                  className={`grid h-9 min-w-9 place-items-center rounded-md px-2 text-sm font-semibold transition duration-200 ${
                    value === page
                      ? "bg-[#F43F5E] text-white"
                      : "border border-[#E2E8F0] bg-white text-[#334155] hover:border-[#FECDD3] hover:bg-[#FFF1F2] hover:text-[#BE123C]"
                  }`}
                >
                  {value}
                </button>
              </span>
            );
          })}
        </div>
        <p className="min-w-[5.5rem] text-center text-sm font-semibold text-[#334155] sm:hidden">
          Page {page} of {pageCount}
        </p>
        <button
          type="button"
          disabled={nextDisabled}
          onClick={() => onPage(page + 1)}
          className="inline-flex h-11 min-w-11 items-center justify-center gap-1 rounded-md border border-[#E2E8F0] bg-white px-2 text-sm font-semibold text-[#BE123C] transition duration-200 hover:bg-[#FFF1F2] disabled:cursor-not-allowed disabled:text-[#94A3B8] disabled:hover:bg-white sm:h-9"
          aria-label="Next page"
        >
          <span className="hidden sm:inline">Next</span>
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
