import { redirect } from "next/navigation";
import { InvestorShell } from "@/components/investor/investor-shell";
import { NotificationCenter } from "@/components/notifications/notification-center";
import { requirePageUser } from "@/server/auth/page-guard";
import { getInvestorWorkspace } from "@/server/services/investor-service";
import { prisma } from "@/server/database/prisma";

export const dynamic = "force-dynamic";

export default async function InvestorNotificationsPage() {
  const user = await requirePageUser(["INVESTOR"]);
  const workspace = await getInvestorWorkspace(user.id);
  if (workspace.verification.status !== "APPROVED") redirect("/investor/complete-profile");

  const notifications = await prisma.notification.findMany({
    where: { userId: user.id, archivedAt: null },
    orderBy: { createdAt: "desc" },
    take: 50,
  });

  const rows = notifications.map((n) => ({
    id: n.id,
    type: n.type,
    title: n.title,
    body: n.body,
    href: n.href,
    readAt: n.readAt ? n.readAt.toISOString() : null,
    createdAt: n.createdAt.toISOString(),
  }));

  return (
    <InvestorShell>
      <NotificationCenter initialItems={rows} />
    </InvestorShell>
  );
}
