"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Ticket } from "lucide-react";
import { api } from "@/lib/api-client";
import { formatPaise } from "@/lib/money";
import { useToasts } from "@/components/ui/toast";

export function RegisterEventButton({
  eventId,
  ticketTypeId,
  priceMinor = 0,
  maxRemaining = 5,
}: {
  eventId: string;
  ticketTypeId: string;
  priceMinor?: number;
  maxRemaining?: number;
}) {
  const router = useRouter();
  const push = useToasts((state) => state.push);
  const [quantity, setQuantity] = useState(1);
  const [pending, setPending] = useState(false);
  const [confirmedTicket, setConfirmedTicket] = useState<{
    registrationId: string;
    qrDataUrl: string | null;
  } | null>(null);

  const maxQty = Math.max(1, Math.min(5, maxRemaining));
  const totalMinor = priceMinor * quantity;
  const isFree = priceMinor === 0;

  async function handleBook() {
    if (pending) return;
    setPending(true);
    try {
      const result = await api<{
        registration: { id: string };
        payment?: { id: string } | null;
        qrDataUrl?: string | null;
      }>(`/api/women-events/${eventId}/register`, {
        method: "POST",
        body: JSON.stringify({ ticketTypeId, quantity }),
      });
      if (result.payment?.id) {
        router.push(`/payments/checkout?orderId=${result.payment.id}`);
        return;
      }
      setConfirmedTicket({
        registrationId: result.registration.id,
        qrDataUrl: result.qrDataUrl || null,
      });
      push("Event registration confirmed!", "ok");
      router.refresh();
    } catch (error) {
      push(error instanceof Error ? error.message : "Registration failed.", "err");
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <div className="space-y-3 pt-1">
        <div className="flex items-center justify-between gap-3 text-xs">
          <label className="font-semibold text-[var(--navy)]">Quantity</label>
          <select
            value={quantity}
            onChange={(e) => setQuantity(Number(e.target.value))}
            className="rounded-lg border border-line bg-white px-2.5 py-1.5 text-xs font-bold"
          >
            {Array.from({ length: maxQty }, (_, i) => i + 1).map((n) => (
              <option key={n} value={n}>
                {n} {n === 1 ? "Ticket" : "Tickets"}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2 text-xs">
          <span className="font-semibold text-muted">Total Amount</span>
          <span className="font-black text-[var(--navy)]">
            {totalMinor === 0 ? "FREE" : formatPaise(totalMinor)}
          </span>
        </div>

        <button
          className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-[var(--primary-button)] px-4 py-2.5 text-xs font-bold text-white hover:bg-[var(--primary-button-hover)] disabled:opacity-50 transition"
          type="button"
          disabled={pending}
          onClick={handleBook}
        >
          <Ticket className="h-3.5 w-3.5" />
          {pending ? "Processing..." : isFree ? "Register for Free" : `Book Tickets (${formatPaise(totalMinor)})`}
        </button>
      </div>

      {confirmedTicket ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0f172a]/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-sm rounded-2xl border border-line bg-white p-6 text-center shadow-2xl space-y-4">
            <div className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-emerald-100 text-emerald-700">
              <CheckCircle2 className="h-7 w-7" />
            </div>
            <h3 className="text-lg font-black text-[var(--navy)]">Registration Confirmed!</h3>
            <p className="text-xs text-muted">
              Ticket ID: <span className="font-mono font-bold text-[var(--navy)]">TKT-{confirmedTicket.registrationId.slice(-8).toUpperCase()}</span>
            </p>
            {confirmedTicket.qrDataUrl ? (
              <img
                src={confirmedTicket.qrDataUrl}
                alt="Event Ticket QR Code"
                className="mx-auto h-40 w-40 rounded-xl border border-line p-2"
              />
            ) : null}
            <button
              type="button"
              onClick={() => router.push("/women-events/my-registrations")}
              className="w-full rounded-xl bg-[var(--primary-button)] px-4 py-2.5 text-xs font-bold text-white hover:bg-[var(--primary-button-hover)]"
            >
              View My Tickets
            </button>
          </div>
        </div>
      ) : null}
    </>
  );
}
