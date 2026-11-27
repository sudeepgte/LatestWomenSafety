"use client";

import { useRouter } from "next/navigation";
import { api } from "@/lib/api-client";
import { useToasts } from "@/components/ui/toast";

export function CancelButton({ bookingId }: { bookingId: string }) {
  const router = useRouter();
  const push = useToasts((state) => state.push);
  return (
    <button
      className="mt-2 text-sm text-accent"
      type="button"
      onClick={async () => {
        if (!window.confirm("Cancel this booking?")) return;
        try {
          await api(`/api/bookings/${bookingId}/cancel`, { method: "POST", body: JSON.stringify({ reason: "Cancelled by member" }) });
          push("Booking cancelled.");
          router.refresh();
        } catch (error) {
          push(error instanceof Error ? error.message : "Could not cancel.", "err");
        }
      }}
    >
      Cancel
    </button>
  );
}
