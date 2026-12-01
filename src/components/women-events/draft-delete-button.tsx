"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { api } from "@/lib/api-client";
import { useToasts } from "@/components/ui/toast";

export function DraftDeleteButton({ eventId, title }: { eventId: string; title: string }) {
  const router = useRouter();
  const push = useToasts((state) => state.push);
  const [deleting, setDeleting] = useState(false);

  async function handleDelete() {
    if (deleting) return;
    if (!window.confirm(`Delete draft "${title}"? This cannot be undone.`)) return;
    setDeleting(true);
    try {
      await api(`/api/women-events/host/events/${eventId}`, { method: "DELETE" });
      push("Draft deleted.", "ok");
      router.refresh();
    } catch (error) {
      push(error instanceof Error ? error.message : "Could not delete draft.", "err");
      setDeleting(false);
    }
  }

  return (
    <button
      type="button"
      disabled={deleting}
      onClick={handleDelete}
      className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-100 disabled:opacity-50 transition"
    >
      <Trash2 className="h-3.5 w-3.5" />
      {deleting ? "Deleting..." : "Delete"}
    </button>
  );
}
