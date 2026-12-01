import { redirect } from "next/navigation";
import { EventHostShell } from "@/components/women-events/event-host-shell";
import { QrScannerPanel } from "@/components/women-events/qr-scanner-panel";
import { requirePageUser } from "@/server/auth/page-guard";
import { prisma } from "@/server/database/prisma";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "QR Ticket Scanner | Women Events | Fight D Fear",
};

export default async function OrganizerScannerPage({
  searchParams,
}: {
  searchParams: Promise<{ eventId?: string }>;
}) {
  const user = await requirePageUser(["EVENT_HOST"]);
  const [host, verification] = await Promise.all([
    prisma.eventHostProfile.findUnique({ where: { userId: user.id } }),
    prisma.verificationRequest.findUnique({ where: { userId_module: { userId: user.id, module: "EVENTS" } } }),
  ]);

  if (!host || verification?.status !== "APPROVED") {
    redirect("/women-events/organizer/profile-completion");
  }

  const events = await prisma.event.findMany({
    where: { hostId: host.id, status: "PUBLISHED" },
    select: { id: true, title: true },
    orderBy: { startsAt: "asc" },
  });
  const { eventId } = await searchParams;

  return (
    <EventHostShell>
      <div className="space-y-6">
        <div className="rounded-2xl border border-line bg-white p-6">
          <h1 className="text-2xl font-black text-[var(--navy)]">Event Check-In QR Scanner</h1>
          <p className="mt-1 text-xs sm:text-sm text-muted">
            Scan attendee QR tickets at the venue to verify registration, payment status, and mark attendance.
          </p>
        </div>
        <QrScannerPanel events={events} defaultEventId={eventId} />
      </div>
    </EventHostShell>
  );
}
