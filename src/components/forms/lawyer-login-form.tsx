"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { CheckCircle2, Eye, EyeOff, Loader2, ShieldCheck } from "lucide-react";
import { api } from "@/lib/api-client";
import { resolveDoctorPortalHref } from "@/lib/doctor-profile";
import { consumePendingLawyerLoginEmail } from "@/lib/lawyer-auth-handoff";
import { useToasts } from "@/components/ui/toast";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type AuthMeResponse = {
  user?: { role?: string };
  verification?: { status?: string } | null;
  lawyerProfileComplete?: boolean;
};

export function LawyerLoginForm({ defaultEmail = "" }: { defaultEmail?: string }) {
  const router = useRouter();
  const push = useToasts((state) => state.push);

  const [email, setEmail] = useState(defaultEmail);
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [pending, setPending] = useState(false);
  const [prefilledNotice, setPrefilledNotice] = useState(false);
  const [errors, setErrors] = useState<{ email?: string; password?: string; form?: string }>({});
  const [onboardingPrompt, setOnboardingPrompt] = useState(false);

  useEffect(() => {
    const handoffEmail = consumePendingLawyerLoginEmail();
    if (handoffEmail) {
      setEmail(handoffEmail);
      setPassword("");
      setPrefilledNotice(true);
    }
  }, []);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (pending) return;

    const nextErrs: typeof errors = {};
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) {
      nextErrs.email = "Email Address is required.";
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
    setPending(true);
    try {
      const res = await api<{ user?: { role?: string } }>("/api/auth/login", {
        method: "POST",
        headers: { "x-fdf-portal": "LAWYER" },
        body: JSON.stringify({ email: cleanEmail, password, portal: "LAWYER" }),
      });

      const role = res.user?.role;
      if (role === "LAWYER") {
        try {
          const me = await api<AuthMeResponse>("/api/auth/me");
          if (!me.lawyerProfileComplete) {
            setOnboardingPrompt(true);
            setPending(false);
            return;
          }
          if (me.verification?.status !== "APPROVED") {
            router.push("/lawyer/verification-status");
            router.refresh();
            return;
          }
        } catch {
          // Fall through to dashboard if /me fails
        }
        router.push("/lawyer/dashboard");
        router.refresh();
        return;
      }

      let targetUrl =
        role === "ADMIN" || role === "SUPER_ADMIN"
          ? "/admin/dashboard"
          : role === "DOCTOR"
            ? "/doctors/dashboard"
            : "/dashboard";

      if (role === "DOCTOR") {
        try {
          const me = await api<{
            user?: { status?: string };
            verification?: { status?: string } | null;
            doctorProfileComplete?: boolean;
          }>("/api/auth/me");
          targetUrl = resolveDoctorPortalHref({
            profileComplete: me.doctorProfileComplete,
            verificationStatus: me.verification?.status,
            userStatus: me.user?.status,
          });
        } catch {
          targetUrl = "/doctors/dashboard";
        }
      }

      router.push(targetUrl);
      router.refresh();
    } catch (error) {
      const msg = error instanceof Error ? error.message : "Email or password is incorrect.";
      setErrors({ form: msg });
      push(msg, "err");
      setPending(false);
    }
  }

  return (
    <form className="space-y-4 w-full min-w-0" method="post" noValidate onSubmit={(e) => void handleSubmit(e)}>
      {prefilledNotice ? (
        <div
          role="status"
          className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800"
        >
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
          <span>Your registered email has been pre-filled. Please enter your password to sign in.</span>
        </div>
      ) : null}

      {errors.form ? (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
          {errors.form}
        </div>
      ) : null}

      <div>
        <label htmlFor="lawyer-login-email" className="block text-[13px] font-semibold text-[var(--navy)]">
          Email Address <span>*</span>
        </label>
        <input
          id="lawyer-login-email"
          name="email"
          type="email"
          required
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            setErrors((p) => ({ ...p, email: undefined, form: undefined }));
          }}
          placeholder="advocate@email.com"
          className={`mt-1.5 w-full text-sm ${errors.email ? "border-red-400" : ""}`}
        />
        {errors.email ? <p className="mt-1 text-xs font-medium text-red-600">{errors.email}</p> : null}
      </div>

      <div>
        <div className="flex items-center justify-between gap-2">
          <label htmlFor="lawyer-login-password" className="block text-[13px] font-semibold text-[var(--navy)]">
            Password <span>*</span>
          </label>
          <Link href="/lawyer/forgot-password" className="text-xs font-semibold text-[#e11d48] hover:underline">
            Forgot Password?
          </Link>
        </div>
        <div className="relative mt-1.5 flex items-center">
          <input
            id="lawyer-login-password"
            name="password"
            type={showPassword ? "text" : "password"}
            required
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              setErrors((p) => ({ ...p, password: undefined, form: undefined }));
            }}
            placeholder="Enter your password"
            className={`has-right-icon w-full text-sm ${errors.password ? "border-red-400" : ""}`}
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
        className="inline-flex w-full min-h-[46px] items-center justify-center gap-2 rounded-xl bg-[#f43f5e] px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#e11d48] active:scale-[0.99] disabled:opacity-60"
      >
        {pending ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>Signing in…</span>
          </>
        ) : (
          "Sign In"
        )}
      </button>

      <p className="pt-1 text-center text-[13px] text-[var(--text-gray)]">
        New Lawyer?{" "}
        <Link href="/lawyer/register" className="font-semibold text-[#e11d48] hover:underline">
          Register here
        </Link>
      </p>

      {onboardingPrompt ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="lawyer-login-onboarding-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-md rounded-2xl border border-emerald-200 bg-white p-6 text-center shadow-2xl">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 text-emerald-600 ring-8 ring-emerald-50/70">
              <ShieldCheck className="h-8 w-8" />
            </div>
            <h2 id="lawyer-login-onboarding-title" className="mt-4 text-xl font-bold text-[var(--navy)]">
              Login Successful
            </h2>
            <p className="mt-2 text-sm leading-6 text-[var(--text-gray)]">
              Welcome to Fight D Fear. Complete your professional profile to begin the verification process.
            </p>
            <div className="mt-6">
              <button
                type="button"
                onClick={() => {
                  router.push("/lawyer/profile-completion");
                  router.refresh();
                }}
                className="inline-flex w-full min-h-[44px] items-center justify-center rounded-xl bg-[#f43f5e] px-4 text-sm font-bold text-white shadow-sm transition hover:bg-[#e11d48]"
              >
                Complete Professional Profile
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </form>
  );
}
