"use client";

import { useState } from "react";
import { api } from "@/lib/api-client";
import { useToasts } from "@/components/ui/toast";

export function LawyerAvailabilityToggle({
  initialOnline,
  disabled = false,
}: {
  initialOnline: boolean;
  disabled?: boolean;
}) {
  const pushToast = useToasts((s) => s.push);
  const [online, setOnline] = useState(initialOnline);
  const [pending, setPending] = useState(false);

  async function toggle() {
    if (pending || disabled) return;
    const prev = online;
    const next = !online;
    setOnline(next);
    setPending(true);
    try {
      const res = await api<{ manualOnline: boolean }>("/api/lawyer/provider/online-status", {
        method: "POST",
        body: JSON.stringify({ online: next }),
      });
      setOnline(res.manualOnline);
      pushToast(
        res.manualOnline
          ? "You are now online and accepting consultation requests."
          : "You are now offline. Existing scheduled appointments remain unaffected.",
        "ok",
      );
    } catch (err) {
      setOnline(prev);
      pushToast(err instanceof Error ? err.message : "Could not update availability.", "err");
    } finally {
      setPending(false);
    }
  }

  return (
    <button
      type="button"
      role="switch"
      aria-checked={online}
      disabled={pending || disabled}
      onClick={() => void toggle()}
      className={`inline-flex shrink-0 items-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold transition ${
        online
          ? "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
          : "border-slate-200 bg-slate-100 text-slate-700 hover:bg-slate-200"
      } disabled:opacity-60`}
    >
      <span className={`h-2 w-2 rounded-full ${online ? "bg-emerald-500" : "bg-slate-400"}`} />
      <span className="hidden md:inline">
        {online ? "Online — Accepting Consultations" : "Offline — Not Accepting New Requests"}
      </span>
      <span className="md:hidden">{online ? "Online" : "Offline"}</span>
      <span
        aria-hidden="true"
        className={`relative inline-flex h-4 w-7 items-center rounded-full p-0.5 transition-colors ${
          online ? "bg-emerald-500" : "bg-slate-300"
        }`}
      >
        <span
          className={`inline-block h-3 w-3 rounded-full bg-white transition-transform ${
            online ? "translate-x-3" : "translate-x-0"
          }`}
        />
      </span>
    </button>
  );
}
