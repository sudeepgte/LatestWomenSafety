"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { AlertTriangle, CheckCircle2, Clock3, Eye, EyeOff, XCircle } from "lucide-react";
import { api } from "@/lib/api-client";
import { useToasts } from "@/components/ui/toast";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type AuthMeResponse = {
  user?: { role?: string };
  verification?: { status?: string; reviewNote?: string | null } | null;
  entrepreneurProfileComplete?: boolean;
};

type LoginPopupState = {
  title: string;
  message: string;
  buttonLabel: string;
  targetHref: string;
  tone: "incomplete" | "pending" | "approved" | "rejected";
} | null;

export function EntrepreneurLoginForm({ defaultEmail = "" }: { defaultEmail?: string }) {
  const router = useRouter();
  const push = useToasts((state) => state.push);

  const [email, setEmail] = useState(defaultEmail);
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [pending, setPending] = useState(false);
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [popup, setPopup] = useState<LoginPopupState>(null);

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
        headers: { "x-fdf-portal": "ENTREPRENEUR" },
        body: JSON.stringify({ email: trimmedEmail, password, portal: "ENTREPRENEUR" }),
      });

      const role = res.user?.role;
      if (role === "ENTREPRENEUR") {
        const me = await api<AuthMeResponse>("/api/auth/me");
        const status = me.verification?.status || "INCOMPLETE";

        if (status === "APPROVED") {
          setPopup({
            title: "Profile Approved!",
            message: "Your entrepreneur profile has been verified successfully. You can now access your dashboard features.",
            buttonLabel: "Go to Dashboard",
            targetHref: "/entrepreneur/dashboard",
            tone: "approved",
          });
        } else if (status === "PENDING_REVIEW") {
          setPopup({
            title: "Profile Under Review",
            message: "Your profile has been submitted successfully and is waiting for admin verification.",
            buttonLabel: "View Submission Status",
            targetHref: "/entrepreneur/profile-completion",
            tone: "pending",
          });
        } else if (status === "REJECTED" || status === "CHANGES_REQUESTED") {
          setPopup({
            title: "Profile Requires Changes",
            message: "Your profile needs some updates. Please review the admin feedback and resubmit it for verification.",
            buttonLabel: "Update Profile",
            targetHref: "/entrepreneur/profile-completion",
            tone: "rejected",
          });
        } else {
          setPopup({
            title: "Complete Your Entrepreneur Profile",
            message: "Your account is successfully logged in. Please complete your business profile to continue.",
            buttonLabel: "Complete Profile",
            targetHref: "/entrepreneur/profile-completion",
            tone: "incomplete",
          });
        }
        setPending(false);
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
    <>
      <form className="space-y-4 w-full min-w-0" noValidate onSubmit={handleSubmit}>
        {formError ? (
          <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
            {formError}
          </div>
        ) : null}

        <div>
          <label htmlFor="ent-login-email" className="block text-[13px] font-semibold text-[#172033]">
            Email Address <span className="text-[#DC2626]">*</span>
          </label>
          <input
            id="ent-login-email"
            name="email"
            type="email"
            required
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              setFormError(null);
              setErrors((prev) => ({ ...prev, email: undefined }));
            }}
            placeholder="founder@venture.com"
            className="mt-1.5 h-11 w-full rounded-xl border border-[#E8EAF0] bg-white px-3.5 text-sm text-[#172033] focus:border-[#E91E63] focus:outline-none focus:ring-2 focus:ring-[#E91E63]/15"
          />
          {errors.email ? <p className="mt-1 text-xs font-medium text-[#DC2626]">{errors.email}</p> : null}
        </div>

        <div>
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="ent-login-password" className="block text-[13px] font-semibold text-[#172033]">
              Password <span className="text-[#DC2626]">*</span>
            </label>
            <Link
              href="/forgot-password?redirect=/entrepreneur/login"
              className="text-xs font-semibold text-[#E91E63] hover:underline"
            >
              Forgot Password?
            </Link>
          </div>
          <div className="relative mt-1.5">
            <input
              id="ent-login-password"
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
              className="h-11 w-full rounded-xl border border-[#E8EAF0] bg-white px-3.5 pr-10 text-sm text-[#172033] focus:border-[#E91E63] focus:outline-none focus:ring-2 focus:ring-[#E91E63]/15"
            />
            <button
              type="button"
              onClick={() => setShowPassword((s) => !s)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#172033]"
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          {errors.password ? <p className="mt-1 text-xs font-medium text-[#DC2626]">{errors.password}</p> : null}
        </div>

        <button
          type="submit"
          disabled={pending}
          className="inline-flex h-11 w-full items-center justify-center rounded-xl bg-[#E91E63] px-5 text-sm font-semibold text-white shadow-xs transition hover:bg-[#d81b60] disabled:opacity-60"
        >
          {pending ? "Signing In..." : "Sign In"}
        </button>

        <p className="text-center text-xs text-[#64748B]">
          New Entrepreneur?{" "}
          <Link href="/entrepreneur/register" className="font-semibold text-[#E91E63] hover:underline">
            Register here.
          </Link>
        </p>
      </form>

      {/* Post-login Status Popup */}
      {popup ? (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0f172a]/50 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-md rounded-2xl border border-[#E8EAF0] bg-white p-6 text-center shadow-xl space-y-4">
            <div
              className={`mx-auto flex h-12 w-12 items-center justify-center rounded-full ${
                popup.tone === "approved"
                  ? "bg-emerald-50 text-[#16A36A]"
                  : popup.tone === "pending"
                    ? "bg-amber-50 text-[#F59E0B]"
                    : popup.tone === "rejected"
                      ? "bg-rose-50 text-[#DC2626]"
                      : "bg-[#FFF1F5] text-[#E91E63]"
              }`}
            >
              {popup.tone === "approved" ? (
                <CheckCircle2 className="h-6 w-6" />
              ) : popup.tone === "pending" ? (
                <Clock3 className="h-6 w-6" />
              ) : popup.tone === "rejected" ? (
                <XCircle className="h-6 w-6" />
              ) : (
                <AlertTriangle className="h-6 w-6" />
              )}
            </div>
            <div>
              <h2 className="text-lg font-bold text-[#172033]">{popup.title}</h2>
              <p className="mt-1.5 text-xs leading-relaxed text-[#64748B]">{popup.message}</p>
            </div>
            <button
              type="button"
              onClick={() => {
                router.push(popup.targetHref);
                router.refresh();
              }}
              className="inline-flex h-10 w-full items-center justify-center rounded-xl bg-[#E91E63] px-5 text-xs font-semibold text-white hover:bg-[#d81b60]"
            >
              {popup.buttonLabel}
            </button>
          </div>
        </div>
      ) : null}
    </>
  );
}
