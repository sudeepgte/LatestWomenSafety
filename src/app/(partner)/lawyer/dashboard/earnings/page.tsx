import { requireCompletedLawyerProfile } from "@/server/auth/page-guard";
import { LawyerServerShell } from "@/components/lawyers/lawyer-server-shell";
import { lawyerPracticeSummary } from "@/server/services/lawyer-service";
import { LawyerEarningsView } from "@/components/lawyers/lawyer-earnings-view";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Earnings & Settlement | Lawyer Portal | Fight D Fear",
};

function derivePayoutLabel(
  orderStatus: string,
  bookingStatus: string | undefined,
  creditedPayoutMinor: number,
) {
  if (orderStatus === "REFUNDED" || bookingStatus === "REFUNDED") return "Reversed / Refunded";
  if (orderStatus === "FAILED") return "Failed";
  if (orderStatus === "PENDING" || orderStatus === "CREATED") return "Awaiting Payment";
  if (orderStatus === "PAID") {
    if (bookingStatus !== "COMPLETED") return "Awaiting Completion";
    return creditedPayoutMinor > 0 ? "Credited" : "Pending Settlement";
  }
  return "Not Eligible";
}

export default async function LawyerEarningsPage() {
  const user = await requireCompletedLawyerProfile();
  const summary = await lawyerPracticeSummary(user.id);

  const orders = summary.orders.map((order) => {
    const comm = order.commission?.amountMinor || 0;
    const net = order.status === "PAID" ? order.amountMinor - comm : 0;
    return {
      id: order.id,
      createdAtIso: order.createdAt.toISOString(),
      bookingStartsAtIso: order.booking?.startsAt.toISOString() || null,
      bookingId: order.booking?.id || null,
      bookingStatus: order.booking?.status || null,
      mode: order.booking?.mode || null,
      clientName: order.booking?.member.name || "Client",
      amountMinor: order.amountMinor,
      commissionMinor: comm,
      netMinor: net,
      status: order.status,
      payoutLabel: derivePayoutLabel(order.status, order.booking?.status, summary.creditedPayoutMinor),
    };
  });

  return (
    <LawyerServerShell user={user} headerTitle="Earnings">
      <LawyerEarningsView
        orders={orders}
        totals={{
          grossMinor: summary.grossMinor,
          completedRevenueMinor: summary.completedRevenueMinor,
          commissionMinor: summary.commissionMinor,
          netMinor: summary.netMinor,
          pendingPayoutMinor: summary.pendingPayoutMinor,
          creditedPayoutMinor: summary.creditedPayoutMinor,
        }}
      />
    </LawyerServerShell>
  );
}
