"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw } from "lucide-react";

export function DatabaseRetryButton({ label = "Retry Connection" }: { label?: string }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  return (
    <button
      type="button"
      disabled={isPending}
      onClick={() => startTransition(() => router.refresh())}
      className="inline-flex items-center gap-2 rounded-xl bg-[#f43f5e] px-4 py-2.5 text-xs font-bold text-white shadow-xs transition hover:bg-[#e11d48] disabled:opacity-60"
    >
      <RefreshCw className={`h-3.5 w-3.5 ${isPending ? "animate-spin" : ""}`} />
      <span>{isPending ? "Checking..." : label}</span>
    </button>
  );
}
