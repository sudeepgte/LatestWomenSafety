"use client";

import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { api } from "@/lib/api-client";

export function LogoutButton({
  className,
  compact = false,
  redirectTo = "/",
}: {
  className?: string;
  compact?: boolean;
  redirectTo?: string;
}) {
  const router = useRouter();
  return (
    <button
      className={
        className
          ? `${className} min-h-10 rounded-xl border border-line px-3 py-2 text-xs font-semibold text-[var(--navy)] hover:bg-slate-50 transition flex items-center justify-center gap-2`
          : "min-h-10 rounded-xl border border-line px-3 py-2 text-xs font-semibold text-[var(--navy)] hover:bg-slate-50 transition flex items-center justify-center gap-2"
      }
      type="button"
      title="Logout"
      onClick={async () => {
        await api("/api/auth/logout", { method: "POST" });
        router.push(redirectTo);
        router.refresh();
      }}
    >
      <LogOut className="h-4 w-4 shrink-0 text-slate-500" />
      {!compact && <span>Logout</span>}
    </button>
  );
}
