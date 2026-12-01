# Martial Arts module

Fight D Fear Martial Arts connects a centre owner, a member, and an administrator through the existing account, verification, payment, notification, invoice, and commission systems.

## Routes

Existing URLs remain the working routes:

- Centre registration and login: `/centres/registerCentre`, `/centres/login`
- Centre hub: `/centres/dashboard`, `/centres/batches`, `/centres/students`, `/centres/attendance`, `/centres/grading`, `/centres/instructors`, `/centres/past-sessions`, `/centres/finance`, `/centres/settings`
- Member discovery: `/centres/allcentres`, `/centres/details/[id]`, `/centres/apply/[batchId]`, `/centres/my-enrollments`
- Admin: `/admin/martial-overview`, `/admin/martial-pending`, `/admin/martial-verified`, `/admin/martial-changes`, `/admin/martial-rejected`, `/admin/martial-suspended`, `/admin/martial-enrollments`, `/admin/martial-centre/[userId]`

`/martial-arts/...` addresses redirect to those routes.

## Workflow

1. A centre account uses the shared registration and email OTP flow.
2. Profile completion is saved on `MartialCentre` and `profileData`.
3. Submission uses the shared `VerificationRequest` for `MARTIAL_ARTS`.
4. Operational tools stay locked until the centre is approved. The API enforces the same lock.
5. A member applies to a batch. No payment order is created.
6. The centre approves or rejects. Approval of a paid application sets `PENDING_PAYMENT` and reserves a seat. Approval does not activate a paid enrollment.
7. The member pays through the existing sandbox payment order. Verification marks the enrollment confirmed, snapshots commission, and issues a payment receipt.
8. Attendance is recorded manually or with a shared session QR tied to the centre, batch, and date.
9. Belt grading uses discipline-specific ranks. Promotion requires a completed score of at least 60 percent and creates one certificate.

## Status model

- Application: `PENDING_REVIEW`, `APPROVED`, `REJECTED`, `WITHDRAWN`
- Enrollment booking status: `PENDING`, `PENDING_PAYMENT`, `CONFIRMED`, `REJECTED`, `CANCELLED`
- Payment status stays on `PaymentOrder`

Approved unpaid applications and confirmed enrollments both count toward capacity. There is no automatic seat-expiry duration.

## Payments and commission

Martial Arts orders are forced to the sandbox provider. The member pays the stored monthly tuition plus the one-time admission fee. The existing commission rule is applied to that verified total because no approved rule excludes admission fees. Commission is not added on top of the member charge. Historical snapshots are not recalculated.

Renewals, automatic recurring charges, grace periods, and live bank payouts are not implemented. Payout collection is shown as deferred and bank account numbers are not stored.

## Attendance and grading

QR tokens are shared for one session window (15, 30, or 60 minutes) and stored hashed. Each trainee can check in once per occurrence. A token does not bypass enrollment checks. The platform does not claim that a scan proves physical presence.

The 60 percent promotion rule is a Fight D Fear grading threshold, not a federation standard. Certificates say they are platform records.

## Safeguarding limitation

Under-18 batches and members younger than 18 cannot enroll. Guardian consent is not implemented, so girls and teen age groups cannot be published as bookable batches.

## Database

Migration `20261201143000_martial_arts_module` adds columns and tables. It does not delete existing rows.

## Verification on 1 December 2026

Checked in the running development app with the seeded demo accounts.

- Centre sign-in reached the hub. Overview, batches, students, attendance, grading, finance, and settings rendered. Attendance correctly refused 1 December 2026 for the Monday/Wednesday demo batch.
- Member sign-in reached the marketplace, the demo centre profile, and My Martial Arts. The listed starting fee was the stored ₹4,000.00. Reviews showed “No reviews yet”.
- Admin overview showed 1 registered centre, 1 verified centre, 1 active batch, and ₹0.00 sandbox finance. The pending queue was empty.
- `tsc --noEmit` passed. Vitest: 4 martial-arts tests and 10 commission tests passed.
- Production build, Playwright, tablet, and mobile layouts were not run. Live payments and bank payouts stay disabled.
