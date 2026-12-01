"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowRight, CheckCircle2, Eye, EyeOff, RefreshCw } from "lucide-react";
import { api } from "@/lib/api-client";
import { useToasts } from "@/components/ui/toast";

type FieldName =
  | "name"
  | "phone"
  | "email"
  | "otp"
  | "password"
  | "confirmPassword"
  | "acceptTerms"
  | "acceptPrivacy";
type FieldErrors = Partial<Record<FieldName, string>>;

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const NAME_REGEX = /^[\p{L}\s.'-]+$/u;
const PHONE_10_REGEX = /^\d{10}$/;
const INTL_PHONE_REGEX = /^\d{7,15}$/;

const COUNTRY_CODES = [
  { code: "+91", label: "India (+91)" },
  { code: "+1", label: "US/Canada (+1)" },
  { code: "+44", label: "UK (+44)" },
  { code: "+61", label: "Australia (+61)" },
  { code: "+971", label: "UAE (+971)" },
];

function getPasswordStrength(password: string): { score: number; label: string; color: string } {
  if (!password) return { score: 0, label: "", color: "bg-slate-200" };
  let score = 0;
  if (password.length >= 8) score += 1;
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score += 1;
  if (/\d/.test(password)) score += 1;
  if (/[^A-Za-z0-9]/.test(password)) score += 1;
  if (score <= 1) return { score: 1, label: "Weak", color: "bg-red-500" };
  if (score === 2) return { score: 2, label: "Fair", color: "bg-amber-500" };
  if (score === 3) return { score: 3, label: "Good", color: "bg-[#16A36A]" };
  return { score: 4, label: "Strong", color: "bg-[#16A36A]" };
}

export function InvestorRegisterForm() {
  const router = useRouter();
  const push = useToasts((state) => state.push);

  const [values, setValues] = useState({
    name: "",
    countryCode: "+91",
    phone: "",
    email: "",
    password: "",
    confirmPassword: "",
  });
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [acceptPrivacy, setAcceptPrivacy] = useState(false);

  const [otpCode, setOtpCode] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [otpNotice, setOtpNotice] = useState<string | null>(null);
  const [devOtpHint, setDevOtpHint] = useState<string | null>(null);
  const [otpSending, setOtpSending] = useState(false);
  const [otpVerifying, setOtpVerifying] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [emailVerified, setEmailVerified] = useState(false);
  const [verifiedEmail, setVerifiedEmail] = useState<string | null>(null);
  const [emailVerificationToken, setEmailVerificationToken] = useState<string | null>(null);

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);

  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [pending, setPending] = useState(false);
  const [createdSuccess, setCreatedSuccess] = useState(false);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => setCooldown((p) => (p <= 1 ? 0 : p - 1)), 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  function validate(): FieldErrors {
    const next: FieldErrors = {};
    const trimmedName = values.name.trim();
    if (!trimmedName) next.name = "Full name is required.";
    else if (trimmedName.length < 2 || trimmedName.length > 100 || !NAME_REGEX.test(trimmedName)) {
      next.name = "Enter a valid full name (2-100 letters, spaces, and punctuation).";
    }

    const cleanPhone = values.phone.trim().replace(/[\s()-]/g, "");
    if (!cleanPhone) next.phone = "Mobile number is required.";
    else if (values.countryCode === "+91" && !PHONE_10_REGEX.test(cleanPhone)) {
      next.phone = "Enter a valid 10-digit Indian mobile number.";
    } else if (!INTL_PHONE_REGEX.test(cleanPhone)) {
      next.phone = "Enter a valid mobile number.";
    }

    const trimmedEmail = values.email.trim().toLowerCase();
    if (!trimmedEmail) next.email = "Email address is required.";
    else if (!EMAIL_REGEX.test(trimmedEmail)) next.email = "Enter a valid email address.";
    else if (!emailVerified || verifiedEmail !== trimmedEmail || !emailVerificationToken) {
      next.otp = "Please verify your email address with OTP before registering.";
    }

    if (!values.password) next.password = "Password is required.";
    else if (values.password.length < 8 || values.password.length > 64) {
      next.password = "Password must be 8-64 characters.";
    } else if (
      !/[A-Z]/.test(values.password) ||
      !/[a-z]/.test(values.password) ||
      !/\d/.test(values.password) ||
      !/[^A-Za-z0-9]/.test(values.password)
    ) {
      next.password = "Include uppercase, lowercase, number, and special character.";
    }

    if (!values.confirmPassword) next.confirmPassword = "Confirm your password.";
    else if (values.confirmPassword !== values.password) next.confirmPassword = "Passwords do not match.";

    if (!acceptTerms) next.acceptTerms = "You must accept the Terms & Conditions.";
    if (!acceptPrivacy) next.acceptPrivacy = "You must accept the Privacy Policy.";
    return next;
  }

  async function handleSendOtp() {
    const trimmedEmail = values.email.trim().toLowerCase();
    if (!trimmedEmail || !EMAIL_REGEX.test(trimmedEmail)) {
      setErrors((prev) => ({ ...prev, email: "Enter a valid email address first." }));
      return;
    }
    setOtpSending(true);
    setFormError(null);
    setOtpNotice(null);
    setDevOtpHint(null);
    setErrors((prev) => ({ ...prev, email: undefined, otp: undefined }));
    try {
      const res = await api<{ cooldownSeconds?: number; message?: string; devOtp?: string }>(
        "/api/auth/investor/otp/request",
        { method: "POST", body: JSON.stringify({ email: trimmedEmail }) },
      );
      setOtpSent(true);
      setCooldown(res.cooldownSeconds || 30);
      setOtpNotice(res.message || "OTP sent to your email address.");
      if (res.devOtp) setDevOtpHint(res.devOtp);
      push("OTP sent to your email address.");
    } catch (error) {
      const message = error instanceof Error ? error.message : "Could not send OTP.";
      setErrors((prev) => ({ ...prev, email: message }));
      push(message, "err");
    } finally {
      setOtpSending(false);
    }
  }

  async function handleVerifyOtp() {
    const trimmedEmail = values.email.trim().toLowerCase();
    const cleanOtp = otpCode.trim();
    if (!/^\d{6}$/.test(cleanOtp)) {
      setErrors((prev) => ({ ...prev, otp: "Enter the 6-digit OTP sent to your email." }));
      return;
    }
    setOtpVerifying(true);
    setErrors((prev) => ({ ...prev, otp: undefined }));
    try {
      const res = await api<{ emailVerificationToken: string; message?: string }>(
        "/api/auth/investor/otp/verify",
        { method: "POST", body: JSON.stringify({ email: trimmedEmail, code: cleanOtp }) },
      );
      setEmailVerified(true);
      setVerifiedEmail(trimmedEmail);
      setEmailVerificationToken(res.emailVerificationToken);
      setOtpNotice(res.message || "Email verified successfully.");
      setDevOtpHint(null);
      push("Email verified successfully.");
    } catch (error) {
      const message = error instanceof Error ? error.message : "Incorrect or expired OTP.";
      setErrors((prev) => ({ ...prev, otp: message }));
      push(message, "err");
    } finally {
      setOtpVerifying(false);
    }
  }

  function handlePreSubmit(e: React.FormEvent) {
    e.preventDefault();
    const nextErrors = validate();
    setErrors(nextErrors);
    setFormError(null);
    if (Object.keys(nextErrors).length > 0) return;
    setShowConfirmModal(true);
  }

  async function handleConfirmRegister() {
    if (pending || !emailVerificationToken) return;
    setPending(true);
    setFormError(null);
    try {
      await api("/api/auth/investor/register", {
        method: "POST",
        body: JSON.stringify({
          name: values.name.trim(),
          countryCode: values.countryCode,
          phone: values.phone.trim().replace(/[\s()-]/g, ""),
          email: values.email.trim().toLowerCase(),
          emailVerificationToken,
          password: values.password,
          confirmPassword: values.confirmPassword,
          acceptTerms: true,
          acceptPrivacy: true,
        }),
      });
      setShowConfirmModal(false);
      setCreatedSuccess(true);
      push("Investor account created! Redirecting to login...");
      setTimeout(() => {
        router.push(`/investor/login?email=${encodeURIComponent(values.email.trim().toLowerCase())}`);
      }, 1400);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Registration failed.";
      setFormError(message);
      setShowConfirmModal(false);
      push(message, "err");
    } finally {
      setPending(false);
    }
  }

  const strength = getPasswordStrength(values.password);
  const fullMobilePreview = `${values.countryCode} ${values.phone.trim().replace(/[\s()-]/g, "")}`;

  if (createdSuccess) {
    return (
      <div className="rounded-2xl border border-[#bbf7d0] bg-[#f0fdf4] p-6 text-center">
        <CheckCircle2 className="mx-auto h-10 w-10 text-[#16A36A]" />
        <h2 className="mt-3 text-lg font-bold text-[#172033]">Registration Successful</h2>
        <p className="mt-1 text-sm text-[#64748B]">
          Your investor account has been created. Redirecting to sign in...
        </p>
      </div>
    );
  }

  return (
    <>
      <form onSubmit={handlePreSubmit} className="space-y-4">
        {formError && (
          <div className="rounded-xl border border-[#fecaca] bg-[#fef2f2] px-4 py-3 text-xs font-medium text-[#DC2626]">
            {formError}
          </div>
        )}

        <div>
          <label className="mb-1 block text-xs font-semibold text-[#172033]">Full Name *</label>
          <input
            value={values.name}
            onChange={(e) => setValues({ ...values, name: e.target.value })}
            placeholder="Enter your full name"
            className="w-full rounded-xl border border-[#E8EAF0] px-3.5 py-2.5 text-sm"
          />
          {errors.name && <p className="mt-1 text-xs text-[#DC2626]">{errors.name}</p>}
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-[#172033]">Mobile Number *</label>
          <div className="grid grid-cols-[120px_1fr] gap-2">
            <select
              value={values.countryCode}
              onChange={(e) => setValues({ ...values, countryCode: e.target.value })}
              className="rounded-xl border border-[#E8EAF0] bg-white px-2.5 py-2.5 text-xs font-medium"
            >
              {COUNTRY_CODES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.label}
                </option>
              ))}
            </select>
            <input
              value={values.phone}
              onChange={(e) => setValues({ ...values, phone: e.target.value })}
              placeholder={values.countryCode === "+91" ? "10-digit mobile number" : "Mobile number"}
              className="w-full rounded-xl border border-[#E8EAF0] px-3.5 py-2.5 text-sm"
            />
          </div>
          {errors.phone && <p className="mt-1 text-xs text-[#DC2626]">{errors.phone}</p>}
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-[#172033]">Email Address *</label>
          <div className="flex gap-2">
            <input
              type="email"
              value={values.email}
              onChange={(e) => {
                setValues({ ...values, email: e.target.value });
                if (emailVerified && e.target.value.trim().toLowerCase() !== verifiedEmail) {
                  setEmailVerified(false);
                  setEmailVerificationToken(null);
                }
              }}
              placeholder="name@company.com"
              className="flex-1 rounded-xl border border-[#E8EAF0] px-3.5 py-2.5 text-sm"
            />
            <button
              type="button"
              onClick={handleSendOtp}
              disabled={otpSending || cooldown > 0}
              className="shrink-0 rounded-xl border border-[#fecdd3] bg-[#FFF1F5] px-3.5 py-2 text-xs font-semibold text-[#E91E63] hover:bg-[#ffe4e6] disabled:opacity-50"
            >
              {otpSending ? "Sending..." : cooldown > 0 ? `Resend (${cooldown}s)` : otpSent ? "Resend OTP" : "Send Email OTP"}
            </button>
          </div>
          {errors.email && <p className="mt-1 text-xs text-[#DC2626]">{errors.email}</p>}
          {otpNotice && <p className="mt-1 text-xs text-[#16A36A]">{otpNotice}</p>}
          {devOtpHint && (
            <p className="mt-1 rounded-lg bg-[#FFF1F5] px-2.5 py-1 text-xs font-medium text-[#E91E63]">
              Development OTP: <strong>{devOtpHint}</strong>
            </p>
          )}
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-[#172033]">Email OTP *</label>
          <div className="flex gap-2">
            <input
              value={otpCode}
              onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
              placeholder="6-digit OTP"
              disabled={emailVerified}
              className="flex-1 rounded-xl border border-[#E8EAF0] px-3.5 py-2.5 text-sm tracking-widest"
            />
            <button
              type="button"
              onClick={handleVerifyOtp}
              disabled={otpVerifying || emailVerified || otpCode.length !== 6}
              className="shrink-0 rounded-xl bg-[#172033] px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
            >
              {emailVerified ? "Verified ✓" : otpVerifying ? "Verifying..." : "Verify OTP"}
            </button>
          </div>
          {errors.otp && <p className="mt-1 text-xs text-[#DC2626]">{errors.otp}</p>}
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-[#172033]">Password *</label>
          <div className="relative">
            <input
              type={showPassword ? "text" : "password"}
              value={values.password}
              onChange={(e) => setValues({ ...values, password: e.target.value })}
              placeholder="8-64 chars (A-Z, a-z, 0-9, symbol)"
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
          {values.password && (
            <div className="mt-1.5 flex items-center gap-2">
              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100">
                <div className={`h-full transition-all ${strength.color}`} style={{ width: `${strength.score * 25}%` }} />
              </div>
              <span className="text-[11px] font-semibold text-[#64748B]">{strength.label}</span>
            </div>
          )}
          {errors.password && <p className="mt-1 text-xs text-[#DC2626]">{errors.password}</p>}
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-[#172033]">Confirm Password *</label>
          <div className="relative">
            <input
              type={showConfirmPassword ? "text" : "password"}
              value={values.confirmPassword}
              onChange={(e) => setValues({ ...values, confirmPassword: e.target.value })}
              placeholder="Re-enter password"
              className="w-full rounded-xl border border-[#E8EAF0] px-3.5 py-2.5 pr-10 text-sm"
            />
            <button
              type="button"
              onClick={() => setShowConfirmPassword((p) => !p)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-[#64748B]"
              aria-label="Toggle confirm password"
            >
              {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          {errors.confirmPassword && <p className="mt-1 text-xs text-[#DC2626]">{errors.confirmPassword}</p>}
        </div>

        <div className="space-y-2 rounded-xl border border-[#E8EAF0] bg-[#FFF1F5]/40 p-3 text-xs text-[#172033]">
          <label className="flex items-start gap-2 font-normal">
            <input
              type="checkbox"
              checked={acceptTerms}
              onChange={(e) => setAcceptTerms(e.target.checked)}
              className="mt-0.5 h-4 w-4 accent-[#E91E63]"
            />
            <span>
              I accept the{" "}
              <Link href="/terms" className="font-semibold text-[#E91E63] underline">
                Terms and Conditions
              </Link>{" "}
              *
            </span>
          </label>
          {errors.acceptTerms && <p className="text-xs text-[#DC2626]">{errors.acceptTerms}</p>}

          <label className="flex items-start gap-2 font-normal">
            <input
              type="checkbox"
              checked={acceptPrivacy}
              onChange={(e) => setAcceptPrivacy(e.target.checked)}
              className="mt-0.5 h-4 w-4 accent-[#E91E63]"
            />
            <span>
              I accept the{" "}
              <Link href="/privacy" className="font-semibold text-[#E91E63] underline">
                Privacy Policy
              </Link>{" "}
              *
            </span>
          </label>
          {errors.acceptPrivacy && <p className="text-xs text-[#DC2626]">{errors.acceptPrivacy}</p>}
        </div>

        <button
          type="submit"
          className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#E91E63] px-5 py-3 text-sm font-semibold text-white shadow-sm hover:bg-[#d81b60]"
        >
          Review & Register <ArrowRight className="h-4 w-4" />
        </button>

        <p className="text-center text-xs text-[#64748B]">
          Already registered as an Investor?{" "}
          <Link href="/investor/login" className="font-semibold text-[#E91E63] hover:underline">
            Sign In
          </Link>
        </p>
      </form>

      {showConfirmModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-2xl border border-[#E8EAF0] bg-white p-6 shadow-xl">
            <h3 className="text-lg font-bold text-[#172033]">Confirm Investor Registration</h3>
            <p className="mt-1 text-xs text-[#64748B]">
              Please verify your details before creating your Fight D Fear Investor account.
            </p>
            <div className="mt-4 space-y-2 rounded-xl border border-[#E8EAF0] bg-[#F8FAFC] p-4 text-sm">
              <div className="flex justify-between gap-2">
                <span className="text-[#64748B]">Full Name</span>
                <span className="font-semibold text-[#172033]">{values.name.trim()}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#64748B]">Mobile Number</span>
                <span className="font-semibold text-[#172033]">{fullMobilePreview}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#64748B]">Email Address</span>
                <span className="font-semibold text-[#172033]">{values.email.trim().toLowerCase()}</span>
              </div>
            </div>
            <div className="mt-5 flex gap-3">
              <button
                type="button"
                onClick={() => setShowConfirmModal(false)}
                disabled={pending}
                className="flex-1 rounded-full border border-[#E8EAF0] bg-white px-4 py-2.5 text-xs font-semibold text-[#172033] hover:bg-slate-50"
              >
                Back / Edit
              </button>
              <button
                type="button"
                onClick={handleConfirmRegister}
                disabled={pending}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full bg-[#E91E63] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#d81b60] disabled:opacity-50"
              >
                {pending ? <RefreshCw className="h-3.5 w-3.5 animate-spin" /> : null}
                {pending ? "Registering..." : "Confirm & Register"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
