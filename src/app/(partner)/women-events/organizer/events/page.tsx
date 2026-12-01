import Link from "next/link";
import { redirect } from "next/navigation";
import { CalendarDays, Eye, Pencil, Plus, QrCode } from "lucide-react";
import { EventHostShell } from "@/components/women-events/event-host-shell";
import { StatusBadge } from "@/components/common/status-badge";
import { formatPaise } from "@/lib/money";
import { formatWhen } from "@/lib/time";
import { requirePageUser } from "@/server/auth/page-guard";
import { prisma } from "@/server/database/prisma";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "My Events | Women Events | Fight D Fear",
};

export default async function MyEventsPage() {
  const user = await requirePageUser(["EVENT_HOST"]);
  const [host, verification] = await Promise.all([
    prisma.eventHostProfile.findUnique({ where: { userId: user.id } }),
    prisma.verificationRequest.findUnique({ where: { userId_module: { userId: user.id, module: "EVENTS" } } }),
  ]);

  if (!host || verification?.status !== "APPROVED") {
    redirect("/women-events/organizer/profile-completion");
  }

  const events = await prisma.event.findMany({
    where: { hostId: host.id },
    include: {
      tickets: true,
      registrations: {
        where: { status: "CONFIRMED" },
        select: { quantity: true, amountMinor: true, attendance: { select: { id: true } } },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  return (
    <EventHostShell>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 rounded-2xl border border-line bg-white p-6">
          <div>
            <h1 className="text-2xl font-black text-[var(--navy)]">My Events</h1>
            <p className="mt-1 text-xs sm:text-sm text-muted">
              Track all events created by your organization, ticket bookings, available seats, and checked-in attendees.
            </p>
          </div>
          <Link
            href="/women-events/host/create-event"
            className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--primary-button)] px-4 py-2.5 text-xs font-bold text-white hover:bg-[var(--primary-button-hover)] transition"
          >
            <Plus className="h-4 w-4" /> Create Event
          </Link>
        </div>

        {events.length === 0 ? (
          <div className="surface rounded-2xl border border-line p-12 text-center space-y-3">
            <CalendarDays className="mx-auto h-12 w-12 text-slate-300" />
            <h2 className="text-base font-bold text-[var(--navy)]">No Events Yet</h2>
            <p className="text-xs text-muted max-w-sm mx-auto">
              Create your first women safety workshop, summit, or community event.
            </p>
            <Link
              href="/women-events/host/create-event"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--primary-button)] px-4 py-2 text-xs font-bold text-white"
            >
              <Plus className="h-4 w-4" /> Create Event
            </Link>
          </div>
        ) : (
          <div className="grid gap-4">
            {events.map((ev) => {
              const totalRegs = ev.registrations.reduce((sum, r) => sum + r.quantity, 0);
              const paidBookings = ev.registrations.filter((r) => r.amountMinor > 0).reduce((s, r) => s + r.quantity, 0);
              const freeRegistrations = ev.registrations.filter((r) => r.amountMinor === 0).reduce((s, r) => s + r.quantity, 0);
              const checkedInCount = ev.registrations.filter((r) => r.attendance !== null).length;
              const minPrice = ev.tickets.length ? Math.min(...ev.tickets.map((t) => t.priceMinor)) : 0;
              const totalCapacity = ev.tickets.reduce((sum, t) => sum + t.capacity, 0);
              const totalSold = ev.tickets.reduce((sum, t) => sum + t.soldCount, 0);
              const isUnlimited = totalCapacity >= 999999;
              const availableSeats = isUnlimited ? "Unlimited" : String(Math.max(0, totalCapacity - totalSold));
              const canEdit = ev.status === "DRAFT" || ev.status === "REJECTED" || ev.status === "CHANGES_REQUESTED";

              return (
                <article
                  key={ev.id}
                  className="surface rounded-2xl border border-line p-5 space-y-4"
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                    <div className="flex items-start gap-4">
                      {ev.coverImage ? (
                        <img
                          src={ev.coverImage}
                          alt={ev.title}
                          className="h-20 w-32 rounded-xl border border-line object-cover shrink-0"
                        />
                      ) : (
                        <div className="h-20 w-32 rounded-xl border border-line bg-slate-100 grid place-items-center text-[11px] font-semibold text-muted shrink-0">
                          No Banner
                        </div>
                      )}
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-full bg-[var(--rose-soft)] px-2.5 py-0.5 text-[10px] font-bold text-[var(--primary-button)]">
                            {ev.category}
                          </span>
                          <StatusBadge status={ev.status} />
                          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-bold text-[var(--navy)]">
                            {minPrice === 0 ? "FREE" : formatPaise(minPrice)}
                          </span>
                        </div>
                        <h2 className="text-base font-bold text-[var(--navy)]">{ev.title}</h2>
                        <p className="text-xs text-muted">
                          {formatWhen(ev.startsAt)} · {ev.mode}
                        </p>
                        {ev.status === "REJECTED" && ev.reviewNote ? (
                          <p className="text-xs text-rose-700 font-medium">
                            Rejection Reason: {ev.reviewNote}
                          </p>
                        ) : null}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {ev.status === "PUBLISHED" ? (
                        <>
                          <Link
                            href={`/women-events/${ev.id}`}
                            className="inline-flex items-center gap-1 rounded-xl border border-line bg-white px-3 py-1.5 text-xs font-bold text-[var(--navy)] hover:bg-slate-50"
                          >
                            <Eye className="h-3.5 w-3.5" /> View Details
                          </Link>
                          <Link
                            href={`/women-events/organizer/scanner?eventId=${ev.id}`}
                            className="inline-flex items-center gap-1 rounded-xl bg-[var(--primary-button)] px-3 py-1.5 text-xs font-bold text-white hover:bg-[var(--primary-button-hover)]"
                          >
                            <QrCode className="h-3.5 w-3.5" /> Scan Tickets
                          </Link>
                        </>
                      ) : null}
                      <Link
                        href={`/women-events/organizer/registrations?eventId=${ev.id}`}
                        className="inline-flex items-center gap-1 rounded-xl border border-line bg-white px-3 py-1.5 text-xs font-bold text-[var(--navy)] hover:bg-slate-50"
                      >
                        Attendees ({totalRegs})
                      </Link>
                      {canEdit ? (
                        <Link
                          href={`/women-events/host/create-event?draftId=${ev.id}`}
                          className="inline-flex items-center gap-1 rounded-xl bg-[var(--navy)] px-3 py-1.5 text-xs font-bold text-white hover:opacity-90"
                        >
                          <Pencil className="h-3.5 w-3.5" /> Edit
                        </Link>
                      ) : null}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 border-t border-line pt-3 text-xs">
                    <div className="rounded-xl bg-slate-50 p-2.5">
                      <span className="text-[10px] font-bold uppercase text-muted block">Total Registrations</span>
                      <span className="font-black text-[var(--navy)]">{totalRegs}</span>
                    </div>
                    <div className="rounded-xl bg-slate-50 p-2.5">
                      <span className="text-[10px] font-bold uppercase text-muted block">Paid Bookings</span>
                      <span className="font-black text-[var(--navy)]">{paidBookings}</span>
                    </div>
                    <div className="rounded-xl bg-slate-50 p-2.5">
                      <span className="text-[10px] font-bold uppercase text-muted block">Free Registrations</span>
                      <span className="font-black text-[var(--navy)]">{freeRegistrations}</span>
                    </div>
                    <div className="rounded-xl bg-slate-50 p-2.5">
                      <span className="text-[10px] font-bold uppercase text-muted block">Available Seats</span>
                      <span className="font-black text-[var(--navy)]">{availableSeats}</span>
                    </div>
                    <div className="rounded-xl bg-slate-50 p-2.5">
                      <span className="text-[10px] font-bold uppercase text-muted block">Checked-in</span>
                      <span className="font-black text-emerald-700">{checkedInCount}</span>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </EventHostShell>
  );
}
