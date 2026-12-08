import { requirePageUser } from "@/server/auth/page-guard";
import { listTrainerBookings } from "@/server/services/fitness-ops-service";
import { prisma } from "@/server/database/prisma";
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

  const [data, packagePurchases] = await Promise.all([
    listTrainerBookings(user.id, search),
    prisma.packagePurchase.findMany({
      where: { package: { trainer: { userId: user.id } } },
      include: {
        member: { select: { id: true, name: true, memberProfile: { select: { avatarKey: true } } } },
        package: { select: { id: true, name: true, deliveryMode: true, priceMinor: true } },
        paymentOrder: { select: { status: true, amountMinor: true } },
      },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  const countMap: Record<string, number> = {};
  if (data.counts && Array.isArray(data.counts)) {
    data.counts.forEach((item) => {
      countMap[item.status] = item._count;
    });
  }

  const bookingItems = data.items.map((b) => ({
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

  const existingPackageIds = new Set(
    bookingItems.filter((b) => b.resourceType === "FITNESS_PACKAGE").map((b) => b.resourceId)
  );

  const packageItems = packagePurchases
    .filter((p) => !existingPackageIds.has(p.packageId))
    .map((p) => ({
      id: p.id,
      member: {
        id: p.member.id,
        name: p.member.name,
        memberProfile: p.member.memberProfile,
      },
      resourceType: "FITNESS_PACKAGE",
      resourceId: p.package.id,
      startsAt: (p.startsAt || p.createdAt).toISOString(),
      endsAt: p.expiresAt?.toISOString(),
      amountMinor: p.paymentOrder?.amountMinor ?? p.package.priceMinor,
      mode: p.package.deliveryMode || "STUDIO",
      status: p.status === "ACTIVE" ? "CONFIRMED" : p.status === "PENDING_PAYMENT" ? "PENDING" : p.status,
      cancelReason: null,
      notes: `Package: ${p.package.name}`,
      paymentOrder: p.paymentOrder
        ? {
            status: p.paymentOrder.status,
            amountMinor: p.paymentOrder.amountMinor,
          }
        : null,
    }));

  const tab = search.get("status") || "ALL";
  const filteredPackageItems =
    tab === "ALL"
      ? packageItems
      : packageItems.filter((item) =>
          tab === "APPROVED"
            ? ["CONFIRMED", "IN_PROGRESS", "COMPLETED"].includes(item.status)
            : item.status === tab
        );

  const items = [...bookingItems, ...filteredPackageItems];

  return (
    <BookingSessionsView
      initialBookings={items}
      total={data.total + filteredPackageItems.length}
      page={data.page}
      pageSize={data.pageSize}
      counts={countMap}
      initialTab={search.get("status") || "ALL"}
    />
  );
}
