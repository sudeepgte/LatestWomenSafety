"use client";

import Link from "next/link";
import { useState } from "react";
import { Loader2, Mail } from "lucide-react";
import { api } from "@/lib/api-client";
import { BrandLogo } from "@/components/common/brand-logo";
import { Field } from "@/components/glow/glow-ui";

export default function Page() {
  const [sent, setSent] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  return (
    <div className="space-y-5">
      <div className="rounded-3xl border border-[#fecdd3] bg-gradient-to-br from-[#fff1f2] via-white to-[#f5f0fa]/50 p-6 text-center shadow-xs">
        <div className="mb-3 flex justify-center">
          <BrandLogo variant="horizontal" />
        </div>
        <p className="text-[11px] font-bold tracking-[0.16em] text-[#581c47] uppercase">GLOW SPACE SECURITY</p>
        <h1 className="mt-2 text-2xl font-black text-[#0f172a]">Reset Glow Space Password</h1>
        <p className="mt-1 text-sm text-[#475569]">Enter your registered email to receive a password reset link.</p>
      </div>

      <div className="rounded-3xl border border-[#e2e8f0] bg-white p-6 shadow-sm">
        <form
          className="space-y-4"
          onSubmit={async (event) => {
            event.preventDefault();
            setPending(true);
            setError("");
            const email = String(new FormData(event.currentTarget).get("email") || "");
            try {
              await api("/api/auth/forgot-password", {
                method: "POST",
                body: JSON.stringify({ email, resetPath: "/salons/reset-password" }),
              });
              setSent(true);
            } catch (err) {
              setError(err instanceof Error ? err.message : "Could not send the reset email.");
            } finally {
              setPending(false);
            }
          }}
        >
          <Field label="Registered Email" required>
            <div className="relative">
              <Mail className="pointer-events-none absolute top-3 left-3 h-4 w-4 text-[#94a3b8]" />
              <input
                name="email"
                type="email"
                required
                className="w-full rounded-xl border border-[#e2e8f0] py-2.5 pr-3 pl-9 text-sm"
                placeholder="studio@example.com"
              />
            </div>
          </Field>
          {error ? <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-[#dc2626]">{error}</p> : null}
          {sent ? (
            <p className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm font-medium text-[#059669]">
              If that account exists, a reset link is on its way to your inbox.
            </p>
          ) : null}
          <button
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#f43f5e] px-4 py-3 text-sm font-bold text-white transition hover:bg-[#e11d48] disabled:opacity-60"
            type="submit"
            disabled={pending}
          >
            {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            Send Reset Link
          </button>
        </form>
        <p className="mt-5 text-center text-sm">
          <Link className="font-bold text-[#e11d48] hover:underline" href="/salons/login">
            ← Back to Sign In
          </Link>
        </p>
      </div>
    </div>
  );
}
