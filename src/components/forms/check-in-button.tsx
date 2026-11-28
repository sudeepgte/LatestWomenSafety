"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2 } from "lucide-react";
import { api } from "@/lib/api-client";
import { useToasts } from "@/components/ui/toast";

export function CheckInButton({
  registrationId,
  isCheckedIn,
}: {
  registrationId: string;
  isCheckedIn: boolean;
}) {
  const router = useRouter();
  const push = useToasts((state) => state.push);
  const [loading, setLoading] = useState(false);

  if (isCheckedIn) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-bold text-emerald-800">
        <Check className="h-3 w-3" /> Checked In
      </span>
    );
  }

  const handleCheckIn = async () => {
    setLoading(true);
    try {
      await api(`/api/women-events/host/check-in/${registrationId}`, {
        method: "POST",
      });
      push("Attendee attendance checked in successfully.");
      router.refresh();
    } catch (err) {
      push(err instanceof Error ? err.message : "Failed to check in.", "err");
    } finally {
      setLoading(false);
    }
  };

  return (
    <button
      type="button"
      disabled={loading}
      onClick={handleCheckIn}
      className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white shadow-xs hover:bg-emerald-700 disabled:opacity-50 transition"
    >
      {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
      Mark Check-in
    </button>
  );
}
