"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Eye, EyeOff, Lock, Mail, Phone, User } from "lucide-react";
import { api } from "@/lib/api-client";
import { resolveDoctorPortalHref } from "@/lib/doctor-profile";
import { useToasts } from "@/components/ui/toast";

export function AuthForm({
  mode,
  role,
  next,
  defaultEmail,
}: {
  mode: "login" | "register";
  role?: string;
  next?: string;
  defaultEmail?: string;
}) {
  const router = useRouter();
  const push = useToasts((state) => state.push);
  const [pending, setPending] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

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
            const result = await api<{ devOtp?: string; message?: string }>("/api/auth/register", {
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
            push(result.message || "Registration successful! Please verify your email.", "ok");
            const params = new URLSearchParams({ email: String(form.get("email")) });
            if (result.devOtp) params.set("devOtp", result.devOtp);
            router.push(`/verify-otp?${params.toString()}`);
            return;
          }
          const res = await api<{ user?: { role?: string } }>("/api/auth/login", {
            method: "POST",
            body: JSON.stringify({ email: form.get("email"), password: form.get("password") }),
          });
          let targetUrl = next || (res.user?.role === "ADMIN" || res.user?.role === "SUPER_ADMIN" ? "/admin/dashboard" : "/dashboard");
          if (!next && res.user?.role === "DOCTOR") {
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
          <label className="block text-xs font-bold text-[var(--navy)] uppercase tracking-wider">
            Full Name
          </label>
          <div className="relative mt-1.5 flex items-center">
            <User className="pointer-events-none absolute left-3.5 h-4 w-4 text-muted z-10" />
            <input
              name="name"
              required
              placeholder={role === "DOCTOR" ? "Dr. Priya Sharma" : "Jane Doe"}
              className="has-left-icon text-sm"
            />
          </div>
        </div>
      ) : null}

      <div>
        <label className="block text-xs font-bold text-[var(--navy)] uppercase tracking-wider">
          Email Address
        </label>
        <div className="relative mt-1.5 flex items-center">
          <Mail className="pointer-events-none absolute left-3.5 h-4 w-4 text-muted z-10" />
          <input
            name="email"
            type="email"
            required
            defaultValue={defaultEmail || ""}
            placeholder="you@example.com"
            className="has-left-icon text-sm"
          />
        </div>
      </div>

      {mode === "register" ? (
        <div>
          <label className="block text-xs font-bold text-[var(--navy)] uppercase tracking-wider">
            Phone Number <span className="text-[11px] font-normal lowercase text-muted">(optional)</span>
          </label>
          <div className="relative mt-1.5 flex items-center">
            <Phone className="pointer-events-none absolute left-3.5 h-4 w-4 text-muted z-10" />
            <input
              name="phone"
              type="tel"
              placeholder="+91 98765 43210"
              className="has-left-icon text-sm"
            />
          </div>
        </div>
      ) : null}

      <div>
        <div className="flex items-center justify-between">
          <label className="block text-xs font-bold text-[var(--navy)] uppercase tracking-wider">
            Password
          </label>
          {mode === "login" ? (
            <a href="/forgot-password" className="text-xs font-semibold text-[var(--primary-button)] hover:underline">
              Forgot password?
            </a>
          ) : null}
        </div>
        <div className="relative mt-1.5 flex items-center">
          <Lock className="pointer-events-none absolute left-3.5 h-4 w-4 text-muted z-10" />
          <input
            name="password"
            type={showPassword ? "text" : "password"}
            required
            minLength={mode === "register" ? 10 : 1}
            placeholder={mode === "register" ? "Minimum 10 characters" : "Enter your password"}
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

      <div className="flex items-center gap-2 pt-1">
        <input
          name="show"
          id="show-password-check"
          type="checkbox"
          className="h-4 w-4 rounded border-line text-[var(--primary-button)]"
          checked={showPassword}
          onChange={(event) => setShowPassword(event.target.checked)}
        />
        <label htmlFor="show-password-check" className="text-xs font-medium text-[var(--text-gray)] cursor-pointer">
          Show password
        </label>
      </div>

      {mode === "register" ? (
        <div className="rounded-xl bg-[#f8fafc] border border-line p-3 text-xs text-[var(--text-gray)]">
          <p className="font-semibold text-[var(--navy)]">Password standard</p>
          <p className="mt-0.5">Use 10+ characters with uppercase, lowercase, and a number. By registering, you agree to Fight D Fear terms.</p>
        </div>
      ) : null}

      <div className="pt-2">
        <button
          className="bg-brand w-full justify-center min-h-[44px] text-sm font-bold shadow-sm"
          disabled={pending}
          type="submit"
        >
          {pending ? "Authenticating…" : mode === "login" ? "Sign In to Workspace" : "Complete Registration"}
        </button>
      </div>
    </form>
  );
}
