"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { KeyRound, Mail, AlertCircle, CheckCircle2, RefreshCw } from "lucide-react";
import { api } from "@/lib/api-client";
import { useToasts } from "@/components/ui/toast";

function OtpForm() {
  const params = useSearchParams();
  const router = useRouter();
  const push = useToasts((state) => state.push);
  const [pending, setPending] = useState(false);
  const [resending, setResending] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const emailParam = params.get("email") || "";
  const nextParam = params.get("next");
  const [email, setEmail] = useState(emailParam);
  const [activeDevOtp, setActiveDevOtp] = useState(params.get("devOtp") || "");
  const [code, setCode] = useState(params.get("devOtp") || "");

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  async function handleResend() {
    if (resending || cooldown > 0) return;
    const cleanEmail = email.trim();
    if (!cleanEmail) {
      setError("Enter your registered email address before requesting a new code.");
      return;
    }
    setResending(true);
    setError("");
    setInfo("");
    try {
      const res = await api<{ sent: boolean; cooldownSeconds?: number; devOtp?: string }>("/api/auth/otp/request", {
        method: "POST",
        body: JSON.stringify({ email: cleanEmail, purpose: "verify-email" }),
      });
      setCooldown(res.cooldownSeconds || 30);
      if (res.devOtp) {
        setActiveDevOtp(res.devOtp);
        setCode(res.devOtp);
      }
      setInfo("A new 6-digit verification code has been sent to your email address.");
      push("Verification code resent.");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Could not resend verification code.";
      setError(msg);
      push(msg, "err");
    } finally {
      setResending(false);
    }
  }

  function resolveDestination(role: string) {
    if (nextParam && nextParam.startsWith("/")) return nextParam;
    if (role === "MEMBER") return "/dashboard";
    if (role === "DOCTOR") return "/doctors/profile-completion";
    if (role === "LAWYER") return "/lawyer/profile-completion";
    if (role === "FITNESS_TRAINER") return "/fitness/trainer/profile-completion";
    if (role === "MARTIAL_ARTS_CENTRE") return "/centres/profile-completion";
    if (role === "EVENT_HOST") return "/women-events/organizer/profile-completion";
    return "/partner";
  }

  return (
    <div className="space-y-6">
      <div>
        <div className="inline-flex items-center gap-2 rounded-full border border-[var(--rose-border)] bg-[var(--rose-soft)] px-3 py-1 text-xs font-bold text-[var(--primary-button)]">
          <KeyRound className="h-3.5 w-3.5" />
          <span>Security Authentication</span>
        </div>
        <h1 className="mt-3 text-2xl font-black text-[var(--navy)] sm:text-3xl">Verify Your Account</h1>
        <p className="mt-2 text-xs leading-relaxed text-[var(--text-gray)]">
          We sent a 6-digit confirmation code to{" "}
          <span className="font-semibold text-[var(--navy)]">{email || "your email address"}</span>.
        </p>
      </div>

      {activeDevOtp ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900">
          <div className="flex items-center gap-2 font-bold">
            <AlertCircle className="h-4 w-4 text-amber-600" />
            <span>Development Verification Passcode</span>
          </div>
          <p className="mt-1 font-mono text-base font-bold tracking-widest text-amber-950">{activeDevOtp}</p>
          <p className="mt-1 text-[11px] text-amber-700">Autofilled for local staging. Hidden in production environments.</p>
        </div>
      ) : null}

      {error ? (
        <div role="alert" className="flex items-start gap-2 rounded-xl border border-[#fecdd3] bg-[#fff1f2] p-3 text-xs font-semibold text-[#e11d48]">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      ) : null}

      {info ? (
        <div role="status" className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-semibold text-emerald-800">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{info}</span>
        </div>
      ) : null}

      <form
        className="space-y-4"
        onSubmit={async (event) => {
          event.preventDefault();
          if (pending) return;
          setPending(true);
          setError("");
          setInfo("");
          try {
            const result = await api<{ user: { role: string } }>("/api/auth/otp/verify", {
              method: "POST",
              body: JSON.stringify({ email: email.trim(), code: code.trim(), purpose: "verify-email" }),
            });
            push("Email verified successfully.");
            router.push(resolveDestination(result.user.role));
            router.refresh();
          } catch (err) {
            const msg = err instanceof Error ? err.message : "Invalid verification code.";
            setError(msg);
            push(msg, "err");
          } finally {
            setPending(false);
          }
        }}
      >
        <div>
          <label className="block text-xs font-bold text-[var(--navy)] uppercase tracking-wider">
            Registered Email
          </label>
          <div className="relative mt-1.5 flex items-center">
            <Mail className="pointer-events-none absolute left-3.5 h-4 w-4 text-muted z-10" />
            <input
              name="email"
              type="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className="has-left-icon text-sm"
              placeholder="you@example.com"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-[var(--navy)] uppercase tracking-wider">
            6-Digit One-Time Code
          </label>
          <div className="relative mt-1.5 flex items-center">
            <KeyRound className="pointer-events-none absolute left-3.5 h-4 w-4 text-muted z-10" />
            <input
              name="code"
              inputMode="numeric"
              required
              pattern="\d{6}"
              maxLength={6}
              value={code}
              onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))}
              placeholder="123456"
              className="has-left-icon font-mono text-base tracking-widest text-[var(--navy)]"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
          <span className="text-[var(--text-gray)]">Did not receive the code?</span>
          <button
            type="button"
            disabled={resending || cooldown > 0}
            onClick={handleResend}
            className="inline-flex items-center gap-1.5 font-bold text-[var(--primary-button)] hover:underline disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${resending ? "animate-spin" : ""}`} />
            <span>{cooldown > 0 ? `Resend in ${cooldown}s` : resending ? "Sending…" : "Resend verification code"}</span>
          </button>
        </div>

        <div className="pt-2">
          <button
            className="bg-brand w-full justify-center min-h-[44px] text-sm font-bold shadow-sm"
            disabled={pending}
            type="submit"
          >
            {pending ? "Verifying…" : "Confirm & Proceed to Workspace"}
          </button>
        </div>
      </form>
    </div>
  );
}

export default function VerifyPage() {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Loading verification…</p>}>
      <OtpForm />
    </Suspense>
  );
}
