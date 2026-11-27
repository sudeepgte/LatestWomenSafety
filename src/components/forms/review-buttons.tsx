"use client";

import { useRouter } from "next/navigation";
import { api } from "@/lib/api-client";
import { useToasts } from "@/components/ui/toast";

export function ReviewButtons({ requestId, eventId, proposalId }: { requestId?: string; eventId?: string; proposalId?: string }) {
  const router = useRouter();
  const push = useToasts((state) => state.push);
  async function act(decision: string) {
    const note = window.prompt("Add a note for the audit log", "Reviewed") || "Reviewed";
    try {
      if (requestId) await api(`/api/admin/verifications/${requestId}`, { method: "POST", body: JSON.stringify({ decision, note }) });
      if (eventId) await api(`/api/admin/events/${eventId}`, { method: "POST", body: JSON.stringify({ decision, note }) });
      if (proposalId) await api(`/api/admin/proposals/${proposalId}`, { method: "POST", body: JSON.stringify({ decision, note }) });
      push("Decision saved.");
      router.refresh();
    } catch (error) {
      push(error instanceof Error ? error.message : "Could not save.", "err");
    }
  }
  const decisions = requestId ? ["APPROVED", "CHANGES_REQUESTED", "REJECTED", "SUSPENDED"] : ["PUBLISHED", "CHANGES_REQUESTED", "REJECTED"];
  return (
    <div className="mt-2 flex flex-wrap gap-2">
      {decisions.map((decision) => (
        <button key={decision} className="rounded-full border border-line px-3 py-1" type="button" onClick={() => act(decision)}>{decision.replaceAll("_", " ")}</button>
      ))}
    </div>
  );
}
