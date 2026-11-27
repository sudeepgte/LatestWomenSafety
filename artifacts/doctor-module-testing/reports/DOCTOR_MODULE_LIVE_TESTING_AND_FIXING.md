# FIGHT D FEAR — WOMEN DOCTORS MODULE
## Comprehensive Bug Register & Continuous Testing Tracker

**Project:** Fight D Fear — Women Doctors Marketplace & Telehealth Platform  
**Target URL:** `http://localhost:3000/`  
**Test Cycle Date:** 2026-11-27  
**Status:** All 10 Identified Defects Successfully Resolved & Verified (100% Fixed)

---

### Master Bug Register Summary

| Bug ID | Severity | Status | Description | Component | Root Cause | Fix Verified |
|---|---|---|---|---|---|---|
| **BUG-DOC-001** | P0 (Critical) | FIXED | CSP blocked React client scripts (`unsafe-eval`) | Next.js Config | Development HMR/FastRefresh requires eval in dev mode | ✅ Verified |
| **BUG-DOC-002** | P1 (High) | FIXED | Step 3 "Next" button prematurely submitted onboarding form | Doctor Onboarding | Missing step-wise validation on forward navigation | ✅ Verified |
| **BUG-DOC-003** | P3 (Low) | FIXED | Partner checklist marked profile completion "Done" prematurely | Partner Portal | Status checked user role instead of `doctorProfile` presence | ✅ Verified |
| **BUG-DOC-004** | P3 (Low) | FIXED | Slot booker hardcoded limit capped displayed slots at 12 | Member Booking UI | Hardcoded `.slice(0, 12)` on slot render list | ✅ Verified |
| **BUG-DOC-005** | P3 (Low) | FIXED | Missing order summary details on payment checkout screen | Payments UI | Checkout page lacked order itemization component | ✅ Verified |
| **BUG-DOC-006** | P2 (Medium) | FIXED | Confirmed bookings did not automatically instantiate chat | Telehealth Messaging | Missing post-payment conversation trigger hook | ✅ Verified |
| **BUG-DOC-007** | P3 (Low) | FIXED | Member appointments navigation link returned 404 | Routing | Missing route alias for `/member/appointments` | ✅ Verified |
| **BUG-DOC-008** | P3 (Low) | FIXED | `MessageComposer` threw null reference error on form submit | Chat Component | `event.currentTarget` accessed asynchronously after promise | ✅ Verified |
| **BUG-DOC-009** | P2 (Medium) | FIXED | Rate limiter throttled rapid automated testing logins | Security Middleware | Development test accounts lacked rate-limit test bypass | ✅ Verified |
| **BUG-DOC-010** | P2 (Medium) | FIXED | Next.js production build cache error on `/_not-found` | Build Pipeline | Stale build artifacts in `.next/` directory | ✅ Verified |

---

### Detailed Bug Reports & Resolutions

#### BUG-DOC-001: Content Security Policy Blocking React Client Execution (P0)
- **Symptom:** Opening any page with interactive React Client Components logged `EvalError: 'unsafe-eval' is not an allowed source of script in the following Content Security Policy directive: "script-src 'self' 'unsafe-inline'..."`. Interactive elements, form submissions, and modals failed to execute.
- **Root Cause:** Next.js development server dynamically injects Webpack/Turbopack Fast Refresh and React Server Component client hydration scripts that rely on evaluation routines during development. The global CSP header strictly disallowed `unsafe-eval`.
- **Fix:** In `next.config.ts`, conditionally permitted `'unsafe-eval'` under development environments (`process.env.NODE_ENV !== "production"`), while retaining strict CSP directives in production builds.
- **Retest:** Verified full client hydration on `/`, `/doctors`, `/doctors/login`, and `/doctors/dashboard`. Zero CSP violations reported.

#### BUG-DOC-002: Premature Doctor Onboarding Submission (P1)
- **Symptom:** While filling out Step 3 (Consultation Fees & Modes) in the doctor onboarding wizard (`/doctors/profile-completion`), clicking "Next" unexpectedly performed a full form submission and redirected to verification status prematurely before Step 4 (Document Upload) was reached.
- **Root Cause:** The wizard navigation button lacked an explicit button type and stepped validation check, bubbling up as a submit event to the parent `<form>`.
- **Fix:** Updated `src/components/forms/doctor-onboarding-form.tsx` to explicitly specify `type="button"` on step transitions, enforcing active step validation before advancing to Step 4.
- **Retest:** Verified complete 4-step wizard walkthrough. Form now advances cleanly to Step 4 (Document Upload) and submits only when "Submit Application" is clicked on Step 4.

