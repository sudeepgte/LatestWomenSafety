"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api-client";

export function OnlineToggle({ initial }: { initial: boolean }) {
  const [online, setOnline] = useState(initial);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const router = useRouter();

  async function toggle() {
    setPending(true);
    setError("");
    const nextState = !online;
    try {
      const result = await api<{ onlineActive: boolean }>("/api/fitness/trainer/online", {
        method: "POST",
        body: JSON.stringify({ onlineActive: nextState }),
      });
      setOnline(result.onlineActive);
      window.dispatchEvent(new CustomEvent("trainer-availability-changed", { detail: { onlineActive: result.onlineActive } }));
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update availability.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="ml-auto flex items-center gap-2">
      <button
        type="button"
        disabled={pending}
        onClick={() => void toggle()}
        className={`inline-flex min-h-9 items-center gap-2 rounded-full px-3 text-xs font-bold transition shadow-2xs ${
          online ? "bg-emerald-600 text-white hover:bg-emerald-700" : "bg-slate-200 text-slate-700 hover:bg-slate-300"
        }`}
        aria-pressed={online}
      >
        <span className={`h-2.5 w-2.5 rounded-full ${online ? "bg-emerald-200 animate-pulse" : "bg-slate-500"}`} />
        {online ? "Active" : "Offline"}
      </button>
      {error ? <span className="max-w-[180px] text-[10px] text-red-700">{error}</span> : null}
    </div>
  );
}
