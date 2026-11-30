"use client";

import { useState } from "react";
import Link from "next/link";
import { Mail, ArrowLeft, KeyRound, AlertCircle } from "lucide-react";
import { api } from "@/lib/api-client";
import { useToasts } from "@/components/ui/toast";

export default function TrainerForgotPasswordPage() {
  const push = useToasts((state) => state.push);
  const [pending, setPending] = useState(false);
  const [link, setLink] = useState("");
  const [sentEmail, setSentEmail] = useState("");

  return (
    <div className="space-y-6">
      <div>
        <div className="inline-flex items-center gap-2 rounded-full border border-[var(--rose-border)] bg-[var(--rose-soft)] px-3 py-1 text-xs font-bold text-[var(--primary-button)]">
          <KeyRound className="h-3.5 w-3.5" />
          <span>COACH STUDIO ACCOUNT RECOVERY</span>
        </div>
        <h1 className="mt-3 text-2xl font-black text-[var(--navy)] sm:text-3xl">Reset Trainer Password</h1>
        <p className="mt-2 text-xs leading-relaxed text-[var(--text-gray)]">
          Enter the registered email associated with your Coach Studio fitness account. We will generate a secure recovery link.
        </p>
      </div>

      {link ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900 space-y-2">
          <div className="flex items-center gap-2 font-bold">
            <AlertCircle className="h-4 w-4 text-amber-600" />
            <span>Development Reset Link</span>
          </div>
          <p className="text-[11px] text-amber-800">
            For local testing, click below or use this token to reset your trainer password:
          </p>
          <Link
            href={link.replace("/reset-password", "/fitness/trainer/reset-password")}
            className="block break-all font-mono text-[11px] text-[var(--primary-button)] underline font-bold"
          >
            {link.replace("/reset-password", "/fitness/trainer/reset-password")}
          </Link>
        </div>
      ) : null}

      <form
        className="space-y-4"
        onSubmit={async (event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          const email = String(form.get("email")).trim();
          setPending(true);
          try {
            const result = await api<{ sent?: boolean; devResetUrl?: string }>("/api/auth/forgot-password", {
              method: "POST",
              body: JSON.stringify({ email }),
            });
            setSentEmail(email);
            push("If an account exists, a secure password reset link was created.");
            if (result.devResetUrl) {
              setLink(result.devResetUrl);
            }
          } catch (error) {
            push(error instanceof Error ? error.message : "Could not process request.", "err");
          } finally {
            setPending(false);
          }
        }}
      >
        <div>
          <label className="block text-xs font-bold text-[var(--navy)] uppercase tracking-wider">
            Trainer Email Address
          </label>
          <div className="relative mt-1.5 flex items-center">
            <Mail className="pointer-events-none absolute left-3.5 h-4 w-4 text-muted z-10" />
            <input
              name="email"
              type="email"
              required
              placeholder="trainer@example.com"
              className="has-left-icon text-sm"
            />
          </div>
        </div>

        <div className="pt-2">
          <button
            className="bg-brand w-full justify-center min-h-[44px] text-sm font-bold shadow-sm"
            disabled={pending}
            type="submit"
          >
            {pending ? "Sending Link…" : "Send Reset Link"}
          </button>
        </div>
      </form>

      {sentEmail && !link ? (
        <div className="rounded-xl border border-line bg-slate-50 p-3 text-xs text-muted">
          Check your inbox at <span className="font-semibold text-[var(--navy)]">{sentEmail}</span>. The link will expire in 30 minutes.
        </div>
      ) : null}

      <div className="pt-4 border-t border-line text-center">
        <Link
          href="/fitness/trainer/login"
          className="inline-flex items-center gap-1 text-xs font-medium text-muted hover:text-[var(--navy)]"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Coach Studio Login
        </Link>
      </div>
    </div>
  );
}
