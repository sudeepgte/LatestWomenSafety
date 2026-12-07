"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowLeft, CheckCircle2, Eye, EyeOff, RefreshCw, ShieldCheck } from "lucide-react";
import { api, ApiClientError } from "@/lib/api-client";
import { BrandLogo } from "@/components/common/brand-logo";
import { useToasts } from "@/components/ui/toast";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const NAME_REGEX = /^[\p{L}\s.'-]+$/u;
const BAR_ID_REGEX = /^[A-Z]{1,6}\/\d{1,6}\/\d{4}$/i;
const PHONE_IN_REGEX = /^[6-9]\d{9}$/;
const PASSWORD_NUMBER_REGEX = /\d/;
const PASSWORD_SPECIAL_REGEX = /[!@#$%^&*]/;

function sanitizePhoneDigits(raw: string): string {
  let digits = raw.replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) digits = digits.slice(2);
  else if (digits.length === 11 && digits.startsWith("0")) digits = digits.slice(1);
  return digits.slice(0, 10);
}

function evaluateStrength(password: string) {
  if (!password) return { score: 0, label: "Weak", bar: "bg-slate-200", text: "text-[var(--text-gray)]" };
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
  const [successModal, setSuccessModal] = useState<{
    name: string;
    barCouncilId: string;
    email: string;
    phone: string;
  } | null>(null);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setInterval(() => setCooldown((c) => (c <= 1 ? 0 : c - 1)), 1000);
    return () => clearInterval(t);
  }, [cooldown]);

  function focusField(fieldKey: string) {
    const idMap: Record<string, string> = {
      name: "lawyer-name",
      barCouncilId: "lawyer-bar-id",
      phone: "lawyer-phone",
      email: "lawyer-email",
      otp: "lawyer-otp",
      password: "lawyer-password",
      confirmPassword: "lawyer-confirm-password",
      acceptTerms: "lawyer-accept-terms",
    };
    const el = document.getElementById(idMap[fieldKey] || "");
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
      el.focus();
    }
  }

  function clearErr(field: string) {
    setErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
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
    try {
      const res = await api<{ sent: boolean; cooldownSeconds: number; message: string }>(
        "/api/auth/lawyer-otp/request",
        { method: "POST", body: JSON.stringify({ email: cleanEmail }) },
      );
      setOtpSent(true);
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
    if (pending || successModal) return;

    const nextErrs: Record<string, string> = {};
    const cleanName = name.trim();
    if (!cleanName || cleanName.length < 2 || cleanName.length > 80 || !NAME_REGEX.test(cleanName)) {
      nextErrs.name = "Enter your full professional name (2–80 characters, letters only).";
    }

    const cleanBarId = barCouncilId.trim().toUpperCase();
    const barParts = cleanBarId.split("/");
    const barYear = Number(barParts[barParts.length - 1]);
    const currentYear = new Date().getFullYear();
    if (!BAR_ID_REGEX.test(cleanBarId)) {
      nextErrs.barCouncilId = "Enter a valid Bar Council Enrollment ID (e.g. MAH/1234/2020, D/456/2019, KAR/789/2021).";
    } else if (!Number.isInteger(barYear) || barYear < 1950 || barYear > currentYear) {
      nextErrs.barCouncilId = `Enrollment year must be between 1950 and ${currentYear}.`;
    }

    const cleanPhone = sanitizePhoneDigits(phone);
    if (!PHONE_IN_REGEX.test(cleanPhone)) {
      nextErrs.phone = "Enter a valid 10-digit Indian mobile number starting with 6, 7, 8, or 9.";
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

    if (!confirmPassword || confirmPassword !== password) {
      nextErrs.confirmPassword = "Password and Confirm Password do not match.";
    }

    if (!acceptTerms) {
      nextErrs.acceptTerms = "You must agree to the Terms & Conditions and Privacy Policy.";
    }

    if (Object.keys(nextErrs).length > 0) {
      setErrors(nextErrs);
      const firstKey = Object.keys(nextErrs)[0];
      if (firstKey) focusField(firstKey);
      return;
    }

    setErrors({});
    setPending(true);
    try {
      const res = await api<{
        userId: string;
        email: string;
        name?: string;
        phone?: string;
        barCouncilId?: string;
      }>("/api/auth/lawyer/register", {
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
      setSuccessModal({
        name: res.name || cleanName,
        barCouncilId: res.barCouncilId || cleanBarId,
        email: res.email || cleanEmail,
        phone: res.phone || cleanPhone,
      });
    } catch (error) {
      const code = error instanceof ApiClientError ? error.code : "";
      const msg = error instanceof Error ? error.message : "Could not create account.";
      if (code === "PHONE_IN_USE" || msg.toLowerCase().includes("phone")) {
        setErrors({ phone: msg });
        focusField("phone");
      } else if (code === "EMAIL_IN_USE" || msg.toLowerCase().includes("email")) {
        setErrors({ email: msg });
        focusField("email");
      } else if (code === "BAR_ID_IN_USE" || msg.toLowerCase().includes("bar council")) {
        setErrors({ barCouncilId: msg });
        focusField("barCouncilId");
      } else {
        setErrors({ form: msg });
      }
      push(msg, "err");
    } finally {
      setPending(false);
    }
  }

  const strength = evaluateStrength(password);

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
            Lawyer Name <span>*</span>
          </label>
          <input
            id="lawyer-name"
            name="name"
            type="text"
            maxLength={80}
            required
            value={name}
            onChange={(e) => {
              const filtered = e.target.value.replace(/[^\p{L}\s.'-]/gu, "").slice(0, 80);
              setName(filtered);
              clearErr("name");
            }}
            placeholder="e.g. Adv. Meera Nair"
            className={`mt-1.5 w-full text-sm ${errors.name ? "border-red-400" : ""}`}
          />
          <p className="mt-1 text-xs text-[var(--text-gray)]">
            Enter your full professional name as it appears on your legal credentials.
          </p>
          {errors.name ? <p className="mt-1 text-xs font-medium text-red-600">{errors.name}</p> : null}
        </div>

        {/* 2. Bar Council Enrollment ID */}
        <div>
          <label htmlFor="lawyer-bar-id" className="block text-[13px] font-semibold text-[var(--navy)]">
            Bar Council Enrollment ID <span>*</span>
          </label>
          <input
            id="lawyer-bar-id"
            name="barCouncilId"
            type="text"
            maxLength={24}
            required
            value={barCouncilId}
            onChange={(e) => {
              const cleaned = e.target.value.toUpperCase().replace(/[^A-Z0-9/]/g, "").slice(0, 24);
              setBarCouncilId(cleaned);
              clearErr("barCouncilId");
            }}
            placeholder="e.g. MAH/1234/2020"
            className={`mt-1.5 w-full uppercase text-sm ${errors.barCouncilId ? "border-red-400" : ""}`}
          />
          <p className="mt-1 text-xs text-[var(--text-gray)]">
            Format examples: MAH/1234/2020, D/456/2019, KAR/789/2021
          </p>
          {errors.barCouncilId ? <p className="mt-1 text-xs font-medium text-red-600">{errors.barCouncilId}</p> : null}
        </div>

        {/* 3. Mobile Number */}
        <div>
          <label htmlFor="lawyer-phone" className="block text-[13px] font-semibold text-[var(--navy)]">
            Mobile Number <span>*</span>
          </label>
          <input
            id="lawyer-phone"
            name="phone"
            type="tel"
            inputMode="numeric"
            maxLength={10}
            required
            value={phone}
            onChange={(e) => {
              setPhone(sanitizePhoneDigits(e.target.value));
              clearErr("phone");
            }}
            onPaste={(e) => {
              e.preventDefault();
              const pasted = e.clipboardData.getData("text");
              setPhone(sanitizePhoneDigits(pasted));
              clearErr("phone");
            }}
            placeholder="10-digit mobile number"
            className={`mt-1.5 w-full text-sm ${errors.phone ? "border-red-400" : ""}`}
          />
          <p className="mt-1 text-xs text-[var(--text-gray)]">
            Enter a valid 10-digit mobile number.
          </p>
          {errors.phone ? <p className="mt-1 text-xs font-medium text-red-600">{errors.phone}</p> : null}
        </div>

        {/* 4. Email + Send Email OTP */}
        <div>
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="lawyer-email" className="block text-[13px] font-semibold text-[var(--navy)]">
              Email <span>*</span>
            </label>
            {emailVerified ? (
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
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
              value={email}
              onChange={(e) => {
                const val = e.target.value;
                setEmail(val);
                clearErr("email");
                if (verifiedEmail && val.trim().toLowerCase() !== verifiedEmail) {
                  setEmailVerified(false);
                  setVerifiedEmail(null);
                  setEmailVerificationToken(null);
                  setOtpSent(false);
                  setOtpNotice(null);
                  setOtpCode("");
                }
              }}
              placeholder="advocate@email.com"
              className={`flex-1 min-w-0 text-sm ${errors.email ? "border-red-400" : ""}`}
            />
            <button
              type="button"
              onClick={() => void handleSendOtp()}
              disabled={otpSending || cooldown > 0 || emailVerified || !EMAIL_REGEX.test(email.trim())}
              className="shrink-0 min-h-[44px] rounded-xl border border-[#fecdd3] bg-[#ffe4e6] px-4 text-sm font-semibold text-[#e11d48] transition hover:bg-[#fecdd3]/70 disabled:opacity-60"
            >
              {emailVerified ? "Verified" : otpSending ? "Sending…" : cooldown > 0 ? `Resend (${cooldown}s)` : "Send Email OTP"}
            </button>
          </div>
          {errors.email ? <p className="mt-1 text-xs font-medium text-red-600">{errors.email}</p> : null}
        </div>

        {otpSent && !emailVerified ? (
          <div className="rounded-xl border border-[var(--rose-border)] bg-[var(--rose-soft)]/50 p-3.5 space-y-2.5">
            {otpNotice ? <p className="text-xs font-medium text-[var(--navy)]">{otpNotice}</p> : null}
            <div>
              <label htmlFor="lawyer-otp" className="block text-xs font-semibold text-[var(--navy)]">
                Enter 6-digit OTP <span>*</span>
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
                  className={`flex-1 min-w-0 font-mono text-sm tracking-widest ${errors.otp ? "border-red-400" : ""}`}
                />
                <button
                  type="button"
                  onClick={() => void handleVerifyOtp()}
                  disabled={otpVerifying || otpCode.trim().length !== 6}
                  className="shrink-0 min-h-[44px] rounded-xl bg-[#f43f5e] px-5 text-xs font-semibold text-white transition hover:bg-[#e11d48] disabled:opacity-60"
                >
                  {otpVerifying ? "Verifying…" : "Verify"}
                </button>
              </div>
              {errors.otp ? <p className="mt-1 text-xs font-medium text-red-600">{errors.otp}</p> : null}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-gray)]">
              <span>OTP expires in 10 minutes.</span>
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
            Password <span>*</span>
          </label>
          <div className="relative mt-1.5 flex items-center">
            <input
              id="lawyer-password"
              name="password"
              type={showPassword ? "text" : "password"}
              required
              minLength={6}
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                clearErr("password");
              }}
              placeholder="Min 6 chars, number + special"
              className={`has-right-icon w-full text-sm ${errors.password ? "border-red-400" : ""}`}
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
                <span key={seg} className={`h-1 rounded-full ${strength.score >= seg ? strength.bar : "bg-slate-200"}`} />
              ))}
            </div>
            <span className={`text-xs font-medium ${strength.text}`}>{strength.label}</span>
          </div>
          <p className="mt-1 text-xs text-[var(--text-gray)]">
            At least 6 characters, including a number and a special character (!@#$%^&amp;*)
          </p>
          {errors.password ? <p className="mt-1 text-xs font-medium text-red-600">{errors.password}</p> : null}
        </div>

        {/* 6. Confirm Password */}
        <div>
          <label htmlFor="lawyer-confirm-password" className="block text-[13px] font-semibold text-[var(--navy)]">
            Confirm Password <span>*</span>
          </label>
          <div className="relative mt-1.5 flex items-center">
            <input
              id="lawyer-confirm-password"
              name="confirmPassword"
              type={showConfirmPassword ? "text" : "password"}
              required
              minLength={6}
              value={confirmPassword}
              onChange={(e) => {
                setConfirmPassword(e.target.value);
                clearErr("confirmPassword");
              }}
              placeholder="Re-enter password"
              className={`has-right-icon w-full text-sm ${errors.confirmPassword ? "border-red-400" : ""}`}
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
          {confirmPassword && password && confirmPassword === password && !errors.confirmPassword ? (
            <p className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>Passwords match</span>
            </p>
          ) : null}
          {errors.confirmPassword ? <p className="mt-1 text-xs font-medium text-red-600">{errors.confirmPassword}</p> : null}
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
            <label htmlFor="lawyer-accept-terms" className="text-[13px] font-normal text-[var(--text-dark)] cursor-pointer leading-snug">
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
          className="inline-flex w-full min-h-[46px] items-center justify-center rounded-xl bg-[#f43f5e] px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#e11d48] disabled:opacity-60"
        >
          {pending ? "Creating Account…" : "Create Account"}
        </button>

        <div className="pt-1 flex flex-col items-center gap-2 text-center text-[13px] text-[var(--text-gray)]">
          <p>
            Already registered?{" "}
            <Link href="/lawyer/login" className="font-semibold text-[#e11d48] hover:underline">
              Sign in
            </Link>
          </p>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--navy)] hover:text-[#e11d48] hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Home</span>
          </Link>
        </div>
      </form>

      {successModal ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="lawyer-reg-success-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-xs animate-in fade-in duration-150"
        >
          <div className="surface relative w-full max-w-md rounded-2xl border border-emerald-200 bg-white p-6 shadow-2xl animate-in zoom-in-95 duration-200">
            <div className="flex justify-center">
              <BrandLogo variant="horizontal" href={undefined} iconSize={26} />
            </div>
            <div className="mx-auto mt-4 flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 text-emerald-600 ring-8 ring-emerald-50/70">
              <CheckCircle2 className="h-8 w-8" />
            </div>
            <h2 id="lawyer-reg-success-title" className="mt-4 text-center text-xl font-bold text-[var(--navy)]">
              Registration Successful
            </h2>
            <p className="mt-2 text-center text-xs leading-5 text-[var(--text-gray)]">
              Your lawyer account has been created successfully. Complete your professional profile and submit your credentials for administrator verification to activate your Lawyer Portal.
            </p>

            <dl className="mt-4 space-y-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 text-xs">
              <div className="flex justify-between gap-2">
                <dt className="text-[#64748B]">Lawyer Name</dt>
                <dd className="font-bold text-[#0F172A]">{successModal.name}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-[#64748B]">Bar Council ID</dt>
                <dd className="font-mono font-semibold text-[#0F172A]">{successModal.barCouncilId}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-[#64748B]">Email Address</dt>
                <dd className="font-semibold text-[#0F172A] truncate">{successModal.email}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-[#64748B]">Mobile Number</dt>
                <dd className="font-semibold text-[#0F172A]">{successModal.phone}</dd>
              </div>
              <div className="flex items-center justify-between gap-2 border-t border-[#E2E8F0] pt-2">
                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                  <ShieldCheck className="h-3 w-3" />
                  Email Verified
                </span>
                <span className="inline-flex items-center rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800">
                  Professional Profile Pending
                </span>
              </div>
            </dl>

            <div className="mt-5">
              <button
                type="button"
                onClick={() => router.push(`/lawyer/login?email=${encodeURIComponent(successModal.email)}`)}
                className="inline-flex w-full min-h-[44px] items-center justify-center rounded-xl bg-[#f43f5e] px-4 text-sm font-bold text-white shadow-sm transition hover:bg-[#e11d48]"
              >
                Continue to Sign In
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
