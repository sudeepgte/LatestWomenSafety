"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { User, Mail, Phone, Lock, Eye, EyeOff, CheckCircle2, XCircle, Sparkles } from "lucide-react";
import { api } from "@/lib/api-client";
import { useToasts } from "@/components/ui/toast";
import { NAME_REGEX, INDIAN_PHONE_REGEX, INTERNATIONAL_PHONE_REGEX } from "@/validations/auth";

export default function TrainerRegisterPage() {
  const router = useRouter();
  const push = useToasts((state) => state.push);

  const [firstName, setFirstName] = useState("");
  const [middleName, setMiddleName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [countryCode, setCountryCode] = useState("+91");
  const [mobileNumber, setMobileNumber] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [acceptPrivacy, setAcceptPrivacy] = useState(false);

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [pending, setPending] = useState(false);
  const [touched, setTouched] = useState<Record<string, boolean>>({});

  // Validation rules
  const isFirstNameValid = firstName.trim().length > 0 && NAME_REGEX.test(firstName.trim());
  const isMiddleNameValid = middleName.trim() === "" || NAME_REGEX.test(middleName.trim());
  const isLastNameValid = lastName.trim().length > 0 && NAME_REGEX.test(lastName.trim());

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const isEmailValid = emailRegex.test(email.trim());

  const rawPhone = mobileNumber.trim().replace(/\s+/g, "");
  const fullPhone = `${countryCode}${rawPhone}`;
  const isPhoneValid =
    countryCode === "+91"
      ? INDIAN_PHONE_REGEX.test(fullPhone) || INDIAN_PHONE_REGEX.test(rawPhone)
      : INTERNATIONAL_PHONE_REGEX.test(fullPhone);

  const hasLength = password.length >= 10 && password.length <= 72;
  const hasLower = /[a-z]/.test(password);
  const hasUpper = /[A-Z]/.test(password);
  const hasNumber = /[0-9]/.test(password);
  const isPasswordValid = hasLength && hasLower && hasUpper && hasNumber;
  const isConfirmValid = password.length > 0 && password === confirmPassword;

  const canSubmit =
    isFirstNameValid &&
    isMiddleNameValid &&
    isLastNameValid &&
    isEmailValid &&
    isPhoneValid &&
    isPasswordValid &&
    isConfirmValid &&
    acceptTerms &&
    acceptPrivacy;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTouched({
      firstName: true,
      lastName: true,
      email: true,
      phone: true,
      password: true,
      confirmPassword: true,
      acceptTerms: true,
      acceptPrivacy: true,
    });

    if (!canSubmit) {
      push("Please resolve the highlighted validation errors before continuing.", "err");
      return;
    }

    setPending(true);
    const fullNameParts = [firstName.trim(), middleName.trim(), lastName.trim()].filter(Boolean);
    const fullName = fullNameParts.join(" ");

    // Standardize phone for storage
    const formattedPhone = countryCode === "+91" && !rawPhone.startsWith("+") ? `+91${rawPhone.replace(/^0+/, "")}` : fullPhone;

    try {
      const result = await api<{ userId: string; devOtp?: string }>("/api/auth/register", {
        method: "POST",
        body: JSON.stringify({
          name: fullName,
          email: email.trim().toLowerCase(),
          phone: formattedPhone,
          password,
          role: "FITNESS_TRAINER",
          acceptTerms: true,
        }),
      });

      push("Trainer account created! Please verify your email with the one-time code.");
      const params = new URLSearchParams({ email: email.trim().toLowerCase() });
      if (result.devOtp) {
        params.set("devOtp", result.devOtp);
      }
      router.push(`/fitness/trainer/verify-otp?${params.toString()}`);
    } catch (error) {
      push(error instanceof Error ? error.message : "Registration failed.", "err");
    } finally {
      setPending(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Editorial Header */}
      <div>
        <div className="inline-flex items-center gap-2 rounded-full border border-[var(--rose-border)] bg-[var(--rose-soft)] px-3 py-1 text-xs font-bold text-[var(--primary-button)]">
          <Sparkles className="h-3.5 w-3.5" />
          <span>FIGHT D FEAR · FITNESS & WELLNESS</span>
        </div>
        <h1 className="mt-3 text-3xl font-black text-[var(--navy)] tracking-tight">
          Join Coach Studio
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          Start your professional fitness coaching journey with Fight D Fear. Create your trainer account to access our client roster, scheduling, and wellness tools.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Names Row */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-bold text-[var(--navy)] uppercase tracking-wider">
              First Name <span className="text-rose-500">*</span>
            </label>
            <div className="relative mt-1.5 flex items-center">
              <User className="pointer-events-none absolute left-3.5 h-4 w-4 text-muted z-10" />
              <input
                type="text"
                required
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                onBlur={() => setTouched((t) => ({ ...t, firstName: true }))}
                placeholder="Rani"
                className={`has-left-icon text-sm ${
                  touched.firstName && !isFirstNameValid ? "border-rose-500 focus:border-rose-500" : ""
                }`}
              />
            </div>
            {touched.firstName && !isFirstNameValid && (
              <p className="mt-1 text-[11px] text-rose-500">Enter a valid first name.</p>
            )}
          </div>

          <div>
            <label className="block text-xs font-bold text-[var(--navy)] uppercase tracking-wider">
              Middle Name <span className="text-[11px] font-normal lowercase text-muted">(optional)</span>
            </label>
            <div className="relative mt-1.5 flex items-center">
              <User className="pointer-events-none absolute left-3.5 h-4 w-4 text-muted z-10" />
              <input
                type="text"
                value={middleName}
                onChange={(e) => setMiddleName(e.target.value)}
                onBlur={() => setTouched((t) => ({ ...t, middleName: true }))}
                placeholder="Devi"
                className={`has-left-icon text-sm ${
                  touched.middleName && !isMiddleNameValid ? "border-rose-500 focus:border-rose-500" : ""
                }`}
              />
            </div>
            {touched.middleName && !isMiddleNameValid && (
              <p className="mt-1 text-[11px] text-rose-500">Only letters, hyphens, and spaces.</p>
            )}
          </div>

          <div>
            <label className="block text-xs font-bold text-[var(--navy)] uppercase tracking-wider">
              Last Name <span className="text-rose-500">*</span>
            </label>
            <div className="relative mt-1.5 flex items-center">
              <User className="pointer-events-none absolute left-3.5 h-4 w-4 text-muted z-10" />
              <input
                type="text"
                required
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                onBlur={() => setTouched((t) => ({ ...t, lastName: true }))}
                placeholder="Lakshmibai"
                className={`has-left-icon text-sm ${
                  touched.lastName && !isLastNameValid ? "border-rose-500 focus:border-rose-500" : ""
                }`}
              />
            </div>
            {touched.lastName && !isLastNameValid && (
              <p className="mt-1 text-[11px] text-rose-500">Enter a valid last name.</p>
            )}
          </div>
        </div>

        {/* Email Address */}
        <div>
          <label className="block text-xs font-bold text-[var(--navy)] uppercase tracking-wider">
            Email Address <span className="text-rose-500">*</span>
          </label>
          <div className="relative mt-1.5 flex items-center">
            <Mail className="pointer-events-none absolute left-3.5 h-4 w-4 text-muted z-10" />
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              onBlur={() => setTouched((t) => ({ ...t, email: true }))}
              placeholder="coach@fightdfear.com"
              className={`has-left-icon text-sm ${
                touched.email && !isEmailValid ? "border-rose-500 focus:border-rose-500" : ""
              }`}
            />
          </div>
          {touched.email && !isEmailValid && (
            <p className="mt-1 text-[11px] text-rose-500">Please provide a valid email address.</p>
          )}
        </div>

        {/* Country Code & Mobile Number */}
        <div>
          <label className="block text-xs font-bold text-[var(--navy)] uppercase tracking-wider">
            Mobile Number <span className="text-rose-500">*</span>
          </label>
          <div className="mt-1.5 flex gap-2">
            <div className="w-[110px] shrink-0">
              <select
                value={countryCode}
                onChange={(e) => setCountryCode(e.target.value)}
                className="w-full rounded-xl border border-line bg-white px-3 py-2 text-sm font-semibold text-[var(--navy)]"
              >
                <option value="+91">🇮🇳 +91</option>
                <option value="+1">🇺🇸 +1</option>
                <option value="+44">🇬🇧 +44</option>
                <option value="+61">🇦🇺 +61</option>
                <option value="+971">🇦🇪 +971</option>
              </select>
            </div>
            <div className="relative min-w-0 flex-1 flex items-center">
              <Phone className="pointer-events-none absolute left-3.5 h-4 w-4 text-muted z-10" />
              <input
                type="tel"
                required
                value={mobileNumber}
                onChange={(e) => setMobileNumber(e.target.value)}
                onBlur={() => setTouched((t) => ({ ...t, phone: true }))}
                placeholder="98765 43210"
                className={`w-full has-left-icon text-sm ${
                  touched.phone && !isPhoneValid ? "border-rose-500 focus:border-rose-500" : ""
                }`}
              />
            </div>
          </div>
          {touched.phone && !isPhoneValid && (
            <p className="mt-1 text-[11px] text-rose-500">
              {countryCode === "+91"
                ? "Enter a valid 10-digit Indian mobile number starting with 6, 7, 8, or 9."
                : "Enter a valid international phone number format."}
            </p>
          )}
        </div>

        {/* Password & Confirm Password */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold text-[var(--navy)] uppercase tracking-wider">
              Password <span className="text-rose-500">*</span>
            </label>
            <div className="relative mt-1.5 flex items-center">
              <Lock className="pointer-events-none absolute left-3.5 h-4 w-4 text-muted z-10" />
              <input
                type={showPassword ? "text" : "password"}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                onBlur={() => setTouched((t) => ({ ...t, password: true }))}
                placeholder="Min 10 characters"
                className={`has-left-icon has-right-icon text-sm ${
                  touched.password && !isPasswordValid ? "border-rose-500 focus:border-rose-500" : ""
                }`}
              />
              <button
                type="button"
                className="absolute right-3.5 text-muted hover:text-[var(--navy)] z-10 p-1"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                data-testid="toggle-password-btn"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[var(--navy)] uppercase tracking-wider">
              Confirm Password <span className="text-rose-500">*</span>
            </label>
            <div className="relative mt-1.5 flex items-center">
              <Lock className="pointer-events-none absolute left-3.5 h-4 w-4 text-muted z-10" />
              <input
                type={showConfirm ? "text" : "password"}
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                onBlur={() => setTouched((t) => ({ ...t, confirmPassword: true }))}
                placeholder="Re-enter password"
                className={`has-left-icon has-right-icon text-sm ${
                  touched.confirmPassword && !isConfirmValid ? "border-rose-500 focus:border-rose-500" : ""
                }`}
              />
              <button
                type="button"
                className="absolute right-3.5 text-muted hover:text-[var(--navy)] z-10 p-1"
                onClick={() => setShowConfirm((v) => !v)}
                aria-label={showConfirm ? "Hide password" : "Show password"}
              >
                {showConfirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>
        </div>

        {/* Password Strength Checklist */}
        <div className="rounded-xl border border-line bg-slate-50 p-3 space-y-1.5 text-xs">
          <p className="font-bold text-[var(--navy)]">Password Requirements:</p>
          <div className="grid grid-cols-2 gap-1 text-[11px]">
            <div data-testid="req-length" className={`flex items-center gap-1.5 ${hasLength ? "text-emerald-700 font-semibold" : "text-muted"}`}>
              {hasLength ? <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" /> : <XCircle className="h-3.5 w-3.5" />}
              <span>10 to 72 characters</span>
            </div>
            <div data-testid="req-upper" className={`flex items-center gap-1.5 ${hasUpper ? "text-emerald-700 font-semibold" : "text-muted"}`}>
              {hasUpper ? <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" /> : <XCircle className="h-3.5 w-3.5" />}
              <span>Uppercase letter (A-Z)</span>
            </div>
            <div data-testid="req-lower" className={`flex items-center gap-1.5 ${hasLower ? "text-emerald-700 font-semibold" : "text-muted"}`}>
              {hasLower ? <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" /> : <XCircle className="h-3.5 w-3.5" />}
              <span>Lowercase letter (a-z)</span>
            </div>
            <div data-testid="req-number" className={`flex items-center gap-1.5 ${hasNumber ? "text-emerald-700 font-semibold" : "text-muted"}`}>
              {hasNumber ? <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" /> : <XCircle className="h-3.5 w-3.5" />}
              <span>Number (0-9)</span>
            </div>
          </div>
          {confirmPassword ? (
            <div className={`flex items-center gap-1.5 text-[11px] pt-1 ${isConfirmValid ? "text-emerald-700 font-semibold" : "text-rose-600 font-semibold"}`}>
              {isConfirmValid ? <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" /> : <XCircle className="h-3.5 w-3.5" />}
              <span>{isConfirmValid ? "Passwords match" : "Passwords do not match"}</span>
            </div>
          ) : null}
        </div>

        {/* Terms & Privacy Checkboxes */}
        <div className="space-y-2 pt-1 text-xs text-[var(--text-gray)]">
          <label className="flex items-start gap-2.5 cursor-pointer">
            <input
              type="checkbox"
              required
              checked={acceptTerms}
              onChange={(e) => setAcceptTerms(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-line text-[var(--primary-button)] focus:ring-[var(--primary-button)]"
            />
            <span>
              I accept the{" "}
              <Link href="/terms" target="_blank" className="font-semibold text-[var(--primary-button)] hover:underline">
                Terms & Conditions
              </Link>{" "}
              governing Coach Studio partners. <span className="text-rose-500">*</span>
            </span>
          </label>

          <label className="flex items-start gap-2.5 cursor-pointer">
            <input
              type="checkbox"
              required
              checked={acceptPrivacy}
              onChange={(e) => setAcceptPrivacy(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-line text-[var(--primary-button)] focus:ring-[var(--primary-button)]"
            />
            <span>
              I acknowledge the{" "}
              <Link href="/privacy" target="_blank" className="font-semibold text-[var(--primary-button)] hover:underline">
                Privacy Policy
              </Link>{" "}
              and platform verification standards. <span className="text-rose-500">*</span>
            </span>
          </label>
        </div>

        {/* Submit Action */}
        <div className="pt-2">
          <button
            type="submit"
            disabled={pending}
            className="bg-brand w-full justify-center min-h-[44px] text-sm font-bold shadow-sm disabled:opacity-50"
          >
            {pending ? "Creating Coach Account…" : "Register as Fitness Trainer"}
          </button>
        </div>
      </form>

      {/* Existing Account Footer Link */}
      <div className="pt-4 border-t border-line text-center text-xs text-muted">
        Already registered with Coach Studio?{" "}
        <Link href="/fitness/trainer/login" className="font-bold text-[var(--primary-button)] hover:underline">
          Sign In to Coach Studio →
        </Link>
      </div>
    </div>
  );
}
