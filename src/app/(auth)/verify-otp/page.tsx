"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { AlertCircle, ArrowLeft, CheckCircle2, KeyRound, Mail, RefreshCw } from "lucide-react";
import { api } from "@/lib/api-client";
import { dashboardHrefForRole, isSafeInternalPath, portalForRole, portalLoginPath } from "@/lib/portal-auth";
import { useToasts } from "@/components/ui/toast";

function maskEmail(raw: string): string {
  const clean = raw.trim();
  const atIdx = clean.indexOf("@");
  if (atIdx <= 1) return clean;
  const local = clean.slice(0, atIdx);
  const domain = clean.slice(atIdx);
  const visible = local.length <= 2 ? local[0] : local.slice(0, 2);
  return `${visible}${"*".repeat(Math.min(5, Math.max(2, local.length - visible.length)))}${domain}`;
}

function OtpForm() {
  const params = useSearchParams();
  const router = useRouter();
  const push = useToasts((state) => state.push);
  const [pending, setPending] = useState(false);
  const [resending, setResending] = useState(false);
  const [cooldown, setCooldown] = useState(60);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const emailParam = params.get("email") || "";
  const nextParam = params.get("next");
  const [email, setEmail] = useState(emailParam);
  const [editingEmail, setEditingEmail] = useState(!emailParam);
  const [digits, setDigits] = useState<string[]>(["", "", "", "", "", ""]);
  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  const code = digits.join("");

  function handleDigitChange(index: number, raw: string) {
    const clean = raw.replace(/\D/g, "");
    if (!clean) {
      setDigits((prev) => {
        const next = [...prev];
        next[index] = "";
        return next;
      });
      return;
    }
    if (clean.length > 1) {
      const sliced = clean.slice(0, 6).split("");
      setDigits((prev) => prev.map((_, i) => sliced[i] ?? ""));
      const focusIdx = Math.min(5, sliced.length - 1);
      inputRefs.current[focusIdx]?.focus();
      return;
    }
    setDigits((prev) => {
      const next = [...prev];
      next[index] = clean;
      return next;
    });
    setError("");
    if (index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
  }

  function handleKeyDown(index: number, e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Backspace" && !digits[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    } else if (e.key === "ArrowLeft" && index > 0) {
      inputRefs.current[index - 1]?.focus();
    } else if (e.key === "ArrowRight" && index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
  }

  function handlePaste(e: React.ClipboardEvent<HTMLInputElement>) {
    const pasted = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
    if (!pasted) return;
    e.preventDefault();
    const next = Array.from({ length: 6 }, (_, i) => pasted[i] ?? "");
    setDigits(next);
    setError("");
    const focusIdx = Math.min(5, Math.max(0, pasted.length - 1));
    inputRefs.current[focusIdx]?.focus();
  }

  async function handleResend() {
    if (resending || cooldown > 0) return;
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) {
      setEditingEmail(true);
      setError("Enter your registered email address before requesting a new code.");
      return;
    }
    setResending(true);
    setError("");
    setInfo("");
    try {
      const res = await api<{ sent: boolean; cooldownSeconds?: number }>("/api/auth/otp/request", {
        method: "POST",
        body: JSON.stringify({ email: cleanEmail, purpose: "verify-email" }),
      });
      setCooldown(res.cooldownSeconds || 60);
      setDigits(["", "", "", "", "", ""]);
      setInfo("A new 6-digit verification code has been sent to your email address.");
      push("Verification code resent.");
      inputRefs.current[0]?.focus();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Could not resend verification code.";
      setError(msg);
      push(msg, "err");
    } finally {
      setResending(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <div className="inline-flex items-center gap-2 rounded-full border border-[var(--rose-border)] bg-[var(--rose-soft)] px-3 py-1 text-xs font-bold text-[var(--primary-button)]">
          <KeyRound className="h-3.5 w-3.5" />
          <span>Email Verification</span>
        </div>
        <h1 className="mt-3 text-2xl font-black text-[var(--navy)] sm:text-3xl">Verify Your Account</h1>
        <p className="mt-2 text-xs leading-relaxed text-[var(--text-gray)]">
          We sent a 6-digit verification code to{" "}
          <span className="font-semibold text-[var(--navy)]">
            {email ? maskEmail(email) : "your email address"}
          </span>
          .{" "}
          <button
            type="button"
            onClick={() => setEditingEmail((v) => !v)}
            className="font-semibold text-[#E11D48] hover:underline"
          >
            {editingEmail ? "Hide email" : "Change email"}
          </button>
        </p>
      </div>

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
        className="space-y-5"
        onSubmit={async (event) => {
          event.preventDefault();
          if (pending) return;
          const cleanEmail = email.trim().toLowerCase();
          if (!cleanEmail) {
            setEditingEmail(true);
            setError("Enter your registered email address.");
            return;
          }
          if (!/^\d{6}$/.test(code)) {
            setError("Please enter the complete 6-digit verification code.");
            return;
          }
          setPending(true);
          setError("");
          setInfo("");
          try {
            const result = await api<{ user: { role: string } }>("/api/auth/otp/verify", {
              method: "POST",
              body: JSON.stringify({ email: cleanEmail, code, purpose: "verify-email" }),
            });
            const safeNext = isSafeInternalPath(nextParam) ? nextParam : undefined;
            if (result.user.role === "MEMBER") {
              push("Email verified successfully! Please sign in to continue.");
              const loginParams = new URLSearchParams({ email: cleanEmail });
              if (safeNext) loginParams.set("next", safeNext);
              router.push(`${portalLoginPath(portalForRole(result.user.role))}?${loginParams.toString()}`);
              router.refresh();
              return;
            }
            push("Email verified successfully.");
            router.push(safeNext || dashboardHrefForRole(result.user.role));
            router.refresh();
          } catch (err) {
            const msg = err instanceof Error ? err.message : "Invalid or expired verification code.";
            setError(msg);
            push(msg, "err");
          } finally {
            setPending(false);
          }
        }}
      >
        {editingEmail ? (
          <div>
            <label htmlFor="verify-email-input" className="block text-xs font-bold uppercase tracking-wider text-[var(--navy)]">
              Registered Email
            </label>
            <div className="relative mt-1.5 flex items-center">
              <Mail className="pointer-events-none absolute left-3.5 z-10 h-4 w-4 text-muted" />
              <input
                id="verify-email-input"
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
        ) : null}

        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-[var(--navy)]">
            6-Digit Verification Code
          </label>
          <div className="mt-2 grid grid-cols-6 gap-2 sm:gap-2.5">
            {digits.map((digit, index) => (
              <input
                key={index}
                ref={(el) => {
                  inputRefs.current[index] = el;
                }}
                type="text"
                inputMode="numeric"
                autoComplete={index === 0 ? "one-time-code" : "off"}
                maxLength={6}
                aria-label={`Verification code digit ${index + 1} of 6`}
                value={digit}
                onChange={(e) => handleDigitChange(index, e.target.value)}
                onKeyDown={(e) => handleKeyDown(index, e)}
                onPaste={handlePaste}
                className="h-12 w-full rounded-xl border border-[#E2E8F0] bg-white text-center font-mono text-lg font-bold text-[#0F172A] shadow-xs transition focus:border-[#F43F5E] focus:outline-none focus:ring-2 focus:ring-[#F43F5E]/20 sm:h-14 sm:text-xl"
              />
            ))}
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

        <div className="pt-1">
          <button
            className="bg-brand w-full min-h-[44px] justify-center text-sm font-bold shadow-sm disabled:opacity-60"
            disabled={pending || code.length < 6}
            type="submit"
          >
            {pending ? "Verifying…" : "Verify & Continue"}
          </button>
        </div>

        <div className="flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-[var(--text-gray)]">
          <Link href="/register" className="inline-flex items-center gap-1 font-semibold text-[var(--navy)] hover:text-[#E11D48]">
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Registration</span>
          </Link>
          <Link href="/login" className="font-semibold text-[#E11D48] hover:underline">
            Sign In
          </Link>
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
