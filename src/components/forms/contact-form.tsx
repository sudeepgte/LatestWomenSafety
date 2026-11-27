"use client";

import { useState } from "react";
import { api } from "@/lib/api-client";
import { useToasts } from "@/components/ui/toast";

export function ContactForm() {
  const push = useToasts((state) => state.push);
  const [pending, setPending] = useState(false);
  return (
    <form
      className="mt-6 grid gap-3"
      onSubmit={async (event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        setPending(true);
        try {
          await api("/api/contact", {
            method: "POST",
            body: JSON.stringify({
              name: form.get("name"),
              email: form.get("email"),
              topic: form.get("topic"),
              message: form.get("message"),
            }),
          });
          push("Message sent.");
          event.currentTarget.reset();
        } catch (error) {
          push(error instanceof Error ? error.message : "Could not send the message.", "err");
        } finally {
          setPending(false);
        }
      }}
    >
      <label className="grid gap-1 text-sm">Name<input className="rounded-xl border border-line px-3 py-2" name="name" required /></label>
      <label className="grid gap-1 text-sm">Email<input className="rounded-xl border border-line px-3 py-2" name="email" type="email" required /></label>
      <label className="grid gap-1 text-sm">Topic<input className="rounded-xl border border-line px-3 py-2" name="topic" required /></label>
      <label className="grid gap-1 text-sm">Message<textarea className="min-h-32 rounded-xl border border-line px-3 py-2" name="message" required minLength={10} /></label>
      <button className="rounded-full bg-brand px-5 py-2 text-white disabled:opacity-60" disabled={pending} type="submit">{pending ? "Sending…" : "Send message"}</button>
    </form>
  );
}
