import { Bell } from "lucide-react";
import { requirePageUser } from "@/server/auth/page-guard";
import { prisma } from "@/server/database/prisma";
import { EmptyNote, GlowPageHeader, GlowStatusPill } from "@/components/glow/glow-ui";

export const dynamic = "force-dynamic";

export default async function Page() {
  const user = await requirePageUser(["SALON_OWNER"]);
  const items = await prisma.notification.findMany({
    where: { userId: user.id, archivedAt: null },
    orderBy: { createdAt: "desc" },
    take: 50,
  });

  return (
    <section className="space-y-5">
      <GlowPageHeader
        eyebrow="STUDIO ALERTS"
        title="Notifications"
        description="Booking confirmations, customer updates, and verification decisions."
      />

      {items.length === 0 ? (
        <EmptyNote title="No notifications yet" body="You are all caught up. Alerts for new bookings and verification reviews appear here." />
      ) : (
        <div className="space-y-3">
          {items.map((item) => (
            <article
              key={item.id}
              className={`flex items-start justify-between gap-3 rounded-2xl border p-4 shadow-xs ${
                item.readAt ? "border-[#e2e8f0] bg-white" : "border-[#fecdd3] bg-[#fff1f2]/50"
              }`}
            >
              <div className="flex items-start gap-3">
                <div className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-[#fff1f2] text-[#e11d48]">
                  <Bell className="h-4 w-4" />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-[#0f172a]">{item.title}</h2>
                  <p className="mt-0.5 text-xs text-[#475569]">{item.body}</p>
                  <p className="mt-1 text-[11px] text-[#94a3b8]">{item.createdAt.toLocaleString("en-IN")}</p>
                </div>
              </div>
              <GlowStatusPill status={item.readAt ? "READ" : "UNREAD"} />
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
