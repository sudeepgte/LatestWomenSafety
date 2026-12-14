"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Building2, CheckCircle2, Eye, EyeOff, Loader2, Mail, ShieldCheck, Sparkles, UserCheck } from "lucide-react";
import { api } from "@/lib/api-client";
import { BrandLogo } from "@/components/common/brand-logo";
import { Field, SuccessDialog } from "@/components/glow/glow-ui";

const NAME_RE = /^[\p{L}\s.'-]+$/u;

function strength(password: string) {
  let score = 0;
  if (password.length >= 6) score += 1;
  if (/\d/.test(password)) score += 1;
  if (/[!@#$%^&*]/.test(password)) score += 1;
  if (password.length >= 10 && /[A-Z]/.test(password) && /[a-z]/.test(password)) score += 1;
  const labels = ["", "Weak", "Fair", "Good", "Strong"];
  return { score, label: labels[score] || "Weak" };
}

export function GlowRegisterForm() {
  const [providerType, setProviderType] = useState<"SALON" | "INDEPENDENT">("SALON");
  const [values, setValues] = useState({ salonName: "", name: "", email: "", phone: "", password: "", confirmPassword: "" });
  const [terms, setTerms] = useState(false);
  const [privacy, setPrivacy] = useState(false);
  const [show, setShow] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [otp, setOtp] = useState("");
  const [verified, setVerified] = useState(false);
  const [token, setToken] = useState("");
  const [verifiedEmail, setVerifiedEmail] = useState("");
  const [cooldown, setCooldown] = useState(0);
  const [expires, setExpires] = useState(0);
  const [pending, setPending] = useState(false);
  const [otpBusy, setOtpBusy] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [success, setSuccess] = useState<null | { name: string; email: string; phone: string; salonName: string; providerType: string }>(null);
  const router = useRouter();
  const pass = strength(values.password);

  useEffect(() => {
    if (!cooldown && !expires) return;
    const timer = window.setInterval(() => {
      setCooldown((value) => Math.max(0, value - 1));
      setExpires((value) => Math.max(0, value - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldown, expires]);

  function set<K extends keyof typeof values>(key: K, value: string) {
    setValues((current) => ({ ...current, [key]: value }));
    setFieldErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
    if (key === "email" && value.trim().toLowerCase() !== verifiedEmail) {
      setVerified(false);
      setToken("");
      setCooldown(0);
    }
  }

  async function sendOtp() {
    setError("");
    const email = values.email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setFieldErrors((prev) => ({ ...prev, email: "Enter a valid email address." }));
      return;
    }
    setOtpBusy(true);
    try {
      const result = await api<{ cooldownSeconds: number; expiresInSeconds: number }>("/api/auth/glow-otp/request", {
        method: "POST",
        body: JSON.stringify({ email }),
      });
      setCooldown(result.cooldownSeconds);
      setExpires(result.expiresInSeconds);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send the OTP.");
      setFieldErrors((prev) => ({ ...prev, email: err instanceof Error ? err.message : "Could not send the OTP." }));
    } finally {
      setOtpBusy(false);
    }
  }

  async function verifyOtp() {
    setOtpBusy(true);
    setError("");
    try {
      const result = await api<{ emailVerificationToken: string; email: string }>("/api/auth/glow-otp/verify", {
        method: "POST",
        body: JSON.stringify({ email: values.email.trim().toLowerCase(), code: otp }),
      });
      setVerified(true);
      setToken(result.emailVerificationToken);
      setVerifiedEmail(result.email);
    } catch (err) {
      setError(err instanceof Error ? err.message : "OTP verification failed.");
    } finally {
      setOtpBusy(false);
    }
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const errors: Record<string, string> = {};
    if (providerType === "SALON" && values.salonName.trim().length < 2) errors.salonName = "Enter the salon or business name.";
    if (!NAME_RE.test(values.name.trim())) errors.name = "Enter a valid professional name.";
    if (!/^[6-9]\d{9}$/.test(values.phone)) errors.phone = "Enter a valid 10-digit Indian mobile number.";
    if (values.password.length < 6 || !/\d/.test(values.password) || !/[!@#$%^&*]/.test(values.password)) {
      errors.password = "Use at least 6 characters with a number and a special character.";
    }
    if (values.confirmPassword !== values.password) errors.confirmPassword = "Passwords do not match.";
    if (!verified) errors.email = "Verify the email address before creating the account.";
    if (!terms) errors.terms = "Accept the Terms & Conditions.";
    if (!privacy) errors.privacy = "Accept the Privacy Policy.";
    setFieldErrors(errors);
    if (Object.keys(errors).length) return;
    setPending(true);
    try {
      const result = await api<{ name: string; email: string; phone: string; salonName: string; providerType: string }>("/api/auth/glow/register", {
        method: "POST",
        body: JSON.stringify({
          providerType,
          salonName: values.salonName,
          name: values.name.trim(),
          email: values.email.trim().toLowerCase(),
          phone: values.phone,
          password: values.password,
          confirmPassword: values.confirmPassword,
          emailVerificationToken: token,
          acceptTerms: true,
          acceptPrivacy: true,
        }),
      });
      setSuccess(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Registration could not be completed.");
    } finally {
      setPending(false);
    }
  }

  const match = useMemo(() => values.confirmPassword.length > 0 && values.confirmPassword === values.password, [values]);

  return (
    <div className="space-y-5">
      <div className="rounded-3xl border border-[#fecdd3] bg-gradient-to-br from-[#fff1f2] via-white to-[#f5f0fa]/50 p-6 text-center shadow-xs">
        <div className="mb-3 flex justify-center">
          <BrandLogo variant="horizontal" />
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#ffe4e6] px-3 py-1 text-[11px] font-bold tracking-[0.14em] text-[#581c47] uppercase">
          <Sparkles className="h-3.5 w-3.5 text-[#f43f5e]" />
          Glow Space Partner Onboarding
        </span>
        <h1 className="mt-3 text-2xl font-black tracking-tight text-[#0f172a] sm:text-3xl">Professional Registration</h1>
        <p className="mx-auto mt-1.5 max-w-md text-sm text-[#475569]">
          Join Fight D Fear&apos;s verified beauty, salon &amp; wellness marketplace. Verify your email with OTP to get started.
        </p>
      </div>

      <div className="rounded-3xl border border-[#e2e8f0] bg-white p-5 shadow-sm sm:p-8">
        <form className="space-y-4" noValidate onSubmit={(event) => void submit(event)}>
          <div>
            <p className="text-xs font-bold text-[#0f172a]">Choose Account Type <span className="text-[#f43f5e]">*</span></p>
            <div className="mt-2 grid gap-2.5 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => setProviderType("SALON")}
                className={`flex items-start gap-3 rounded-2xl border p-3.5 text-left transition ${
                  providerType === "SALON"
                    ? "border-[#f43f5e] bg-[#fff1f2] ring-1 ring-[#fecdd3]"
                    : "border-[#e2e8f0] bg-white hover:border-[#fecdd3]"
                }`}
              >
                <div className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl ${providerType === "SALON" ? "bg-[#f43f5e] text-white" : "bg-[#f8fafc] text-[#64748b]"}`}>
                  <Building2 className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-xs font-extrabold text-[#0f172a]">Salon / Studio</p>
                  <p className="mt-0.5 text-[11px] text-[#64748b]">Multi-stylist venue, staff roster &amp; packages</p>
                </div>
              </button>
              <button
                type="button"
                onClick={() => setProviderType("INDEPENDENT")}
                className={`flex items-start gap-3 rounded-2xl border p-3.5 text-left transition ${
                  providerType === "INDEPENDENT"
                    ? "border-[#581c47] bg-[#f5f0fa] ring-1 ring-[#581c47]/30"
                    : "border-[#e2e8f0] bg-white hover:border-[#fecdd3]"
                }`}
              >
                <div className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl ${providerType === "INDEPENDENT" ? "bg-[#581c47] text-white" : "bg-[#f8fafc] text-[#64748b]"}`}>
                  <UserCheck className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-xs font-extrabold text-[#0f172a]">Independent Stylist</p>
                  <p className="mt-0.5 text-[11px] text-[#64748b]">Solo artist offering studio or at-home visits</p>
                </div>
              </button>
            </div>
          </div>

          {providerType === "SALON" ? (
            <Field label="Salon / Studio Name" required error={fieldErrors.salonName}>
              <input
                name="salonName"
                value={values.salonName}
                onChange={(event) => set("salonName", event.target.value)}
                placeholder="e.g. Rose Atelier Beauty Studio"
                className="w-full rounded-xl border border-[#e2e8f0] px-3 py-2.5 text-sm"
              />
            </Field>
          ) : null}

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={providerType === "SALON" ? "Owner Full Name" : "Professional Name"} required error={fieldErrors.name}>
              <input
                name="name"
                value={values.name}
                onChange={(event) => set("name", event.target.value)}
                placeholder="e.g. Riya Sharma"
                className="w-full rounded-xl border border-[#e2e8f0] px-3 py-2.5 text-sm"
              />
            </Field>

            <Field label="Mobile Number" required hint="10-digit Indian mobile number" error={fieldErrors.phone}>
              <input
                name="phone"
                type="tel"
                value={values.phone}
                onChange={(event) => set("phone", event.target.value.replace(/\D/g, "").slice(0, 10))}
                placeholder="9876543210"
                className="w-full rounded-xl border border-[#e2e8f0] px-3 py-2.5 text-sm"
              />
            </Field>
          </div>

          <div className="min-w-0 text-sm">
            <label htmlFor="glow-register-email" className="block text-xs font-bold tracking-wide text-[#0f172a]">
              Business Email Address <span className="text-[#f43f5e]">*</span>
            </label>
            <div className="mt-1.5 flex flex-col gap-2 sm:flex-row sm:items-stretch">
              <div className="relative flex-1 min-w-0">
                <Mail className="pointer-events-none absolute top-3 left-3 h-4 w-4 text-[#94a3b8]" />
                <input
                  id="glow-register-email"
                  name="email"
                  type="email"
                  value={values.email}
                  onChange={(event) => set("email", event.target.value)}
                  placeholder="studio@example.com"
                  className="has-left-icon w-full rounded-xl border border-[#e2e8f0] py-2.5 pr-3 pl-9 text-sm"
                />
              </div>
              <button
                type="button"
                disabled={otpBusy || cooldown > 0 || verified}
                onClick={() => void sendOtp()}
                className="shrink-0 rounded-xl border border-[#fecdd3] bg-[#fff1f2] px-4 py-2.5 text-xs font-bold text-[#e11d48] transition hover:bg-[#ffe4e6] disabled:opacity-60"
              >
                {verified ? "✓ Verified" : otpBusy ? "Sending…" : cooldown > 0 ? `Resend (${cooldown}s)` : "Send Email OTP"}
              </button>
            </div>
            {fieldErrors.email ? (
              <span role="alert" className="mt-1 block text-xs font-medium text-[#dc2626]">
                {fieldErrors.email}
              </span>
            ) : (
              <span className="mt-1 block text-xs text-[#64748b]">
                {verified ? "Email verified and locked for registration." : "Click Send Email OTP and enter the 6-digit verification code."}
              </span>
            )}
          </div>

          {!verified && expires > 0 ? (
            <div className="rounded-2xl border border-[#fecdd3] bg-[#fff1f2]/60 p-4 space-y-2">
              <p className="text-xs font-semibold text-[#9f1239]">
                Enter the 6-digit OTP sent to your email (expires in {Math.ceil(expires / 60)} min).
              </p>
              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  value={otp}
                  onChange={(event) => setOtp(event.target.value.replace(/\D/g, "").slice(0, 6))}
                  placeholder="6-digit OTP"
                  inputMode="numeric"
                  className="flex-1 rounded-xl border border-[#e2e8f0] bg-white px-3 py-2 text-sm tracking-widest"
                />
                <button
                  type="button"
                  disabled={otpBusy || otp.length < 6}
                  onClick={() => void verifyOtp()}
                  className="rounded-xl bg-[#0f172a] px-4 py-2 text-xs font-bold text-white transition hover:bg-slate-800 disabled:opacity-60"
                >
                  Verify OTP
                </button>
              </div>
            </div>
          ) : null}

          {verified ? (
            <p className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-bold text-[#059669]">
              <CheckCircle2 className="h-3.5 w-3.5" /> Email verified
            </p>
          ) : null}

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Password" required hint="Min 6 chars with number & special char" error={fieldErrors.password}>
              <div className="relative">
                <input
                  name="password"
                  type={show ? "text" : "password"}
                  value={values.password}
                  onChange={(event) => set("password", event.target.value)}
                  placeholder="Create password"
                  className="has-right-icon w-full rounded-xl border border-[#e2e8f0] py-2.5 pr-10 pl-3 text-sm"
                />
                <button
                  type="button"
                  onClick={() => setShow((value) => !value)}
                  className="absolute top-3 right-3 text-[#64748b] hover:text-[#0f172a]"
                  aria-label="Show or hide password"
                >
                  {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {values.password ? (
                <div className="mt-2">
                  <div className="grid grid-cols-4 gap-1">
                    {[1, 2, 3, 4].map((step) => (
                      <span
                        key={step}
                        className={`h-1.5 rounded-full transition-colors ${
                          pass.score >= step
                            ? pass.score <= 1
                              ? "bg-red-500"
                              : pass.score === 2
                                ? "bg-amber-500"
                                : "bg-[#059669]"
                            : "bg-[#e2e8f0]"
                        }`}
                      />
                    ))}
                  </div>
                  <p className="mt-1 text-[11px] font-semibold text-[#64748b]">Strength: {pass.label}</p>
                </div>
              ) : null}
            </Field>

            <Field
              label="Confirm Password"
              required
              hint={match ? "✓ Passwords match" : undefined}
              error={fieldErrors.confirmPassword}
            >
              <div className="relative">
                <input
                  name="confirmPassword"
                  type={showConfirm ? "text" : "password"}
                  value={values.confirmPassword}
                  onChange={(event) => set("confirmPassword", event.target.value)}
                  placeholder="Repeat password"
                  className="has-right-icon w-full rounded-xl border border-[#e2e8f0] py-2.5 pr-10 pl-3 text-sm"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirm((v) => !v)}
                  className="absolute top-3 right-3 text-[#64748b] hover:text-[#0f172a]"
                  aria-label="Show or hide confirm password"
                >
                  {showConfirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </Field>
          </div>

          <div className="space-y-2 rounded-2xl border border-[#e2e8f0] bg-[#f8fafc] p-3.5 text-xs text-[#334155]">
            <label className="flex items-start gap-2.5">
              <input
                type="checkbox"
                checked={terms}
                onChange={(event) => {
                  setTerms(event.target.checked);
                  setFieldErrors((p) => ({ ...p, terms: "" }));
                }}
                className="mt-0.5 h-4 w-4 accent-[#f43f5e]"
              />
              <span>
                I accept the{" "}
                <Link href="/terms" className="font-bold text-[#e11d48] underline">
                  Terms &amp; Conditions
                </Link>
              </span>
            </label>
            {fieldErrors.terms ? <p className="text-xs font-medium text-[#dc2626]">{fieldErrors.terms}</p> : null}

            <label className="flex items-start gap-2.5">
              <input
                type="checkbox"
                checked={privacy}
                onChange={(event) => {
                  setPrivacy(event.target.checked);
                  setFieldErrors((p) => ({ ...p, privacy: "" }));
                }}
                className="mt-0.5 h-4 w-4 accent-[#f43f5e]"
              />
              <span>
                I accept the{" "}
                <Link href="/privacy" className="font-bold text-[#e11d48] underline">
                  Privacy Policy
                </Link>
              </span>
            </label>
            {fieldErrors.privacy ? <p className="text-xs font-medium text-[#dc2626]">{fieldErrors.privacy}</p> : null}
          </div>

          {error ? <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm font-medium text-[#dc2626]">{error}</p> : null}

          <button
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#f43f5e] px-4 py-3 text-sm font-bold text-white shadow-xs transition hover:bg-[#e11d48] disabled:opacity-60"
            disabled={pending}
            type="submit"
          >
            {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
            {pending ? "Creating Account…" : "Create Glow Space Account"}
          </button>
        </form>

        <p className="mt-5 text-center text-sm text-[#64748b]">
          Already registered?{" "}
          <Link className="font-bold text-[#e11d48] hover:underline" href="/salons/login">
            Sign In
          </Link>
        </p>
      </div>

      <SuccessDialog
        open={Boolean(success)}
        title="Registration Successful!"
        action="Continue to Login"
        secondaryAction="Back to Home"
        onAction={() => router.push("/salons/login")}
        onSecondary={() => router.push("/")}
        body={
          success ? (
            <div className="mt-2 space-y-1.5 rounded-2xl border border-[#e2e8f0] bg-[#f8fafc] p-4 text-left text-xs">
              <p><strong>Account Type:</strong> {success.providerType === "INDEPENDENT" ? "Independent Stylist" : "Salon / Studio"}</p>
              <p><strong>Name:</strong> {success.name}</p>
              {success.providerType === "SALON" ? <p><strong>Salon:</strong> {success.salonName}</p> : null}
              <p><strong>Email:</strong> {success.email}</p>
              <p><strong>Mobile:</strong> {success.phone}</p>
              <p className="pt-1 font-bold text-[#d97706]">Status: Professional Profile Pending Completion</p>
            </div>
          ) : null
        }
      />
    </div>
  );
}

export function GlowLoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState<{ name: string; href: string } | null>(null);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    if (!email.trim() || !password) {
      setError("Please enter your registered email and password.");
      return;
    }
    setPending(true);
    try {
      const login = await api<{ user?: { role?: string; name?: string } }>("/api/auth/login", {
        method: "POST",
        headers: { "x-fdf-portal": "SALON" },
        body: JSON.stringify({ email: email.trim(), password, portal: "SALON" }),
      });
      if (login.user?.role && !["SALON_OWNER", "STYLIST"].includes(login.user.role)) {
        setError("This portal is for Glow Space salon owners and independent stylists.");
        setPending(false);
        return;
      }
      if (login.user?.role === "ADMIN" || login.user?.role === "SUPER_ADMIN") {
        setSuccess({ name: login.user.name || "Administrator", href: "/admin/dashboard" });
        return;
      }
      const gate = await api<{ href: string; name: string }>("/api/glow/provider/gate");
      setSuccess({ name: gate.name, href: gate.href });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Email or password is incorrect.");
      setPending(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="rounded-3xl border border-[#fecdd3] bg-gradient-to-br from-[#fff1f2] via-white to-[#f5f0fa]/50 p-6 text-center shadow-xs">
        <div className="mb-3 flex justify-center">
          <BrandLogo variant="horizontal" />
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#ffe4e6] px-3 py-1 text-[11px] font-bold tracking-[0.14em] text-[#581c47] uppercase">
          <ShieldCheck className="h-3.5 w-3.5 text-[#f43f5e]" />
          Glow Space Partner Portal
        </span>
        <h1 className="mt-3 text-2xl font-black tracking-tight text-[#0f172a]">Professional Sign In</h1>
        <p className="mt-1 text-sm text-[#475569]">
          Manage your salon or independent stylist studio, services, appointments &amp; earnings.
        </p>
      </div>

      <div className="rounded-3xl border border-[#e2e8f0] bg-white p-5 shadow-sm sm:p-8">
        <form className="space-y-4" noValidate onSubmit={(event) => void submit(event)}>
          <Field label="Registered Email" required hint="Use the email verified during registration.">
            <input
              id="glow-login-email"
              name="email"
              type="email"
              required
              autoComplete="email"
              placeholder="studio@example.com"
              className="w-full rounded-xl border border-[#e2e8f0] px-3 py-2.5 text-sm"
              value={email}
              onChange={(event) => {
                setEmail(event.target.value);
                setError("");
              }}
            />
          </Field>

          <Field label="Password" required>
            <div className="relative">
              <input
                id="glow-login-password"
                name="password"
                type={show ? "text" : "password"}
                required
                autoComplete="current-password"
                placeholder="Enter your password"
                className="has-right-icon w-full rounded-xl border border-[#e2e8f0] py-2.5 pr-10 pl-3 text-sm"
                value={password}
                onChange={(event) => {
                  setPassword(event.target.value);
                  setError("");
                }}
              />
              <button
                type="button"
                className="absolute top-3 right-3 text-[#64748b] hover:text-[#0f172a]"
                onClick={() => setShow((value) => !value)}
                aria-label="Show or hide password"
              >
                {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </Field>

          {error ? (
            <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm font-medium text-[#dc2626]">
              {error}
            </p>
          ) : null}

          <button
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#f43f5e] px-4 py-3 text-sm font-bold text-white shadow-xs transition hover:bg-[#e11d48] disabled:opacity-60"
            disabled={pending}
            type="submit"
          >
            {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            {pending ? "Signing in…" : "Sign In"}
          </button>
        </form>

        <div className="mt-5 flex items-center justify-between text-sm">
          <Link className="font-semibold text-[#e11d48] hover:underline" href="/salons/forgot-password">
            Forgot Password?
          </Link>
          <Link className="font-bold text-[#0f172a] hover:text-[#e11d48]" href="/salons/register">
            Register Account
          </Link>
        </div>
        <p className="mt-4 text-center text-xs text-[#64748b]">
          <Link href="/" className="hover:text-[#0f172a] hover:underline">
            ← Back to Home
          </Link>
        </p>

        <SuccessDialog
          open={Boolean(success)}
          title="Login Successful"
          action="Continue"
          onAction={() => router.push(success?.href || "/salons/dashboard")}
          body={<p>Welcome back{success?.name ? `, ${success.name}` : ""}. Opening your Glow Space workspace.</p>}
        />
      </div>
    </div>
  );
}
