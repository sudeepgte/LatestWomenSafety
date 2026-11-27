"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/api-client";
import { useToasts } from "@/components/ui/toast";

export function EventCreateForm() {
  const router = useRouter();
  const push = useToasts((state) => state.push);
  const [pending, setPending] = useState(false);
  return (
    <form
      className="grid gap-3 rounded-2xl bg-white p-4"
      onSubmit={async (event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        const body = {
          title: String(form.get("title") || ""),
          category: String(form.get("category") || ""),
          description: String(form.get("description") || ""),
          organizerName: String(form.get("organizerName") || ""),
          startsAt: new Date(String(form.get("startsAt"))).toISOString(),
          endsAt: new Date(String(form.get("endsAt"))).toISOString(),
          mode: String(form.get("mode") || "IN_PERSON"),
          venue: String(form.get("venue") || ""),
          meetingLink: String(form.get("meetingLink") || ""),
          registrationDeadline: new Date(String(form.get("registrationDeadline"))).toISOString(),
          cancellationPolicy: String(form.get("cancellationPolicy") || ""),
          tickets: [{
            name: String(form.get("ticketName") || "General"),
            price: String(form.get("price") || "0"),
            capacity: Number(form.get("capacity") || 1),
          }],
          submit: form.get("submit") === "on",
        };
        setPending(true);
        try {
          await api("/api/women-events/host/events", { method: "POST", body: JSON.stringify(body) });
          push(body.submit ? "Event submitted for review." : "Event draft saved.");
          router.push("/women-events/organizer/dashboard");
          router.refresh();
        } catch (error) {
          push(error instanceof Error ? error.message : "Could not save the event.", "err");
        } finally {
          setPending(false);
        }
      }}
    >
      {[
        ["title", "Title"],
        ["category", "Category"],
        ["organizerName", "Organizer name"],
        ["venue", "Venue"],
        ["meetingLink", "Online meeting link"],
      ].map(([name, label]) => (
        <label key={name} className="grid gap-1 text-sm">{label}<input name={name} required={name !== "venue" && name !== "meetingLink"} className="rounded-xl border border-line px-3 py-2" /></label>
      ))}
      <label className="grid gap-1 text-sm">Description<textarea name="description" required minLength={10} className="min-h-24 rounded-xl border border-line px-3 py-2" /></label>
      <label className="grid gap-1 text-sm">Mode
        <select name="mode" className="rounded-xl border border-line px-3 py-2"><option>IN_PERSON</option><option>ONLINE</option><option>HYBRID</option></select>
      </label>
      <label className="grid gap-1 text-sm">Starts<input name="startsAt" type="datetime-local" required className="rounded-xl border border-line px-3 py-2" /></label>
      <label className="grid gap-1 text-sm">Ends<input name="endsAt" type="datetime-local" required className="rounded-xl border border-line px-3 py-2" /></label>
      <label className="grid gap-1 text-sm">Registration deadline<input name="registrationDeadline" type="datetime-local" required className="rounded-xl border border-line px-3 py-2" /></label>
      <label className="grid gap-1 text-sm">Cancellation policy<textarea name="cancellationPolicy" required minLength={5} className="min-h-20 rounded-xl border border-line px-3 py-2" /></label>
      <label className="grid gap-1 text-sm">Ticket name<input name="ticketName" required className="rounded-xl border border-line px-3 py-2" /></label>
      <label className="grid gap-1 text-sm">Ticket price in rupees<input name="price" required className="rounded-xl border border-line px-3 py-2" /></label>
      <label className="grid gap-1 text-sm">Ticket capacity<input name="capacity" type="number" min={1} required className="rounded-xl border border-line px-3 py-2" /></label>
      <label className="flex items-center gap-2 text-sm"><input name="submit" type="checkbox" /> Submit for admin review</label>
      <button className="rounded-full bg-brand px-5 py-2 text-white" disabled={pending} type="submit">{pending ? "Saving…" : "Save event"}</button>
    </form>
  );
}
