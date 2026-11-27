import { PartnerFrame } from "@/components/layout/partner-frame";
import { formatWhen } from "@/lib/time";
import { requirePageUser } from "@/server/auth/page-guard";
import { prisma } from "@/server/database/prisma";

export const dynamic = "force-dynamic";

export default async function Page() {
  const user = await requirePageUser(["EVENT_HOST"]);
  const host = await prisma.eventHostProfile.findUnique({ where: { userId: user.id } });
  const rows = host
    ? await prisma.eventRegistration.findMany({
        where: { event: { hostId: host.id } },
        include: { member: { select: { name: true } }, event: true, ticketType: true },
        orderBy: { createdAt: "desc" },
      })
    : [];
  return (
    <PartnerFrame title="Attendee registrations" links={[["/women-events/organizer/dashboard", "Dashboard"]]}>
      {rows.length === 0 ? <p className="text-sm text-muted">No registrations yet.</p> : rows.map((row) => (
        <p key={row.id} className="rounded-xl bg-white p-3 text-sm">{row.member.name} · {row.event.title} · {row.ticketType.name} · {row.status} · {formatWhen(row.createdAt)}</p>
      ))}
    </PartnerFrame>
  );
}
