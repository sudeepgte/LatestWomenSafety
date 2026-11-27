import Link from "next/link";
import { formatWhen } from "@/lib/time";
import { requirePageUser } from "@/server/auth/page-guard";
import { prisma } from "@/server/database/prisma";
import {
  CalendarDays,
  Plus,
  Users,
  Ticket,
  Building,
} from "lucide-react";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Event Host Dashboard | Fight D Fear",
};

export default async function EventHostDashboardPage() {
  const user = await requirePageUser(["EVENT_HOST"]);
  const host = await prisma.eventHostProfile.findUnique({
    where: { userId: user.id },
    include: {
      events: {
        include: { tickets: true, registrations: { include: { attendance: true } } },
        orderBy: { startsAt: "desc" },
      },
    },
  });

  const verification = await prisma.verificationRequest.findUnique({
    where: { userId_module: { userId: user.id, module: "EVENTS" } },
  });

  const events = host?.events || [];
  const publishedEvents = events.filter((e) => e.status === "PUBLISHED");
  const pendingEvents = events.filter((e) => e.status === "PENDING_REVIEW");
  const totalRegistrations = events.reduce((sum, e) => sum + e.registrations.length, 0);
  const totalCheckedIn = events.reduce(
    (sum, e) => sum + e.registrations.filter((r) => r.attendance !== null).length,
    0
  );

  return (
    <div className="min-h-screen bg-[var(--bg-page)] text-[var(--navy)] pb-16">
      {/* Top Banner */}
      <div className="border-b border-line bg-white">
        <div className="mx-auto flex max-w-6xl flex-col sm:flex-row sm:items-center sm:justify-between px-4 py-8 sm:px-6 gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="rounded-full bg-[var(--rose-soft)] px-3 py-1 text-xs font-bold text-[var(--primary-button)] border border-[var(--rose-border)]">
                ORGANIZER CONSOLE
              </span>
              {verification?.status === "APPROVED" ? (
                <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-800">
                  Verified Host
                </span>
              ) : (
                <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-800">
                  {verification?.status || "Application Incomplete"}
                </span>
              )}
            </div>
            <h1 className="mt-2 text-3xl font-black text-[var(--navy)]">
              {host?.organization || "Event Host Workspace"}
            </h1>
            <p className="mt-1 text-xs sm:text-sm text-muted">
              Manage your event gatherings, ticket sales, attendee rosters, and digital check-ins.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Link
              href="/women-events/organizer/profile-completion"
              className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 transition"
            >
              <Building className="h-4 w-4 text-muted" /> Host Accreditation Profile
            </Link>
            <Link
              href="/women-events/organizer/create"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--primary-button)] px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-[var(--primary-button-hover)] transition"
            >
              <Plus className="h-4 w-4" /> Create New Event
            </Link>
          </div>
        </div>
      </div>

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 space-y-8">
        {/* KPI Metrics */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <article className="surface rounded-2xl border border-line p-5 shadow-xs">
            <span className="text-[10px] font-bold uppercase tracking-wider text-muted block">Published Events</span>
            <p className="mt-2 text-3xl font-black text-emerald-700">{publishedEvents.length}</p>
            <p className="mt-1 text-xs text-muted">Active on marketplace</p>
          </article>

          <article className="surface rounded-2xl border border-line p-5 shadow-xs">
            <span className="text-[10px] font-bold uppercase tracking-wider text-muted block">Pending Admin Review</span>
            <p className="mt-2 text-3xl font-black text-amber-600">{pendingEvents.length}</p>
            <p className="mt-1 text-xs text-muted">Awaiting publication</p>
          </article>

          <article className="surface rounded-2xl border border-line p-5 shadow-xs">
            <span className="text-[10px] font-bold uppercase tracking-wider text-muted block">Total Registrations</span>
            <p className="mt-2 text-3xl font-black text-[var(--navy)]">{totalRegistrations}</p>
            <p className="mt-1 text-xs text-muted">Confirmed ticket passes</p>
          </article>

          <article className="surface rounded-2xl border border-line p-5 shadow-xs">
            <span className="text-[10px] font-bold uppercase tracking-wider text-muted block">Checked In</span>
            <p className="mt-2 text-3xl font-black text-[var(--primary-button)]">{totalCheckedIn}</p>
            <p className="mt-1 text-xs text-muted">Attended gatherings</p>
          </article>
        </div>

        {/* Quick Links */}
        <div className="flex flex-wrap gap-3">
          <Link
            href="/women-events/organizer/registrations"
            className="rounded-xl border border-line bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 transition flex items-center gap-2"
          >
            <Users className="h-4 w-4 text-muted" /> Attendee Directory & Check-in
          </Link>
          <Link
            href="/women-events"
            target="_blank"
            className="rounded-xl border border-line bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 transition flex items-center gap-2"
          >
            <Ticket className="h-4 w-4 text-muted" /> Public Events Marketplace ↗
          </Link>
        </div>

        {/* Events List */}
        <div className="surface rounded-2xl border border-line p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between border-b border-line pb-4">
            <h2 className="text-base font-bold text-[var(--navy)]">Your Hosted Gatherings</h2>
            <span className="text-xs font-bold text-muted">{events.length} Events Total</span>
          </div>

          {events.length === 0 ? (
            <div className="py-12 text-center space-y-3">
              <CalendarDays className="mx-auto h-12 w-12 text-slate-300" />
              <h3 className="text-sm font-bold text-[var(--navy)]">No Events Created Yet</h3>
              <p className="text-xs text-muted max-w-sm mx-auto">
                Host your first empowerment seminar, career workshop, or networking conference to connect with women attendees.
              </p>
              <Link
                href="/women-events/organizer/create"
                className="mt-2 inline-flex items-center gap-1.5 rounded-xl bg-[var(--primary-button)] px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-[var(--primary-button-hover)] transition"
              >
                <Plus className="h-3.5 w-3.5" /> Create Event Now
              </Link>
            </div>
          ) : (
            <div className="divide-y divide-line">
              {events.map((event) => {
                const totalTickets = event.tickets.reduce((sum, t) => sum + t.capacity, 0);
                const soldTickets = event.tickets.reduce((sum, t) => sum + t.soldCount, 0);

                return (
                  <div key={event.id} className="py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="rounded-full bg-[var(--rose-soft)] px-2.5 py-0.5 text-[10px] font-bold text-[var(--primary-button)] border border-[var(--rose-border)]">
                          {event.category}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            event.status === "PUBLISHED"
                              ? "bg-emerald-100 text-emerald-800"
                              : event.status === "PENDING_REVIEW"
                              ? "bg-amber-100 text-amber-800"
                              : "bg-slate-100 text-slate-700"
                          }`}
                        >
                          {event.status}
                        </span>
                      </div>

                      <h3 className="font-bold text-sm text-[var(--navy)]">{event.title}</h3>

                      <p className="text-xs text-muted">
                        {formatWhen(event.startsAt)} · {event.mode} · {event.venue || "Online"}
                      </p>

                      <p className="text-[11px] text-slate-500">
                        {event.registrations.length} registrations · Tickets: {soldTickets}/{totalTickets} sold
                      </p>

                      {event.reviewNote && (
                        <p className="text-[11px] font-semibold text-rose-600">
                          Review Feedback: {event.reviewNote}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-2 self-start sm:self-center">
                      {event.status === "PUBLISHED" && (
                        <Link
                          href={`/women-events/${event.id}`}
                          className="rounded-xl border border-line px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50 transition"
                        >
                          View Public Page
                        </Link>
                      )}
                      <Link
                        href={`/women-events/organizer/registrations?eventId=${event.id}`}
                        className="rounded-xl bg-[var(--rose-soft)] px-3.5 py-1.5 text-xs font-bold text-[var(--primary-button)] hover:bg-rose-100 transition"
                      >
                        Attendees & Check-in
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
