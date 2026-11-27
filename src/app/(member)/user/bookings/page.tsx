import { requirePageUser } from "@/server/auth/page-guard";
import { prisma } from "@/server/database/prisma";
import { formatWhen } from "@/lib/time";

export const dynamic = "force-dynamic";

export default async function Page() {
  const user = await requirePageUser(["MEMBER"]);
  const items = await prisma.booking.findMany({ where: { memberId: user.id, module: "GLOW_SPACE" }, include: { provider: true }, orderBy: { startsAt: "desc" } });
  return (
    <section className="mx-auto max-w-3xl px-4 py-8">
      <h1 className="text-2xl font-semibold">My Glow Space bookings</h1>
      {items.length === 0 ? <p className="mt-4 text-sm text-muted">No salon bookings yet.</p> : items.map((item) => <p key={item.id} className="mt-3 text-sm">{item.notes} · {item.provider.name} · {formatWhen(item.startsAt)} · {item.status}</p>)}
    </section>
  );
}
