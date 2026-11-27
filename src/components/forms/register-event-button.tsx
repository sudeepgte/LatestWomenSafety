"use client";

import { useRouter } from "next/navigation";
import { api } from "@/lib/api-client";
import { useToasts } from "@/components/ui/toast";

export function RegisterEventButton({ eventId, ticketTypeId }: { eventId: string; ticketTypeId: string }) {
  const router = useRouter();
  const push = useToasts((state) => state.push);
  return (
    <button
      className="rounded-full bg-brand px-3 py-1 text-sm text-white"
      type="button"
      onClick={async () => {
        try {
          const result = await api<{ payment?: { id: string } | null }>(`/api/women-events/${eventId}/register`, {
            method: "POST",
            body: JSON.stringify({ ticketTypeId, quantity: 1 }),
          });
          if (result.payment?.id) router.push(`/payments/checkout?orderId=${result.payment.id}`);
          else router.push("/women-events/my-registrations");
        } catch (error) {
          push(error instanceof Error ? error.message : "Registration failed.", "err");
        }
      }}
    >
      Register
    </button>
  );
}
