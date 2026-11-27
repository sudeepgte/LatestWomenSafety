import Link from "next/link";
import { requirePageUser } from "@/server/auth/page-guard";
import { myRegistrations } from "@/server/services/event-service";
import { formatWhen } from "@/lib/time";
import { formatPaise } from "@/lib/money";
import { EventCancelButton } from "@/components/forms/event-cancel-button";
import {
  CalendarDays,
  Ticket,
  MapPin,
  ArrowRight,
} from "lucide-react";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "My Event Tickets & Bookings | Fight D Fear",
};

export default async function MyEventRegistrationsPage() {
  const user = await requirePageUser(["MEMBER"]);
  const items = await myRegistrations(user.id);

  return (
    <div className="min-h-screen bg-[var(--bg-page)] text-[var(--navy)] pb-16">
      <div className="border-b border-line bg-white">
        <div className="mx-auto flex max-w-5xl flex-col sm:flex-row sm:items-center sm:justify-between px-4 py-8 sm:px-6 gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-[var(--rose-soft)] px-3 py-1 text-xs font-bold text-[var(--primary-button)]">
              <Ticket className="h-3.5 w-3.5" /> MY GATHERINGS & EXPERIENCES
            </div>
            <h1 className="mt-2 text-3xl font-black text-[var(--navy)]">
              My Event Tickets & Passes
            </h1>
            <p className="mt-1 text-xs text-muted">
              Access digital tickets, verified QR tokens, booking references, and event directions.
            </p>
          </div>

          <Link
            href="/women-events"
            className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--primary-button)] px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-[var(--primary-button-hover)] transition"
          >
            Discover More Gatherings <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6 space-y-6">
        {items.length === 0 ? (
          <div className="surface rounded-2xl border border-line p-12 text-center space-y-3">
            <CalendarDays className="mx-auto h-12 w-12 text-slate-300" />
            <h2 className="text-base font-bold text-[var(--navy)]">No Event Bookings Found</h2>
            <p className="text-xs text-muted max-w-md mx-auto">
              You haven&apos;t registered for any women gatherings or leadership summits yet. Explore published events and reserve your pass today.
            </p>
            <Link
              href="/women-events"
              className="mt-2 inline-flex items-center gap-1.5 rounded-xl bg-[var(--primary-button)] px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-[var(--primary-button-hover)] transition"
            >
              Browse Women Events
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            {items.map((item) => (
              <article
                key={item.id}
                className="surface rounded-2xl border border-line p-5 shadow-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
              >
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <span className="rounded-full bg-[var(--rose-soft)] px-2.5 py-0.5 text-[10px] font-bold text-[var(--primary-button)] border border-[var(--rose-border)]">
                      {item.event.category}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        item.status === "CONFIRMED"
                          ? "bg-emerald-100 text-emerald-800"
                          : item.status === "CANCELLED"
                          ? "bg-rose-100 text-rose-800"
                          : "bg-amber-100 text-amber-800"
                      }`}
                    >
                      {item.status}
                    </span>
                  </div>

                  <h2 className="text-base font-bold text-[var(--navy)]">
                    {item.event.title}
                  </h2>

                  <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
                    <span className="flex items-center gap-1.5">
                      <CalendarDays className="h-3.5 w-3.5 text-slate-400" /> {formatWhen(item.event.startsAt)}
                    </span>
                    <span className="flex items-center gap-1.5">
                      <MapPin className="h-3.5 w-3.5 text-slate-400" /> {item.event.venue || item.event.mode}
                    </span>
                  </div>

                  <p className="text-xs text-muted">
                    Pass: <strong>{item.ticketType.name}</strong> × {item.quantity} · Total: {formatPaise(item.amountMinor)} · Booking Ref: <span className="font-mono text-[10px]">{item.id}</span>
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 self-start sm:self-center">
                  <Link
                    href={`/women-events/${item.event.id}`}
                    className="rounded-xl border border-line bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50 transition"
                  >
                    Event Details
                  </Link>

                  {["CONFIRMED", "PENDING_PAYMENT"].includes(item.status) && (
                    <EventCancelButton registrationId={item.id} />
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
