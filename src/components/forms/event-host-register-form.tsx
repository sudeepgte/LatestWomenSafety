"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowRight, CheckCircle2, Eye, EyeOff, RefreshCw } from "lucide-react";
import { api } from "@/lib/api-client";
import { useToasts } from "@/components/ui/toast";

type FieldName = "name" | "phone" | "email" | "password" | "confirmPassword" | "otp" | "acceptTerms";
type FieldErrors = Partial<Record<FieldName, string>>;

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const NAME_REGEX = /^[\p{L}\p{N}\s.'-]+$/u;
const PHONE_10_REGEX = /^\d{10}$/;

function normalizePhone(value: string) {
  return value.trim().replace(/[\s()-]/g, "");
}

export function EventHostRegisterForm() {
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
  const [pending, setPending] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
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

    const trimmedEmail = values.email.trim().toLowerCase();
    if (!trimmedEmail) next.email = "Email address is required.";
    else if (!EMAIL_REGEX.test(trimmedEmail)) next.email = "Enter a valid email address.";
    else if (!emailVerified || verifiedEmail !== trimmedEmail || !emailVerificationToken) {
      next.email = "Please verify your email address with OTP before creating your account.";
    }

    const cleanPhone = normalizePhone(values.phone);
    if (!cleanPhone) next.phone = "Phone number is required.";
    else if (!PHONE_10_REGEX.test(cleanPhone)) next.phone = "Enter a valid 10-digit phone number.";

    if (!values.password) next.password = "Password is required.";
    else if (values.password.length < 6 || values.password.length > 72) {
      next.password = "Password must be between 6 and 72 characters.";
    }

    if (!values.confirmPassword) next.confirmPassword = "Confirm password is required.";
    else if (values.confirmPassword !== values.password) {
      next.confirmPassword = "Password and Confirm Password do not match.";
    }

    if (!acceptTerms) {
      next.acceptTerms = "You must accept the Terms & Conditions and Privacy Policy.";
    }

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
      }>("/api/auth/event-host-otp/request", {
        method: "POST",
        body: JSON.stringify({ email: trimmedEmail }),
      });
      setOtpSent(true);
      setCooldown(res.cooldownSeconds || 30);
      setOtpNotice(res.message);
      setDevOtpHint(res.devOtp || null);
      push("OTP sent to your email address.", "ok");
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
    const cleanCode = otpCode.trim();
    if (!/^\d{6}$/.test(cleanCode)) {
      setErrors((prev) => ({ ...prev, otp: "Enter the 6-digit OTP sent to your email." }));
      return;
    }
    setOtpVerifying(true);
    setErrors((prev) => ({ ...prev, otp: undefined, email: undefined }));
    try {
      const res = await api<{
        verified: boolean;
        email: string;
        emailVerificationToken: string;
        message: string;
      }>("/api/auth/event-host-otp/verify", {
        method: "POST",
        body: JSON.stringify({ email: trimmedEmail, code: cleanCode }),
      });
      setEmailVerified(true);
      setVerifiedEmail(trimmedEmail);
      setEmailVerificationToken(res.emailVerificationToken);
      setOtpNotice("Email verified! You can now complete your registration.");
      push("Email verified successfully.", "ok");
    } catch (error) {
      const message = error instanceof Error ? error.message : "Invalid or expired OTP.";
      setErrors((prev) => ({ ...prev, otp: message }));
      push(message, "err");
    } finally {
      setOtpVerifying(false);
    }
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;

    const nextErrors = validate();
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      setFormError("Please fix the highlighted fields before continuing.");
      return;
    }

    setErrors({});
    setFormError(null);
    setPending(true);
    try {
      await api<{ userId: string; message: string }>("/api/auth/event-host/register", {
        method: "POST",
        body: JSON.stringify({
          name: values.name.trim(),
          email: values.email.trim().toLowerCase(),
          phone: normalizePhone(values.phone),
          password: values.password,
          confirmPassword: values.confirmPassword,
          acceptTerms: true,
          emailVerificationToken,
        }),
      });
      setCreatedSuccess(true);
      push("Event Host account created successfully!", "ok");
    } catch (error) {
      const message = error instanceof Error ? error.message : "Registration failed.";
      setFormError(message);
      push(message, "err");
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <form className="space-y-4" noValidate onSubmit={handleSubmit}>
        {formError ? (
          <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
            {formError}
          </div>
        ) : null}

        <div>
          <label htmlFor="host-reg-name" className="block text-[13px] font-semibold text-[var(--navy)]">
            Full Name <span className="text-red-500">*</span>
          </label>
          <input
            id="host-reg-name"
            name="name"
            required
            value={values.name}
            onChange={(e) => {
              setValues((prev) => ({ ...prev, name: e.target.value }));
              setErrors((prev) => ({ ...prev, name: undefined }));
            }}
            placeholder="e.g. Ananya Deshmukh"
            className="mt-1.5 w-full text-sm"
          />
          {errors.name ? <p className="mt-1 text-xs font-medium text-red-600">{errors.name}</p> : null}
        </div>

        <div>
          <label htmlFor="host-reg-email" className="block text-[13px] font-semibold text-[var(--navy)]">
            Email Address <span className="text-red-500">*</span>
          </label>
          <div className="mt-1.5 flex gap-2">
            <input
              id="host-reg-email"
              name="email"
              type="email"
              required
              disabled={emailVerified}
              value={values.email}
              onChange={(e) => {
                setValues((prev) => ({ ...prev, email: e.target.value }));
                setEmailVerified(false);
                setEmailVerificationToken(null);
                setErrors((prev) => ({ ...prev, email: undefined }));
              }}
              placeholder="organizer@organization.org"
              className="w-full text-sm disabled:bg-slate-50"
            />
            {!emailVerified ? (
              <button
                type="button"
                onClick={handleSendOtp}
                disabled={otpSending || cooldown > 0}
                className="shrink-0 inline-flex items-center gap-1.5 rounded-xl border border-[var(--rose-border)] bg-[var(--rose-soft)] px-3.5 py-2 text-xs font-bold text-[var(--primary-button)] hover:bg-rose-100 disabled:opacity-50 transition"
              >
                {otpSending ? (
                  "Sending..."
                ) : cooldown > 0 ? (
                  <>
                    <RefreshCw className="h-3.5 w-3.5" /> Resend ({cooldown}s)
                  </>
                ) : otpSent ? (
                  "Resend OTP"
                ) : (
                  "Send Email OTP"
                )}
              </button>
            ) : (
              <span className="shrink-0 inline-flex items-center gap-1 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-700">
                <CheckCircle2 className="h-4 w-4" /> Verified
              </span>
            )}
          </div>
          {errors.email ? <p className="mt-1 text-xs font-medium text-red-600">{errors.email}</p> : null}
          {otpNotice ? <p className="mt-1 text-xs font-medium text-emerald-700">{otpNotice}</p> : null}
          {devOtpHint && !emailVerified ? (
            <p className="mt-1 text-[11px] text-slate-500">
              Dev SMTP Preview OTP: <span className="font-mono font-bold text-[var(--navy)]">{devOtpHint}</span>
            </p>
          ) : null}
        </div>

        {otpSent && !emailVerified ? (
          <div className="rounded-xl border border-line bg-slate-50 p-3.5 space-y-2">
            <label htmlFor="host-reg-otp" className="block text-xs font-bold text-[var(--navy)]">
              Enter 6-Digit Email OTP
            </label>
            <div className="flex gap-2">
              <input
                id="host-reg-otp"
                name="otp"
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={otpCode}
                onChange={(e) => {
                  setOtpCode(e.target.value.replace(/\D/g, "").slice(0, 6));
                  setErrors((prev) => ({ ...prev, otp: undefined }));
                }}
                placeholder="6-digit OTP"
                className="w-full text-sm tracking-widest font-mono"
              />
              <button
                type="button"
                onClick={handleVerifyOtp}
                disabled={otpVerifying}
                className="shrink-0 rounded-xl bg-[var(--navy)] px-4 py-2 text-xs font-bold text-white hover:opacity-90 disabled:opacity-50"
              >
                {otpVerifying ? "Verifying..." : "Verify OTP"}
              </button>
            </div>
            {errors.otp ? <p className="text-xs font-medium text-red-600">{errors.otp}</p> : null}
          </div>
        ) : null}

        <div>
          <label htmlFor="host-reg-phone" className="block text-[13px] font-semibold text-[var(--navy)]">
            Phone Number (10 Digits) <span className="text-red-500">*</span>
          </label>
          <input
            id="host-reg-phone"
            name="phone"
            type="tel"
            inputMode="numeric"
            maxLength={10}
            required
            value={values.phone}
            onChange={(e) => {
              setValues((prev) => ({ ...prev, phone: e.target.value.replace(/\D/g, "").slice(0, 10) }));
              setErrors((prev) => ({ ...prev, phone: undefined }));
            }}
            placeholder="9876543210"
            className="mt-1.5 w-full text-sm"
          />
          {errors.phone ? <p className="mt-1 text-xs font-medium text-red-600">{errors.phone}</p> : null}
        </div>

        <div>
          <label htmlFor="host-reg-password" className="block text-[13px] font-semibold text-[var(--navy)]">
            Password <span className="text-red-500">*</span>
          </label>
          <div className="relative mt-1.5 flex items-center">
            <input
              id="host-reg-password"
              name="password"
              type={showPassword ? "text" : "password"}
              required
              value={values.password}
              onChange={(e) => {
                setValues((prev) => ({ ...prev, password: e.target.value }));
                setErrors((prev) => ({ ...prev, password: undefined }));
              }}
              placeholder="Minimum 6 characters"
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

        <div>
          <label htmlFor="host-reg-confirm-password" className="block text-[13px] font-semibold text-[var(--navy)]">
            Confirm Password <span className="text-red-500">*</span>
          </label>
          <div className="relative mt-1.5 flex items-center">
            <input
              id="host-reg-confirm-password"
              name="confirmPassword"
              type={showConfirmPassword ? "text" : "password"}
              required
              value={values.confirmPassword}
              onChange={(e) => {
                setValues((prev) => ({ ...prev, confirmPassword: e.target.value }));
                setErrors((prev) => ({ ...prev, confirmPassword: undefined }));
              }}
              placeholder="Re-enter your password"
              className="w-full pr-10 text-sm"
            />
            <button
              type="button"
              onClick={() => setShowConfirmPassword((v) => !v)}
              className="absolute right-3 text-muted hover:text-[var(--navy)]"
              aria-label={showConfirmPassword ? "Hide confirm password" : "Show confirm password"}
            >
              {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          {errors.confirmPassword ? <p className="mt-1 text-xs font-medium text-red-600">{errors.confirmPassword}</p> : null}
        </div>

        <div className="pt-1">
          <label className="flex items-start gap-2.5 text-xs text-slate-600 cursor-pointer">
            <input
              id="host-reg-terms"
              type="checkbox"
              checked={acceptTerms}
              onChange={(e) => {
                setAcceptTerms(e.target.checked);
                setErrors((prev) => ({ ...prev, acceptTerms: undefined }));
              }}
              className="mt-0.5 h-4 w-4 rounded border-line text-[var(--primary-button)]"
            />
            <span>
              I agree to the{" "}
              <Link href="/terms" className="font-semibold text-[var(--primary-button)] hover:underline">
                Terms &amp; Conditions
              </Link>{" "}
              and{" "}
              <Link href="/privacy" className="font-semibold text-[var(--primary-button)] hover:underline">
                Privacy Policy
              </Link>{" "}
              <span className="text-red-500">*</span>
            </span>
          </label>
          {errors.acceptTerms ? <p className="mt-1 text-xs font-medium text-red-600">{errors.acceptTerms}</p> : null}
        </div>

        <button
          type="submit"
          disabled={pending}
          className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--primary-button)] px-5 py-3 text-sm font-bold text-white shadow-sm hover:bg-[var(--primary-button-hover)] disabled:opacity-60 transition"
        >
          {pending ? "Creating Account..." : "Create Account"}
          <ArrowRight className="h-4 w-4" />
        </button>
      </form>

      {createdSuccess ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0f172a]/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-line bg-white p-6 text-center shadow-2xl space-y-4">
            <div className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-emerald-100 text-emerald-700">
              <CheckCircle2 className="h-8 w-8" />
            </div>
            <h2 className="text-xl font-black text-[var(--navy)]">Account Created</h2>
            <p className="text-sm text-muted">
              Your Event Host account has been created successfully! Please sign in to continue.
            </p>
            <button
              type="button"
              onClick={() => router.push("/women-events/host/login")}
              className="w-full rounded-xl bg-[var(--primary-button)] px-5 py-3 text-sm font-bold text-white hover:bg-[var(--primary-button-hover)] transition"
            >
              Go to Login
            </button>
          </div>
        </div>
      ) : null}
    </>
  );
}
