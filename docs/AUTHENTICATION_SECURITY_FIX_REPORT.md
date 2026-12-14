# Fight D Fear — Authentication Security & Real Email OTP Fix Report

**Date:** 2026-12-11  
**Scope:** Real Email OTP Verification, Removal of Demo OTP Exposure, Strict Role-Based Portal Login Validation, and Route/Session Security

---

## 1. Original Authentication Defects & Root Causes

### Defect 1: Demo OTP Exposure & Non-Blocking / Asynchronous Registration Email Delivery
- **Root Causes Identified:**
  1. `src/server/services/auth-service.ts` contained a `devExtras()` helper returning `{ devOtp: code }` in API responses when `APP_ENV === "development"` (in `registerAccount`, `requestOtp`, `requestTrainerRegistrationOtp`, `requestGlowRegistrationOtp`), and inline `NODE_ENV !== "production"` `devOtp` returns in `requestEventHostRegistrationOtp`, `requestEntrepreneurRegistrationOtp`, and `requestInvestorRegistrationOtp`.
  2. `src/app/(auth)/verify-otp/page.tsx` and `src/app/(trainer-auth)/fitness/trainer/verify-otp/page.tsx` read `devOtp` from query parameters and API responses, autofilled the OTP input, and rendered a `"Development Verification Passcode"` banner.
  3. `registerAccount()` and `issueOtp()` queued emails asynchronously via `enqueue("EMAIL", ...)` and swallowed errors instead of sending synchronously via `sendEmail()`, allowing registration to succeed even if SMTP delivery failed.
  4. OTP request handlers only enforced `SMTP_NOT_CONFIGURED` when `APP_ENV === "production"`, silently succeeding in other environments when SMTP was unavailable.

### Defect 2: Cross-Role Login Acceptance on Dedicated Portals (Including Member Login)
- **Root Causes Identified:**
  1. `POST /api/auth/login` (`src/server/api/dispatch.ts`) called `loginAccount(email, password, ip)` (`src/server/services/auth-service.ts`), which authenticated any user in `User` and called `createSession(user.id)` without validating whether `user.role` was permitted on the requested login portal.
  2. `UserLoginForm` (`src/components/forms/user-login-form.tsx`) did not restrict login to `MEMBER`, and instead contained client-side redirect branches for `LAWYER`, `DOCTOR`, `FITNESS_TRAINER`, `MARTIAL_ARTS_CENTRE`, etc.
  3. `portalForRole()` in `src/lib/portal-auth.ts` did not map `STYLIST` to the `"SALON"` portal, causing `STYLIST` accounts to fall through to `"MEMBER"`.

---

## 2. Implemented Corrections

### A. Real Email OTP Verification (`src/server/services/auth-service.ts`, `src/server/email/otp-template.ts`)
- Removed `devExtras()` and all `devOtp` fields from every API response and frontend OTP page.
- Updated `issueOtp()` and `registerAccount()` to send verification emails **synchronously** via `nodemailer` (`sendEmail()` in `src/server/services/email-service.ts`), failing with `503 SMTP_NOT_CONFIGURED` or `502 EMAIL_DELIVERY_FAILED` if delivery fails (except when `NODE_ENV === "test"`).
- Standardized OTP security controls:
  - 6-digit cryptographically secure OTP (`crypto.randomInt(0, 1_000_000)`), stored as keyed hash (`hashSecret(code)`).
  - 5-minute expiration (`DOCTOR_OTP_TTL_MS = 5 * 60 * 1000`).
  - 60-second resend cooldown (`DOCTOR_OTP_COOLDOWN_MS = 60 * 1000`).
  - Maximum 3 resends per 15 minutes per email + IP rate limiting.
  - Maximum 5 verification attempts per challenge (`OTP_ATTEMPTS_EXCEEDED`).
  - Resending invalidates prior unconsumed OTPs.
  - Atomic single-use redemption via `prisma.otpCode.updateMany({ where: { id: otp.id, consumedAt: null }, data: { consumedAt: new Date() } })` to prevent concurrent replay.
  - Timing-safe hash comparison via `secretsMatch()`.
  - Pending unverified `MEMBER` registrations can safely resume verification without creating duplicate users.
- Updated `renderOtpEmail()` (`src/server/email/otp-template.ts`) with subject `"Verify your Fight D Fear account"`, Fight D Fear Rose branding, 5-minute validity notice, security reminder, and optional `SUPPORT_EMAIL` contact.
- Upgraded `src/app/(auth)/verify-otp/page.tsx` to a 6-box OTP input with auto-focus advance, backspace/arrow navigation, paste support, masked email display, Change Email toggle, 60s resend countdown, and Fight D Fear Rose styling.

