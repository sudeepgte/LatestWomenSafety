"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  Phone,
  RefreshCw,
  Send,
  User,
  X,
} from "lucide-react";
import { api } from "@/lib/api-client";
import { useToasts } from "@/components/ui/toast";

type FieldName = "name" | "email" | "phone" | "password" | "confirmPassword" | "otp";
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
const PHONE_REGEX = /^\+?[0-9]{10,15}$/;

function normalizePhone(value: string) {
  return value.trim().replace(/[\s()-]/g, "");
}

function validateFields(
  values: Record<Exclude<FieldName, "otp">, string>,
  emailVerified: boolean,
): FieldErrors {
  const errors: FieldErrors = {};

  const trimmedName = values.name.trim();
  if (!trimmedName) {
    errors.name = "Full Name is required.";
  } else if (trimmedName.length < 2) {
    errors.name = "Full Name must be at least 2 characters.";
  } else if (trimmedName.length > 80) {
    errors.name = "Full Name must be 80 characters or fewer.";
  } else if (!NAME_REGEX.test(trimmedName)) {
    errors.name = "Please enter a valid full name.";
  }

  const trimmedEmail = values.email.trim();
  if (!trimmedEmail) {
    errors.email = "Email Address is required.";
  } else if (!EMAIL_REGEX.test(trimmedEmail)) {
    errors.email = "Enter a valid email address.";
  } else if (!emailVerified) {
    errors.email = "Please verify your email address with OTP before completing registration.";
  }

  const normalizedPhone = normalizePhone(values.phone);
  if (!normalizedPhone) {
    errors.phone = "Phone Number is required.";
  } else if (!PHONE_REGEX.test(normalizedPhone)) {
    errors.phone = "Enter a valid phone number (10 to 15 digits).";
  }

  if (!values.password) {
    errors.password = "Password is required.";
  } else if (values.password.length < 6) {
    errors.password = "Password must be at least 6 characters.";
  } else if (values.password.length > 72) {
    errors.password = "Password must be 72 characters or fewer.";
  }

  if (!values.confirmPassword) {
    errors.confirmPassword = "Confirm Password is required.";
  } else if (values.confirmPassword !== values.password) {
    errors.confirmPassword = "Password and Confirm Password do not match.";
  }

  return errors;
}

