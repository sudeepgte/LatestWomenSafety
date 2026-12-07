"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Mail,
  Phone,
  RefreshCw,
  Scale,
  ShieldCheck,
  User,
  X,
} from "lucide-react";
import { api } from "@/lib/api-client";
import { setPendingLawyerLoginEmail } from "@/lib/lawyer-auth-handoff";
import { useToasts } from "@/components/ui/toast";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const NAME_REGEX = /^[\p{L}\s.'-]+$/u;
const BAR_ID_REGEX = /^[A-Z]{1,6}(?:\/|-)\d{1,7}[A-Z]?(?:\/|-)\d{4}$/i;
const INDIAN_MOBILE_REGEX = /^[6-9]\d{9}$/;
const PASSWORD_NUMBER_REGEX = /\d/;
const PASSWORD_SPECIAL_REGEX = /[!@#$%^&*]/;

type RegistrationSummary = {
  userId: string;
  name: string;
  email: string;
  phone: string;
  barCouncilId: string;
  emailVerified: boolean;
  status: string;
  createdAt: string;
  termsAccepted: boolean;
};

function normalizeMobileInput(raw: string): string {
  return raw.replace(/\D/g, "").slice(0, 10);
}

function normalizeBarCouncilId(raw: string): string {
  return raw.trim().replace(/\s+/g, "").toUpperCase();
}

function evaluateStrength(password: string) {
  if (!password) {
    return { score: 0, label: "Weak", bar: "bg-slate-200", text: "text-[var(--text-gray)]" };
  }
  let met = 0;
  if (password.length >= 6) met += 1;
  if (PASSWORD_NUMBER_REGEX.test(password)) met += 1;
  if (PASSWORD_SPECIAL_REGEX.test(password)) met += 1;
  if (password.length >= 10 && /[A-Z]/.test(password) && /[a-z]/.test(password)) met += 1;
  if (met <= 1) return { score: 1, label: "Weak", bar: "bg-red-500", text: "text-red-600" };
  if (met === 2) return { score: 2, label: "Fair", bar: "bg-amber-500", text: "text-amber-600" };
  if (met === 3) return { score: 3, label: "Good", bar: "bg-sky-500", text: "text-sky-600" };
  return { score: 4, label: "Strong", bar: "bg-emerald-500", text: "text-emerald-600" };
}

function formatRegistrationDate(iso: string): string {
  try {
    const dt = new Date(iso);
    if (Number.isNaN(dt.getTime())) return "Just now";
    return new Intl.DateTimeFormat("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      timeZone: "Asia/Kolkata",
    }).format(dt);
  } catch {
    return "Just now";
  }
}

export function LawyerRegisterForm() {
  const router = useRouter();
  const push = useToasts((state) => state.push);

  const [name, setName] = useState("");
  const [barCouncilId, setBarCouncilId] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [acceptTerms, setAcceptTerms] = useState(false);

  const [otpCode, setOtpCode] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [otpSentEmail, setOtpSentEmail] = useState<string | null>(null);
  const [otpNotice, setOtpNotice] = useState<string | null>(null);
  const [otpSending, setOtpSending] = useState(false);
  const [otpVerifying, setOtpVerifying] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [emailVerified, setEmailVerified] = useState(false);
  const [verifiedEmail, setVerifiedEmail] = useState<string | null>(null);
  const [emailVerificationToken, setEmailVerificationToken] = useState<string | null>(null);

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [pending, setPending] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const [registeredSummary, setRegisteredSummary] = useState<RegistrationSummary | null>(null);
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [showPreviewCard, setShowPreviewCard] = useState(false);

  const viewDetailsBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setInterval(() => setCooldown((c) => (c <= 1 ? 0 : c - 1)), 1000);
    return () => clearInterval(t);
  }, [cooldown]);

  useEffect(() => {
    if (!showSuccessModal) return;
    const timer = window.setTimeout(() => {
      viewDetailsBtnRef.current?.focus();
    }, 30);

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setShowSuccessModal(false);
        setShowPreviewCard(true);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [showSuccessModal]);

  function clearErr(field: string) {
    setErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  }

  function handleContinueToLogin(targetEmail: string) {
    setPendingLawyerLoginEmail(targetEmail);
    setShowSuccessModal(false);
    router.push("/lawyer/login");
  }

  function handlePhoneChange(rawValue: string) {
    const digitsOnly = normalizeMobileInput(rawValue);
    setPhone(digitsOnly);
    clearErr("form");

    if (digitsOnly.length === 10 && !INDIAN_MOBILE_REGEX.test(digitsOnly)) {
      setErrors((prev) => ({
        ...prev,
        phone: "Please enter a valid 10-digit mobile number.",
      }));
    } else {
      clearErr("phone");
    }
  }

  function handlePhoneBlur() {
    if (!phone) return;
    if (!INDIAN_MOBILE_REGEX.test(phone)) {
      setErrors((prev) => ({
        ...prev,
        phone: "Please enter a valid 10-digit mobile number.",
      }));
    }
  }

  async function handleSendOtp() {
    if (otpSending || cooldown > 0 || emailVerified) return;
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) {
      setErrors((p) => ({ ...p, email: "Email is required." }));
      return;
    }
    if (!EMAIL_REGEX.test(cleanEmail)) {
      setErrors((p) => ({ ...p, email: "Enter a valid email address." }));
      return;
    }

    setOtpSending(true);
    clearErr("email");
    clearErr("otp");
    clearErr("form");
    try {
      const res = await api<{ sent: boolean; cooldownSeconds: number; message: string }>(
        "/api/auth/lawyer-otp/request",
        { method: "POST", body: JSON.stringify({ email: cleanEmail }) },
      );
      setOtpSent(true);
      setOtpSentEmail(cleanEmail);
      setEmailVerified(false);
      setVerifiedEmail(null);
      setEmailVerificationToken(null);
      setOtpCode("");
      setCooldown(res.cooldownSeconds || 60);
      setOtpNotice(res.message || "OTP has been sent to your email address.");
      push(res.message || "OTP sent successfully.", "ok");
    } catch (error) {
      const msg = error instanceof Error ? error.message : "Could not send OTP.";
      setErrors((p) => ({ ...p, email: msg }));
      push(msg, "err");
    } finally {
      setOtpSending(false);
    }
  }

  async function handleVerifyOtp() {
    if (otpVerifying) return;
    const cleanEmail = email.trim().toLowerCase();
    const cleanedOtp = otpCode.trim();
    if (!/^\d{6}$/.test(cleanedOtp)) {
      setErrors((p) => ({ ...p, otp: "Enter the 6-digit OTP." }));
      return;
    }
    setOtpVerifying(true);
    clearErr("otp");
    clearErr("form");
    try {
      const res = await api<{ verified: boolean; email: string; emailVerificationToken: string; message: string }>(
        "/api/auth/lawyer-otp/verify",
        { method: "POST", body: JSON.stringify({ email: cleanEmail, code: cleanedOtp }) },
      );
      setEmailVerified(true);
      setVerifiedEmail(res.email);
      setEmailVerificationToken(res.emailVerificationToken);
      setOtpNotice("Email verified successfully.");
      clearErr("email");
      clearErr("otp");
      push("Email verified successfully.", "ok");
    } catch (error) {
      const msg = error instanceof Error ? error.message : "Invalid OTP.";
      setErrors((p) => ({ ...p, otp: msg }));
      push(msg, "err");
    } finally {
      setOtpVerifying(false);
    }
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (pending || showSuccessModal || showPreviewCard) return;

    const nextErrs: Record<string, string> = {};
    const cleanName = name.trim();
    if (!cleanName) {
      nextErrs.name = "Lawyer Name is required.";
    } else if (
      cleanName.length < 2 ||
      cleanName.length > 80 ||
      !NAME_REGEX.test(cleanName) ||
      cleanName.replace(/[\s.'-]/g, "").length < 2
    ) {
      nextErrs.name = "Please enter a valid lawyer name.";
    }

    const cleanBarId = normalizeBarCouncilId(barCouncilId);
    if (!cleanBarId) {
      nextErrs.barCouncilId = "Bar Council Enrollment ID is required.";
    } else if (!BAR_ID_REGEX.test(cleanBarId)) {
      nextErrs.barCouncilId =
        "Enter a valid Bar Council Enrollment ID (e.g. MAH/1234/2020, D/456/2019, KAR/789/2021).";
    }

    const cleanPhone = normalizeMobileInput(phone);
    if (!INDIAN_MOBILE_REGEX.test(cleanPhone)) {
      nextErrs.phone = "Please enter a valid 10-digit mobile number.";
    }

    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !EMAIL_REGEX.test(cleanEmail)) {
      nextErrs.email = "Enter a valid email address.";
    } else if (!emailVerified || !emailVerificationToken || verifiedEmail !== cleanEmail) {
      nextErrs.email = "Please verify your email address with OTP before creating your account.";
    }

    if (
      password.length < 6 ||
      password.length > 72 ||
      !PASSWORD_NUMBER_REGEX.test(password) ||
      !PASSWORD_SPECIAL_REGEX.test(password)
    ) {
      nextErrs.password = "At least 6 characters, including a number and a special character (!@#$%^&*)";
    }

    if (!confirmPassword) {
      nextErrs.confirmPassword = "Confirm Password is required.";
    } else if (confirmPassword !== password) {
      nextErrs.confirmPassword = "Password and Confirm Password do not match.";
    }

    if (!acceptTerms) {
      nextErrs.acceptTerms = "You must agree to the Terms & Conditions and Privacy Policy.";
    }

    if (Object.keys(nextErrs).length > 0) {
      setErrors(nextErrs);
      return;
    }

    setErrors({});
    setPending(true);
    try {
      const res = await api<RegistrationSummary & { message?: string }>("/api/auth/lawyer/register", {
        method: "POST",
        body: JSON.stringify({
          name: cleanName,
          barCouncilId: cleanBarId,
          phone: cleanPhone,
          email: cleanEmail,
          password,
          confirmPassword,
          emailVerificationToken,
          acceptTerms: true,
        }),
      });

      const summary: RegistrationSummary = {
        userId: res.userId,
        name: res.name || cleanName,
        email: res.email || cleanEmail,
        phone: res.phone || cleanPhone,
        barCouncilId: res.barCouncilId || cleanBarId,
        emailVerified: Boolean(res.emailVerified ?? true),
        status: res.status || "PENDING_VERIFICATION",
        createdAt: res.createdAt || new Date().toISOString(),
        termsAccepted: Boolean(res.termsAccepted ?? true),
      };

      setRegisteredSummary(summary);
      setShowSuccessModal(true);
      push("Lawyer account created successfully.", "ok");
    } catch (error) {
      const msg = error instanceof Error ? error.message : "Could not create account. Please try again.";
      const fieldErrs: Record<string, string> = {};
      if (/bar council|enrollment/i.test(msg)) {
        fieldErrs.barCouncilId = msg;
      } else if (/phone|mobile/i.test(msg)) {
        fieldErrs.phone = msg;
      } else if (/otp|verify your email/i.test(msg)) {
        fieldErrs.email = msg;
      } else if (/email/i.test(msg)) {
        fieldErrs.email = msg;
      } else if (/match/i.test(msg)) {
        fieldErrs.confirmPassword = msg;
      } else if (/password|special character/i.test(msg)) {
        fieldErrs.password = msg;
      } else if (/name/i.test(msg)) {
        fieldErrs.name = msg;
      } else if (/terms/i.test(msg)) {
        fieldErrs.acceptTerms = msg;
      } else {
        fieldErrs.form = msg;
      }
      setErrors(fieldErrs);
      push(msg, "err");
    } finally {
      setPending(false);
    }
  }

  const strength = evaluateStrength(password);
  const passwordMismatchLive = confirmPassword.length > 0 && confirmPassword !== password;
  const passwordMatchLive = confirmPassword.length > 0 && confirmPassword === password;

  if (showPreviewCard && registeredSummary) {
    return (
      <section aria-label="Lawyer Registration Summary" className="space-y-5">
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 px-4 py-3.5 flex items-start gap-3">
          <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
            <CheckCircle2 className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <h2 className="text-base font-bold text-[var(--navy)]">Lawyer Registration Summary</h2>
            <p className="mt-0.5 text-xs font-medium text-emerald-800">Account Created Successfully</p>
          </div>
        </div>

        <dl className="divide-y divide-slate-100 rounded-2xl border border-slate-200/90 bg-slate-50/40 px-4 py-1 text-sm">
          <div className="flex flex-col gap-1 py-3 sm:flex-row sm:items-center sm:justify-between">
            <dt className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-[var(--text-gray)]">
              <User className="h-3.5 w-3.5 text-[#e11d48]" />
              Full Name
            </dt>
            <dd className="font-semibold text-[var(--navy)] break-words">{registeredSummary.name}</dd>
          </div>

          <div className="flex flex-col gap-1 py-3 sm:flex-row sm:items-center sm:justify-between">
            <dt className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-[var(--text-gray)]">
              <Scale className="h-3.5 w-3.5 text-[#e11d48]" />
              Enrollment ID
            </dt>
            <dd className="font-mono font-semibold text-[var(--navy)]">{registeredSummary.barCouncilId}</dd>
          </div>

          <div className="flex flex-col gap-1 py-3 sm:flex-row sm:items-center sm:justify-between">
            <dt className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-[var(--text-gray)]">
              <Phone className="h-3.5 w-3.5 text-[#e11d48]" />
              Mobile Number
            </dt>
            <dd className="font-semibold text-[var(--navy)]">{registeredSummary.phone}</dd>
          </div>

          <div className="flex flex-col gap-1 py-3 sm:flex-row sm:items-center sm:justify-between">
            <dt className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-[var(--text-gray)]">
              <Mail className="h-3.5 w-3.5 text-[#e11d48]" />
              Email Address
            </dt>
            <dd className="font-semibold text-[var(--navy)] break-all">{registeredSummary.email}</dd>
          </div>

          <div className="flex flex-col gap-1 py-3 sm:flex-row sm:items-center sm:justify-between">
            <dt className="text-xs font-semibold uppercase tracking-wide text-[var(--text-gray)]">Email Status</dt>
            <dd>
              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                <CheckCircle2 className="h-3.5 w-3.5" />
                {registeredSummary.emailVerified ? "Verified" : "Pending"}
              </span>
            </dd>
          </div>

          <div className="flex flex-col gap-1 py-3 sm:flex-row sm:items-center sm:justify-between">
            <dt className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-[var(--text-gray)]">
              <Calendar className="h-3.5 w-3.5 text-[#e11d48]" />
              Registration Date
            </dt>
            <dd className="font-medium text-[var(--navy)]">{formatRegistrationDate(registeredSummary.createdAt)}</dd>
          </div>

          <div className="flex flex-col gap-1 py-3 sm:flex-row sm:items-center sm:justify-between">
            <dt className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-[var(--text-gray)]">
              <ShieldCheck className="h-3.5 w-3.5 text-[#e11d48]" />
              Account Status
            </dt>
            <dd>
              <span className="inline-flex items-center rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                Registered · Pending Verification
              </span>
            </dd>
          </div>

          <div className="flex flex-col gap-1 py-3 sm:flex-row sm:items-center sm:justify-between">
            <dt className="text-xs font-semibold uppercase tracking-wide text-[var(--text-gray)]">
              Terms &amp; Conditions
            </dt>
            <dd className="text-xs font-semibold text-emerald-700">
              {registeredSummary.termsAccepted ? "Accepted" : "Not Accepted"}
            </dd>
          </div>
        </dl>

        <p className="rounded-xl border border-[#fecdd3] bg-[#fff1f2] px-3.5 py-2.5 text-xs leading-relaxed text-[var(--text-dark)]">
          Sign in to complete your professional profile and submit your Bar Council credentials for administrative verification.
        </p>

        <div className="flex flex-col gap-2.5 pt-1">
          <button
            type="button"
            onClick={() => handleContinueToLogin(registeredSummary.email)}
            className="inline-flex w-full min-h-[46px] items-center justify-center gap-2 rounded-xl bg-[#f43f5e] px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#e11d48] active:scale-[0.99]"
          >
            <span>Continue to Lawyer Login</span>
            <ArrowRight className="h-4 w-4" />
          </button>

          <Link
            href="/"
            className="inline-flex w-full min-h-[44px] items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-[var(--navy)] transition hover:bg-slate-50 active:bg-slate-100"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back to Home</span>
          </Link>
        </div>
      </section>
    );
  }

  return (
    <>
      <form className="space-y-4 w-full min-w-0" method="post" noValidate onSubmit={(e) => void handleSubmit(e)}>
        {errors.form ? (
          <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
            {errors.form}
          </div>
        ) : null}

        {/* 1. Lawyer Name */}
        <div>
          <label htmlFor="lawyer-name" className="block text-[13px] font-semibold text-[var(--navy)]">
            Lawyer Name <span className="text-[#e11d48]">*</span>
          </label>
          <input
            id="lawyer-name"
            name="name"
            type="text"
            required
            autoComplete="name"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              clearErr("name");
              clearErr("form");
            }}
            placeholder="e.g. Adv. Meera Nair"
            aria-invalid={Boolean(errors.name)}
            aria-describedby={errors.name ? "lawyer-name-error" : undefined}
            className={`mt-1.5 w-full text-sm transition ${errors.name ? "border-red-400 focus:border-red-500" : ""}`}
          />
          {errors.name ? (
            <p id="lawyer-name-error" className="mt-1 text-xs font-medium text-red-600">
              {errors.name}
            </p>
          ) : null}
        </div>

        {/* 2. Bar Council Enrollment ID */}
        <div>
          <label htmlFor="lawyer-bar-id" className="block text-[13px] font-semibold text-[var(--navy)]">
            Bar Council Enrollment ID <span className="text-[#e11d48]">*</span>
          </label>
          <input
            id="lawyer-bar-id"
            name="barCouncilId"
            type="text"
            required
            value={barCouncilId}
            onChange={(e) => {
              setBarCouncilId(e.target.value);
              clearErr("barCouncilId");
              clearErr("form");
            }}
            onBlur={() => {
              if (barCouncilId.trim()) {
                setBarCouncilId(normalizeBarCouncilId(barCouncilId));
              }
            }}
            placeholder="e.g. MAH/1234/2020"
            aria-invalid={Boolean(errors.barCouncilId)}
            aria-describedby={errors.barCouncilId ? "lawyer-bar-id-error" : "lawyer-bar-id-hint"}
            className={`mt-1.5 w-full uppercase text-sm transition ${errors.barCouncilId ? "border-red-400 focus:border-red-500" : ""}`}
          />
          <p id="lawyer-bar-id-hint" className="mt-1 text-xs text-[var(--text-gray)]">
            Format examples: MAH/1234/2020, D/456/2019, KAR/789/2021
          </p>
          {errors.barCouncilId ? (
            <p id="lawyer-bar-id-error" className="mt-1 text-xs font-medium text-red-600">
              {errors.barCouncilId}
            </p>
          ) : null}
        </div>

        {/* 3. Mobile Number */}
        <div>
          <label htmlFor="lawyer-phone" className="block text-[13px] font-semibold text-[var(--navy)]">
            Mobile Number <span className="text-[#e11d48]">*</span>
          </label>
          <input
            id="lawyer-phone"
            name="phone"
            type="tel"
            inputMode="numeric"
            autoComplete="tel-national"
            maxLength={10}
            pattern="[6-9][0-9]{9}"
            required
            value={phone}
            onChange={(e) => handlePhoneChange(e.target.value)}
            onBlur={handlePhoneBlur}
            placeholder="10-digit mobile number"
            aria-invalid={Boolean(errors.phone)}
            aria-describedby={errors.phone ? "lawyer-phone-error" : "lawyer-phone-hint"}
            className={`mt-1.5 w-full text-sm transition ${errors.phone ? "border-red-400 focus:border-red-500" : ""}`}
          />
          <p id="lawyer-phone-hint" className="mt-1 text-xs text-[var(--text-gray)]">
            Enter a 10-digit Indian mobile number starting with 6, 7, 8, or 9.
          </p>
          {errors.phone ? (
            <p id="lawyer-phone-error" className="mt-1 text-xs font-medium text-red-600">
              {errors.phone}
            </p>
          ) : null}
        </div>

        {/* 4. Email + Send Email OTP */}
        <div>
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="lawyer-email" className="block text-[13px] font-semibold text-[var(--navy)]">
              Email <span className="text-[#e11d48]">*</span>
            </label>
            {emailVerified ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Verified
              </span>
            ) : null}
          </div>
          <div className="mt-1.5 flex flex-col gap-2 sm:flex-row sm:items-stretch">
            <input
              id="lawyer-email"
              name="email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => {
                const val = e.target.value;
                const normalized = val.trim().toLowerCase();
                setEmail(val);
                clearErr("email");
                clearErr("form");
                if ((verifiedEmail && normalized !== verifiedEmail) || (otpSentEmail && normalized !== otpSentEmail)) {
                  setEmailVerified(false);
                  setVerifiedEmail(null);
                  setEmailVerificationToken(null);
                  setOtpSent(false);
                  setOtpSentEmail(null);
                  setOtpNotice(null);
                  setOtpCode("");
                  setCooldown(0);
                }
              }}
              placeholder="advocate@email.com"
              aria-invalid={Boolean(errors.email)}
              aria-describedby={errors.email ? "lawyer-email-error" : undefined}
              className={`flex-1 min-w-0 text-sm transition ${errors.email ? "border-red-400 focus:border-red-500" : ""}`}
            />
            <button
              type="button"
              onClick={() => void handleSendOtp()}
              disabled={otpSending || cooldown > 0 || emailVerified}
              className="shrink-0 min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#fecdd3] bg-[#fff1f2] px-4 text-sm font-semibold text-[#e11d48] transition hover:bg-[#ffe4e6] active:scale-[0.99] disabled:opacity-60"
            >
              {otpSending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              <span>
                {emailVerified
                  ? "Verified"
                  : otpSending
                    ? "Sending…"
                    : cooldown > 0
                      ? `Resend (${cooldown}s)`
                      : "Send Email OTP"}
              </span>
            </button>
          </div>
          {errors.email ? (
            <p id="lawyer-email-error" className="mt-1 text-xs font-medium text-red-600">
              {errors.email}
            </p>
          ) : null}
        </div>

        {otpSent && !emailVerified ? (
          <div className="rounded-xl border border-[var(--rose-border)] bg-[var(--rose-soft)]/70 p-3.5 space-y-2.5">
            {otpNotice ? <p className="text-xs font-medium text-[var(--navy)]">{otpNotice}</p> : null}
            <div>
              <label htmlFor="lawyer-otp" className="block text-xs font-semibold text-[var(--navy)]">
                Enter 6-digit OTP <span className="text-[#e11d48]">*</span>
              </label>
              <div className="mt-1.5 flex flex-col gap-2 sm:flex-row sm:items-stretch">
                <input
                  id="lawyer-otp"
                  name="otp"
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={otpCode}
                  onChange={(e) => {
                    setOtpCode(e.target.value.replace(/\D/g, "").slice(0, 6));
                    clearErr("otp");
                  }}
                  placeholder="Enter 6-digit OTP"
                  aria-invalid={Boolean(errors.otp)}
                  aria-describedby={errors.otp ? "lawyer-otp-error" : undefined}
                  className={`flex-1 min-w-0 font-mono text-sm tracking-widest ${errors.otp ? "border-red-400 focus:border-red-500" : ""}`}
                />
                <button
                  type="button"
                  onClick={() => void handleVerifyOtp()}
                  disabled={otpVerifying || otpCode.trim().length !== 6}
                  className="shrink-0 min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#f43f5e] px-5 text-xs font-semibold text-white transition hover:bg-[#e11d48] active:scale-[0.99] disabled:opacity-60"
                >
                  {otpVerifying ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                  <span>{otpVerifying ? "Verifying…" : "Verify"}</span>
                </button>
              </div>
              {errors.otp ? (
                <p id="lawyer-otp-error" className="mt-1 text-xs font-medium text-red-600">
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

        {/* 5. Password */}
        <div>
          <label htmlFor="lawyer-password" className="block text-[13px] font-semibold text-[var(--navy)]">
            Password <span className="text-[#e11d48]">*</span>
          </label>
          <div className="relative mt-1.5 flex items-center">
            <input
              id="lawyer-password"
              name="password"
              type={showPassword ? "text" : "password"}
              required
              autoComplete="new-password"
              minLength={6}
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                clearErr("password");
                clearErr("confirmPassword");
                clearErr("form");
              }}
              placeholder="Min 6 chars, number + special"
              aria-invalid={Boolean(errors.password)}
              aria-describedby={errors.password ? "lawyer-password-error" : undefined}
              className={`has-right-icon w-full text-sm transition ${errors.password ? "border-red-400 focus:border-red-500" : ""}`}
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
          <div className="mt-2 flex items-center gap-2.5">
            <div className="grid flex-1 grid-cols-4 gap-1.5">
              {[1, 2, 3, 4].map((seg) => (
                <span
                  key={seg}
                  className={`h-1.5 rounded-full transition-colors ${strength.score >= seg ? strength.bar : "bg-slate-200"}`}
                />
              ))}
            </div>
            <span className={`text-xs font-semibold ${strength.text}`}>{strength.label}</span>
          </div>
          <p className="mt-1 text-xs text-[var(--text-gray)]">
            At least 6 characters, including a number and a special character (!@#$%^&amp;*)
          </p>
          {errors.password ? (
            <p id="lawyer-password-error" className="mt-1 text-xs font-medium text-red-600">
              {errors.password}
            </p>
          ) : null}
        </div>

        {/* 6. Confirm Password */}
        <div>
          <label htmlFor="lawyer-confirm-password" className="block text-[13px] font-semibold text-[var(--navy)]">
            Confirm Password <span className="text-[#e11d48]">*</span>
          </label>
          <div className="relative mt-1.5 flex items-center">
            <input
              id="lawyer-confirm-password"
              name="confirmPassword"
              type={showConfirmPassword ? "text" : "password"}
              required
              autoComplete="new-password"
              minLength={6}
              value={confirmPassword}
              onChange={(e) => {
                setConfirmPassword(e.target.value);
                clearErr("confirmPassword");
                clearErr("form");
              }}
              placeholder="Re-enter password"
              aria-invalid={Boolean(errors.confirmPassword || passwordMismatchLive)}
              aria-describedby={
                errors.confirmPassword || passwordMismatchLive ? "lawyer-confirm-password-error" : undefined
              }
              className={`has-right-icon w-full text-sm transition ${
                errors.confirmPassword || passwordMismatchLive ? "border-red-400 focus:border-red-500" : ""
              }`}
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
          {errors.confirmPassword || passwordMismatchLive ? (
            <p id="lawyer-confirm-password-error" className="mt-1 text-xs font-medium text-red-600">
              {errors.confirmPassword || "Password and Confirm Password do not match."}
            </p>
          ) : passwordMatchLive ? (
            <p className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Passwords match
            </p>
          ) : null}
        </div>

        {/* 7. Terms and Conditions */}
        <div>
          <div className="flex items-start gap-2.5">
            <input
              id="lawyer-accept-terms"
              name="acceptTerms"
              type="checkbox"
              checked={acceptTerms}
              onChange={(e) => {
                setAcceptTerms(e.target.checked);
                clearErr("acceptTerms");
              }}
              className="mt-0.5 h-4 w-4 shrink-0 rounded border-[var(--border-color)] accent-[#f43f5e] cursor-pointer"
            />
            <label
              htmlFor="lawyer-accept-terms"
              className="text-[13px] font-normal text-[var(--text-dark)] cursor-pointer leading-snug"
            >
              I have read and agree to the{" "}
              <Link href="/terms" className="font-medium text-[#e11d48] hover:underline">
                Terms &amp; Conditions
              </Link>{" "}
              and{" "}
              <Link href="/privacy" className="font-medium text-[#e11d48] hover:underline">
                Privacy Policy
              </Link>
              .
            </label>
          </div>
          {errors.acceptTerms ? <p className="mt-1 text-xs font-medium text-red-600">{errors.acceptTerms}</p> : null}
        </div>

        <button
          type="submit"
          disabled={pending}
          className="inline-flex w-full min-h-[46px] items-center justify-center gap-2 rounded-xl bg-[#f43f5e] px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#e11d48] active:scale-[0.99] disabled:opacity-60"
        >
          {pending ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Creating Account…</span>
            </>
          ) : (
            "Create Account"
          )}
        </button>

        <p className="pt-1 text-center text-[13px] text-[var(--text-gray)]">
          Already registered?{" "}
          <Link href="/lawyer/login" className="font-semibold text-[#e11d48] hover:underline">
            Sign in
          </Link>
        </p>

        <div className="pt-1">
          <Link
            href="/"
            className="inline-flex w-full min-h-[44px] items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-[var(--navy)] transition hover:bg-slate-50 active:bg-slate-100"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back to Home</span>
          </Link>
        </div>
      </form>

      {showSuccessModal && registeredSummary ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="lawyer-reg-success-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs animate-in fade-in duration-200"
        >
          <div className="relative w-full max-w-md rounded-2xl border border-[#fecdd3] bg-white p-6 shadow-2xl sm:p-7">
            <button
              type="button"
              onClick={() => {
                setShowSuccessModal(false);
                setShowPreviewCard(true);
              }}
              aria-label="Close popup and view registration details"
              className="absolute right-4 top-4 rounded-lg p-1.5 text-[var(--text-gray)] transition hover:bg-slate-100 hover:text-[var(--navy)]"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 ring-8 ring-emerald-50/70 text-emerald-600 transition-transform duration-300 scale-100">
              <CheckCircle2 className="h-8 w-8 animate-pulse" />
            </div>

            <h2
              id="lawyer-reg-success-title"
              className="mt-4 text-center text-xl font-bold tracking-tight text-[var(--navy)]"
            >
              Registration Successful!
            </h2>

            <p className="mt-2.5 text-center text-sm leading-relaxed text-[var(--text-gray)]">
              Your lawyer account has been created successfully. Please review your registered details and sign in to
              continue your professional profile setup.
            </p>

            <div className="mt-6 flex flex-col gap-2.5">
              <button
                ref={viewDetailsBtnRef}
                type="button"
                onClick={() => {
                  setShowSuccessModal(false);
                  setShowPreviewCard(true);
                }}
                className="inline-flex w-full min-h-[46px] items-center justify-center rounded-xl bg-[#f43f5e] px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#e11d48] active:scale-[0.99]"
              >
                View Registration Details
              </button>

              <button
                type="button"
                onClick={() => handleContinueToLogin(registeredSummary.email)}
                className="inline-flex w-full min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#fecdd3] bg-[#fff1f2] px-5 text-sm font-semibold text-[#e11d48] transition hover:bg-[#ffe4e6] active:scale-[0.99]"
              >
                <span>Continue to Login</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
