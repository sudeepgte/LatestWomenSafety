"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  CalendarDays,
  CheckCircle2,
  Clock3,
  FileEdit,
  MoreHorizontal,
  Plus,
  ScanLine,
  Ticket,
  Users,
  XCircle,
} from "lucide-react";
import { api } from "@/lib/api-client";
import { useQueryClient } from "@tanstack/react-query";
import { OrganizerPagination } from "@/components/women-events/organizer-pagination";

export type OrganizerEventRow = {
  id: string;
  title: string;
  category: string;
  startsAt: string;
  endsAt: string;
  mode: string;
  venue: string | null;
  status: string;
  coverImage: string | null;
  registrationDeadline: string;
  capacity: number;
  soldCount: number;
  confirmedPasses: number;
  confirmedRegistrations: number;
  checkedIn: number;
  unlimited: boolean;
};

export type OrganizerRegistrationRow = {
  id: string;
  eventId: string;
  eventTitle: string;
  memberName: string;
  quantity: number;
  amountMinor: number;
  status: string;
  createdAt: string;
  checkedIn: boolean;
};

export type OrganizerNotificationRow = {
  id: string;
  type: string;
  title: string;
  body: string;
  href: string | null;
  readAt: string | null;
  createdAt: string;
};

export type OrganizerDashboardProps = {
  greeting: string;
  organizerName: string;
  organization: string;
  city: string | null;
  avatarUrl?: string | null;
  verificationStatus: string;
  reviewNote: string | null;
  approved: boolean;
  completion: {
    percentage: number;
    completedCount: number;
    isComplete: boolean;
  };
  stats: {
    totalEvents: number;
    approvedEvents: number;
    pendingEvents: number;
    rejectedEvents: number;
    draftEvents: number;
    totalAttendees: number;
  };
  events: OrganizerEventRow[];
  registrations: OrganizerRegistrationRow[];
  notifications: OrganizerNotificationRow[];
  trend: Array<{ label: string; free: number; paid: number; total: number }>;
  attendance: {
    confirmedRegistrations: number;
    ticketsIssued: number;
    checkedIn: number;
    remainingCapacity: number | null;
  };
};

type EventFilter = "all" | "upcoming" | "published" | "drafts" | "completed";

function formatIst(value: string, options: Intl.DateTimeFormatOptions) {
  return new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", ...options }).format(new Date(value));
}

function formatRelative(value: string) {
  const diffMinutes = Math.max(0, Math.floor((Date.now() - new Date(value).getTime()) / 60_000));
  if (diffMinutes < 1) return "Just now";
  if (diffMinutes < 60) return `${diffMinutes}m ago`;
  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) return `${diffDays}d ago`;
  return formatIst(value, { day: "numeric", month: "short" });
}

function modeLabel(mode: string) {
  if (mode === "ONLINE") return "Online";
  if (mode === "HYBRID") return "Hybrid";
  if (mode === "OFFLINE" || mode === "IN_PERSON") return "In Person";
  return mode.replaceAll("_", " ");
}

function eventStatusLabel(event: OrganizerEventRow, now: number) {
  if (event.status === "DRAFT") return { label: "Draft", tone: "slate" };
  if (event.status === "PENDING_REVIEW") return { label: "Pending Review", tone: "amber" };
  if (event.status === "CHANGES_REQUESTED") return { label: "Changes Requested", tone: "amber" };
  if (event.status === "REJECTED") return { label: "Rejected", tone: "red" };
  if (event.status === "CANCELLED") return { label: "Cancelled", tone: "muted-red" };
  if (event.status === "COMPLETED" || (event.status === "PUBLISHED" && new Date(event.endsAt).getTime() < now)) {
    return { label: "Completed", tone: "slate" };
  }
  if (event.status === "PUBLISHED" && !event.unlimited && event.capacity > 0 && event.soldCount >= event.capacity) {
    return { label: "Sold Out", tone: "amber" };
  }
  if (event.status === "PUBLISHED") return { label: "Published", tone: "green" };
  return { label: event.status.replaceAll("_", " "), tone: "slate" };
}

function statusClass(tone: string) {
  if (tone === "green") return "border-emerald-200 bg-emerald-50 text-emerald-700";
  if (tone === "amber") return "border-amber-200 bg-amber-50 text-amber-800";
  if (tone === "red") return "border-rose-200 bg-rose-50 text-rose-700";
  if (tone === "muted-red") return "border-rose-200 bg-rose-50 text-rose-700";
  return "border-slate-200 bg-slate-100 text-slate-700";
}

