"use client";

import { useState } from "react";
import { api } from "@/lib/api-client";
import { useToasts } from "@/components/ui/toast";

export default function ForgotPage() {
  const push = useToasts((state) => state.push);
  const [link, setLink] = useState("");
  return (
    <>
      <h1 className="text-2xl font-semibold">Forgot password</h1>
      <form
        className="mt-4 grid gap-3"
        onSubmit={async (event) => {
          event.preventDefault();
          const email = new FormData(event.currentTarget).get("email");
          try {
            const result = await api<{ devResetUrl?: string }>("/api/auth/forgot-password", { method: "POST", body: JSON.stringify({ email }) });
            push("If an account exists, a reset message was created.");
            if (result.devResetUrl) setLink(result.devResetUrl);
          } catch (error) {
            push(error instanceof Error ? error.message : "Could not continue.", "err");
          }
        }}
      >
        <label className="grid gap-1 text-sm">Email<input name="email" type="email" required className="rounded-xl border border-line px-3 py-2" /></label>
        <button className="rounded-full bg-brand px-5 py-2 text-white" type="submit">Send reset link</button>
      </form>
      {link ? <p className="mt-3 text-sm">Development reset link: <a href={link}>{link}</a></p> : null}
    </>
  );
}
