# Women Doctors implementation

The module reuses shared auth, verification, booking, payments, messaging, and admin review. The latest local baseline is recorded in [RELEASE_SIGNOFF.md](RELEASE_SIGNOFF.md).

## Feature matrix

| Requirement | Route or service | Status |
| --- | --- | --- |
| Public listing of approved profiles | `/doctors`, `listDoctors` | Implemented |
| Profile and selected-slot booking | `/doctors/view/[id]`, `SlotBooker` | Implemented |
| Registration, login, OTP | `/doctors/register`, `/doctors/login`, `/verify-otp` | Implemented. Split-screen layout in Rose, Navy, and White with zero purple or plum interface styling. Approved doctors land on the dashboard |
| Professional Onboarding | `/doctors/profile-completion` | 10 comprehensive sections (Personal, Registration, Education, Scope, Experience, Clinic, Fees, Documents, Payout, Declarations). Step-by-step validation & draft persistence |
| Submission gate | `submitForReview`, `isDoctorProfileComplete` | Complete 10-step profile, verified declarations, and credential documents required |
| Verification states | Existing `VerificationStatus` | Human labels. No separate re-verification enum |
| Weekly availability | `DoctorScheduleForm`, `replaceAvailability` | Multiple intervals per day |
| Date-specific leave, buffer, languages, photo | Not in schema | Not implemented |
| Appointment lifecycle | Shared booking service | Existing transitions. Doctor appointment search filters that doctor's rows |
| Concurrent booking | Existing slot transaction | Not retested in the latest headed suite |
| Messaging | `/messages` | Layout updated. Conversation creation remains in the payment service |
| Prescription note | `addPrescription` | One note per booking. Second save returns 409. Prefixed `TEST / NOT FOR CLINICAL USE` |
| Video consultation | None | Not implemented. Online visits link to messages |
| Payments | Sandbox or Razorpay | Sandbox is the fallback. No live charge |
| Earnings | Commission rows | Calculated net, not a payout |
| Reviews | Stored reviews | Shown only when rows exist |
| Admin review | Existing admin routes | Queue is a table. Decision actions unchanged |

## Remediation that remains in the product

- Rate limiting no longer skips a key because it contains `test@`, `admin@demo`, `127.0.0.1`, or `local`.
- Partner progress for doctors uses the field completeness check, not the mere existence of a profile row.
- Checkout distinguishes sandbox confirmation from live collection.
- Prescription notes are composed from fields the doctor types.
- Appointment search filters by patient name or reference.

## Remaining dependencies

- Profile photographs, languages, consultation buffer, and date-specific blocked days need a reviewed schema change. They were not invented in the UI.
- Partial onboarding drafts are not persisted.
- Video needs a provider, server-created room, participant checks, and a join window. No fake meeting URL was added.
- Live collection needs a Razorpay key id, key secret, webhook secret, and a verified webhook endpoint. Those values were not added.
- Production CSP still allows `'unsafe-inline'` for scripts. A nonce migration was not done.
- Account deletion still follows existing Prisma cascades. No retention migration was added.
- `vitest.integration.config.ts` is not in the repository.
- No load test and no staging or production deployment were run.

## Historical plan

The original implementation plan and the first implementation report are in `docs/archive/doctors/`. Where they disagree with this file, this file is current.
