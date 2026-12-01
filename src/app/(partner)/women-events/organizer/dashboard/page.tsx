import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  CalendarDays,
  CalendarHeart,
  CheckCircle2,
  Clock3,
  FileEdit,
  Plus,
  Trophy,
  UserRound,
  Users,
  XCircle,
} from "lucide-react";
import { EventHostShell } from "@/components/women-events/event-host-shell";
import { HostApprovalPopup } from "@/components/women-events/approval-popup";
import { StatusBadge } from "@/components/common/status-badge";
import { formatDay, formatWhen } from "@/lib/time";
import { requirePageUser } from "@/server/auth/page-guard";
import { hostDashboardData } from "@/server/services/event-service";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Event Host Dashboard | Fight D Fear",
};

function formatRelativeTime(date: Date | string): string {
  const target = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(target.getTime())) return "";
  const diffMinutes = Math.max(0, Math.floor((Date.now() - target.getTime()) / 60_000));
  if (diffMinutes < 1) return "Just now";
  if (diffMinutes < 60) return `${diffMinutes}m ago`;
  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) return `${diffDays}d ago`;
  return formatDay(target);
}

export default async function EventHostDashboardPage() {
  const user = await requirePageUser(["EVENT_HOST"]);
  const data = await hostDashboardData(user.id);
  const { host, verification, events, recentNotifications, completion, showApprovalPopup, stats } = data;
  const isApproved = verification?.status === "APPROVED";
  const isRejected = verification?.status === "REJECTED" || verification?.status === "CHANGES_REQUESTED";
  const isPending = verification?.status === "PENDING_REVIEW";

  const statCards = [
    {
      label: "Total Events",
      value: stats.totalEvents,
      icon: CalendarDays,
      iconWrap: "bg-rose-50 text-[#e11d48]",
    },
    {
      label: "Approved Events",
      value: stats.publishedEvents,
      icon: CheckCircle2,
      iconWrap: "bg-emerald-50 text-emerald-600",
    },
    {
      label: "Pending Events",
      value: stats.pendingEvents,
      icon: Clock3,
      iconWrap: "bg-amber-50 text-amber-500",
    },
    {
      label: "Rejected Events",
      value: stats.rejectedEvents,
      icon: XCircle,
      iconWrap: "bg-rose-50 text-rose-500",
    },
    {
      label: "Draft Events",
      value: stats.draftEvents,
      icon: FileEdit,
      iconWrap: "bg-slate-100 text-slate-600",
    },
    {
      label: "Total Attendees",
      value: stats.totalAttendees,
      icon: Users,
      iconWrap: "bg-violet-50 text-violet-600",
    },
  ];

  return (
    <EventHostShell>
      <HostApprovalPopup initialShow={showApprovalPopup} />
      <div className="space-y-5">
        {/* Welcome Banner */}
        <section className="rounded-2xl border border-[#fecdd3] bg-gradient-to-r from-[#fff1f3] via-[#ffe6ea] to-[#ffdbe4] p-5 shadow-[var(--shadow-card)] sm:p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-4 min-w-0">
              <div className="hidden h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-[#fecdd3] bg-white/85 text-[var(--primary-button)] shadow-2xs sm:flex">
                <CalendarHeart className="h-6 w-6" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center rounded-full border border-[#fecdd3] bg-white/80 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-[var(--primary-button)]">
                    WOMEN EVENTS
                  </span>
                  <StatusBadge status={verification?.status || "INCOMPLETE"} />
                </div>
                <h1 className="mt-2 truncate text-xl font-bold tracking-tight text-[var(--navy)] sm:text-2xl">
                  {host?.organization || `Welcome, ${user.name}`}
                </h1>
                <p className="mt-1 text-xs leading-relaxed text-[var(--text-gray)] sm:text-sm">
                  Manage your organizer profile, women safety events, drafts, and attendee check-ins.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <Link
                href="/women-events/organizer/profile-completion"
                className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-[var(--navy)] shadow-2xs transition hover:bg-slate-50"
              >
                <UserRound className="h-3.5 w-3.5 text-[var(--text-gray)]" aria-hidden="true" />
                Profile ({completion.percentage}%)
              </Link>
              {isApproved ? (
                <Link
                  href="/women-events/host/create-event"
                  className="inline-flex items-center gap-1.5 rounded-full bg-[var(--primary-button)] px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-[var(--primary-button-hover)]"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  Create Event
                </Link>
              ) : null}
            </div>
          </div>
        </section>

        {/* Status Banners */}
        {isRejected ? (
          <div className="flex flex-col justify-between gap-4 rounded-2xl border border-rose-200 bg-rose-50 p-4 sm:flex-row sm:items-center sm:p-5">
            <div className="flex items-start gap-3">
              <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" aria-hidden="true" />
              <div>
                <h2 className="text-sm font-bold text-rose-900">Profile Verification Rejected / Changes Requested</h2>
                <p className="mt-1 text-xs text-rose-800">
                  <strong>Admin Reason:</strong> {verification?.reviewNote || "Please review and update your profile details."}
                </p>
              </div>
            </div>
            <Link
              href="/women-events/organizer/profile-completion"
              className="shrink-0 rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-rose-700"
            >
              Edit &amp; Resubmit Profile
            </Link>
          </div>
        ) : isPending ? (
          <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 sm:p-5">
            <Clock3 className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" aria-hidden="true" />
            <div>
              <h2 className="text-sm font-bold text-amber-900">Profile Pending Admin Verification</h2>
              <p className="mt-1 text-xs text-amber-800">
                Your 11-section organizer profile has been submitted and is currently under review. Event creation and management tools will unlock automatically once approved.
              </p>
            </div>
          </div>
        ) : !isApproved ? (
          <div className="flex flex-col justify-between gap-4 rounded-2xl border border-amber-200 bg-amber-50 p-4 sm:flex-row sm:items-center sm:p-5">
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" aria-hidden="true" />
              <div>
                <h2 className="text-sm font-bold text-amber-900">Complete Your Organizer Profile ({completion.percentage}%)</h2>
                <p className="mt-1 text-xs text-amber-800">
                  Complete all 11 sections and submit for admin verification to unlock event creation and publishing.
                </p>
              </div>
            </div>
            <Link
              href="/women-events/organizer/profile-completion"
              className="shrink-0 rounded-xl bg-[var(--primary-button)] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[var(--primary-button-hover)]"
            >
              Continue Profile Completion
            </Link>
          </div>
        ) : null}

        {/* Organizer Profile Completion */}
        <section className="rounded-2xl border border-slate-200/80 bg-white px-5 py-4 shadow-[var(--shadow-card)]">
          <div className="mb-2.5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Trophy className="h-4 w-4 shrink-0 text-amber-500" aria-hidden="true" />
              <span className="text-xs font-semibold text-[var(--navy)] sm:text-sm">
                Organizer Profile Completion
              </span>
            </div>
            <span className="text-xs font-bold text-[var(--primary-button)]">
              {completion.percentage}% ({completion.completedSections.length}/11 Sections)
            </span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#f43f5e] to-[#e11d48] transition-all duration-300"
              style={{ width: `${completion.percentage}%` }}
            />
          </div>
        </section>

        {/* Six Statistics Cards */}
        <section
          aria-label="Event statistics"
          className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 xl:grid-cols-6"
        >
          {statCards.map((card) => {
            const Icon = card.icon;
            return (
              <article
                key={card.label}
                className="flex items-center gap-3.5 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-[var(--shadow-card)]"
              >
                <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${card.iconWrap}`}>
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <p className="truncate text-[11px] font-medium text-[var(--text-gray)]">{card.label}</p>
                  <p className="mt-0.5 text-xl font-bold tracking-tight text-[var(--navy)]">{card.value}</p>
                </div>
              </article>
            );
          })}
        </section>

        {/* Recent Events & Recent Notifications */}
        <div className="grid gap-5 lg:grid-cols-2">
          <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[var(--shadow-card)]">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3.5">
              <h2 className="flex items-center gap-2 text-sm font-bold text-[var(--navy)]">
                <CalendarDays className="h-4 w-4 text-[var(--primary-button)]" aria-hidden="true" />
                Recent Events
              </h2>
              {isApproved ? (
                <Link
                  href="/women-events/organizer/events"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--primary-button)] hover:underline"
                >
                  View all <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              ) : null}
            </div>

            {events.length === 0 ? (
              <div className="space-y-2 py-8 text-center text-xs text-muted">
                <FileEdit className="mx-auto h-8 w-8 text-slate-300" aria-hidden="true" />
                <p>No events created yet.</p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100 pt-1">
                {events.slice(0, 5).map((ev) => (
                  <div key={ev.id} className="flex items-center justify-between gap-3 py-3 first:pt-2.5 last:pb-1">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-[var(--navy)]">{ev.title}</p>
                      <p className="mt-0.5 truncate text-xs text-[var(--text-gray)]">
                        {ev.category} · {formatWhen(ev.startsAt)}
                      </p>
                    </div>
                    <div className="shrink-0">
                      <StatusBadge status={ev.status} />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[var(--shadow-card)]">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3.5">
              <h2 className="flex items-center gap-2 text-sm font-bold text-[var(--navy)]">
                <Bell className="h-4 w-4 text-[var(--primary-button)]" aria-hidden="true" />
                Recent Notifications
              </h2>
              <Link
                href="/women-events/organizer/notifications"
                className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--primary-button)] hover:underline"
              >
                View all <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>

            {recentNotifications.length === 0 ? (
              <div className="space-y-2 py-8 text-center text-xs text-muted">
                <CheckCircle2 className="mx-auto h-8 w-8 text-slate-300" aria-hidden="true" />
                <p>You&apos;re all caught up!</p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100 pt-1">
                {recentNotifications.map((n) => (
                  <Link
                    key={n.id}
                    href={n.href || "/women-events/organizer/notifications"}
                    className="-mx-1.5 flex items-start justify-between gap-3 rounded-xl px-1.5 py-3 transition hover:bg-slate-50/80 first:mt-1 last:pb-1.5"
                  >
                    <div className="flex min-w-0 items-start gap-2.5">
                      <span
                        className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                          n.readAt ? "bg-slate-300" : "bg-[var(--primary-button)]"
                        }`}
                        aria-hidden="true"
                      />
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-[var(--navy)]">{n.title}</p>
                        <p className="mt-0.5 line-clamp-1 text-xs text-[var(--text-gray)]">{n.body}</p>
                      </div>
                    </div>
                    <span className="shrink-0 whitespace-nowrap text-[11px] text-[var(--text-muted)]">
                      {formatRelativeTime(n.createdAt)}
                    </span>
                  </Link>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </EventHostShell>
  );
}
