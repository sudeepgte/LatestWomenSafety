"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Eye,
  Filter,
  MoreHorizontal,
  Pencil,
  Plus,
  QrCode,
  Search,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { api } from "@/lib/api-client";
import { OrganizerPagination } from "@/components/women-events/organizer-pagination";

type HostEvent = {
  id: string;
  title: string;
  category: string;
  startsAt: string;
  endsAt: string;
  mode: string;
  status: string;
  displayStatus: string;
  coverImage: string | null;
  reviewNote: string | null;
  ticketType: "FREE" | "PAID";
  minPriceMinor: number;
};

type Listing = {
  items: HostEvent[];
  categories: string[];
  total: number;
  page: number;
  pageSize: number;
  pageCount: number;
  counts?: {
    all: number;
    published: number;
    pending: number;
    drafts: number;
    completed: number;
    cancelled: number;
  };
};

const TABS = [
  ["all", "All Events", "all"],
  ["published", "Published", "published"],
  ["pending", "Pending Review", "pending"],
  ["drafts", "Drafts", "drafts"],
  ["completed", "Completed", "completed"],
  ["cancelled", "Cancelled", "cancelled"],
] as const;

const primaryBtn =
  "inline-flex h-10 items-center justify-center gap-1.5 rounded-[9px] bg-[#F43F5E] px-3.5 text-sm font-semibold text-white transition duration-200 hover:bg-[#E11D48] active:scale-[0.98] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F43F5E] max-sm:min-h-11";
const secondaryBtn =
  "inline-flex h-10 items-center justify-center gap-1.5 whitespace-nowrap rounded-[9px] border border-[#FECDD3] bg-white px-3 text-sm font-semibold text-[#BE123C] transition duration-200 hover:bg-[#FFF1F2] active:scale-[0.98] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F43F5E] max-sm:min-h-11";
const fieldClass =
  "h-10 rounded-md border border-[#E2E8F0] bg-white px-2.5 text-[13px] text-[#334155] outline-none transition duration-200 focus:border-[#F43F5E] focus:ring-2 focus:ring-[#FECDD3] max-sm:h-11";

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", year: "numeric" }).format(new Date(value));
}

function formatTime(value: string) {
  return new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", hour: "numeric", minute: "2-digit", hour12: true }).format(new Date(value));
}

