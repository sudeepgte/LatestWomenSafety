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
  { code: "+91", label: "+91 (IN)" },
  { code: "+1", label: "+1 (US)" },
  { code: "+44", label: "+44 (UK)" },
  { code: "+61", label: "+61 (AU)" },
  { code: "+971", label: "+971 (AE)" },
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
      push("Investor account created successfully!");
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

  return (
    <>
      <form onSubmit={handlePreSubmit} className="space-y-4 w-full min-w-0" noValidate>
        {formError && (
          <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
            {formError}
          </div>
        )}

        <div>
          <label htmlFor="inv-reg-name" className="block text-[13px] font-semibold text-[#0F172A]">
            Full Name <span className="text-[#DC2626]">*</span>
          </label>
          <input
            id="inv-reg-name"
            value={values.name}
            onChange={(e) => {
              setValues({ ...values, name: e.target.value });
              setErrors((prev) => ({ ...prev, name: undefined }));
            }}
            placeholder="Enter your full name"
            className="mt-1.5 h-11 w-full rounded-xl border border-[#E2E8F0] bg-white px-3.5 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#F43F5E] focus:outline-none focus:ring-2 focus:ring-[#F43F5E]/15"
          />
          {errors.name && <p className="mt-1 text-xs font-medium text-[#DC2626]">{errors.name}</p>}
        </div>

        <div>
          <label htmlFor="inv-reg-phone" className="block text-[13px] font-semibold text-[#0F172A]">
            Mobile Number <span className="text-[#DC2626]">*</span>
          </label>
          <div className="mt-1.5 grid grid-cols-[108px_1fr] gap-2">
            <select
              aria-label="Country code"
              value={values.countryCode}
              onChange={(e) => {
                const nextCode = e.target.value;
                setValues({
                  ...values,
                  countryCode: nextCode,
                  phone: nextCode === "+91" ? values.phone.slice(0, 10) : values.phone,
                });
              }}
              className="!h-11 !min-h-0 !py-0 rounded-xl border border-[#E2E8F0] bg-white px-2.5 text-xs font-semibold text-[#0F172A] focus:border-[#F43F5E] focus:outline-none"
            >
              {COUNTRY_CODES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.label}
                </option>
              ))}
            </select>
            <input
              id="inv-reg-phone"
              type="tel"
              inputMode="numeric"
              maxLength={values.countryCode === "+91" ? 10 : 15}
              value={values.phone}
              onChange={(e) => {
                const digits = e.target.value
                  .replace(/\D/g, "")
                  .slice(0, values.countryCode === "+91" ? 10 : 15);
                setValues({ ...values, phone: digits });
                setErrors((prev) => ({ ...prev, phone: undefined }));
              }}
              placeholder={values.countryCode === "+91" ? "10-digit mobile number" : "Mobile number"}
              className="h-11 w-full rounded-xl border border-[#E2E8F0] bg-white px-3.5 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#F43F5E] focus:outline-none focus:ring-2 focus:ring-[#F43F5E]/15"
            />
          </div>
          {errors.phone && <p className="mt-1 text-xs font-medium text-[#DC2626]">{errors.phone}</p>}
        </div>

        <div>
          <label htmlFor="inv-reg-email" className="block text-[13px] font-semibold text-[#0F172A]">
            Email Address <span className="text-[#DC2626]">*</span>
          </label>
          <div className="mt-1.5 flex flex-col gap-2 sm:flex-row">
            <input
              id="inv-reg-email"
              type="email"
              value={values.email}
              onChange={(e) => {
                setValues({ ...values, email: e.target.value });
                setErrors((prev) => ({ ...prev, email: undefined }));
                if (emailVerified && e.target.value.trim().toLowerCase() !== verifiedEmail) {
                  setEmailVerified(false);
                  setEmailVerificationToken(null);
                }
              }}
              placeholder="name@company.com"
              className="h-11 flex-1 rounded-xl border border-[#E2E8F0] bg-white px-3.5 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#F43F5E] focus:outline-none focus:ring-2 focus:ring-[#F43F5E]/15"
            />
            <button
              type="button"
              onClick={handleSendOtp}
              disabled={otpSending || cooldown > 0}
              className="inline-flex h-11 shrink-0 items-center justify-center rounded-xl border border-[#FECDD3] bg-[#FFF1F2] px-4 text-xs font-semibold text-[#E11D48] transition hover:bg-[#FFE4E6] disabled:opacity-50"
            >
              {otpSending ? "Sending..." : cooldown > 0 ? `Resend (${cooldown}s)` : otpSent ? "Resend OTP" : "Send Email OTP"}
            </button>
          </div>
          {errors.email && <p className="mt-1 text-xs font-medium text-[#DC2626]">{errors.email}</p>}
          {otpNotice && <p className="mt-1 text-xs text-emerald-600">{otpNotice}</p>}
          {devOtpHint && (
            <p className="mt-1 rounded-lg bg-[#FFF1F2] px-2.5 py-1 text-xs font-medium text-[#E11D48]">
              Development OTP: <strong>{devOtpHint}</strong>
            </p>
          )}
        </div>

        <div>
          <label htmlFor="inv-reg-otp" className="block text-[13px] font-semibold text-[#0F172A]">
            Email OTP <span className="text-[#DC2626]">*</span>
          </label>
          <div className="mt-1.5 flex flex-col gap-2 sm:flex-row">
            <input
              id="inv-reg-otp"
              inputMode="numeric"
              maxLength={6}
              value={otpCode}
              onChange={(e) => {
                setOtpCode(e.target.value.replace(/\D/g, "").slice(0, 6));
                setErrors((prev) => ({ ...prev, otp: undefined }));
              }}
              placeholder="6-digit OTP"
              disabled={emailVerified}
              className="h-11 flex-1 rounded-xl border border-[#E2E8F0] bg-white px-3.5 text-sm tracking-widest text-[#0F172A] focus:border-[#F43F5E] focus:outline-none focus:ring-2 focus:ring-[#F43F5E]/15 disabled:bg-slate-50"
            />
            <button
              type="button"
              onClick={handleVerifyOtp}
              disabled={otpVerifying || emailVerified || otpCode.length !== 6}
              className="inline-flex h-11 shrink-0 items-center justify-center rounded-xl bg-[#0F172A] px-4 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
            >
              {emailVerified ? "Verified ✓" : otpVerifying ? "Verifying..." : "Verify OTP"}
            </button>
          </div>
          {errors.otp && <p className="mt-1 text-xs font-medium text-[#DC2626]">{errors.otp}</p>}
        </div>

        <div>
          <label htmlFor="inv-reg-password" className="block text-[13px] font-semibold text-[#0F172A]">
            Password <span className="text-[#DC2626]">*</span>
          </label>
          <div className="relative mt-1.5">
            <input
              id="inv-reg-password"
              type={showPassword ? "text" : "password"}
              value={values.password}
              onChange={(e) => {
                setValues({ ...values, password: e.target.value });
                setErrors((prev) => ({ ...prev, password: undefined }));
              }}
              placeholder="8-64 chars (A-Z, a-z, 0-9, symbol)"
              className="h-11 w-full rounded-xl border border-[#E2E8F0] bg-white px-3.5 pr-10 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#F43F5E] focus:outline-none focus:ring-2 focus:ring-[#F43F5E]/15"
            />
            <button
              type="button"
              onClick={() => setShowPassword((p) => !p)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#0F172A]"
              aria-label={showPassword ? "Hide password" : "Show password"}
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
          {errors.password && <p className="mt-1 text-xs font-medium text-[#DC2626]">{errors.password}</p>}
        </div>

        <div>
          <label htmlFor="inv-reg-confirm-password" className="block text-[13px] font-semibold text-[#0F172A]">
            Confirm Password <span className="text-[#DC2626]">*</span>
          </label>
          <div className="relative mt-1.5">
            <input
              id="inv-reg-confirm-password"
              type={showConfirmPassword ? "text" : "password"}
              value={values.confirmPassword}
              onChange={(e) => {
                setValues({ ...values, confirmPassword: e.target.value });
                setErrors((prev) => ({ ...prev, confirmPassword: undefined }));
              }}
              placeholder="Re-enter password"
              className="h-11 w-full rounded-xl border border-[#E2E8F0] bg-white px-3.5 pr-10 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#F43F5E] focus:outline-none focus:ring-2 focus:ring-[#F43F5E]/15"
            />
            <button
              type="button"
              onClick={() => setShowConfirmPassword((p) => !p)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#0F172A]"
              aria-label={showConfirmPassword ? "Hide confirm password" : "Show confirm password"}
            >
              {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          {errors.confirmPassword && <p className="mt-1 text-xs font-medium text-[#DC2626]">{errors.confirmPassword}</p>}
        </div>

        <div className="space-y-2 rounded-xl border border-[#FECDD3] bg-[#FFF1F2]/70 p-3.5 text-xs text-[#0F172A]">
          <label className="flex items-start gap-2.5 font-normal cursor-pointer">
            <input
              type="checkbox"
              checked={acceptTerms}
              onChange={(e) => {
                setAcceptTerms(e.target.checked);
                setErrors((prev) => ({ ...prev, acceptTerms: undefined }));
              }}
              className="mt-0.5 h-4 w-4 accent-[#F43F5E]"
            />
            <span>
              I accept the{" "}
              <Link href="/terms" className="font-semibold text-[#F43F5E] underline">
                Terms &amp; Conditions
              </Link>{" "}
              <span className="text-[#DC2626]">*</span>
            </span>
          </label>
          {errors.acceptTerms && <p className="text-xs font-medium text-[#DC2626]">{errors.acceptTerms}</p>}

          <label className="flex items-start gap-2.5 font-normal cursor-pointer">
            <input
              type="checkbox"
              checked={acceptPrivacy}
              onChange={(e) => {
                setAcceptPrivacy(e.target.checked);
                setErrors((prev) => ({ ...prev, acceptPrivacy: undefined }));
              }}
              className="mt-0.5 h-4 w-4 accent-[#F43F5E]"
            />
            <span>
              I accept the{" "}
              <Link href="/privacy" className="font-semibold text-[#F43F5E] underline">
                Privacy Policy
              </Link>{" "}
              <span className="text-[#DC2626]">*</span>
            </span>
          </label>
          {errors.acceptPrivacy && <p className="text-xs font-medium text-[#DC2626]">{errors.acceptPrivacy}</p>}
        </div>

        <button
          type="submit"
          className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#F43F5E] px-5 text-sm font-semibold text-white shadow-xs transition hover:bg-[#E11D48]"
        >
          Review &amp; Register <ArrowRight className="h-4 w-4" />
        </button>

        <div className="space-y-2 pt-1 text-center text-xs text-[#64748B]">
          <p>
            Already registered?{" "}
            <Link href="/investor/login" className="font-semibold text-[#F43F5E] hover:underline">
              Sign In
            </Link>
          </p>
          <p>
            <Link href="/" className="font-medium text-[#64748B] hover:text-[#0F172A] hover:underline">
              ← Back to Home
            </Link>
          </p>
        </div>
      </form>

      {showConfirmModal && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-xl">
            <h3 className="text-lg font-bold text-[#0F172A]">Confirm Investor Registration</h3>
            <p className="mt-1 text-xs text-[#64748B]">
              Please verify your details before creating your Fight D Fear Investor account.
            </p>
            <div className="mt-4 space-y-2.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 text-xs">
              <div className="flex justify-between gap-2">
                <span className="text-[#64748B]">Full Name</span>
                <span className="font-semibold text-[#0F172A]">{values.name.trim()}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#64748B]">Mobile Number</span>
                <span className="font-semibold text-[#0F172A]">{fullMobilePreview}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#64748B]">Email Address</span>
                <span className="font-semibold text-[#0F172A]">{values.email.trim().toLowerCase()}</span>
              </div>
            </div>
            <div className="mt-5 flex gap-3">
              <button
                type="button"
                onClick={() => setShowConfirmModal(false)}
                disabled={pending}
                className="flex-1 rounded-xl border border-[#E2E8F0] bg-white px-4 py-2.5 text-xs font-semibold text-[#0F172A] hover:bg-slate-50"
              >
                Back / Edit
              </button>
              <button
                type="button"
                onClick={handleConfirmRegister}
                disabled={pending}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#F43F5E] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#E11D48] disabled:opacity-50"
              >
                {pending ? <RefreshCw className="h-3.5 w-3.5 animate-spin" /> : null}
                {pending ? "Registering..." : "Confirm & Register"}
              </button>
            </div>
          </div>
        </div>
      )}

      {createdSuccess && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-[#E2E8F0] bg-white p-6 text-center shadow-xl space-y-4">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
              <CheckCircle2 className="h-6 w-6" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-[#0F172A]">Registration Successful!</h2>
              <p className="mt-1.5 text-xs leading-relaxed text-[#64748B]">
                Your Investor account has been created successfully. Complete your professional profile to proceed with verification.
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                router.push(`/investor/login?email=${encodeURIComponent(values.email.trim().toLowerCase())}&registered=1`)
              }
              className="inline-flex h-10 w-full items-center justify-center rounded-xl bg-[#F43F5E] px-5 text-xs font-semibold text-white hover:bg-[#E11D48]"
            >
              Complete My Profile
            </button>
          </div>
        </div>
      )}
    </>
  );
}
