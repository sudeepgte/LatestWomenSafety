"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { CheckCircle2, Eye, EyeOff, Lock, Mail, MapPin, RefreshCw, ShieldCheck, User, X } from "lucide-react";
import { api } from "@/lib/api-client";
import { useToasts } from "@/components/ui/toast";
import { ClinicMapPicker } from "@/components/doctors/clinic-map-picker";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const NAME_REGEX = /^[\p{L}\s.'-]+$/u;
const PHONE_10_REGEX = /^\d{10}$/;
const PASSWORD_NUMBER_REGEX = /\d/;
const PASSWORD_SPECIAL_REGEX = /[!@#$%^&*]/;

function maskEmail(raw: string): string {
  const clean = raw.trim();
  const atIdx = clean.indexOf("@");
  if (atIdx <= 1) return clean;
  const local = clean.slice(0, atIdx);
  const domain = clean.slice(atIdx);
  const visible = local.length <= 2 ? local[0] : local.slice(0, 2);
  return `${visible}${"*".repeat(Math.min(5, Math.max(2, local.length - visible.length)))}${domain}`;
}

function isValidPastDateStr(dobStr: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dobStr)) return false;
  const [y, m, d] = dobStr.split("-").map(Number);
  const dob = new Date(Date.UTC(y, m - 1, d));
  if (
    Number.isNaN(dob.getTime()) ||
    dob.getUTCFullYear() !== y ||
    dob.getUTCMonth() !== m - 1 ||
    dob.getUTCDate() !== d
  ) {
    return false;
  }
  const now = new Date();
  const todayUtc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  return dob.getTime() <= todayUtc;
}