function countdownLabel(event: OrganizerEventRow, now: number) {
  if (event.status === "CANCELLED" || event.status === "COMPLETED" || event.status === "REJECTED") return null;
  const start = new Date(event.startsAt).getTime();
  const end = new Date(event.endsAt).getTime();
  if (end <= now) return null;
  if (start <= now) return "Happening now";
  const startDay = formatIst(event.startsAt, { year: "numeric", month: "numeric", day: "numeric" });
  const today = formatIst(new Date(now).toISOString(), { year: "numeric", month: "numeric", day: "numeric" });
  const tomorrowDate = new Date(now + 24 * 60 * 60 * 1000).toISOString();
  const tomorrow = formatIst(tomorrowDate, { year: "numeric", month: "numeric", day: "numeric" });
  const time = formatIst(event.startsAt, { hour: "numeric", minute: "2-digit", hour12: true });
  if (startDay === today) return `Event starts today at ${time}`;
  if (startDay === tomorrow) return `Tomorrow at ${time}`;
  const days = Math.max(1, Math.ceil((start - now) / (24 * 60 * 60 * 1000)));
  return `Starting in ${days} day${days === 1 ? "" : "s"}`;
}

function registrationState(event: OrganizerEventRow, now: number) {
  if (event.status === "CANCELLED") return "Cancelled";
  if (new Date(event.endsAt).getTime() <= now || event.status === "COMPLETED") return "Event ended";
  if (!event.unlimited && event.capacity > 0 && event.soldCount >= event.capacity) return "Sold out";
  if (new Date(event.registrationDeadline).getTime() < now) return "Registration closed";
  if (event.status === "PUBLISHED") return "Registration open";
  return eventStatusLabel(event, now).label;
}

function paymentLabel(row: OrganizerRegistrationRow) {
  if (row.status === "CANCELLED") return "Cancelled";
  if (row.status === "PENDING_PAYMENT") return "Pending payment";
  if (row.status === "REFUNDED") return "Refunded";
  if (row.amountMinor > 0 && row.status === "CONFIRMED") return "Paid";
  if (row.status === "CONFIRMED") return "Free";
  return row.status.replaceAll("_", " ");
}

function canEdit(status: string) {
  return status === "DRAFT" || status === "REJECTED" || status === "CHANGES_REQUESTED";
}

function venueLabel(event: OrganizerEventRow) {
  if (event.mode === "ONLINE") return "Online";
  if (event.mode === "HYBRID") return event.venue ? `Online & ${event.venue}` : "Hybrid";
  return event.venue || "Venue to be announced";
}

function hasCover(src: string | null) {
  return Boolean(src && !src.includes("fight-d-fear-logo"));
}

function DateMark({ startsAt }: { startsAt: string }) {
  return (
    <div className="grid h-16 w-16 shrink-0 place-items-center rounded-xl border border-[var(--rose-border)] bg-[var(--rose-soft)] text-center text-[#BE123C]">
      <span>
        <span className="block text-lg font-bold leading-5">{formatIst(startsAt, { day: "numeric" })}</span>
        <span className="block text-[10px] font-bold uppercase tracking-wide">{formatIst(startsAt, { month: "short" })}</span>
        <span className="block text-[10px] font-semibold uppercase">{formatIst(startsAt, { weekday: "short" })}</span>
      </span>
    </div>
  );
}

function Cover({ src, alt, startsAt, className }: { src: string | null; alt: string; startsAt: string; className: string }) {
  const [failed, setFailed] = useState(false);
  if (!hasCover(src) || failed) return <DateMark startsAt={startsAt} />;
  return <img src={src || ""} alt={alt} className={`object-cover ${className}`} onError={() => setFailed(true)} />;
}

