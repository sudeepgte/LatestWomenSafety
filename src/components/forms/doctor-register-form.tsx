"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, CheckCircle2, Eye, EyeOff, RefreshCw } from "lucide-react";
import { api } from "@/lib/api-client";
import { useToasts } from "@/components/ui/toast";

type FieldName = "name" | "phone" | "email" | "password" | "confirmPassword" | "otp" | "acceptTerms";
type FieldErrors = Partial<Record<FieldName, string>>;

type RegisterResponse = {
  userId: string;
  email?: string;
  message?: string;
};

type OtpRequestResponse = {
  sent: boolean;
  email: string;
  cooldownSeconds: number;
  message: string;
};

type OtpVerifyResponse = {
  verified: boolean;
  email: string;
  emailVerificationToken: string;
  message: string;
};

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const NAME_REGEX = /^[\p{L}\s.'-]+$/u;
const PHONE_10_REGEX = /^\d{10}$/;
const PASSWORD_NUMBER_REGEX = /\d/;
const PASSWORD_SPECIAL_REGEX = /[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>/?`~]/;

function normalizePhone(value: string) {
  return value.trim().replace(/[\s()-]/g, "");
}

function evaluatePasswordStrength(password: string): {
  score: 0 | 1 | 2 | 3 | 4;
  label: "Weak" | "Fair" | "Good" | "Strong";
  barColor: string;
  textColor: string;
} {
  if (!password) {
    return { score: 0, label: "Weak", barColor: "bg-slate-200", textColor: "text-[var(--text-gray)]" };
  }

  let met = 0;
  if (password.length >= 6) met += 1;
  if (PASSWORD_NUMBER_REGEX.test(password)) met += 1;
  if (PASSWORD_SPECIAL_REGEX.test(password)) met += 1;
  if (password.length >= 10 && /[A-Z]/.test(password) && /[a-z]/.test(password)) met += 1;

  if (met <= 1) {
    return { score: 1, label: "Weak", barColor: "bg-red-500", textColor: "text-red-600" };
  }
  if (met === 2) {
    return { score: 2, label: "Fair", barColor: "bg-amber-500", textColor: "text-amber-600" };
  }
  if (met === 3) {
    return { score: 3, label: "Good", barColor: "bg-sky-500", textColor: "text-sky-600" };
  }
  return { score: 4, label: "Strong", barColor: "bg-emerald-500", textColor: "text-emerald-600" };
}

function validateFields(
  values: Record<"name" | "phone" | "email" | "password" | "confirmPassword", string>,
  emailVerified: boolean,
  acceptTerms: boolean,
): FieldErrors {
  const errors: FieldErrors = {};

  const trimmedName = values.name.trim();
  if (!trimmedName) {
    errors.name = "Full name is required.";
  } else if (trimmedName.length < 2) {
    errors.name = "Full name must be at least 2 characters.";
  } else if (trimmedName.length > 80) {
    errors.name = "Full name must be 80 characters or fewer.";
  } else if (!NAME_REGEX.test(trimmedName)) {
    errors.name = "Please enter a valid full name.";
  }

  const normalizedPhone = normalizePhone(values.phone);
  if (!normalizedPhone) {
    errors.phone = "Mobile number is required.";
  } else if (!PHONE_10_REGEX.test(normalizedPhone)) {
    errors.phone = "Enter a valid 10-digit mobile number.";
  }

  const trimmedEmail = values.email.trim();
  if (!trimmedEmail) {
    errors.email = "Email is required.";
  } else if (!EMAIL_REGEX.test(trimmedEmail)) {
    errors.email = "Enter a valid email address.";
  } else if (!emailVerified) {
    errors.email = "Please verify your email address with OTP before creating your account.";
  }

  if (!values.password) {
    errors.password = "Password is required.";
  } else if (
    values.password.length < 6 ||
    values.password.length > 72 ||
    !PASSWORD_NUMBER_REGEX.test(values.password) ||
    !PASSWORD_SPECIAL_REGEX.test(values.password)
  ) {
    errors.password = "At least 6 characters, including a number and a special character (!@#$%^&*)";
  }

  if (!values.confirmPassword) {
    errors.confirmPassword = "Confirm password is required.";
  } else if (values.confirmPassword !== values.password) {
    errors.confirmPassword = "Password and Confirm Password do not match.";
  }

  if (!acceptTerms) {
    errors.acceptTerms = "You must agree to the Terms & Conditions and Privacy Policy.";
  }

  return errors;
}

export function DoctorRegisterForm() {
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
  const [otpSending, setOtpSending] = useState(false);
  const [otpVerifying, setOtpVerifying] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [emailVerified, setEmailVerified] = useState(false);
  const [verifiedEmail, setVerifiedEmail] = useState<string | null>(null);
  const [emailVerificationToken, setEmailVerificationToken] = useState<string | null>(null);

  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [showPreviewPassword, setShowPreviewPassword] = useState(false);
  const [registeredRedirectUrl, setRegisteredRedirectUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!registeredRedirectUrl) return;
    const timer = setTimeout(() => {
      router.push(registeredRedirectUrl);
    }, 2000);
    return () => clearTimeout(timer);
  }, [registeredRedirectUrl, router]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => {
      setCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  const strength = evaluatePasswordStrength(values.password);

  function updateField(field: "name" | "phone" | "email" | "password" | "confirmPassword", value: string) {
    setValues((prev) => ({ ...prev, [field]: value }));
    setFormError(null);
    setErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });

    if (field === "email") {
      const normalized = value.trim().toLowerCase();
      if (verifiedEmail && normalized !== verifiedEmail) {
        setEmailVerified(false);
        setVerifiedEmail(null);
        setEmailVerificationToken(null);
        setOtpSent(false);
        setOtpNotice(null);
        setOtpCode("");
      }
    }
  }

  async function handleSendOtp() {
    if (otpSending || cooldown > 0 || emailVerified) return;
    const trimmedEmail = values.email.trim().toLowerCase();
    if (!trimmedEmail) {
      setErrors((prev) => ({ ...prev, email: "Email is required." }));
      return;
    }
    if (!EMAIL_REGEX.test(trimmedEmail)) {
      setErrors((prev) => ({ ...prev, email: "Enter a valid email address." }));
      return;
    }

    setOtpSending(true);
    setFormError(null);
    setErrors((prev) => {
      const next = { ...prev };
      delete next.email;
      delete next.otp;
      return next;
    });

    try {
      const res = await api<OtpRequestResponse>("/api/auth/doctor-otp/request", {
        method: "POST",
        body: JSON.stringify({ email: trimmedEmail }),
      });
      setOtpSent(true);
      setEmailVerified(false);
      setVerifiedEmail(null);
      setEmailVerificationToken(null);
      setOtpCode("");
      setCooldown(res.cooldownSeconds || 60);
      setOtpNotice(res.message || "OTP has been sent to your registered email address.");
      push(res.message || "OTP has been sent to your registered email address.", "ok");
    } catch (error) {
      const message = error instanceof Error ? error.message : "Could not send OTP.";
      setErrors((prev) => ({ ...prev, email: message }));
      push(message, "err");
    } finally {
      setOtpSending(false);
    }
  }

  async function handleVerifyOtp() {
    if (otpVerifying) return;
    const trimmedEmail = values.email.trim().toLowerCase();
    const cleanedOtp = otpCode.trim();
    if (!/^\d{6}$/.test(cleanedOtp)) {
      setErrors((prev) => ({ ...prev, otp: "Enter the 6-digit OTP." }));
      return;
    }

    setOtpVerifying(true);
    setErrors((prev) => {
      const next = { ...prev };
      delete next.otp;
      return next;
    });

    try {
      const res = await api<OtpVerifyResponse>("/api/auth/doctor-otp/verify", {
        method: "POST",
        body: JSON.stringify({ email: trimmedEmail, code: cleanedOtp }),
      });
      setEmailVerified(true);
      setVerifiedEmail(res.email);
      setEmailVerificationToken(res.emailVerificationToken);
      setOtpNotice("Email verified successfully.");
      setErrors((prev) => {
        const next = { ...prev };
        delete next.email;
        delete next.otp;
        return next;
      });
      push("Email verified successfully.", "ok");
    } catch (error) {
      const message = error instanceof Error ? error.message : "Invalid OTP.";
      setErrors((prev) => ({ ...prev, otp: message }));
      push(message, "err");
    } finally {
      setOtpVerifying(false);
    }
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending || registeredRedirectUrl) return;

    setFormError(null);
    const normalizedEmail = values.email.trim().toLowerCase();
    const isCurrentEmailVerified = Boolean(
      emailVerified && emailVerificationToken && verifiedEmail === normalizedEmail,
    );
    const validationErrors = validateFields(values, isCurrentEmailVerified, acceptTerms);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    setShowPreviewPassword(false);
    setShowPreview(true);
  }

  async function confirmAndRegister() {
    if (pending || registeredRedirectUrl) return;

    setPending(true);
    setFormError(null);
    const normalizedEmail = values.email.trim().toLowerCase();

    try {
      const normalizedPhone = normalizePhone(values.phone);
      const result = await api<RegisterResponse>("/api/auth/register", {
        method: "POST",
        body: JSON.stringify({
          name: values.name.trim(),
          email: normalizedEmail,
          phone: normalizedPhone,
          password: values.password,
          confirmPassword: values.confirmPassword,
          emailVerificationToken,
          role: "DOCTOR",
          acceptTerms: true,
        }),
      });

      const registeredEmail = result.email || normalizedEmail;
      const params = new URLSearchParams({
        email: registeredEmail,
        registered: "1",
      });
      setShowPreview(false);
      setPending(false);
      setRegisteredRedirectUrl(`/doctors/login?${params.toString()}`);
      push("Registered successfully! Redirecting to login…", "ok");
    } catch (error) {
      const message = error instanceof Error ? error.message : "Could not complete registration.";
      setShowPreview(false);
      if (/otp|verify your email/i.test(message)) {
        setErrors((prev) => ({ ...prev, email: message }));
      } else if (/email/i.test(message) && /exist|valid|required/i.test(message)) {
        setErrors((prev) => ({ ...prev, email: message }));
      } else if (/phone|mobile/i.test(message)) {
        setErrors((prev) => ({ ...prev, phone: message }));
      } else if (/match/i.test(message)) {
        setErrors((prev) => ({ ...prev, confirmPassword: message }));
      } else if (/password/i.test(message) || /special character/i.test(message)) {
        setErrors((prev) => ({ ...prev, password: message }));
      } else if (/name/i.test(message)) {
        setErrors((prev) => ({ ...prev, name: message }));
      } else if (/terms/i.test(message)) {
        setErrors((prev) => ({ ...prev, acceptTerms: message }));
      } else {
        setFormError(message);
      }
      push(message, "err");
      setPending(false);
    }
  }

  return (
    <>
    <form className="space-y-4 w-full min-w-0" method="post" noValidate onSubmit={handleSubmit}>
      {formError ? (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700"
        >
          {formError}
        </div>
      ) : null}

      {/* 1. Full name */}
      <div>
        <label htmlFor="doctor-name" className="block text-[13px] font-semibold text-[var(--navy)]">
          Full name <span>*</span>
        </label>
        <input
          id="doctor-name"
          name="name"
          type="text"
          required
          value={values.name}
          onChange={(e) => updateField("name", e.target.value)}
          placeholder="e.g. Dr. Priya Sharma"
          aria-invalid={Boolean(errors.name)}
          aria-describedby={errors.name ? "doctor-name-error" : undefined}
          className={`mt-1.5 w-full text-sm ${errors.name ? "border-red-400 focus:border-red-500" : ""}`}
        />
        {errors.name ? (
          <p id="doctor-name-error" className="mt-1 text-xs font-medium text-red-600">
            {errors.name}
          </p>
        ) : null}
      </div>

      {/* 2. Mobile number */}
      <div>
        <label htmlFor="doctor-phone" className="block text-[13px] font-semibold text-[var(--navy)]">
          Mobile number <span>*</span>
        </label>
        <input
          id="doctor-phone"
          name="phone"
          type="tel"
          inputMode="numeric"
          pattern="\d{10}"
          maxLength={10}
          required
          value={values.phone}
          onChange={(e) => updateField("phone", e.target.value.replace(/\D/g, "").slice(0, 10))}
          placeholder="10-digit mobile"
          aria-invalid={Boolean(errors.phone)}
          aria-describedby={errors.phone ? "doctor-phone-error" : undefined}
          className={`mt-1.5 w-full text-sm ${errors.phone ? "border-red-400 focus:border-red-500" : ""}`}
        />
        {errors.phone ? (
          <p id="doctor-phone-error" className="mt-1 text-xs font-medium text-red-600">
            {errors.phone}
          </p>
        ) : null}
      </div>

      {/* 3. Email + Send OTP */}
      <div>
        <div className="flex items-center justify-between gap-2">
          <label htmlFor="doctor-email" className="block text-[13px] font-semibold text-[var(--navy)]">
            Email <span>*</span>
          </label>
          {emailVerified ? (
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Verified
            </span>
          ) : null}
        </div>
        <div className="mt-1.5 flex flex-col gap-2.5 sm:flex-row sm:items-stretch">
          <input
            id="doctor-email"
            name="email"
            type="email"
            required
            value={values.email}
            onChange={(e) => updateField("email", e.target.value)}
            placeholder="doctor@email.com"
            aria-invalid={Boolean(errors.email)}
            aria-describedby={errors.email ? "doctor-email-error" : undefined}
            className={`flex-1 min-w-0 text-sm ${errors.email ? "border-red-400 focus:border-red-500" : ""}`}
          />
          <button
            type="button"
            onClick={() => void handleSendOtp()}
            disabled={otpSending || cooldown > 0 || emailVerified}
            className="shrink-0 min-h-[44px] rounded-xl border border-[#fecdd3] bg-[#ffe4e6] px-5 text-sm font-semibold text-[#e11d48] transition hover:bg-[#fecdd3]/70 disabled:opacity-60"
          >
            {emailVerified
              ? "Verified"
              : otpSending
                ? "Sending…"
                : cooldown > 0
                  ? `Resend (${cooldown}s)`
                  : otpSent
                    ? "Resend OTP"
                    : "Send OTP"}
          </button>
        </div>
        {errors.email ? (
          <p id="doctor-email-error" className="mt-1 text-xs font-medium text-red-600">
            {errors.email}
          </p>
        ) : null}
      </div>

      {/* OTP Verification Panel */}
      {otpSent && !emailVerified ? (
        <div className="rounded-xl border border-[var(--rose-border)] bg-[var(--rose-soft)]/50 p-3.5 space-y-2.5">
          {otpNotice ? <p className="text-xs font-medium text-[var(--navy)]">{otpNotice}</p> : null}
          <div>
            <label htmlFor="doctor-otp" className="block text-xs font-semibold text-[var(--navy)]">
              Enter 6-digit OTP <span>*</span>
            </label>
            <div className="mt-1.5 flex flex-col gap-2 sm:flex-row sm:items-stretch">
              <input
                id="doctor-otp"
                name="otp"
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={otpCode}
                onChange={(e) => {
                  setOtpCode(e.target.value.replace(/\D/g, "").slice(0, 6));
                  setErrors((prev) => {
                    if (!prev.otp) return prev;
                    const next = { ...prev };
                    delete next.otp;
                    return next;
                  });
                }}
                placeholder="Enter 6-digit OTP"
                aria-invalid={Boolean(errors.otp)}
                aria-describedby={errors.otp ? "doctor-otp-error" : undefined}
                className={`flex-1 min-w-0 font-mono text-sm tracking-widest ${errors.otp ? "border-red-400 focus:border-red-500" : ""}`}
              />
              <button
                type="button"
                onClick={() => void handleVerifyOtp()}
                disabled={otpVerifying || otpCode.trim().length !== 6}
                className="shrink-0 min-h-[44px] rounded-xl bg-[#f43f5e] px-4 text-xs font-semibold text-white transition hover:bg-[#e11d48] disabled:opacity-60"
              >
                {otpVerifying ? "Verifying…" : "Verify OTP"}
              </button>
            </div>
            {errors.otp ? (
              <p id="doctor-otp-error" className="mt-1 text-xs font-medium text-red-600">
                {errors.otp}
              </p>
            ) : null}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-gray)]">
            <span>OTP expires in 5 minutes.</span>
            <button
              type="button"
              onClick={() => void handleSendOtp()}
              disabled={otpSending || cooldown > 0}
              className="inline-flex items-center gap-1 font-semibold text-[#e11d48] hover:underline disabled:opacity-50"
            >
              <RefreshCw className="h-3 w-3" />
              <span>{cooldown > 0 ? `Resend in ${cooldown}s` : "Resend OTP"}</span>
            </button>
          </div>
        </div>
      ) : null}

      {/* 4. Password */}
      <div>
        <label htmlFor="doctor-password" className="block text-[13px] font-semibold text-[var(--navy)]">
          Password <span>*</span>
        </label>
        <div className="relative mt-1.5 flex items-center">
          <input
            id="doctor-password"
            name="password"
            type={showPassword ? "text" : "password"}
            required
            minLength={6}
            value={values.password}
            onChange={(e) => updateField("password", e.target.value)}
            placeholder="Min 6 chars, number + special"
            aria-invalid={Boolean(errors.password)}
            aria-describedby={errors.password ? "doctor-password-error" : "doctor-password-help"}
            className={`has-right-icon w-full text-sm ${errors.password ? "border-red-400 focus:border-red-500" : ""}`}
          />
          <button
            type="button"
            className="absolute right-2.5 z-10 rounded-md p-1.5 text-[var(--text-gray)] hover:text-[var(--navy)]"
            onClick={() => setShowPassword((v) => !v)}
            aria-label={showPassword ? "Hide password" : "Show password"}
          >
            {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>

        {/* 4-segment Password Strength Indicator */}
        <div className="mt-2.5 flex items-center gap-2.5" aria-live="polite">
          <div className="grid flex-1 grid-cols-4 gap-1.5">
            {[1, 2, 3, 4].map((segment) => (
              <span
                key={segment}
                className={`h-1 rounded-full transition-colors ${
                  strength.score >= segment ? strength.barColor : "bg-slate-200"
                }`}
              />
            ))}
          </div>
          <span className={`text-xs font-medium ${strength.textColor}`}>{strength.label}</span>
        </div>

        <p id="doctor-password-help" className="mt-1.5 text-xs text-[var(--text-gray)]">
          At least 6 characters, including a number and a special character (!@#$%^&amp;*)
        </p>

        {errors.password ? (
          <p id="doctor-password-error" className="mt-1 text-xs font-medium text-red-600">
            {errors.password}
          </p>
        ) : null}
      </div>

      {/* 5. Confirm password */}
      <div>
        <label htmlFor="doctor-confirm-password" className="block text-[13px] font-semibold text-[var(--navy)]">
          Confirm password <span>*</span>
        </label>
        <div className="relative mt-1.5 flex items-center">
          <input
            id="doctor-confirm-password"
            name="confirmPassword"
            type={showConfirmPassword ? "text" : "password"}
            required
            minLength={6}
            value={values.confirmPassword}
            onChange={(e) => updateField("confirmPassword", e.target.value)}
            placeholder="Re-enter password"
            aria-invalid={Boolean(errors.confirmPassword)}
            aria-describedby={errors.confirmPassword ? "doctor-confirm-password-error" : undefined}
            className={`has-right-icon w-full text-sm ${errors.confirmPassword ? "border-red-400 focus:border-red-500" : ""}`}
          />
          <button
            type="button"
            className="absolute right-2.5 z-10 rounded-md p-1.5 text-[var(--text-gray)] hover:text-[var(--navy)]"
            onClick={() => setShowConfirmPassword((v) => !v)}
            aria-label={showConfirmPassword ? "Hide confirm password" : "Show confirm password"}
          >
            {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>
        {errors.confirmPassword ? (
          <p id="doctor-confirm-password-error" className="mt-1 text-xs font-medium text-red-600">
            {errors.confirmPassword}
          </p>
        ) : null}
      </div>

      {/* 6. Terms & Conditions */}
      <div className="pt-0.5">
        <div className="flex items-start gap-2.5">
          <input
            id="doctor-accept-terms"
            name="acceptTerms"
            type="checkbox"
            checked={acceptTerms}
            onChange={(e) => {
              setAcceptTerms(e.target.checked);
              setErrors((prev) => {
                if (!prev.acceptTerms) return prev;
                const next = { ...prev };
                delete next.acceptTerms;
                return next;
              });
            }}
            aria-invalid={Boolean(errors.acceptTerms)}
            aria-describedby={errors.acceptTerms ? "doctor-terms-error" : undefined}
            className="mt-0.5 h-4 w-4 shrink-0 rounded border-[var(--border-color)] accent-[#f43f5e] cursor-pointer"
          />
          <label htmlFor="doctor-accept-terms" className="text-[13px] font-normal text-[var(--text-dark)] cursor-pointer leading-snug">
            I agree to the{" "}
            <Link href="/terms" className="font-medium text-[#e11d48] hover:underline">
              Terms &amp; Conditions
            </Link>{" "}
            and{" "}
            <Link href="/privacy" className="font-medium text-[#e11d48] hover:underline">
              Privacy Policy
            </Link>
          </label>
        </div>
        {errors.acceptTerms ? (
          <p id="doctor-terms-error" className="mt-1 text-xs font-medium text-red-600">
            {errors.acceptTerms}
          </p>
        ) : null}
      </div>

      {/* 7. Create account */}
      <div className="pt-1">
        <button
          type="submit"
          disabled={pending}
          className="inline-flex w-full min-h-[46px] items-center justify-center gap-2 rounded-xl bg-[#f43f5e] px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#e11d48] disabled:opacity-60"
        >
          <span>{pending ? "Creating account…" : "Create account"}</span>
          {!pending ? <ArrowRight className="h-4 w-4" aria-hidden="true" /> : null}
        </button>
      </div>

      {/* 8. Sign in link */}
      <p className="pt-1 text-center text-[13px] text-[var(--text-gray)]">
        Already registered?{" "}
        <Link href="/doctors/login" className="font-semibold text-[#e11d48] hover:underline">
          Sign in
        </Link>
      </p>
    </form>

    {showPreview ? (
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="doctor-preview-title"
        className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[2px]"
      >
        <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
          <div className="border-b border-slate-100 pb-4">
            <h2 id="doctor-preview-title" className="text-lg font-bold text-[var(--navy)]">
              Review your details
            </h2>
            <p className="mt-1 text-xs text-[var(--text-gray)]">
              Please verify that all entered credentials are correct before creating your account.
            </p>
          </div>

          <dl className="mt-4 space-y-3 text-sm">
            <div className="flex items-start justify-between gap-4 rounded-xl bg-slate-50 px-3.5 py-2.5">
              <dt className="text-xs font-semibold text-[var(--text-gray)]">Full name</dt>
              <dd className="text-right font-semibold text-[var(--navy)] break-words">
                {values.name.trim()}
              </dd>
            </div>

            <div className="flex items-start justify-between gap-4 rounded-xl bg-slate-50 px-3.5 py-2.5">
              <dt className="text-xs font-semibold text-[var(--text-gray)]">Mobile number</dt>
              <dd className="text-right font-mono font-semibold text-[var(--navy)]">
                {normalizePhone(values.phone)}
              </dd>
            </div>

            <div className="flex items-start justify-between gap-4 rounded-xl bg-slate-50 px-3.5 py-2.5">
              <dt className="text-xs font-semibold text-[var(--text-gray)]">Email</dt>
              <dd className="text-right font-semibold text-[var(--navy)] break-all">
                <span>{values.email.trim().toLowerCase()}</span>
                <span className="mt-0.5 inline-flex items-center justify-end gap-1 text-[11px] font-semibold text-emerald-700 w-full">
                  <CheckCircle2 className="h-3 w-3" />
                  Verified
                </span>
              </dd>
            </div>

            <div className="flex items-center justify-between gap-4 rounded-xl bg-slate-50 px-3.5 py-2.5">
              <dt className="text-xs font-semibold text-[var(--text-gray)]">Password</dt>
              <dd className="flex items-center gap-2 font-mono text-sm font-semibold text-[var(--navy)]">
                <span>
                  {showPreviewPassword
                    ? values.password
                    : "•".repeat(Math.min(values.password.length, 14))}
                </span>
                <button
                  type="button"
                  onClick={() => setShowPreviewPassword((v) => !v)}
                  className="rounded p-1 text-[var(--text-gray)] hover:text-[var(--navy)]"
                  aria-label={showPreviewPassword ? "Hide entered password" : "Show entered password"}
                >
                  {showPreviewPassword ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                </button>
              </dd>
            </div>
          </dl>

          <div className="mt-6 flex flex-col-reverse gap-2.5 sm:flex-row sm:items-center sm:justify-end">
            <button
              type="button"
              disabled={pending}
              onClick={() => setShowPreview(false)}
              className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-[var(--navy)] transition hover:bg-slate-50 disabled:opacity-60"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Go back &amp; edit</span>
            </button>
            <button
              type="button"
              disabled={pending}
              onClick={() => void confirmAndRegister()}
              className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-[#f43f5e] px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#e11d48] disabled:opacity-60"
            >
              <span>{pending ? "Registering…" : "Continue registering"}</span>
              {!pending ? <ArrowRight className="h-4 w-4" aria-hidden="true" /> : null}
            </button>
          </div>
        </div>
      </div>
    ) : null}

    {registeredRedirectUrl ? (
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="doctor-success-title"
        className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[2px]"
      >
        <div className="w-full max-w-sm rounded-2xl border border-emerald-200 bg-white p-6 text-center shadow-xl">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
            <CheckCircle2 className="h-7 w-7" />
          </div>
          <h2 id="doctor-success-title" className="mt-4 text-lg font-bold text-[var(--navy)]">
            Registered successfully
          </h2>
          <p className="mt-1.5 text-sm text-[var(--text-gray)]">
            Your doctor account has been created. Redirecting to the login page…
          </p>
          <button
            type="button"
            onClick={() => router.push(registeredRedirectUrl)}
            className="mt-5 inline-flex w-full min-h-[42px] items-center justify-center gap-2 rounded-xl bg-[#f43f5e] px-4 text-sm font-semibold text-white transition hover:bg-[#e11d48]"
          >
            <span>Go to Login</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    ) : null}
    </>
  );
}
