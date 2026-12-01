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
};

type LoginPopupState = {
  title: string;
  message: string;
  buttonLabel: string;
  targetHref: string;
  tone: "incomplete" | "pending" | "approved" | "rejected";
} | null;

export function InvestorLoginForm({ defaultEmail = "" }: { defaultEmail?: string }) {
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
        body: JSON.stringify({ email: trimmedEmail, password }),
      });

      const role = res.user?.role;
      if (role === "INVESTOR") {
        const me = await api<AuthMeResponse>("/api/auth/me");
        const status = me.verification?.status || "INCOMPLETE";

        if (status === "APPROVED") {
          setPopup({
            title: "Investor Profile Approved!",
            message: "Your investor profile is verified. Explore approved women-led proposals and manage your investments.",
            buttonLabel: "Go to Investor Dashboard",
            targetHref: "/investor/dashboard",
            tone: "approved",
          });
        } else if (status === "PENDING_REVIEW") {
          setPopup({
            title: "Profile Under Admin Review",
            message: "Your investor profile has been submitted and is waiting for admin verification.",
            buttonLabel: "View Verification Status",
            targetHref: "/investor/complete-profile",
            tone: "pending",
          });
        } else if (status === "REJECTED" || status === "CHANGES_REQUESTED") {
          setPopup({
            title: "Profile Requires Corrections",
            message: "Admin requested updates to your investor profile. Please review feedback and resubmit.",
            buttonLabel: "Update Investor Profile",
            targetHref: "/investor/complete-profile",
            tone: "rejected",
          });
        } else {
          setPopup({
            title: "Complete Your Investor Profile",
            message: "Sign in successful. Complete your 6-step investor profile to unlock Explore Opportunities.",
            buttonLabel: "Complete Profile",
            targetHref: "/investor/complete-profile",
            tone: "incomplete",
          });
        }
        setPending(false);
        return;
      }

      const fallback = role === "ADMIN" || role === "SUPER_ADMIN" ? "/admin/dashboard" : "/entrepreneur/dashboard";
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
      <form onSubmit={handleSubmit} className="space-y-4">
        {formError && (
          <div className="rounded-xl border border-[#fecaca] bg-[#fef2f2] px-4 py-3 text-xs font-medium text-[#DC2626]">
            {formError}
          </div>
        )}

        <div>
          <label className="mb-1 block text-xs font-semibold text-[#172033]">Email Address *</label>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="investor@company.com"
            className="w-full rounded-xl border border-[#E8EAF0] px-3.5 py-2.5 text-sm"
          />
          {errors.email && <p className="mt-1 text-xs text-[#DC2626]">{errors.email}</p>}
        </div>

        <div>
          <div className="mb-1 flex items-center justify-between">
            <label className="text-xs font-semibold text-[#172033]">Password *</label>
            <Link href="/forgot-password" className="text-xs font-semibold text-[#E91E63] hover:underline">
              Forgot Password?
            </Link>
          </div>
          <div className="relative">
            <input
              type={showPassword ? "text" : "password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              className="w-full rounded-xl border border-[#E8EAF0] px-3.5 py-2.5 pr-10 text-sm"
            />
            <button
              type="button"
              onClick={() => setShowPassword((p) => !p)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-[#64748B]"
              aria-label="Toggle password"
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          {errors.password && <p className="mt-1 text-xs text-[#DC2626]">{errors.password}</p>}
        </div>

        <button
          type="submit"
          disabled={pending}
          className="w-full rounded-full bg-[#E91E63] px-5 py-3 text-sm font-semibold text-white shadow-sm hover:bg-[#d81b60] disabled:opacity-50"
        >
          {pending ? "Signing In..." : "Sign In"}
        </button>

        <p className="text-center text-xs text-[#64748B]">
          New to Fight D Fear Investor Portal?{" "}
          <Link href="/investor/register" className="font-semibold text-[#E91E63] hover:underline">
            Register as Investor
          </Link>
        </p>
      </form>

      {popup && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-2xl border border-[#E8EAF0] bg-white p-6 text-center shadow-xl">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#FFF1F5]">
              {popup.tone === "approved" && <CheckCircle2 className="h-6 w-6 text-[#16A36A]" />}
              {popup.tone === "pending" && <Clock3 className="h-6 w-6 text-[#F59E0B]" />}
              {popup.tone === "rejected" && <XCircle className="h-6 w-6 text-[#DC2626]" />}
              {popup.tone === "incomplete" && <AlertTriangle className="h-6 w-6 text-[#E91E63]" />}
            </div>
            <h3 className="mt-3 text-lg font-bold text-[#172033]">{popup.title}</h3>
            <p className="mt-1.5 text-sm text-[#64748B]">{popup.message}</p>
            <button
              type="button"
              onClick={() => {
                router.push(popup.targetHref);
                router.refresh();
              }}
              className="mt-5 w-full rounded-full bg-[#E91E63] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#d81b60]"
            >
              {popup.buttonLabel}
            </button>
          </div>
        </div>
      )}
    </>
  );
}
