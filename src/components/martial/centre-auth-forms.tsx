"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, CheckCircle2, Clock3, Eye, EyeOff, RefreshCw, ShieldAlert, X } from "lucide-react";
import { api, ApiClientError } from "@/lib/api-client";
import { portalForRole, resolveMartialCentreTargetHref } from "@/lib/portal-auth";
import { useToasts } from "@/components/ui/toast";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const NAME_REGEX = /^[\p{L}\p{M}]+(?:\.|\. )?(?:['.\-\s][\p{L}\p{M}]+)*\.?$/u;
const INDIAN_PHONE_REGEX = /^(?:\+91|91)?[6789]\d{9}$/;

function evaluateStrength(password: string) {
  if (!password) return { score: 0, label: "Weak", bar: "bg-slate-200", text: "text-[var(--text-gray)]" };
  let met = 0;
  if (password.length >= 10 && password.length <= 72) met += 1;
  if (/[a-z]/.test(password)) met += 1;
  if (/[A-Z]/.test(password)) met += 1;
  if (/[0-9]/.test(password)) met += 1;
  if (met <= 1) return { score: 1, label: "Weak", bar: "bg-red-500", text: "text-red-600" };
  if (met === 2) return { score: 2, label: "Fair", bar: "bg-amber-500", text: "text-amber-600" };
  if (met === 3) return { score: 3, label: "Good", bar: "bg-sky-500", text: "text-sky-600" };
  return { score: 4, label: "Strong", bar: "bg-emerald-500", text: "text-emerald-600" };
}

export function CentreRegisterForm() {
  const router = useRouter();
  const push = useToasts((state) => state.push);

  const [centreName, setCentreName] = useState("");
  const [ownerName, setOwnerName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [acceptTerms, setAcceptTerms] = useState(false);

  const [otpCode, setOtpCode] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [otpNotice, setOtpNotice] = useState<string | null>(null);
  const [otpExpiresMinutes, setOtpExpiresMinutes] = useState<number>(5);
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
  const [successModal, setSuccessModal] = useState<{ email: string; centreName: string } | null>(null);

  const strength = useMemo(() => evaluateStrength(password), [password]);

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

  function focusField(fieldName: string) {
    const idMap: Record<string, string> = {
      centreName: "centre-name",
      name: "centre-owner-name",
      email: "centre-email",
      otp: "centre-otp",
      phone: "centre-phone",
      password: "centre-password",
      confirmPassword: "centre-confirm-password",
      acceptTerms: "centre-accept-terms",
    };
    const el = document.getElementById(idMap[fieldName] || fieldName);
    if (el instanceof HTMLElement) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
      el.focus();
    }
  }

  async function handleSendOtp() {
    if (otpSending || cooldown > 0 || emailVerified) return;
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) {
      setErrors((p) => ({ ...p, email: "Registered email address is required." }));
      focusField("email");
      return;
    }
    if (!EMAIL_REGEX.test(cleanEmail)) {
      setErrors((p) => ({ ...p, email: "Please enter a valid email address." }));
      focusField("email");
      return;
    }

    setOtpSending(true);
    clearErr("email");
    clearErr("otp");
    try {
      const res = await api<{ sent: boolean; cooldownSeconds?: number; expiresInSeconds?: number; message?: string }>(
        "/api/auth/centre-otp/request",
        { method: "POST", body: JSON.stringify({ email: cleanEmail }) },
      );
      setOtpSent(true);
      setEmailVerified(false);
      setVerifiedEmail(null);
      setEmailVerificationToken(null);
      setOtpCode("");
      setCooldown(res.cooldownSeconds || 60);
      if (res.expiresInSeconds) {
        setOtpExpiresMinutes(Math.max(1, Math.round(res.expiresInSeconds / 60)));
      }
      const msg = res.message || "OTP has been sent to your email address.";
      setOtpNotice(msg);
      push(msg, "ok");
    } catch (error) {
      const msg = error instanceof Error ? error.message : "Could not send verification OTP.";
      setErrors((p) => ({ ...p, email: msg }));
      push(msg, "err");
      focusField("email");
    } finally {
      setOtpSending(false);
    }
  }

  async function handleVerifyOtp() {
    if (otpVerifying) return;
    const cleanEmail = email.trim().toLowerCase();
    const cleanedOtp = otpCode.trim();
    if (!/^\d{6}$/.test(cleanedOtp)) {
      setErrors((p) => ({ ...p, otp: "Enter the 6-digit verification OTP." }));
      focusField("otp");
      return;
    }
    setOtpVerifying(true);
    clearErr("otp");
    try {
      const res = await api<{ verified: boolean; email: string; emailVerificationToken: string; message: string }>(
        "/api/auth/centre-otp/verify",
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
      focusField("otp");
    } finally {
      setOtpVerifying(false);
    }
  }

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending || successModal) return;

    const nextErrs: Record<string, string> = {};
    const cleanCentre = centreName.trim();
    const cleanOwner = ownerName.trim();
    const cleanEmail = email.trim().toLowerCase();
    const cleanPhone = phone.trim().replace(/[\s()-]/g, "");

    if (cleanCentre.length < 2 || cleanCentre.length > 120) {
      nextErrs.centreName = "Please enter your martial arts centre name (at least 2 characters).";
    }
    if (cleanOwner.length < 2 || cleanOwner.length > 80 || !NAME_REGEX.test(cleanOwner)) {
      nextErrs.name = "Please enter a valid owner or head coach name.";
    }
    if (!cleanEmail || !EMAIL_REGEX.test(cleanEmail)) {
      nextErrs.email = "Please enter a valid email address.";
    } else if (!emailVerified || !emailVerificationToken || verifiedEmail !== cleanEmail) {
      nextErrs.email = "Please verify your email address with OTP before creating your account.";
    }
    if (!INDIAN_PHONE_REGEX.test(cleanPhone)) {
      nextErrs.phone = "Please enter a valid 10-digit Indian mobile number.";
    }
    if (
      password.length < 10 ||
      password.length > 72 ||
      !/[a-z]/.test(password) ||
      !/[A-Z]/.test(password) ||
      !/[0-9]/.test(password)
    ) {
      nextErrs.password = "Use 10–72 characters with uppercase, lowercase, and a number.";
    }
    if (!confirmPassword || confirmPassword !== password) {
      nextErrs.confirmPassword = "Password and confirm password must match.";
    }
    if (!acceptTerms) {
      nextErrs.acceptTerms = "Please accept the Terms and Privacy Policy.";
    }

    if (Object.keys(nextErrs).length > 0) {
      setErrors(nextErrs);
      const order = ["centreName", "name", "email", "phone", "password", "confirmPassword", "acceptTerms"];
      const firstInvalid = order.find((key) => nextErrs[key]);
      if (firstInvalid) focusField(firstInvalid);
      return;
    }

    setErrors({});
    setPending(true);
    try {
      const result = await api<{ userId: string; email: string }>("/api/auth/centre/register", {
        method: "POST",
        body: JSON.stringify({
          centreName: cleanCentre,
          name: cleanOwner,
          email: cleanEmail,
          phone: cleanPhone,
          password,
          confirmPassword,
          emailVerificationToken,
          acceptTerms: true,
        }),
      });
      sessionStorage.setItem("fdf-centre-draft-name", cleanCentre);
      setSuccessModal({ email: result.email || cleanEmail, centreName: cleanCentre });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Registration could not be completed.";
      setErrors({ form: msg });
      push(msg, "err");
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <form noValidate className="space-y-4 w-full min-w-0" method="post" onSubmit={(e) => void onSubmit(e)}>
        {errors.form ? (
          <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
            {errors.form}
          </div>
        ) : null}

        {/* 1. Centre Name */}
        <div>
          <label htmlFor="centre-name" className="block text-[13px] font-semibold text-[var(--navy)]">
            Centre Name <span>*</span>
          </label>
          <input
            id="centre-name"
            name="centreName"
            type="text"
            required
            value={centreName}
            onChange={(e) => {
              setCentreName(e.target.value);
              clearErr("centreName");
            }}
            placeholder="e.g. Rose Self-Defence Dojo"
            className={`mt-1.5 w-full text-sm ${errors.centreName ? "border-red-400" : ""}`}
          />
          {errors.centreName ? <p role="alert" className="mt-1 text-xs font-medium text-red-600">{errors.centreName}</p> : null}
        </div>

        {/* 2. Owner / Head Coach Name */}
        <div>
          <label htmlFor="centre-owner-name" className="block text-[13px] font-semibold text-[var(--navy)]">
            Owner / Head Coach Name <span>*</span>
          </label>
          <input
            id="centre-owner-name"
            name="name"
            type="text"
            required
            value={ownerName}
            onChange={(e) => {
              setOwnerName(e.target.value);
              clearErr("name");
            }}
            placeholder="e.g. Kavya Menon"
            className={`mt-1.5 w-full text-sm ${errors.name ? "border-red-400" : ""}`}
          />
          {errors.name ? <p role="alert" className="mt-1 text-xs font-medium text-red-600">{errors.name}</p> : null}
        </div>

        {/* 3. Registered Email Address + Send Email OTP */}
        <div>
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="centre-email" className="block text-[13px] font-semibold text-[var(--navy)]">
              Registered Email Address <span>*</span>
            </label>
            {emailVerified ? (
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Email Verified
              </span>
            ) : null}
          </div>
          <div className="mt-1.5 flex flex-col gap-2 sm:flex-row sm:items-stretch">
            <input
              id="centre-email"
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
                  setCooldown(0);
                }
              }}
              placeholder="centre@example.com"
              className={`flex-1 min-w-0 text-sm ${errors.email ? "border-red-400" : ""}`}
            />
            <button
              type="button"
              onClick={() => void handleSendOtp()}
              disabled={otpSending || cooldown > 0 || emailVerified}
              className="shrink-0 min-h-[44px] rounded-xl border border-[#fecdd3] bg-[#ffe4e6] px-4 text-sm font-semibold text-[#e11d48] transition hover:bg-[#fecdd3]/70 disabled:opacity-60"
            >
              {emailVerified ? "Verified" : otpSending ? "Sending…" : cooldown > 0 ? `Resend (${cooldown}s)` : "Send Email OTP"}
            </button>
          </div>
          {errors.email ? <p role="alert" className="mt-1 text-xs font-medium text-red-600">{errors.email}</p> : null}
        </div>

        {/* Inline OTP Verification */}
        {otpSent && !emailVerified ? (
          <div className="rounded-xl border border-[var(--rose-border)] bg-[var(--rose-soft)]/50 p-3.5 space-y-2.5">
            {otpNotice ? <p className="text-xs font-medium text-[var(--navy)]">{otpNotice}</p> : null}
            <div>
              <label htmlFor="centre-otp" className="block text-xs font-semibold text-[var(--navy)]">
                Enter 6-Digit OTP <span>*</span>
              </label>
              <div className="mt-1.5 flex flex-col gap-2 sm:flex-row sm:items-stretch">
                <input
                  id="centre-otp"
                  name="otp"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  value={otpCode}
                  onChange={(e) => {
                    setOtpCode(e.target.value.replace(/\D/g, "").slice(0, 6));
                    clearErr("otp");
                  }}
                  onPaste={(e) => {
                    const pasted = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
                    if (pasted) {
                      e.preventDefault();
                      setOtpCode(pasted);
                      clearErr("otp");
                    }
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
                  {otpVerifying ? "Verifying…" : "Verify OTP"}
                </button>
              </div>
              {errors.otp ? <p role="alert" className="mt-1 text-xs font-medium text-red-600">{errors.otp}</p> : null}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-gray)]">
              <span>OTP expires in {otpExpiresMinutes} {otpExpiresMinutes === 1 ? "minute" : "minutes"}.</span>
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

        {/* 4. Official Mobile Number */}
        <div>
          <label htmlFor="centre-phone" className="block text-[13px] font-semibold text-[var(--navy)]">
            Official Mobile Number <span>*</span>
          </label>
          <input
            id="centre-phone"
            name="phone"
            type="tel"
            inputMode="numeric"
            required
            value={phone}
            onChange={(e) => {
              setPhone(e.target.value);
              clearErr("phone");
            }}
            placeholder="10-digit Indian mobile number"
            className={`mt-1.5 w-full text-sm ${errors.phone ? "border-red-400" : ""}`}
          />
          {errors.phone ? <p role="alert" className="mt-1 text-xs font-medium text-red-600">{errors.phone}</p> : null}
        </div>

        {/* 5. Password */}
        <div>
          <label htmlFor="centre-password" className="block text-[13px] font-semibold text-[var(--navy)]">
            Password <span>*</span>
          </label>
          <div className="relative mt-1.5 flex items-center">
            <input
              id="centre-password"
              name="password"
              type={showPassword ? "text" : "password"}
              required
              minLength={10}
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                clearErr("password");
              }}
              placeholder="Min 10 characters"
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
            10–72 characters with uppercase, lowercase, and a number.
          </p>
          {errors.password ? <p role="alert" className="mt-1 text-xs font-medium text-red-600">{errors.password}</p> : null}
        </div>

        {/* 6. Confirm Password */}
        <div>
          <label htmlFor="centre-confirm-password" className="block text-[13px] font-semibold text-[var(--navy)]">
            Confirm Password <span>*</span>
          </label>
          <div className="relative mt-1.5 flex items-center">
            <input
              id="centre-confirm-password"
              name="confirmPassword"
              type={showConfirmPassword ? "text" : "password"}
              required
              minLength={10}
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
          {errors.confirmPassword ? <p role="alert" className="mt-1 text-xs font-medium text-red-600">{errors.confirmPassword}</p> : null}
        </div>

        {/* 7. Terms and Privacy Policy */}
        <div>
          <div className="flex items-start gap-2.5">
            <input
              id="centre-accept-terms"
              name="acceptTerms"
              type="checkbox"
              checked={acceptTerms}
              onChange={(e) => {
                setAcceptTerms(e.target.checked);
                clearErr("acceptTerms");
              }}
              className="mt-0.5 h-4 w-4 shrink-0 rounded border-[var(--border-color)] accent-[#f43f5e] cursor-pointer"
            />
            <label htmlFor="centre-accept-terms" className="text-[13px] font-normal text-[var(--text-dark)] cursor-pointer leading-snug">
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
          {errors.acceptTerms ? <p role="alert" className="mt-1 text-xs font-medium text-red-600">{errors.acceptTerms}</p> : null}
        </div>

        <button
          type="submit"
          disabled={pending}
          className="inline-flex w-full min-h-[46px] items-center justify-center rounded-xl bg-[#f43f5e] px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#e11d48] disabled:opacity-60"
        >
          {pending ? "Creating Centre Account…" : "Create Centre Account"}
        </button>

        <p className="pt-1 text-center text-[13px] text-[var(--text-gray)]">
          Already registered?{" "}
          <Link href="/centres/login" className="font-semibold text-[#e11d48] hover:underline">
            Sign In
          </Link>
        </p>
      </form>

      {successModal ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="centre-reg-success-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
        >
          <div className="surface relative w-full max-w-md rounded-2xl border border-[var(--rose-border)] bg-white p-6 shadow-xl motion-safe:animate-in motion-safe:fade-in motion-safe:zoom-in-95">
            <button
              type="button"
              onClick={() => router.push(`/centres/login?email=${encodeURIComponent(successModal.email)}`)}
              aria-label="Close"
              className="absolute right-4 top-4 rounded-lg p-1.5 text-muted hover:bg-[var(--bg-page)]"
            >
              <X className="h-4 w-4" />
            </button>
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
              <CheckCircle2 className="h-7 w-7 motion-safe:transition-transform motion-safe:duration-300" />
            </div>
            <h2 id="centre-reg-success-title" className="mt-4 text-center text-xl font-bold text-[var(--navy)]">
              Registration Successful!
            </h2>
            <p className="mt-1 text-center text-sm font-semibold text-[#e11d48]">
              Welcome to Fight D Fear Martial Arts.
            </p>
            <p className="mt-2 text-center text-sm leading-6 text-[var(--text-gray)]">
              Your Martial Arts Centre account has been created successfully. Complete your centre profile and submit the required credentials for administrative verification.
            </p>
            <div className="mt-6">
              <button
                type="button"
                onClick={() => router.push(`/centres/login?email=${encodeURIComponent(successModal.email)}`)}
                className="inline-flex w-full min-h-[44px] items-center justify-center rounded-xl bg-[#f43f5e] px-5 text-sm font-bold text-white shadow-sm transition hover:bg-[#e11d48]"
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

type AuthMeCentreResponse = {
  user?: { role?: string; status?: string };
  verification?: { status?: string; reviewNote?: string | null } | null;
  centreProfileComplete?: boolean;
};

type LoginPopupState = {
  tone: "success" | "warning" | "error";
  heading: string;
  message: string;
  reviewNote?: string | null;
  buttonLabel: string;
  targetUrl: string | null;
};

function resolveCentreLoginPopup(me: AuthMeCentreResponse, returnTo?: string): LoginPopupState {
  const verStatus = me.verification?.status || "DRAFT";
  const reviewNote = me.verification?.reviewNote || null;

  if (me.user?.status === "SUSPENDED" || verStatus === "SUSPENDED") {
    return {
      tone: "error",
      heading: "Account Access Restricted",
      message:
        "Your Martial Arts Centre account is currently restricted. Please review your account status or contact the Fight D Fear support team.",
      buttonLabel: "View Account Status",
      targetUrl: "/centres/verification-status",
    };
  }
  if (verStatus === "APPROVED") {
    return {
      tone: "success",
      heading: "Login Successful!",
      message:
        "Welcome back to your Martial Arts Centre. You can now manage your programs, batches, instructors, trainees and centre operations.",
      buttonLabel: "Go to Centre Dashboard",
      targetUrl: resolveMartialCentreTargetHref({
        verificationStatus: verStatus,
        userStatus: me.user?.status,
        returnTo,
      }),
    };
  }
  if (verStatus === "PENDING_REVIEW") {
    return {
      tone: "warning",
      heading: "Application Under Review",
      message:
        "Your Martial Arts Centre application is currently being reviewed by the Fight D Fear administration team. You will be notified once the verification process is completed.",
      buttonLabel: "View Verification Status",
      targetUrl: "/centres/verification-status",
    };
  }
  if (verStatus === "CHANGES_REQUESTED") {
    return {
      tone: "warning",
      heading: "Profile Updates Required",
      message:
        "Our verification team has requested changes to your Centre application. Please review the requested corrections and resubmit your profile.",
      reviewNote,
      buttonLabel: "Review Requested Changes",
      targetUrl: resolveMartialCentreTargetHref({
        verificationStatus: verStatus,
        userStatus: me.user?.status,
        returnTo,
      }),
    };
  }
  if (verStatus === "REJECTED") {
    return {
      tone: "error",
      heading: "Application Not Approved",
      message:
        "Your Centre application has not been approved. Please review the administrative decision and available next steps.",
      reviewNote,
      buttonLabel: "View Application Status",
      targetUrl: "/centres/verification-status",
    };
  }
  return {
    tone: "success",
    heading: "Login Successful!",
    message:
      "Welcome back! Complete your Martial Arts Centre profile to continue with the verification process.",
    buttonLabel: "Complete Centre Profile",
    targetUrl: resolveMartialCentreTargetHref({
      verificationStatus: verStatus,
      userStatus: me.user?.status,
      returnTo,
    }),
  };
}

export function CentreLoginForm({ defaultEmail = "", returnTo }: { defaultEmail?: string; returnTo?: string }) {
  const push = useToasts((state) => state.push);

  const [email, setEmail] = useState(defaultEmail);
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [pending, setPending] = useState(false);
  const [errors, setErrors] = useState<{ email?: string; password?: string; form?: string }>({});
  const [popup, setPopup] = useState<LoginPopupState | null>(null);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending || popup) return;

    const nextErrs: typeof errors = {};
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) {
      nextErrs.email = "Registered email address is required.";
    } else if (!EMAIL_REGEX.test(cleanEmail)) {
      nextErrs.email = "Please enter a valid email address.";
    }
    if (!password) {
      nextErrs.password = "Password is required.";
    }
    if (Object.keys(nextErrs).length > 0) {
      setErrors(nextErrs);
      return;
    }

    setErrors({});
    setPending(true);
    try {
      const res = await api<{ user?: { role?: string } }>("/api/auth/login", {
        method: "POST",
        headers: { "x-fdf-portal": "MARTIAL_ARTS" },
        body: JSON.stringify({ email: cleanEmail, password, portal: "MARTIAL_ARTS" }),
      });

      if (res.user?.role !== "MARTIAL_ARTS_CENTRE") {
        await api("/api/auth/logout", {
          method: "POST",
          headers: { "x-fdf-portal": portalForRole(res.user?.role || "MEMBER") },
        }).catch(() => undefined);
        const msg = "This sign-in is for Martial Arts Centre accounts. Please use the portal matching your role.";
        setErrors({ form: msg });
        push(msg, "err");
        return;
      }

      const me = await api<AuthMeCentreResponse>("/api/auth/me", {
        headers: { "x-fdf-portal": "MARTIAL_ARTS" },
      });
      setPopup(resolveCentreLoginPopup(me, returnTo));
    } catch (err) {
      if (err instanceof ApiClientError && err.code === "ACCOUNT_INACTIVE") {
        setPopup({
          tone: "error",
          heading: "Account Access Restricted",
          message:
            "Your Martial Arts Centre account is currently restricted. Please review your account status or contact the Fight D Fear support team.",
          buttonLabel: "View Account Status",
          targetUrl: "/support",
        });
        return;
      }
      const msg = err instanceof Error ? err.message : "Email or password is incorrect.";
      setErrors({ form: msg });
      push(msg, "err");
    } finally {
      setPending(false);
    }
  }

  function proceedFromPopup() {
    if (!popup) return;
    const target = popup.targetUrl;
    setPopup(null);
    if (target) {
      window.location.assign(target);
    }
  }

  return (
    <>
      <form noValidate className="space-y-4 w-full min-w-0" method="post" onSubmit={(e) => void onSubmit(e)}>
        {errors.form ? (
          <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
            {errors.form}
          </div>
        ) : null}

        <div>
          <label htmlFor="centre-login-email" className="block text-[13px] font-semibold text-[var(--navy)]">
            Registered Email Address <span>*</span>
          </label>
          <input
            id="centre-login-email"
            name="email"
            type="email"
            required
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              setErrors((p) => ({ ...p, email: undefined, form: undefined }));
            }}
            placeholder="centre@example.com"
            className={`mt-1.5 w-full text-sm ${errors.email ? "border-red-400" : ""}`}
          />
          {errors.email ? <p role="alert" className="mt-1 text-xs font-medium text-red-600">{errors.email}</p> : null}
        </div>

        <div>
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="centre-login-password" className="block text-[13px] font-semibold text-[var(--navy)]">
              Password <span>*</span>
            </label>
            <Link href="/forgot-password?redirect=/centres/login" className="text-xs font-semibold text-[#e11d48] hover:underline">
              Forgot Password?
            </Link>
          </div>
          <div className="relative mt-1.5 flex items-center">
            <input
              id="centre-login-password"
              name="password"
              type={showPassword ? "text" : "password"}
              required
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                setErrors((p) => ({ ...p, password: undefined, form: undefined }));
              }}
              placeholder="Enter your password"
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
          {errors.password ? <p role="alert" className="mt-1 text-xs font-medium text-red-600">{errors.password}</p> : null}
        </div>

        <button
          type="submit"
          disabled={pending}
          className="inline-flex w-full min-h-[46px] items-center justify-center rounded-xl bg-[#f43f5e] px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#e11d48] disabled:opacity-60"
        >
          {pending ? "Signing in…" : "Sign In"}
        </button>

        <p className="pt-1 text-center text-[13px] text-[var(--text-gray)]">
          New Martial Arts Centre?{" "}
          <Link href="/centres/registerCentre" className="font-semibold text-[#e11d48] hover:underline">
            Register a Centre
          </Link>
        </p>
      </form>

      {popup ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="centre-login-popup-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
        >
          <div className="surface relative w-full max-w-md rounded-2xl border border-[var(--rose-border)] bg-white p-6 shadow-xl motion-safe:animate-in motion-safe:fade-in motion-safe:zoom-in-95">
            <button
              type="button"
              onClick={proceedFromPopup}
              aria-label="Close"
              className="absolute right-4 top-4 rounded-lg p-1.5 text-muted hover:bg-[var(--bg-page)]"
            >
              <X className="h-4 w-4" />
            </button>
            <div
              className={`mx-auto flex h-12 w-12 items-center justify-center rounded-full ${
                popup.tone === "success"
                  ? "bg-emerald-50 text-emerald-600"
                  : popup.tone === "warning"
                    ? "bg-amber-50 text-amber-600"
                    : "bg-rose-50 text-[#e11d48]"
              }`}
            >
              {popup.tone === "success" ? (
                <CheckCircle2 className="h-7 w-7" />
              ) : popup.tone === "warning" ? (
                <Clock3 className="h-7 w-7" />
              ) : popup.heading === "Account Access Restricted" ? (
                <ShieldAlert className="h-7 w-7" />
              ) : (
                <AlertTriangle className="h-7 w-7" />
              )}
            </div>
            <h2 id="centre-login-popup-title" className="mt-4 text-center text-xl font-bold text-[var(--navy)]">
              {popup.heading}
            </h2>
            <p className="mt-2 text-center text-sm leading-6 text-[var(--text-gray)]">
              {popup.message}
            </p>
            {popup.reviewNote ? (
              <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                <strong>Reviewer note:</strong> {popup.reviewNote}
              </div>
            ) : null}
            <div className="mt-6">
              <button
                type="button"
                onClick={proceedFromPopup}
                className="inline-flex w-full min-h-[44px] items-center justify-center rounded-xl bg-[#f43f5e] px-5 text-sm font-bold text-white shadow-sm transition hover:bg-[#e11d48]"
              >
                {popup.buttonLabel}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
