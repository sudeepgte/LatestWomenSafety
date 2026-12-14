"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { api } from "@/lib/api-client";
import { useToasts } from "@/components/ui/toast";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type AuthMeResponse = {
  user?: { role?: string };
  verification?: { status?: string } | null;
  eventHostProfileComplete?: boolean;
};

export function EventHostLoginForm({ defaultEmail = "" }: { defaultEmail?: string }) {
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

    if (!trimmedEmail) nextErrors.email = "Email address is required.";
    else if (!EMAIL_REGEX.test(trimmedEmail)) nextErrors.email = "Enter a valid email address.";

    if (!password) nextErrors.password = "Password is required.";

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
        headers: { "x-fdf-portal": "EVENTS" },
        body: JSON.stringify({ email: trimmedEmail, password, portal: "EVENTS" }),
      });

      const role = res.user?.role;
      if (role === "EVENT_HOST") {
        let target = "/women-events/organizer/profile-completion";
        try {
          const me = await api<AuthMeResponse>("/api/auth/me");
          const status = me.verification?.status;
          if (!me.eventHostProfileComplete && (status === "INCOMPLETE" || status === "DRAFT" || !status)) {
            target = "/women-events/organizer/profile-completion";
          } else {
            target = "/women-events/organizer/dashboard";
          }
        } catch {
          target = "/women-events/organizer/profile-completion";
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
    <form className="space-y-4 w-full min-w-0" noValidate onSubmit={handleSubmit}>
      {formError ? (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
          {formError}
        </div>
      ) : null}

      <div>
        <label htmlFor="host-login-email" className="block text-[13px] font-semibold text-[var(--navy)]">
          Email Address <span className="text-red-500">*</span>
        </label>
        <input
          id="host-login-email"
          name="email"
          type="email"
          required
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            setFormError(null);
            setErrors((prev) => ({ ...prev, email: undefined }));
          }}
          placeholder="organizer@organization.org"
          className="mt-1.5 w-full text-sm"
        />
        {errors.email ? <p className="mt-1 text-xs font-medium text-red-600">{errors.email}</p> : null}
      </div>

      <div>
        <div className="flex items-center justify-between gap-2">
          <label htmlFor="host-login-password" className="block text-[13px] font-semibold text-[var(--navy)]">
            Password <span className="text-red-500">*</span>
          </label>
          <Link href="/forgot-password?redirect=/women-events/host/login" className="text-xs font-semibold text-[#e11d48] hover:underline">
            Forgot Password?
          </Link>
        </div>
        <div className="relative mt-1.5 flex items-center">
          <input
            id="host-login-password"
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
            className="w-full pr-10 text-sm"
          />
          <button
            type="button"
            onClick={() => setShowPassword((v) => !v)}
            className="absolute right-3 text-muted hover:text-[var(--navy)]"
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
        className="w-full rounded-xl bg-[var(--primary-button)] px-5 py-3 text-sm font-bold text-white shadow-sm hover:bg-[var(--primary-button-hover)] disabled:opacity-60 transition"
      >
        {pending ? "Signing In..." : "Sign In"}
      </button>
    </form>
  );
}
