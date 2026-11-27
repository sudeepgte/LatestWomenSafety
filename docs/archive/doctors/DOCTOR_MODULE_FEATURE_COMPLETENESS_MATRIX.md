# Feature completeness matrix

Statuses reflect this session's code inspection plus the checks named in the test report. They do not re-certify the earlier 15-scenario QA signoff.

| Requirement | Route or service | Status |
| --- | --- | --- |
| Public doctor listing of approved profiles | `/doctors`, `listDoctors` | Implemented. Marketplace rendered 21 approved profiles from the database. |
| Profile and booking | `/doctors/view/[id]`, `SlotBooker` | Implemented. Booking now confirms a selected slot. |
| Registration, login, OTP | `/doctors/register`, `/doctors/login`, `/verify-otp` | Implemented. Demo doctor login reached the dashboard in the browser. |
| Onboarding and draft save | `/doctors/profile-completion` | Implemented for a complete profile. The API still rejects a partial profile, so a draft cannot be stored until required fields are valid. |
| Submission gate | `submitForReview` | Doctor applications now require a complete profile and at least one document. |
| Verification states | `VerificationStatus`, admin review | Existing states kept. Human labels come from `verificationCopy`. |
| Weekly availability | `DoctorScheduleForm`, `replaceAvailability` | Multiple intervals per day are saved through the existing rules API. |
| Date-specific leave | Not in schema | Not implemented. The UI says so. |
| Appointment lifecycle | Existing booking service | Unchanged server rules. Doctor actions use the existing transition list. |
| Concurrent booking | Existing slot transaction | Not retested in this session. |
| Messaging | `/messages` | Layout updated. Automatic creation remains in the payment service. Not retested end to end. |
| Prescription note | `addPrescription` | Composer added. Finalized notes are still rejected on a second save. Not a signed legal prescription. |
| Video consultation | None | Not implemented. Online visits link to messages. |
| Payments | Sandbox or Razorpay | Sandbox remains the fallback. No live charge was made. |
| Earnings | Commission rows | Displayed as calculated net, not a payout. |
| Reviews | Stored reviews | Shown only when rows exist. |
| Admin review | Existing admin routes | Queue presented as a table. Decision actions unchanged. |
