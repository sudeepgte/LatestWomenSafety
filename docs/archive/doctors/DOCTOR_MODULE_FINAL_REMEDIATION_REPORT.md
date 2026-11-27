# Remediation in this pass

- Rate limiting no longer skips every key that contains `test@`, `admin@demo`, `127.0.0.1`, or `local`.
- Doctor submission checks `isDoctorProfileComplete` plus the existing document requirement.
- Partner onboarding progress for doctors uses the same field check instead of “a profile row exists”.
- Checkout loads the booking when the order has one, and the sandbox button cannot confirm a Razorpay order.
- Prescription notes are composed from fields the doctor types and are prefixed `TEST / NOT FOR CLINICAL USE`.
- Doctor login sends an approved doctor to `/doctors/dashboard`.
- Demo passwords were redacted from Markdown reports.

Resume session:

- The stale dev server on port 3000 was missing the verify-otp client chunk (404). It was stopped, `.next` was cleared, and one dev server was started again. OTP then rendered.
- Checkout no longer labels an unloaded order as unavailable live checkout.
- Appointment search filters the doctor’s own visits by patient name or reference.
- Playwright selectors follow the redesigned marketplace heading, the applicant row, and the sandbox button.

No database reset, deletion, or new migration was run.
