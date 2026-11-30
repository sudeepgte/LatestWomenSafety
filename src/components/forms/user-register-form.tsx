"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { CheckCircle2, Eye, EyeOff, RefreshCw, X } from "lucide-react";
import { api } from "@/lib/api-client";
import { useToasts } from "@/components/ui/toast";
import { ClinicMapPicker } from "@/components/doctors/clinic-map-picker";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const NAME_REGEX = /^[\p{L}\s.'-]+$/u;
const PHONE_10_REGEX = /^\d{10}$/;
const PASSWORD_NUMBER_REGEX = /\d/;
const PASSWORD_SPECIAL_REGEX = /[!@#$%^&*]/;

function isAtLeast12(dobStr: string): boolean {
  const dob = new Date(dobStr);
  if (Number.isNaN(dob.getTime())) return false;
  const now = new Date();
  const cutoff = new Date(now.getFullYear() - 12, now.getMonth(), now.getDate());
  return dob <= cutoff;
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
  const [gender, setGender] = useState<"Female" | "Other" | "">("Female");
  const [dateOfBirth, setDateOfBirth] = useState("");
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
  const [successModal, setSuccessModal] = useState<{ email: string } | null>(null);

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
      setOtpCode("");
      setCooldown(res.cooldownSeconds || 60);
      setOtpNotice(res.message || "OTP sent successfully to your email address.");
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
        "/api/auth/user-otp/verify",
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
    if (!cleanName || cleanName.length < 2 || !NAME_REGEX.test(cleanName)) {
      nextErrs.name = "Please enter a valid full name.";
    }

    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !EMAIL_REGEX.test(cleanEmail)) {
      nextErrs.email = "Enter a valid email address.";
    } else if (!emailVerified || !emailVerificationToken || verifiedEmail !== cleanEmail) {
      nextErrs.email = "Please verify your email address with OTP before creating your account.";
    }

    const cleanPhone = phone.trim().replace(/[\s()-]/g, "");
    if (!PHONE_10_REGEX.test(cleanPhone)) {
      nextErrs.phone = "Enter a valid 10-digit phone number.";
    }

    if (!city.trim() || city.trim().length < 2) {
      nextErrs.city = "City / Location is required.";
    }

    if (gender !== "Female" && gender !== "Other") {
      nextErrs.gender = "Please select a valid gender.";
    }

    if (dateOfBirth && !isAtLeast12(dateOfBirth)) {
      nextErrs.dateOfBirth = "You must be at least 12 years old to register.";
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
          gender,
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
    <>
      <form className="space-y-4 w-full min-w-0" method="post" noValidate onSubmit={(e) => void handleSubmit(e)}>
        {errors.form ? (
          <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
            {errors.form}
          </div>
        ) : null}

        {/* 1. Full Name */}
        <div>
          <label htmlFor="user-name" className="block text-[13px] font-semibold text-[var(--navy)]">
            Full Name <span>*</span>
          </label>
          <input
            id="user-name"
            name="name"
            type="text"
            required
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              clearErr("name");
            }}
            placeholder="e.g. Ananya Verma"
            className={`mt-1.5 w-full text-sm ${errors.name ? "border-red-400" : ""}`}
          />
          {errors.name ? <p className="mt-1 text-xs font-medium text-red-600">{errors.name}</p> : null}
        </div>

        {/* 2. Email Address + Send Email OTP */}
        <div>
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="user-email" className="block text-[13px] font-semibold text-[var(--navy)]">
              Email Address <span>*</span>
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
              id="user-email"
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
              placeholder="you@email.com"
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
          {errors.email ? <p className="mt-1 text-xs font-medium text-red-600">{errors.email}</p> : null}
        </div>

        {otpSent && !emailVerified ? (
          <div className="rounded-xl border border-[var(--rose-border)] bg-[var(--rose-soft)]/50 p-3.5 space-y-2.5">
            {otpNotice ? <p className="text-xs font-medium text-[var(--navy)]">{otpNotice}</p> : null}
            <div>
              <label htmlFor="user-otp" className="block text-xs font-semibold text-[var(--navy)]">
                Enter 6-digit OTP <span>*</span>
              </label>
              <div className="mt-1.5 flex flex-col gap-2 sm:flex-row sm:items-stretch">
                <input
                  id="user-otp"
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

        {/* 3. Phone Number (10 digits) */}
        <div>
          <label htmlFor="user-phone" className="block text-[13px] font-semibold text-[var(--navy)]">
            Phone Number (10 digits) <span>*</span>
          </label>
          <input
            id="user-phone"
            name="phone"
            type="tel"
            inputMode="numeric"
            required
            value={phone}
            onChange={(e) => {
              setPhone(e.target.value);
              clearErr("phone");
            }}
            placeholder="10-digit mobile number"
            className={`mt-1.5 w-full text-sm ${errors.phone ? "border-red-400" : ""}`}
          />
          <p className="mt-1 text-xs text-[var(--text-gray)]">
            Phone number is saved for emergency alerts. SMS verification is optional on this server.
          </p>
          {errors.phone ? <p className="mt-1 text-xs font-medium text-red-600">{errors.phone}</p> : null}
        </div>

        {/* 4. City / Location + Select from Map */}
        <div className="space-y-2">
          <label htmlFor="user-city" className="block text-[13px] font-semibold text-[var(--navy)]">
            City / Location <span>*</span>
          </label>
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
            className={`w-full text-sm ${errors.city ? "border-red-400" : ""}`}
          />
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

        {/* 5. Gender */}
        <div>
          <label htmlFor="user-gender" className="block text-[13px] font-semibold text-[var(--navy)]">
            Gender <span>*</span>
          </label>
          <select
            id="user-gender"
            name="gender"
            required
            value={gender}
            onChange={(e) => {
              setGender(e.target.value as "Female" | "Other");
              clearErr("gender");
            }}
            className={`mt-1.5 w-full text-sm ${errors.gender ? "border-red-400" : ""}`}
          >
            <option value="Female">Female</option>
            <option value="Other">Other</option>
          </select>
          <p className="mt-1 text-xs text-[var(--text-gray)]">
            Fight D Fear is a women-only platform. Gender is required for safety features.
          </p>
          {errors.gender ? <p className="mt-1 text-xs font-medium text-red-600">{errors.gender}</p> : null}
        </div>

        {/* 6. Date of Birth */}
        <div>
          <label htmlFor="user-dob" className="block text-[13px] font-semibold text-[var(--navy)]">
            Date of Birth <span className="font-normal text-muted">(Optional)</span>
          </label>
          <input
            id="user-dob"
            name="dateOfBirth"
            type="date"
            value={dateOfBirth}
            onChange={(e) => {
              setDateOfBirth(e.target.value);
              clearErr("dateOfBirth");
            }}
            className={`mt-1.5 w-full text-sm ${errors.dateOfBirth ? "border-red-400" : ""}`}
          />
          {errors.dateOfBirth ? <p className="mt-1 text-xs font-medium text-red-600">{errors.dateOfBirth}</p> : null}
        </div>

        {/* 7. Password */}
        <div>
          <label htmlFor="user-password" className="block text-[13px] font-semibold text-[var(--navy)]">
            Password <span>*</span>
          </label>
          <div className="relative mt-1.5 flex items-center">
            <input
              id="user-password"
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
            Min 6 characters with a number and special character (!@#$%^&amp;*)
          </p>
          {errors.password ? <p className="mt-1 text-xs font-medium text-red-600">{errors.password}</p> : null}
        </div>

        {/* 8. Confirm Password */}
        <div>
          <label htmlFor="user-confirm-password" className="block text-[13px] font-semibold text-[var(--navy)]">
            Confirm Password <span>*</span>
          </label>
          <div className="relative mt-1.5 flex items-center">
            <input
              id="user-confirm-password"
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
          {errors.confirmPassword ? <p className="mt-1 text-xs font-medium text-red-600">{errors.confirmPassword}</p> : null}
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
              className="mt-0.5 h-4 w-4 shrink-0 rounded border-[var(--border-color)] accent-[#f43f5e] cursor-pointer"
            />
            <label htmlFor="user-accept-terms" className="text-[13px] font-normal text-[var(--text-dark)] cursor-pointer leading-snug">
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
          {pending ? "Creating account…" : "Create account"}
        </button>

        <p className="pt-1 text-center text-[13px] text-[var(--text-gray)]">
          Already have an account?{" "}
          <Link href="/login" className="font-semibold text-[#e11d48] hover:underline">
            Sign in
          </Link>
        </p>
      </form>

      {successModal ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="user-reg-success-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
        >
          <div className="surface relative w-full max-w-md rounded-2xl border border-[var(--rose-border)] bg-white p-6 shadow-xl">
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
            <h2 id="user-reg-success-title" className="mt-4 text-center text-xl font-bold text-[var(--navy)]">
              Registration Successful!
            </h2>
            <p className="mt-2 text-center text-sm leading-6 text-[var(--text-gray)]">
              Your Fight D Fear account has been created successfully. You can now log in using your registered email address and password.
            </p>
            <div className="mt-6">
              <button
                type="button"
                onClick={() => router.push(`/login?email=${encodeURIComponent(successModal.email)}`)}
                className="bg-brand w-full justify-center min-h-[44px] text-sm font-bold"
              >
                Go to User Login
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
