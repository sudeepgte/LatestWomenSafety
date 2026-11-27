"use client";

import { useRouter } from "next/navigation";
import { api } from "@/lib/api-client";

export function LogoutButton({ className }: { className?: string }) {
  const router = useRouter();
  return (
    <button
      className={className ? `${className} min-h-11 rounded-xl border border-line px-3 py-2 text-sm font-semibold text-[var(--navy)]` : "min-h-11 rounded-xl border border-line px-3 py-2 text-sm font-semibold text-[var(--navy)]"}
      type="button"
      onClick={async () => {
        await api("/api/auth/logout", { method: "POST" });
        router.push("/");
        router.refresh();
      }}
    >
      Logout
    </button>
  );
}
