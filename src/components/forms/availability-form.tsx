"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/api-client";
import { useToasts } from "@/components/ui/toast";

export function AvailabilityForm({ endpoint }: { endpoint: string }) {
  const router = useRouter();
  const push = useToasts((state) => state.push);
  const [pending, setPending] = useState(false);
  return (
    <form
      className="grid gap-3 rounded-2xl bg-white p-4"
      onSubmit={async (event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        const rules = [{
          dayOfWeek: Number(form.get("dayOfWeek")),
          startMinute: Number(form.get("startMinute")),
          endMinute: Number(form.get("endMinute")),
          slotMinutes: Number(form.get("slotMinutes")),
        }];
        setPending(true);
        try {
          await api(endpoint, { method: "POST", body: JSON.stringify({ rules }) });
          push("Availability saved.");
          router.refresh();
        } catch (error) {
          push(error instanceof Error ? error.message : "Could not save availability.", "err");
        } finally {
          setPending(false);
        }
      }}
    >
      <p className="text-sm text-muted">This replaces the saved weekly window with one rule. Times are Asia/Kolkata minutes from midnight.</p>
      <label className="grid gap-1 text-sm">Day (0 Sunday through 6 Saturday)<input name="dayOfWeek" type="number" min={0} max={6} required className="rounded-xl border border-line px-3 py-2" /></label>
      <label className="grid gap-1 text-sm">Start minute<input name="startMinute" type="number" min={0} max={1440} required className="rounded-xl border border-line px-3 py-2" /></label>
      <label className="grid gap-1 text-sm">End minute<input name="endMinute" type="number" min={0} max={1440} required className="rounded-xl border border-line px-3 py-2" /></label>
      <label className="grid gap-1 text-sm">Slot length in minutes<input name="slotMinutes" type="number" min={15} max={240} required className="rounded-xl border border-line px-3 py-2" /></label>
      <button className="rounded-full bg-brand px-5 py-2 text-white" disabled={pending} type="submit">{pending ? "Saving…" : "Save availability"}</button>
    </form>
  );
}
