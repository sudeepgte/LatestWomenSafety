"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { CheckCircle2, Eye, EyeOff, Lock, Mail, X } from "lucide-react";
import { api } from "@/lib/api-client";
import {
  dashboardHrefForRole,
  isSafeInternalPath,
} from "@/lib/portal-auth";
import { useToasts } from "@/components/ui/toast";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function UserLoginForm({ defaultEmail = "", next }: { defaultEmail?: string; next?: string }) {
  const router = useRouter();
  const push = useToasts((state) => state.push);

  const [email, setEmail] = useState(defaultEmail);
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [pending, setPending] = useState(false);
  const [errors, setErrors] = useState<{ email?: string; password?: string; form?: string; showPartnerLink?: boolean }>({});
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [welcomeModal, setWelcomeModal] = useState<{ targetUrl: string } | null>(null);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (pending || welcomeModal) return;

    const nextErrs: typeof errors = {};
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) {
      nextErrs.email = "Email is required.";
    } else if (!EMAIL_REGEX.test(cleanEmail)) {
      nextErrs.email = "Enter a valid email address.";
    }
    if (!password) {
      nextErrs.password = "Password is required.";
    }
    if (Object.keys(nextErrs).length > 0) {
      setErrors(nextErrs);
      return;
    }

    setErrors({});
    setStatusMessage(null);
    setPending(true);
    try {
      const res = await api<{ user?: { role?: string; status?: string } }>("/api/auth/login", {
        method: "POST",
        headers: { "x-fdf-portal": "MEMBER" },
        body: JSON.stringify({ email: cleanEmail, password, portal: "MEMBER" }),
      });

      const role = res.user?.role;
      if (role !== "MEMBER") {
        await api("/api/auth/logout", {
          method: "POST",
          headers: { "x-fdf-portal": "MEMBER" },
        }).catch(() => undefined);
        const msg = "This account cannot sign in through the Member Portal. Please use the appropriate Partner Login.";
        setErrors({ form: msg, showPartnerLink: true });
        push(msg, "err");
        return;
      }

      const safeNext = isSafeInternalPath(next) ? next : undefined;
      const targetUrl = safeNext || dashboardHrefForRole("MEMBER");
      setWelcomeModal({ targetUrl });
    } catch (error) {
      const msg = error instanceof Error ? error.message : "Email or password is incorrect.";
      const showPartnerLink = msg.toLowerCase().includes("partner login") || msg.toLowerCase().includes("member portal");
      setErrors({ form: msg, showPartnerLink });
      push(msg, "err");
    } finally {
      setPending(false);
    }
  }

  function handleContinue() {
    if (!welcomeModal) return;
    router.push(welcomeModal.targetUrl);
    router.refresh();
  }

  return (
    <>
      <form className="space-y-4 w-full min-w-0" method="post" noValidate onSubmit={(e) => void handleSubmit(e)}>
        {statusMessage ? (
          <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800">
            {statusMessage}
          </div>
        ) : null}

        {errors.form ? (
          <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
            <p>{errors.form}</p>
            {errors.showPartnerLink ? (
              <p className="mt-1.5">
                <Link href="/partner" className="font-semibold text-[#E11D48] underline hover:text-[#BE123C]">
                  Go to Partner Login &rarr;
                </Link>
              </p>
            ) : null}
          </div>
        ) : null}

        <div>
          <label htmlFor="user-login-email" className="block text-[13px] font-semibold text-[var(--navy)]">
            Email <span>*</span>
          </label>
          <div className="relative mt-1.5 flex items-center">
            <Mail className="pointer-events-none absolute left-3.5 h-4 w-4 text-[#7A6470]" />
            <input
              id="user-login-email"
              name="email"
              type="email"
              required
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                setErrors((p) => ({ ...p, email: undefined, form: undefined }));
              }}
              placeholder="you@email.com"
              className={`has-left-icon w-full text-sm ${errors.email ? "border-red-400" : ""}`}
            />
          </div>
          {errors.email ? <p className="mt-1 text-xs font-medium text-red-600">{errors.email}</p> : null}
        </div>

        <div>
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="user-login-password" className="block text-[13px] font-semibold text-[var(--navy)]">
              Password <span>*</span>
            </label>
            <Link href="/forgot-password?redirect=/login" className="text-xs font-semibold text-[#e11d48] hover:underline">
              Forgot password?
            </Link>
          </div>
          <div className="relative mt-1.5 flex items-center">
            <Lock className="pointer-events-none absolute left-3.5 h-4 w-4 text-[#7A6470]" />
            <input
              id="user-login-password"
              name="password"
              type={showPassword ? "text" : "password"}
              required
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                setErrors((p) => ({ ...p, password: undefined, form: undefined }));
              }}
              placeholder="Enter your password"
              className={`has-left-icon has-right-icon w-full text-sm ${errors.password ? "border-red-400" : ""}`}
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
          {errors.password ? <p className="mt-1 text-xs font-medium text-red-600">{errors.password}</p> : null}
        </div>

        <button
          type="submit"
          disabled={pending}
          className="fh-auth-submit inline-flex w-full min-h-[46px] items-center justify-center px-5 text-sm font-semibold text-white disabled:opacity-60"
        >
          {pending ? "Signing in…" : "Sign In"}
        </button>

        <p className="pt-1 text-center text-[13px] text-[var(--text-gray)]">
          New to Fight D Fear?{" "}
          <Link href="/users/register" className="font-semibold text-[#e11d48] hover:underline">
            Create an Account
          </Link>
        </p>
      </form>

      {welcomeModal ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="user-login-welcome-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
        >
          <div data-auth-modal="true" className="surface relative w-full max-w-md rounded-2xl border border-[var(--rose-border)] bg-white p-6 shadow-xl">
            <button
              type="button"
              onClick={handleContinue}
              aria-label="Close"
              className="absolute right-4 top-4 rounded-lg p-1.5 text-muted hover:bg-[var(--bg-page)]"
            >
              <X className="h-4 w-4" />
            </button>
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
              <CheckCircle2 className="h-7 w-7" />
            </div>
            <h2 id="user-login-welcome-title" className="mt-4 text-center text-xl font-bold text-[var(--navy)]">
              Welcome to Fight D Fear!
            </h2>
            <p className="mt-2 text-center text-sm leading-6 text-[var(--text-gray)]">
              Your login was successful. Welcome to your dashboard.
            </p>
            <div className="mt-6">
              <button
                type="button"
                onClick={handleContinue}
                className="bg-brand w-full justify-center min-h-[44px] text-sm font-bold"
              >
                Continue to Dashboard
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
