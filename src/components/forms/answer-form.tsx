"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/api-client";
import { useToasts } from "@/components/ui/toast";

export function AnswerForm({ questionId }: { questionId: string }) {
  const router = useRouter();
  const push = useToasts((state) => state.push);
  const [pending, setPending] = useState(false);
  return (
    <form
      className="mt-2 grid gap-2"
      onSubmit={async (event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        setPending(true);
        try {
          await api(`/api/entrepreneur/questions/${questionId}`, { method: "POST", body: JSON.stringify({ answer: String(form.get("answer") || "") }) });
          push("Answer sent.");
          router.refresh();
        } catch (error) {
          push(error instanceof Error ? error.message : "Could not send the answer.", "err");
        } finally {
          setPending(false);
        }
      }}
    >
      <textarea name="answer" required minLength={2} className="min-h-16 rounded-xl border border-line px-3 py-2 text-sm" />
      <button className="rounded-full bg-brand px-3 py-1 text-sm text-white" disabled={pending} type="submit">Answer</button>
    </form>
  );
}
