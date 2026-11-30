"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api-client";
import { useToasts } from "@/components/ui/toast";

export function ReviewButtons({
  requestId,
  eventId,
  proposalId,
  currentStatus,
}: {
  requestId?: string;
  eventId?: string;
  proposalId?: string;
  currentStatus?: string;
}) {
  const router = useRouter();
  const push = useToasts((state) => state.push);
  const [note, setNote] = useState("");
  const [pending, setPending] = useState(false);

  async function act(decision: string) {
    if (pending) return;
    const trimmed = note.trim();
    if ((decision === "REJECTED" || decision === "CHANGES_REQUESTED") && trimmed.length < 3) {
      push("Please enter a reason or correction instructions before submitting.", "err");
      return;
    }
    setPending(true);
    try {
      const payloadNote = trimmed || "Reviewed and verified";
      if (requestId) {
        await api(`/api/admin/verifications/${requestId}`, {
          method: "POST",
          body: JSON.stringify({ decision, note: payloadNote }),
        });
      }
      if (eventId) {
        await api(`/api/admin/events/${eventId}`, {
          method: "POST",
          body: JSON.stringify({ decision, note: payloadNote }),
        });
      }
      if (proposalId) {
        await api(`/api/admin/proposals/${proposalId}`, {
          method: "POST",
          body: JSON.stringify({ decision, note: payloadNote }),
        });
      }
      push(`Decision saved: ${decision.replaceAll("_", " ")}.`, "ok");
      setNote("");
      router.refresh();
    } catch (error) {
      push(error instanceof Error ? error.message : "Could not save decision.", "err");
    } finally {
      setPending(false);
    }
  }

  const decisions = requestId
    ? ["APPROVED", "CHANGES_REQUESTED", "REJECTED", "SUSPENDED"]
    : ["PUBLISHED", "CHANGES_REQUESTED", "REJECTED"];

  return (
    <div className="mt-2 space-y-2.5">
      <textarea
        rows={2}
        value={note}
        onChange={(e) => setNote(e.target.value)}
        placeholder="Review note / rejection reason / requested corrections..."
        className="w-full rounded-xl border border-line px-3 py-2 text-xs"
      />
      <div className="flex flex-wrap gap-2">
        {decisions.map((decision) => {
          const isApproveDisabled = decision === "APPROVED" && currentStatus === "APPROVED";
          const isPrimary = decision === "APPROVED" || decision === "PUBLISHED";
          return (
            <button
              key={decision}
              disabled={pending || isApproveDisabled}
              className={`rounded-full px-3 py-1.5 text-xs font-semibold disabled:opacity-50 ${
                isPrimary
                  ? "bg-emerald-600 text-white hover:bg-emerald-700"
                  : decision === "REJECTED" || decision === "SUSPENDED"
                    ? "border border-red-200 bg-red-50 text-red-700 hover:bg-red-100"
                    : "border border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100"
              }`}
              type="button"
              onClick={() => void act(decision)}
            >
              {decision === "APPROVED" ? "Approve Profile" : decision.replaceAll("_", " ")}
            </button>
          );
        })}
      </div>
    </div>
  );
}
