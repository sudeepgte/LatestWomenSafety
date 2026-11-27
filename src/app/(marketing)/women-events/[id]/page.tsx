import { notFound } from "next/navigation";
import { AppError } from "@/lib/errors";
import { formatPaise } from "@/lib/money";
import { formatWhen } from "@/lib/time";
import { RegisterEventButton } from "@/components/forms/register-event-button";
import { getEvent } from "@/server/services/event-service";

export const dynamic = "force-dynamic";

export default async function EventPage({ params }: { params: Promise<{ id: string }> }) {
  try {
    const event = await getEvent((await params).id);
    return (
      <article className="mx-auto max-w-3xl px-4 py-10">
        <p className="text-sm text-muted">{event.category} {event.isDemo ? "· Demo event" : ""}</p>
        <h1 className="mt-2 text-3xl font-semibold">{event.title}</h1>
        <p className="mt-2">{formatWhen(event.startsAt)} – {formatWhen(event.endsAt)}</p>
        <p className="text-sm text-muted">{event.mode} · {event.venue || event.meetingLink} · Hosted by {event.organizerName}</p>
        <p className="mt-4">{event.description}</p>
        <p className="mt-3 text-sm">Cancellation: {event.cancellationPolicy}</p>
        <h2 className="mt-6 font-semibold">Tickets</h2>
        {event.tickets.map((ticket) => (
          <div key={ticket.id} className="mt-3 flex items-center justify-between rounded-xl bg-white p-3 text-sm">
            <span>{ticket.name} · {formatPaise(ticket.priceMinor)} · {ticket.capacity - ticket.soldCount} remaining</span>
            <RegisterEventButton eventId={event.id} ticketTypeId={ticket.id} />
          </div>
        ))}
      </article>
    );
  } catch (error) {
    if (error instanceof AppError) notFound();
    throw error;
  }
}
