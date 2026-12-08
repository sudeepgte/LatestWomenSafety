"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowLeft, ArrowRight, CheckCircle2, Mail } from "lucide-react";
import { api } from "@/lib/api-client";
import { useToasts } from "@/components/ui/toast";

export default function LawyerForgotPasswordPage() {
  const push = useToasts((state) => state.push);
  const [email, setEmail] = useState("");
  const [pending, setPending] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;

    const trimmed = email.trim().toLowerCase();
    if (!trimmed) {
      setErrorMsg("Please enter your registered email address.");
      return;
    }

    setPending(true);
    setErrorMsg(null);

    try {
      await api<{ sent?: boolean }>("/api/auth/forgot-password", {
        method: "POST",
        body: JSON.stringify({ email: trimmed, resetPath: "/lawyer/reset-password" }),
      });
      setSentTo(trimmed);
      push("If an account exists, a password reset link has been sent to your email.", "ok");
    } catch (error) {
      const message = error instanceof Error ? error.message : "Could not send reset link.";
      setErrorMsg(message);
      push(message, "err");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-[#fecdd3] bg-[#ffe4e6]/80 px-6 py-5 sm:px-7 sm:py-6">
        <h1 className="text-xl font-bold tracking-tight text-[var(--navy)] sm:text-[22px]">
          Forgot Password
        </h1>
        <p className="mt-1.5 text-sm leading-relaxed text-[var(--text-gray)]">
          Enter your registered advocate email address and we will send you a password reset link.
        </p>
      </div>

      <div className="rounded-2xl border border-slate-200/85 bg-white p-6 shadow-[var(--shadow-card)] sm:p-8">
        <form className="space-y-4" onSubmit={(e) => void handleSubmit(e)} noValidate>
          {errorMsg ? (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700"
            >
              {errorMsg}
            </div>
          ) : null}

          {sentTo ? (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
              <div className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
                <div>
                  <p className="font-semibold">Check your inbox</p>
                  <p className="mt-1 text-xs leading-5 text-emerald-800">
                    If an advocate account exists for <span className="font-semibold">{sentTo}</span>, a password
                    reset link has been sent.
                  </p>
                </div>
              </div>
            </div>
          ) : null}

          <div>
            <label htmlFor="lawyer-forgot-email" className="block text-[13px] font-semibold text-[var(--navy)]">
              Registered Email Address <span>*</span>
            </label>
            <div className="relative mt-1.5 flex items-center">
              <Mail className="pointer-events-none absolute left-3.5 h-4 w-4 text-[var(--text-gray)]" />
              <input
                id="lawyer-forgot-email"
                type="email"
                required
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setErrorMsg(null);
                }}
                placeholder="advocate@example.com"
                className="has-left-icon w-full text-sm"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={pending}
            className="inline-flex w-full min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#f43f5e] px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#e11d48] disabled:opacity-60"
          >
            <span>{pending ? "Sending reset link..." : "Send Reset Link"}</span>
            <ArrowRight className="h-4 w-4" />
          </button>

          <div className="pt-2 text-center">
            <Link
              href="/lawyer/login"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-gray)] hover:text-[#e11d48]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Lawyer Login
            </Link>
          </div>
        </form>
      </div>
    </div>
  );
}