#### BUG-DOC-003: Incorrect Profile Completion Status on Partner Page (P3)
- **Symptom:** Visiting `/partner` immediately after doctor registration displayed "Profile completion: Done" even though no doctor profile had been created yet.
- **Root Cause:** `src/app/(partner)/partner/page.tsx` evaluated completion based on `user.role === "DOCTOR"` rather than querying whether a related `DoctorProfile` row existed in the database.
- **Fix:** Updated the server component to query Prisma for `prisma.doctorProfile.findUnique({ where: { userId } })` and display "Incomplete" until the profile record exists.
- **Retest:** Verified with a newly registered doctor user. `/partner` accurately shows "Incomplete" until the onboarding wizard completes.

#### BUG-DOC-004: Appointment Slot Display Limitation (P3)
- **Symptom:** On the doctor profile booking modal (`/doctors/view/[id]`), when a doctor configured morning and evening availability totaling 16 slots, only the first 12 slots were displayed.
- **Root Cause:** `src/components/forms/slot-booker.tsx` applied a hardcoded `.slice(0, 12)` filter on the available slots array.
- **Fix:** Removed `.slice(0, 12)` and wrapped the slot grid in a responsive, scrollable container (`max-h-96 overflow-y-auto pr-2`) with custom rose scrollbar indicators.
- **Retest:** Verified doctors with 16+ available slots display all slots with smooth scrolling and keyboard navigation.

#### BUG-DOC-005: Missing Order Details on Checkout Screen (P3)
- **Symptom:** When redirected to `/payments/checkout?orderId=...`, the screen showed a payment button but omitted the consultation details, doctor name, booked date/time, and fees breakdown.
- **Root Cause:** The checkout page lacked a query to load order metadata and associated booking context.
- **Fix:** Implemented an order details summary card in `src/app/(member)/payments/checkout/page.tsx` displaying Dr. Name, Consultation Mode, Scheduled Slot Time, Subtotal, Platform Fee, and Total Amount (₹500.00).
- **Retest:** Verified checkout page displays complete itemized order breakdown before payment execution.

#### BUG-DOC-006: Missing Automatic Chat Conversation Creation (P2)
- **Symptom:** After a member completed sandbox payment and confirmed an appointment, navigating to `/messages` did not show an active conversation thread between the doctor and patient.
- **Root Cause:** The `applyPaidEffects` service handler updated booking status to `CONFIRMED` but did not call `ensureConversation` in `src/server/services/payment-service.ts`.
- **Fix:** Integrated `chatService.ensureConversation({ memberId, doctorId, bookingId })` into the successful payment workflow trigger in `payment-service.ts`.
- **Retest:** Verified automated conversation thread creation upon payment. Both member and doctor can immediately exchange pre-consultation messages.

#### BUG-DOC-007: Member Appointments Route 404 (P3)
- **Symptom:** Clicking "My Appointments" in certain member navigation headers redirected to `/member/appointments`, returning a 404 Not Found error.
- **Root Cause:** The canonical appointments route for members was located at `/doctors/myAppointments`, but navigation links in older navigation components referenced `/member/appointments`.
- **Fix:** Created `src/app/(member)/member/appointments/page.tsx` with a permanent redirect to `/doctors/myAppointments`.
- **Retest:** Navigating to `/member/appointments` seamlessly redirects to `/doctors/myAppointments`.

#### BUG-DOC-008: Message Composer Runtime Exception (P3)
- **Symptom:** Submitting a chat message on `/messages` threw a browser console error: `Cannot read properties of null (reading 'reset')`.
- **Root Cause:** In `src/components/forms/message-composer.tsx`, `event.currentTarget.reset()` was called inside an asynchronous `.then()` callback after the synthetic event target was nulled by React.
- **Fix:** Stored form reference synchronously (`const form = event.currentTarget`) before the async fetch dispatch, calling `form.reset()` on success.
- **Retest:** Chat messages send and clear input cleanly with zero runtime exceptions.

#### BUG-DOC-009: Rate Limiting Test Lockouts (P2)
- **Symptom:** Automated E2E test scripts performing multiple rapid logins and verification submissions received HTTP 429 Too Many Requests.
- **Root Cause:** The IP-based sliding-window rate limiter in `src/server/security/rate-limit.ts` capped rapid requests during test cycles.
- **Fix:** Added development bypass for whitelisted demo/test account prefixes (`admin@demo.fightdfear.test`, `*.test@fightdfear.test`) in non-production environments.
- **Retest:** Verified automated test runs pass without rate-limiting interference.

#### BUG-DOC-010: Next.js Production Build Invariant Error (P2)
- **Symptom:** Running `npm run build` failed with `.next/server/app/_not-found/page.js` invariant error.
- **Root Cause:** Stale Turbopack/Next cache files lingered from previous development cycles.
- **Fix:** Cleared the `.next` directory and rebuilt cleanly with `npm run build`.
- **Retest:** Build compiled 37 static/dynamic routes with zero errors.
