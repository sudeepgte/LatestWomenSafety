"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Eye, EyeOff, Lock, Mail, Phone, User } from "lucide-react";
import { api } from "@/lib/api-client";
import { resolveDoctorPortalHref } from "@/lib/doctor-profile";
import { dashboardHrefForRole, isSafeInternalPath, type PortalKey } from "@/lib/portal-auth";
import { useToasts } from "@/components/ui/toast";

export function AuthForm({
  mode,
  role,
  portal = "MEMBER",
  next,
  defaultEmail,
}: {
  mode: "login" | "register";
  role?: string;
  portal?: PortalKey;
  next?: string;
  defaultEmail?: string;
}) {
  const router = useRouter();
  const push = useToasts((state) => state.push);
  const [pending, setPending] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [password, setPassword] = useState("");

  return (
    <form
      className="space-y-4"
      method="post"
      onSubmit={async (event) => {
        event.preventDefault();
        if (pending) return;
        const form = new FormData(event.currentTarget);
        setPending(true);
        try {
          if (mode === "register") {
            const rawPhone = String(form.get("phone") || "").trim();
            const phone = rawPhone ? rawPhone.replace(/[\s-]/g, "") : "";
            const result = await api<{ message?: string }>("/api/auth/register", {
              method: "POST",
              body: JSON.stringify({
                name: form.get("name"),
                email: form.get("email"),
                phone,
                password: form.get("password"),
                role: role || "MEMBER",
                acceptTerms: true,
              }),
            });
            push(result.message || "Verification code sent! Please check your email.", "ok");
            const params = new URLSearchParams({ email: String(form.get("email")) });
            router.push(`/verify-otp?${params.toString()}`);
            return;
          }
          const res = await api<{ user?: { role?: string } }>("/api/auth/login", {
            method: "POST",
            headers: { "x-fdf-portal": portal },
            body: JSON.stringify({ email: form.get("email"), password: form.get("password"), portal }),
          });
          const safeNext = isSafeInternalPath(next) ? next : undefined;
          let targetUrl = safeNext || dashboardHrefForRole(res.user?.role || "MEMBER");
          if (!safeNext && res.user?.role === "DOCTOR" && portal === "DOCTOR") {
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
          push(error instanceof Error ? error.message : "Could not continue.", "err");
        } finally {
          setPending(false);
        }
      }}
    >
      {mode === "register" ? (
        <div>
          <label className="block" htmlFor="auth-name">Full Name</label>
          <div className="relative mt-1.5 flex items-center">
            <User className="pointer-events-none absolute left-3.5 h-4 w-4 text-muted z-10" />
            <input id="auth-name" name="name" required autoComplete="name" placeholder="Your full name" className="has-left-icon text-sm" />
          </div>
        </div>
      ) : null}

      <div>
        <label className="block" htmlFor="auth-email">Email Address</label>
        <div className="relative mt-1.5 flex items-center">
          <Mail className="pointer-events-none absolute left-3.5 h-4 w-4 text-muted z-10" />
          <input id="auth-email" name="email" type="email" required autoComplete="email" defaultValue={defaultEmail || ""} placeholder="you@example.com" className="has-left-icon text-sm" />
        </div>
      </div>

      {mode === "register" ? (
        <div>
          <label className="block" htmlFor="auth-phone">
            Phone Number <span className="font-normal text-[#7A6470]">(optional)</span>
          </label>
          <div className="relative mt-1.5 flex items-center">
            <Phone className="pointer-events-none absolute left-3.5 h-4 w-4 text-muted z-10" />
            <input id="auth-phone" name="phone" type="tel" autoComplete="tel" placeholder="+91 98765 43210" className="has-left-icon text-sm" />
          </div>
        </div>
      ) : null}

      <div>
        <div className="flex items-center justify-between">
          <label className="block" htmlFor="auth-password">Password</label>
          {mode === "login" ? (
            <a href="/forgot-password" className="text-xs font-semibold text-[#E4506E] hover:underline">Forgot password?</a>
          ) : null}
        </div>
        <div className="relative mt-1.5 flex items-center">
          <Lock className="pointer-events-none absolute left-3.5 h-4 w-4 text-muted z-10" />
          <input
            id="auth-password"
            name="password"
            type={showPassword ? "text" : "password"}
            required
            minLength={mode === "register" ? 10 : 1}
            autoComplete={mode === "register" ? "new-password" : "current-password"}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder={mode === "register" ? "At least 10 characters" : "Enter your password"}
            className="has-left-icon has-right-icon text-sm"
          />
          <button
            type="button"
            className="absolute right-3.5 z-10 p-1 text-[#7A6470]"
            onClick={() => setShowPassword((v) => !v)}
            aria-label={showPassword ? "Hide password" : "Show password"}
          >
            {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>
        {mode === "register" ? (
          <div className="fh-auth-help" aria-live="polite">
            <span data-met={password.length >= 10 ? "true" : "false"}>{password.length >= 10 ? "✓" : "•"} At least 10 characters</span>
            <span>
              By creating an account you agree to the <Link href="/terms">Terms of Service</Link> and <Link href="/privacy">Privacy Policy</Link>.
            </span>
          </div>
        ) : null}
      </div>

      <div className="pt-2">
        <button className="fh-auth-submit" disabled={pending} type="submit">
          {pending ? "Please wait…" : mode === "login" ? "Sign In" : "Create Account"}
        </button>
      </div>
    </form>
  );
}
