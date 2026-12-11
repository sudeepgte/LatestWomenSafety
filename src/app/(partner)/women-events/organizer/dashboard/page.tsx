import { EventHostShell } from "@/components/women-events/event-host-shell";
import { HostApprovalPopup } from "@/components/women-events/approval-popup";
import { OrganizerDashboard } from "@/components/women-events/organizer-dashboard";
import { requirePageUser } from "@/server/auth/page-guard";
import { hostDashboardData } from "@/server/services/event-service";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Event Host Dashboard | Fight D Fear",
};

function greetingForNow() {
  const hour = Number(
    new Intl.DateTimeFormat("en-IN", { hour: "numeric", hourCycle: "h23", timeZone: "Asia/Kolkata" }).format(new Date()),
  );
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

export default async function EventHostDashboardPage() {
  const user = await requirePageUser(["EVENT_HOST"]);
  const data = await hostDashboardData(user.id);
  const { host, verification, events, recentNotifications, completion, showApprovalPopup, stats } = data;
  const approved = verification?.status === "APPROVED";

  const eventRows = events.map((event) => {
    const capacity = event.tickets.reduce((sum, ticket) => sum + ticket.capacity, 0);
    const soldCount = event.tickets.reduce((sum, ticket) => sum + ticket.soldCount, 0);
    const confirmed = event.registrations.filter((registration) => registration.status === "CONFIRMED");
    return {
      id: event.id,
      title: event.title,
      category: event.category,
      startsAt: event.startsAt.toISOString(),
      endsAt: event.endsAt.toISOString(),
      mode: event.mode,
      venue: event.venue,
      status: event.status,
      coverImage: event.coverImage,
      registrationDeadline: event.registrationDeadline.toISOString(),
      capacity,
      soldCount,
      confirmedPasses: confirmed.reduce((sum, registration) => sum + registration.quantity, 0),
      confirmedRegistrations: confirmed.length,
      checkedIn: confirmed.filter((registration) => registration.attendance).length,
      unlimited: capacity >= 999999,
    };
  });

  const registrations = events
    .flatMap((event) =>
      event.registrations.map((registration) => ({
        id: registration.id,
        eventId: event.id,
        eventTitle: event.title,
        memberName: registration.member.name,
        quantity: registration.quantity,
        amountMinor: registration.amountMinor,
        status: registration.status,
        createdAt: registration.createdAt.toISOString(),
        checkedIn: Boolean(registration.attendance),
      })),
    )
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  const trend = Array.from({ length: 14 }, (_, index) => {
    const day = new Date();
    day.setHours(0, 0, 0, 0);
    day.setDate(day.getDate() - (13 - index));
    const next = new Date(day);
    next.setDate(day.getDate() + 1);
    const dayRegs = registrations.filter((registration) => {
      const created = new Date(registration.createdAt).getTime();
      return registration.status === "CONFIRMED" && created >= day.getTime() && created < next.getTime();
    });
    return {
      label: new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" }).format(day),
      free: dayRegs.filter((registration) => registration.amountMinor === 0).reduce((sum, registration) => sum + registration.quantity, 0),
      paid: dayRegs.filter((registration) => registration.amountMinor > 0).reduce((sum, registration) => sum + registration.quantity, 0),
      total: dayRegs.reduce((sum, registration) => sum + registration.quantity, 0),
    };
  });

  const confirmedRegs = events.flatMap((event) => event.registrations.filter((registration) => registration.status === "CONFIRMED"));
  const remainingValues = events
    .filter((event) => event.status === "PUBLISHED")
    .flatMap((event) => event.tickets)
    .filter((ticket) => ticket.capacity < 999999)
    .map((ticket) => Math.max(0, ticket.capacity - ticket.soldCount));
  const hasFiniteCapacity = remainingValues.length > 0;

  return (
    <EventHostShell>
      <HostApprovalPopup initialShow={showApprovalPopup} />
      <OrganizerDashboard
        greeting={greetingForNow()}
        organizerName={user.name}
        organization={host?.organization || "Organizer"}
        avatarUrl={(() => {
          const photo = (host?.professionalData as { visuals?: { profilePhotoFileId?: string } } | null)?.visuals?.profilePhotoFileId;
          return photo ? `/api/files/${photo}` : null;
        })()}
        city={host?.city || null}
        verificationStatus={verification?.status || "INCOMPLETE"}
        reviewNote={verification?.reviewNote || null}
        approved={approved}
        completion={{
          percentage: completion.percentage,
          completedCount: completion.completedSections.length,
          isComplete: completion.isComplete,
        }}
        stats={{
          totalEvents: stats.totalEvents,
          approvedEvents: stats.publishedEvents,
          pendingEvents: stats.pendingEvents,
          rejectedEvents: stats.rejectedEvents,
          draftEvents: stats.draftEvents,
          totalAttendees: stats.totalAttendees,
        }}
        events={eventRows}
        registrations={registrations}
        notifications={recentNotifications.map((note) => ({
          id: note.id,
          type: note.type,
          title: note.title,
          body: note.body,
          href: note.href,
          readAt: note.readAt ? note.readAt.toISOString() : null,
          createdAt: note.createdAt.toISOString(),
        }))}
        trend={trend}
        attendance={{
          confirmedRegistrations: confirmedRegs.length,
          ticketsIssued: confirmedRegs.reduce((sum, registration) => sum + registration.quantity, 0),
          checkedIn: confirmedRegs.filter((registration) => registration.attendance).length,
          remainingCapacity: hasFiniteCapacity ? remainingValues.reduce((sum, value) => sum + value, 0) : null,
        }}
      />
    </EventHostShell>
  );
}
