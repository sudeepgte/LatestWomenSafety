import Link from "next/link";
import { PartnerFrame } from "@/components/layout/partner-frame";
import { formatWhen } from "@/lib/time";
import { requirePageUser } from "@/server/auth/page-guard";
import { prisma } from "@/server/database/prisma";

export const dynamic = "force-dynamic";

export default async function Page() {
  const user = await requirePageUser(["EVENT_HOST"]);
  const host = await prisma.eventHostProfile.findUnique({
    where: { userId: user.id },
    include: { events: { include: { tickets: true, registrations: true }, orderBy: { startsAt: "desc" } } },
  });
  return (
    <PartnerFrame title="Event host dashboard" links={[["/women-events/organizer/profile-completion", "Profile"], ["/women-events/organizer/create", "Create event"], ["/women-events/organizer/registrations", "Registrations"]]}>
      {!host?.events.length ? <p className="text-sm text-muted">No events yet. Host approval and event approval are separate.</p> : host.events.map((event) => (
        <article key={event.id} className="rounded-xl bg-white p-3 text-sm">
          <p>{event.title} · {event.status} · {formatWhen(event.startsAt)}</p>
          <p>{event.registrations.length} registrations · {event.tickets.map((ticket) => `${ticket.name} ${ticket.soldCount}/${ticket.capacity}`).join(", ")}</p>
          {event.reviewNote ? <p>Review note: {event.reviewNote}</p> : null}
        </article>
      ))}
      <Link className="text-sm text-brand" href="/women-events/organizer/create">Create an event</Link>
    </PartnerFrame>
  );
}