function EventMenu({
  event,
  approved,
  onDeleted,
}: {
  event: OrganizerEventRow;
  approved: boolean;
  onDeleted: (id: string) => void;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [dropUp, setDropUp] = useState(false);
  const [busy, setBusy] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function onDoc(eventClick: MouseEvent) {
      if (!rootRef.current?.contains(eventClick.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [open]);

  async function deleteDraft() {
    if (busy) return;
    if (!window.confirm(`Delete draft "${event.title}"? This cannot be undone.`)) return;
    setBusy(true);
    try {
      await api(`/api/women-events/host/events/${event.id}`, { method: "DELETE" });
      onDeleted(event.id);
      router.refresh();
    } catch {
      setBusy(false);
    }
  }

  const items: Array<{ label: string; href?: string; onClick?: () => void; danger?: boolean }> = [];
  if (event.status === "PUBLISHED" || event.status === "COMPLETED" || event.status === "CANCELLED") {
    items.push({ label: "View Event", href: `/women-events/${event.id}` });
  }
  if (canEdit(event.status)) {
    items.push({ label: event.status === "DRAFT" ? "Continue Draft" : "Edit Event", href: `/women-events/host/create-event?draftId=${event.id}` });
  }
  if (approved) {
    items.push({ label: "Manage Attendees", href: `/women-events/organizer/registrations?eventId=${event.id}` });
  }
  if (event.status === "DRAFT") {
    items.push({ label: "Submit for Review", href: `/women-events/host/create-event?draftId=${event.id}` });
    items.push({ label: "Delete Draft", onClick: () => void deleteDraft(), danger: true });
  }
  if (event.status === "PUBLISHED") {
    items.push({ label: "Scan Tickets", href: `/women-events/organizer/scanner?eventId=${event.id}` });
  }

  return (
    <div className="relative" ref={rootRef}>
      <button
        type="button"
        aria-label={`More options for ${event.title}`}
        aria-expanded={open}
        onClick={() => {
          const rect = rootRef.current?.getBoundingClientRect();
          setDropUp(Boolean(rect && rect.bottom + 168 > window.innerHeight));
          setOpen((value) => !value);
        }}
        className="grid h-9 w-9 place-items-center rounded-xl text-slate-500 transition hover:bg-[var(--rose-soft)] hover:text-[#BE123C] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#F43F5E]"
      >
        <MoreHorizontal className="h-4 w-4" />
      </button>
      {open ? (
        <div className={`absolute right-0 z-20 w-48 overflow-hidden rounded-2xl border border-line bg-white py-1 shadow-xl max-sm:fixed max-sm:inset-x-3 max-sm:bottom-3 max-sm:top-auto max-sm:mt-0 max-sm:mb-0 max-sm:w-auto ${dropUp ? "bottom-full mb-1" : "mt-1"}`}>
          {items.map((item) =>
            item.href ? (
              <Link
                key={item.label}
                href={item.href}
                className="flex min-h-11 items-center px-3 text-sm font-medium text-[#334155] transition hover:bg-[#FFF1F5] hover:text-[#E11D48]"
                onClick={() => setOpen(false)}
              >
                {item.label}
              </Link>
            ) : (
              <button
                key={item.label}
                type="button"
                disabled={busy}
                onClick={item.onClick}
                className={`flex min-h-11 w-full items-center px-3 text-left text-sm font-medium transition hover:bg-rose-50 disabled:opacity-50 ${item.danger ? "text-[#DC2626]" : "text-[#334155]"}`}
              >
                {busy && item.danger ? "Deleting..." : item.label}
              </button>
            ),
          )}
        </div>
      ) : null}
    </div>
  );
}

export function OrganizerDashboard(props: OrganizerDashboardProps) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState<EventFilter>("all");
  const [events, setEvents] = useState(props.events);
  const [notifications, setNotifications] = useState(props.notifications);
  const [eventPage, setEventPage] = useState(1);
  const [notePage, setNotePage] = useState(1);
  const [trendRange, setTrendRange] = useState<"7D" | "14D">("14D");
  const now = Date.now();
  const pageSize = 5;

  useEffect(() => {
    setEvents(props.events);
    setNotifications(props.notifications);
  }, [props.events, props.notifications]);

  const featured = useMemo(() => {
    return [...events]
      .filter((event) => event.status === "PUBLISHED" && new Date(event.endsAt).getTime() > Date.now())
      .sort((a, b) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime())[0] ?? null;
  }, [events]);

  const visibleEvents = useMemo(() => {
    const current = Date.now();
    return events.filter((event) => {
      if (filter === "upcoming") return event.status !== "CANCELLED" && event.status !== "DRAFT" && new Date(event.startsAt).getTime() >= current;
      if (filter === "published") return event.status === "PUBLISHED";
      if (filter === "drafts") return event.status === "DRAFT";
      if (filter === "completed") return event.status === "COMPLETED" || (event.status === "PUBLISHED" && new Date(event.endsAt).getTime() < current);
      return true;
    });
  }, [events, filter]);

  const eventPageCount = Math.max(1, Math.ceil(visibleEvents.length / pageSize));
  const safeEventPage = Math.min(eventPage, eventPageCount);
  const pagedEvents = visibleEvents.slice((safeEventPage - 1) * pageSize, safeEventPage * pageSize);
  const notePageCount = Math.max(1, Math.ceil(notifications.length / pageSize));
  const safeNotePage = Math.min(notePage, notePageCount);
  const pagedNotes = notifications.slice((safeNotePage - 1) * pageSize, safeNotePage * pageSize);
  const recentRegistrations = props.registrations.slice(0, 6);
  const showCompletion = !props.completion.isComplete && props.completion.percentage < 100;
  const verificationLabel =
    props.verificationStatus === "APPROVED"
      ? "Verified organizer"
      : props.verificationStatus === "PENDING_REVIEW"
        ? "Verification under review"
        : props.verificationStatus === "CHANGES_REQUESTED"
          ? "Changes requested"
          : props.verificationStatus === "REJECTED"
            ? "Verification rejected"
            : "Profile not verified";

  const todayFormatted = new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date());

  const initials = props.organizerName
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");

  const trendData = trendRange === "7D" ? props.trend.slice(-7) : props.trend;
  const circumference = 2 * Math.PI * 28;
  const strokeOffset = circumference - (circumference * props.completion.percentage) / 100;

  async function openNotification(note: OrganizerNotificationRow) {
    if (!note.readAt) {
      setNotifications((prev) => prev.map((item) => (item.id === note.id ? { ...item, readAt: new Date().toISOString() } : item)));
      await api("/api/notifications/read", { method: "POST", body: JSON.stringify({ id: note.id }) }).catch(() => undefined);
      void queryClient.invalidateQueries({ queryKey: ["notifications"] });
      router.refresh();
    }
    router.push(note.href || "/women-events/organizer/notifications");
  }

  const stats = [
    { label: "Total Events", value: props.stats.totalEvents, hint: "All events on this organizer account", href: "/women-events/organizer/events", icon: CalendarDays, accent: "border-l-[var(--primary-button)]", iconBg: "bg-[var(--rose-soft)] text-[var(--primary-button)]" },
    { label: "Approved Events", value: props.stats.approvedEvents, hint: "Published and available to manage", href: "/women-events/organizer/events?tab=published", icon: CheckCircle2, accent: "border-l-emerald-500", iconBg: "bg-emerald-50 text-emerald-600" },
    { label: "Pending Events", value: props.stats.pendingEvents, hint: "Awaiting administrator review", href: "/women-events/organizer/events?tab=pending", icon: Clock3, accent: "border-l-amber-500", iconBg: "bg-amber-50 text-amber-600" },
    { label: "Rejected Events", value: props.stats.rejectedEvents, hint: "Returned for organizer updates", href: "/women-events/organizer/events?status=REJECTED", icon: XCircle, accent: "border-l-rose-500", iconBg: "bg-rose-50 text-rose-600" },
    { label: "Draft Events", value: props.stats.draftEvents, hint: "Saved and not yet submitted", href: "/women-events/organizer/drafts", icon: FileEdit, accent: "border-l-slate-500", iconBg: "bg-slate-100 text-slate-600" },
    { label: "Total Attendees", value: props.stats.totalAttendees, hint: "Confirmed passes across events", href: "/women-events/organizer/registrations", icon: Users, accent: "border-l-[var(--primary-button)]", iconBg: "bg-[var(--rose-soft)] text-[var(--primary-button)]" },
  ];

  const checkInPercent = props.attendance.ticketsIssued === 0 ? 0 : Math.round((props.attendance.checkedIn / props.attendance.ticketsIssued) * 100);

  return (
    <div className="min-w-0 max-w-full space-y-6 text-[#334155]">
      <section className="relative overflow-hidden rounded-3xl border border-[var(--rose-border)] bg-gradient-to-br from-white via-white to-[var(--rose-soft)] p-5 shadow-sm sm:p-7">
        <div aria-hidden="true" className="pointer-events-none absolute -top-16 -right-16 h-48 w-48 rounded-full bg-[#FFE4E6]/60 blur-2xl" />
        <div className="relative flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex min-w-0 flex-col gap-4 sm:flex-row sm:items-center">
            {props.avatarUrl ? (
              <img src={props.avatarUrl} alt={props.organizerName} className="h-20 w-20 shrink-0 rounded-2xl border border-[var(--rose-border)] object-cover shadow-sm" />
            ) : (
              <span className="grid h-20 w-20 shrink-0 place-items-center rounded-2xl border border-[var(--rose-border)] bg-[#0F172A] text-xl font-bold text-white shadow-sm">
                {initials || "EH"}
              </span>
            )}
            <div className="min-w-0 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="font-bold tracking-[0.14em] text-[var(--primary-button)] uppercase">Event workspace</span>
                <span className="text-muted">·</span>
                <span className="font-medium text-[var(--text-gray)]">{todayFormatted}</span>
              </div>
              <h1 className="text-2xl font-bold tracking-tight text-[var(--navy)] sm:text-3xl [overflow-wrap:anywhere]">
                {props.greeting}, {props.organizerName}
              </h1>
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="font-semibold text-[var(--navy)] [overflow-wrap:anywhere]">{props.organization}</span>
                {props.city ? (
                  <>
                    <span className="text-muted">·</span>
                    <span className="text-[var(--text-gray)]">{props.city}</span>
                  </>
                ) : null}
                <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${props.approved ? "border-emerald-200 bg-emerald-50 text-emerald-700" : "border-amber-200 bg-amber-50 text-amber-800"}`}>
                  {verificationLabel}
                </span>
              </div>
              <p className="text-xs text-[var(--text-gray)]">Manage upcoming events, attendee check-in and organizer activity.</p>
            </div>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-2.5">
            {props.approved ? (
              <Link href="/women-events/host/create-event" className="bg-brand inline-flex min-h-[40px] items-center gap-1.5 px-4 text-xs font-bold shadow-sm">
                <Plus className="h-3.5 w-3.5" />
                <span>Create Event</span>
              </Link>
            ) : null}
            <Link href={props.approved ? "/women-events/organizer/events" : "/women-events/organizer/profile-completion"} className="btn-secondary inline-flex min-h-[40px] items-center gap-1.5 px-4 text-xs font-bold">
              <CalendarDays className="h-3.5 w-3.5" />
              <span>{props.approved ? "My Events" : "Complete Profile"}</span>
            </Link>
          </div>
        </div>
      </section>

      {props.verificationStatus === "REJECTED" || props.verificationStatus === "CHANGES_REQUESTED" ? (
        <section className="surface flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-2">
            <AlertTriangle className="mt-0.5 h-4 w-4 text-[#DC2626]" />
            <div>
              <p className="text-sm font-semibold text-[var(--navy)]">Profile verification needs attention</p>
              <p className="text-sm text-[var(--text-gray)]">{props.reviewNote || "Please review and update your profile details."}</p>
            </div>
          </div>
          <Link href="/women-events/organizer/profile-completion" className="bg-brand inline-flex min-h-[40px] items-center px-4 text-xs font-bold">
            Edit and resubmit
          </Link>
        </section>
      ) : props.verificationStatus === "PENDING_REVIEW" ? (
        <section className="surface p-4">
          <p className="text-sm font-semibold text-[var(--navy)]">Profile pending admin verification</p>
          <p className="text-sm text-[var(--text-gray)]">Event creation unlocks after an administrator approves this organizer profile.</p>
        </section>
      ) : null}

      {showCompletion ? (
        <section className="surface flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <div className="relative h-16 w-16 shrink-0">
              <svg viewBox="0 0 64 64" className="h-16 w-16 -rotate-90" aria-hidden="true">
                <circle cx="32" cy="32" r="28" stroke="#FFE4E6" strokeWidth="6" fill="none" />
                <circle cx="32" cy="32" r="28" stroke="#F43F5E" strokeWidth="6" fill="none" strokeLinecap="round" strokeDasharray={circumference} strokeDashoffset={strokeOffset} />
              </svg>
              <span className="absolute inset-0 grid place-items-center text-xs font-bold text-[var(--navy)]">{props.completion.percentage}%</span>
            </div>
            <div className="min-w-0">
              <p className="text-sm font-bold text-[var(--navy)]">Profile completion</p>
              <p className="text-xs text-[var(--text-gray)]">{props.completion.completedCount} of 11 sections completed</p>
              <p className="mt-1 text-xs text-muted">
                {props.approved ? "Verification is approved. Remaining profile sections can still be completed." : "Complete the remaining sections and submit the profile for verification."}
              </p>
            </div>
          </div>
          <Link href="/women-events/organizer/profile-completion" className="btn-secondary inline-flex min-h-[40px] shrink-0 items-center px-4 text-xs font-bold">
            Complete Profile
          </Link>
        </section>
      ) : null}

      <section aria-label="Event performance" className="grid min-w-0 gap-3.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        {stats.map((stat) => {
          const Icon = stat.icon;
          return (
            <Link key={stat.label} href={stat.href} className={`surface group min-w-0 border-l-4 ${stat.accent} p-4 transition duration-200 hover:-translate-y-0.5 hover:shadow-md motion-reduce:transition-none`}>
              <div className="flex items-center justify-between gap-2">
                <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl ${stat.iconBg}`}>
                  <Icon className="h-4 w-4" />
                </span>
                <ArrowRight className="h-3.5 w-3.5 text-muted opacity-0 transition group-hover:opacity-100" />
              </div>
              <p className="mt-3 text-xs font-semibold text-muted">{stat.label}</p>
              <p className="mt-1 text-2xl font-bold tracking-tight text-[var(--navy)]">{stat.value}</p>
              <p className="mt-1 text-[11px] text-[var(--text-gray)]">{stat.hint}</p>
            </Link>
          );
        })}
      </section>

      <div className="grid min-w-0 items-start gap-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <section className="surface min-w-0 space-y-4 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
            <div>
              <h2 className="text-base font-bold text-[var(--navy)]">Featured upcoming event</h2>
              <p className="text-xs text-muted">The next published event on your calendar.</p>
            </div>
            {props.approved ? (
              <Link href="/women-events/organizer/events" className="text-xs font-bold text-[var(--primary-button)] hover:underline">
                All Events →
              </Link>
            ) : null}
          </div>
          {featured ? (
            <article className="flex flex-col gap-4 rounded-2xl border border-line bg-[#f8fafc] p-3.5 sm:flex-row sm:items-start">
              <Cover src={featured.coverImage} alt={featured.title} startsAt={featured.startsAt} className="h-16 w-[88px] shrink-0 rounded-xl border border-line" />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wide text-[var(--primary-button)]">{featured.category}</span>
                  <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${statusClass(eventStatusLabel(featured, now).tone)}`}>
                    {eventStatusLabel(featured, now).label}
                  </span>
                </div>
                <h3 className="mt-1 text-base font-bold text-[var(--navy)]">{featured.title}</h3>
                <p className="mt-1 text-xs text-[var(--text-gray)]">
                  {formatIst(featured.startsAt, { weekday: "short", day: "numeric", month: "short", year: "numeric" })}
                  {" · "}
                  {formatIst(featured.startsAt, { hour: "numeric", minute: "2-digit", hour12: true })}
                  {" · "}
                  {modeLabel(featured.mode)}
                </p>
                <p className="mt-1 text-xs text-[var(--text-gray)]">{venueLabel(featured)}</p>
                {countdownLabel(featured, now) ? <p className="mt-1 text-xs font-semibold text-[#BE123C]">{countdownLabel(featured, now)}</p> : null}
                <p className="mt-2 text-xs text-[#334155]">
                  {featured.confirmedPasses} registered
                  {featured.unlimited ? " · Unlimited capacity" : ` · ${Math.max(0, featured.capacity - featured.soldCount)} seats left`}
                  {" · "}
                  {registrationState(featured, now)}
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Link href={`/women-events/organizer/registrations?eventId=${featured.id}`} className="bg-brand inline-flex min-h-[40px] items-center px-4 text-xs font-bold">
                    Manage Attendees
                  </Link>
                  <Link href={`/women-events/${featured.id}`} className="btn-secondary inline-flex min-h-[40px] items-center px-4 text-xs font-bold">
                    View Event
                  </Link>
                  {featured.status === "PUBLISHED" ? (
                    <Link href={`/women-events/organizer/scanner?eventId=${featured.id}`} className="btn-secondary inline-flex min-h-[40px] items-center gap-1.5 px-4 text-xs font-bold">
                      <ScanLine className="h-3.5 w-3.5" />
                      Scan Tickets
                    </Link>
                  ) : null}
                </div>
              </div>
            </article>
          ) : (
            <div className="rounded-2xl border border-dashed border-slate-200 bg-[#f8fafc] px-5 py-8 text-center">
              <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-[var(--rose-soft)] text-[var(--primary-button)]">
                <CalendarDays className="h-5 w-5" />
              </div>
              <h3 className="mt-3 text-sm font-bold text-[var(--navy)]">No upcoming published event</h3>
              <p className="mt-1 text-xs text-muted">Published events with a future end time will appear here.</p>
            </div>
          )}
        </section>

        <section className="surface min-w-0 space-y-4 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
            <div className="min-w-0">
              <h2 className="text-base font-bold text-[var(--navy)]">Attendance overview</h2>
              <p className="text-xs text-muted">Confirmed registrations, issued tickets and check-ins.</p>
            </div>
            {props.approved ? (
              <Link href="/women-events/organizer/scanner" className="shrink-0 whitespace-nowrap text-xs font-bold text-[var(--primary-button)] hover:underline">
                Scan Tickets →
              </Link>
            ) : null}
          </div>
          <dl className="grid grid-cols-2 gap-3 text-xs">
            {[
              { label: "Confirmed registrations", value: props.attendance.confirmedRegistrations as string | number, icon: Users },
              { label: "Tickets issued", value: props.attendance.ticketsIssued as string | number, icon: Ticket },
              { label: "Checked-in attendees", value: props.attendance.checkedIn as string | number, icon: CheckCircle2 },
              { label: "Remaining capacity", value: (props.attendance.remainingCapacity === null ? "Unlimited" : props.attendance.remainingCapacity) as string | number, icon: CalendarDays },
            ].map((item) => {
              const Glyph = item.icon;
              return (
                <div key={item.label} className="rounded-xl border border-line bg-[#f8fafc] p-3">
                  <dt className="flex items-center gap-1.5 text-muted">
                    <Glyph className="h-3.5 w-3.5 text-[var(--primary-button)]" />
                    {item.label}
                  </dt>
                  <dd className="mt-1 text-lg font-bold text-[var(--navy)]">{item.value}</dd>
                </div>
              );
            })}
          </dl>
          <div>
            <div className="mb-1 flex justify-between text-xs text-muted">
              <span>Check-in progress</span>
              <span>{props.attendance.ticketsIssued === 0 ? "No tickets issued" : `${checkInPercent}%`}</span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-[#FFE4E6]">
              <div className="h-full rounded-full bg-[#F43F5E] transition-[width] duration-300" style={{ width: `${Math.min(100, checkInPercent)}%` }} />
            </div>
          </div>
        </section>
      </div>

      <section className="surface min-w-0 space-y-4 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-3">
          <div>
            <h2 className="text-base font-bold text-[var(--navy)]">Registration trend</h2>
            <p className="text-xs text-muted">Confirmed registration passes in the selected window.</p>
          </div>
          <div className="inline-flex rounded-xl border border-line bg-[#f8fafc] p-1 text-xs font-semibold">
            {(["7D", "14D"] as const).map((range) => (
              <button
                key={range}
                type="button"
                onClick={() => setTrendRange(range)}
                className={`rounded-lg px-2.5 py-1 transition ${trendRange === range ? "bg-white text-[var(--navy)] shadow-2xs" : "text-muted hover:text-[var(--navy)]"}`}
              >
                {range === "7D" ? "Last 7 Days" : "Last 14 Days"}
              </button>
            ))}
          </div>
        </div>
        {trendData.some((point) => point.total > 0) ? (
          <div className="h-44 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={trendData} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                <CartesianGrid stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="label" tick={{ fill: "#64748B", fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fill: "#94A3B8", fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip />
                <Area type="monotone" dataKey="total" name="Confirmed passes" stroke="#F43F5E" fill="#FFE4E6" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-slate-200 bg-[#f8fafc] px-5 py-6 text-center">
            <p className="text-sm font-bold text-[var(--navy)]">No confirmed registrations in this period.</p>
            <p className="mt-1 text-xs text-muted">Confirmed bookings will appear here automatically.</p>
          </div>
        )}
      </section>

      <div className="grid min-w-0 items-start gap-5 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <section id="your-events" className="surface min-w-0 space-y-4 p-5">
          <div className="flex flex-wrap items-end justify-between gap-3 border-b border-line pb-3">
            <div>
              <h2 className="text-base font-bold text-[var(--navy)]">Recent Events</h2>
              <p className="text-xs text-muted">Manage schedule, status and attendees.</p>
            </div>
            {props.approved ? (
              <Link href="/women-events/organizer/events" className="text-xs font-bold text-[var(--primary-button)] hover:underline">
                View All Events →
              </Link>
            ) : null}
          </div>
          <div className="flex gap-1 overflow-x-auto pb-1">
            {([
              ["all", "All Events"],
              ["upcoming", "Upcoming"],
              ["published", "Published"],
              ["drafts", "Drafts"],
              ["completed", "Completed"],
            ] as Array<[EventFilter, string]>).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => {
                  setFilter(key);
                  setEventPage(1);
                }}
                className={`min-h-9 shrink-0 rounded-lg px-2.5 text-xs font-semibold transition ${filter === key ? "bg-[var(--rose-soft)] text-[var(--primary-button)]" : "text-muted hover:text-[var(--navy)]"}`}
              >
                {label}
              </button>
            ))}
          </div>
          {pagedEvents.length === 0 ? (
            <p className="py-6 text-sm text-[var(--text-gray)]">No events match this filter.</p>
          ) : (
            <div className="divide-y divide-line">
              {pagedEvents.map((event) => {
                const status = eventStatusLabel(event, now);
                const detailsHref = event.status === "DRAFT" ? `/women-events/host/create-event?draftId=${event.id}` : event.status === "PUBLISHED" || event.status === "COMPLETED" || event.status === "CANCELLED" ? `/women-events/${event.id}` : "/women-events/organizer/events";
                return (
                  <article key={event.id} className="flex flex-wrap items-center gap-3 py-3">
                    <Cover src={event.coverImage} alt="" startsAt={event.startsAt} className="h-16 w-16 shrink-0 rounded-xl border border-line" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-bold text-[var(--navy)]">{event.title}</p>
                      <p className="truncate text-xs text-[var(--text-gray)]">
                        {event.category} · {formatIst(event.startsAt, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", hour12: true })}
                      </p>
                      <span className={`mt-1 inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-bold sm:hidden ${statusClass(status.tone)}`}>{status.label}</span>
                    </div>
                    <span className={`hidden rounded-full border px-2.5 py-0.5 text-[11px] font-bold sm:inline ${statusClass(status.tone)}`}>{status.label}</span>
                    <Link href={detailsHref} className="btn-secondary inline-flex min-h-9 items-center px-3 text-xs font-semibold">
                      View Details
                    </Link>
                    <EventMenu event={event} approved={props.approved} onDeleted={(id) => setEvents((prev) => prev.filter((item) => item.id !== id))} />
                  </article>
                );
              })}
            </div>
          )}
          <OrganizerPagination
            page={safeEventPage}
            pageSize={pageSize}
            total={visibleEvents.length}
            pageCount={eventPageCount}
            noun="events"
            onPage={setEventPage}
          />
        </section>

        <section className="surface min-w-0 space-y-4 p-5">
          <div className="flex items-end justify-between gap-3 border-b border-line pb-3">
            <div>
              <h2 className="text-base font-bold text-[var(--navy)]">Recent Notifications</h2>
              <p className="text-xs text-muted">Approvals, registrations and organizer updates.</p>
            </div>
            <Link href="/women-events/organizer/notifications" className="text-xs font-bold text-[var(--primary-button)] hover:underline">
              View All Notifications →
            </Link>
          </div>
          {pagedNotes.length === 0 ? (
            <p className="py-6 text-sm text-[var(--text-gray)]">You are all caught up.</p>
          ) : (
            <ol className="divide-y divide-line">
              {pagedNotes.map((note) => (
                <li key={note.id}>
                  <button type="button" onClick={() => void openNotification(note)} className="flex w-full items-start gap-3 py-3 text-left transition hover:bg-[var(--rose-soft)]/60">
                    <span className={`mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-xl ${note.readAt ? "bg-slate-100 text-slate-500" : "bg-[var(--rose-soft)] text-[var(--primary-button)]"}`}>
                      <Bell className="h-4 w-4" />
                    </span>
                    <span className="min-w-0">
                      <span className="flex items-center gap-2">
                        <span className="truncate text-sm font-bold text-[var(--navy)]">{note.title}</span>
                        {!note.readAt ? <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#F43F5E]" aria-label="Unread" /> : null}
                      </span>
                      <span className="mt-0.5 line-clamp-2 block text-xs text-[var(--text-gray)]">{note.body}</span>
                      <span className="mt-1 block text-[11px] text-muted">{formatRelative(note.createdAt)}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ol>
          )}
          <OrganizerPagination
            page={safeNotePage}
            pageSize={pageSize}
            total={notifications.length}
            pageCount={notePageCount}
            noun="notifications"
            onPage={setNotePage}
          />
        </section>
      </div>

      <section className="surface min-w-0 space-y-4 p-5">
        <div className="flex items-end justify-between gap-3 border-b border-line pb-3">
          <div>
            <h2 className="text-base font-bold text-[var(--navy)]">Recent registrations</h2>
            <p className="text-xs text-muted">Latest attendee bookings across your events.</p>
          </div>
          {props.approved ? (
            <Link href="/women-events/organizer/registrations" className="text-xs font-bold text-[var(--primary-button)] hover:underline">
              View All Attendees →
            </Link>
          ) : null}
        </div>
        {recentRegistrations.length === 0 ? (
          <p className="text-sm text-[var(--text-gray)]">No registrations yet.</p>
        ) : (
          <div className="divide-y divide-line">
            {recentRegistrations.map((row) => {
              const rowInitials = row.memberName.split(" ").filter(Boolean).slice(0, 2).map((part) => part[0]?.toUpperCase()).join("") || "A";
              return (
                <div key={row.id} className="flex items-center gap-3 py-3">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[var(--rose-soft)] text-xs font-bold text-[var(--primary-button)]">{rowInitials}</span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold text-[var(--navy)]">{row.memberName}</p>
                    <p className="truncate text-xs text-[var(--text-gray)]">{row.eventTitle} · {row.quantity} pass{row.quantity === 1 ? "" : "es"}</p>
                  </div>
                  <div className="hidden text-right sm:block">
                    <p className="text-xs font-semibold text-[#334155]">{paymentLabel(row)}</p>
                    <p className="text-[11px] text-[var(--text-gray)]">{row.checkedIn ? "Checked in" : "Not checked in"}</p>
                  </div>
                  <p className="hidden text-xs text-muted md:block">{formatIst(row.createdAt, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", hour12: true })}</p>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
