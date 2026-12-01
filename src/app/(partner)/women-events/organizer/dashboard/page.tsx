import Link from "next/link";
import {
  AlertTriangle,
  Bell,
  CalendarDays,
  CheckCircle2,
  Clock3,
  FileEdit,
  Plus,
  ShieldCheck,
  Users,
  XCircle,
} from "lucide-react";
import { EventHostShell } from "@/components/women-events/event-host-shell";
import { HostApprovalPopup } from "@/components/women-events/approval-popup";
import { StatusBadge } from "@/components/common/status-badge";
import { formatWhen } from "@/lib/time";
import { requirePageUser } from "@/server/auth/page-guard";
import { hostDashboardData } from "@/server/services/event-service";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Event Host Dashboard | Fight D Fear",
};

export default async function EventHostDashboardPage() {
  const user = await requirePageUser(["EVENT_HOST"]);
  const data = await hostDashboardData(user.id);
  const { host, verification, events, recentNotifications, completion, showApprovalPopup, stats } = data;
  const isApproved = verification?.status === "APPROVED";
  const isRejected = verification?.status === "REJECTED" || verification?.status === "CHANGES_REQUESTED";
  const isPending = verification?.status === "PENDING_REVIEW";

  return (
    <EventHostShell>
      <HostApprovalPopup initialShow={showApprovalPopup} />
      <div className="space-y-6">
        {/* Top Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 rounded-2xl border border-line bg-white p-6 shadow-xs">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-[var(--rose-soft)] px-3 py-1 text-xs font-bold text-[var(--primary-button)] border border-[var(--rose-border)]">
                WOMEN EVENTS
              </span>
              <StatusBadge status={verification?.status || "INCOMPLETE"} />
            </div>
            <h1 className="mt-2 text-2xl sm:text-3xl font-black text-[var(--navy)]">
              {host?.organization || `Welcome, ${user.name}`}
            </h1>
            <p className="mt-1 text-xs sm:text-sm text-muted">
              Manage your organizer profile, women safety events, drafts, and attendee check-ins.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Link
              href="/women-events/organizer/profile-completion"
              className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-white px-4 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50 transition"
            >
              <ShieldCheck className="h-4 w-4 text-muted" />
              Profile ({completion.percentage}%)
            </Link>
            {isApproved ? (
              <Link
                href="/women-events/host/create-event"
                className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--primary-button)] px-4 py-2.5 text-xs font-bold text-white shadow-xs hover:bg-[var(--primary-button-hover)] transition"
              >
                <Plus className="h-4 w-4" /> Create Event
              </Link>
            ) : null}
          </div>
        </div>

        {/* Status Banners */}
        {isRejected ? (
          <div className="rounded-2xl border border-rose-200 bg-rose-50 p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="flex items-start gap-3">
              <XCircle className="h-5 w-5 text-rose-600 shrink-0 mt-0.5" />
              <div>
                <h2 className="text-sm font-bold text-rose-900">Profile Verification Rejected / Changes Requested</h2>
                <p className="mt-1 text-xs text-rose-800">
                  <strong>Admin Reason:</strong> {verification?.reviewNote || "Please review and update your profile details."}
                </p>
              </div>
            </div>
            <Link
              href="/women-events/organizer/profile-completion"
              className="shrink-0 rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-700 transition"
            >
              Edit &amp; Resubmit Profile
            </Link>
          </div>
        ) : isPending ? (
          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 flex items-start gap-3">
            <Clock3 className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <h2 className="text-sm font-bold text-amber-900">Profile Pending Admin Verification</h2>
              <p className="mt-1 text-xs text-amber-800">
                Your 11-section organizer profile has been submitted and is currently under review. Event creation and management tools will unlock automatically once approved.
              </p>
            </div>
          </div>
        ) : !isApproved ? (
          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="flex items-start gap-3">
              <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <h2 className="text-sm font-bold text-amber-900">Complete Your Organizer Profile ({completion.percentage}%)</h2>
                <p className="mt-1 text-xs text-amber-800">
                  Complete all 11 sections and submit for admin verification to unlock event creation and publishing.
                </p>
              </div>
            </div>
            <Link
              href="/women-events/organizer/profile-completion"
              className="shrink-0 rounded-xl bg-[var(--primary-button)] px-4 py-2 text-xs font-bold text-white hover:bg-[var(--primary-button-hover)] transition"
            >
              Continue Profile Completion
            </Link>
          </div>
        ) : null}

        {/* Profile Completion Bar */}
        <div className="surface rounded-2xl border border-line p-5">
          <div className="flex items-center justify-between text-xs font-bold mb-2">
            <span className="text-[var(--navy)]">Organizer Profile Completion</span>
            <span className="text-[var(--primary-button)]">{completion.percentage}% ({completion.completedSections.length}/11 Sections)</span>
          </div>
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-[var(--primary-button)] transition-all"
              style={{ width: `${completion.percentage}%` }}
            />
          </div>
        </div>

        {/* KPI Cards */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          <article className="surface rounded-2xl border border-line p-4">
            <span className="text-[10px] font-bold uppercase tracking-wider text-muted">Total Events</span>
            <p className="mt-2 text-2xl font-black text-[var(--navy)]">{stats.totalEvents}</p>
          </article>
          <article className="surface rounded-2xl border border-line p-4">
            <span className="text-[10px] font-bold uppercase tracking-wider text-muted">Approved Events</span>
            <p className="mt-2 text-2xl font-black text-emerald-700">{stats.publishedEvents}</p>
          </article>
          <article className="surface rounded-2xl border border-line p-4">
            <span className="text-[10px] font-bold uppercase tracking-wider text-muted">Pending Events</span>
            <p className="mt-2 text-2xl font-black text-amber-600">{stats.pendingEvents}</p>
          </article>
          <article className="surface rounded-2xl border border-line p-4">
            <span className="text-[10px] font-bold uppercase tracking-wider text-muted">Rejected Events</span>
            <p className="mt-2 text-2xl font-black text-rose-600">{stats.rejectedEvents}</p>
          </article>
          <article className="surface rounded-2xl border border-line p-4">
            <span className="text-[10px] font-bold uppercase tracking-wider text-muted">Draft Events</span>
            <p className="mt-2 text-2xl font-black text-slate-700">{stats.draftEvents}</p>
          </article>
          <article className="surface rounded-2xl border border-line p-4">
            <span className="text-[10px] font-bold uppercase tracking-wider text-muted">Total Attendees</span>
            <p className="mt-2 text-2xl font-black text-[var(--primary-button)]">{stats.totalAttendees}</p>
          </article>
        </div>

        {/* Events & Recent Notifications */}
        <div className="grid gap-6 lg:grid-cols-2">
          <section className="surface rounded-2xl border border-line p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-line pb-3">
              <h2 className="text-sm font-bold text-[var(--navy)] flex items-center gap-2">
                <CalendarDays className="h-4 w-4 text-[var(--primary-button)]" /> Recent Events
              </h2>
              {isApproved ? (
                <Link href="/women-events/organizer/events" className="text-xs font-bold text-[var(--primary-button)] hover:underline">
                  View all
                </Link>
              ) : null}
            </div>
            {events.length === 0 ? (
              <div className="py-8 text-center text-xs text-muted space-y-2">
                <FileEdit className="mx-auto h-8 w-8 text-slate-300" />
                <p>No events created yet.</p>
              </div>
            ) : (
              <div className="space-y-3">
                {events.slice(0, 5).map((ev) => (
                  <div key={ev.id} className="flex items-center justify-between rounded-xl border border-line p-3 text-xs">
                    <div>
                      <p className="font-bold text-[var(--navy)]">{ev.title}</p>
                      <p className="text-muted mt-0.5">{ev.category} · {formatWhen(ev.startsAt)}</p>
                    </div>
                    <StatusBadge status={ev.status} />
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="surface rounded-2xl border border-line p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-line pb-3">
              <h2 className="text-sm font-bold text-[var(--navy)] flex items-center gap-2">
                <Bell className="h-4 w-4 text-[var(--primary-button)]" /> Recent Notifications
              </h2>
              <Link href="/women-events/organizer/notifications" className="text-xs font-bold text-[var(--primary-button)] hover:underline">
                View all
              </Link>
            </div>
            {recentNotifications.length === 0 ? (
              <div className="py-8 text-center text-xs text-muted space-y-2">
                <CheckCircle2 className="mx-auto h-8 w-8 text-slate-300" />
                <p>You&apos;re all caught up!</p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {recentNotifications.map((n) => (
                  <Link
                    key={n.id}
                    href={n.href || "/women-events/organizer/notifications"}
                    className={`block rounded-xl border p-3 text-xs transition hover:bg-slate-50 ${
                      n.readAt ? "border-line bg-white" : "border-[var(--rose-border)] bg-[var(--rose-soft)]/30"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-bold text-[var(--navy)]">{n.title}</p>
                      {!n.readAt ? <span className="h-2 w-2 rounded-full bg-[var(--primary-button)]" /> : null}
                    </div>
                    <p className="text-muted mt-0.5">{n.body}</p>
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
