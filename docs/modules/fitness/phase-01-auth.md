# Fight D Fear — Fitness & Wellness Module
## Phase 01: Fitness Trainer Registration, Login & Authentication Documentation

### 1. Overview
The Fitness & Wellness module allows certified female personal trainers and coaches to register, verify their contact information, authenticate via Coach Studio, and enter the professional onboarding pipeline. This document covers Phase 01: Trainer Registration, Login, Contact Verification, Password Recovery, and Authentication Security.

### 2. Architecture & Canonical Routes
- **Partner Selection**: `http://localhost:3000/partner`
  - Fitness & Wellness Partner Card links directly to `/fitness/trainer/register` and `/fitness/trainer/login`.
- **Registration**: `/fitness/trainer/register`
  - Heading: "Join Coach Studio"
  - Subheading: "Start your professional fitness coaching journey with Fight D Fear."
  - Collects: First Name, Middle Name (Optional), Last Name, Email, Country Code (+91 default), Mobile Number, Password, Confirm Password, Terms acceptance, and Privacy Policy acknowledgement.
- **Contact Verification (OTP)**: `/fitness/trainer/verify-otp`
  - 6-digit one-time code delivery to registered email.
  - Development verification passcode banner in dev environment.
  - Resend cooldown timer (30 seconds) and attempt tracking.
- **Login**: `/fitness/trainer/login`
  - Heading: "Welcome to Coach Studio"
  - Supports email address or registered mobile identifier.
  - Role validation: Exclusively allows `FITNESS_TRAINER` and `ADMIN` roles. Rejects other roles from accessing the trainer workspace.
- **Forgot Password**: `/fitness/trainer/forgot-password`
  - Generates token-based expiring password recovery link.
- **Reset Password**: `/fitness/trainer/reset-password`
  - Validates password strength (10+ characters, uppercase, lowercase, number) and confirmation match.
- **Profile Completion**: `/fitness/trainer/profile-completion`
  - Dedicated destination following contact verification.
- **Verification Status**: `/fitness/trainer/verification-status`
  - Status banner (`DRAFT`, `INCOMPLETE`, `PENDING_REVIEW`, `CHANGES_REQUESTED`, `REJECTED`, `APPROVED`, `SUSPENDED`).
  - Step-by-step accreditation checklist and review history timeline.
- **Protected Dashboard**: `/fitness/trainer/dashboard`
  - Hardened server-side guard: Enforces `user.role === 'FITNESS_TRAINER'` AND `verification.status === 'APPROVED'` AND `user.status === 'ACTIVE'`. Unapproved trainers are immediately redirected to `/fitness/trainer/verification-status`.

### 3. Security Implementation
- **Password Protection**: Hashed using bcrypt with salt rounds (12). Plaintext passwords are never logged or stored.
- **Validation**: Strict Unicode name support (accented characters, hyphens, apostrophes) rejecting numeric-only entries. Country-code-aware phone validation.
- **Account Protection**: Duplicate email and phone prevention. No accidental overwriting of existing accounts across modules.
- **Session Protection**: HttpOnly, SameSite=lax cookie session management. Rate limiting on login and OTP generation.

### 4. Visible Browser Test Suite
Playwright E2E suite (`tests/e2e/fitness/trainer-auth.spec.ts`) covers all 25 critical paths:
1. Homepage to Become a Partner to Fitness & Wellness selection.
2. Form Validations: Empty submissions, invalid names, legitimate Unicode names, invalid emails, invalid mobile numbers, weak passwords, password mismatch, unaccepted terms.
3. Registration submission, OTP delivery, invalid OTP rejection, legitimate OTP verification, and onboarding redirection.
4. Duplicate registration handling.
5. Trainer Login with email and mobile, invalid credential feedback, status-based redirection, and unauthorized dashboard access rejection.
6. Forgot Password and Reset Password end-to-end workflow.
