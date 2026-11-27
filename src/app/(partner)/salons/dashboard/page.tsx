import { ActionForm } from "@/components/forms/action-form";
import { PartnerFrame } from "@/components/layout/partner-frame";
import { formatPaise } from "@/lib/money";
import { formatWhen } from "@/lib/time";
import { requirePageUser } from "@/server/auth/page-guard";
import { prisma } from "@/server/database/prisma";

export const dynamic = "force-dynamic";

export default async function Page() {
  const user = await requirePageUser(["SALON_OWNER"]);
  const salon = await prisma.salon.findUnique({ where: { ownerId: user.id }, include: { services: true, stylists: true, offers: true } });
  const bookings = await prisma.booking.findMany({
    where: { providerId: user.id, module: "GLOW_SPACE" },
    include: { member: { select: { name: true } } },
    orderBy: { startsAt: "asc" },
  });
  return (
    <PartnerFrame title="Salon dashboard" links={[["/salons/profile", "Profile"]]}>
      {!salon ? <p className="text-sm text-muted">Save the salon profile before adding services.</p> : null}
      <ActionForm endpoint="/api/glow/provider/stylists" label="Save stylist" fields={[
        { name: "name", label: "Name" },
        { name: "phone", label: "Phone", optional: true },
        { name: "email", label: "Email", optional: true },
        { name: "specialization", label: "Specialization" },
        { name: "experienceYears", label: "Experience years", type: "number" },
        { name: "bio", label: "Biography", type: "textarea" },
      ]} />
      <ActionForm endpoint="/api/glow/provider/services" label="Save service" fields={[
        { name: "name", label: "Service name" },
        { name: "category", label: "Category" },
        { name: "description", label: "Description", type: "textarea" },
        { name: "durationMin", label: "Duration minutes", type: "number" },
        { name: "bufferMin", label: "Buffer minutes", type: "number" },
        { name: "price", label: "Price (INR)" },
        { name: "mode", label: "Mode", options: ["IN_PERSON", "HOME"] },
        { name: "stylistId", label: "Stylist id", optional: true },
      ]} />
      <ActionForm endpoint="/api/glow/provider/offers" label="Save offer" fields={[
        { name: "title", label: "Offer title" },
        { name: "percentOff", label: "Percent off", type: "number" },
      ]} />
      {salon?.stylists.map((item) => <p key={item.id} className="text-sm">{item.name} · {item.specialization} · id {item.id}</p>)}
      {salon?.services.map((item) => <p key={item.id} className="text-sm">{item.name} · {formatPaise(item.priceMinor)} · {item.durationMin} min · {item.active ? "active" : "inactive"}</p>)}
      {salon?.offers.map((item) => <p key={item.id} className="text-sm">{item.title} · {item.percentOff}%</p>)}
      {bookings.map((item) => <p key={item.id} className="rounded-xl bg-white p-3 text-sm">{item.member.name} · {formatWhen(item.startsAt)} · {item.status}</p>)}
    </PartnerFrame>
  );
}