function isAtLeast12(dobStr: string): boolean {
  if (!isValidPastDateStr(dobStr)) return false;
  const [y, m, d] = dobStr.split("-").map(Number);
  const dob = new Date(Date.UTC(y, m - 1, d));
  const now = new Date();
  const cutoff = Date.UTC(now.getUTCFullYear() - 12, now.getUTCMonth(), now.getUTCDate());
  return dob.getTime() <= cutoff;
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

export function UserRegisterForm() {
  const router = useRouter();
  const push = useToasts((state) => state.push);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [city, setCity] = useState("");
  const [latitude, setLatitude] = useState<number | null>(null);
  const [longitude, setLongitude] = useState<number | null>(null);
  const [mapAddress, setMapAddress] = useState("");
  const [womenEligibilityConfirmed, setWomenEligibilityConfirmed] = useState(false);
  const [dateOfBirth, setDateOfBirth] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [acceptTerms, setAcceptTerms] = useState(false);

  const [otpDigits, setOtpDigits] = useState<string[]>(["", "", "", "", "", ""]);
  const otpRefs = useRef<Array<HTMLInputElement | null>>([]);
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
  const [successModal, setSuccessModal] = useState<{ email: string } | null>(null);

  const otpCode = otpDigits.join("");
  const todayStr = new Date().toISOString().slice(0, 10);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setInterval(() => setCooldown((c) => (c <= 1 ? 0 : c - 1)), 1000);
    return () => clearInterval(t);
  }, [cooldown]);

  function clearErr(field: string) {
    setErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  }

  function resetEmailVerification() {
    setEmailVerified(false);
    setVerifiedEmail(null);
    setEmailVerificationToken(null);
    setOtpSent(false);
    setOtpNotice(null);
    setOtpDigits(["", "", "", "", "", ""]);
  }

  function handleOtpDigitChange(index: number, raw: string) {
    const clean = raw.replace(/\D/g, "");
    if (!clean) {
      setOtpDigits((prev) => {
        const next = [...prev];
        next[index] = "";
        return next;
      });
      return;
    }
    if (clean.length > 1) {
      const sliced = clean.slice(0, 6).split("");
      setOtpDigits((prev) => prev.map((_, i) => sliced[i] ?? ""));
      otpRefs.current[Math.min(5, sliced.length - 1)]?.focus();
      clearErr("otp");
      return;
    }
    setOtpDigits((prev) => {
      const next = [...prev];
      next[index] = clean;
      return next;
    });
    clearErr("otp");
    if (index < 5) {
      otpRefs.current[index + 1]?.focus();
    }
  }

  function handleOtpKeyDown(index: number, e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Backspace" && !otpDigits[index] && index > 0) {
      otpRefs.current[index - 1]?.focus();
    } else if (e.key === "ArrowLeft" && index > 0) {
      otpRefs.current[index - 1]?.focus();
    } else if (e.key === "ArrowRight" && index < 5) {
      otpRefs.current[index + 1]?.focus();
    }
  }

  function handleOtpPaste(e: React.ClipboardEvent<HTMLInputElement>) {
    const pasted = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
    if (!pasted) return;
    e.preventDefault();
    setOtpDigits(Array.from({ length: 6 }, (_, i) => pasted[i] ?? ""));
    clearErr("otp");
    otpRefs.current[Math.min(5, Math.max(0, pasted.length - 1))]?.focus();
  }

  async function handleSendOtp() {
    if (otpSending || cooldown > 0 || emailVerified) return;
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) {
      setErrors((p) => ({ ...p, email: "Email Address is required." }));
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
        "/api/auth/user-otp/request",
        { method: "POST", body: JSON.stringify({ email: cleanEmail }) },
      );
      setOtpSent(true);
      setEmailVerified(false);
      setVerifiedEmail(null);
      setEmailVerificationToken(null);
      setOtpDigits(["", "", "", "", "", ""]);
      setCooldown(res.cooldownSeconds || 60);
      setOtpNotice(res.message || "OTP sent successfully to your email address.");
      push(res.message || "OTP sent successfully.", "ok");
      setTimeout(() => otpRefs.current[0]?.focus(), 50);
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
        "/api/auth/user-otp/verify",
        { method: "POST", body: JSON.stringify({ email: cleanEmail, code: cleanedOtp }) },
      );
      setEmailVerified(true);
      setVerifiedEmail(res.email);
      setEmailVerificationToken(res.emailVerificationToken);
      setOtpNotice("Email verified.");
      clearErr("email");
      clearErr("otp");
      push("Email verified successfully.", "ok");
    } catch (error) {
      const msg = error instanceof Error ? error.message : "The verification code is incorrect or expired.";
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
    if (!cleanName || cleanName.length < 2 || !NAME_REGEX.test(cleanName)) {
      nextErrs.name = "Enter your full name.";
    }

    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !EMAIL_REGEX.test(cleanEmail)) {
      nextErrs.email = "Enter a valid email address.";
    } else if (!emailVerified || !emailVerificationToken || verifiedEmail !== cleanEmail) {
      nextErrs.email = "Verify your email before continuing.";
    }

    const cleanPhone = phone.trim().replace(/[\s()-]/g, "");
    if (!PHONE_10_REGEX.test(cleanPhone)) {
      nextErrs.phone = "Please enter a valid 10-digit phone number.";
    }

    if (!city.trim() || city.trim().length < 2) {
      nextErrs.city = "Select or enter your location.";
    }

    if (!womenEligibilityConfirmed) {
      nextErrs.womenEligibilityConfirmed = "Please confirm your membership eligibility to continue.";
    }

    if (dateOfBirth) {
      if (!isValidPastDateStr(dateOfBirth)) {
        nextErrs.dateOfBirth = "Please enter a valid date of birth.";
      } else if (!isAtLeast12(dateOfBirth)) {
        nextErrs.dateOfBirth = "You must be at least 12 years old to register.";
      }
    }

    if (
      password.length < 6 ||
      password.length > 72 ||
      !PASSWORD_NUMBER_REGEX.test(password) ||
      !PASSWORD_SPECIAL_REGEX.test(password)
    ) {
      nextErrs.password = "Min 6 characters with a number and special character (!@#$%^&*)";
    }

    if (!confirmPassword || confirmPassword !== password) {
      nextErrs.confirmPassword = "Passwords do not match.";
    }

    if (!acceptTerms) {
      nextErrs.acceptTerms = "Please accept the required terms.";
    }

    if (Object.keys(nextErrs).length > 0) {
      setErrors(nextErrs);
      return;
    }

    setErrors({});
    setPending(true);
    try {
      const res = await api<{ userId: string; email: string }>("/api/auth/users/register", {
        method: "POST",
        body: JSON.stringify({
          name: cleanName,
          email: cleanEmail,
          phone: cleanPhone,
          city: city.trim(),
          latitude,
          longitude,
          mapAddress,
          womenEligibilityConfirmed: true,
          dateOfBirth: dateOfBirth || "",
          password,
          confirmPassword,
          emailVerificationToken,
          acceptTerms: true,
        }),
      });
      setSuccessModal({ email: res.email || cleanEmail });
    } catch (error) {
      const msg = error instanceof Error ? error.message : "Could not create account.";
      setErrors({ form: msg });
      push(msg, "err");
    } finally {
      setPending(false);
    }
  }

  const strength = evaluateStrength(password);

  return (
    <div data-auth-width="wide" className="w-full">
      <form className="space-y-6 w-full min-w-0" method="post" noValidate onSubmit={(e) => void handleSubmit(e)}>
        {errors.form ? (
          <div role="alert" className="rounded-xl border border-[#fecdd3] bg-[#fff1f2] px-3.5 py-2.5 text-xs font-medium text-[#e11d48]">
            {errors.form}
          </div>
        ) : null}

        {/* Section 1: Personal Information */}
        <div className="space-y-4">
          <div className="border-b border-[#fecdd3]/60 pb-1.5">
            <h2 className="text-xs font-bold uppercase tracking-wider text-[#5e1b3c]">Personal Information</h2>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {/* Full Name */}
            <div>
              <label htmlFor="user-name" className="block text-[13px] font-semibold text-[#0f172a]">
                Full Name <span className="text-[#e11d48]">*</span>
              </label>
              <div className="relative mt-1.5 flex items-center">
                <User className="pointer-events-none absolute left-3.5 h-4 w-4 text-[#7a6470]" />
                <input
                  id="user-name"
                  name="name"
                  type="text"
                  required
                  autoComplete="name"
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    clearErr("name");
                  }}
                  placeholder="e.g. Ananya Verma"
                  className={`has-left-icon w-full text-sm ${errors.name ? "border-red-400" : ""}`}
                />
              </div>
              {errors.name ? <p className="mt-1 text-xs font-medium text-red-600">{errors.name}</p> : null}
            </div>

            {/* Phone Number (+91 + 10 digits) */}
            <div>
              <label htmlFor="user-phone" className="block text-[13px] font-semibold text-[#0f172a]">
                Phone Number <span className="text-[#e11d48]">*</span>
              </label>
              <div className="mt-1.5 flex items-stretch gap-2">
                <span className="inline-flex shrink-0 items-center rounded-xl border border-[#e2e8f0] bg-[#fff8f7] px-3 text-xs font-semibold text-[#5e1b3c]">
                  +91
                </span>
                <input
                  id="user-phone"
                  name="phone"
                  type="tel"
                  inputMode="numeric"
                  maxLength={10}
                  required
                  autoComplete="tel-national"
                  value={phone}
                  onChange={(e) => {
                    setPhone(e.target.value.replace(/\D/g, "").slice(0, 10));
                    clearErr("phone");
                  }}
                  placeholder="10-digit mobile number"
                  className={`flex-1 min-w-0 text-sm ${errors.phone ? "border-red-400" : ""}`}
                />
              </div>
              {errors.phone ? <p className="mt-1 text-xs font-medium text-red-600">{errors.phone}</p> : null}
            </div>

            {/* Date of Birth */}
            <div className="sm:col-span-2">
              <label htmlFor="user-dob" className="block text-[13px] font-semibold text-[#0f172a]">
                Date of Birth <span className="font-normal text-[#64748b]">(Optional)</span>
              </label>
              <input
                id="user-dob"
                name="dateOfBirth"
                type="date"
                max={todayStr}
                value={dateOfBirth}
                onChange={(e) => {
                  setDateOfBirth(e.target.value);
                  clearErr("dateOfBirth");
                }}
                className={`mt-1.5 w-full text-sm ${errors.dateOfBirth ? "border-red-400" : ""}`}
              />
              {errors.dateOfBirth ? <p className="mt-1 text-xs font-medium text-red-600">{errors.dateOfBirth}</p> : null}
            </div>
          </div>

          {/* Women-Only Membership Eligibility Confirmation */}
          <div className={`rounded-xl border p-4 transition ${errors.womenEligibilityConfirmed ? "border-red-300 bg-red-50/40" : "border-[#fecdd3] bg-[#fff1f2]/65"}`}>
            <div className="flex items-start gap-2.5">
              <span className="mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[#fecdd3] bg-white text-[#f43f5e]">
                <ShieldCheck className="h-4 w-4" />
              </span>
              <div className="min-w-0 flex-1">
                <h3 className="text-sm font-bold text-[#5e1b3c]">A community exclusively for women</h3>
                <p className="mt-0.5 text-xs leading-relaxed text-[#64748b]">
                  Fight D Fear is dedicated to women&apos;s safety, wellness and empowerment.
                </p>
              </div>
            </div>

            <div className="mt-3 flex items-start gap-2.5">
              <input
                id="user-women-eligibility"
                name="womenEligibilityConfirmed"
                type="checkbox"
                checked={womenEligibilityConfirmed}
                onChange={(e) => {
                  setWomenEligibilityConfirmed(e.target.checked);
                  clearErr("womenEligibilityConfirmed");
                }}
                className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer rounded border-[#fecdd3] accent-[#f43f5e]"
              />
              <label htmlFor="user-women-eligibility" className="cursor-pointer text-[13px] font-medium leading-snug text-[#0f172a]">
                I identify as a woman and confirm my eligibility to join Fight D Fear.{" "}
                <span className="font-normal text-[#64748b]">(Includes transgender women.)</span>
              </label>
            </div>

            {errors.womenEligibilityConfirmed ? (
              <p role="alert" className="mt-2 text-xs font-medium text-red-600">
                {errors.womenEligibilityConfirmed}
              </p>
            ) : null}

            <div className="mt-2.5 flex items-center gap-1.5 text-[11px] text-[#64748b]">
              <Lock className="h-3 w-3 shrink-0 text-[#be123c]" />
              <span>Your personal information remains private.</span>
            </div>
          </div>
        </div>

        {/* Section 2: Email Verification */}
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2 border-b border-[#fecdd3]/60 pb-1.5">
            <h2 className="text-xs font-bold uppercase tracking-wider text-[#5e1b3c]">Email Verification</h2>
            {emailVerified ? (
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Email verified
              </span>
            ) : null}
          </div>

          <div>
            <label htmlFor="user-email" className="block text-[13px] font-semibold text-[#0f172a]">
              Email Address <span className="text-[#e11d48]">*</span>
            </label>
            <div className="mt-1.5 flex flex-col gap-2 sm:flex-row sm:items-stretch">
              <div className="relative flex flex-1 min-w-0 items-center">
                <Mail className="pointer-events-none absolute left-3.5 h-4 w-4 text-[#7a6470]" />
                <input
                  id="user-email"
                  name="email"
                  type="email"
                  required
                  autoComplete="email"
                  readOnly={emailVerified}
                  value={email}
                  onChange={(e) => {
                    const val = e.target.value;
                    setEmail(val);
                    clearErr("email");
                    if (verifiedEmail && val.trim().toLowerCase() !== verifiedEmail) {
                      resetEmailVerification();
                    }
                  }}
                  placeholder="you@email.com"
                  className={`has-left-icon w-full text-sm ${emailVerified ? "bg-emerald-50/40 text-slate-700" : ""} ${errors.email ? "border-red-400" : ""}`}
                />
              </div>
              {emailVerified ? (
                <button
                  type="button"
                  onClick={() => resetEmailVerification()}
                  className="shrink-0 min-h-[44px] rounded-xl border border-[#fecdd3] bg-[#fff1f2] px-4 text-xs font-semibold text-[#e11d48] transition hover:bg-[#ffe4e6]"
                >
                  Change Email
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void handleSendOtp()}
                  disabled={otpSending || cooldown > 0}
                  className="shrink-0 min-h-[44px] rounded-xl border border-[#fecdd3] bg-[#ffe4e6] px-4 text-sm font-semibold text-[#e11d48] transition hover:bg-[#fecdd3]/70 disabled:opacity-60"
                >
                  {otpSending ? "Sending…" : cooldown > 0 ? `Resend (${cooldown}s)` : "Send OTP"}
                </button>
              )}
            </div>
            {errors.email ? <p className="mt-1 text-xs font-medium text-red-600">{errors.email}</p> : null}
          </div>

          {otpSent && !emailVerified ? (
            <div className="rounded-xl border border-[#fecdd3] bg-[#fff1f2]/70 p-3.5 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-medium text-[#0f172a]">
                  {otpNotice || "Enter the 6-digit code sent to"}{" "}
                  <span className="font-semibold text-[#5e1b3c]">{maskEmail(email)}</span>
                </p>
                <span className="text-[11px] font-medium text-[#64748b]">Valid for 5 minutes</span>
              </div>

              <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
                <div className="grid flex-1 grid-cols-6 gap-1.5 sm:gap-2">
                  {otpDigits.map((digit, index) => (
                    <input
                      key={index}
                      ref={(el) => {
                        otpRefs.current[index] = el;
                      }}
                      type="text"
                      inputMode="numeric"
                      autoComplete={index === 0 ? "one-time-code" : "off"}
                      maxLength={6}
                      aria-label={`Registration OTP digit ${index + 1} of 6`}
                      value={digit}
                      onChange={(e) => handleOtpDigitChange(index, e.target.value)}
                      onKeyDown={(e) => handleOtpKeyDown(index, e)}
                      onPaste={handleOtpPaste}
                      className={`h-11 w-full rounded-lg border bg-white text-center font-mono text-base font-bold text-[#0f172a] focus:border-[#f43f5e] focus:outline-none focus:ring-2 focus:ring-[#f43f5e]/20 ${errors.otp ? "border-red-400" : "border-[#e2e8f0]"}`}
                    />
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => void handleVerifyOtp()}
                  disabled={otpVerifying || otpCode.trim().length !== 6}
                  className="shrink-0 min-h-[44px] rounded-xl bg-[#f43f5e] px-5 text-xs font-semibold text-white transition hover:bg-[#e11d48] disabled:opacity-60"
                >
                  {otpVerifying ? "Verifying…" : "Verify OTP"}
                </button>
              </div>
              {errors.otp ? <p className="text-xs font-medium text-red-600">{errors.otp}</p> : null}

              <div className="flex items-center justify-between text-xs text-[#64748b]">
                <span>Did not receive the code?</span>
                <button
                  type="button"
                  onClick={() => void handleSendOtp()}
                  disabled={otpSending || cooldown > 0}
                  className="inline-flex items-center gap-1 font-semibold text-[#e11d48] hover:underline disabled:opacity-50"
                >
                  <RefreshCw className={`h-3 w-3 ${otpSending ? "animate-spin" : ""}`} />
                  <span>{cooldown > 0 ? `Resend in ${cooldown}s` : "Resend OTP"}</span>
                </button>
              </div>
            </div>
          ) : null}
        </div>

        {/* Section 3: Location */}
        <div className="space-y-3">
          <div className="border-b border-[#fecdd3]/60 pb-1.5">
            <h2 className="text-xs font-bold uppercase tracking-wider text-[#5e1b3c]">Location</h2>
          </div>

          <div className="space-y-2">
            <label htmlFor="user-city" className="block text-[13px] font-semibold text-[#0f172a]">
              City / Location <span className="text-[#e11d48]">*</span>
            </label>
            <div className="relative flex items-center">
              <MapPin className="pointer-events-none absolute left-3.5 h-4 w-4 text-[#7a6470]" />
              <input
                id="user-city"
                name="city"
                type="text"
                required
                value={city}
                onChange={(e) => {
                  setCity(e.target.value);
                  clearErr("city");
                }}
                placeholder="Enter your city or select from map"
                className={`has-left-icon w-full text-sm ${errors.city ? "border-red-400" : ""}`}
              />
            </div>
            <ClinicMapPicker
              latitude={latitude}
              longitude={longitude}
              mapAddress={mapAddress}
              googleMapsUrl=""
              title="Select Your Location"
              emptyLabel="No map location selected yet."
              onSelect={(loc) => {
                setLatitude(loc.latitude);
                setLongitude(loc.longitude);
                setMapAddress(loc.mapAddress);
                if (loc.mapAddress && !city.trim()) {
                  setCity(loc.mapAddress.split(",")[0]?.trim() || loc.mapAddress);
                }
                clearErr("city");
              }}
            />
            {errors.city ? <p className="mt-1 text-xs font-medium text-red-600">{errors.city}</p> : null}
          </div>
        </div>

        {/* Section 4: Account Security */}
        <div className="space-y-4">
          <div className="border-b border-[#fecdd3]/60 pb-1.5">
            <h2 className="text-xs font-bold uppercase tracking-wider text-[#5e1b3c]">Account Security</h2>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {/* Password */}
            <div>
              <label htmlFor="user-password" className="block text-[13px] font-semibold text-[#0f172a]">
                Password <span className="text-[#e11d48]">*</span>
              </label>
              <div className="relative mt-1.5 flex items-center">
                <Lock className="pointer-events-none absolute left-3.5 h-4 w-4 text-[#7a6470]" />
                <input
                  id="user-password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  required
                  minLength={6}
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    clearErr("password");
                  }}
                  placeholder="Min 6 chars, number + special"
                  className={`has-left-icon has-right-icon w-full text-sm ${errors.password ? "border-red-400" : ""}`}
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
              <p className="mt-1 text-[11px] text-[#64748b]">
                Min 6 characters with a number and special character (!@#$%^&amp;*)
              </p>
              {errors.password ? <p className="mt-1 text-xs font-medium text-red-600">{errors.password}</p> : null}
            </div>

            {/* Confirm Password */}
            <div>
              <label htmlFor="user-confirm-password" className="block text-[13px] font-semibold text-[#0f172a]">
                Confirm Password <span className="text-[#e11d48]">*</span>
              </label>
              <div className="relative mt-1.5 flex items-center">
                <Lock className="pointer-events-none absolute left-3.5 h-4 w-4 text-[#7a6470]" />
                <input
                  id="user-confirm-password"
                  name="confirmPassword"
                  type={showConfirmPassword ? "text" : "password"}
                  required
                  minLength={6}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => {
                    setConfirmPassword(e.target.value);
                    clearErr("confirmPassword");
                  }}
                  placeholder="Re-enter password"
                  className={`has-left-icon has-right-icon w-full text-sm ${errors.confirmPassword ? "border-red-400" : ""}`}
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
              {confirmPassword && confirmPassword !== password && !errors.confirmPassword ? (
                <p className="mt-1 text-xs font-medium text-red-600">Passwords do not match.</p>
              ) : null}
              {errors.confirmPassword ? <p className="mt-1 text-xs font-medium text-red-600">{errors.confirmPassword}</p> : null}
            </div>
          </div>
        </div>

        {/* Terms & Conditions */}
        <div>
          <div className="flex items-start gap-2.5">
            <input
              id="user-accept-terms"
              name="acceptTerms"
              type="checkbox"
              checked={acceptTerms}
              onChange={(e) => {
                setAcceptTerms(e.target.checked);
                clearErr("acceptTerms");
              }}
              className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer rounded border-[#cbd5e1] accent-[#f43f5e]"
            />
            <label htmlFor="user-accept-terms" className="cursor-pointer text-[13px] font-normal leading-snug text-[#334155]">
              I agree to the{" "}
              <Link href="/terms" className="font-semibold text-[#e11d48] hover:underline">
                Terms of Service
              </Link>{" "}
              and acknowledge the{" "}
              <Link href="/privacy" className="font-semibold text-[#e11d48] hover:underline">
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
          className="fh-auth-submit inline-flex w-full min-h-[46px] items-center justify-center px-5 text-sm font-semibold text-white disabled:opacity-60"
        >
          {pending ? "Creating account…" : "Create Account"}
        </button>

        <div className="fh-auth-links">
          <p>
            Already have an account? <Link href="/login">Sign In</Link>
          </p>
          <p>
            Want to join as a professional? <Link href="/partner">Join as Partner</Link>
          </p>
        </div>
      </form>

      {successModal ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="user-reg-success-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-xs"
        >
          <div
            data-auth-modal="true"
            className="relative w-full max-w-md rounded-2xl border border-[#fecdd3] bg-white p-6 shadow-2xl"
          >
            <button
              type="button"
              onClick={() => router.push(`/login?email=${encodeURIComponent(successModal.email)}`)}
              aria-label="Close"
              className="absolute right-4 top-4 rounded-lg p-1.5 text-muted hover:bg-[var(--bg-page)]"
            >
              <X className="h-4 w-4" />
            </button>
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
              <CheckCircle2 className="h-7 w-7" />
            </div>
            <h2 id="user-reg-success-title" className="mt-4 text-center text-xl font-bold text-[#0f172a]">
              Registration Successful!
            </h2>
            <p className="mt-2 text-center text-sm leading-6 text-[#64748b]">
              Your Fight D Fear account has been created successfully. Please sign in with your registered email address and password.
            </p>
            <div className="mt-6">
              <button
                type="button"
                onClick={() => router.push(`/login?email=${encodeURIComponent(successModal.email)}`)}
                className="fh-auth-submit inline-flex w-full min-h-[44px] items-center justify-center text-sm font-bold text-white"
              >
                Go to Sign In
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
