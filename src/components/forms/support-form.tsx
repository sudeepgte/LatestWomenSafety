"use client";

import { useState } from "react";
import { api } from "@/lib/api-client";
import { useToasts } from "@/components/ui/toast";

export function SupportForm() {
  const push = useToasts((state) => state.push);
  const [pending, setPending] = useState(false);
  return (
    <form
      className="mt-6 grid gap-3"
      onSubmit={async (event) => {
        event.preventDefault();
        const formEl = event.currentTarget;
        const form = new FormData(formEl);
        setPending(true);
        try {
          await api("/api/support", { method: "POST", body: JSON.stringify({ subject: form.get("subject"), body: form.get("body") }) });
          push("Support request opened.");
          formEl.reset();
        } catch (error) {
          push(error instanceof Error ? error.message : "Sign in to open a request.", "err");
        } finally {
          setPending(false);
        }
      }}
    >
      <label className="grid gap-1 text-sm">Subject<input name="subject" required className="rounded-xl border border-line px-3 py-2" /></label>
      <label className="grid gap-1 text-sm">Details<textarea name="body" required minLength={10} className="min-h-32 rounded-xl border border-line px-3 py-2" /></label>
      <button className="rounded-full bg-brand px-5 py-2 text-white" disabled={pending} type="submit">Submit request</button>
    </form>
  );
}
