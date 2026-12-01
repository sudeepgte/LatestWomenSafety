import { requirePageUser } from "@/server/auth/page-guard";
import { listTrainerBookings } from "@/server/services/fitness-ops-service";
import { lockedStudio } from "@/components/fitness/locked-studio";
import { BookingSessionsView } from "@/components/fitness/booking-sessions-view";

export const dynamic = "force-dynamic";

export default async function BookingsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const user = await requirePageUser(["FITNESS_TRAINER"]);
  const locked = await lockedStudio();
  if (locked) return locked;

  const query = await searchParams;
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) if (value) search.set(key, value);

  const data = await listTrainerBookings(user.id, search);

  const countMap: Record<string, number> = {};
  if (data.counts && Array.isArray(data.counts)) {
    data.counts.forEach((item: any) => {
      countMap[item.status] = item._count;
    });
  }

  const items = data.items.map((b) => ({
    id: b.id,
    member: {
      id: b.member.id,
      name: b.member.name,
      memberProfile: b.member.memberProfile,
    },
    resourceType: b.resourceType,
    resourceId: b.resourceId,
    startsAt: b.startsAt.toISOString(),
    endsAt: b.endsAt?.toISOString(),
    amountMinor: b.amountMinor,
    mode: b.mode || "STUDIO",
    status: b.status,
    cancelReason: b.cancelReason,
    notes: b.notes,
    paymentOrder: b.paymentOrder
      ? {
          status: b.paymentOrder.status,
          amountMinor: b.paymentOrder.amountMinor,
        }
      : null,
  }));

  return (
    <BookingSessionsView
      initialBookings={items}
      total={data.total}
      page={data.page}
      pageSize={data.pageSize}
      counts={countMap}
      initialTab={search.get("status") || "ALL"}
    />
  );
}
