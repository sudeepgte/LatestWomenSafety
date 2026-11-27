import { ActionForm } from "@/components/forms/action-form";
import { AvailabilityForm } from "@/components/forms/availability-form";
import { PartnerFrame } from "@/components/layout/partner-frame";
import { formatPaise } from "@/lib/money";
import { formatWhen } from "@/lib/time";
import { requirePageUser } from "@/server/auth/page-guard";
import { prisma } from "@/server/database/prisma";

export const dynamic = "force-dynamic";

export default async function Page() {
  const user = await requirePageUser(["FITNESS_TRAINER"]);
  const profile = await prisma.fitnessTrainerProfile.findUnique({ where: { userId: user.id }, include: { classes: true, packages: true } });
  const bookings = await prisma.booking.findMany({
    where: { providerId: user.id, module: "FITNESS" },
    include: { member: { select: { name: true } } },
    orderBy: { startsAt: "asc" },
  });
  return (
    <PartnerFrame title="Trainer dashboard" links={[["/fitness/trainer/profile-completion", "Profile"]]}>
      <AvailabilityForm endpoint="/api/fitness/trainer/availability" />
      <ActionForm endpoint="/api/fitness/classes" label="Save class" fields={[
        { name: "title", label: "Class title" },
        { name: "description", label: "Description", type: "textarea" },
        { name: "fee", label: "Fee (INR)" },
        { name: "mode", label: "Mode", options: ["ONLINE", "IN_PERSON", "BOTH"] },
        { name: "capacity", label: "Capacity", type: "number" },
        { name: "startsAt", label: "Starts", type: "datetime-local" },
        { name: "endsAt", label: "Ends", type: "datetime-local" },
      ]} />
      <ActionForm endpoint="/api/fitness/trainer/packages" label="Save package" fields={[
        { name: "name", label: "Package name" },
        { name: "description", label: "Description", type: "textarea" },
        { name: "sessions", label: "Sessions", type: "number" },
        { name: "price", label: "Price (INR)" },
      ]} />
      {profile?.classes.map((item) => <p key={item.id} className="text-sm">{item.title} · {formatWhen(item.startsAt)} · {item.bookedCount}/{item.capacity}</p>)}
      {profile?.packages.map((item) => <p key={item.id} className="text-sm">{item.name} · {formatPaise(item.priceMinor)} · {item.sessions} sessions</p>)}
      {bookings.map((item) => <p key={item.id} className="rounded-xl bg-white p-3 text-sm">{item.member.name} · {formatWhen(item.startsAt)} · {item.status}</p>)}
    </PartnerFrame>
  );
}
