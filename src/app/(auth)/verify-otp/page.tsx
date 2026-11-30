"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { KeyRound, Mail, AlertCircle } from "lucide-react";
import { api } from "@/lib/api-client";
import { useToasts } from "@/components/ui/toast";

function OtpForm() {
  const params = useSearchParams();
  const router = useRouter();
  const push = useToasts((state) => state.push);
  const [pending, setPending] = useState(false);
  const emailParam = params.get("email") || "";
  const devOtp = params.get("devOtp");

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
          <span className="font-semibold text-[var(--navy)]">{emailParam || "your email address"}</span>.
        </p>
      </div>

      {devOtp ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900">
          <div className="flex items-center gap-2 font-bold">
            <AlertCircle className="h-4 w-4 text-amber-600" />
            <span>Development Verification Passcode</span>
          </div>
          <p className="mt-1 font-mono text-base font-bold tracking-widest text-amber-950">{devOtp}</p>
          <p className="mt-1 text-[11px] text-amber-700">Autofilled for local staging. Hidden in production environments.</p>
        </div>
      ) : null}

      <form
        className="space-y-4"
        onSubmit={async (event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          setPending(true);
          try {
            const result = await api<{ user: { role: string } }>("/api/auth/otp/verify", {
              method: "POST",
              body: JSON.stringify({ email: form.get("email"), code: form.get("code"), purpose: "verify-email" }),
            });
            push("Email verified successfully.");
            router.push(
              result.user.role === "MEMBER"
                ? "/dashboard"
                : result.user.role === "DOCTOR"
                ? "/doctors/profile-completion"
                : result.user.role === "LAWYER"
                ? "/lawyer/profile-completion"
                : result.user.role === "FITNESS_TRAINER"
                ? "/fitness/trainer/profile-completion"
                : result.user.role === "EVENT_HOST"
                ? "/women-events/organizer/profile-completion"
                : "/partner"
            );
            router.refresh();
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
              defaultValue={emailParam}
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
