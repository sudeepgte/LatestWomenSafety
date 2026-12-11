"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { X, Loader2 } from "lucide-react";
import { api } from "@/lib/api-client";
import { useToasts } from "@/components/ui/toast";

export function EventCancelButton({
  registrationId,
  className = "",
}: {
  registrationId: string;
  className?: string;
}) {
  const router = useRouter();
  const push = useToasts((state) => state.push);
  const [loading, setLoading] = useState(false);

  const handleCancel = async () => {
    if (!window.confirm("Cancel this event booking?")) return;
    setLoading(true);
    try {
      await api(`/api/women-events/registrations/${registrationId}/cancel`, {
        method: "POST",
      });
      push("Event registration cancelled successfully.");
      router.refresh();
    } catch (err) {
      push(err instanceof Error ? err.message : "Failed to cancel registration.", "err");
    } finally {
      setLoading(false);
    }
  };

  return (
    <button
      type="button"
      disabled={loading}
      onClick={handleCancel}
      className={`inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-100 disabled:opacity-50 transition ${className}`}
    >
      {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <X className="h-3.5 w-3.5" />}
      Cancel Pass
    </button>
  );
}
