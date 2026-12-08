"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, Loader2 } from "lucide-react";
import { api } from "@/lib/api-client";
import { useToasts } from "@/components/ui/toast";

export function CancelButton({ bookingId }: { bookingId: string }) {
  const router = useRouter();
  const push = useToasts((state) => state.push);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  async function confirmCancel() {
    if (busy) return;
    setBusy(true);
    try {
      await api(`/api/bookings/${bookingId}/cancel`, {
        method: "POST",
        body: JSON.stringify({ reason: "Cancelled by member" }),
      });
      setConfirmOpen(false);
      push("Appointment Cancelled Successfully", "ok");
      router.refresh();
    } catch (error) {
      push(error instanceof Error ? error.message : "Could not cancel appointment.", "err");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setConfirmOpen(true)}
        className="inline-flex h-9 items-center rounded-xl border border-rose-200 bg-rose-50 px-3 text-xs font-bold text-rose-700 hover:bg-rose-100 transition"
      >
        Cancel
      </button>

      {confirmOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby={`cancel-title-${bookingId}`}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/60 p-4 backdrop-blur-xs"
          onClick={() => !busy && setConfirmOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-rose-50 text-[#DC2626]">
              <AlertTriangle className="h-6 w-6" />
            </div>
            <div className="text-center space-y-1.5">
              <h3 id={`cancel-title-${bookingId}`} className="text-lg font-extrabold text-[#0F172A]">
                Cancel Appointment?
              </h3>
              <p className="text-xs leading-relaxed text-[#64748B]">
                Are you sure you want to cancel this consultation? Applicable cancellation and refund policies will apply.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                disabled={busy}
                onClick={() => setConfirmOpen(false)}
                className="h-10 rounded-xl border border-[#E2E8F0] bg-white text-xs font-bold text-[#0F172A] hover:bg-slate-50 disabled:opacity-50"
              >
                Keep Appointment
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void confirmCancel()}
                className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-[#F43F5E] text-xs font-bold text-white hover:bg-[#E11D48] disabled:opacity-60"
              >
                {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                <span>{busy ? "Cancelling…" : "Confirm Cancellation"}</span>
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
