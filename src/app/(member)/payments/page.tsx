import Link from "next/link";
import { formatPaise } from "@/lib/money";
import { formatWhen } from "@/lib/time";
import { requirePageUser } from "@/server/auth/page-guard";
import { prisma } from "@/server/database/prisma";
import { CreditCard, CheckCircle2, Clock, XCircle, RotateCcw, ArrowRight } from "lucide-react";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Payment History | Fight D Fear",
};

export default async function PaymentsPage() {
  const user = await requirePageUser(["MEMBER"]);
  const orders = await prisma.paymentOrder.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    include: { refunds: true },
  });

  const totalPaid = orders
    .filter((o) => o.status === "PAID")
    .reduce((sum, o) => sum + o.amountMinor, 0);

  const successfulCount = orders.filter((o) => o.status === "PAID").length;
  const pendingCount = orders.filter((o) => o.status === "PENDING" || o.status === "CREATED").length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <div className="inline-flex items-center gap-1.5 rounded-full bg-[#fff1f2] border border-[#fecdd3] px-3 py-1 text-xs font-bold text-[#f43f5e]">
          <CreditCard className="h-3.5 w-3.5" />
          <span>TRANSACTION AUDIT</span>
        </div>
        <h1 className="mt-2 text-2xl sm:text-3xl font-extrabold text-[#0f172a] tracking-tight">
          Payment History
        </h1>
        <p className="mt-1 text-xs sm:text-sm text-[#64748b]">
          Review your appointment receipts, package memberships, and transaction statuses.
        </p>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-2xl border border-[#e2e8f0] bg-white p-5 shadow-xs">
          <p className="text-xs font-bold text-[#64748b] uppercase tracking-wider">Total Transacted</p>
          <p className="mt-2 text-2xl font-black text-[#0f172a]">{formatPaise(totalPaid)}</p>
          <p className="mt-1 text-[11px] text-emerald-600 font-semibold">Verified Settled</p>
        </div>

        <div className="rounded-2xl border border-[#e2e8f0] bg-white p-5 shadow-xs">
          <p className="text-xs font-bold text-[#64748b] uppercase tracking-wider">Completed Orders</p>
          <p className="mt-2 text-2xl font-black text-[#0f172a]">{successfulCount}</p>
          <p className="mt-1 text-[11px] text-[#64748b]">All modules</p>
        </div>

        <div className="rounded-2xl border border-[#e2e8f0] bg-white p-5 shadow-xs">
          <p className="text-xs font-bold text-[#64748b] uppercase tracking-wider">Pending Orders</p>
          <p className="mt-2 text-2xl font-black text-[#0f172a]">{pendingCount}</p>
          <p className="mt-1 text-[11px] text-amber-600 font-semibold">Awaiting checkout</p>
        </div>
      </div>

      {/* Transaction List or Empty State */}
      {orders.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-[#cbd5e1] bg-white p-12 text-center shadow-xs">
          <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-[#fff1f2] text-[#f43f5e]">
            <CreditCard className="h-7 w-7" />
          </div>
          <h2 className="mt-4 text-base font-bold text-[#0f172a]">No payment records found</h2>
          <p className="mt-1 text-xs text-[#64748b] max-w-md mx-auto leading-relaxed">
            Your consultation invoices, class packages, and booking receipts will appear here once booked.
          </p>
          <div className="mt-6">
            <Link
              href="/doctors"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#f43f5e] px-4.5 py-2.5 text-xs font-bold text-white shadow-xs hover:bg-[#e11d48] transition"
            >
              <span>Explore Services</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      ) : (
        <div className="rounded-2xl border border-[#e2e8f0] bg-white overflow-hidden shadow-xs">
          <div className="divide-y divide-[#f1f5f9]">
            {orders.map((order) => {
              const isPaid = order.status === "PAID";
              const isPending = order.status === "PENDING" || order.status === "CREATED";

              return (
                <div key={order.id} className="p-4.5 hover:bg-[#f8fafc] transition flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-sm text-[#0f172a]">
                        {order.module} Service
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          isPaid
                            ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                            : isPending
                            ? "bg-amber-50 text-amber-700 border border-amber-200"
                            : "bg-slate-100 text-slate-700 border border-slate-200"
                        }`}
                      >
                        {order.status}
                      </span>
                    </div>
                    <p className="text-[#64748b] text-[11px]">
                      {formatWhen(order.createdAt)} · Gateway: {order.provider} · Ref: <span className="font-mono">{order.id}</span>
                    </p>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-4">
                    <span className="text-sm font-extrabold text-[#0f172a]">
                      {formatPaise(order.amountMinor)}
                    </span>
                    {isPending && (
                      <Link
                        href={`/payments/checkout?orderId=${order.id}`}
                        className="rounded-lg bg-[#f43f5e] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#e11d48] transition"
                      >
                        Complete Payment
                      </Link>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
