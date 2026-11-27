"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/api-client";
import { canTransition, type BookingStatus } from "@/lib/booking-state";
import { useToasts } from "@/components/ui/toast";

const statuses = ["CONFIRMED", "IN_PROGRESS", "COMPLETED", "NO_SHOW", "REJECTED"] as const;

export function AppointmentActions({ bookingId, status }: { bookingId: string; status: string }) {
  const router = useRouter();
  const push = useToasts((state) => state.push);
  const [pending, setPending] = useState(false);
  const allowed = statuses.filter((next) => canTransition(status as BookingStatus, next));
  async function update(next: (typeof statuses)[number]) {
    const reason = next === "REJECTED" ? window.prompt("Reason for rejection") || "" : undefined;
    if (next === "REJECTED" && !reason?.trim()) return;
    setPending(true);
    try {
      await api(`/api/doctors/provider/appointments/${bookingId}`, { method: "POST", body: JSON.stringify({ status: next, reason }) });
      push("Appointment updated.");
      router.refresh();
    } catch (error) {
      push(error instanceof Error ? error.message : "Could not update the appointment.", "err");
    } finally {
      setPending(false);
    }
  }
  if (allowed.length === 0) return <span className="text-xs text-muted">No further action</span>;
  return (
    <label className="grid gap-1 text-xs font-semibold">
      Update
      <select
        className="min-w-36"
        defaultValue=""
        disabled={pending}
        onChange={(event) => {
          const next = event.target.value as (typeof statuses)[number];
          event.currentTarget.value = "";
          if (next) void update(next);
        }}
      >
        <option value="">Choose</option>
        {allowed.map((next) => <option key={next} value={next}>{next.replaceAll("_", " ").toLowerCase()}</option>)}
      </select>
    </label>
  );
}
