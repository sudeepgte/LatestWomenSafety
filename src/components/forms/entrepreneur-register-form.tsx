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
const NAME_REGEX = /^[\p{L}\p{N}\s.'-]+$/u;
const PHONE_10_REGEX = /^\d{10}$/;

function normalizePhone(value: string) {
  return value.trim().replace(/[\s()-]/g, "");
}

function getPasswordStrength(password: string): { score: number; label: string; color: string } {
  if (!password) return { score: 0, label: "", color: "bg-slate-200" };
  let score = 0;
  if (password.length >= 6) score += 1;
  if (password.length >= 8) score += 1;
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score += 1;
  if (/\d/.test(password) || /[^A-Za-z0-9]/.test(password)) score += 1;

  if (score <= 1) return { score: 1, label: "Weak", color: "bg-red-500" };
  if (score === 2) return { score: 2, label: "Fair", color: "bg-amber-500" };
  if (score === 3) return { score: 3, label: "Good", color: "bg-[#16A36A]" };
  return { score: 4, label: "Strong", color: "bg-[#16A36A]" };
}

export function EntrepreneurRegisterForm() {
  const router = useRouter();
  const push = useToasts((state) => state.push);

  const [values, setValues] = useState({
    name: "",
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
    const timer = setInterval(() => {
      setCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  function validate(): FieldErrors {
    const next: FieldErrors = {};
    const trimmedName = values.name.trim();
    if (!trimmedName) next.name = "Full name is required.";
    else if (trimmedName.length < 2 || trimmedName.length > 80 || !NAME_REGEX.test(trimmedName)) {
      next.name = "Enter a valid full name (2-80 characters).";
    }

    const cleanPhone = normalizePhone(values.phone);
    if (!cleanPhone) next.phone = "Mobile number is required.";
    else if (!PHONE_10_REGEX.test(cleanPhone)) next.phone = "Enter a valid 10-digit mobile number.";

    const trimmedEmail = values.email.trim().toLowerCase();
    if (!trimmedEmail) next.email = "Email address is required.";
    else if (!EMAIL_REGEX.test(trimmedEmail)) next.email = "Enter a valid email address.";
    else if (!emailVerified || verifiedEmail !== trimmedEmail || !emailVerificationToken) {
      next.email = "Please verify your email address with OTP before creating your account.";
    }

    if (!values.password) next.password = "Password is required.";
    else if (values.password.length < 8 || values.password.length > 64) {
      next.password = "Password must be between 8 and 64 characters.";
    } else if (
      !/[A-Z]/.test(values.password) ||
      !/[a-z]/.test(values.password) ||
      !/\d/.test(values.password) ||
      !/[^A-Za-z0-9]/.test(values.password)
    ) {
      next.password = "Include uppercase, lowercase, number, and special character.";
    }

    if (!values.confirmPassword) next.confirmPassword = "Confirm password is required.";
    else if (values.confirmPassword !== values.password) {
      next.confirmPassword = "Password and Confirm Password do not match.";
    }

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
    if (cooldown > 0 || otpSending) return;

    setOtpSending(true);
    setFormError(null);
    setErrors((prev) => ({ ...prev, email: undefined, otp: undefined }));
    try {
      const res = await api<{
        sent: boolean;
        cooldownSeconds: number;
        message: string;
        devOtp?: string;
      }>("/api/auth/entrepreneur-otp/request", {
        method: "POST",
        body: JSON.stringify({ email: trimmedEmail }),
      });
      setOtpSent(true);
      setCooldown(res.cooldownSeconds || 30);
      setOtpNotice(res.message);
      setDevOtpHint(res.devOtp || null);
      push("Verification OTP sent to your email.", "ok");
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to send OTP.";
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
      const res = await api<{ verified: boolean; email: string; emailVerificationToken: string }>(
        "/api/auth/entrepreneur-otp/verify",
        {
          method: "POST",
          body: JSON.stringify({ email: trimmedEmail, code: cleanOtp }),
        },
      );
      setEmailVerified(true);
      setVerifiedEmail(res.email);
      setEmailVerificationToken(res.emailVerificationToken);
      setOtpNotice("Email verified successfully.");
      push("Email verified successfully.", "ok");
    } catch (error) {
      const message = error instanceof Error ? error.message : "Invalid or expired OTP.";
      setErrors((prev) => ({ ...prev, otp: message }));
      push(message, "err");
    } finally {
      setOtpVerifying(false);
    }
  }

  function handlePreSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const nextErrors = validate();
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      setFormError("Please fix the highlighted errors before continuing.");
      return;
    }
    setErrors({});
    setFormError(null);
    setShowConfirmModal(true);
  }

  async function handleConfirmRegister() {
    if (pending) return;
    const nextErrors = validate();
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      setShowConfirmModal(false);
      return;
    }

    setPending(true);
    setFormError(null);
    try {
      await api("/api/auth/entrepreneur/register", {
        method: "POST",
        body: JSON.stringify({
          name: values.name.trim(),
          phone: normalizePhone(values.phone),
          email: values.email.trim().toLowerCase(),
          password: values.password,
          confirmPassword: values.confirmPassword,
          acceptTerms: true,
          acceptPrivacy: true,
          emailVerificationToken,
        }),
      });
      setShowConfirmModal(false);
      setCreatedSuccess(true);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Registration failed. Please try again.";
      setFormError(message);
      setShowConfirmModal(false);
      push(message, "err");
    } finally {
      setPending(false);
    }
  }

  const strength = getPasswordStrength(values.password);

  return (
    <>
      <form className="space-y-4 w-full min-w-0" noValidate onSubmit={handlePreSubmit}>
        {formError ? (
          <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
            {formError}
          </div>
        ) : null}

        <div>
          <label htmlFor="ent-reg-name" className="block text-[13px] font-semibold text-[#172033]">
            Full Name <span className="text-[#DC2626]">*</span>
          </label>
          <input
            id="ent-reg-name"
            name="name"
            type="text"
            required
            value={values.name}
            onChange={(e) => {
              setValues((v) => ({ ...v, name: e.target.value }));
              setErrors((prev) => ({ ...prev, name: undefined }));
            }}
            placeholder="e.g. Priya Sharma"
            className="mt-1.5 h-11 w-full rounded-xl border border-[#E8EAF0] bg-white px-3.5 text-sm text-[#172033] focus:border-[#E91E63] focus:outline-none focus:ring-2 focus:ring-[#E91E63]/15"
          />
          {errors.name ? <p className="mt-1 text-xs font-medium text-[#DC2626]">{errors.name}</p> : null}
        </div>

        <div>
          <label htmlFor="ent-reg-phone" className="block text-[13px] font-semibold text-[#172033]">
            Mobile Number <span className="text-[#DC2626]">*</span>
          </label>
          <input
            id="ent-reg-phone"
            name="phone"
            type="tel"
            inputMode="numeric"
            maxLength={10}
            required
            value={values.phone}
            onChange={(e) => {
              const digits = e.target.value.replace(/\D/g, "").slice(0, 10);
              setValues((v) => ({ ...v, phone: digits }));
              setErrors((prev) => ({ ...prev, phone: undefined }));
            }}
            placeholder="10-digit mobile number"
            className="mt-1.5 h-11 w-full rounded-xl border border-[#E8EAF0] bg-white px-3.5 text-sm text-[#172033] focus:border-[#E91E63] focus:outline-none focus:ring-2 focus:ring-[#E91E63]/15"
          />
          {errors.phone ? <p className="mt-1 text-xs font-medium text-[#DC2626]">{errors.phone}</p> : null}
        </div>

        <div>
          <label htmlFor="ent-reg-email" className="block text-[13px] font-semibold text-[#172033]">
            Email <span className="text-[#DC2626]">*</span>
          </label>
          <input
            id="ent-reg-email"
            name="email"
            type="email"
            required
            value={values.email}
            onChange={(e) => {
              const nextEmail = e.target.value;
              setValues((v) => ({ ...v, email: nextEmail }));
              setErrors((prev) => ({ ...prev, email: undefined }));
              if (verifiedEmail && nextEmail.trim().toLowerCase() !== verifiedEmail) {
                setEmailVerified(false);
                setEmailVerificationToken(null);
                setOtpSent(false);
                setOtpCode("");
                setOtpNotice(null);
              }
            }}
            placeholder="founder@venture.com"
            className="mt-1.5 h-11 w-full rounded-xl border border-[#E8EAF0] bg-white px-3.5 text-sm text-[#172033] focus:border-[#E91E63] focus:outline-none focus:ring-2 focus:ring-[#E91E63]/15"
          />
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleSendOtp}
              disabled={otpSending || cooldown > 0 || emailVerified}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#E91E63] px-4 text-xs font-semibold text-white transition hover:bg-[#d81b60] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {otpSending ? (
                "Sending..."
              ) : cooldown > 0 ? (
                <>
                  <RefreshCw className="h-3.5 w-3.5" /> Resend ({cooldown}s)
                </>
              ) : emailVerified ? (
                <>
                  <CheckCircle2 className="h-3.5 w-3.5" /> Email Verified
                </>
              ) : (
                "Send Email OTP"
              )}
            </button>

            {emailVerified ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-[#16A36A]">
                <CheckCircle2 className="h-3.5 w-3.5" /> Verified
              </span>
            ) : null}
          </div>
          {otpNotice ? <p className="mt-1.5 text-xs text-[#64748B]">{otpNotice}</p> : null}
          {devOtpHint ? (
            <p className="mt-1 text-xs font-mono text-[#E91E63]">Dev OTP: {devOtpHint}</p>
          ) : null}
          {errors.email ? <p className="mt-1 text-xs font-medium text-[#DC2626]">{errors.email}</p> : null}
        </div>

        {otpSent && !emailVerified ? (
          <div className="rounded-xl border border-[#fecdd3] bg-[#FFF1F5] p-3.5 space-y-2">
            <label htmlFor="ent-reg-otp" className="block text-xs font-semibold text-[#172033]">
              Enter 6-digit Email OTP <span className="text-[#DC2626]">*</span>
            </label>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                id="ent-reg-otp"
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={otpCode}
                onChange={(e) => {
                  setOtpCode(e.target.value.replace(/\D/g, "").slice(0, 6));
                  setErrors((prev) => ({ ...prev, otp: undefined }));
                }}
                placeholder="6-digit OTP"
                className="h-10 flex-1 rounded-xl border border-[#E8EAF0] bg-white px-3 text-sm tracking-widest text-[#172033]"
              />
              <button
                type="button"
                onClick={handleVerifyOtp}
                disabled={otpVerifying}
                className="h-10 rounded-xl bg-[#172033] px-4 text-xs font-semibold text-white transition hover:opacity-90 disabled:opacity-60"
              >
                {otpVerifying ? "Verifying..." : "Verify OTP"}
              </button>
            </div>
            {errors.otp ? <p className="text-xs font-medium text-[#DC2626]">{errors.otp}</p> : null}
          </div>
        ) : null}

        <div>
          <label htmlFor="ent-reg-password" className="block text-[13px] font-semibold text-[#172033]">
            Password <span className="text-[#DC2626]">*</span>
          </label>
          <div className="relative mt-1.5">
            <input
              id="ent-reg-password"
              name="password"
              type={showPassword ? "text" : "password"}
              required
              value={values.password}
              onChange={(e) => {
                setValues((v) => ({ ...v, password: e.target.value }));
                setErrors((prev) => ({ ...prev, password: undefined }));
              }}
              placeholder="Minimum 6 characters"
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
          {values.password ? (
            <div className="mt-2 flex items-center gap-2">
              <div className="grid flex-1 grid-cols-4 gap-1.5">
                {[1, 2, 3, 4].map((idx) => (
                  <span
                    key={idx}
                    className={`h-1.5 rounded-full transition-colors ${
                      strength.score >= idx ? strength.color : "bg-slate-200"
                    }`}
                  />
                ))}
              </div>
              <span className="text-[11px] font-semibold text-[#64748B]">{strength.label}</span>
            </div>
          ) : null}
          {errors.password ? <p className="mt-1 text-xs font-medium text-[#DC2626]">{errors.password}</p> : null}
        </div>

        <div>
          <label htmlFor="ent-reg-confirm-password" className="block text-[13px] font-semibold text-[#172033]">
            Confirm Password <span className="text-[#DC2626]">*</span>
          </label>
          <div className="relative mt-1.5">
            <input
              id="ent-reg-confirm-password"
              name="confirmPassword"
              type={showConfirmPassword ? "text" : "password"}
              required
              value={values.confirmPassword}
              onChange={(e) => {
                setValues((v) => ({ ...v, confirmPassword: e.target.value }));
                setErrors((prev) => ({ ...prev, confirmPassword: undefined }));
              }}
              placeholder="Re-enter password"
              className="h-11 w-full rounded-xl border border-[#E8EAF0] bg-white px-3.5 pr-10 text-sm text-[#172033] focus:border-[#E91E63] focus:outline-none focus:ring-2 focus:ring-[#E91E63]/15"
            />
            <button
              type="button"
              onClick={() => setShowConfirmPassword((s) => !s)}
              aria-label={showConfirmPassword ? "Hide confirm password" : "Show confirm password"}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#172033]"
            >
              {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          {errors.confirmPassword ? (
            <p className="mt-1 text-xs font-medium text-[#DC2626]">{errors.confirmPassword}</p>
          ) : null}
        </div>

        <div className="space-y-2 rounded-xl border border-[#fecdd3] bg-[#FFF1F5]/70 p-3.5">
          <label className="flex items-start gap-2.5 text-xs text-[#172033] cursor-pointer">
            <input
              id="ent-reg-terms"
              type="checkbox"
              checked={acceptTerms}
              onChange={(e) => {
                setAcceptTerms(e.target.checked);
                setErrors((prev) => ({ ...prev, acceptTerms: undefined }));
              }}
              className="mt-0.5 h-4 w-4 accent-[#E91E63]"
            />
            <span>
              I have read and agree to the{" "}
              <Link href="/terms" className="font-semibold text-[#E91E63] underline">
                Terms &amp; Conditions
              </Link>{" "}
              <span className="text-[#DC2626]">*</span>
            </span>
          </label>
          {errors.acceptTerms ? <p className="text-xs font-medium text-[#DC2626]">{errors.acceptTerms}</p> : null}

          <label className="flex items-start gap-2.5 text-xs text-[#172033] cursor-pointer">
            <input
              id="ent-reg-privacy"
              type="checkbox"
              checked={acceptPrivacy}
              onChange={(e) => {
                setAcceptPrivacy(e.target.checked);
                setErrors((prev) => ({ ...prev, acceptPrivacy: undefined }));
              }}
              className="mt-0.5 h-4 w-4 accent-[#E91E63]"
            />
            <span>
              I accept the{" "}
              <Link href="/privacy" className="font-semibold text-[#E91E63] underline">
                Privacy Policy
              </Link>{" "}
              <span className="text-[#DC2626]">*</span>
            </span>
          </label>
          {errors.acceptPrivacy ? <p className="text-xs font-medium text-[#DC2626]">{errors.acceptPrivacy}</p> : null}
        </div>

        <button
          type="submit"
          className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#E91E63] px-5 text-sm font-semibold text-white shadow-xs transition hover:bg-[#d81b60]"
        >
          Create Account <ArrowRight className="h-4 w-4" />
        </button>

        <p className="text-center text-xs text-[#64748B]">
          Already registered?{" "}
          <Link href="/entrepreneur/login" className="font-semibold text-[#E91E63] hover:underline">
            Sign In.
          </Link>
        </p>
      </form>

      {/* Confirm Details Popup */}
      {showConfirmModal ? (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0f172a]/50 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-md rounded-2xl border border-[#E8EAF0] bg-white p-6 shadow-xl space-y-4">
            <div>
              <h2 className="text-lg font-bold text-[#172033]">Confirm Details</h2>
              <p className="mt-1 text-xs text-[#64748B]">Review your information before account creation.</p>
            </div>
            <div className="space-y-2.5 rounded-xl border border-[#E8EAF0] bg-[#F8FAFC] p-4 text-xs">
              <div className="flex justify-between gap-2">
                <span className="text-[#64748B]">Full Name</span>
                <span className="font-semibold text-[#172033]">{values.name.trim()}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#64748B]">Mobile Number</span>
                <span className="font-semibold text-[#172033]">{normalizePhone(values.phone)}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#64748B]">Email Address</span>
                <span className="font-semibold text-[#172033]">{values.email.trim().toLowerCase()}</span>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={pending}
                onClick={() => setShowConfirmModal(false)}
                className="rounded-xl border border-[#E8EAF0] bg-white px-4 py-2 text-xs font-semibold text-[#172033] hover:bg-[#F8FAFC]"
              >
                Back / Edit
              </button>
              <button
                type="button"
                disabled={pending}
                onClick={handleConfirmRegister}
                className="rounded-xl bg-[#E91E63] px-4 py-2 text-xs font-semibold text-white hover:bg-[#d81b60] disabled:opacity-60"
              >
                {pending ? "Creating Account..." : "Confirm & Register"}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Registration Success Popup */}
      {createdSuccess ? (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0f172a]/50 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-md rounded-2xl border border-[#E8EAF0] bg-white p-6 text-center shadow-xl space-y-4">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-[#16A36A]">
              <CheckCircle2 className="h-6 w-6" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-[#0F172A]">Registration Successful!</h2>
              <p className="mt-1.5 text-xs leading-relaxed text-[#64748B]">
                Your Entrepreneur account has been created successfully. Complete your professional profile to submit your application for verification.
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                router.push(`/entrepreneur/login?email=${encodeURIComponent(values.email.trim().toLowerCase())}&registered=1`)
              }
              className="inline-flex h-10 w-full items-center justify-center rounded-xl bg-[#F43F5E] px-5 text-xs font-semibold text-white hover:bg-[#E11D48]"
            >
              Complete My Profile
            </button>
          </div>
        </div>
      ) : null}
    </>
  );
}
