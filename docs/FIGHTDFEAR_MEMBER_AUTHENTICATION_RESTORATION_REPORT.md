# Fight D Fear — Member Authentication & Registration Restoration Report

**Date:** 2026-12-11  
**Scope:** Complete Member Registration Restoration (`/register` & `/users/register`), Inline Real Email OTP Verification, Inclusive Gender Field, Strict Role-Based Portal Login, and Route/Session Security

---

## 1. Git History Audit & Regression Root Cause

- **Git Inspection:** Inspected `git log`, `git show 7fffe13:"src/app/(auth)/register/page.tsx"`, `src/app/(user-auth)/users/register/page.tsx`, and `src/components/forms/user-register-form.tsx`.
- **Root Cause of Missing Registration Fields:**
  - `/register` (`src/app/(auth)/register/page.tsx`) rendered `AuthForm` (`mode="register"`), a 4-field form (`name`, `email`, `phone`, `password`) that redirected to `/verify-otp`, whereas the full `UserRegisterForm` (`Full Name`, `Email + inline Send OTP + Verify OTP`, `Phone`, `City/Location + Map Picker`, `Gender`, `Date of Birth`, `Password + Confirm Password + strength meter`, `Terms & Privacy`) existed separately at `/users/register`.
- **Root Cause of Demo OTP Acceptance:**
  - `devExtras()` in `src/server/services/auth-service.ts` returned `devOtp` in API responses when `APP_ENV === "development"` (and `NODE_ENV !== "production"` in Event Host, Entrepreneur, Investor), while `/verify-otp` and `/fitness/trainer/verify-otp` autofilled `devOtp`. `registerAccount()` and `issueOtp()` also queued emails asynchronously via `enqueue("EMAIL", ...)`.
- **Root Cause of Cross-Role Login Acceptance:**
  - `POST /api/auth/login` (`src/server/api/dispatch.ts`) called `loginAccount()` without portal role validation, allowing any professional or admin account to authenticate on `/login` (`UserLoginForm`).

---

## 2. Restored Member Registration (`/register` & `/users/register`)

- Updated `src/app/(auth)/register/page.tsx` to render `UserRegisterForm` inside the approved Fight D Fear `AuthShell` (Soft Blush background, burgundy serif headings, flowing silk ribbons, Rose buttons, centered `820px` desktop card via `.fh-auth-card:has([data-auth-width="wide"])`).
- Organized `UserRegisterForm` (`src/components/forms/user-register-form.tsx`) into clear sections:
  1. **Personal Information:** Full Name, Phone Number (`+91` + 10-digit numeric input), Gender (unselected by default, inclusive options: `Woman (including transgender women)`, `Man`, `Non-binary`, `Prefer to self-describe` with optional text input, `Prefer not to say`), Date of Birth (optional, future-date & `< 12` age validation without timezone shift).
  2. **Email Verification:** Email Address + `Send OTP`, inline 6-box OTP verification (auto-focus advance, backspace/arrow navigation, paste support, masked email, 60s countdown, 5-min expiry), `"Email verified"` green badge + `Change Email` (resets verification state).
  3. **Location:** City / Location + `ClinicMapPicker` (`latitude`, `longitude`, `mapAddress`).
  4. **Account Security:** Password (min 6 chars, number + special character `!@#$%^&*` matching `userRegisterSchema`) with 4-segment strength indicator (`Weak`/`Fair`/`Good`/`Strong`), Confirm Password with independent Show/Hide toggle and mismatch feedback.
  5. **Consent & Flow:** Unchecked Terms of Service & Privacy Policy checkbox, `Create Account` button, `Sign In`, `Join as Partner`, and `Registration Successful!` modal with `Go to Sign In` redirecting to `/login?email=...`.
- **Privacy & Policy:** Gender, Date of Birth, and location are stored in `MemberProfile` and are not exposed publicly in Creator Hub searches or public APIs. No silent gender-based rejection is applied.

---

## 3. Real Email OTP & Security Controls

- Removed `devExtras()` and all `devOtp` exposures from API responses and frontend OTP pages.
- `requestUserRegistrationOtp()`, `issueOtp()`, and `registerAccount()` send verification emails synchronously via `nodemailer` (`sendEmail()`) using `renderOtpEmail()` with subject `"Verify your Fight D Fear account"`, Fight D Fear branding, 5-minute expiry, and security reminder. Delivery failures fail closed (`503`/`502`, never falling back to demo OTP).
- Enforced 5-minute TTL, 60s resend cooldown, max 3 resends per 15 min, max 5 attempts per challenge, timing-safe comparison (`secretsMatch`), atomic single-use redemption (`otpCode.updateMany` where `consumedAt: null`), and short-lived HMAC `emailVerificationToken` bound to email + `user-register` purpose.

---

## 4. Strict Role-Based Portal Login Matrix

- Defined `PORTAL_ALLOWED_ROLES` in `src/lib/portal-auth.ts` and mapped `STYLIST` to `"SALON"`.
- Updated `loginSchema`, `POST /api/auth/login`, and `loginAccount()` to verify credentials first (`401 INVALID_CREDENTIALS` on bad password, preventing role enumeration) and validate `PORTAL_ALLOWED_ROLES[portal]` **before** creating any `Session` or cookie (`403 PORTAL_ROLE_MISMATCH` + `LOGIN_PORTAL_MISMATCH` audit log).
- Updated `UserLoginForm`, `AuthForm`, `admin/login`, and all 8 partner login forms to pass their explicit `portal`.

---

## 5. Verification Results

| Check | Result | Scope / Notes |
|---|---|---|
| `npx tsc --noEmit` | **Passed** | Exit code 0 after final edits |
| `npx eslint` (modified files) | **Passed** | 0 errors |
| `npm run build` | **Passed** | Production Next.js build verified |
| `qa-auth-security.mjs` | **Passed (112/112)** | 10×10 cross-role login matrix, real SMTP delivery (`EmailLog.status = "SENT"`, OTP redacted), demo OTP rejection, 60s cooldown, replay rejection, wrong-password no-role-leak, privilege escalation block |
| `qa-member-register-full.mjs` | **Passed (13/13)** | `/register` all restored fields, unselected Gender, inline 6-box real OTP, demo OTP inline rejection, `Email verified` + `Change Email`, DB persistence (`User` + `MemberProfile`), redirect to `/login?email=...` -> `/dashboard`, responsive `320px/375px/768px/1440px` (0 horizontal overflow) |

- **Remaining Blockers / Policy Notes:** SMS OTP remains unavailable (email OTP is the primary verification channel); `APP_ENV` / `SMTP_*` must remain configured in production so `sendEmail()` delivers via SMTP.
- **Database Changes:** No destructive changes or schema resets; existing `User`, `MemberProfile`, `OtpCode`, `Session`, and `EmailLog` models used.
