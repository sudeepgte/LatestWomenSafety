"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api-client";
import { useToasts } from "@/components/ui/toast";

export const GLOW_AVAILABILITY_CHANNEL = "fdf-glow-availability";

export function GlowOnlineToggle({ initial }: { initial: boolean }) {
  const router = useRouter();
  const pushToast = useToasts((s) => s.push);
  const [accepting, setAccepting] = useState(initial);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    setAccepting(initial);
  }, [initial]);

  useEffect(() => {
    let ch: BroadcastChannel | null = null;
    try {
      if (typeof BroadcastChannel !== "undefined") {
        ch = new BroadcastChannel(GLOW_AVAILABILITY_CHANNEL);
        ch.onmessage = (event) => {
          if (typeof event.data?.accepting === "boolean") {
            setAccepting(event.data.accepting);
          }
        };
      }
    } catch {
      // ignore
    }
    return () => ch?.close();
  }, []);

  async function toggle() {
    if (pending) return;
    const prev = accepting;
    const next = !prev;
    setPending(true);
    setAccepting(next);
    try {
      await api("/api/glow/provider/online-status", {
        method: "POST",
        body: JSON.stringify({ accepting: next }),
      });
      try {
        if (typeof BroadcastChannel !== "undefined") {
          const ch = new BroadcastChannel(GLOW_AVAILABILITY_CHANNEL);
          ch.postMessage({ accepting: next });
          ch.close();
        }
      } catch {
        // ignore
      }
      pushToast(
        next
          ? "Studio is now Online — Accepting Bookings."
          : "Studio is now Offline — Not Accepting New Bookings.",
        "ok",
      );
      router.refresh();
    } catch (err) {
      setAccepting(prev);
      pushToast(err instanceof Error ? err.message : "Could not update booking availability.", "err");
    } finally {
      setPending(false);
    }
  }

  return (
    <button
      type="button"
      disabled={pending}
      aria-pressed={accepting}
      onClick={() => void toggle()}
      title={accepting ? "Online — Accepting Bookings (click to pause)" : "Offline — Not Accepting New Bookings (click to go online)"}
      className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-bold transition disabled:opacity-60 ${
        accepting
          ? "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
          : "border-[#e2e8f0] bg-slate-100 text-[#475569] hover:bg-slate-200"
      }`}
    >
      <span
        className={`h-2 w-2 rounded-full ${
          accepting ? "bg-emerald-500 animate-pulse" : "bg-[#94a3b8]"
        }`}
      />
      <span className="hidden sm:inline">
        {accepting ? "Online — Accepting Bookings" : "Offline — Not Accepting New Bookings"}
      </span>
      <span className="sm:hidden">{accepting ? "Online" : "Offline"}</span>
    </button>
  );
}
