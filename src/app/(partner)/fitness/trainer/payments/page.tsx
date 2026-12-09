import { requirePageUser } from "@/server/auth/page-guard";
import { trainerFinance } from "@/server/services/fitness-ops-service";
import { lockedStudio } from "@/components/fitness/locked-studio";
import { PaymentHistoryView } from "@/components/fitness/payment-history-view";

export const dynamic = "force-dynamic";

export default async function PaymentsPage() {
  const user = await requirePageUser(["FITNESS_TRAINER"]);
  const locked = await lockedStudio();
  if (locked) return locked;

  const finance = await trainerFinance(user.id);

  const orders = finance.orders.map((order) => {
    const refund = order.refunds.reduce((sum, item) => sum + (item.status === "REFUNDED" ? item.amountMinor : 0), 0);
    const fee = order.commission?.amountMinor || 0;
    return {
      id: order.id,
      providerOrderId: order.providerOrderId,
      providerPaymentId: order.providerPaymentId,
      provider: order.provider,
      userName: order.user.name,
      userEmail: order.user.email,
      itemName: order.packagePurchase?.package.name || order.booking?.resourceType || order.referenceType,
      deliveryMode: order.packagePurchase?.package.deliveryMode || order.booking?.mode || null,
      grossMinor: order.amountMinor,
      feeMinor: fee,
      refundMinor: refund,
      netMinor: order.amountMinor - fee - refund,
      status: order.status,
      paidAt: order.paidAt ? order.paidAt.toISOString() : null,
      createdAt: order.createdAt.toISOString(),
    };
  });

  return (
    <PaymentHistoryView
      grossMinor={finance.grossMinor}
      feeMinor={finance.feeMinor}
      refundMinor={finance.refundMinor}
      netMinor={finance.netMinor}
      rateSource={finance.rateSource}
      rateBps={finance.rateBps}
      settlement={finance.settlement}
      trainerName={finance.trainerName}
      trainerPayout={finance.trainerPayout}
      orders={orders}
    />
  );
}

function Card({ label, value }: { label: string; value: string }) {
  return <article className="surface p-4"><p className="text-xs font-bold uppercase text-muted">{label}</p><p className="mt-2 text-2xl font-black">{value}</p></article>;
}
