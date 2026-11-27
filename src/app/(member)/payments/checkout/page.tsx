"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { api } from "@/lib/api-client";
import { useToasts } from "@/components/ui/toast";

type Order = {
  amountMinor: number;
  currency: string;
  provider: string;
  status: string;
  sandboxProof: string | null;
  booking?: { startsAt: string; mode: string | null; provider: { name: string } } | null;
};

function CheckoutForm() {
  const params = useSearchParams();
  const orderId = params.get("orderId") || "";
  const push = useToasts((state) => state.push);
  const [order, setOrder] = useState<Order | null>(null);
  const [message, setMessage] = useState(orderId ? "Loading payment details…" : "This checkout needs an order.");
  const [pending, setPending] = useState(false);

  useEffect(() => {
    if (!orderId) return;
    let cancelled = false;
    api<Order>(`/api/payments/orders/${orderId}`)
      .then((result) => {
        if (!cancelled) {
          setOrder(result);
          setMessage(result.status === "PAID" ? "This order is already paid." : "Review the amount, then continue.");
        }
      })
      .catch(() => {
        if (!cancelled) setMessage("This payment order could not be loaded for your account.");
      });
    return () => {
      cancelled = true;
    };
  }, [orderId]);

  const sandbox = order?.provider === "SANDBOX";
  const when = order?.booking?.startsAt
    ? new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" }).format(new Date(order.booking.startsAt))
    : null;

  return (
    <section className="mx-auto grid max-w-5xl gap-4 lg:grid-cols-2">
      <article className="surface p-6">
        <p className="text-xs font-bold tracking-[0.16em] text-[var(--primary-button)]">BOOKING</p>
        <h1 className="page-title mt-2">Checkout</h1>
        {order?.booking ? (
          <dl className="mt-5 grid gap-3 text-sm">
            <div><dt className="text-muted">Professional</dt><dd className="font-semibold">{order.booking.provider.name}</dd></div>
            <div><dt className="text-muted">Mode</dt><dd className="font-semibold">{order.booking.mode === "ONLINE" ? "Online" : "In person"}</dd></div>
            <div><dt className="text-muted">When</dt><dd className="font-semibold">{when}</dd></div>
          </dl>
        ) : <p className="mt-4 text-sm text-muted">Order details appear when the payment belongs to your account.</p>}
        <p className="mt-5 text-sm leading-6 text-muted">Cancellation follows the appointment rules after the booking is confirmed. This page does not show a security-certificate badge.</p>
      </article>
      <article className="surface p-6">
        <h2 className="text-lg font-semibold">Payment</h2>
        {sandbox ? <p className="mt-3 rounded-xl border border-[var(--warning-border)] bg-[var(--warning-bg)] p-3 text-sm text-[var(--warning)]">Development test transaction. Sandbox confirmation does not collect a live card payment.</p> : null}
        {order?.provider === "RAZORPAY" ? <p className="mt-3 text-sm text-muted">This order is waiting for Razorpay checkout. It is not marked paid until the provider signature is verified.</p> : null}
        <p className="mt-4 text-sm text-muted">Status</p>
        <p className="font-semibold">{order?.status || "Unavailable"}</p>
        <p className="mt-4 text-sm text-muted">Amount due</p>
        <p className="text-3xl font-bold text-[var(--navy)]">{order ? `₹${(order.amountMinor / 100).toFixed(2)}` : "—"}</p>
        <p className="mt-2 text-sm text-muted">{message}</p>
        <button
          className="bg-brand mt-5 w-full"
          type="button"
          disabled={pending || !order || order.status === "PAID" || !sandbox}
          onClick={async () => {
            if (!order?.sandboxProof) return;
            setPending(true);
            try {
              await api("/api/payments/sandbox/confirm", { method: "POST", body: JSON.stringify({ orderId, proof: order.sandboxProof }) });
              push("Test payment confirmed.");
              setOrder({ ...order, status: "PAID" });
              setMessage("Booking confirmed! The sandbox payment was recorded and is not a live card charge.");
            } catch (error) {
              push(error instanceof Error ? error.message : "Payment failed.", "err");
            } finally {
              setPending(false);
            }
          }}
        >
          {pending ? "Confirming…" : !order ? "Loading payment…" : sandbox ? "Confirm sandbox payment" : "Live checkout is not available here"}
        </button>
      </article>
    </section>
  );
}

export default function CheckoutPage() {
  return <Suspense fallback={<p className="text-sm text-muted">Loading checkout…</p>}><CheckoutForm /></Suspense>;
}
