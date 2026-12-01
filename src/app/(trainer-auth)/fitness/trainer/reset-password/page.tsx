"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { Lock, Eye, EyeOff, CheckCircle2, XCircle, ArrowLeft } from "lucide-react";
import { api } from "@/lib/api-client";
import { useToasts } from "@/components/ui/toast";

function TrainerResetForm() {
  const params = useSearchParams();
  const router = useRouter();
  const push = useToasts((state) => state.push);
  const [pending, setPending] = useState(false);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const token = params.get("token") || "";

  const hasLength = password.length >= 10;
  const hasLower = /[a-z]/.test(password);
  const hasUpper = /[A-Z]/.test(password);
  const hasNumber = /[0-9]/.test(password);
  const passwordsMatch = password.length > 0 && password === confirmPassword;
  const isValid = hasLength && hasLower && hasUpper && hasNumber && passwordsMatch;

  return (
    <div className="space-y-6">
      <div>
        <div className="inline-flex items-center gap-2 rounded-full border border-[var(--rose-border)] bg-[var(--rose-soft)] px-3 py-1 text-xs font-bold text-[var(--primary-button)]">
          <Lock className="h-3.5 w-3.5" />
          <span>COACH STUDIO CREDENTIAL SECURITY</span>
        </div>
        <h1 className="mt-3 text-2xl font-black text-[var(--navy)] sm:text-3xl">Set New Password</h1>
        <p className="mt-2 text-xs leading-relaxed text-[var(--text-gray)]">
          Choose a robust password for your Fight D Fear Fitness Trainer account.
        </p>
      </div>

      <form
        className="space-y-4"
        onSubmit={async (event) => {
          event.preventDefault();
          if (!token) {
            push("Reset token is missing from the URL. Please request a new link.", "err");
            return;
          }
          if (!isValid) {
            push("Please ensure all password criteria and matching requirements are met.", "err");
            return;
          }
          setPending(true);
          try {
            await api("/api/auth/reset-password", {
              method: "POST",
              body: JSON.stringify({ token, password }),
            });
            push("Trainer password updated successfully. Sign in with your new credentials.");
            router.push("/fitness/trainer/login");
          } catch (error) {
            push(error instanceof Error ? error.message : "Password reset failed.", "err");
          } finally {
            setPending(false);
          }
        }}
      >
        <div>
          <label className="block text-xs font-bold text-[var(--navy)] uppercase tracking-wider">
            New Password
          </label>
          <div className="relative mt-1.5 flex items-center">
            <Lock className="pointer-events-none absolute left-3.5 h-4 w-4 text-muted z-10" />
            <input
              name="password"
              type={showPassword ? "text" : "password"}
              required
              minLength={10}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimum 10 characters"
              className="has-left-icon has-right-icon text-sm"
            />
            <button
              type="button"
              className="absolute right-3.5 text-muted hover:text-[var(--navy)] z-10 p-1"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? "Hide password" : "Show password"}
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-[var(--navy)] uppercase tracking-wider">
            Confirm New Password
          </label>
          <div className="relative mt-1.5 flex items-center">
            <Lock className="pointer-events-none absolute left-3.5 h-4 w-4 text-muted z-10" />
            <input
              name="confirmPassword"
              type={showConfirm ? "text" : "password"}
              required
              minLength={10}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Re-enter new password"
              className="has-left-icon has-right-icon text-sm"
            />
            <button
              type="button"
              className="absolute right-3.5 text-muted hover:text-[var(--navy)] z-10 p-1"
              onClick={() => setShowConfirm((v) => !v)}
              aria-label={showConfirm ? "Hide password" : "Show password"}
            >
              {showConfirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {/* Password Strength Checklist */}
        <div className="rounded-xl border border-line bg-slate-50 p-3 space-y-1.5 text-xs">
          <p className="font-bold text-[var(--navy)]">Password Standards:</p>
          <div className="grid grid-cols-2 gap-1 text-[11px]">
            <div className={`flex items-center gap-1.5 ${hasLength ? "text-emerald-700 font-semibold" : "text-muted"}`}>
              {hasLength ? <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" /> : <XCircle className="h-3.5 w-3.5" />}
              <span>At least 10 chars</span>
            </div>
            <div className={`flex items-center gap-1.5 ${hasUpper ? "text-emerald-700 font-semibold" : "text-muted"}`}>
              {hasUpper ? <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" /> : <XCircle className="h-3.5 w-3.5" />}
              <span>Uppercase letter (A-Z)</span>
            </div>
            <div className={`flex items-center gap-1.5 ${hasLower ? "text-emerald-700 font-semibold" : "text-muted"}`}>
              {hasLower ? <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" /> : <XCircle className="h-3.5 w-3.5" />}
              <span>Lowercase letter (a-z)</span>
            </div>
            <div className={`flex items-center gap-1.5 ${hasNumber ? "text-emerald-700 font-semibold" : "text-muted"}`}>
              {hasNumber ? <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" /> : <XCircle className="h-3.5 w-3.5" />}
              <span>Number (0-9)</span>
            </div>
          </div>
          {confirmPassword ? (
            <div className={`flex items-center gap-1.5 text-[11px] pt-1 ${passwordsMatch ? "text-emerald-700 font-semibold" : "text-rose-600 font-semibold"}`}>
              {passwordsMatch ? <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" /> : <XCircle className="h-3.5 w-3.5" />}
              <span>{passwordsMatch ? "Passwords match" : "Passwords do not match"}</span>
            </div>
          ) : null}
        </div>

        <div className="pt-2">
          <button
            className="bg-brand w-full justify-center min-h-[44px] text-sm font-bold shadow-sm disabled:opacity-50"
            disabled={pending || !isValid}
            type="submit"
          >
            {pending ? "Updating Password…" : "Save New Password"}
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
    </div>
  );
}

export default function TrainerResetPage() {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Loading password reset…</p>}>
      <TrainerResetForm />
    </Suspense>
  );
}