export function DoctorRegisterForm() {
  const router = useRouter();
  const push = useToasts((state) => state.push);

  const [values, setValues] = useState<Record<Exclude<FieldName, "otp">, string>>({
    name: "",
    email: "",
    phone: "",
    password: "",
    confirmPassword: "",
  });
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
  const [successModal, setSuccessModal] = useState<{ email: string } | null>(null);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => {
      setCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  function updateField(field: Exclude<FieldName, "otp">, value: string) {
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
    if (otpSending || cooldown > 0) return;
    const trimmedEmail = values.email.trim().toLowerCase();
    if (!trimmedEmail) {
      setErrors((prev) => ({ ...prev, email: "Email Address is required." }));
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

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending || successModal) return;

    setFormError(null);
    const normalizedEmail = values.email.trim().toLowerCase();
    const isCurrentEmailVerified = Boolean(
      emailVerified && emailVerificationToken && verifiedEmail === normalizedEmail,
    );
    const validationErrors = validateFields(values, isCurrentEmailVerified);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    setPending(true);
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

      setSuccessModal({
        email: result.email || normalizedEmail,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Could not complete registration.";
      if (/otp|verify your email/i.test(message)) {
        setErrors((prev) => ({ ...prev, email: message }));
      } else if (/email/i.test(message) && /exist|valid|required/i.test(message)) {
        setErrors((prev) => ({ ...prev, email: message }));
      } else if (/phone/i.test(message)) {
        setErrors((prev) => ({ ...prev, phone: message }));
      } else if (/match/i.test(message)) {
        setErrors((prev) => ({ ...prev, confirmPassword: message }));
      } else if (/password/i.test(message)) {
        setErrors((prev) => ({ ...prev, password: message }));
      } else if (/name/i.test(message)) {
        setErrors((prev) => ({ ...prev, name: message }));
      } else {
        setFormError(message);
      }
      push(message, "err");
    } finally {
      setPending(false);
    }
  }

  function handleContinueToLogin() {
    if (!successModal) return;
    const params = new URLSearchParams({ email: successModal.email });
    router.push(`/doctors/login?${params.toString()}`);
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

        <div>
          <label htmlFor="doctor-name" className="block text-xs font-bold text-[var(--navy)] uppercase tracking-wider">
            Full Name <span className="text-[var(--primary-button)]">*</span>
          </label>
          <div className="relative mt-1.5 flex items-center">
            <User className="pointer-events-none absolute left-3.5 h-4 w-4 text-muted z-10" />
            <input
              id="doctor-name"
              name="name"
              type="text"
              required
              value={values.name}
              onChange={(e) => updateField("name", e.target.value)}
              placeholder="Dr. Priya Sharma"
              aria-invalid={Boolean(errors.name)}
              aria-describedby={errors.name ? "doctor-name-error" : undefined}
              className={`has-left-icon w-full text-sm ${errors.name ? "border-red-400 focus:border-red-500" : ""}`}
            />
          </div>
          {errors.name ? (
            <p id="doctor-name-error" className="mt-1 text-xs font-medium text-red-600">
              {errors.name}
            </p>
          ) : null}
        </div>

        <div>
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="doctor-email" className="block text-xs font-bold text-[var(--navy)] uppercase tracking-wider">
              Email Address <span className="text-[var(--primary-button)]">*</span>
            </label>
            {emailVerified ? (
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Verified
              </span>
            ) : null}
          </div>
          <div className="mt-1.5 flex flex-col gap-2 sm:flex-row sm:items-stretch">
            <div className="relative flex-1 min-w-0 flex items-center">
              <Mail className="pointer-events-none absolute left-3.5 h-4 w-4 text-muted z-10" />
              <input
                id="doctor-email"
                name="email"
                type="email"
                required
                value={values.email}
                onChange={(e) => updateField("email", e.target.value)}
                placeholder="doctor@example.com"
                aria-invalid={Boolean(errors.email)}
                aria-describedby={errors.email ? "doctor-email-error" : undefined}
                className={`has-left-icon w-full text-sm ${errors.email ? "border-red-400 focus:border-red-500" : ""}`}
              />
            </div>
            <button
              type="button"
              onClick={() => void handleSendOtp()}
              disabled={otpSending || cooldown > 0 || emailVerified}
              className="btn-secondary shrink-0 min-h-[42px] px-4 text-xs font-bold inline-flex items-center justify-center gap-1.5 disabled:opacity-60"
            >
              <Send className="h-3.5 w-3.5" />
              <span>
                {emailVerified
                  ? "Verified"
                  : otpSending
                    ? "Sending…"
                    : cooldown > 0
                      ? `Resend (${cooldown}s)`
                      : otpSent
                        ? "Resend OTP"
                        : "Send OTP"}
              </span>
            </button>
          </div>
          {errors.email ? (
            <p id="doctor-email-error" className="mt-1 text-xs font-medium text-red-600">
              {errors.email}
            </p>
          ) : null}
        </div>

        {otpSent && !emailVerified ? (
          <div className="rounded-xl border border-[var(--rose-border)] bg-[var(--rose-soft)]/40 p-3.5 space-y-2.5">
            {otpNotice ? (
              <p className="text-xs font-medium text-[var(--navy)]">{otpNotice}</p>
            ) : null}
            <div>
              <label htmlFor="doctor-otp" className="block text-xs font-bold text-[var(--navy)] uppercase tracking-wider">
                Enter 6-Digit OTP <span className="text-[var(--primary-button)]">*</span>
              </label>
              <div className="mt-1.5 flex flex-col gap-2 sm:flex-row sm:items-stretch">
                <div className="relative flex-1 min-w-0 flex items-center">
                  <KeyRound className="pointer-events-none absolute left-3.5 h-4 w-4 text-muted z-10" />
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
                    placeholder="123456"
                    aria-invalid={Boolean(errors.otp)}
                    aria-describedby={errors.otp ? "doctor-otp-error" : undefined}
                    className={`has-left-icon w-full font-mono text-sm tracking-widest ${errors.otp ? "border-red-400 focus:border-red-500" : ""}`}
                  />
                </div>
                <button
                  type="button"
                  onClick={() => void handleVerifyOtp()}
                  disabled={otpVerifying || otpCode.trim().length !== 6}
                  className="bg-brand shrink-0 min-h-[42px] px-4 text-xs font-bold inline-flex items-center justify-center disabled:opacity-60"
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
            <div className="flex items-center justify-between text-xs text-[var(--text-gray)]">
              <span>OTP expires in 5 minutes.</span>
              <button
                type="button"
                onClick={() => void handleSendOtp()}
                disabled={otpSending || cooldown > 0}
                className="inline-flex items-center gap-1 font-semibold text-[var(--primary-button)] hover:underline disabled:opacity-50"
              >
                <RefreshCw className="h-3 w-3" />
                <span>{cooldown > 0 ? `Resend in ${cooldown}s` : "Resend OTP"}</span>
              </button>
            </div>
          </div>
        ) : null}

        <div>
          <label htmlFor="doctor-phone" className="block text-xs font-bold text-[var(--navy)] uppercase tracking-wider">
            Phone Number <span className="text-[var(--primary-button)]">*</span>
          </label>
          <div className="relative mt-1.5 flex items-center">
            <Phone className="pointer-events-none absolute left-3.5 h-4 w-4 text-muted z-10" />
            <input
              id="doctor-phone"
              name="phone"
              type="tel"
              required
              value={values.phone}
              onChange={(e) => updateField("phone", e.target.value)}
              placeholder="+91 98765 43210"
              aria-invalid={Boolean(errors.phone)}
              aria-describedby={errors.phone ? "doctor-phone-error" : undefined}
              className={`has-left-icon w-full text-sm ${errors.phone ? "border-red-400 focus:border-red-500" : ""}`}
            />
          </div>
          {errors.phone ? (
            <p id="doctor-phone-error" className="mt-1 text-xs font-medium text-red-600">
              {errors.phone}
            </p>
          ) : null}
        </div>

        <div>
          <label htmlFor="doctor-password" className="block text-xs font-bold text-[var(--navy)] uppercase tracking-wider">
            Password <span className="text-[var(--primary-button)]">*</span>
          </label>
          <div className="relative mt-1.5 flex items-center">
            <Lock className="pointer-events-none absolute left-3.5 h-4 w-4 text-muted z-10" />
            <input
              id="doctor-password"
              name="password"
              type={showPassword ? "text" : "password"}
              required
              minLength={6}
              value={values.password}
              onChange={(e) => updateField("password", e.target.value)}
              placeholder="Minimum 6 characters"
              aria-invalid={Boolean(errors.password)}
              aria-describedby={errors.password ? "doctor-password-error" : undefined}
              className={`has-left-icon has-right-icon w-full text-sm ${errors.password ? "border-red-400 focus:border-red-500" : ""}`}
            />
            <button
              type="button"
              className="absolute right-2.5 text-muted hover:text-[var(--navy)] z-10 p-1.5 rounded-md"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? "Hide password" : "Show password"}
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          {errors.password ? (
            <p id="doctor-password-error" className="mt-1 text-xs font-medium text-red-600">
              {errors.password}
            </p>
          ) : null}
        </div>

        <div>
          <label htmlFor="doctor-confirm-password" className="block text-xs font-bold text-[var(--navy)] uppercase tracking-wider">
            Confirm Password <span className="text-[var(--primary-button)]">*</span>
          </label>
          <div className="relative mt-1.5 flex items-center">
            <Lock className="pointer-events-none absolute left-3.5 h-4 w-4 text-muted z-10" />
            <input
              id="doctor-confirm-password"
              name="confirmPassword"
              type={showConfirmPassword ? "text" : "password"}
              required
              minLength={6}
              value={values.confirmPassword}
              onChange={(e) => updateField("confirmPassword", e.target.value)}
              placeholder="Re-enter your password"
              aria-invalid={Boolean(errors.confirmPassword)}
              aria-describedby={errors.confirmPassword ? "doctor-confirm-password-error" : undefined}
              className={`has-left-icon has-right-icon w-full text-sm ${errors.confirmPassword ? "border-red-400 focus:border-red-500" : ""}`}
            />
            <button
              type="button"
              className="absolute right-2.5 text-muted hover:text-[var(--navy)] z-10 p-1.5 rounded-md"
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

        <div className="flex items-center gap-2 pt-1">
          <input
            name="show"
            id="doctor-show-password-check"
            type="checkbox"
            className="h-4 w-4 rounded border-line text-[var(--primary-button)]"
            checked={showPassword && showConfirmPassword}
            onChange={(event) => {
              const checked = event.target.checked;
              setShowPassword(checked);
              setShowConfirmPassword(checked);
            }}
          />
          <label htmlFor="doctor-show-password-check" className="text-xs font-medium text-[var(--text-gray)] cursor-pointer">
            Show passwords
          </label>
        </div>

        <div className="rounded-xl bg-[#f8fafc] border border-line p-3 text-xs text-[var(--text-gray)]">
          <p className="font-semibold text-[var(--navy)]">Password standard</p>
          <p className="mt-0.5">Use at least 6 characters and verify your email via OTP before completing registration.</p>
        </div>

        <div className="pt-2">
          <button
            className="bg-brand w-full justify-center min-h-[44px] text-sm font-bold shadow-sm disabled:opacity-60"
            disabled={pending}
            type="submit"
          >
            {pending ? "Creating Account…" : "Complete Registration"}
          </button>
        </div>
      </form>

      {successModal ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="doctor-reg-success-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
        >
          <div className="surface relative w-full max-w-md rounded-2xl border border-[var(--rose-border)] bg-white p-6 shadow-xl">
            <button
              type="button"
              onClick={handleContinueToLogin}
              aria-label="Close popup"
              className="absolute right-4 top-4 rounded-lg p-1.5 text-muted hover:bg-[var(--bg-page)] hover:text-[var(--navy)]"
            >
              <X className="h-4 w-4" />
            </button>
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
              <CheckCircle2 className="h-7 w-7" />
            </div>
            <h2
              id="doctor-reg-success-title"
              className="mt-4 text-center text-xl font-bold text-[var(--navy)]"
            >
              Registration Successful!
            </h2>
            <p className="mt-2 text-center text-sm leading-6 text-[var(--text-gray)]">
              Your doctor account has been created successfully. Please log in to continue.
            </p>
            <div className="mt-6">
              <button
                type="button"
                onClick={handleContinueToLogin}
                className="bg-brand w-full justify-center min-h-[44px] text-sm font-bold shadow-sm"
              >
                Continue to Login
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
