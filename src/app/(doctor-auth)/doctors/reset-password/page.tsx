"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { ArrowLeft, ArrowRight, Eye, EyeOff } from "lucide-react";
import { api } from "@/lib/api-client";
import { useToasts } from "@/components/ui/toast";

function DoctorResetPasswordContent() {
  const params = useSearchParams();
  const router = useRouter();
  const push = useToasts((state) => state.push);

  const token = params.get("token") || "";
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [pending, setPending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;

    if (!token) {
      setErrorMsg("Reset token is missing or invalid.");
      return;
    }
    if (password.length < 6) {
      setErrorMsg("Password must be at least 6 characters.");
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg("Passwords do not match.");
      return;
    }

    setPending(true);
    setErrorMsg(null);
    try {
      await api("/api/auth/reset-password", {
        method: "POST",
        body: JSON.stringify({ token, password }),
      });
      push("Password updated successfully. Please sign in.", "ok");
      router.push("/doctors/login");
    } catch (error) {
      const message = error instanceof Error ? error.message : "Could not reset password.";
      setErrorMsg(message);
      push(message, "err");
      setPending(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-[#fecdd3] bg-[#ffe4e6]/80 px-6 py-5 sm:px-7 sm:py-6">
        <h1 className="text-xl font-bold tracking-tight text-[var(--navy)] sm:text-[22px]">
          Reset Password
        </h1>
        <p className="mt-1.5 text-sm leading-relaxed text-[var(--text-gray)]">
          Choose a new password for your Doctor Portal account.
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
            <label htmlFor="doctor-reset-password" className="block text-[13px] font-semibold text-[var(--navy)]">
              New Password <span>*</span>
            </label>
            <div className="relative mt-1.5 flex items-center">
              <input
                id="doctor-reset-password"
                name="password"
                type={showPassword ? "text" : "password"}
                required
                minLength={6}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  setErrorMsg(null);
                }}
                placeholder="Min 6 chars, number + special"
                className="has-right-icon w-full text-sm"
              />
              <button
                type="button"
                className="absolute right-2.5 z-10 rounded-md p-1.5 text-[var(--text-gray)] hover:text-[var(--navy)]"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <div>
            <label htmlFor="doctor-reset-confirm" className="block text-[13px] font-semibold text-[var(--navy)]">
              Confirm New Password <span>*</span>
            </label>
            <div className="relative mt-1.5 flex items-center">
              <input
                id="doctor-reset-confirm"
                name="confirmPassword"
                type={showConfirmPassword ? "text" : "password"}
                required
                minLength={6}
                value={confirmPassword}
                onChange={(e) => {
                  setConfirmPassword(e.target.value);
                  setErrorMsg(null);
                }}
                placeholder="Re-enter new password"
                className="has-right-icon w-full text-sm"
              />
              <button
                type="button"
                className="absolute right-2.5 z-10 rounded-md p-1.5 text-[var(--text-gray)] hover:text-[var(--navy)]"
                onClick={() => setShowConfirmPassword((v) => !v)}
                aria-label={showConfirmPassword ? "Hide confirm password" : "Show confirm password"}
              >
                {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={pending}
            className="inline-flex w-full min-h-[46px] items-center justify-center gap-2 rounded-xl bg-[#f43f5e] px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#e11d48] disabled:opacity-60"
          >
            <span>{pending ? "Updating password…" : "Update password"}</span>
            {!pending ? <ArrowRight className="h-4 w-4" aria-hidden="true" /> : null}
          </button>
        </form>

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

export default function DoctorResetPasswordPage() {
  return (
    <Suspense fallback={<div className="text-sm text-[var(--text-gray)]">Loading…</div>}>
      <DoctorResetPasswordContent />
    </Suspense>
  );
}
