"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useState, useEffect } from "react";
import Link from "next/link";
import { KeyRound, Mail, AlertCircle, RefreshCw, ArrowLeft } from "lucide-react";
import { api } from "@/lib/api-client";
import { useToasts } from "@/components/ui/toast";
import { SuccessModal } from "@/components/ui/success-modal";

function TrainerOtpForm() {
  const params = useSearchParams();
  const push = useToasts((state) => state.push);
  const [pending, setPending] = useState(false);
  const [resending, setResending] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const emailParam = params.get("email") || "";
  const [devOtp, setDevOtp] = useState<string | null>(params.get("devOtp"));
  const [email, setEmail] = useState(emailParam);
  const [showSuccessModal, setShowSuccessModal] = useState(false);

  useEffect(() => {
    if (cooldown > 0) {
      const timer = setTimeout(() => setCooldown((c) => c - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [cooldown]);

  const handleResend = async () => {
    if (!email || cooldown > 0 || resending) return;
    setResending(true);
    try {
      const res = await api<{ sent?: boolean; devOtp?: string }>("/api/auth/otp/request", {
        method: "POST",
        body: JSON.stringify({ email: email.trim(), purpose: "verify-email" }),
      });
      if (res.devOtp) {
        setDevOtp(res.devOtp);
      }
      setCooldown(30);
      push("Verification code resent successfully.");
    } catch (err) {
      push(err instanceof Error ? err.message : "Failed to resend code.", "err");
    } finally {
      setResending(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <div className="inline-flex items-center gap-2 rounded-full border border-[var(--rose-border)] bg-[var(--rose-soft)] px-3 py-1 text-xs font-bold text-[var(--primary-button)]">
          <KeyRound className="h-3.5 w-3.5" />
          <span>COACH STUDIO SECURITY</span>
        </div>
        <h1 className="mt-3 text-2xl font-black text-[var(--navy)] sm:text-3xl">Verify Trainer Account</h1>
        <p className="mt-2 text-xs leading-relaxed text-[var(--text-gray)]">
          We sent a 6-digit confirmation code to{" "}
          <span className="font-semibold text-[var(--navy)]">{email || "your registered email"}</span>.
        </p>
      </div>

      {devOtp ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900">
          <div className="flex items-center gap-2 font-bold">
            <AlertCircle className="h-4 w-4 text-amber-600" />
            <span>Development Verification Passcode</span>
          </div>
          <p className="mt-1 font-mono text-base font-bold tracking-widest text-amber-950">{devOtp}</p>
          <p className="mt-1 text-[11px] text-amber-700">Autofilled for local development testing. Hidden in production.</p>
        </div>
      ) : null}

      <form
        className="space-y-4"
        onSubmit={async (event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          setPending(true);
          try {
            await api<{ user: { role: string } }>("/api/auth/otp/verify", {
              method: "POST",
              body: JSON.stringify({
                email: String(form.get("email")).trim(),
                code: String(form.get("code")).trim(),
                purpose: "verify-email",
              }),
            });
            setShowSuccessModal(true);
          } catch (error) {
            push(error instanceof Error ? error.message : "Invalid verification code.", "err");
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
              onChange={(e) => setEmail(e.target.value)}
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
              defaultValue={devOtp || ""}
              placeholder="123456"
              className="has-left-icon font-mono text-base tracking-widest text-[var(--navy)]"
            />
          </div>
        </div>

        <div className="flex items-center justify-between text-xs pt-1">
          <span className="text-muted">Didn&apos;t receive the code?</span>
          <button
            type="button"
            disabled={cooldown > 0 || resending}
            onClick={handleResend}
            className="flex items-center gap-1 font-bold text-[var(--primary-button)] hover:underline disabled:opacity-50"
          >
            <RefreshCw className={`h-3 w-3 ${resending ? "animate-spin" : ""}`} />
            {cooldown > 0 ? `Resend code in ${cooldown}s` : "Resend code"}
          </button>
        </div>

        <div className="pt-2">
          <button
            className="bg-brand w-full justify-center min-h-[44px] text-sm font-bold shadow-sm"
            disabled={pending}
            type="submit"
          >
            {pending ? "Verifying…" : "Confirm & Proceed to Onboarding"}
          </button>
        </div>
      </form>

      <div className="pt-4 border-t border-line text-center">
        <Link
          href="/fitness/trainer/login"
          className="inline-flex items-center gap-1 text-xs font-medium text-muted hover:text-[var(--navy)]"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Trainer Login
        </Link>
      </div>

      <SuccessModal
        isOpen={showSuccessModal}
        heading="Registration Successful!"
        message="Welcome to Coach Studio! Your Fitness Trainer account has been created successfully."
        supportingMessage="Complete your professional profile to begin your coaching journey."
        primaryButtonText="Continue to Profile Completion"
        onPrimaryClick={() => {
          window.location.href = "/fitness/trainer/profile-completion";
        }}
      />
    </div>
  );
}

export default function TrainerVerifyPage() {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Loading verification…</p>}>
      <TrainerOtpForm />
    </Suspense>
  );
}
