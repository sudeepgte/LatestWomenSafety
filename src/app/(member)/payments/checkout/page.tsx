"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { api } from "@/lib/api-client";
import { useToasts } from "@/components/ui/toast";

type Order = {
  id: string;
  module?: string;
  amountMinor: number;
  currency: string;
  provider: string;
  providerOrderId?: string | null;
  razorpayKeyId?: string | null;
  status: string;
  sandboxProof: string | null;
  booking?: {
    id: string;
    startsAt: string;
    mode: string | null;
    provider: {
      name: string;
      doctorProfile?: { specialization: string; clinicAddress: string; city: string } | null;
      lawyerProfile?: { practiceAreas: string; officeAddress: string; city: string } | null;
    };
  } | null;
  fitnessSummary?: {
    referenceType: string;
    acceptanceRequired: boolean;
    providerName: string | null;
    service: string;
    startsAt: string | null;
    mode: string | null;
  } | null;
  martialSummary?: {
    enrollmentId: string;
    reference: string;
    centreName: string;
    centreCity: string;
    batchName: string;
    discipline: string;
    trainingMode: string;
    monthlyFeeMinor: number;
    admissionFeeMinor: number;
    trial: boolean;
    enrollmentStatus: string;
  } | null;
};

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => {
      open: () => void;
      on: (event: string, cb: (resp: { error?: { description?: string } }) => void) => void;
    };
  }
}

