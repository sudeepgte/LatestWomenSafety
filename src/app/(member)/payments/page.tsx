import { formatPaise } from "@/lib/money";
import { formatWhen } from "@/lib/time";
import { requirePageUser } from "@/server/auth/page-guard";
import { prisma } from "@/server/database/prisma";

export const dynamic = "force-dynamic";

export default async function PaymentsPage() {
  const user = await requirePageUser(["MEMBER"]);
  const orders = await prisma.paymentOrder.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" } });
  return (
    <section className="mx-auto max-w-3xl px-4 py-8">
      <h1 className="text-2xl font-semibold">Payment history</h1>
      {orders.length === 0 ? <p className="mt-4 text-sm text-muted">No payments yet.</p> : orders.map((order) => (
        <p key={order.id} className="mt-3 rounded-xl bg-white p-3 text-sm">{formatWhen(order.createdAt)} · {order.module} · {order.status} · {formatPaise(order.amountMinor)} · {order.provider}</p>
      ))}
    </section>
  );
}
