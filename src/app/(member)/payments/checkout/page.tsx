"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  CreditCard,
  FileDown,
  Loader2,
  Lock,
  MessageSquare,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { api } from "@/lib/api-client";
import { useToasts } from "@/components/ui/toast";

type Order = {
  id: string;
  module?: string;
  amountMinor: number;
  currency: string;
  provider: string;
  providerOrderId?: string | null;
  providerPaymentId?: string | null;
  razorpayKeyId?: string | null;
  status: string;
  sandboxProof: string | null;
  booking?: {
    id: string;
    providerId?: string;
    startsAt: string;
    endsAt: string;
    status: string;
    mode: string | null;
    provider: {
      name: string;
      doctorProfile?: { specialization: string; clinicName?: string; clinicAddress: string; city: string } | null;
      lawyerProfile?: { practiceAreas: string; officeAddress: string; city: string } | null;
    };
  } | null;
  doctorSummary?: {
    avatarFileId: string | null;
    clinicName: string | null;
    autoConfirm: boolean;
    verificationStatus: string;
    holdExpiresAt: string | null;
  } | null;
  lawyerSummary?: {
    avatarFileId: string | null;
    practiceArea: string | null;
    city: string | null;
    officeAddress: string | null;
    verificationStatus: string;
    holdExpiresAt: string | null;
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

type PaymentOutcome = "NONE" | "VERIFYING" | "SUCCESS" | "FAILED" | "CANCELLED";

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

function humanMode(mode: string | null | undefined, module?: string): string {
  if (module === "GLOW_SPACE") {
    if (mode === "AT_HOME") return "At-home service";
    if (mode === "IN_SALON") return "In-salon service";
    return mode?.replaceAll("_", " ") || "Salon service";
  }
  if (mode === "VIDEO") return "Video Consultation";
  if (mode === "AUDIO") return "Audio Consultation";
  if (mode === "CHAT") return "Chat Consultation";
  if (mode === "ONLINE") return "Online Consultation";
  return "In-Person Consultation";
}

function humanPaymentStatus(status: string | undefined): string {
  if (!status) return "Unavailable";
  if (status === "CREATED" || status === "PENDING") return "Awaiting Payment";
  if (status === "PAID") return "Payment Successful";
  if (status === "FAILED") return "Payment Failed";
  if (status === "REFUNDED") return "Refunded";
  if (status === "PARTIALLY_REFUNDED") return "Partially Refunded";
  return status;
}

function humanBookingStatus(status: string | undefined, autoConfirm?: boolean, module?: string): string {
  const awaiting =
    module === "GLOW_SPACE"
      ? "Awaiting professional confirmation"
      : module === "LAWYERS"
        ? "Awaiting Advocate Confirmation"
        : "Awaiting Doctor Confirmation";
  if (status === "CONFIRMED") return "Appointment Confirmed";
  if (status === "PENDING") return awaiting;
  if (status === "CANCELLED") return "Reservation Cancelled";
  if (status === "REFUNDED") return "Refunded";
  if (status === "PENDING_PAYMENT") return "Awaiting Payment";
  return autoConfirm === false ? awaiting : "Appointment Confirmed";
}

function formatIstDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(iso));
}

function formatIstTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(iso));
}

function initialsOf(name: string): string {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || "")
    .join("");
}

