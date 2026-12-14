"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { api } from "@/lib/api-client";
import { resolveDoctorPortalHref } from "@/lib/doctor-profile";
import { useToasts } from "@/components/ui/toast";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PASSWORD_NUMBER_REGEX = /\d/;
const PASSWORD_SPECIAL_REGEX = /[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>/?`~]/;

type AuthMeResponse = {
  user?: { role?: string; status?: string };
  verification?: { status?: string } | null;
  doctorProfileComplete?: boolean;
};

export function DoctorLoginForm({ defaultEmail = "" }: { defaultEmail?: string }) {
  const router = useRouter();
  const push = useToasts((state) => state.push);

  const [email, setEmail] = useState(defaultEmail);
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [pending, setPending] = useState(false);
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});
  const [formError, setFormError] = useState<string | null>(null);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;

    const nextErrors: { email?: string; password?: string } = {};
    const trimmedEmail = email.trim().toLowerCase();

    if (!trimmedEmail) {
      nextErrors.email = "Email address is required.";
    } else if (!EMAIL_REGEX.test(trimmedEmail)) {
      nextErrors.email = "Enter a valid email address.";
    }

    if (!password) {
      nextErrors.password = "Password is required.";
    } else if (
      password.length < 6 ||
      password.length > 72 ||
      !PASSWORD_NUMBER_REGEX.test(password) ||
      !PASSWORD_SPECIAL_REGEX.test(password)
    ) {
      nextErrors.password = "At least 6 characters, including a number and a special character (!@#$%^&*)";
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      setFormError(null);
      return;
    }

    setErrors({});
    setFormError(null);
    setPending(true);

    try {
      const res = await api<{ user?: { role?: string } }>("/api/auth/login", {
        method: "POST",
        headers: { "x-fdf-portal": "DOCTOR" },
        body: JSON.stringify({ email: trimmedEmail, password, portal: "DOCTOR" }),
      });

      const role = res.user?.role;
      if (role === "DOCTOR") {
        let target = "/doctors/dashboard";
        try {
          const me = await api<AuthMeResponse>("/api/auth/me");
          target = resolveDoctorPortalHref({
            profileComplete: me.doctorProfileComplete,
            verificationStatus: me.verification?.status,
            userStatus: me.user?.status,
          });
        } catch {
          target = "/doctors/dashboard";
        }
        router.push(target);
        router.refresh();
        return;
      }

      const fallback = role === "ADMIN" || role === "SUPER_ADMIN" ? "/admin/dashboard" : "/dashboard";
      router.push(fallback);
      router.refresh();
    } catch (error) {
      const message = error instanceof Error ? error.message : "Email or password is incorrect.";
      setFormError(message);
      push(message, "err");
      setPending(false);
    }
  }

  return (
    <form className="space-y-4 w-full min-w-0" method="post" noValidate onSubmit={handleSubmit}>
      {formError ? (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700"
        >
          {formError}
        </div>
      ) : null}

      <div>
        <label htmlFor="doctor-login-email" className="block text-[13px] font-semibold text-[var(--navy)]">
          Email address <span>*</span>
        </label>
        <input
          id="doctor-login-email"
          name="email"
          type="email"
          required
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            setFormError(null);
            setErrors((prev) => ({ ...prev, email: undefined }));
          }}
          placeholder="doctor@email.com"
          aria-invalid={Boolean(errors.email)}
          aria-describedby={errors.email ? "doctor-login-email-error" : undefined}
          className={`mt-1.5 w-full text-sm ${errors.email ? "border-red-400 focus:border-red-500" : ""}`}
        />
        {errors.email ? (
          <p id="doctor-login-email-error" className="mt-1 text-xs font-medium text-red-600">
            {errors.email}
          </p>
        ) : null}
      </div>

      <div>
        <div className="flex items-center justify-between gap-2">
          <label htmlFor="doctor-login-password" className="block text-[13px] font-semibold text-[var(--navy)]">
            Password <span>*</span>
          </label>
          <Link
            href="/doctors/forgot-password"
            className="text-xs font-semibold text-[#e11d48] hover:underline"
          >
            Forgot Password?
          </Link>
        </div>
        <div className="relative mt-1.5 flex items-center">
          <input
            id="doctor-login-password"
            name="password"
            type={showPassword ? "text" : "password"}
            required
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              setFormError(null);
              setErrors((prev) => ({ ...prev, password: undefined }));
            }}
            placeholder="Enter your password"
            aria-invalid={Boolean(errors.password)}
            aria-describedby={errors.password ? "doctor-login-password-error" : "doctor-login-password-help"}
            className={`has-right-icon w-full text-sm ${errors.password ? "border-red-400 focus:border-red-500" : ""}`}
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
        <p id="doctor-login-password-help" className="mt-1.5 text-xs text-[var(--text-gray)]">
          At least 6 characters, including a number and a special character (!@#$%^&amp;*)
        </p>
        {errors.password ? (
          <p id="doctor-login-password-error" className="mt-1 text-xs font-medium text-red-600">
            {errors.password}
          </p>
        ) : null}
      </div>

      <div className="pt-1">
        <button
          type="submit"
          disabled={pending}
          className="inline-flex w-full min-h-[46px] items-center justify-center rounded-xl bg-[#f43f5e] px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#e11d48] disabled:opacity-60"
        >
          {pending ? "Signing in…" : "Sign In"}
        </button>
      </div>

      <p className="pt-1 text-center text-[13px] text-[var(--text-gray)]">
        New doctor?{" "}
        <Link href="/doctors/register" className="font-semibold text-[#e11d48] hover:underline">
          Create an account
        </Link>
      </p>
    </form>
  );
}
