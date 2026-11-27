import { requirePageUser } from "@/server/auth/page-guard";
import { prisma } from "@/server/database/prisma";
import { MarkRead } from "@/components/forms/mark-read";

export const dynamic = "force-dynamic";

export default async function NotificationsPage() {
  const user = await requirePageUser();
  const items = await prisma.notification.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: 50 });
  return (
    <section className="mx-auto max-w-3xl px-4 py-8">
      <div className="flex items-center justify-between"><h1 className="text-2xl font-semibold">Notifications</h1><MarkRead /></div>
      {items.length === 0 ? <p className="mt-4 text-sm text-muted">No notifications.</p> : items.map((item) => (
        <article key={item.id} className="mt-3 rounded-xl bg-white p-3">
          <p className="font-medium">{item.title} {item.readAt ? "" : "· Unread"}</p>
          <p className="text-sm text-muted">{item.body}</p>
        </article>
      ))}
    </section>
  );
}
