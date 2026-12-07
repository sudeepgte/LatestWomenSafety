"use client";

import { useState } from "react";
import { api } from "@/lib/api-client";

export function GlowOnlineToggle({ initial }: { initial: boolean }) {
  const [accepting, setAccepting] = useState(initial);
  const [pending, setPending] = useState(false);
  return (
    <button
      type="button"
      disabled={pending}
      className={`rounded-full px-3 py-1.5 text-xs font-bold ${accepting ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"}`}
      onClick={async () => {
        setPending(true);
        try {
          const next = !accepting;
          await api("/api/glow/provider/online-status", { method: "POST", body: JSON.stringify({ accepting: next }) });
          setAccepting(next);
        } finally {
          setPending(false);
        }
      }}
    >
      {accepting ? "Online" : "Offline"}
    </button>
  );
}
