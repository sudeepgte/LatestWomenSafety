"use client";

import { useQuery } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/api-client";
import { formatWhen } from "@/lib/time";
import { useToasts } from "@/components/ui/toast";
import { generateUniqueId } from "@/lib/id";

export function SalonBooker({ salonId, services }: { salonId: string; services: { id: string; name: string; stylistId: string | null }[] }) {
  const router = useRouter();
  const push = useToasts((state) => state.push);
  const [serviceId, setServiceId] = useState(services[0]?.id || "");
  const service = services.find((item) => item.id === serviceId);
  const slots = useQuery({
    queryKey: ["salon-slots", salonId, serviceId],
    enabled: Boolean(serviceId),
    queryFn: () => api<{ start: string }[]>(`/api/glow/salons/${salonId}/slots?serviceId=${serviceId}${service?.stylistId ? `&stylistId=${service.stylistId}` : ""}`),
  });
  return (
    <div className="rounded-2xl bg-white p-4">
      <label className="grid gap-1 text-sm">Service
        <select className="rounded-xl border border-line px-3 py-2" value={serviceId} onChange={(event) => setServiceId(event.target.value)}>
          {services.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
      </label>
      <div className="mt-3 grid gap-2">
        {slots.data?.slice(0, 8).map((slot) => (
          <button
            key={slot.start}
            className="rounded-xl border border-line px-3 py-2 text-left text-sm"
            type="button"
            onClick={async () => {
              try {
                const result = await api<{ paymentOrder?: { id: string } | null }>("/api/glow/bookings", {
                  method: "POST",
                  headers: { "idempotency-key": generateUniqueId() },
                  body: JSON.stringify({ salonId, serviceId, stylistId: service?.stylistId || undefined, startsAt: slot.start }),
                });
                if (result.paymentOrder?.id) router.push(`/payments/checkout?orderId=${result.paymentOrder.id}`);
                else router.push("/user/bookings");
              } catch (error) {
                push(error instanceof Error ? error.message : "Could not book.", "err");
              }
            }}
          >
            {formatWhen(new Date(slot.start))}
          </button>
        ))}
        {slots.data?.length === 0 ? <p className="text-sm text-muted">No open times.</p> : null}
      </div>
    </div>
  );
}
