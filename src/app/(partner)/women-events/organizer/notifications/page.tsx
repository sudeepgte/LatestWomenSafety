import { EventHostShell } from "@/components/women-events/event-host-shell";
import { NotificationCenter } from "@/components/notifications/notification-center";
import { requirePageUser } from "@/server/auth/page-guard";
import { prisma } from "@/server/database/prisma";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Notifications | Women Events | Fight D Fear",
};

export default async function EventHostNotificationsPage() {
  const user = await requirePageUser(["EVENT_HOST"]);
  const rows = await prisma.notification.findMany({
    where: { userId: user.id, archivedAt: null },
    orderBy: { createdAt: "desc" },
    take: 50,
  });

  const initialItems = rows.map((row) => ({
    id: row.id,
    type: row.type,
    title: row.title,
    body: row.body,
    href: row.href,
    readAt: row.readAt ? row.readAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
  }));

  return (
    <EventHostShell>
      <div className="space-y-6">
        <div className="rounded-2xl border border-line bg-white p-6">
          <h1 className="text-2xl font-black text-[var(--navy)]">Notifications</h1>
          <p className="mt-1 text-xs sm:text-sm text-muted">
            Stay updated on profile verification, event approvals, and organizer alerts.
          </p>
        </div>
        <NotificationCenter initialItems={initialItems} />
      </div>
    </EventHostShell>
  );
}
