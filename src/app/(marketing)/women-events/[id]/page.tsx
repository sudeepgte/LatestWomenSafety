import { notFound } from "next/navigation";
import Link from "next/link";
import { AppError } from "@/lib/errors";
import { formatPaise } from "@/lib/money";
import { formatWhen } from "@/lib/time";
import { RegisterEventButton } from "@/components/forms/register-event-button";
import { getEvent } from "@/server/services/event-service";
import {
  CalendarDays,
  MapPin,
  ShieldCheck,
  CheckCircle2,
  ArrowLeft,
  Sparkles,
} from "lucide-react";

export const dynamic = "force-dynamic";

export default async function EventPage({ params }: { params: Promise<{ id: string }> }) {
  try {
    const event = await getEvent((await params).id);
    const minPrice = event.tickets.length
      ? Math.min(...event.tickets.map((t) => t.priceMinor))
      : 0;

    return (
      <div className="min-h-screen bg-[var(--bg-page)] text-[var(--navy)] pb-16">
        {/* Navigation Breadcrumb */}
        <div className="border-b border-line bg-white">
          <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6">
            <Link
              href="/women-events"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--primary-button)] hover:underline"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Back to Women Events
            </Link>
            <div className="flex items-center gap-2">
              <span className="rounded-full bg-[var(--rose-soft)] px-2.5 py-0.5 text-[10px] font-bold text-[var(--primary-button)] border border-[var(--rose-border)]">
                {event.category}
              </span>
            </div>
          </div>
        </div>

        {/* Hero Banner Header */}
        <div className="bg-[var(--navy)] text-white py-10 sm:py-14">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="max-w-3xl space-y-3">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-rose-500/20 px-3 py-1 text-xs font-bold text-rose-300">
                <Sparkles className="h-3 w-3 text-[var(--primary-button)]" />
                VERIFIED ORGANIZER GATHERING
              </div>
              <h1 className="text-2xl font-black sm:text-4xl leading-tight !text-white">
                {event.title}
              </h1>
              <p className="text-xs sm:text-sm text-slate-300">
                Organized by <strong className="text-white">{event.organizerName}</strong> · City: {event.venue || event.mode}
              </p>
            </div>
          </div>
        </div>

        {/* Main Content Layout with Sticky Booking Workspace */}
        <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
          <div className="grid gap-8 lg:grid-cols-[1.4fr_0.8fr]">
            {/* Left Content Column */}
            <div className="space-y-6">
              {/* Event Overview & Key Info */}
              <article className="surface rounded-2xl border border-line p-6 space-y-4">
                <h2 className="text-base font-bold text-[var(--navy)]">About the Event</h2>
                <div className="prose max-w-none text-xs leading-relaxed text-slate-700 whitespace-pre-line">
                  {event.description}
                </div>

                <div className="grid gap-3 sm:grid-cols-2 border-t border-line pt-4 text-xs">
                  <div className="flex items-start gap-2.5">
                    <CalendarDays className="h-4 w-4 text-[var(--primary-button)] shrink-0 mt-0.5" />
                    <div>
                      <span className="font-bold text-[var(--navy)] block">Date & Time</span>
                      <span className="text-muted">{formatWhen(event.startsAt)}</span>
                      <span className="text-muted block">to {formatWhen(event.endsAt)}</span>
                    </div>
                  </div>

                  <div className="flex items-start gap-2.5">
                    <MapPin className="h-4 w-4 text-[var(--primary-button)] shrink-0 mt-0.5" />
                    <div>
                      <span className="font-bold text-[var(--navy)] block">Location & Format</span>
                      <span className="text-muted">{event.mode === "ONLINE" ? "Online Video Meeting" : (event.venue || "Physical Venue")}</span>
                      {event.meetingLink && (
                        <span className="text-[11px] text-slate-500 block">Link provided upon registration</span>
                      )}
                    </div>
                  </div>
                </div>
              </article>

              {/* Safety & Cancellation Guidelines */}
              <article className="surface rounded-2xl border border-line p-6 space-y-3 text-xs">
                <h3 className="font-bold text-sm text-[var(--navy)] flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-emerald-600" /> Event Safety & Cancellation Policy
                </h3>
                <div className="rounded-xl bg-slate-50 p-4 leading-relaxed text-slate-600 border border-line">
                  <p><strong>Cancellation:</strong> {event.cancellationPolicy}</p>
                  <p className="mt-1 text-[11px] text-muted">
                    Registration Closes: {formatWhen(event.registrationDeadline)}
                  </p>
                </div>
              </article>
            </div>

            {/* Right Sticky Booking Panel */}
            <div className="relative">
              <div className="sticky top-20 surface rounded-2xl border border-line p-6 shadow-sm space-y-5">
                <div className="border-b border-line pb-4">
                  <span className="text-[10px] uppercase font-bold tracking-wider text-[var(--primary-button)] block">
                    Tickets & Passes
                  </span>
                  <div className="mt-1 flex items-baseline gap-2">
                    <span className="text-2xl font-black text-[var(--navy)]">
                      {minPrice === 0 ? "Free Entry" : `From ${formatPaise(minPrice)}`}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-muted">Direct instant confirmation & digital QR pass</p>
                </div>

                <div className="space-y-3">
                  <span className="text-xs font-bold text-[var(--navy)] block">Select Ticket Category</span>
                  {event.tickets.map((ticket) => {
                    const remaining = ticket.capacity - ticket.soldCount;
                    const isSoldOut = remaining <= 0;

                    return (
                      <div
                        key={ticket.id}
                        className={`rounded-xl border p-4 space-y-2 transition ${
                          isSoldOut ? "border-slate-200 bg-slate-50 opacity-70" : "border-line bg-white hover:border-[var(--rose-border)]"
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <div>
                            <span className="font-bold text-xs text-[var(--navy)] block">{ticket.name}</span>
                            <span className="text-[11px] text-muted">{remaining} passes remaining</span>
                          </div>
                          <span className="text-sm font-black text-[var(--navy)]">
                            {ticket.priceMinor === 0 ? "FREE" : formatPaise(ticket.priceMinor)}
                          </span>
                        </div>

                        {!isSoldOut && (
                          <div className="pt-2">
                            <RegisterEventButton eventId={event.id} ticketTypeId={ticket.id} />
                          </div>
                        )}
                        {isSoldOut && (
                          <p className="text-[11px] font-bold text-rose-600 pt-1">Sold Out</p>
                        )}
                      </div>
                    );
                  })}
                </div>

                <div className="border-t border-line pt-4 space-y-2 text-[11px] text-muted">
                  <p className="flex items-center gap-1.5 font-semibold text-[var(--navy)]">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" /> Digital Ticket with QR Verification
                  </p>
                  <p className="flex items-center gap-1.5 font-semibold text-[var(--navy)]">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" /> Direct Organizer Communication
                  </p>
                  <p className="flex items-center gap-1.5 font-semibold text-[var(--navy)]">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" /> 100% Safe Community Gatherings
                  </p>
                </div>
              </div>
            </div>
          </div>
        </main>
      </div>
    );
  } catch (error) {
    if (error instanceof AppError) notFound();
    throw error;
  }
}
