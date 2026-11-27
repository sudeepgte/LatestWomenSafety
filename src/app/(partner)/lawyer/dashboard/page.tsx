import { AvailabilityForm } from "@/components/forms/availability-form";
import { PartnerFrame } from "@/components/layout/partner-frame";
import { formatWhen } from "@/lib/time";
import { requirePageUser } from "@/server/auth/page-guard";
import { prisma } from "@/server/database/prisma";

export const dynamic = "force-dynamic";

export default async function Page() {
  const user = await requirePageUser(["LAWYER"]);
  const bookings = await prisma.booking.findMany({
    where: { providerId: user.id, module: "LAWYERS" },
    include: { member: { select: { name: true } } },
    orderBy: { startsAt: "asc" },
  });
  return (
    <PartnerFrame title="Lawyer dashboard" links={[["/lawyer/profile-completion", "Profile"]]}>
      <AvailabilityForm endpoint="/api/lawyer/provider/availability" />
      {bookings.length === 0 ? <p className="text-sm text-muted">No consultations yet.</p> : bookings.map((item) => (
        <p key={item.id} className="rounded-xl bg-white p-3 text-sm">{item.member.name} · {formatWhen(item.startsAt)} · {item.status}</p>
      ))}
    </PartnerFrame>
  );
}