function modeLabel(mode: string) {
  if (mode === "ONLINE") return "Online";
  if (mode === "HYBRID") return "Hybrid";
  if (mode === "OFFLINE" || mode === "IN_PERSON") return "In Person";
  return mode.replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function statusView(status: string) {
  if (status === "PUBLISHED") return { label: "Published", dot: "bg-[#16A34A]", text: "text-[#16A34A]" };
  if (status === "PENDING_REVIEW") return { label: "Pending Review", dot: "bg-[#D97706]", text: "text-[#D97706]" };
  if (status === "CHANGES_REQUESTED") return { label: "Changes Requested", dot: "bg-[#D97706]", text: "text-[#D97706]" };
  if (status === "REJECTED") return { label: "Rejected", dot: "bg-[#DC2626]", text: "text-[#DC2626]" };
  if (status === "CANCELLED") return { label: "Cancelled", dot: "bg-[#BE123C]", text: "text-[#BE123C]" };
  if (status === "COMPLETED") return { label: "Completed", dot: "bg-[#64748B]", text: "text-[#64748B]" };
  if (status === "DRAFT") return { label: "Draft", dot: "bg-[#64748B]", text: "text-[#475569]" };
  return { label: status.replaceAll("_", " "), dot: "bg-[#94A3B8]", text: "text-[#64748B]" };
}

function canEdit(status: string) {
  return status === "DRAFT" || status === "REJECTED" || status === "CHANGES_REQUESTED";
}

function Cover({ src, title, startsAt }: { src: string | null; title: string; startsAt: string }) {
  const [failed, setFailed] = useState(false);
  const date = new Date(startsAt);
  const day = new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", day: "2-digit" }).format(date);
  const month = new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", month: "short" }).format(date);
  const placeholder = !src || src.includes("fight-d-fear-logo");
  if (placeholder || failed) {
    return (
      <div className="grid h-[58px] w-20 shrink-0 place-items-center rounded-lg border border-[#FECDD3] bg-[#FFF1F2] text-center text-[#BE123C]" aria-hidden="true">
        <span>
          <span className="block text-sm font-semibold leading-4">{day}</span>
          <span className="block text-[10px] font-semibold uppercase tracking-wide">{month}</span>
        </span>
      </div>
    );
  }
  return (
    <img
      src={src}
      alt={title}
      onError={() => setFailed(true)}
      className="h-[58px] w-20 shrink-0 rounded-lg border border-[#E2E8F0] object-cover"
    />
  );
}

function EventActions({
  event,
  onDeleted,
  returnQuery,
}: {
  event: HostEvent;
  onDeleted: () => void;
  returnQuery: string;
}) {
  const [open, setOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function onDoc(eventClick: MouseEvent) {
      if (!rootRef.current?.contains(eventClick.target as Node)) setOpen(false);
    }
    function onKey(eventKey: KeyboardEvent) {
      if (eventKey.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  function rememberList() {
    window.sessionStorage.setItem("fdf-my-events-query", returnQuery);
  }

  async function deleteDraft() {
    if (busy) return;
    setBusy(true);
    setDeleteError("");
    try {
      await api(`/api/women-events/host/events/${event.id}`, { method: "DELETE" });
      setConfirmDelete(false);
      onDeleted();
    } catch {
      setDeleteError("Unable to delete this draft. Please try again.");
      setBusy(false);
    }
  }

  const items: Array<{ label: string; href?: string; onClick?: () => void; danger?: boolean; icon?: typeof Eye }> = [];
  if (event.status === "DRAFT") {
    items.push({ label: "Continue Editing", href: `/women-events/host/create-event?draftId=${event.id}`, icon: Pencil });
    items.push({ label: "Delete Draft", onClick: () => setConfirmDelete(true), danger: true, icon: Trash2 });
  } else if (canEdit(event.status)) {
    items.push({ label: "Edit Event", href: `/women-events/host/create-event?draftId=${event.id}`, icon: Pencil });
    items.push({ label: "Manage Attendees", href: `/women-events/organizer/registrations?eventId=${event.id}`, icon: Users });
  } else {
    if (event.status === "PUBLISHED" || event.status === "CANCELLED" || event.status === "COMPLETED" || event.displayStatus === "COMPLETED") {
      items.push({ label: "View Details", href: `/women-events/${event.id}`, icon: Eye });
    }
    items.push({ label: "Manage Attendees", href: `/women-events/organizer/registrations?eventId=${event.id}`, icon: Users });
    if (event.status === "PUBLISHED") {
      items.push({ label: "Scan Tickets", href: `/women-events/organizer/scanner?eventId=${event.id}`, icon: QrCode });
      items.push({ label: "Preview Event", href: `/women-events/${event.id}`, icon: Eye });
    }
  }

  return (
    <div className="relative" ref={rootRef}>
      <button
        type="button"
        title="More Options"
        aria-label={`More options for ${event.title}`}
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className="grid h-10 w-10 place-items-center rounded-lg border border-[#E2E8F0] bg-white text-[#64748B] transition duration-200 hover:border-[#FECDD3] hover:bg-[#FFF1F2] hover:text-[#BE123C] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#F43F5E] max-sm:h-11 max-sm:w-11"
      >
        <MoreHorizontal className="h-4 w-4" />
      </button>
      {open ? (
        <div className="absolute right-0 z-30 mt-1 w-52 overflow-hidden rounded-lg border border-[#E2E8F0] bg-white py-1 shadow-[0_8px_24px_rgba(15,23,42,0.08)] max-sm:fixed max-sm:inset-x-3 max-sm:bottom-3 max-sm:top-auto max-sm:z-50 max-sm:w-auto">
          {items.map((item) => {
            const Icon = item.icon;
            if (item.href) {
              return (
                <Link
                  key={item.label}
                  href={item.href}
                  className="flex min-h-11 items-center gap-2 px-3 text-sm font-medium text-[#334155] transition hover:bg-[#FFF1F2] hover:text-[#BE123C]"
                  onClick={() => {
                    rememberList();
                    setOpen(false);
                  }}
                >
                  {Icon ? <Icon className="h-4 w-4" aria-hidden="true" /> : null}
                  {item.label}
                </Link>
              );
            }
            return (
              <button
                key={item.label}
                type="button"
                onClick={() => {
                  setOpen(false);
                  item.onClick?.();
                }}
                className={`flex min-h-11 w-full items-center gap-2 px-3 text-left text-sm font-medium transition hover:bg-[#FFF1F2] ${item.danger ? "text-[#DC2626]" : "text-[#334155]"}`}
              >
                {Icon ? <Icon className="h-4 w-4" aria-hidden="true" /> : null}
                {item.label}
              </button>
            );
          })}
        </div>
      ) : null}
      {confirmDelete ? (
        <div className="fixed inset-0 z-50 grid place-items-center bg-[#0F172A]/40 p-4" role="dialog" aria-modal="true" aria-labelledby={`delete-${event.id}`}>
          <div className="w-full max-w-sm rounded-xl bg-white p-5 shadow-xl">
            <h2 id={`delete-${event.id}`} className="text-base font-semibold text-[#0F172A]">Delete this draft?</h2>
            <p className="mt-2 text-sm leading-6 text-[#334155]">“{event.title}” will be removed. This cannot be undone.</p>
            {deleteError ? <p className="mt-2 text-sm text-[#DC2626]">{deleteError}</p> : null}
            <div className="mt-4 flex justify-end gap-2">
              <button type="button" className={secondaryBtn} onClick={() => setConfirmDelete(false)} disabled={busy}>Keep draft</button>
              <button type="button" className="inline-flex h-10 items-center rounded-[9px] bg-[#DC2626] px-3.5 text-sm font-semibold text-white disabled:opacity-60" onClick={() => void deleteDraft()} disabled={busy}>
                {busy ? "Deleting..." : "Delete Draft"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export function OrganizerMyEvents() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const requestId = useRef(0);
  const [data, setData] = useState<Listing | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState(params.get("q") || "");
  const [sheetOpen, setSheetOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [reload, setReload] = useState(0);
  const moreRef = useRef<HTMLDivElement>(null);
  const restored = useRef(false);

  const query = useMemo(() => {
    const next = new URLSearchParams();
    next.set("page", params.get("page") || "1");
    next.set("pageSize", params.get("pageSize") || "10");
    next.set("tab", params.get("tab") || "all");
    next.set("sort", params.get("sort") || "newest");
    for (const key of ["q", "category", "status", "mode", "ticket"]) {
      const value = params.get(key);
      if (value) next.set(key, value);
    }
    return next.toString();
  }, [params]);

  useEffect(() => {
    if (restored.current) return;
    restored.current = true;
    if (params.toString()) {
      window.sessionStorage.setItem("fdf-my-events-query", params.toString());
      return;
    }
    const saved = window.sessionStorage.getItem("fdf-my-events-query");
    if (saved) router.replace(`${pathname}?${saved}`, { scroll: false });
  }, [params, pathname, router]);

  useEffect(() => {
    setSearch(params.get("q") || "");
  }, [params]);

  useEffect(() => {
    const current = params.get("q") || "";
    if (search.trim() === current) return;
    const timer = window.setTimeout(() => {
      update({ q: search.trim() || null });
    }, 320);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  useEffect(() => {
    const id = ++requestId.current;
    const controller = new AbortController();
    setLoading(true);
    setError("");
    api<Listing>(`/api/women-events/host/events?${query}`, { signal: controller.signal })
      .then((result) => {
        if (id !== requestId.current) return;
        setData(result);
        const currentPage = Number(params.get("page") || "1");
        if (result.page !== currentPage) {
          const next = new URLSearchParams(params.toString());
          next.set("page", String(result.page));
          router.replace(`${pathname}?${next.toString()}`, { scroll: false });
        }
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted || id !== requestId.current) return;
        console.error("Unable to load organizer events", err instanceof Error ? err.message : "request failed");
        setError("Unable to load your events.");
      })
      .finally(() => {
        if (id === requestId.current) setLoading(false);
      });
    return () => controller.abort();
  }, [query, reload, pathname, router, params]);

  useEffect(() => {
    if (!moreOpen) return;
    function onDoc(eventClick: MouseEvent) {
      if (!moreRef.current?.contains(eventClick.target as Node)) setMoreOpen(false);
    }
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [moreOpen]);

  function update(values: Record<string, string | null>, resetPage = true) {
    const next = new URLSearchParams(params.toString());
    Object.entries(values).forEach(([key, value]) => {
      if (!value) next.delete(key);
      else next.set(key, value);
    });
    if (resetPage) next.set("page", "1");
    const serialized = next.toString();
    window.sessionStorage.setItem("fdf-my-events-query", serialized);
    router.replace(`${pathname}?${serialized}`, { scroll: false });
  }

  function clearFilters() {
    setSearch("");
    const tab = params.get("tab");
    const next = new URLSearchParams();
    if (tab && tab !== "all") next.set("tab", tab);
    const serialized = next.toString();
    window.sessionStorage.setItem("fdf-my-events-query", serialized);
    router.replace(serialized ? `${pathname}?${serialized}` : pathname, { scroll: false });
  }

  function rememberList() {
    window.sessionStorage.setItem("fdf-my-events-query", params.toString());
  }

  const tab = params.get("tab") || "all";
  const filtersActive = Boolean(
    params.get("q") ||
      params.get("category") ||
      params.get("status") ||
      params.get("mode") ||
      params.get("ticket") ||
      (params.get("sort") && params.get("sort") !== "newest"),
  );

  const chips = [
    params.get("q") ? { key: "q", label: params.get("q") || "" } : null,
    params.get("category") ? { key: "category", label: params.get("category") || "" } : null,
    params.get("mode") ? { key: "mode", label: modeLabel(params.get("mode") || "") } : null,
    params.get("ticket") ? { key: "ticket", label: params.get("ticket") === "PAID" ? "Paid" : "Free" } : null,
    params.get("status") ? { key: "status", label: statusView(params.get("status") || "").label } : null,
  ].filter((chip): chip is { key: string; label: string } => Boolean(chip));

  const filterFields = (
    <>
      <label className="grid gap-1 text-xs font-medium text-[#64748B]">
        Category
        <select aria-label="Category" value={params.get("category") || ""} onChange={(event) => update({ category: event.target.value || null })} className={`${fieldClass} w-full`}>
          <option value="">All categories</option>
          {(data?.categories || []).map((category) => (
            <option key={category} value={category}>{category}</option>
          ))}
        </select>
      </label>
      <label className="grid gap-1 text-xs font-medium text-[#64748B]">
        Event Mode
        <select aria-label="Event Mode" value={params.get("mode") || ""} onChange={(event) => update({ mode: event.target.value || null })} className={`${fieldClass} w-full`}>
          <option value="">All modes</option>
          <option value="IN_PERSON">In Person</option>
          <option value="ONLINE">Online</option>
          <option value="HYBRID">Hybrid</option>
        </select>
      </label>
      <label className="grid gap-1 text-xs font-medium text-[#64748B]">
        Ticket Type
        <select aria-label="Ticket Type" value={params.get("ticket") || ""} onChange={(event) => update({ ticket: event.target.value || null })} className={`${fieldClass} w-full`}>
          <option value="">All ticket types</option>
          <option value="FREE">Free</option>
          <option value="PAID">Paid</option>
        </select>
      </label>
      <label className="grid gap-1 text-xs font-medium text-[#64748B]">
        Sort By
        <select aria-label="Sort By" value={params.get("sort") || "newest"} onChange={(event) => update({ sort: event.target.value === "newest" ? null : event.target.value })} className={`${fieldClass} w-full`}>
          <option value="newest">Newest first</option>
          <option value="oldest">Oldest first</option>
          <option value="start_asc">Start date, earliest</option>
          <option value="start_desc">Start date, latest</option>
          <option value="title">Title A–Z</option>
        </select>
      </label>
      {tab === "all" ? (
        <label className="grid gap-1 text-xs font-medium text-[#64748B]">
          Status
          <select aria-label="Event Status" value={params.get("status") || ""} onChange={(event) => update({ status: event.target.value || null })} className={`${fieldClass} w-full`}>
            <option value="">All statuses</option>
            <option value="PUBLISHED">Published</option>
            <option value="PENDING_REVIEW">Pending Review</option>
            <option value="CHANGES_REQUESTED">Changes Requested</option>
            <option value="DRAFT">Draft</option>
            <option value="REJECTED">Rejected</option>
            <option value="CANCELLED">Cancelled</option>
            <option value="COMPLETED">Completed</option>
          </select>
        </label>
      ) : null}
    </>
  );

  return (
    <div className="org-events text-[#334155]">
      <style>{`
        .org-events-row { transition: background-color 180ms ease; }
        .org-events-row:hover { background: #FFF1F2; }
        @media (prefers-reduced-motion: reduce) {
          .org-events *, .org-events-row { transition-duration: 0.01ms !important; animation-duration: 0.01ms !important; }
        }
      `}</style>

      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-[26px] font-semibold tracking-tight text-[#0F172A]">My Events</h1>
          <p className="mt-1 text-sm text-[#64748B]">Create, organize and manage your upcoming experiences.</p>
        </div>
        <Link href="/women-events/host/create-event" className={`${primaryBtn} h-11 shrink-0 px-4`}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          Create Event
        </Link>
      </header>

      <div className="mt-4 flex max-w-full gap-1 overflow-x-auto border-b border-[#E2E8F0]">
        {TABS.map(([key, label, countKey]) => {
          const count = data?.counts?.[countKey];
          return (
            <button
              key={key}
              type="button"
              onClick={() => update({ tab: key === "all" ? null : key, status: key === "all" ? params.get("status") : null })}
              className={`relative min-h-11 shrink-0 px-3 text-sm font-medium transition duration-200 ${tab === key ? "text-[#BE123C]" : "text-[#64748B] hover:text-[#0F172A]"}`}
            >
              {label}
              {typeof count === "number" ? <span className="ml-1.5 text-xs font-semibold text-[#94A3B8]">{count}</span> : null}
              {tab === key ? <span className="absolute inset-x-2 bottom-0 h-0.5 rounded-full bg-[#F43F5E]" /> : null}
            </button>
          );
        })}
      </div>

      <div className="mt-3 flex min-w-0 items-center gap-2">
        <label className="relative min-w-0 w-full max-w-[300px] flex-1">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8]" aria-hidden="true" />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search events"
            aria-label="Search events"
            className={`${fieldClass} w-full`}
            style={{ paddingLeft: 34, paddingRight: 32 }}
          />
          {search ? (
            <button
              type="button"
              aria-label="Clear search"
              className="absolute right-1.5 top-1/2 grid h-7 w-7 -translate-y-1/2 place-items-center rounded-md text-[#64748B] hover:bg-[#FFF1F2] hover:text-[#BE123C]"
              onClick={() => {
                setSearch("");
                update({ q: null });
              }}
            >
              <X className="h-3.5 w-3.5" />
            </button>
          ) : null}
        </label>
        <div className="hidden min-w-0 flex-1 items-center gap-2 lg:flex">
          <select aria-label="Category" value={params.get("category") || ""} onChange={(event) => update({ category: event.target.value || null })} className={`${fieldClass} w-[158px]`}>
            <option value="">All categories</option>
            {(data?.categories || []).map((category) => (
              <option key={category} value={category}>{category}</option>
            ))}
          </select>
          <select aria-label="Event Mode" value={params.get("mode") || ""} onChange={(event) => update({ mode: event.target.value || null })} className={`${fieldClass} w-[124px]`}>
            <option value="">All modes</option>
            <option value="IN_PERSON">In Person</option>
            <option value="ONLINE">Online</option>
            <option value="HYBRID">Hybrid</option>
          </select>
          <select aria-label="Ticket Type" value={params.get("ticket") || ""} onChange={(event) => update({ ticket: event.target.value || null })} className={`${fieldClass} w-[132px]`}>
            <option value="">All ticket types</option>
            <option value="FREE">Free</option>
            <option value="PAID">Paid</option>
          </select>
          <select aria-label="Sort By" value={params.get("sort") || "newest"} onChange={(event) => update({ sort: event.target.value === "newest" ? null : event.target.value })} className={`${fieldClass} w-[158px]`}>
            <option value="newest">Newest first</option>
            <option value="oldest">Oldest first</option>
            <option value="start_asc">Start date, earliest</option>
            <option value="start_desc">Start date, latest</option>
            <option value="title">Title A–Z</option>
          </select>
          <div className="relative" ref={moreRef}>
            <button type="button" className={secondaryBtn} aria-expanded={moreOpen} onClick={() => setMoreOpen((value) => !value)}>
              <Filter className="h-4 w-4" aria-hidden="true" />
              More Filters
            </button>
            {moreOpen ? (
              <div className="absolute right-0 z-30 mt-1 w-64 rounded-lg border border-[#E2E8F0] bg-white p-3 shadow-[0_8px_24px_rgba(15,23,42,0.08)]">
                {tab === "all" ? (
                  <label className="grid gap-1 text-xs font-medium text-[#64748B]">
                    Status
                    <select aria-label="Event Status" value={params.get("status") || ""} onChange={(event) => update({ status: event.target.value || null })} className={`${fieldClass} w-full`}>
                      <option value="">All statuses</option>
                      <option value="PUBLISHED">Published</option>
                      <option value="PENDING_REVIEW">Pending Review</option>
                      <option value="CHANGES_REQUESTED">Changes Requested</option>
                      <option value="DRAFT">Draft</option>
                      <option value="REJECTED">Rejected</option>
                      <option value="CANCELLED">Cancelled</option>
                      <option value="COMPLETED">Completed</option>
                    </select>
                  </label>
                ) : (
                  <p className="text-xs leading-5 text-[#64748B]">Status is set by the selected tab. Additional statuses are available from All Events.</p>
                )}
              </div>
            ) : null}
          </div>
        </div>
        <button type="button" className={`${secondaryBtn} ml-auto lg:hidden`} onClick={() => setSheetOpen(true)} aria-label="Open filters">
          <Filter className="h-4 w-4" aria-hidden="true" />
          <span className="hidden sm:inline">Filters</span>
        </button>
      </div>

      {filtersActive ? (
        <div className="mt-2 flex flex-wrap items-center gap-2">
          {chips.map((chip) => (
            <button
              key={chip.key}
              type="button"
              className="inline-flex h-7 items-center gap-1 rounded-md border border-[#FECDD3] bg-[#FFF1F2] px-2 text-xs font-medium text-[#BE123C]"
              onClick={() => {
                if (chip.key === "q") setSearch("");
                update({ [chip.key]: null });
              }}
            >
              {chip.label}
              <X className="h-3 w-3" aria-hidden="true" />
              <span className="sr-only">Remove filter</span>
            </button>
          ))}
          <button type="button" className="text-xs font-semibold text-[#BE123C] hover:underline" onClick={clearFilters}>
            Clear Filters
          </button>
        </div>
      ) : null}

      {sheetOpen ? (
        <div className="fixed inset-0 z-40 lg:hidden">
          <button type="button" aria-label="Close filters" className="absolute inset-0 bg-[#0F172A]/30" onClick={() => setSheetOpen(false)} />
          <div className="absolute inset-x-0 bottom-0 max-h-[85vh] space-y-3 overflow-y-auto rounded-t-2xl bg-white p-4 shadow-[0_-8px_24px_rgba(15,23,42,0.12)]">
            <div className="flex items-center justify-between">
              <p className="text-base font-semibold text-[#0F172A]">Filters</p>
              <button type="button" aria-label="Close filter sheet" onClick={() => setSheetOpen(false)} className="grid h-11 w-11 place-items-center rounded-md hover:bg-[#FFF1F2]">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid gap-3">{filterFields}</div>
            <div className="flex gap-2 pb-2">
              <button type="button" className={`${secondaryBtn} h-11 flex-1`} onClick={() => { clearFilters(); setSheetOpen(false); }}>
                Reset
              </button>
              <button type="button" className={`${primaryBtn} h-11 flex-1`} onClick={() => setSheetOpen(false)}>
                Apply Filters
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {error ? (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border border-[#E2E8F0] bg-white px-3 py-2.5">
          <p className="text-sm font-medium text-[#DC2626]">Unable to load your events.</p>
          <button type="button" className={secondaryBtn} onClick={() => setReload((value) => value + 1)}>Retry</button>
        </div>
      ) : null}

      {!error ? (
        <p className="mt-3 text-xs font-medium text-[#64748B]">
          {data && !loading ? `${data.total} ${data.total === 1 ? "event" : "events"}` : "Loading events"}
        </p>
      ) : null}

      {!error ? (
        <div className="mt-2 hidden grid-cols-[minmax(0,2.1fr)_minmax(128px,0.9fr)_108px_88px_132px_196px] gap-3 border-b border-[#E2E8F0] px-2 pb-2 text-[11px] font-semibold uppercase tracking-wide text-[#64748B] xl:grid">
          <span>Event</span>
          <span>Date & Time</span>
          <span>Event Mode</span>
          <span>Ticket Type</span>
          <span>Status</span>
          <span className="text-right">Actions</span>
        </div>
      ) : null}

      {loading && !error ? (
        <div className="divide-y divide-[#E2E8F0]" aria-hidden="true">
          {Array.from({ length: 5 }).map((_, index) => (
            <div key={index} className="flex h-[84px] items-center gap-3 px-2">
              <div className="h-[58px] w-20 animate-pulse rounded-lg bg-slate-100" />
              <div className="min-w-0 flex-1 space-y-2">
                <div className="h-3.5 w-2/5 animate-pulse rounded bg-slate-100" />
                <div className="h-3 w-1/4 animate-pulse rounded bg-slate-100" />
              </div>
            </div>
          ))}
        </div>
      ) : null}

      {!loading && !error && data && data.items.length === 0 ? (
        <div className="border-y border-[#E2E8F0] px-2 py-8 text-center">
          <p className="text-sm font-semibold text-[#0F172A]">{filtersActive || tab !== "all" ? "No matching events." : "Your next event starts here."}</p>
          <p className="mt-1 text-sm text-[#64748B]">
            {filtersActive || tab !== "all" ? "Try adjusting your search or filters." : "Create an event and bring your community together."}
          </p>
          {filtersActive || tab !== "all" ? (
            <button type="button" className={`${secondaryBtn} mt-4`} onClick={clearFilters}>Clear Filters</button>
          ) : (
            <Link href="/women-events/host/create-event" className={`${primaryBtn} mt-4`}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              Create Event
            </Link>
          )}
        </div>
      ) : null}

      {!loading && !error && data && data.items.length > 0 ? (
        <div className="divide-y divide-[#E2E8F0] border-b border-[#E2E8F0] bg-white">
          {data.items.map((event) => {
            const status = statusView(event.displayStatus);
            const primaryHref = event.status === "DRAFT" || canEdit(event.status)
              ? `/women-events/host/create-event?draftId=${event.id}`
              : event.status === "PUBLISHED" || event.status === "CANCELLED" || event.status === "COMPLETED" || event.displayStatus === "COMPLETED"
                ? `/women-events/${event.id}`
                : `/women-events/organizer/registrations?eventId=${event.id}`;
            const primaryLabel = event.status === "DRAFT" ? "Continue Editing" : canEdit(event.status) ? "Edit Event" : "View Details";
            return (
              <article key={event.id} className="org-events-row grid items-center gap-3 px-2 py-3 xl:min-h-[84px] xl:grid-cols-[minmax(0,2.1fr)_minmax(128px,0.9fr)_108px_88px_132px_196px]">
                <div className="flex min-w-0 items-center gap-3">
                  <Cover src={event.coverImage} title={event.title} startsAt={event.startsAt} />
                  <div className="min-w-0">
                    <p className="truncate text-[15px] font-semibold text-[#0F172A]">{event.title}</p>
                    <p className="truncate text-xs text-[#64748B]">{event.category}</p>
                    <p className="mt-1 text-xs text-[#64748B] xl:hidden">
                      {formatDate(event.startsAt)} · {formatTime(event.startsAt)} · {modeLabel(event.mode)} · {event.ticketType === "PAID" ? "Paid" : "Free"}
                    </p>
                    {event.status === "REJECTED" && event.reviewNote ? (
                      <p className="mt-1 text-xs font-medium text-[#DC2626]">{event.reviewNote}</p>
                    ) : null}
                    <span className={`mt-1 inline-flex items-center gap-1.5 text-xs font-semibold xl:hidden ${status.text}`}>
                      <span className={`h-1.5 w-1.5 rounded-full ${status.dot}`} />
                      {status.label}
                    </span>
                  </div>
                </div>
                <div className="hidden text-[13px] text-[#334155] xl:block">
                  <p>{formatDate(event.startsAt)}</p>
                  <p className="text-xs text-[#64748B]">{formatTime(event.startsAt)}</p>
                </div>
                <p className="hidden text-[13px] text-[#334155] xl:block">{modeLabel(event.mode)}</p>
                <p className="hidden text-[13px] font-medium text-[#334155] xl:block">{event.ticketType === "PAID" ? "Paid" : "Free"}</p>
                <div className="hidden xl:block">
                  <span className={`inline-flex items-center gap-1.5 text-xs font-semibold ${status.text}`}>
                    <span className={`h-1.5 w-1.5 rounded-full ${status.dot}`} />
                    {status.label}
                  </span>
                </div>
                <div className="flex items-center justify-end gap-2">
                  <Link href={primaryHref} onClick={rememberList} className={`${primaryBtn} px-3`}>
                    {primaryLabel}
                  </Link>
                  <EventActions event={event} returnQuery={params.toString()} onDeleted={() => setReload((value) => value + 1)} />
                </div>
              </article>
            );
          })}
        </div>
      ) : null}

      {!error && data && !loading ? (
        <OrganizerPagination
          page={data.page}
          pageSize={data.pageSize}
          total={data.total}
          pageCount={data.pageCount}
          noun="events"
          pageSizes={[5, 10, 20, 50]}
          onPage={(page) => update({ page: String(page) }, false)}
          onPageSize={(size) => update({ pageSize: String(size), page: "1" }, false)}
        />
      ) : null}
    </div>
  );
}
