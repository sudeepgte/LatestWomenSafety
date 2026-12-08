"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Download, ExternalLink, Eye, FileText, FolderOpen, Search, UploadCloud, X } from "lucide-react";
import { formatWhen } from "@/lib/time";
import { LawyerPagination } from "@/components/lawyers/lawyer-pagination";

export type LawyerCaseDocumentItem = {
  id: string;
  fileId: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  category: string;
  matterId: string;
  matterNumber: string;
  matterTitle: string;
  createdAtIso: string;
};

export function LawyerDocumentsView({ docs }: { docs: LawyerCaseDocumentItem[] }) {
  const [query, setQuery] = useState("");
  const [matterFilter, setMatterFilter] = useState("ALL");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [previewDoc, setPreviewDoc] = useState<LawyerCaseDocumentItem | null>(null);

  const mattersList = useMemo(() => {
    const map = new Map<string, { id: string; label: string }>();
    for (const d of docs) {
      if (!map.has(d.matterId)) map.set(d.matterId, { id: d.matterId, label: `${d.matterNumber} — ${d.matterTitle}` });
    }
    return Array.from(map.values());
  }, [docs]);

  const categoriesCount = useMemo(() => new Set(docs.map((d) => d.category)).size, [docs]);
  const recentCount = useMemo(() => {
    const cutoff = Date.now() - 7 * 86_400_000;
    return docs.filter((d) => new Date(d.createdAtIso).getTime() >= cutoff).length;
  }, [docs]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return docs.filter((d) => {
      if (matterFilter !== "ALL" && d.matterId !== matterFilter) return false;
      if (!q) return true;
      return (
        d.fileName.toLowerCase().includes(q) ||
        d.category.toLowerCase().includes(q) ||
        d.matterNumber.toLowerCase().includes(q) ||
        d.matterTitle.toLowerCase().includes(q)
      );
    });
  }, [docs, matterFilter, query]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paged = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-bold tracking-[0.16em] text-[#F43F5E] uppercase">Confidential Vault</p>
        <h1 className="mt-1 text-2xl font-black text-[#0F172A] sm:text-3xl">Confidential Case Documents</h1>
        <p className="mt-1 text-sm text-[#64748B]">
          Secure client evidence, pleadings, notices, and agreements exchanged within authorized legal matters.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {[
          { label: "Total Documents", value: docs.length, icon: FileText, tone: "bg-[#FFF1F2] text-[#F43F5E]" },
          { label: "Document Categories", value: categoriesCount, icon: FolderOpen, tone: "bg-sky-50 text-sky-700" },
          { label: "Recent Uploads (7d)", value: recentCount, icon: UploadCloud, tone: "bg-emerald-50 text-emerald-700" },
        ].map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div key={kpi.label} className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-2xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">{kpi.label}</span>
                <span className={`grid h-8 w-8 place-items-center rounded-xl ${kpi.tone}`}>
                  <Icon className="h-4 w-4" />
                </span>
              </div>
              <p className="mt-2 text-2xl font-black text-[#0F172A] tabular-nums">{kpi.value}</p>
            </div>
          );
        })}
      </div>

      <div className="flex flex-col gap-3 rounded-2xl border border-[#E2E8F0] bg-white p-3.5 sm:flex-row sm:items-center sm:justify-between">
        <select
          value={matterFilter}
          onChange={(e) => {
            setMatterFilter(e.target.value);
            setPage(1);
          }}
          aria-label="Filter by legal matter"
          className="h-10 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 text-xs font-semibold text-[#0F172A] sm:max-w-xs"
        >
          <option value="ALL">All Legal Matters</option>
          {mattersList.map((m) => (
            <option key={m.id} value={m.id}>
              {m.label}
            </option>
          ))}
        </select>

        <div className="relative w-full sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8]" />
          <input
            type="search"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(1);
            }}
            placeholder="Search filename, matter, category..."
            className="h-10 w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] pl-9 pr-3 text-xs text-[#0F172A] focus:border-[#F43F5E] focus:bg-white focus:outline-none"
          />
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-2xs">
        {paged.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <FileText className="mx-auto h-9 w-9 text-[#94A3B8]" />
            <p className="text-sm font-bold text-[#0F172A]">
              {docs.length === 0 ? "No case documents uploaded yet" : "No documents match your filter"}
            </p>
            <p className="text-xs text-[#64748B]">
              Documents uploaded within authorized legal matters appear here for secure review.
            </p>
            <Link
              href="/lawyer/dashboard/legal-matters"
              className="inline-flex h-10 items-center rounded-xl bg-[#F43F5E] px-4 text-xs font-bold text-white hover:bg-[#E11D48]"
            >
              Open Legal Matters
            </Link>
          </div>
        ) : (
          <>
            <div className="divide-y divide-[#E2E8F0]">
              {paged.map((d) => {
                const isPdf = d.mimeType.includes("pdf") || d.fileName.toLowerCase().endsWith(".pdf");
                const isImage = d.mimeType.startsWith("image/");
                return (
                  <div key={d.id} className="p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between hover:bg-[#F8FAFC]/70 transition">
                    <div className="flex items-start gap-3 min-w-0">
                      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#FFF1F2] text-[#F43F5E]">
                        <FileText className="h-5 w-5" />
                      </span>
                      <div className="min-w-0 space-y-0.5">
                        <p className="text-sm font-bold text-[#0F172A] [overflow-wrap:anywhere]">{d.fileName}</p>
                        <p className="text-xs text-[#64748B]">
                          <span className="font-semibold text-[#F43F5E]">{d.category}</span> ·{" "}
                          <Link href={`/lawyer/dashboard/legal-matters/${d.matterId}`} className="font-semibold text-[#0F172A] hover:underline">
                            {d.matterNumber}
                          </Link>{" "}
                          · {(d.sizeBytes / 1024).toFixed(1)} KB · {formatWhen(new Date(d.createdAtIso))}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {isPdf || isImage ? (
                        <button
                          type="button"
                          onClick={() => setPreviewDoc(d)}
                          className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#FFF1F2] px-3 text-xs font-bold text-[#E11D48] hover:bg-rose-100"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          <span>Preview</span>
                        </button>
                      ) : null}
                      <a
                        href={`/api/files/${d.fileId}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-3 text-xs font-semibold text-[#0F172A] hover:bg-slate-50"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                        <span>Open</span>
                      </a>
                      <a
                        href={`/api/files/${d.fileId}?download=1`}
                        className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-3 text-xs font-semibold text-[#0F172A] hover:bg-slate-50"
                      >
                        <Download className="h-3.5 w-3.5" />
                        <span>Download</span>
                      </a>
                    </div>
                  </div>
                );
              })}
            </div>

            <LawyerPagination
              total={filtered.length}
              page={safePage}
              pageSize={pageSize}
              onPageChange={setPage}
              onPageSizeChange={(nextSize) => {
                setPageSize(nextSize);
                setPage(1);
              }}
              itemLabel="documents"
            />
          </>
        )}
      </div>

      {previewDoc ? (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/65 p-4 backdrop-blur-xs"
          onClick={() => setPreviewDoc(null)}
        >
          <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b border-[#E2E8F0] px-5 py-3.5">
              <p className="truncate text-sm font-bold text-[#0F172A]">{previewDoc.fileName}</p>
              <button type="button" onClick={() => setPreviewDoc(null)} aria-label="Close preview" className="rounded-lg p-1.5 text-[#64748B] hover:bg-slate-100">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 overflow-auto bg-[#F8FAFC] p-4 flex items-center justify-center">
              {previewDoc.mimeType.startsWith("image/") ? (
                <img src={`/api/files/${previewDoc.fileId}`} alt={previewDoc.fileName} className="max-h-[72vh] w-auto rounded-xl object-contain" />
              ) : (
                <iframe src={`/api/files/${previewDoc.fileId}`} title={previewDoc.fileName} className="h-[72vh] w-full rounded-xl border border-[#E2E8F0] bg-white" />
              )}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