function loadRazorpayScript(): Promise<boolean> {
  if (typeof window === "undefined") return Promise.resolve(false);
  if (window.Razorpay) return Promise.resolve(true);
  return new Promise((resolve) => {
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

function CheckoutForm() {
  const params = useSearchParams();
  const orderId = params.get("orderId") || "";
  const push = useToasts((state) => state.push);
  const [order, setOrder] = useState<Order | null>(null);
  const [message, setMessage] = useState(orderId ? "Loading payment details…" : "This checkout needs an order.");
  const [pending, setPending] = useState(false);
  const [successModalOpen, setSuccessModalOpen] = useState(false);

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
  const razorpay = order?.provider === "RAZORPAY";

  const whenDate = order?.booking?.startsAt
    ? new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeZone: "Asia/Kolkata" }).format(
        new Date(order.booking.startsAt),
      )
    : null;
  const whenTime = order?.booking?.startsAt
    ? new Intl.DateTimeFormat("en-IN", { timeStyle: "short", timeZone: "Asia/Kolkata" }).format(
        new Date(order.booking.startsAt),
      )
    : null;

  async function handleRazorpayCheckout() {
    if (!order?.providerOrderId || !order.razorpayKeyId) {
      push("Razorpay order is not initialized.", "err");
      return;
    }
    setPending(true);
    const loaded = await loadRazorpayScript();
    if (!loaded || !window.Razorpay) {
      setPending(false);
      push("Could not load Razorpay checkout. Please try again.", "err");
      return;
    }
    const rzp = new window.Razorpay({
      key: order.razorpayKeyId,
      amount: order.amountMinor,
      currency: order.currency || "INR",
      name: "Fight D Fear",
      description: `Consultation with ${order.booking?.provider.name || "Doctor"}`,
      order_id: order.providerOrderId,
      handler: async (response: {
        razorpay_order_id: string;
        razorpay_payment_id: string;
        razorpay_signature: string;
      }) => {
        try {
          await api("/api/payments/razorpay/verify", {
            method: "POST",
            body: JSON.stringify({
              orderId: order.id,
              razorpayOrderId: response.razorpay_order_id,
              razorpayPaymentId: response.razorpay_payment_id,
              razorpaySignature: response.razorpay_signature,
            }),
          });
          setOrder({ ...order, status: "PAID" });
          setMessage("Payment verified and appointment confirmed.");
          setSuccessModalOpen(true);
        } catch (err) {
          push(err instanceof Error ? err.message : "Payment verification failed.", "err");
        } finally {
          setPending(false);
        }
      },
      modal: {
        ondismiss: () => setPending(false),
      },
    });
    rzp.on("payment.failed", (resp) => {
      setPending(false);
      push(resp.error?.description || "Payment failed. Please try again.", "err");
    });
    rzp.open();
  }

  async function handleSandboxConfirm() {
    if (!order?.sandboxProof) return;
    setPending(true);
    try {
      await api("/api/payments/sandbox/confirm", {
        method: "POST",
        body: JSON.stringify({ orderId, proof: order.sandboxProof }),
      });
      push("Payment confirmed.", "ok");
      setOrder({ ...order, status: "PAID" });
      setMessage(order.module === "FITNESS" ? "Payment recorded. Open your fitness workspace for the booking status." : "Booking confirmed!");
      setSuccessModalOpen(true);
    } catch (error) {
      push(error instanceof Error ? error.message : "Payment failed.", "err");
    } finally {
      setPending(false);
    }
  }

  const isEventOrder = order?.module === "EVENTS";
  const isFitnessOrder = !isEventOrder && (order?.module === "FITNESS" || Boolean(order?.fitnessSummary));
  const isMartialOrder = !isEventOrder && (order?.module === "MARTIAL_ARTS" || Boolean(order?.martialSummary));
  const isLawyerOrder = !isEventOrder && !isFitnessOrder && !isMartialOrder && (order?.module === "LAWYERS" || Boolean(order?.booking?.provider.lawyerProfile));
  const providerTitle = isMartialOrder ? "Centre" : isFitnessOrder ? "Coach" : isLawyerOrder ? "Advocate" : "Doctor";
  const specialtyLabel = isMartialOrder
    ? order?.martialSummary?.discipline
    : isFitnessOrder
      ? order?.fitnessSummary?.service
      : isLawyerOrder
        ? order?.booking?.provider.lawyerProfile?.practiceAreas
        : order?.booking?.provider.doctorProfile?.specialization;
  const appointmentsHref = isEventOrder
    ? "/women-events/my-registrations"
    : isMartialOrder
      ? "/centres/my-enrollments"
      : isFitnessOrder
        ? "/fitness/my-bookings"
        : isLawyerOrder
          ? "/lawyers/consultations"
          : "/doctors/myAppointments";
  const successTitle = isEventOrder
    ? "Event Tickets Booked Successfully!"
    : isMartialOrder
      ? "Enrollment Confirmed Successfully!"
      : isFitnessOrder
        ? order?.fitnessSummary?.acceptanceRequired
          ? "Payment recorded"
          : "Fitness purchase recorded"
        : "Appointment Booked Successfully!";
  const successBody = isEventOrder
    ? "Your event registration and payment are confirmed. Your QR ticket is now available in My Event Tickets."
    : isMartialOrder
      ? `Your martial arts enrollment payment for ${order?.martialSummary?.batchName || "your batch"} at ${order?.martialSummary?.centreName || "the centre"} is verified and your seat is active.`
      : isFitnessOrder
        ? order?.fitnessSummary?.acceptanceRequired
          ? "Payment is confirmed. This session stays pending until the coach accepts it."
          : "Payment is confirmed and your fitness purchase was updated."
        : `Your appointment has been successfully booked and payment has been received. Your ${providerTitle.toLowerCase()} has been notified about your appointment.`;

  return (
    <>
      <section className="mx-auto grid max-w-5xl gap-4 lg:grid-cols-2">
        <article className="surface p-6">
          <p className="text-xs font-bold tracking-[0.16em] text-[var(--primary-button)]">BOOKING SUMMARY</p>
          <h1 className="page-title mt-2">Checkout</h1>
          {order?.booking ? (
            <dl className="mt-5 grid gap-3 text-sm">
              <div>
                <dt className="text-muted">{providerTitle}</dt>
                <dd className="font-semibold">{order.booking.provider.name}</dd>
              </div>
              {specialtyLabel ? (
                <div>
                  <dt className="text-muted">{isLawyerOrder ? "Practice Areas" : "Specialization"}</dt>
                  <dd className="font-semibold">{specialtyLabel}</dd>
                </div>
              ) : null}
              <div>
                <dt className="text-muted">Consultation Mode</dt>
                <dd className="font-semibold">{order.booking.mode || "In person"}</dd>
              </div>
              <div>
                <dt className="text-muted">Date & Time</dt>
                <dd className="font-semibold">
                  {whenDate} · {whenTime}
                </dd>
              </div>
              <div>
                <dt className="text-muted">Appointment ID</dt>
                <dd className="font-mono text-xs">{order.booking.id}</dd>
              </div>
            </dl>
          ) : order?.martialSummary ? (
            <dl className="mt-5 grid gap-3 text-sm">
              <div>
                <dt className="text-muted">Martial Arts Centre</dt>
                <dd className="font-semibold">{order.martialSummary.centreName} ({order.martialSummary.centreCity})</dd>
              </div>
              <div>
                <dt className="text-muted">Program &amp; Batch</dt>
                <dd className="font-semibold">{order.martialSummary.batchName} · {order.martialSummary.discipline}</dd>
              </div>
              <div>
                <dt className="text-muted">Training Mode</dt>
                <dd className="font-semibold">{order.martialSummary.trainingMode}</dd>
              </div>
              <div>
                <dt className="text-muted">Fee Breakdown (Initial Cycle)</dt>
                <dd className="font-semibold">
                  Monthly ₹{(order.martialSummary.monthlyFeeMinor / 100).toFixed(2)} + One-time Admission ₹{(order.martialSummary.admissionFeeMinor / 100).toFixed(2)}
                </dd>
              </div>
              <div>
                <dt className="text-muted">Enrollment Reference</dt>
                <dd className="font-mono text-xs">{order.martialSummary.reference}</dd>
              </div>
            </dl>
          ) : (
            <p className="mt-4 text-sm text-muted">Order details appear when the payment belongs to your account.</p>
          )}
        </article>

        <article className="surface p-6">
          <h2 className="text-lg font-semibold">Payment</h2>
          {sandbox ? (
            <p className="mt-3 rounded-xl border border-[var(--warning-border)] bg-[var(--warning-bg)] p-3 text-sm text-[var(--warning)]">
              Development sandbox payment mode. Real Razorpay keys are not set in `.env`.
            </p>
          ) : null}
          {razorpay ? (
            <p className="mt-3 text-sm text-muted">
              Pay securely via Razorpay. Your appointment is confirmed only after backend signature verification.
            </p>
          ) : null}
          <p className="mt-4 text-sm text-muted">Status</p>
          <p className="font-semibold">{order?.status || "Unavailable"}</p>
          <p className="mt-4 text-sm text-muted">Final Payable Amount</p>
          <p className="text-3xl font-bold text-[var(--navy)]">
            {order ? `₹${(order.amountMinor / 100).toFixed(2)}` : "—"}
          </p>
          <p className="mt-2 text-sm text-muted">{message}</p>
          <button
            className="bg-brand mt-5 w-full min-h-[44px]"
            type="button"
            disabled={pending || !order || order.status === "PAID" || (!sandbox && !razorpay)}
            onClick={() => (razorpay ? void handleRazorpayCheckout() : void handleSandboxConfirm())}
          >
            {pending
              ? "Processing…"
              : !order
                ? "Loading payment…"
                : order.status === "PAID"
                  ? "Paid"
                  : razorpay
                    ? "Pay with Razorpay"
                    : "Confirm Sandbox Payment"}
          </button>
        </article>
      </section>

      {successModalOpen && order ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="appointment-booked-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0f172a]/55 p-4 backdrop-blur-xs"
        >
          <div className="surface w-full max-w-md rounded-2xl border border-emerald-200 bg-white p-6 shadow-2xl">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
              <CheckCircle2 className="h-7 w-7" />
            </div>
            <h2 id="appointment-booked-title" className="mt-4 text-center text-xl font-bold text-[var(--navy)]">
              {successTitle}
            </h2>
            <p className="mt-2 text-center text-sm leading-6 text-[var(--text-gray)]">
              {successBody}
            </p>
            <dl className="mt-4 space-y-1.5 rounded-xl border border-line bg-[#f8fafc] p-3.5 text-xs">
              {order.booking ? (
                <>
                  <div className="flex justify-between gap-2">
                    <dt className="text-muted">Appointment ID</dt>
                    <dd className="font-mono font-semibold">{order.booking.id}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-muted">{providerTitle}</dt>
                    <dd className="font-semibold">{order.booking.provider.name}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-muted">Consultation Mode</dt>
                    <dd className="font-semibold">{order.booking.mode || "In person"}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-muted">Date & Time</dt>
                    <dd className="font-semibold">
                      {whenDate} · {whenTime}
                    </dd>
                  </div>
                </>
              ) : null}
              <div className="flex justify-between gap-2">
                <dt className="text-muted">Payment Amount</dt>
                <dd className="font-semibold">₹{(order.amountMinor / 100).toFixed(2)}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-muted">Payment Status</dt>
                <dd className="font-bold text-emerald-700">{order.status}</dd>
              </div>
            </dl>
            <div className="mt-6 space-y-2.5">
              {((isFitnessOrder && order.fitnessSummary?.referenceType === "FITNESS_PACKAGE") || isMartialOrder) && (
                <a
                  href={`/api/payments/orders/${order.id}/invoice`}
                  className="inline-flex w-full min-h-[42px] items-center justify-center rounded-xl border border-[#fecdd3] bg-[#fff1f2] text-sm font-bold text-[#e11d48] hover:bg-[#ffe4e6] transition"
                >
                  {isMartialOrder ? "Download Payment Receipt (PDF)" : "Download PDF Invoice"}
                </a>
              )}
              <Link
                href={appointmentsHref}
                className="bg-brand inline-flex w-full min-h-[44px] items-center justify-center text-sm font-bold"
              >
                {isEventOrder
                  ? "View My Event Tickets"
                  : isMartialOrder
                    ? "View My Enrollments"
                    : isFitnessOrder
                      ? "View fitness bookings"
                      : "View My Appointments"}
              </Link>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}

export default function CheckoutPage() {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Loading checkout…</p>}>
      <CheckoutForm />
    </Suspense>
  );
}
