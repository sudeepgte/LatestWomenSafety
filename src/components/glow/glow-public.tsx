"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Calendar, Clock, Loader2, Sparkles } from "lucide-react";
import { api } from "@/lib/api-client";
import { formatPaise } from "@/lib/money";
import { formatWhen } from "@/lib/time";
import { generateUniqueId } from "@/lib/id";
import { SuccessDialog } from "@/components/glow/glow-ui";

type Service = { id: string; name: string; priceMinor: number; durationMin: number; mode: string; description: string; stylistId: string | null };
type Stylist = { id: string; name: string; specialization: string };

export function GlowBooker({ salonId, services, stylists }: { salonId: string; services: Service[]; stylists: Stylist[] }) {
  const router = useRouter();
  const [serviceId, setServiceId] = useState(services[0]?.id || "");
  const [stylistId, setStylistId] = useState("ANY");
  const [slots, setSlots] = useState<{ start: string; end: string; stylistId: string | null; stylistName: string }[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [selected, setSelected] = useState<string>("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [reserved, setReserved] = useState<{ orderId?: string } | null>(null);
  const service = services.find((item) => item.id === serviceId);

  async function loadSlots() {
    setError("");
    setLoadingSlots(true);
    try {
      const rows = await api<{ start: string; end: string; stylistId: string | null; stylistName: string }[]>(
        `/api/glow/salons/${salonId}/slots?serviceId=${serviceId}&stylistId=${stylistId}`,
      );
      setSlots(rows);
      setSelected("");
    } finally {
      setLoadingSlots(false);
    }
  }

  const chosen = slots.find((slot) => slot.start === selected);

  return (
    <div className="rounded-3xl border border-[#fecdd3] bg-white p-5 shadow-sm">
      <div className="flex items-center gap-2">
        <div className="grid h-8 w-8 place-items-center rounded-xl bg-[#fff1f2] text-[#e11d48]">
          <Sparkles className="h-4 w-4" />
        </div>
        <div>
          <h2 className="text-base font-black text-[#0f172a]">Book an Appointment</h2>
          <p className="text-[11px] text-[#64748b]">Select service, stylist, and an open time slot</p>
        </div>
      </div>

      <div className="mt-4 space-y-3">
        <label className="block text-xs font-bold text-[#0f172a]">
          Beauty Service
          <select
            className="mt-1.5 w-full rounded-xl border border-[#e2e8f0] bg-white px-3 py-2.5 text-sm font-medium"
            value={serviceId}
            onChange={(event) => {
              setServiceId(event.target.value);
              setSlots([]);
              setSelected("");
            }}
          >
            {services.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name} · {formatPaise(item.priceMinor)}
              </option>
            ))}
          </select>
        </label>

        <label className="block text-xs font-bold text-[#0f172a]">
          Preferred Stylist
          <select
            className="mt-1.5 w-full rounded-xl border border-[#e2e8f0] bg-white px-3 py-2.5 text-sm font-medium"
            value={stylistId}
            onChange={(event) => {
              setStylistId(event.target.value);
              setSlots([]);
              setSelected("");
            }}
          >
            <option value="ANY">Any available stylist</option>
            {stylists.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name} · {item.specialization}
              </option>
            ))}
          </select>
        </label>

        {service ? (
          <div className="rounded-2xl border border-[#f1f5f9] bg-[#f8fafc] p-3 text-xs text-[#475569]">
            <div className="flex items-center justify-between font-bold text-[#0f172a]">
              <span className="inline-flex items-center gap-1">
                <Clock className="h-3.5 w-3.5 text-[#f43f5e]" />
                {service.durationMin} min · {service.mode === "AT_HOME" ? "At-Home Service" : "In-Salon Service"}
              </span>
              <span className="text-[#e11d48]">{formatPaise(service.priceMinor)}</span>
            </div>
            {service.description ? <p className="mt-1 text-[#64748b]">{service.description}</p> : null}
          </div>
        ) : null}

        <button
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#0f172a] px-4 py-2.5 text-xs font-bold text-white transition hover:bg-slate-800 disabled:opacity-60"
          type="button"
          disabled={!serviceId || loadingSlots}
          onClick={() => void loadSlots().catch((err) => setError(err instanceof Error ? err.message : "Slots could not be loaded."))}
        >
          {loadingSlots ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Calendar className="h-3.5 w-3.5" />}
          {loadingSlots ? "Loading Available Times…" : "Show Available Times"}
        </button>

        <div className="grid gap-2 pt-1">
          {slots.slice(0, 12).map((slot) => {
            const active = selected === slot.start;
            return (
              <button
                key={`${slot.start}-${slot.stylistId}`}
                type="button"
                className={`rounded-xl border px-3.5 py-2.5 text-left text-xs font-semibold transition ${
                  active
                    ? "border-[#f43f5e] bg-[#fff1f2] text-[#e11d48] ring-1 ring-[#fecdd3]"
                    : "border-[#e2e8f0] bg-white text-[#334155] hover:border-[#fecdd3]"
                }`}
                onClick={() => setSelected(slot.start)}
              >
                <p className="font-bold">
                  {formatWhen(new Date(slot.start))} · <span className="font-semibold opacity-80">{slot.stylistName}</span>
                </p>
              </button>
            );
          })}
          {slots.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-[#e2e8f0] bg-[#f8fafc] p-3 text-center text-xs text-[#64748b]">
              Choose a service and click &ldquo;Show Available Times&rdquo;. Blocked dates and past slots are omitted.
            </p>
          ) : null}
        </div>

        {chosen && service ? (
          <div className="rounded-2xl border border-[#fecdd3] bg-[#fff1f2]/70 p-3.5 text-xs">
            <p className="font-bold text-[#9f1239] uppercase tracking-wider text-[10px]">Booking Summary</p>
            <p className="mt-1 font-extrabold text-[#0f172a]">{service.name}</p>
            <p className="text-[#475569]">Stylist: {chosen.stylistName}</p>
            <p className="text-[#475569]">{formatWhen(new Date(chosen.start))} – {formatWhen(new Date(chosen.end))}</p>
            <p className="mt-1 text-[11px] text-[#64748b]">Final payable amount is verified by the server on reservation.</p>
          </div>
        ) : null}

        {error ? <p className="rounded-xl bg-red-50 px-3 py-2 text-xs font-medium text-[#dc2626]">{error}</p> : null}

        <button
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#f43f5e] px-4 py-3 text-sm font-bold text-white shadow-xs transition hover:bg-[#e11d48] disabled:opacity-55"
          type="button"
          disabled={!chosen || pending}
          onClick={async () => {
            if (!chosen) return;
            setPending(true);
            setError("");
            try {
              const result = await api<{ paymentOrder?: { id: string } | null }>("/api/glow/bookings", {
                method: "POST",
                headers: { "idempotency-key": generateUniqueId() },
                body: JSON.stringify({ salonId, serviceId, stylistId: chosen.stylistId || undefined, startsAt: chosen.start }),
              });
              setReserved({ orderId: result.paymentOrder?.id });
            } catch (err) {
              setError(err instanceof Error ? err.message : "The appointment could not be reserved.");
              setPending(false);
            }
          }}
        >
          {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
          {pending ? "Reserving…" : "Reserve Appointment"}
        </button>
      </div>

      <SuccessDialog
        open={Boolean(reserved)}
        title="Appointment Reserved Successfully"
        action={reserved?.orderId ? "Continue to Payment" : "View Booking"}
        onAction={() => router.push(reserved?.orderId ? `/payments/checkout?orderId=${reserved.orderId}` : "/user/bookings")}
        body={<p>Your selected appointment slot has been reserved. Complete payment to confirm your Glow Space booking.</p>}
      />
    </div>
  );
}
