"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowLeft, ArrowRight, CheckCircle2, Mail } from "lucide-react";
import { api } from "@/lib/api-client";
import { useToasts } from "@/components/ui/toast";

export default function DoctorForgotPasswordPage() {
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
        body: JSON.stringify({ email: trimmed, resetPath: "/doctors/reset-password" }),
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
          Enter your registered doctor email address and we will send you a password reset link.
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

          <div>
            <label htmlFor="doctor-forgot-email" className="block text-[13px] font-semibold text-[var(--navy)]">
              Registered Email <span>*</span>
            </label>
            <div className="relative mt-1.5 flex items-center">
              <Mail className="pointer-events-none absolute left-3.5 h-4 w-4 text-[var(--text-gray)] z-10" />
              <input
                id="doctor-forgot-email"
                name="email"
                type="email"
                required
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setErrorMsg(null);
                }}
                placeholder="doctor@email.com"
                className="has-left-icon w-full text-sm"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={pending}
            className="inline-flex w-full min-h-[46px] items-center justify-center gap-2 rounded-xl bg-[#f43f5e] px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#e11d48] disabled:opacity-60"
          >
            <span>{pending ? "Sending link…" : "Send reset link"}</span>
            {!pending ? <ArrowRight className="h-4 w-4" aria-hidden="true" /> : null}
          </button>
        </form>

        {sentTo ? (
          <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs text-emerald-900 space-y-1.5">
            <div className="flex items-center gap-1.5 font-semibold">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              <span>Reset link sent</span>
            </div>
            <p>
              If an account exists for <span className="font-semibold">{sentTo}</span>, a password reset link has been sent to that email address. It expires in 30 minutes.
            </p>
          </div>
        ) : null}

        <div className="mt-5 text-center">
          <Link
            href="/doctors/login"
            className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#e11d48] hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Back to Doctor Sign In</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
