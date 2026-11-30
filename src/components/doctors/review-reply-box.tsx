"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Edit3, MessageSquareReply } from "lucide-react";
import { api } from "@/lib/api-client";
import { useToasts } from "@/components/ui/toast";

export function ReviewReplyBox({
  reviewId,
  existingReply,
  repliedAt,
}: {
  reviewId: string;
  existingReply?: string | null;
  repliedAt?: string | null;
}) {
  const router = useRouter();
  const push = useToasts((state) => state.push);
  const [open, setOpen] = useState(false);
  const [reply, setReply] = useState(existingReply || "");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submitReply(event: React.FormEvent) {
    event.preventDefault();
    if (pending) return;
    const clean = reply.trim();
    if (clean.length < 5 || clean.length > 1000) {
      setError("Reply must be between 5 and 1000 characters.");
      return;
    }
    setError(null);
    setPending(true);
    try {
      await api(`/api/reviews/${reviewId}/reply`, {
        method: existingReply ? "PUT" : "POST",
        body: JSON.stringify({ reply: clean }),
      });
      push(existingReply ? "Reply updated." : "Reply submitted.", "ok");
      setOpen(false);
      router.refresh();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Could not save reply.";
      setError(msg);
      push(msg, "err");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="mt-3 border-t border-line pt-3 space-y-2.5">
      {existingReply && !open ? (
        <div className="rounded-xl border border-[var(--rose-border)] bg-[var(--rose-soft)]/50 p-3 text-xs space-y-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-bold text-[var(--primary-button)]">Your Reply</span>
            <div className="flex items-center gap-3">
              {repliedAt ? <span className="text-muted">{repliedAt}</span> : null}
              <button
                type="button"
                onClick={() => {
                  setReply(existingReply);
                  setOpen(true);
                }}
                className="inline-flex items-center gap-1 font-semibold text-[var(--navy)] hover:underline"
              >
                <Edit3 className="h-3 w-3" />
                <span>Edit Reply</span>
              </button>
            </div>
          </div>
          <p className="text-[var(--text-dark)] leading-relaxed">{existingReply}</p>
        </div>
      ) : null}

      {!existingReply && !open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="btn-secondary inline-flex items-center gap-1.5 text-xs font-semibold"
        >
          <MessageSquareReply className="h-3.5 w-3.5 text-[var(--primary-button)]" />
          <span>Reply</span>
        </button>
      ) : null}

      {open ? (
        <form onSubmit={(e) => void submitReply(e)} className="space-y-2">
          <textarea
            rows={2}
            value={reply}
            onChange={(e) => {
              setReply(e.target.value);
              setError(null);
            }}
            placeholder="Write a professional response to this patient review (min 5 characters)…"
            className="text-xs"
          />
          {error ? <p className="text-xs text-red-600">{error}</p> : null}
          <div className="flex flex-wrap gap-2">
            <button type="submit" disabled={pending} className="bg-brand text-xs font-bold">
              {pending ? "Saving…" : existingReply ? "Update Reply" : "Submit Reply"}
            </button>
            <button
              type="button"
              disabled={pending}
              onClick={() => {
                setOpen(false);
                setError(null);
              }}
              className="btn-secondary text-xs font-semibold"
            >
              Cancel
            </button>
          </div>
        </form>
      ) : null}
    </div>
  );
}
