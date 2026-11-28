"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Sparkles, CheckCircle2 } from "lucide-react";
import { api } from "@/lib/api-client";

export function ApprovalPopup() {
  const router = useRouter();
  const [open, setOpen] = useState(true);
  const [pending, setPending] = useState(false);

  if (!open) return null;

  async function handleExplore() {
    if (pending) return;
    setPending(true);
    try {
      await api("/api/doctors/provider/approval-ack", { method: "POST" });
    } catch {
      // Non-blocking
    } finally {
      setOpen(false);
      router.refresh();
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="doctor-approved-popup-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0f172a]/55 p-4 backdrop-blur-xs"
    >
      <div className="surface w-full max-w-lg rounded-2xl border border-emerald-200 bg-white p-6 sm:p-7 shadow-2xl">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
          <CheckCircle2 className="h-8 w-8" />
        </div>
        <div className="mt-3 flex justify-center">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700">
            <Sparkles className="h-3.5 w-3.5" />
            Verified Doctor
          </span>
        </div>
        <h2
          id="doctor-approved-popup-title"
          className="mt-3 text-center text-xl font-bold text-[var(--navy)]"
        >
          Congratulations! Your Doctor Profile Has Been Approved!
        </h2>
        <div className="mt-3 space-y-3 text-center text-sm leading-6 text-[var(--text-gray)]">
          <p>
            Our team has successfully reviewed and approved your professional profile. You can now manage your appointments, receive patient bookings and provide consultations through the platform.
          </p>
        </div>
        <div className="mt-6">
          <button
            type="button"
            disabled={pending}
            onClick={() => void handleExplore()}
            className="bg-brand w-full justify-center min-h-[44px] text-sm font-bold shadow-sm"
          >
            {pending ? "Opening Dashboard…" : "Explore Dashboard"}
          </button>
        </div>
      </div>
    </div>
  );
}
