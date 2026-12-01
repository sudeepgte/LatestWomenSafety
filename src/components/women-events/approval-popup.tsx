"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Sparkles } from "lucide-react";
import { api } from "@/lib/api-client";

export function HostApprovalPopup({ initialShow }: { initialShow: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(initialShow);
  const [closing, setClosing] = useState(false);

  if (!open) return null;

  async function handleAcknowledge(goToCreate = false) {
    setClosing(true);
    try {
      await api("/api/women-events/host/acknowledge-approval", { method: "POST" });
    } catch {
      // Ignore transient error
    }
    setOpen(false);
    if (goToCreate) {
      router.push("/women-events/host/create-event");
    } else {
      router.refresh();
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0f172a]/50 p-4 backdrop-blur-xs">
      <div className="w-full max-w-md rounded-2xl border border-line bg-white p-6 text-center shadow-2xl space-y-4">
        <div className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-emerald-100 text-emerald-700">
          <CheckCircle2 className="h-8 w-8" />
        </div>
        <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-bold text-emerald-700">
          <Sparkles className="h-3.5 w-3.5" /> PROFILE APPROVED
        </div>
        <h2 className="text-xl font-black text-[var(--navy)]">
          Your Women Events Profile is Unlocked!
        </h2>
        <p className="text-sm text-muted">
          Your organizer profile has been verified and approved by the Fight D Fear admin team. You can now create, publish, and manage women safety events.
        </p>
        <div className="flex flex-col gap-2 pt-2">
          <button
            type="button"
            disabled={closing}
            onClick={() => handleAcknowledge(true)}
            className="w-full rounded-xl bg-[var(--primary-button)] px-5 py-2.5 text-sm font-bold text-white hover:bg-[var(--primary-button-hover)] transition"
          >
            Create Your First Event
          </button>
          <button
            type="button"
            disabled={closing}
            onClick={() => handleAcknowledge(false)}
            className="w-full rounded-xl border border-line bg-white px-5 py-2.5 text-sm font-bold text-[var(--navy)] hover:bg-slate-50 transition"
          >
            Continue to Dashboard
          </button>
        </div>
      </div>
    </div>
  );
}