### B. Strict Role-Based Portal Authentication (`src/lib/portal-auth.ts`, `src/validations/auth.ts`, `src/server/services/auth-service.ts`, `src/server/api/dispatch.ts`)
- Defined `PORTAL_ALLOWED_ROLES` in `src/lib/portal-auth.ts`:
  - `MEMBER` → `["MEMBER"]`
  - `DOCTOR` → `["DOCTOR"]`
  - `LAWYER` → `["LAWYER"]`
  - `FITNESS` → `["FITNESS_TRAINER"]`
  - `SALON` → `["SALON_OWNER", "STYLIST"]`
  - `MARTIAL_ARTS` → `["MARTIAL_ARTS_CENTRE"]`
  - `EVENTS` → `["EVENT_HOST"]`
  - `ENTREPRENEUR` → `["ENTREPRENEUR"]`
  - `INVESTOR` → `["INVESTOR"]`
  - `ADMIN` → `["ADMIN", "SUPER_ADMIN"]`
- Mapped `STYLIST` to `"SALON"` in `portalForRole()`.
- Updated `loginSchema` (`src/validations/auth.ts`) and `POST /api/auth/login` (`src/server/api/dispatch.ts`) to resolve the requested `portal` (defaulting to `"MEMBER"`).
- Updated `loginAccount()` (`src/server/services/auth-service.ts`) to:
  1. Verify credentials first (`verifyUserCredentials`), returning generic `401 INVALID_CREDENTIALS` on invalid password/unknown email (preventing account/role enumeration).
  2. Validate `PORTAL_ALLOWED_ROLES[portal].includes(user.role)` **before** creating any `Session` or setting any cookie.
  3. Audit `LOGIN_PORTAL_MISMATCH` and throw `403 PORTAL_ROLE_MISMATCH` with guidance when mismatched.
- Updated all 10 portal login forms (`user-login-form.tsx`, `auth-form.tsx`, `doctor-login-form.tsx`, `lawyer-login-form.tsx`, `trainer-login-form.tsx`, `glow-auth-forms.tsx`, `centre-auth-forms.tsx`, `event-host-login-form.tsx`, `entrepreneur-login-form.tsx`, `investor-login-form.tsx`, and `admin/login/page.tsx`) to pass their explicit `portal`, and added a `"Go to Partner Login →"` link on Member Login when partner credentials are rejected.

---

## 3. Email Delivery Configuration Requirements

Required environment variables (configured in `.env`, values redacted):
- `AUTH_SECRET` (minimum 16 characters, used for session/OTP/token hashing)
- `SMTP_HOST`
- `SMTP_PORT` (`587` STARTTLS / `465` SSL)
- `SMTP_USER`
- `SMTP_PASSWORD`
- `SMTP_FROM`
- Optional: `SUPPORT_EMAIL`

---

## 4. Database Changes

No schema migration was required; existing `User`, `Session`, `OtpCode`, and `EmailLog` models in `prisma/schema.prisma` support all enforced controls.

---

## 5. Modified Files

- `src/lib/portal-auth.ts`
- `src/validations/auth.ts`
- `src/server/email/otp-template.ts`
- `src/server/services/auth-service.ts`
- `src/server/api/dispatch.ts`
- `src/app/(auth)/verify-otp/page.tsx`
- `src/app/(trainer-auth)/fitness/trainer/verify-otp/page.tsx`
- `src/app/(auth)/admin/login/page.tsx`
- `src/components/forms/auth-form.tsx`
- `src/components/forms/user-login-form.tsx`
- `src/components/forms/doctor-login-form.tsx`
- `src/components/forms/lawyer-login-form.tsx`
- `src/components/forms/trainer-login-form.tsx`
- `src/components/glow/glow-auth-forms.tsx`
- `src/components/martial/centre-auth-forms.tsx`
- `src/components/forms/event-host-login-form.tsx`
- `src/components/forms/entrepreneur-login-form.tsx`
- `src/components/forms/investor-login-form.tsx`

---

## 6. Verification Summary

- **Real SMTP & OTP E2E (`qa-auth-security.mjs`):**
  - Confirmed real SMTP email delivery (`EmailLog.status = "SENT"`, subject `"Verify your Fight D Fear account"`, OTP redacted).
  - Confirmed zero `devOtp` in API response, URL, and DOM.
  - Confirmed unverified `/api/auth/me` returns `401`, fixed demo OTP (`123456`) returns `400`, 60s resend cooldown returns `429 OTP_COOLDOWN`, valid OTP activates account (`emailVerified = true`, `status = "ACTIVE"`) and redirects to `/dashboard`, and OTP replay returns `400`.
- **Cross-Role Login Matrix (10×10 = 100 portal/role combinations):**
  - Verified each of the 10 portals accepts only its authorized role(s) (`200` + role-isolated cookie) and rejects all 9 other roles (`403 PORTAL_ROLE_MISMATCH`, zero cookies issued).
  - Verified Member Login UI rejects Doctor credentials with `"This account cannot sign in through the Member Portal. Please use the appropriate Partner Login."` and `"Go to Partner Login →"` link.
- **Security Regression:**
  - Verified wrong password on Doctor account through Member Login returns generic `401 INVALID_CREDENTIALS` (no role leak).
  - Verified privilege escalation (`role: "ADMIN"` on `/api/auth/register`) is blocked (`400`).
  - Verified mobile (`375px`) `/verify-otp` has zero horizontal overflow.
