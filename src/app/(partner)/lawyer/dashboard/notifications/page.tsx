import { requirePageUser } from "@/server/auth/page-guard";
import { prisma } from "@/server/database/prisma";
import { NotificationCenter } from "@/components/notifications/notification-center";
import { LawyerServerShell } from "@/components/lawyers/lawyer-server-shell";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Notifications | Lawyer Portal | Fight D Fear",
};

export default async function LawyerNotificationsPage() {
  const user = await requirePageUser(["LAWYER"]);
  const items = await prisma.notification.findMany({
    where: { userId: user.id, archivedAt: null },
    orderBy: { createdAt: "desc" },
    take: 50,
  });

  return (
    <LawyerServerShell user={user} headerTitle="Notifications">
      <NotificationCenter
        initialItems={items.map((item) => ({
          id: item.id,
          type: item.type,
          title: item.title,
          body: item.body,
          href: item.href,
          readAt: item.readAt ? item.readAt.toISOString() : null,
          createdAt: item.createdAt.toISOString(),
        }))}
      />
    </LawyerServerShell>
  );
}