function CheckoutForm() {
  const router = useRouter();
  const params = useSearchParams();
  const orderId = params.get("orderId") || "";
  const push = useToasts((state) => state.push);

  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(Boolean(orderId));
  const [loadError, setLoadError] = useState<string | null>(
    orderId ? null : "This checkout requires a valid order reference.",
  );
  const [pending, setPending] = useState(false);
  const [outcome, setOutcome] = useState<PaymentOutcome>("NONE");
  const [outcomeMessage, setOutcomeMessage] = useState<string>("");
  const [cancelling, setCancelling] = useState(false);

  const fetchOrder = useCallback(async () => {
    if (!orderId) return null;
    try {
      const result = await api<Order>(`/api/payments/orders/${orderId}`);
      setOrder(result);
      setLoadError(null);
      return result;
    } catch (error) {
      const msg = error instanceof Error ? error.message : "This payment order could not be loaded for your account.";
      setLoadError(msg);
      return null;
    } finally {
      setLoading(false);
    }
  }, [orderId]);

  useEffect(() => {
    if (!orderId) return;
    void fetchOrder();
  }, [orderId, fetchOrder]);

  const sandbox = order?.provider === "SANDBOX";
  const razorpay = order?.provider === "RAZORPAY";
  const isTestMode = Boolean(order?.razorpayKeyId?.startsWith("rzp_test_"));
  const isPaid = order?.status === "PAID";
  const isExpired = order?.booking?.status === "CANCELLED";

  const durationMinutes =
    order?.booking?.startsAt && order?.booking?.endsAt
      ? Math.max(
          10,
          Math.round(
            (new Date(order.booking.endsAt).getTime() - new Date(order.booking.startsAt).getTime()) / 60000,
          ),
        )
      : 30;

  async function handleRazorpayCheckout() {
    if (!order || pending || isPaid || isExpired) return;
    if (!order.providerOrderId || !order.razorpayKeyId) {
      push("Razorpay order is not initialized. Please refresh.", "err");
      return;
    }
    setPending(true);
    setOutcome("NONE");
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
      description: isLawyerOrder
        ? `Legal Consultation (${specialtyLabel || "Advocacy"}) with ${displayProviderName}`
        : `Consultation with ${displayProviderName}`,
      order_id: order.providerOrderId,
      theme: { color: "#F43F5E" },
      handler: async (response: {
        razorpay_order_id: string;
        razorpay_payment_id: string;
        razorpay_signature: string;
      }) => {
        setOutcome("VERIFYING");
        setOutcomeMessage("Verifying your payment.");
        try {
          await api<{ status: string; providerPaymentId?: string; bookingStatus?: string | null }>(
            "/api/payments/razorpay/verify",
            {
              method: "POST",
              body: JSON.stringify({
                orderId: order.id,
                razorpayOrderId: response.razorpay_order_id,
                razorpayPaymentId: response.razorpay_payment_id,
                razorpaySignature: response.razorpay_signature,
              }),
            },
          );
          await fetchOrder();
          setOutcome("SUCCESS");
        } catch (err) {
          const msg = err instanceof Error ? err.message : "Payment verification failed.";
          await fetchOrder();
          setOutcomeMessage(msg);
          setOutcome("FAILED");
        } finally {
          setPending(false);
        }
      },
      modal: {
        ondismiss: () => {
          setPending(false);
          setOutcome((current) => {
            if (current === "VERIFYING" || current === "SUCCESS" || current === "FAILED") return current;
            setOutcomeMessage("Your payment was not completed. Your slot remains held briefly until the reservation expires.");
            return "CANCELLED";
          });
        },
      },
    });
    rzp.on("payment.failed", (resp) => {
      setPending(false);
      setOutcomeMessage(resp.error?.description || "Your payment could not be processed. Please try again.");
      setOutcome("FAILED");
    });
    rzp.open();
  }

  async function handleSandboxConfirm() {
    if (!order?.sandboxProof || pending || isPaid) return;
    setPending(true);
    setOutcome("VERIFYING");
    setOutcomeMessage("Verifying your payment.");
    try {
      await api("/api/payments/sandbox/confirm", {
        method: "POST",
        body: JSON.stringify({ orderId, proof: order.sandboxProof }),
      });
      await fetchOrder();
      setOutcome("SUCCESS");
    } catch (error) {
      setOutcomeMessage(error instanceof Error ? error.message : "Payment failed.");
      setOutcome("FAILED");
    } finally {
      setPending(false);
    }
  }

  async function handleCancelReservation() {
    if (!order?.booking?.id || cancelling) return;
    setCancelling(true);
    try {
      await api(`/api/bookings/${order.booking.id}/cancel`, {
        method: "POST",
        body: JSON.stringify({ reason: "Reservation cancelled by member at checkout" }),
      });
      push("Reservation cancelled.", "ok");
      router.push(isLawyerOrder ? "/lawyers" : "/doctors");
    } catch (error) {
      push(error instanceof Error ? error.message : "Could not cancel reservation.", "err");
    } finally {
      setCancelling(false);
    }
  }

  const isEventOrder = order?.module === "EVENTS";
  const isFitnessOrder = !isEventOrder && (order?.module === "FITNESS" || Boolean(order?.fitnessSummary));
  const isMartialOrder = !isEventOrder && (order?.module === "MARTIAL_ARTS" || Boolean(order?.martialSummary));
  const isLawyerOrder =
    !isEventOrder && !isFitnessOrder && !isMartialOrder && (order?.module === "LAWYERS" || Boolean(order?.booking?.provider.lawyerProfile));
  const isDoctorOrder = order?.module === "DOCTORS" && Boolean(order?.booking);

  const providerTitle = isMartialOrder ? "Centre" : isFitnessOrder ? "Coach" : isLawyerOrder ? "Advocate" : "Doctor";
  const rawProviderName = order?.booking?.provider.name || "";
  const displayProviderName =
    isLawyerOrder && rawProviderName && !rawProviderName.startsWith("Adv.")
      ? `Adv. ${rawProviderName}`
      : rawProviderName || providerTitle;
  const specialtyLabel = isMartialOrder
    ? order?.martialSummary?.discipline
    : isFitnessOrder
      ? order?.fitnessSummary?.service
      : isLawyerOrder
        ? order?.lawyerSummary?.practiceArea || order?.booking?.provider.lawyerProfile?.practiceAreas?.split(",")[0]?.trim()
        : order?.booking?.provider.doctorProfile?.specialization;
  const providerAvatarFileId = isLawyerOrder
    ? order?.lawyerSummary?.avatarFileId
    : order?.doctorSummary?.avatarFileId;
  const holdExpiresAt = isLawyerOrder
    ? order?.lawyerSummary?.holdExpiresAt
    : order?.doctorSummary?.holdExpiresAt;
  const bookingReference = order?.booking
    ? isLawyerOrder
      ? `FDF-${order.booking.id.slice(-8).toUpperCase()}`
      : order.booking.id.slice(0, 12)
    : null;

  const appointmentsHref = isEventOrder
    ? "/women-events/my-registrations"
    : isMartialOrder
      ? "/centres/my-enrollments?tab=bookings"
      : isFitnessOrder
        ? "/fitness/my-bookings"
        : isLawyerOrder
          ? "/lawyers/consultations"
          : "/doctors/myAppointments";

  const canDownloadInvoice =
    isPaid &&
    ((isFitnessOrder && order?.fitnessSummary?.referenceType === "FITNESS_PACKAGE") ||
      isMartialOrder ||
      isDoctorOrder);

  const autoConfirmed =
    order?.booking?.status === "CONFIRMED" ||
    (order?.booking?.status !== "PENDING" && order?.doctorSummary?.autoConfirm !== false);

  const amountText = order ? `₹${(order.amountMinor / 100).toFixed(2)}` : "—";

  if (loading) {
    return (
      <div className="mx-auto flex max-w-5xl items-center justify-center rounded-3xl border border-slate-200 bg-white p-12 shadow-xs">
        <div className="flex items-center gap-3 text-sm font-semibold text-[#0F172A]">
          <Loader2 className="h-5 w-5 animate-spin text-[#F43F5E]" />
          <span>Loading your appointment &amp; payment details…</span>
        </div>
      </div>
    );
  }

  if (loadError || !order) {
    return (
      <div className="mx-auto max-w-xl rounded-3xl border border-rose-200 bg-white p-8 text-center shadow-xs">
        <XCircle className="mx-auto h-10 w-10 text-[#DC2626]" />
        <h1 className="mt-3 text-xl font-bold text-[#0F172A]">Payment Order Unavailable</h1>
        <p className="mt-2 text-sm text-slate-600">{loadError || "Could not load this checkout session."}</p>
        <Link
          href="/doctors"
          className="mt-5 inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[#F43F5E] px-5 text-sm font-bold text-white hover:bg-[#E11D48]"
        >
          Browse Doctors
        </Link>
      </div>
    );
  }

  return (
    <>
      <div className="mx-auto max-w-5xl space-y-6">
        {/* Top Header */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#F43F5E]">
              {isMartialOrder
                ? "SECURE MARTIAL ARTS CHECKOUT"
                : isLawyerOrder
                  ? "SECURE LEGAL CONSULTATION CHECKOUT"
                  : "SECURE HEALTHCARE CHECKOUT"}
            </p>
            <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-[#0F172A] sm:text-3xl">
              {isMartialOrder
                ? "Complete Your Batch Enrollment Payment"
                : isLawyerOrder
                  ? "Complete Your Legal Consultation Payment"
                  : "Complete Your Appointment Payment"}
            </h1>
          </div>
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-[#ECFDF5] px-3.5 py-1.5 text-xs font-bold text-[#059669]">
            <Lock className="h-3.5 w-3.5" />
            <span>256-Bit Encrypted Checkout</span>
          </div>
        </div>

        {/* Two-Column Desktop / Single-Column Mobile Layout */}
        <section className="grid gap-6 lg:grid-cols-[1.15fr_0.85fr]">
          {/* Left Column: Appointment / Service Summary */}
          <article className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-7">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <h2 className="text-base font-bold text-[#0F172A]">
                {isMartialOrder ? "Enrollment Summary" : "Appointment Summary"}
              </h2>
              {bookingReference ? (
                <span className="rounded-full border border-slate-200 bg-[#F8FAFC] px-2.5 py-1 font-mono text-[11px] font-semibold text-slate-600">
                  Ref: {bookingReference}
                </span>
              ) : null}
            </div>

            {order.booking ? (
              <div className="mt-5 space-y-5">
                {/* Doctor / Advocate Identity Card */}
                <div className="flex items-start gap-4 rounded-2xl border border-[#FECDD3]/70 bg-[#FFF1F2]/50 p-4">
                  {providerAvatarFileId ? (
                    <img
                      src={`/api/files/${providerAvatarFileId}`}
                      alt={displayProviderName}
                      className="h-16 w-16 shrink-0 rounded-2xl border border-rose-200 object-cover shadow-xs"
                    />
                  ) : (
                    <span className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl bg-[#0F172A] text-lg font-extrabold text-white">
                      {initialsOf(displayProviderName)}
                    </span>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-lg font-extrabold text-[#0F172A]">{displayProviderName}</h3>
                      {isDoctorOrder || isLawyerOrder ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-[#ECFDF5] px-2.5 py-0.5 text-[11px] font-bold text-[#059669]">
                          <ShieldCheck className="h-3.5 w-3.5" />
                          <span>
                            {isLawyerOrder
                              ? order.lawyerSummary?.verificationStatus || "Verified Advocate"
                              : order.doctorSummary?.verificationStatus || "Verified Practitioner"}
                          </span>
                        </span>
                      ) : null}
                    </div>
                    {specialtyLabel ? (
                      <p className="mt-0.5 text-xs font-bold uppercase tracking-wider text-[#F43F5E]">
                        {specialtyLabel}
                      </p>
                    ) : null}
                    {order.booking.provider.doctorProfile ? (
                      <p className="mt-1.5 flex items-start gap-1.5 text-xs text-slate-600">
                        <Building2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
                        <span>
                          {order.doctorSummary?.clinicName || order.booking.provider.doctorProfile.clinicName
                            ? `${order.doctorSummary?.clinicName || order.booking.provider.doctorProfile.clinicName}, `
                            : ""}
                          {order.booking.provider.doctorProfile.clinicAddress},{" "}
                          {order.booking.provider.doctorProfile.city}
                        </span>
                      </p>
                    ) : isLawyerOrder && (order.lawyerSummary?.officeAddress || order.lawyerSummary?.city) ? (
                      <p className="mt-1.5 flex items-start gap-1.5 text-xs text-slate-600">
                        <Building2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
                        <span>
                          {order.booking.mode === "IN_PERSON" && order.lawyerSummary?.officeAddress
                            ? `${order.lawyerSummary.officeAddress}${order.lawyerSummary.city ? `, ${order.lawyerSummary.city}` : ""}`
                            : order.lawyerSummary?.city || order.lawyerSummary?.officeAddress}
                        </span>
                      </p>
                    ) : null}
                  </div>
                </div>

                {/* Consultation Details Grid */}
                <dl className="grid gap-3 sm:grid-cols-2">
                  <div className="rounded-2xl border border-slate-200 bg-[#F8FAFC] p-3.5">
                    <dt className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      <Calendar className="h-3.5 w-3.5 text-[#F43F5E]" />
                      <span>Appointment Date</span>
                    </dt>
                    <dd className="mt-1 text-sm font-bold text-[#0F172A]">
                      {formatIstDate(order.booking.startsAt)}
                    </dd>
                  </div>

                  <div className="rounded-2xl border border-slate-200 bg-[#F8FAFC] p-3.5">
                    <dt className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      <Clock className="h-3.5 w-3.5 text-[#F43F5E]" />
                      <span>Time &amp; Duration</span>
                    </dt>
                    <dd className="mt-1 text-sm font-bold text-[#0F172A]">
                      {formatIstTime(order.booking.startsAt)} – {formatIstTime(order.booking.endsAt)} ({durationMinutes}{" "}
                      min)
                    </dd>
                  </div>

                  <div className="rounded-2xl border border-slate-200 bg-[#F8FAFC] p-3.5">
                    <dt className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      Consultation Mode
                    </dt>
                    <dd className="mt-1 text-sm font-bold text-[#0F172A]">{humanMode(order.booking.mode, order.module)}</dd>
                  </div>

                  <div className="rounded-2xl border border-slate-200 bg-[#F8FAFC] p-3.5">
                    <dt className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      Appointment Reference
                    </dt>
                    <dd className="mt-1 truncate font-mono text-xs font-semibold text-[#0F172A]">
                      {bookingReference || order.booking.id}
                    </dd>
                  </div>
                </dl>

                {/* Cancellation & Refund Policy */}
                <div className="rounded-2xl border border-slate-200 bg-[#F8FAFC] p-4 text-xs leading-relaxed text-slate-600">
                  <p className="font-bold text-[#0F172A]">Cancellation &amp; Refund Policy</p>
                  <p className="mt-1">
                    {isLawyerOrder
                      ? "Rescheduling or cancellation is supported directly from your My Legal Appointments dashboard according to the platform cancellation window. Eligible refunds are processed automatically per platform policy."
                      : "Rescheduling or cancellation is supported directly from your Appointments dashboard according to the platform cancellation window. If the doctor declines a pending request, a full refund is initiated automatically."}
                  </p>
                </div>
              </div>
            ) : order.martialSummary ? (
              <dl className="mt-5 grid gap-3 text-sm">
                <div>
                  <dt className="text-muted">Martial Arts Centre</dt>
                  <dd className="font-semibold">
                    {order.martialSummary.centreName} ({order.martialSummary.centreCity})
                  </dd>
                </div>
                <div>
                  <dt className="text-muted">Program &amp; Batch</dt>
                  <dd className="font-semibold">
                    {order.martialSummary.batchName} · {order.martialSummary.discipline}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted">Training Mode</dt>
                  <dd className="font-semibold">{order.martialSummary.trainingMode}</dd>
                </div>
                <div>
                  <dt className="text-muted">Fee Breakdown (Initial Cycle)</dt>
                  <dd className="font-semibold">
                    Monthly ₹{(order.martialSummary.monthlyFeeMinor / 100).toFixed(2)} + One-time Admission ₹
                    {(order.martialSummary.admissionFeeMinor / 100).toFixed(2)}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted">Enrollment Reference</dt>
                  <dd className="font-mono text-xs">{order.martialSummary.reference}</dd>
                </div>
              </dl>
            ) : (
              <p className="mt-4 text-sm text-slate-600">
                Order details appear when the payment belongs to your account.
              </p>
            )}
          </article>

          {/* Right Column: Payment Summary */}
          <article className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-7 flex flex-col justify-between">
            <div className="space-y-5">
              <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                <h2 className="text-base font-bold text-[#0F172A]">Payment Summary</h2>
                <span
                  className={`rounded-full px-3 py-1 text-xs font-bold ${
                    isPaid
                      ? "border border-emerald-200 bg-[#ECFDF5] text-[#059669]"
                      : isExpired || order.status === "FAILED"
                        ? "border border-rose-200 bg-[#FFF1F2] text-[#DC2626]"
                        : "border border-amber-200 bg-amber-50 text-amber-800"
                  }`}
                >
                  {isExpired ? "Reservation Expired" : humanPaymentStatus(order.status)}
                </span>
              </div>

              {/* Fee Breakdown */}
              <dl className="space-y-3 text-sm">
                <div className="flex items-center justify-between">
                  <dt className="text-slate-600">{isMartialOrder ? "Batch Enrollment Fee" : "Consultation Fee"}</dt>
                  <dd className="font-semibold text-[#0F172A]">{amountText}</dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-slate-600">Platform &amp; Processing Charges</dt>
                  <dd className="font-semibold text-[#059669]">₹0.00</dd>
                </div>
                <div className="flex items-center justify-between border-t border-slate-200 pt-3">
                  <dt className="text-base font-extrabold text-[#0F172A]">Final Payable Amount</dt>
                  <dd className="text-2xl font-black text-[#0F172A]">{amountText}</dd>
                </div>
              </dl>

              {/* Razorpay / Payment Gateway Info */}
              {razorpay ? (
                <div className="rounded-2xl border border-slate-200 bg-[#F8FAFC] p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0F172A]">
                      <CreditCard className="h-4 w-4 text-[#F43F5E]" />
                      <span>Secure Payments Powered by Razorpay</span>
                    </span>
                    {isTestMode ? (
                      <span className="rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                        TEST MODE
                      </span>
                    ) : null}
                  </div>
                  <p className="text-xs leading-relaxed text-slate-600">
                    Supports UPI, UPI QR Code, Credit &amp; Debit Cards, Net Banking, and Wallets. Payment is confirmed
                    only after server-side signature and capture verification.
                  </p>
                </div>
              ) : isLawyerOrder ? (
                <div className="rounded-2xl border border-rose-200 bg-[#FFF1F2] p-4 text-xs font-medium text-[#DC2626]">
                  Razorpay payment gateway is not configured for legal consultations. Please contact support.
                </div>
              ) : sandbox ? (
                <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
                  Development sandbox payment mode for this service module.
                </div>
              ) : null}

              {/* Reservation Expiry */}
              {holdExpiresAt && !isPaid && !isExpired ? (
                <p className="text-xs font-medium text-slate-600">
                  Reservation held until{" "}
                  <strong className="text-[#0F172A]">{formatIstTime(holdExpiresAt)} IST</strong>.
                  Please complete payment before expiry.
                </p>
              ) : null}

              {isExpired ? (
                <div className="rounded-2xl border border-rose-200 bg-[#FFF1F2] p-4 text-xs font-medium text-[#DC2626]">
                  {isLawyerOrder
                    ? "This legal consultation reservation has expired. Please return to the advocate's profile and choose an available slot."
                    : "This appointment reservation has expired. Please return to the doctor's profile and choose an available slot."}
                </div>
              ) : null}
            </div>

            <div className="mt-6 space-y-3">
              {isPaid ? (
                <div className="space-y-2.5">
                  {canDownloadInvoice ? (
                    <a
                      href={`/api/payments/orders/${order.id}/invoice`}
                      className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-[#FECDD3] bg-[#FFF1F2] px-4 text-sm font-bold text-[#E11D48] transition hover:bg-[#FFE4E6]"
                    >
                      <FileDown className="h-4 w-4" />
                      <span>Download Invoice (PDF)</span>
                    </a>
                  ) : null}
                  <Link
                    href={appointmentsHref}
                    className="inline-flex min-h-[46px] w-full items-center justify-center rounded-xl bg-[#059669] px-5 text-sm font-bold text-white shadow-sm transition hover:bg-[#047857]"
                  >
                    {isLawyerOrder ? "View My Appointments" : "View My Appointment"}
                  </Link>
                </div>
              ) : isExpired ? (
                <Link
                  href={isLawyerOrder ? "/lawyers" : "/doctors"}
                  className="inline-flex min-h-[46px] w-full items-center justify-center rounded-xl bg-[#F43F5E] px-5 text-sm font-bold text-white shadow-sm transition hover:bg-[#E11D48]"
                >
                  Select Another Appointment Slot
                </Link>
              ) : (
                <>
                  <button
                    className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#F43F5E] px-5 text-sm font-bold text-white shadow-sm transition hover:bg-[#E11D48] disabled:cursor-not-allowed disabled:opacity-50"
                    type="button"
                    disabled={pending || !razorpay && (isLawyerOrder || !sandbox)}
                    onClick={() =>
                      razorpay
                        ? void handleRazorpayCheckout()
                        : !isLawyerOrder
                          ? void handleSandboxConfirm()
                          : undefined
                    }
                  >
                    {pending ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>Processing Payment…</span>
                      </>
                    ) : razorpay || isLawyerOrder ? (
                      <>
                        <Lock className="h-4 w-4" />
                        <span>Pay {amountText} Securely</span>
                      </>
                    ) : (
                      <span>Confirm Sandbox Payment ({amountText})</span>
                    )}
                  </button>
                  {order.booking ? (
                    <button
                      type="button"
                      disabled={cancelling || pending}
                      onClick={() => void handleCancelReservation()}
                      className="inline-flex min-h-[42px] w-full items-center justify-center rounded-xl border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
                    >
                      {cancelling ? "Cancelling Reservation…" : "Cancel Reservation"}
                    </button>
                  ) : null}
                </>
              )}
            </div>
          </article>
        </section>
      </div>

      {/* 1. Payment Verification Pending Modal */}
      {outcome === "VERIFYING" ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="payment-verifying-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/60 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-sm rounded-3xl border border-slate-200 bg-white p-7 text-center shadow-2xl">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#FFF1F2]">
              <Loader2 className="h-8 w-8 animate-spin text-[#F43F5E]" />
            </div>
            <h2 id="payment-verifying-title" className="mt-4 text-lg font-extrabold text-[#0F172A]">
              Verifying your payment.
            </h2>
            <p className="mt-1.5 text-sm text-slate-600">
              Please wait while we securely verify your transaction with Razorpay. Do not close or refresh this window.
            </p>
          </div>
        </div>
      ) : null}

      {/* 2. Payment Success Modal */}
      {outcome === "SUCCESS" ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="payment-success-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/60 p-4 backdrop-blur-xs animate-in fade-in duration-200"
        >
          <div className="w-full max-w-md rounded-3xl border border-emerald-200 bg-white p-6 shadow-2xl animate-in zoom-in-95 fade-in duration-200">
            <div className="relative mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#ECFDF5]">
              <span className="absolute inset-0 rounded-full bg-emerald-400/20 animate-ping" />
              <CheckCircle2 className="relative h-9 w-9 text-[#059669]" />
            </div>

            <h2 id="payment-success-title" className="mt-4 text-center text-xl font-extrabold text-[#0F172A]">
              {isMartialOrder ? "Enrollment Confirmed Successfully!" : "Payment Successful!"}
            </h2>
            <p className="mt-1.5 text-center text-sm leading-relaxed text-slate-600">
              {isMartialOrder
                ? "Your payment has been verified and your Martial Arts batch enrollment is now active."
                : isDoctorOrder
                  ? autoConfirmed
                    ? "Your payment has been completed successfully. Your appointment is confirmed."
                    : "Your payment has been completed successfully. Your appointment is awaiting confirmation from the doctor."
                  : isLawyerOrder
                    ? "Your payment has been successfully verified, and your legal consultation has been confirmed."
                    : "Your payment has been completed and verified successfully."}
            </p>

            <dl className="mt-4 space-y-2 rounded-2xl border border-slate-200 bg-[#F8FAFC] p-4 text-xs">
              {order.martialSummary ? (
                <>
                  <div className="flex justify-between gap-2">
                    <dt className="text-slate-500">Martial Arts Centre</dt>
                    <dd className="font-bold text-[#0F172A]">{order.martialSummary.centreName}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-slate-500">Program &amp; Batch</dt>
                    <dd className="font-semibold text-[#0F172A]">
                      {order.martialSummary.batchName} · {order.martialSummary.discipline}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-slate-500">Training Mode</dt>
                    <dd className="font-semibold text-[#0F172A]">{order.martialSummary.trainingMode}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-slate-500">Enrollment Reference</dt>
                    <dd className="font-mono font-semibold text-[#0F172A]">{order.martialSummary.reference}</dd>
                  </div>
                </>
              ) : null}
              {order.booking ? (
                <>
                  <div className="flex justify-between gap-2">
                    <dt className="text-slate-500">{providerTitle}</dt>
                    <dd className="font-bold text-[#0F172A]">{displayProviderName}</dd>
                  </div>
                  {isLawyerOrder && specialtyLabel ? (
                    <div className="flex justify-between gap-2">
                      <dt className="text-slate-500">Legal Practice Area</dt>
                      <dd className="font-semibold text-[#0F172A]">{specialtyLabel}</dd>
                    </div>
                  ) : null}
                  <div className="flex justify-between gap-2">
                    <dt className="text-slate-500">Consultation Mode</dt>
                    <dd className="font-semibold text-[#0F172A]">{humanMode(order.booking.mode, order.module)}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-slate-500">Appointment Date</dt>
                    <dd className="font-semibold text-[#0F172A]">{formatIstDate(order.booking.startsAt)}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-slate-500">Time Slot</dt>
                    <dd className="font-semibold text-[#0F172A]">
                      {formatIstTime(order.booking.startsAt)} – {formatIstTime(order.booking.endsAt)}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-slate-500">Appointment Reference</dt>
                    <dd className="font-mono font-semibold text-[#0F172A]">
                      {bookingReference || order.booking.id}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-slate-500">Appointment Status</dt>
                    <dd className="font-bold text-[#059669]">
                      {humanBookingStatus(order.booking.status, order.doctorSummary?.autoConfirm, order.module)}
                    </dd>
                  </div>
                </>
              ) : null}
              <div className="flex justify-between gap-2 border-t border-slate-200 pt-2">
                <dt className="text-slate-500">Amount Paid</dt>
                <dd className="font-extrabold text-[#059669]">{amountText}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500">Payment Reference</dt>
                <dd className="font-mono font-semibold text-[#0F172A]">
                  {order.providerPaymentId || order.id}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500">Payment Status</dt>
                <dd className="font-bold text-[#059669]">{humanPaymentStatus(order.status)}</dd>
              </div>
            </dl>

            <div className="mt-5 grid gap-2.5">
              {order.module === "LAWYERS" && order.booking?.providerId ? (
                <Link
                  href={`/messages?with=${order.booking.providerId}`}
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#E11D48] px-4 text-sm font-bold text-white shadow-sm transition hover:bg-[#BE123C]"
                >
                  <MessageSquare className="h-4 w-4" />
                  <span>Chat With Lawyer</span>
                </Link>
              ) : null}
              <Link
                href={appointmentsHref}
                className="inline-flex min-h-[44px] w-full items-center justify-center rounded-xl bg-[#059669] px-4 text-sm font-bold text-white shadow-sm transition hover:bg-[#047857]"
              >
                {isMartialOrder
                  ? "View My Enrollments"
                  : isLawyerOrder
                    ? "View My Appointments"
                    : "View My Appointment"}
              </Link>
              {canDownloadInvoice ? (
                <a
                  href={`/api/payments/orders/${order.id}/invoice`}
                  className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border border-[#FECDD3] bg-[#FFF1F2] px-4 text-sm font-bold text-[#E11D48] transition hover:bg-[#FFE4E6]"
                >
                  <FileDown className="h-4 w-4" />
                  <span>Download Invoice</span>
                </a>
              ) : null}
              <Link
                href="/dashboard"
                className="inline-flex min-h-[42px] w-full items-center justify-center rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-[#0F172A] transition hover:bg-slate-50"
              >
                Go to Dashboard
              </Link>
            </div>
          </div>
        </div>
      ) : null}

      {/* 3. Payment Failed Modal */}
      {outcome === "FAILED" ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="payment-failed-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/60 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-md rounded-3xl border border-rose-200 bg-white p-6 shadow-2xl">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#FFF1F2]">
              <XCircle className="h-9 w-9 text-[#DC2626]" />
            </div>
            <h2 id="payment-failed-title" className="mt-4 text-center text-xl font-extrabold text-[#0F172A]">
              {isLawyerOrder ? "Payment Unsuccessful" : "Payment Failed"}
            </h2>
            <p className="mt-1.5 text-center text-sm leading-relaxed text-slate-600">
              {outcomeMessage || "Your payment could not be completed. Please try again."}
            </p>
            <div className="mt-5 grid gap-2.5">
              {!isExpired ? (
                <button
                  type="button"
                  onClick={async () => {
                    const refreshed = await fetchOrder();
                    if (refreshed?.status === "PAID") {
                      setOutcome("SUCCESS");
                      return;
                    }
                    setOutcome("NONE");
                    if (razorpay) {
                      void handleRazorpayCheckout();
                    } else if (!isLawyerOrder) {
                      void handleSandboxConfirm();
                    }
                  }}
                  className="inline-flex min-h-[44px] w-full items-center justify-center rounded-xl bg-[#F43F5E] px-4 text-sm font-bold text-white transition hover:bg-[#E11D48]"
                >
                  Retry Payment
                </button>
              ) : null}
              <Link
                href={appointmentsHref}
                className="inline-flex min-h-[42px] w-full items-center justify-center rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-[#0F172A] transition hover:bg-slate-50"
              >
                {isLawyerOrder ? "Back to Appointments" : "Return to Appointment"}
              </Link>
            </div>
          </div>
        </div>
      ) : null}

      {/* 4. Payment Cancelled Modal */}
      {outcome === "CANCELLED" ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="payment-cancelled-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/60 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-md rounded-3xl border border-amber-200 bg-white p-6 shadow-2xl">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-amber-50">
              <AlertTriangle className="h-9 w-9 text-amber-600" />
            </div>
            <h2 id="payment-cancelled-title" className="mt-4 text-center text-xl font-extrabold text-[#0F172A]">
              Payment Not Completed
            </h2>
            <p className="mt-1.5 text-center text-sm leading-relaxed text-slate-600">
              {outcomeMessage || "You closed the payment window before completing the transaction."}
            </p>
            <div className="mt-5 grid gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setOutcome("NONE");
                  void handleRazorpayCheckout();
                }}
                className="inline-flex min-h-[44px] w-full items-center justify-center rounded-xl bg-[#059669] px-4 text-sm font-bold text-white transition hover:bg-[#047857]"
              >
                Resume Payment
              </button>
              {order.booking ? (
                <button
                  type="button"
                  disabled={cancelling}
                  onClick={() => void handleCancelReservation()}
                  className="inline-flex min-h-[42px] w-full items-center justify-center rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-[#0F172A] transition hover:bg-slate-50 disabled:opacity-50"
                >
                  {cancelling ? "Cancelling Reservation…" : "Cancel Reservation"}
                </button>
              ) : null}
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
